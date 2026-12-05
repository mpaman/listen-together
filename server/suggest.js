// เพลงแนะนำต่อจากเพลงที่กำลังเล่น (Man 12-04): โชว์ให้เลือกกด + เข้าคิวเอง ไม่เติมคิวให้อัตโนมัติ
// แหล่งหลัก = คิว "เพลงถัดไป" ของ YouTube Music: ได้คลิปพร้อมเล่น ไม่กินโควตา Data API
// แหล่งสำรอง = Last.fm: บนเว็บจริง (Render) YouTube Music ได้ 403 เพราะโดนบล็อก IP (memory autofill_similar_songs)
//   Last.fm ให้แค่ชื่อศิลปิน+เพลง ไม่มีคลิป → ไปค้นหาคลิปตอนคนกด + เท่านั้น (1 ครั้ง = 101 หน่วย เท่ากับค้นเอง)
//   ไม่ค้นล่วงหน้าทั้งรายการ เพราะ 12 เพลง = 1,200 หน่วยต่อเพลงที่เปิด โควตาหมดในไม่กี่ชั่วโมง
// กรองด้วย taste.js ตัวเดียวกับโหมดแนวเดียวกัน: ไม่เอาเพลงที่ห้องฟังแล้ว/อยู่ในคิว และศิลปินที่ห้องกดข้าม
import { bestMatch, chooseSimilar } from './lastfm.js';
import { artistKey, buildContext, pickInOrder, scoreCandidate, searchQueryFor } from './taste.js';

export const SUGGEST_MAX = 12; // ส่งไปทีเดียว หน้าเว็บโชว์ทีละ 4 กด "เพลงอื่น" วนดูได้โดยไม่ต้องถาม server ใหม่
export const SUGGEST_TTL_MS = 10 * 60 * 1000;
export const NAME_MAX = 120;

// เก็บผลดิบไว้ต่อ key: หลายคนในห้องเปิดดูพร้อมกันก็ยิงไปครั้งเดียว
// เก็บเป็น promise เพื่อให้คำขอที่มาระหว่างรอได้ผลเดียวกัน · พังแล้วลบทิ้ง รอบหน้าลองใหม่ได้
export function createSuggestCache(ttl = SUGGEST_TTL_MS) {
  const byKey = new Map(); // key → { at, promise }
  return async function cached(key, now, load) {
    for (const [k, entry] of byKey) if (now - entry.at >= ttl) byKey.delete(k);
    let entry = byKey.get(key);
    if (!entry) {
      entry = { at: now, promise: load() };
      byKey.set(key, entry);
    }
    try {
      return await entry.promise;
    } catch (err) {
      if (byKey.get(key) === entry) byKey.delete(key);
      throw err;
    }
  };
}

// คัดทุกครั้งที่ขอ (ถูก) เพราะคิว/ประวัติเปลี่ยนตลอด เพลงที่เพิ่งมีคนกดเข้าคิวจะหายจากรายการเอง
export function pickSuggestions(cands, { current, history, queue, blocked }, max = SUGGEST_MAX) {
  if (!current || !Array.isArray(cands) || cands.length === 0) return [];
  const ctx = buildContext(history ?? [], queue ?? [], current, blocked ?? []);
  // artistKey แนบไปด้วย: มีคนกด "ไม่เอาแนวนี้" หน้าเว็บจะตัดเพลงศิลปินนั้นออกจากรายการที่ถืออยู่ได้ทันที ไม่ต้องขอใหม่
  return pickInOrder(cands, ctx, max).map((c) => ({ videoId: c.videoId, title: c.title, channel: c.channel, thumb: c.thumb, sec: c.sec, artistKey: artistKey(c) }));
}

// คำค้นของทางสำรองสุดท้าย (ค้นชื่อศิลปินใน YouTube) — ใช้ตอน YouTube Music โดนบล็อกและ Last.fm ใช้ไม่ได้ (2026-12-05)
// ได้ศิลปินเดิมเป็นหลัก แต่ดีกว่าแถบว่าง · ใช้ตัวเดียวกับขั้น 1 ของ autofill จะได้ค้นชื่อศิลปินไม่ใช่ชื่อเพลงเต็ม
export function suggestSearchQuery({ current, history, queue, blocked }) {
  return searchQueryFor(current, buildContext(history ?? [], queue ?? [], current, blocked ?? []).artists);
}

// ผลจาก Last.fm → รายการที่ยังไม่มีคลิป (ไม่มี videoId) · ศิลปินละเพลง ไม่ซ้ำศิลปินตั้งต้น · rand ส่งเข้ามาให้ test ได้
export function pickNameSuggestions({ artist, similar }, { current, history, queue, blocked }, max = SUGGEST_MAX, rand = Math.random) {
  if (!current || !Array.isArray(similar) || similar.length === 0) return [];
  const ctx = buildContext(history ?? [], queue ?? [], current, blocked ?? []);
  return chooseSimilar(similar, ctx, artist, max, rand).map((s) => ({
    artist: s.artist,
    track: s.track,
    title: s.track,
    channel: s.artist,
    artistKey: artistKey({ channel: s.artist }),
  }));
}

const cleanName = (v) => (typeof v === 'string' ? v.trim().slice(0, NAME_MAX) : '');

// คนกด + เพลงที่ยังไม่มีคลิป → ค้นหาคลิปที่ตรงชื่อจริง · ไม่เจอ = คืน { query } ให้หน้าเว็บเปิดผลค้นให้เลือกเอง
// (ไม่หยิบผลแรกมั่วๆ เพราะมักเป็นคัฟเวอร์/คาราโอเกะ)
export async function resolveNamed(raw, { history, queue, current }, { search, keepSongLength }) {
  const artist = cleanName(raw?.artist);
  const track = cleanName(raw?.track);
  if (!artist || !track) return { error: 'ข้อมูลเพลงไม่ครบ' };
  const query = `${artist} ${track}`;
  const ctx = buildContext(history ?? [], queue ?? [], current ?? { title: '', channel: '' });
  const match = bestMatch(await search(query), { artist, track }, (r) => scoreCandidate(r, ctx));
  if (!match) return { query };
  const [kept] = await keepSongLength([match]);
  return kept ? { item: { videoId: kept.videoId, title: kept.title, channel: kept.channel, thumb: kept.thumb } } : { query };
}
