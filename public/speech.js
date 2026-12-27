// คำพูดบนหัวตัวละคร: พูดรัวแล้วซ้อนขึ้นไป กล่องเก่าเล็กและจางลง (Man เลือกแบบ 2026-12-27)
import { move } from './motion.js';

export const MAX_BUBBLES = 3;
export const MAX_LETTERS = 110;
const EDGE = 8;
const BASE_MS = 3500;
const LETTER_MS = 75;
const LONGEST_MS = 11_000;
const LEAVE_MS = 260;

const segmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });
const letters = (text) => Array.from(segmenter.segment(text), (s) => s.segment);

export function clip(text) {
  const all = letters(text);
  return all.length > MAX_LETTERS ? `${all.slice(0, MAX_LETTERS).join('')}…` : text;
}
/** ข้อความยาวค้างนานกว่า จะได้อ่านทัน */
export const readMs = (text) => Math.min(LONGEST_MS, BASE_MS + letters(text).length * LETTER_MS);

/** เลื่อนกล่องกว้าง width ที่มีจุดกลาง x ให้อยู่ในจอ · กว้างกว่าจอ = ชิดซ้าย จะได้อ่านจากต้นประโยค */
export function shiftInside(x, width, screen) {
  const left = x - width / 2;
  const right = Math.max(EDGE, screen - EDGE - width);
  return Math.round(Math.min(Math.max(left, EDGE), right) - left);
}

/** node = กล่องรวม ใส่ไว้บนสุดของป้ายชื่อ */
export function createSpeech() {
  const node = document.createElement('div');
  node.className = 'lounge-says';
  const timers = new Map();
  const size = { width: 0, height: 0 };
  let shift = 0;

  function measure() {
    size.width = node.offsetWidth;
    size.height = node.offsetHeight;
  }
  function settle() {
    [...node.children].forEach((bubble, i, all) => bubble.classList.toggle('is-old', i < all.length - 1));
    measure();
  }
  function drop(bubble) {
    clearTimeout(timers.get(bubble));
    timers.delete(bubble);
    bubble.remove();
    settle();
  }
  async function leave(bubble) {
    bubble.classList.add('is-gone');
    await new Promise((resolve) => { setTimeout(resolve, LEAVE_MS); });
    if (timers.has(bubble)) drop(bubble);
  }

  return {
    node,
    /** alone = คำอุทาน ไม่ซ้อนกับของเดิม */
    say(raw, { alone = false } = {}) {
      const text = clip(raw);
      const bubble = document.createElement('div');
      bubble.className = 'lounge-bubble';
      bubble.textContent = text;
      if (alone) [...node.children].forEach(drop);
      node.append(bubble);
      while (node.children.length > MAX_BUBBLES) drop(node.firstChild);
      timers.set(bubble, setTimeout(() => leave(bubble), readMs(text)));
      settle();
      move(bubble, [{ opacity: 0, transform: 'translateY(6px) scale(0.7)' }, { opacity: 1, transform: 'none' }], { ms: 240 });
    },
    /** เรียกทุกเฟรม: ใช้ขนาดที่วัดไว้แล้ว ห้ามอ่านจาก DOM ตรงนี้ · คืนระยะที่ป้ายต้องเลื่อนลงให้พ้นขอบบน */
    place(x, y, below, screen) {
      if (!node.children.length) return 0;
      const top = () => y - below - size.height;
      while (top() < EDGE && node.children.length > 1) drop(node.firstChild);
      const next = shiftInside(x, size.width, screen);
      if (next !== shift) {
        shift = next;
        node.style.setProperty('--dx', `${next}px`);
      }
      return Math.max(0, EDGE - top());
    },
    clear() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    },
  };
}
