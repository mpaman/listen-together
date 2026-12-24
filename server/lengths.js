// ความยาวของคลิปตามรหัส ใช้โชว์เวลาในทุกรายการ
// ทำไมต้องมี: เพลงเข้าคิวได้หลายทาง (ลิงก์ เพลย์ลิสต์ คลังเก่า ทางสำรองของการค้น) และหลายทางไม่ส่งความยาวมา
import { isVideoId } from './youtube.js';
import { callMusic } from './ytmusic.js';

export const LENGTHS_MAX = 50;
const MAX_SEC = 24 * 60 * 60; // ไลฟ์ที่ยังไม่จบได้ตัวเลขเป็นปี ถือว่าไม่มีความยาว
const CACHE_MAX = 5000;
const RETRY_MS = 10 * 60 * 1000;
const PARALLEL = 6;

const clean = (sec) => (Number.isFinite(sec) && sec > 0 && sec <= MAX_SEC ? Math.round(sec) : 0);

async function askMusic(ids, call) {
  const found = new Map();
  const queue = [...ids];
  let failure = null;
  const worker = async () => {
    while (queue.length && !failure) {
      const id = queue.shift();
      try {
        const reply = await call('player', { videoId: id });
        found.set(id, clean(Number(reply?.videoDetails?.lengthSeconds)));
      } catch (err) {
        failure = err; // โดนบล็อกหรือหมดเวลา ถามตัวที่เหลือก็ได้คำตอบเดิม
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return { found, failure };
}

// byKey(ids) → Map จาก Data API (50 คลิป = 1 หน่วย) หรือ null เมื่อไม่มี key/โควตาหมด
export function createLengths({ byKey = async () => null, call = callMusic, now = Date.now, log = () => {} } = {}) {
  const cache = new Map(); // id → { sec, at } · sec 0 = ถามแล้วไม่มี ถามใหม่ได้หลัง RETRY_MS
  const remember = (id, sec) => {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(id, { sec, at: now() });
  };
  const isKnown = (id) => {
    const hit = cache.get(id);
    return Boolean(hit && (hit.sec || now() - hit.at < RETRY_MS));
  };

  return async function lengthsOf(rawIds) {
    const ids = [...new Set(rawIds.filter(isVideoId))].slice(0, LENGTHS_MAX);
    let missing = ids.filter((id) => !isKnown(id));
    if (missing.length) {
      const official = await byKey(missing).catch((err) => (log(`[lengths] ${err.message}`), null));
      if (official) for (const id of missing) remember(id, clean(official.get(id)));
      missing = missing.filter((id) => !isKnown(id));
    }
    if (missing.length) {
      const { found, failure } = await askMusic(missing, call);
      for (const [id, sec] of found) remember(id, sec);
      if (failure) log(`[lengths] ${failure.message}`);
    }
    return Object.fromEntries(ids.map((id) => [id, cache.get(id)?.sec]).filter(([, sec]) => sec));
  };
}
