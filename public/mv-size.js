// ขนาดจอในหน้าเพลง · เลือกต่อเครื่อง ไม่กระทบคนอื่นในห้อง · ทุกอย่างอยู่ในเมนูจุดสามจุดข้างปุ่มสลับจอ
// ทำด้วย CSS ล้วน (--mv-scale + body[data-mv-theater]) ไม่ย้าย/สร้างตัวเล่นใหม่ เพราะถอดตัวเล่น YouTube ออกจากหน้า = เพลงหยุด
import { menuItem, openMenu } from './library-menu.js';

const SCALE_KEY = 'listen-together:mv-scale';
const THEATER_KEY = 'listen-together:mv-theater';
export const SIZES = [['จอเล็ก', 0.5], ['จอกลาง', 0.75], ['จอเต็มกรอบ', 1]];
const wideQuery = globalThis.matchMedia?.('(min-width: 901px)');

// ค่าที่เคยลากไว้อิสระ (รุ่นก่อน) → ขนาดที่ใกล้ที่สุดในเมนู
export const nearestSize = (v) => SIZES.map(([, size]) => size).reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // โหมดส่วนตัวบางเบราว์เซอร์เขียน localStorage ไม่ได้ → ใช้ได้แค่รอบนี้
  }
}

export function createMvSize({ button, onFullscreen }) {
  let scale = nearestSize(Number(read(SCALE_KEY) ?? 1));
  let theater = read(THEATER_KEY) === '1';

  function apply() {
    document.body.style.setProperty('--mv-scale', String(scale));
    document.body.toggleAttribute('data-mv-theater', theater && wideQuery.matches);
  }
  function setScale(next) {
    scale = next;
    write(SCALE_KEY, String(scale));
    apply();
  }
  function toggleTheater() {
    theater = !theater;
    write(THEATER_KEY, theater ? '1' : '0');
    apply();
  }

  button.addEventListener('click', () => openMenu(button, [
    menuItem('expand', 'เต็มจอ', onFullscreen),
    ...SIZES.map(([label, size]) => menuItem(size === scale ? 'check' : 'video', label, () => setScale(size))),
    ...(wideQuery.matches ? [menuItem('theater', theater ? 'ปิดโหมดโรงหนัง' : 'โหมดโรงหนัง', toggleTheater)] : []),
  ]));
  wideQuery.addEventListener('change', apply);
  apply();
}
