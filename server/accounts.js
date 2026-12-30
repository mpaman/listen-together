import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import { openStore } from './account-store.js';
import { installLibrary } from './library.js';
import { installPlays } from './plays.js';
import { cleanLook } from './avatar.js';
import { cleanFace } from './face.js';
import { cleanName } from './validate.js';

const lifetime = 7 * 24 * 3600_000;
const challengeLife = 10 * 60_000;
const random = () => randomBytes(32).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('hex');

function cookie(header, name) {
  return header?.split(';').map(part => part.trim()).find(part => part.startsWith(name + '='))?.slice(name.length + 1);
}

export function googleVerifier(clientId, client = new OAuth2Client(clientId)) {
  return async (idToken, nonce) => {
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    const claims = ticket.getPayload();
    if (!claims?.sub || claims.nonce !== nonce) throw new Error('ไม่ตรงกับคำขอเข้าสู่ระบบ');
    return claims.sub;
  };
}

function config(env) {
  const origin = env.ACCOUNT_ORIGIN;
  if (!origin || !env.GOOGLE_CLIENT_ID?.endsWith('.apps.googleusercontent.com')) return null;
  const local = /^http:\/\/localhost:\d+$/.test(origin);
  if ((!local && !/^https:\/\/[\w.-]+(:\d+)?$/.test(origin)) || (local && env.NODE_ENV === 'production')) return null;
  const temporary = local && env.ACCOUNT_STORE === 'memory';
  if (!temporary && !env.ACCOUNT_DATABASE_URL) return null;
  return { origin, temporary, secure: !local, clientId: env.GOOGLE_CLIENT_ID };
}

function endSession(socket) {
  socket.emit('account:ended');
  socket.disconnect(true);
}

function connectSockets(io, origin, read) {
  io.use(async (socket, next) => {
    const headers = socket.handshake.headers;
    // บางเบราว์เซอร์ไม่ส่ง Origin เมื่อเริ่มด้วย polling แบบ GET จากเว็บเดียวกัน
    if (headers.host !== new URL(origin).host || (headers.origin && headers.origin !== origin)) return next();
    if (!headers.origin && headers['sec-fetch-site'] !== 'same-origin') return next();
    try {
      const member = await read(socket.handshake.headers.cookie);
      if (member) {
        socket.data.account = member;
        const timer = setTimeout(() => endSession(socket), Math.max(1, member.expires - Date.now()));
        timer.unref();
        socket.once('disconnect', () => clearTimeout(timer));
      }
      next();
    } catch {
      next(new Error('โหลดบัญชีไม่ได้'));
    }
  });
}

function challenges(router, options, key) {
  const pending = new Map();
  router.post('/challenge', (_req, res) => {
    const now = Date.now();
    for (const [id, item] of pending) if (item.until <= now) pending.delete(id);
    if (pending.size >= 2000) return res.sendStatus(429);
    const id = random();
    const nonce = random();
    // แยกคุกกี้ของแต่ละคำขอ เพราะผู้เล่นอาจเปิดลิงก์ห้องไว้หลายแท็บ
    pending.set(nonce, { id, until: now + challengeLife });
    res.cookie(key + '-' + nonce, id, { ...options, maxAge: challengeLife });
    res.json({ nonce });
  });
  return (req, res) => {
    const nonce = req.body?.nonce;
    const item = pending.get(nonce);
    if (!item || item.id !== cookie(req.headers.cookie, key + '-' + nonce)) return null;
    pending.delete(nonce);
    res.clearCookie(key + '-' + nonce, options);
    return item.until > Date.now() ? nonce : null;
  };
}

