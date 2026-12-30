// รายการยาว: วาดทีละช่วง แล้วมีแถวท้ายให้กดดูต่อหรือย่อกลับ
// ปิดไว้ก่อน (Man 2026-12-27): มีเท่าไรแสดงให้หมด · เปิดกลับ = เปลี่ยนเป็น false
import { svgIcon } from './library-menu.js';

export const SHOW_ALL = true;

// first = จำนวนที่เห็นตอนเปิด · step = เพิ่มครั้งละเท่าไร · redraw = วาดรายการใหม่
export function createLongList({ first, step, redraw }) {
  let limit = first;
  const change = (next) => {
    limit = next;
    redraw();
  };

  function button(icon, label, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.append(svgIcon(icon), label);
    node.onclick = action;
    return node;
  }

  return {
    get limit() { return SHOW_ALL ? Infinity : limit; },
    reset: () => { limit = first; },
    // คืน null เมื่อรายการสั้นพอที่จะเห็นครบอยู่แล้ว
    footer(total) {
      if (SHOW_ALL || total <= first) return null;
      const row = document.createElement('li');
      row.className = 'long-list-row';
      const left = total - limit;
      if (left > 0) row.append(button('down', `ดูอีก ${Math.min(step, left)} เพลง (เหลือ ${left})`, () => change(limit + step)));
      if (limit > first) row.append(button('up', 'ย่อรายการ', () => change(first)));
      return row;
    },
  };
}

const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

// หัววันของ "ประวัติการฟัง" · เพลงที่จดไว้ก่อนเว็บเริ่มเก็บเวลาไม่มี at
export function dayLabel(at, now = Date.now()) {
  if (!at) return 'ก่อนหน้านี้';
  const midnight = (time) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(at)) / 86_400_000);
  if (days <= 0) return 'วันนี้';
  if (days === 1) return 'เมื่อวาน';
  const date = new Date(at);
  const label = `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === new Date(now).getFullYear() ? label : `${label} ${date.getFullYear()}`;
}

/** เวลาที่ฟัง เช่น 14:32 น. · ไม่มีเวลา = ข้อความว่าง */
export function clockLabel(at) {
  if (!at) return '';
  const date = new Date(at);
  const two = (n) => String(n).padStart(2, '0');
  return `${two(date.getHours())}:${two(date.getMinutes())} น.`;
}
