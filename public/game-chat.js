// ประวัติแชทลอยมุมขวาล่างของเกม (Man เลือกแบบ "เม็ดใส" 2026-12-27)
// ข้อความใหม่ขึ้นแล้วจางเอง · คลิกช่องพิมพ์แล้วโผล่ครบ เลื่อนดูย้อนได้ ไม่ต้องออกจากเกม
import { canMove, move } from './motion.js';

const FRESH_MS = 8000;
const KEEP = 50; // เท่าที่ server เก็บไว้ให้
const NEAR_END_PX = 30;
const GAP_PX = 4;
const MINE = '#ffb199';
const COLORS = ['#a5dbff', '#cdeea6', '#ffd98a', '#e3c4ff', '#9fe8d4', '#ffc0dc'];

/** ชื่อเดิมได้สีเดิมทุกเครื่อง */
export const colorOf = (name) => COLORS[[...name].reduce((sum, ch) => (sum * 31 + ch.codePointAt(0)) >>> 0, 7) % COLORS.length];

export function createGameChat({ view, input, isMine, textOf }) {
  const box = document.createElement('div');
  box.className = 'game-chat';
  const list = document.createElement('ol');
  list.setAttribute('role', 'log');
  list.setAttribute('aria-label', 'ประวัติแชท');
  box.append(list);
  view.append(box);

  const toEnd = () => { list.scrollTop = list.scrollHeight; };
  function row(msg) {
    const li = document.createElement('li');
    const name = document.createElement('b');
    name.textContent = msg.name;
    name.style.color = isMine(msg) ? MINE : colorOf(msg.name);
    li.append(name, ' ', textOf(msg));
    return li;
  }

  input.addEventListener('focus', () => {
    view.classList.add('is-chatting');
    toEnd();
  });
  input.addEventListener('blur', () => {
    view.classList.remove('is-chatting');
    toEnd();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    input.blur();
    view.focus({ preventScroll: true }); // กลับไปเดินต่อได้ทันที
  });
  // กดในประวัติแล้วช่องพิมพ์ต้องไม่หลุดโฟกัส ไม่งั้นประวัติหายระหว่างเลื่อนอ่าน
  box.addEventListener('mousedown', (e) => e.preventDefault());

  return {
    /** จออื่นบังหรืออยู่ในโหมดที่ซ่อนประวัติ = false ให้ใช้ข้อความเด้งแบบเดิม */
    visible: () => !document.hidden && box.offsetParent !== null,
    history(messages) {
      list.replaceChildren(...messages.slice(-KEEP).map(row));
      toEnd();
    },
    add(msg) {
      const atEnd = list.scrollHeight - list.clientHeight - list.scrollTop < NEAR_END_PX;
      const li = row(msg);
      li.classList.add('is-fresh');
      setTimeout(() => li.classList.remove('is-fresh'), FRESH_MS);
      list.append(li);
      while (list.children.length > KEEP) list.firstChild.remove();
      if (!atEnd && !isMine(msg)) return; // กำลังเลื่อนอ่านของเก่าอยู่ อย่าดึงกลับ
      toEnd();
      if (!canMove() || !this.visible()) return;
      // ขยับทั้งรายการ ไม่ใช่ทีละแถว: แถวที่ถูกเลื่อนลงจะยืดความสูงที่เลื่อนได้ แล้วข้อความรัว ๆ ไปไม่ถึงท้ายสุด
      move(list, [{ transform: `translateY(${li.offsetHeight + GAP_PX}px)` }, { transform: 'none' }], { ms: 260 });
    },
  };
}
