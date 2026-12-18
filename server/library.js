import express from 'express';

// คลังเพลงและการตั้งค่าของบัญชี · กรองทุกช่องก่อนลงฐาน เพราะหน้าเว็บส่งอะไรมาก็ได้
const LIMITS = { liked: 5000, history: 500, lists: 200, items: 5000, queue: 200 };
const PREF_KEYS = new Set(['listen-together:theme', 'listen-together:volume', 'duel-class']);
const SEASON_KEY = /^listen-together:season:[\w-]{1,30}:\d{13}$/;
const MAX_PREFS = 20;

class TooLarge extends Error {}

// jsonb ไม่รับ NUL และตัวอักษรครึ่งตัว ตัดออกก่อนจะได้ไม่พังทั้งคำขอ
const text = (value, max) => (typeof value === 'string' ? value.replaceAll('\0', '').toWellFormed().slice(0, max).toWellFormed() : '');

function track(raw) {
  if (!/^[\w-]{11}$/.test(raw?.videoId) || typeof raw.title !== 'string') return null;
  const song = { videoId: raw.videoId, title: text(raw.title, 300), channel: text(raw.channel, 200) };
  return Number.isSafeInteger(raw.at) ? { ...song, at: raw.at } : song;
}

function tracks(raw, max) {
  if (raw.length > max) throw new TooLarge();
  return raw.map(track).filter(Boolean);
}

function cleanResume(raw) {
  if (!Array.isArray(raw?.queue)) return null;
  const queue = tracks(raw.queue, LIMITS.queue);
  return {
    queue,
    index: Number.isInteger(raw.index) ? Math.min(Math.max(raw.index, -1), queue.length - 1) : 0,
    position: Number.isFinite(raw.position) ? Math.max(0, raw.position) : 0,
    playing: raw.playing === true,
    mode: text(raw.mode, 20),
  };
}

export function cleanLibrary(raw) {
  if (![raw?.liked, raw?.history, raw?.lists].every(Array.isArray)) return null;
  if (raw.lists.length > LIMITS.lists) throw new TooLarge();
  return {
    liked: tracks(raw.liked, LIMITS.liked),
    history: tracks(raw.history, LIMITS.history),
    lists: raw.lists.filter(list => typeof list?.name === 'string' && Array.isArray(list.items))
      .map(list => ({ name: text(list.name, 48), items: tracks(list.items, LIMITS.items) })),
    resume: cleanResume(raw.resume),
  };
}

export function cleanPrefs(raw) {
  return Object.fromEntries(Object.entries(raw ?? {})
    .filter(([key, value]) => (PREF_KEYS.has(key) || SEASON_KEY.test(key)) && typeof value === 'string' && value.length <= 200)
    .slice(0, MAX_PREFS).map(([key, value]) => [key, text(value, 200)]));
}

export function installLibrary(router, { read, store }) {
  // ตรวจรหัสแท็บด้วย: แท็บเก่าที่เปิดค้างก่อนสลับบัญชีต้องไม่เขียนคลังลงบัญชีใหม่
  const owner = async (req, res, next) => {
    const row = await read(req.headers.cookie);
    if (!row || row.marker !== req.get('X-Chok-Marker')) return res.sendStatus(401);
    res.locals.hash = row.hash;
    next();
  };
  router.get('/library', owner, async (_req, res) => {
    const row = await store.getLibrary(res.locals.hash);
    res.json(row ?? { revision: 0, library: null, prefs: {} });
  });
  router.put('/library', owner, express.json({ limit: '2mb' }), async (req, res) => {
    const { revision, library, prefs } = req.body ?? {};
    if (!Number.isSafeInteger(revision) || revision < 0) return res.sendStatus(400);
    let clean;
    try {
      clean = cleanLibrary(library);
    } catch (error) {
      if (error instanceof TooLarge) return res.sendStatus(413);
      throw error;
    }
    if (!clean) return res.sendStatus(400);
    const saved = await store.saveLibrary(res.locals.hash, revision, clean, cleanPrefs(prefs));
    if (!saved) return res.sendStatus(409);
    res.json({ revision: saved });
  });
}
