// ปกเพลง · ปกอัลบั้มจริงเป็นจัตุรัส (YouTube Music) ส่วนรูปจาก i.ytimg.com เป็นเฟรมวิดีโอแนวนอน
// เอาเฟรมวิดีโอมาตัดเป็นจัตุรัสแล้วคนกับตัวหนังสือแหว่ง จึงหาปกจริงก่อน ไม่มีค่อยโชว์เฟรมเต็มแบบแนวนอน
import { findArtwork } from './itunes.js';
import { songArtist, songName } from './song-name.js';

const SMALL_HEIGHT = 180;
const MISSING_WIDTH = 120; // คลิปที่ไม่มีรูปใหญ่ YouTube ส่งรูปเทา 120×90 มาแทน ไม่ได้ขึ้น error
const ART_SIZES = [120, 240, 544, 800, 1200]; // ใช้ไม่กี่ขนาด รูปเดิมจะได้มาจากแคช
const SAMPLE = 160; // ย่อก่อนหาขอบ
const BAR_SPREAD = 26; // ขอบเป็นสีเดียว แต่ JPEG ทำให้เพี้ยนได้เล็กน้อย
const WIDE_FROM = 1.2; // กว้างกว่านี้แสดงแนวนอน แคบกว่านี้ตัดเป็นจัตุรัส
const ART_KEY = 'listen-together:arts';
const ART_KEEP = 500;

// เซิร์ฟเวอร์รูปของ Google ตอบ 429 เมื่อแนบชื่อเว็บต้นทาง · ห้ามตั้งทั้งหน้า ตัวเล่น YouTube ต้องใช้ค่านี้
export const NO_REFERRER = 'no-referrer';

// videoId → ที่อยู่ปกจริง (ยังไม่มีขนาดต่อท้าย) · จำข้ามวัน การ์ดหน้าแรกของเพลงที่เคยเล่นจะได้ปกจริงทันที
const arts = readArts();
function readArts() {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(ART_KEY)) ?? {}));
  } catch {
    return new Map();
  }
}
function keepArt(videoId, art) {
  arts.set(videoId, art);
  try {
    localStorage.setItem(ART_KEY, JSON.stringify(Object.fromEntries([...arts].slice(-ART_KEEP))));
  } catch { /* ไม่มีที่เก็บ: ถามใหม่ครั้งหน้า */ }
}
const jobs = new Map(); // videoId → งานหาปกที่ทำไปแล้วหรือกำลังทำ
const frames = new Map(); // videoId → ภาพจากคลิปที่ตัดขอบแล้ว

export const coverOf = (videoId) => `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
export const bigCoverOf = (videoId) => `https://i.ytimg.com/vi_webp/${videoId}/hq720.webp`;
export const artAt = (art, side) => {
  const need = side * (globalThis.devicePixelRatio || 1);
  const size = ART_SIZES.find((s) => s >= need) ?? ART_SIZES.at(-1);
  return art.includes('.mzstatic.com/') ? `${art}/${size}x${size}bb.jpg` : `${art}=w${size}-h${size}-l90-rj`;
};
/** ผลค้นกับหน้าศิลปินติดที่อยู่ปกมาด้วย จำไว้จะได้ไม่ต้องถาม server อีก */
export const learnArt = (items) => { for (const { videoId, art } of items) if (art) arts.set(videoId, art); };
const jpgOf = (videoId, name) => `https://i.ytimg.com/vi/${videoId}/${name}.jpg`;
const isBig = (side) => side * (globalThis.devicePixelRatio || 1) > SMALL_HEIGHT;

