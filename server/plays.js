import express from 'express';
import { ownerOnly, text } from './library.js';
import { cleanSec } from './validate.js';

// ยอดฟังรายวันของบัญชี · กรองทุกช่องก่อนลงฐาน เพราะหน้าเว็บส่งอะไรมาก็ได้
const ROWS_MAX = 200;
const MONTHS_MAX = 13;
const ROUNDS_MAX = 5000; // เพลง 30 วินาทีวนทั้งวันได้ไม่ถึงนี้
const DAY_SEC = 25 * 3600; // วันที่ปรับเวลาฤดูหนาวยาว 25 ชั่วโมง
const AHEAD_MS = 2 * 86_400_000; // นาฬิกาเครื่องและเขตเวลาล้ำเซิร์ฟเวอร์ได้
const DEVICE = /^[\w-]{8,40}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

// ต้องเช็คชนิดก่อน: undefined ถูกแปลงเป็นข้อความ "undefined" ซึ่งยาวพอจะผ่านรูปแบบนี้
const isDevice = (id) => typeof id === 'string' && DEVICE.test(id);
const count = (value, max) => (Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : 0);
function isDay(day, now) {
  if (typeof day !== 'string' || !/^20\d{2}-\d{2}-\d{2}$/.test(day)) return false;
  const time = Date.parse(`${day}T00:00:00Z`);
  // 31 ก.พ. ถูกปัดเป็นวันอื่น ต้องแปลงกลับมาตรงกับที่ส่งมา
  return time < now + AHEAD_MS && new Date(time).toISOString().startsWith(day);
}

function cleanRow(raw, now) {
  if (!/^[\w-]{11}$/.test(raw?.videoId) || typeof raw.title !== 'string' || !isDay(raw.day, now)) return null;
  const at = Number.isSafeInteger(raw.at) && raw.at > 0 && raw.at < now + AHEAD_MS ? raw.at : 0;
  return {
    day: raw.day, videoId: raw.videoId, title: text(raw.title, 300), channel: text(raw.channel, 200), sec: cleanSec(raw.sec) || null,
    at, rounds: count(raw.rounds, ROUNDS_MAX), heard: count(raw.heard, DAY_SEC),
  };
}

export function cleanPlays(raw, now = Date.now()) {
  if (!isDevice(raw?.device) || !Array.isArray(raw.rows) || raw.rows.length > ROWS_MAX) return null;
  // วันกับเพลงเดียวกันซ้ำในคำขอเดียว ฐานจะปฏิเสธทั้งคำขอ จึงเหลือแถวหลังสุด
  const rows = new Map(raw.rows.map((row) => cleanRow(row, now)).filter(Boolean).map((row) => [`${row.day} ${row.videoId}`, row]));
  return { device: raw.device, rows: [...rows.values()] };
}

const monthIndex = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5));
export function cleanRange({ device, from, to } = {}) {
  if (!isDevice(device) || !MONTH.test(from) || !MONTH.test(to)) return null;
  const months = monthIndex(to) - monthIndex(from) + 1;
  return months >= 1 && months <= MONTHS_MAX ? { device, from, to } : null;
}

export function installPlays(router, { read, store }) {
  const owner = ownerOnly(read);
  // ตารางยังไม่ถูกสร้างหรือฐานล่ม: หน้าเว็บเก็บยอดในเครื่องต่อและลองใหม่เอง ส่วนอื่นของบัญชีต้องไม่พังตาม
  const guarded = (work) => async (req, res) => {
    try {
      await work(req, res);
    } catch (error) {
      console.warn('ยอดฟังใช้ฐานข้อมูลไม่ได้', error.code ?? error.message);
      res.sendStatus(503);
    }
  };
  router.get('/plays', owner, guarded(async (req, res) => {
    const range = cleanRange(req.query);
    if (!range) return res.sendStatus(400);
    res.json(await store.getPlays(res.locals.hash, range));
  }));
  router.put('/plays', owner, express.json({ limit: '256kb' }), guarded(async (req, res) => {
    const clean = cleanPlays(req.body);
    if (!clean) return res.sendStatus(400);
    if (clean.rows.length && !await store.savePlays(res.locals.hash, clean)) return res.sendStatus(413);
    res.sendStatus(204);
  }));
}
