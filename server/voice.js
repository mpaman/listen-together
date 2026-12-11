// ข้อความเสียงในแชท — ฟังก์ชันล้วน ไม่ยุ่ง socket (test ได้ตรงๆ)
// เก็บคลิปในหน่วยความจำของห้องเท่านั้น เพราะ Render free ไม่มีดิสก์ถาวร (server หลับ = คลิปหายพร้อมแชท)

export const MAX_VOICE_SEC = 30;
// 30 วิที่ ~64 kbps (AAC บน iPhone) ≈ 240 KB · เผื่อหัวไฟล์แล้วตัดที่ 400 KB (ยังต่ำกว่าเพดาน 1 MB ของ Socket.IO)
export const MAX_VOICE_BYTES = 400 * 1024;
const MIN_VOICE_BYTES = 200; // เล็กกว่านี้ไม่มีเสียงจริง (กดแล้วปล่อยทันที)
export const VOICE_HISTORY = 10; // คลิปต่อห้อง · เกินแล้วคลิปเก่าหาย แต่บรรทัดแชทยังอยู่ (เล่นไม่ได้แล้ว)
export const VOICE_BURST = 3; // ส่งได้กี่คลิป…
export const VOICE_WINDOW_MS = 30_000; // …ต่อช่วงเวลานี้

// เช็คหัวไฟล์จริงด้วย ไม่เชื่อ mime ที่ client ส่งมาอย่างเดียว กันคนยัดไฟล์อื่นมาเก็บในหน่วยความจำ
const FORMATS = [
  { mime: 'audio/webm', match: (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3 },
  { mime: 'audio/ogg', match: (b) => b.subarray(0, 4).toString('latin1') === 'OggS' },
  // iPhone/Safari ได้ mp4 (AAC) · กล่อง ftyp อยู่ที่ byte 4
  { mime: 'audio/mp4', match: (b) => b.subarray(4, 8).toString('latin1') === 'ftyp' },
];

const toBuffer = (raw) => {
  if (Buffer.isBuffer(raw)) return raw;
  if (raw instanceof ArrayBuffer) return Buffer.from(raw);
  if (ArrayBuffer.isView(raw)) return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength);
  return null;
};

// คืน { audio, mime, dur } หรือ { error } (ข้อความไทยส่งกลับให้หน้าเว็บโชว์ได้เลย)
export function cleanVoice(raw) {
  const audio = toBuffer(raw?.audio);
  if (!audio || audio.length < MIN_VOICE_BYTES) return { error: 'คลิปเสียงว่าง' };
  if (audio.length > MAX_VOICE_BYTES) return { error: 'คลิปเสียงใหญ่เกินไป' };
  const format = FORMATS.find((f) => f.match(audio));
  if (!format) return { error: 'ไฟล์เสียงไม่รองรับ' };
  const dur = Number(raw?.dur);
  if (!Number.isFinite(dur) || dur <= 0) return { error: 'คลิปเสียงว่าง' };
  // เวลามาจาก client · ปัดให้อยู่ในกรอบไว้โชว์เท่านั้น ขนาดไฟล์เป็นตัวคุมจริง
  return { audio, mime: format.mime, dur: Math.min(MAX_VOICE_SEC, Math.round(dur * 10) / 10) };
}

// คืน Map ใหม่ เก็บแค่ N คลิปล่าสุด (Map เรียงตามลำดับที่ใส่)
export function appendVoice(store, id, clip, max = VOICE_HISTORY) {
  const next = new Map(store);
  next.set(id, clip);
  while (next.size > max) next.delete(next.keys().next().value);
  return next;
}