/** side = ความสูงที่จะแสดง (px) · ไล่จากปกจริง → รูปใหญ่จากคลิป (สองชนิด) → รูปเล็ก อันไหนโหลดไม่ได้ก็ถอยไปอันถัดไป */
export function setCover(img, videoId, side) {
  img.referrerPolicy = NO_REFERRER;
  const steps = [arts.has(videoId) && artAt(arts.get(videoId), side), isBig(side) && bigCoverOf(videoId), isBig(side) && jpgOf(videoId, 'hq720'), coverOf(videoId)].filter(Boolean);
  const next = () => {
    const src = steps.shift();
    img.onerror = steps.length ? next : null;
    img.onload = steps.length ? () => img.naturalWidth <= MISSING_WIDTH && src.includes('hq720') && next() : null;
    img.src = src;
  };
  next();
  return img;
}

/** รูปในรายการ · รูปเล็กใช้ของ YouTube เสมอ เพราะขอปกจริงพร้อมกันเป็นร้อยแถวแล้ว Google ตอบ 429 */
export function coverImg(videoId, side, { className = '', lazy = true } = {}) {
  const img = document.createElement('img');
  Object.assign(img, { className, alt: '', width: side, height: side, decoding: 'async' });
  if (lazy) img.loading = 'lazy'; // ต้องตั้งก่อน src ไม่งั้นโหลดทันที
  if (isBig(side)) return setCover(img, videoId, side);
  img.src = coverOf(videoId);
  return img;
}

// แถว/คอลัมน์นี้เป็นขอบไหม: สีเดียวทั้งเส้น และสีเดียวกับเส้นนอกสุด
function barDepth(line, count, length) {
  const edge = line(0, 0);
  let depth = 0;
  for (; depth < count / 2; depth += 1) {
    const low = [255, 255, 255];
    const high = [0, 0, 0];
    for (let i = 0; i < length; i += 1) {
      line(depth, i).forEach((value, k) => {
        low[k] = Math.min(low[k], value);
        high[k] = Math.max(high[k], value);
      });
    }
    const same = high.every((value, k) => value - low[k] <= BAR_SPREAD && Math.abs((value + low[k]) / 2 - edge[k]) <= BAR_SPREAD);
    if (!same) break;
  }
  return depth;
}

/**
 * ส่วนที่เป็นภาพจริงในเฟรม ไม่รวมแถบขอบ (แถบดำของคลิปแนวตั้ง แถบสีข้างปกอัลบั้ม แถบบนล่างของรูป 4:3)
 * ตัดเท่ากันสองฝั่งเสมอ ฉากมืดฝั่งเดียวจึงไม่ถูกนับเป็นขอบ
 */
export function contentBox(data, width, height) {
  const at = (x, y) => [0, 1, 2].map((k) => data[(y * width + x) * 4 + k]);
  const y = Math.min(barDepth((d, i) => at(i, d), height, width), barDepth((d, i) => at(i, height - 1 - d), height, width));
  const rows = height - y * 2;
  const x = rows <= 0 ? 0 : Math.min(barDepth((d, i) => at(d, y + i), width, rows), barDepth((d, i) => at(width - 1 - d, y + i), width, rows));
  const box = { x, y, w: width - x * 2, h: rows };
  // แทบทั้งภาพเป็นสีเดียว แปลว่าภาพมืด ไม่ใช่ขอบ
  return box.w < width / 4 || box.h < height / 4 ? { x: 0, y: 0, w: width, h: height } : box;
}

export async function loadPixels(src) {
  const img = new Image();
  img.referrerPolicy = NO_REFERRER;
  img.crossOrigin = 'anonymous'; // ทั้ง ytimg และ googleusercontent อนุญาตให้อ่านพิกเซล
  img.src = src;
  await img.decode();
  return img;
}

// รูปใหญ่โหลดพลาดครั้งเดียวเคยทำให้ค้างอยู่ที่รูป 180px จึงลองให้ครบทุกไฟล์ก่อน
async function sharpest(videoId) {
  for (const src of [bigCoverOf(videoId), jpgOf(videoId, 'hq720'), jpgOf(videoId, 'sddefault'), jpgOf(videoId, 'hqdefault')]) {
    const img = await loadPixels(src).catch(() => null);
    if (img && img.naturalWidth > MISSING_WIDTH) return img;
  }
  return null;
}

