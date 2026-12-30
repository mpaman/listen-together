import express from 'express';
import { cleanSec } from './validate.js';

// คลังเพลงและการตั้งค่าของบัญชี · กรองทุกช่องก่อนลงฐาน เพราะหน้าเว็บส่งอะไรมาก็ได้
const LIMITS = { liked: 5000, history: 500, lists: 200, items: 5000, queue: 200, outside: 200 };
const PREF_KEYS = new Set(['listen-together:theme', 'listen-together:accent', 'listen-together:glass', 'listen-together:lang', 'listen-together:volume', 'duel-class', 'duel-skills']);
const SEASON_KEY = /^listen-together:season:[\w-]{1,30}:\d{13}$/;
const MAX_PREFS = 20;

class TooLarge extends Error {}

// jsonb ไม่รับ NUL และตัวอักษรครึ่งตัว ตัดออกก่อนจะได้ไม่พังทั้งคำขอ
export const text = (value, max) => (typeof value === 'string' ? value.replaceAll('\0', '').toWellFormed().slice(0, max).toWellFormed() : '');

function track(raw) {
  if (!/^[\w-]{11}$/.test(raw?.videoId) || typeof raw.title !== 'string') return null;
  const song = { videoId: raw.videoId, title: text(raw.title, 300), channel: text(raw.channel, 200) };
  const sec = cleanSec(raw.sec);
  if (sec) song.sec = sec;
  // at = ฟังล่าสุดเมื่อไร · plays/skips = ฟังกี่ครั้ง ข้ามกี่ครั้ง (ใช้แนะนำเพลง) · auto = เพลงที่ระบบเติมในคิวฟังต่อ
  for (const key of ['at', 'plays', 'skips']) if (Number.isSafeInteger(raw[key]) && raw[key] >= 0) song[key] = raw[key];
  if (raw.auto === true) song.auto = true;
  if (raw.why === 'new' || raw.why === 'known') song.why = raw.why; // ป้าย "ใหม่" ในคิวฟังต่อ
  return song;
}

// ศิลปินที่ฟังจากแอปอื่น (ผู้ใช้นำเข้าไฟล์เอง) เก็บแค่ชื่อกับจำนวนครั้ง
const outsideArtists = raw => (Array.isArray(raw) ? raw : []).slice(0, LIMITS.outside)
  .filter(a => typeof a?.name === 'string' && Number.isSafeInteger(a.plays) && a.plays > 0)
  .map(a => ({ name: text(a.name, 100), plays: a.plays }));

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
    ...(raw.shuffle === true && { shuffle: true }),
  };
}

export function cleanLibrary(raw) {
  if (![raw?.liked, raw?.history, raw?.lists].every(Array.isArray)) return null;
  if (raw.lists.length > LIMITS.lists) throw new TooLarge();
  const outside = outsideArtists(raw.outside);
  return {
    liked: tracks(raw.liked, LIMITS.liked),
    history: tracks(raw.history, LIMITS.history),
    lists: raw.lists.filter(list => typeof list?.name === 'string' && Array.isArray(list.items))
      .map(list => ({ name: text(list.name, 48), items: tracks(list.items, LIMITS.items) })),
    resume: cleanResume(raw.resume),
    ...(outside.length && { outside }), // ไม่เคยนำเข้า = ไม่มีช่องนี้ คลังเดิมจะได้ไม่ถูกมองว่าเปลี่ยน
  };
}

export function cleanPrefs(raw) {
  return Object.fromEntries(Object.entries(raw ?? {})
    .filter(([key, value]) => (PREF_KEYS.has(key) || SEASON_KEY.test(key)) && typeof value === 'string' && value.length <= 200)
    .slice(0, MAX_PREFS).map(([key, value]) => [key, text(value, 200)]));
}

// ตรวจรหัสแท็บด้วย: แท็บเก่าที่เปิดค้างก่อนสลับบัญชีต้องไม่เขียนข้อมูลลงบัญชีใหม่
export const ownerOnly = (read) => async (req, res, next) => {
  const row = await read(req.headers.cookie);
  if (!row || row.marker !== req.get('X-Chok-Marker')) return res.sendStatus(401);
  res.locals.hash = row.hash;
  next();
};

export function installLibrary(router, { read, store }) {
  const owner = ownerOnly(read);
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
