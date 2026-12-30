import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { databasePlays, temporaryPlays } from './plays-store.js';

// โหมดทดลองเฉพาะ localhost ข้อมูลหายเมื่อจบโปรเซส
function temporaryStore() {
  const accounts = new Map();
  const sessions = new Map();
  const libraries = new Map();
  function get(hash) {
    const session = sessions.get(hash);
    if (session?.expires > Date.now()) return { ...session.profile, expires: session.expires };
    sessions.delete(hash);
    return null;
  }
  return {
    create(subject, hash, expires) {
      for (const id of sessions.keys()) get(id);
      if (!accounts.has(subject)) accounts.set(subject, { id: randomUUID(), name: '', look: null, avatar: null });
      sessions.set(hash, { profile: accounts.get(subject), expires });
    },
    get,
    save(hash, name, look, avatar) {
      if (!get(hash)) return false;
      Object.assign(sessions.get(hash).profile, { name, look, avatar });
      return true;
    },
    remove(hash) { sessions.delete(hash); },
    getLibrary(hash) { return libraries.get(get(hash)?.id) ?? null; },
    saveLibrary(hash, revision, library, prefs) {
      const id = get(hash)?.id;
      if (!id || (libraries.get(id)?.revision ?? 0) !== revision) return null;
      libraries.set(id, { revision: revision + 1, library, prefs });
      return revision + 1;
    },
    ...temporaryPlays((hash) => get(hash)?.id),
  };
}

export function openStore(connectionString, temporary, injectedPool) {
  if (temporary) return temporaryStore();
  const pool = injectedPool ?? new pg.Pool({ connectionString, max: 3, connectionTimeoutMillis: 5000, query_timeout: 7000 });
  pool.on('error', () => console.warn('เชื่อมต่อคลังบัญชีไม่ได้'));
  return {
    async create(subject, hash, expires) {
      // ใช้คำสั่งเดียวเพื่อไม่ให้เกิดบัญชีซ้ำเมื่อเข้าพร้อมกันสองเครื่อง
      await pool.query(`WITH member AS (
        INSERT INTO listen_auth.accounts (google_sub) VALUES ($1)
        ON CONFLICT (google_sub) DO UPDATE SET last_login = now() RETURNING id
      ), expired AS (DELETE FROM listen_auth.sessions WHERE expires_at <= now())
      INSERT INTO listen_auth.sessions (token_hash, account_id, expires_at) SELECT $2,id,$3 FROM member`,
      [subject, hash, new Date(expires)]);
    },
    async get(hash) {
      const result = await pool.query(`SELECT a.id,a.name,a.look,a.avatar,s.expires_at FROM listen_auth.accounts a
        JOIN listen_auth.sessions s ON a.id=s.account_id WHERE s.token_hash=$1 AND s.expires_at>now()`, [hash]);
      const row = result.rows[0];
      return row && { id: row.id, name: row.name, look: row.look, avatar: row.avatar, expires: row.expires_at.getTime() };
    },
    async save(hash, name, look, avatar) {
      const result = await pool.query(`UPDATE listen_auth.accounts a SET name=$2,look=$3,avatar=$4
        FROM listen_auth.sessions s WHERE s.account_id=a.id AND s.token_hash=$1 AND s.expires_at>now()`,
      [hash, name, look, avatar]);
      return result.rowCount === 1;
    },
    async remove(hash) {
      await pool.query('DELETE FROM listen_auth.sessions WHERE token_hash=$1', [hash]);
    },
    async getLibrary(hash) {
      const result = await pool.query(`SELECT l.revision,l.library,l.prefs FROM listen_auth.libraries l
        JOIN listen_auth.sessions s ON s.account_id=l.account_id WHERE s.token_hash=$1 AND s.expires_at>now()`, [hash]);
      return result.rows[0] ?? null;
    },
    // คืนเลขรุ่นใหม่ หรือ null เมื่ออีกเครื่องบันทึกไปก่อน
    async saveLibrary(hash, revision, library, prefs) {
      const result = revision === 0
        ? await pool.query(`INSERT INTO listen_auth.libraries (account_id,library,prefs)
          SELECT account_id,$2,$3 FROM listen_auth.sessions WHERE token_hash=$1 AND expires_at>now()
          ON CONFLICT (account_id) DO NOTHING RETURNING revision`, [hash, library, prefs])
        : await pool.query(`UPDATE listen_auth.libraries l SET library=$2,prefs=$3,revision=l.revision+1,updated_at=now()
          FROM listen_auth.sessions s WHERE s.account_id=l.account_id AND s.token_hash=$1 AND s.expires_at>now()
          AND l.revision=$4 RETURNING l.revision`, [hash, library, prefs, revision]);
      return result.rows[0]?.revision ?? null;
    },
    ...databasePlays(pool),
  };
}