async function cutFrame(videoId) {
  const big = await sharpest(videoId);
  const img = big ?? await loadPixels(coverOf(videoId));
  const scale = SAMPLE / img.naturalWidth;
  const small = Object.assign(document.createElement('canvas'), { width: SAMPLE, height: Math.round(img.naturalHeight * scale) });
  const pen = small.getContext('2d', { willReadFrequently: true });
  pen.drawImage(img, 0, 0, small.width, small.height);
  const box = contentBox(pen.getImageData(0, 0, small.width, small.height).data, small.width, small.height);
  const inset = box.w < small.width || box.h < small.height ? 1 : 0; // รอยต่อขอบกับภาพสีปนกัน
  let [x, y, w, h] = [box.x + inset, box.y + inset, box.w - inset * 2, box.h - inset * 2].map((v) => v / scale);
  const square = w / h < WIDE_FROM;
  if (square) {
    const side = Math.min(w, h);
    x += (w - side) / 2;
    y += (h - side) * 0.35; // คลิปแนวตั้งหน้าคนมักอยู่ครึ่งบน
    [w, h] = [side, side];
  }
  const cut = Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
  cut.getContext('2d').drawImage(img, x, y, w, h, 0, 0, cut.width, cut.height);
  const blob = await new Promise((resolve) => { cut.toBlob(resolve, 'image/jpeg', 0.93); });
  if (!big) frames.delete(videoId); // ได้แค่รูปเล็ก เล่นรอบหน้าลองหารูปใหญ่ใหม่
  return { url: URL.createObjectURL(blob), square };
}
function frameOf(videoId) {
  if (!frames.has(videoId)) {
    frames.set(videoId, cutFrame(videoId).catch(() => {
      frames.delete(videoId);
      return { url: coverOf(videoId), square: false };
    }));
  }
  return frames.get(videoId);
}

async function askArt(item) {
  const query = new URLSearchParams({ v: item.videoId, title: songName(item), artist: songArtist(item) });
  const res = await fetch(`/api/cover?${query}`);
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()).art;
}

async function search(item) {
  const { videoId } = item;
  if (!arts.has(videoId)) {
    const song = { title: songName(item), artist: songArtist(item) };
    let failed = false;
    const miss = () => { failed = true; };
    const art = (await askArt(item).catch(miss)) ?? (await findArtwork(song).catch(miss));
    if (art) keepArt(videoId, art);
    else if (failed) jobs.delete(videoId); // ถูกบล็อกหรือเน็ตหลุด เล่นเพลงนี้รอบหน้าค่อยถามใหม่
  }
  return { art: arts.get(videoId) ?? null };
}

/** ปกอัลบั้มของเพลงที่กำลังเล่น → { art } · null = ไม่มีปกจริง */
export function findCover(item) {
  if (!jobs.has(item.videoId)) jobs.set(item.videoId, search(item));
  return jobs.get(item.videoId);
}

/** ปกใหญ่ของหน้ากำลังเล่น → { url, square } · square = false คือเฟรมวิดีโอแนวนอน */
export async function stageCover(item, side) {
  const { art } = await findCover(item);
  if (art) {
    const url = artAt(art, side);
    if (await loadPixels(url).catch(() => null)) return { url, square: true };
  }
  return frameOf(item.videoId);
}

/** รูปไว้อ่านสี · คนละขนาดกับที่โชว์ ไม่งั้นเบราว์เซอร์หยิบแคชที่ไม่มีสิทธิ์อ่านพิกเซลมาใช้ */
export async function colorImage(item) {
  const { art } = await findCover(item);
  const fromFrame = async () => loadPixels((await frameOf(item.videoId)).url);
  return art ? loadPixels(art.includes('.mzstatic.com/') ? `${art}/160x160bb.jpg` : `${art}=w160-h160-l90-rj`).catch(fromFrame) : fromFrame();
}
