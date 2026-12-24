// คำแนะนำตอนพิมพ์จาก Google (ชุดเดียวกับช่องค้นของ YouTube) — ทางสำรองของ ytm-search.js
// ทำไมต้องมี: YouTube บล็อก IP ของ Render (403) คำแนะนำบนเว็บจริงจึงว่างทุกคำ ทั้งที่ในเครื่องใช้ได้
// ไม่ใช้ key และไม่กินโควตา Data API · ⚠️ ไม่ใช่ API ทางการ พังเมื่อไหร่ก็ได้
const URL_BASE = 'https://suggestqueries.google.com/complete/search';
const TIMEOUT_MS = 2500;
// พังแล้วพัก ไม่งั้นทุกตัวอักษรที่พิมพ์ต้องรอ timeout ใหม่
export const PAUSE_MS = 10 * 60 * 1000;

// ["คำที่พิมพ์", ["คำแนะนำ", ...], ...] → รายการข้อความ
export function parseGoogleTerms(json) {
  const list = Array.isArray(json) && Array.isArray(json[1]) ? json[1] : [];
  return list.filter((term) => typeof term === 'string' && term);
}

export function createGoogleTerms({ fetchImpl = fetch, now = Date.now, log = console.error } = {}) {
  let pausedUntil = 0;
  return async (input) => {
    if (pausedUntil > now()) throw new Error('Google พักอยู่');
    // client=firefox = ตอบเป็น JSON ล้วน · ds=yt = คำค้นของ YouTube ไม่ใช่ของเว็บทั่วไป
    const params = new URLSearchParams({ client: 'firefox', ds: 'yt', hl: 'th', gl: 'TH', ie: 'utf-8', oe: 'utf-8', q: input });
    try {
      const res = await fetchImpl(`${URL_BASE}?${params}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`google ${res.status}`);
      return parseGoogleTerms(await res.json());
    } catch (err) {
      // ตัวอักษรที่พิมพ์รัว ๆ อาจพังพร้อมกันหลายคำขอ log แค่คำขอแรกพอ · ไม่ log คำที่คนพิมพ์
      if (pausedUntil <= now()) log(`[terms:google] ใช้ไม่ได้ พัก 10 นาที — ${err.message}`);
      pausedUntil = now() + PAUSE_MS;
      throw err;
    }
  };
}
