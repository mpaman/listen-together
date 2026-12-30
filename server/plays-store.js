// ที่เก็บยอดฟังรายวัน (ตาราง listen_auth.plays) · แต่ละเครื่องมีแถวของตัวเอง ยอดในแถวมีแต่เพิ่ม
export const ACCOUNT_ROWS_MAX = 100_000; // วันละ 40 เพลงได้ราว 7 ปี · กันบัญชีเดียวเขียนจนฐานเต็ม
const READ_MAX = 8000;

const monthStart = (month) => `${month}-01`;
function nextMonth(month) {
  const [year, index] = month.split('-').map(Number);
  return new Date(Date.UTC(year, index, 1)).toISOString().slice(0, 10);
}
// ของเครื่องที่ถามแยกออกมา หน้าเว็บจะได้ไม่บวกยอดของตัวเองซ้ำ
const split = (rows, since) => {
  const strip = ({ isMine, ...row }) => row;
  return { mine: rows.filter((row) => row.isMine).map(strip), others: rows.filter((row) => !row.isMine).map(strip), since: since ?? '' };
};

/** โหมดทดลองเฉพาะ localhost · ownerOf(hash) → รหัสบัญชี */
export function temporaryPlays(ownerOf) {
  const accounts = new Map(); // บัญชี → Map(วัน+เพลง+เครื่อง → แถว)
  return {
    getPlays(hash, { device, from, to }) {
      const all = [...accounts.get(ownerOf(hash))?.values() ?? []];
      const rows = new Map();
      for (const { device: by, ...row } of all.filter(({ day }) => day >= monthStart(from) && day < nextMonth(to))) {
        const id = `${row.day} ${row.videoId} ${by === device}`;
        const had = rows.get(id) ?? { ...row, at: 0, rounds: 0, heard: 0 };
        rows.set(id, { ...had, at: Math.max(had.at, row.at), rounds: had.rounds + row.rounds, heard: had.heard + row.heard, isMine: by === device });
      }
      return split([...rows.values()], all.map((row) => row.day).sort()[0]);
    },
    savePlays(hash, { device, rows }) {
      const id = ownerOf(hash);
      if (!id) return false;
      const kept = accounts.get(id) ?? new Map();
      accounts.set(id, kept);
      for (const row of rows) {
        const key = `${row.day} ${row.videoId} ${device}`;
        const had = kept.get(key) ?? { at: 0, rounds: 0, heard: 0 };
        kept.set(key, { ...row, device, at: Math.max(had.at, row.at), rounds: Math.max(had.rounds, row.rounds), heard: Math.max(had.heard, row.heard) });
      }
      return true;
    },
  };
}

const READ = `WITH me AS (SELECT account_id FROM listen_auth.sessions WHERE token_hash=$1 AND expires_at>now())
  SELECT to_char(p.day,'YYYY-MM-DD') AS day, p.video_id AS "videoId", (p.device=$2) AS "isMine",
    max(p.title) AS title, max(p.channel) AS channel, max(p.length_sec) AS sec,
    max(p.heard_at)::float8 AS at, sum(p.rounds)::int AS rounds, sum(p.heard_sec)::int AS heard
  FROM listen_auth.plays p JOIN me USING (account_id) WHERE p.day>=$3::date AND p.day<$4::date
  GROUP BY p.day,p.video_id,(p.device=$2) ORDER BY p.day DESC LIMIT ${READ_MAX}`;
const FIRST = `SELECT to_char(min(p.day),'YYYY-MM-DD') AS since FROM listen_auth.plays p
  JOIN listen_auth.sessions s ON s.account_id=p.account_id WHERE s.token_hash=$1 AND s.expires_at>now()`;
// คำสั่งเดียวจบ สองแท็บส่งพร้อมกันได้ · GREATEST ทำให้ส่งซ้ำหรือส่งสลับลำดับแล้วยอดไม่ถอยและไม่บวม
const SAVE = `INSERT INTO listen_auth.plays AS p (account_id,day,video_id,device,title,channel,length_sec,heard_at,rounds,heard_sec)
  SELECT s.account_id,r.day,r."videoId",$2,r.title,r.channel,r.sec,r.at,r.rounds,r.heard
  FROM listen_auth.sessions s, jsonb_to_recordset($3::jsonb)
    AS r(day date,"videoId" text,title text,channel text,sec int,at bigint,rounds int,heard int)
  WHERE s.token_hash=$1 AND s.expires_at>now()
    AND (SELECT count(*) FROM listen_auth.plays x WHERE x.account_id=s.account_id)<$4
  ON CONFLICT (account_id,day,video_id,device) DO UPDATE SET
    title=EXCLUDED.title,channel=EXCLUDED.channel,length_sec=COALESCE(EXCLUDED.length_sec,p.length_sec),
    heard_at=GREATEST(p.heard_at,EXCLUDED.heard_at),rounds=GREATEST(p.rounds,EXCLUDED.rounds),heard_sec=GREATEST(p.heard_sec,EXCLUDED.heard_sec)`;

export function databasePlays(pool) {
  return {
    async getPlays(hash, { device, from, to }) {
      const [found, first] = await Promise.all([
        pool.query(READ, [hash, device, monthStart(from), nextMonth(to)]),
        pool.query(FIRST, [hash]),
      ]);
      return split(found.rows, first.rows[0]?.since);
    },
    /** คืน false เมื่อเซสชันหมดหรือบัญชีเก็บครบเพดานแล้ว */
    async savePlays(hash, { device, rows }, limit = ACCOUNT_ROWS_MAX) {
      const result = await pool.query(SAVE, [hash, device, JSON.stringify(rows), limit]);
      return result.rowCount > 0;
    },
  };
}
