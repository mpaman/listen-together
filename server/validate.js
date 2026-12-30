// ตรวจทุกอย่างที่มาจากหน้าเว็บก่อนเข้า reducer — ไม่เชื่อข้อมูลจาก client
import { randomUUID } from 'node:crypto';
import { MAX_QUEUE, WHEN_EMPTY_MODES } from './room.js';
import { isVideoId, thumbnailFor } from './youtube.js';

// ชื่อห้องใช้ภาษาไทยได้: ตัวอักษรทุกภาษา (\p{L}) + สระ/วรรณยุกต์ไทย (\p{M}) + ตัวเลข + ขีด
const ROOM_ID_RE = /^[\p{L}\p{M}\p{N}-]{2,32}$/u;
const MAX_ROOM_LEN = 32;
const MAX_NAME = 24;
const MAX_TITLE = 200;
const MAX_POSITION_SEC = 24 * 60 * 60;
const MAX_ADD_MANY = 100; // = PLAYLIST_MAX ใน youtube.js
const ID_ACTIONS = new Set(['jump', 'remove', 'ended', 'blocked', 'dislike']);
const PLAIN_ACTIONS = new Set(['play', 'pause', 'next', 'prev', 'restore']);
const PICKS_NEXT = new Set(['next', 'ended']);
const isItemId = (id) => typeof id === 'string' && id.length <= 64;

const cleanText = (value, max) =>
  String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);

export const isRoomId = (value) => typeof value === 'string' && ROOM_ID_RE.test(value);

// "ห้อง แก๊งค์!!" → "ห้อง-แก๊งค์" — ให้ชื่อที่พิมพ์ต่างกันนิดหน่อยได้ห้องเดียวกัน (หน้าเว็บใช้กฎเดียวกัน)
export function normalizeRoomId(value) {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}-]/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, MAX_ROOM_LEN);
}

export const cleanName = (value) => cleanText(value, MAX_NAME) || 'ไม่ระบุชื่อ';

export const cleanSec = (value) => (Number.isFinite(value) && value > 0 && value <= MAX_POSITION_SEC ? Math.round(value) : undefined);

// สร้าง "รายการในคิว" — ใช้ทั้งตอนคนเพิ่มเพลง และตอน server เติมเพลงให้เอง
export function makeQueueItem({ videoId, title, channel, sec }, addedBy, auto = false) {
  const length = cleanSec(sec); // ไว้โชว์ในคิวเท่านั้น ไม่ใช้คุมการเล่น
  return {
    id: randomUUID(), // id ของรายการ (เพลงเดียวกันเพิ่มซ้ำได้)
    videoId,
    title: cleanText(title, MAX_TITLE) || videoId,
    channel: cleanText(channel, MAX_TITLE),
    thumb: thumbnailFor(videoId), // สร้างเอง ไม่ใช้ URL จาก client
    addedBy,
    auto,
    ...(length && { sec: length }),
  };
}

// สถานะจาก YouTube Music ในเครื่อง host — sampledAt = เวลา server (ฝั่งหน้าเว็บแปลงด้วย clock.js แล้ว) ตอนอ่านค่า
// sampledAt ที่อยู่ในอนาคต/เก่าเกินไป (นาฬิกาเพี้ยน/ข้อความค้าง) → บีบให้อยู่ในกรอบ แล้วเลื่อน position ตามให้ยังตรง
const MAX_SAMPLE_AGE_MS = 5000;

export function cleanHostState(raw, now) {
  if (!raw || typeof raw !== 'object' || !isVideoId(raw.videoId)) return null;
  const position = Number(raw.position);
  if (!Number.isFinite(position) || position < 0 || position > MAX_POSITION_SEC) return null;
  const isPlaying = raw.isPlaying === true;
  const sampledAt = Number(raw.sampledAt);
  const refTime = Number.isFinite(sampledAt) ? Math.min(now, Math.max(now - MAX_SAMPLE_AGE_MS, sampledAt)) : now;
  const shift = isPlaying && Number.isFinite(sampledAt) ? (refTime - sampledAt) / 1000 : 0;
  return {
    videoId: raw.videoId,
    title: cleanText(raw.title, MAX_TITLE),
    channel: cleanText(raw.channel, MAX_TITLE),
    position: Math.max(0, position + shift),
    isPlaying,
    refTime,
  };
}

// คืน action ที่สะอาดแล้ว หรือ null ถ้าไม่ผ่าน
export function sanitizeAction(raw, addedBy) {
  if (!raw || typeof raw !== 'object') return null;
  const { type } = raw;
  // เพลงที่หน้าเว็บสุ่มได้ตอนเปิดสุ่ม (solo-rules.js) · ห้องเพื่อนไม่มีโหมดสุ่ม จึงไม่มีผล
  const pick = PICKS_NEXT.has(type) && isItemId(raw.pick) ? { pick: raw.pick } : {};
  if (PLAIN_ACTIONS.has(type)) return { type, ...pick };
  if (ID_ACTIONS.has(type)) return isItemId(raw.id) ? { type, id: raw.id, ...pick } : null;
  if (type === 'removeMany') {
    if (!Array.isArray(raw.ids)) return null;
    const ids = [...new Set(raw.ids.slice(0, MAX_QUEUE).filter(isItemId))];
    return ids.length ? { type, ids } : null;
  }
  if (type === 'seek') {
    const position = Number(raw.position);
    return Number.isFinite(position) && position >= 0 && position <= MAX_POSITION_SEC ? { type, position } : null;
  }
  if (type === 'add') {
    if (!isVideoId(raw.item?.videoId)) return null;
    return { type, item: makeQueueItem(raw.item, addedBy) };
  }
  // เพิ่มทั้ง playlist ในครั้งเดียว (ส่งทีละเพลงจะชน rate limit 10 ครั้ง/วิ) · เพลงที่ id ไม่ถูกตัดทิ้ง
  if (type === 'addMany') {
    if (!Array.isArray(raw.items)) return null;
    const items = raw.items.slice(0, MAX_ADD_MANY).filter((item) => isVideoId(item?.videoId)).map((item) => makeQueueItem(item, addedBy));
    return items.length ? { type, items } : null;
  }
  if (type === 'move') {
    const to = Number(raw.to);
    const okId = typeof raw.id === 'string' && raw.id.length <= 64;
    return okId && Number.isInteger(to) && to >= 0 && to < MAX_QUEUE ? { type, id: raw.id, to } : null;
  }
  // ต่อแนวจากเพลงนี้ · id = null คือเลิกล็อก
  if (type === 'seed') {
    if (raw.id === null) return { type, id: null };
    return typeof raw.id === 'string' && raw.id.length <= 64 ? { type, id: raw.id } : null;
  }
  if (type === 'mode') return WHEN_EMPTY_MODES.includes(raw.mode) ? { type, mode: raw.mode } : null;
  return null;
}