// คืน true เมื่อเปิดระบบบัญชี = ฟังคนเดียวและคลังเพลงต้องล็อกอิน
export function installAccounts(app, io, env = process.env, injected = {}) {
  const settings = config(env);
  if (!settings) {
    app.get('/api/auth/me', (_req, res) => res.set('Cache-Control', 'no-store').json({ enabled: false }));
    return false;
  }
  const router = express.Router();
  app.use('/api/auth', router);
  const { origin, clientId, secure, temporary } = settings;
  const store = injected.store ?? openStore(env.ACCOUNT_DATABASE_URL, temporary);
  const verify = injected.verify ?? googleVerifier(clientId);
  const options = { httpOnly: true, secure, sameSite: 'lax', path: '/' };
  const key = secure ? '__Host-chok' : 'chok-local-' + new URL(origin).port;
  const sessionKey = header => digest(cookie(header, key) ?? '');
  async function read(header) {
    if (!cookie(header, key)) return null;
    const hash = sessionKey(header);
    const row = await store.get(hash);
    if (!row || row.expires <= Date.now()) return null;
    // ส่งเฉพาะรหัสตรวจการสลับบัญชีให้หน้าเว็บ ไม่ส่งคุกกี้หรือรหัส Google
    return { ...row, hash, marker: digest('tab:' + hash) };
  }
  async function revoke(header) {
    if (!cookie(header, key)) return;
    const hash = sessionKey(header);
    await store.remove(hash);
    for (const socket of io.sockets.sockets.values()) {
      if (socket.data.account?.hash === hash) endSession(socket);
    }
  }
  // ทุกเครื่องของบัญชีนี้ที่อยู่ในห้องเปลี่ยนชื่อกับรูปทันที ไม่ต้องออกแล้วเข้าใหม่
  function announce(before, profile) {
    for (const socket of io.sockets.sockets.values()) {
      const account = socket.data.account;
      if (account?.id !== before.id) continue;
      if (account.name === profile.name && (account.avatar ?? null) === profile.avatar) continue;
      Object.assign(account, profile);
      socket.data.onProfile?.(profile);
    }
  }
  connectSockets(io, origin, read);
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'GET' && (req.get('Origin') !== origin || req.get('X-Chok-Account') !== '1')) {
      return res.sendStatus(403);
    }
    next();
  });
  // คลังเพลงใหญ่กว่าโปรไฟล์มาก จึงมีเพดานขนาดของตัวเอง ต้องมาก่อนตัวอ่านแบบ 12kb
  installLibrary(router, { read, store });
  installPlays(router, { read, store });
  // รูปโปรไฟล์ที่อัปโหลดมากับคำขอบันทึกโปรไฟล์ จึงต้องเผื่อมากกว่าชื่อกับชุด
  router.use(express.json({ limit: '32kb' }));
  router.get('/me', async (req, res) => {
    if (req.get('host') !== new URL(origin).host) return res.json({ enabled: false, required: true });
    const row = await read(req.headers.cookie);
    const member = row ? { key: digest('library:' + row.id).slice(0, 16), name: row.name, look: row.look, avatar: row.avatar ?? null, marker: row.marker } : null;
    res.json({ enabled: true, clientId, temporary, member });
  });
  const consume = challenges(router, options, key + '-request');
  router.post('/google', async (req, res) => {
    const nonce = consume(req, res);
    const credential = req.body?.credential;
    if (!nonce || typeof credential !== 'string' || !credential) return res.sendStatus(401);
    let subject;
    try {
      subject = await verify(credential, nonce);
    } catch {
      return res.sendStatus(401);
    }
    await revoke(req.headers.cookie);
    const token = random();
    await store.create(subject, digest(token), Date.now() + lifetime);
    res.cookie(key, token, { ...options, maxAge: lifetime });
    res.sendStatus(204);
  });
  router.post('/profile', async (req, res) => {
    const row = await read(req.headers.cookie);
    if (!row || row.marker !== req.body?.marker) return res.sendStatus(401);
    if (typeof req.body.name !== 'string' || !req.body.name.trim() || !req.body.look) return res.sendStatus(400);
    // แท็บที่เปิดค้างจากรุ่นก่อนไม่ส่งรูปมา ต้องไม่ล้างรูปเดิม
    const avatar = req.body.avatar === undefined ? row.avatar ?? null : cleanFace(req.body.avatar);
    if (avatar === undefined) return res.sendStatus(400);
    const name = cleanName(req.body.name);
    const saved = await store.save(row.hash, name, cleanLook(req.body.look), avatar);
    if (saved) announce(row, { name, avatar });
    res.sendStatus(saved ? 204 : 401);
  });
  router.post('/logout', async (req, res) => {
    await revoke(req.headers.cookie);
    res.clearCookie(key, options);
    for (const part of (req.headers.cookie ?? '').split(';')) {
      const name = part.trim().split('=')[0];
      if (name.startsWith(key + '-request-') && /^[\w-]+$/.test(name)) res.clearCookie(name, options);
    }
    res.sendStatus(204);
  });
  router.use((err, _req, res, _next) => {
    res.sendStatus(err.type === 'entity.too.large' ? 413 : 503);
  });
  return true;
}

