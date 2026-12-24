// ท่าทางบนแถวคิว: เมาส์กดลากเพื่อย้าย · นิ้วกดค้างแล้วลากเพื่อย้าย ปัดซ้ายเพื่อเอาออก
// ใช้ pointer events เพราะ HTML5 drag บนมือถือลากไม่ได้ · ระหว่างลากเลื่อนด้วย transform ไม่ย้าย DOM จริง
import { move } from './motion.js';

const EDGE_PX = 40; // ลากเข้าใกล้ขอบรายการ → เลื่อนรายการตาม
const EDGE_SCROLL_STEP = 10;
const MOUSE_SLOP = 6;
const TOUCH_SLOP = 10;
const HOLD_MS = 380;
const SWIPE_AWAY = 90;

/** onMove(id, ลำดับในคิวทั้งคิว) · onSwipe(id) · isLocked() = ห้ามแตะ (กำลังเลือกหลายเพลง) */
export function createQueueDrag(list, { onMove, onSwipe, onEnd, isLocked }) {
  let press = null; // กดอยู่แต่ยังไม่รู้ว่าจะลากหรือปัด
  let drag = null;
  let swipe = null;
  let justMoved = false;

  // ย้ายได้เฉพาะเพลงที่รอเล่น เพลงที่เล่นอยู่และเล่นไปแล้วอยู่ที่เดิม
  const rowsOf = () => [...list.querySelectorAll(':scope > .is-next')];
  const contentY = (clientY) => clientY - list.getBoundingClientRect().top + list.scrollTop;

  function startDrag() {
    const { row, y, id } = press;
    clearTimeout(press.timer);
    press = null;
    const rows = rowsOf();
    const from = rows.indexOf(row);
    if (from === -1 || rows.length < 2) return;
    list.setPointerCapture(id);
    const top = list.getBoundingClientRect().top - list.scrollTop;
    const centers = rows.map((r) => {
      const rect = r.getBoundingClientRect();
      return rect.top - top + rect.height / 2;
    });
    drag = { row, rows, from, to: from, centers, shift: row.offsetHeight, startY: contentY(y), id, first: Number(rows[0].dataset.index) };
    row.classList.add('is-dragging');
    list.classList.add('is-sorting');
  }

  function moveDrag(e) {
    // มือถือคิวไม่มีกรอบเลื่อนของตัวเอง ทั้งแผ่นกำลังเล่นเลื่อนแทน
    const scroller = list.scrollHeight > list.clientHeight + 1 ? list : document.getElementById('app');
    const box = scroller.getBoundingClientRect();
    if (e.clientY < box.top + EDGE_PX) scroller.scrollTop -= EDGE_SCROLL_STEP;
    else if (e.clientY > box.bottom - EDGE_PX) scroller.scrollTop += EDGE_SCROLL_STEP;
    const dy = contentY(e.clientY) - drag.startY;
    const center = drag.centers[drag.from] + dy;
    // ลำดับใหม่ = จำนวนแถวอื่นที่อยู่เหนือจุดกึ่งกลางของแถวที่ลาก
    const to = drag.centers.filter((c, i) => i !== drag.from && c < center).length;
    drag.to = to;
    drag.row.style.transform = `translateY(${dy}px)`;
    drag.rows.forEach((r, i) => {
      if (i === drag.from) return;
      let offset = 0;
      if (i < drag.from && i >= to) offset = drag.shift;
      else if (i > drag.from && i <= to) offset = -drag.shift;
      r.style.transform = offset ? `translateY(${offset}px)` : '';
    });
  }

  function endDrag(cancelled) {
    const { row, rows, from, to, first } = drag;
    drag = null;
    for (const r of rows) r.style.transform = '';
    row.classList.remove('is-dragging');
    list.classList.remove('is-sorting');
    if (!cancelled && to !== from) {
      const rest = rows.filter((r) => r !== row);
      // วางให้เห็นทันที ไม่ต้องรอ server ตอบ
      if (to >= rest.length) rest.at(-1).after(row);
      else rest[to].before(row);
      onMove(row.dataset.id, first + to);
    }
    onEnd();
  }

  async function endSwipe(cancelled) {
    const { row, inner, dx } = swipe;
    swipe = null;
    if (!cancelled && dx < -SWIPE_AWAY) {
      onSwipe(row.dataset.id);
      return onEnd();
    }
    inner.style.transform = '';
    await move(inner, [{ transform: `translateX(${dx}px)` }, { transform: 'none' }]);
    row.classList.remove('is-swiping');
    onEnd();
  }

  list.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.song');
    if (!row || e.button || drag || swipe || isLocked() || e.target.closest('button, .suggest-block')) return;
    const touch = e.pointerType !== 'mouse';
    press = { row, x: e.clientX, y: e.clientY, id: e.pointerId, touch, timer: 0 };
    if (touch) press.timer = setTimeout(() => press && startDrag(), HOLD_MS);
  });
  list.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) return moveDrag(e);
    if (swipe?.id === e.pointerId) {
      swipe.dx = Math.min(0, e.clientX - swipe.x);
      swipe.inner.style.transform = `translateX(${swipe.dx}px)`;
      return;
    }
    if (press?.id !== e.pointerId) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (Math.hypot(dx, dy) < (press.touch ? TOUCH_SLOP : MOUSE_SLOP)) return;
    if (!press.touch) return startDrag();
    clearTimeout(press.timer);
    if (dx < 0 && Math.abs(dx) > Math.abs(dy)) {
      swipe = { row: press.row, inner: press.row.querySelector('.song-in'), x: press.x, dx, id: e.pointerId };
      swipe.row.classList.add('is-swiping');
      list.setPointerCapture(e.pointerId);
    }
    press = null;
  });
  const finish = (e) => {
    if (press?.id === e.pointerId) {
      clearTimeout(press.timer);
      press = null;
    }
    const mine = drag?.id === e.pointerId || swipe?.id === e.pointerId;
    if (!mine) return;
    // ปล่อยมือหลังลากหรือปัด เบราว์เซอร์ยังยิง click ตามมา ต้องไม่กลายเป็นกดเล่นเพลง
    justMoved = true;
    setTimeout(() => { justMoved = false; }, 60);
    const cancelled = e.type === 'pointercancel';
    if (drag) endDrag(cancelled);
    else endSwipe(cancelled);
  };
  list.addEventListener('pointerup', finish);
  list.addEventListener('pointercancel', finish);
  list.addEventListener('click', (e) => {
    if (!justMoved) return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  // กดค้างแล้วลาก: กันหน้าเลื่อนตามนิ้ว และกันเมนูของรูปภาพเด้งบน Android
  list.addEventListener('touchmove', (e) => (drag || swipe) && e.cancelable && e.preventDefault(), { passive: false });
  list.addEventListener('contextmenu', (e) => (press?.touch || drag) && e.preventDefault());
  list.addEventListener('dragstart', (e) => e.preventDefault());

  // คีย์บอร์ด: Alt + ลูกศรขึ้น/ลง ย้ายทีละช่อง
  list.addEventListener('keydown', (e) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const rows = rowsOf();
    const at = rows.indexOf(e.target.closest('.is-next'));
    const to = at + (e.key === 'ArrowUp' ? -1 : 1);
    if (at < 0 || to < 0 || to >= rows.length) return;
    e.preventDefault();
    onMove(rows[at].dataset.id, Number(rows[to].dataset.index));
  });

  return { isDragging: () => drag !== null || swipe !== null };
}
