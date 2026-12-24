// พื้นหลังหน้ากำลังเล่น: สีจากปกไหลช้า ๆ แบบ Apple Music
// วาดปกย่อจิ๋วลง canvas แล้วยืดเต็มจอ ภาพจึงฟุ้งเองโดยไม่ใช้ filter: blur (กินการ์ดจอทุกเฟรม) ขยับด้วย transform ใน CSS
import { coverOf } from './cover.js';

const GRAIN = 6; // ย่อปกเหลือกี่ช่อง ยิ่งน้อยยิ่งฟุ้ง
const SIZE = 160;
const LAYERS = 3;
const FADE_MS = 1200;
// ล็อกความสว่างตามธีม ตัวหนังสือจึงอ่านออกทุกเพลง · [มืดสุด, สว่างสุด]
const LIGHTNESS = { light: [72, 92], dark: [9, 27] };
const MAX_SAT = 0.72;

/** ปรับพิกเซลให้อยู่ในช่วงความสว่างของธีม คงเฉดสีไว้ · แก้ข้อมูลในที่เดิมเพราะเป็นบัฟเฟอร์ของ canvas */
export function tame(data, theme) {
  const [low, high] = LIGHTNESS[theme] ?? LIGHTNESS.light;
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const light = (max + min) / 2;
    const to = (low + (high - low) * light) / 100;
    const spread = max - min;
    const sat = spread === 0 ? 0 : Math.min(MAX_SAT, spread / (1 - Math.abs(2 * light - 1)));
    const chroma = sat * (1 - Math.abs(2 * to - 1));
    [r, g, b].forEach((value, k) => {
      const share = spread === 0 ? 0 : (value - min) / spread;
      data[i + k] = Math.round((to - chroma / 2 + chroma * share) * 255);
    });
  }
  return data;
}

function canvasOf(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function paint(img, theme) {
  const tiny = canvasOf(GRAIN);
  const pen = tiny.getContext('2d', { willReadFrequently: true });
  pen.drawImage(img, img.naturalWidth * 0.22, 0, img.naturalWidth * 0.56, img.naturalHeight, 0, 0, GRAIN, GRAIN);
  const pixels = pen.getImageData(0, 0, GRAIN, GRAIN);
  tame(pixels.data, theme);
  pen.putImageData(pixels, 0, 0);
  // ขยายสองทอด ขั้นเดียวจะเห็นเป็นลายข้าวหลามตัด
  const mid = canvasOf(GRAIN * 5);
  const out = canvasOf(SIZE);
  for (const [from, to] of [[tiny, mid], [mid, out]]) {
    const brush = to.getContext('2d');
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(from, 0, 0, to.width, to.height);
  }
  return out;
}

// ก้อนสีขอบจาง ซ้อนกันแล้วไม่เห็นขอบเหลี่ยม
function blob(source) {
  const canvas = canvasOf(SIZE);
  const pen = canvas.getContext('2d');
  pen.drawImage(source, 0, 0);
  const edge = pen.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.12, SIZE / 2, SIZE / 2, SIZE / 2);
  edge.addColorStop(0, '#000');
  edge.addColorStop(1, '#0000');
  pen.globalCompositeOperation = 'destination-in';
  pen.fillStyle = edge;
  pen.fillRect(0, 0, SIZE, SIZE);
  return canvas;
}

async function load(videoId) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = coverOf(videoId);
  await img.decode();
  return img;
}

export function createCoverFlow(box) {
  let wanted = null;
  let shown = null; // { img, node }

  function show(img) {
    const base = paint(img, document.documentElement.dataset.theme);
    const node = document.createElement('div');
    node.className = 'flow-set';
    node.append(base, ...Array.from({ length: LAYERS }, () => blob(base)));
    box.append(node);
    const old = [...box.children].slice(0, -1);
    node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: 'ease' });
    setTimeout(() => old.forEach((set) => set.remove()), FADE_MS); // แท็บที่ซ่อนไม่ยิง event จบแอนิเมชัน
    shown = { img, node };
  }

  new MutationObserver(() => shown && show(shown.img)).observe(document.documentElement, { attributeFilter: ['data-theme'] });

  return async (videoId) => {
    if (videoId === wanted) return;
    wanted = videoId;
    if (!videoId) {
      shown = null;
      box.replaceChildren();
      return;
    }
    const img = await load(videoId).catch(() => null);
    if (img && wanted === videoId) show(img);
  };
}
