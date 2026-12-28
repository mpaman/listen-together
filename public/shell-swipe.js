// ปัดนิ้วหุบ/กางเมนูซ้ายกับแผงเพลงขวาบนแท็บเล็ต (Man 2026-12-28)
// หน้าอื่นไม่จับกลางจอ เพราะชั้นปกเลื่อนข้างอยู่แล้ว ปัดได้ที่ตัวเมนู ตัวแผง และขอบขวา
const SLOP = 10; // ขยับเท่านี้ค่อยตัดสินว่าเลื่อนขึ้นลงหรือปัดข้าง
const FAR = 48; // ปัดถึงนี่ถือว่าตั้งใจ สั่งเลยไม่รอยกนิ้ว
const CLICK_MS = 400;

/** dir = -1 ปัดซ้าย, 1 ปัดขวา → [ฝั่ง, 'on' | 'off'] หรือ null ถ้าทางนั้นไม่มีอะไรให้ทำ */
export function swipeGoal({ zone, dir, side, panel }) {
  const left = dir < 0;
  if (zone === 'side') return (side === 'on') === left ? ['side', left ? 'off' : 'on'] : null;
  if (zone === 'panel') return left ? null : ['panel', 'off']; // ปัดซ้ายในคิวคือเอาเพลงออก
  if (zone === 'edge') return left ? ['panel', 'on'] : null;
  // กลางหน้ากำลังเล่น: เก็บฝั่งที่เปิดอยู่ก่อน ปัดซ้ำทางเดิมจึงกางอีกฝั่ง
  if (left) return side === 'on' ? ['side', 'off'] : panel === 'off' ? ['panel', 'on'] : null;
  return panel === 'on' ? ['panel', 'off'] : side === 'off' ? ['side', 'on'] : null;
}

/** zoneOf(target) → 'side' | 'panel' | 'edge' | 'stage' | null · apply(ฝั่ง, สถานะใหม่) */
export function bindShellSwipe(app, { zoneOf, state, apply }) {
  let press = null;
  let swipedAt = -Infinity;

  app.addEventListener('pointerdown', (e) => {
    press = null;
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const zone = zoneOf(e.target);
    if (zone) press = { id: e.pointerId, zone, x: e.clientX, y: e.clientY, goal: null };
  });
  app.addEventListener('pointermove', (e) => {
    if (press?.id !== e.pointerId) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!press.goal) {
      if (Math.hypot(dx, dy) < SLOP) return;
      press.goal = Math.abs(dx) > Math.abs(dy) ? swipeGoal({ zone: press.zone, dir: Math.sign(dx), ...state() }) : null;
      press.dir = Math.sign(dx);
      // กดค้างลากเรียงคิวอยู่ ไม่ใช่การปัด
      if (!press.goal || app.querySelector('.is-sorting')) press = null;
    }
    if (!press || dx * press.dir < FAR) return;
    const { goal } = press;
    press = null;
    swipedAt = performance.now();
    apply(...goal);
  });
  const stop = () => { press = null; };
  app.addEventListener('pointerup', stop);
  app.addEventListener('pointercancel', stop);
  // บางเบราว์เซอร์ยิง click ตามหลังปัด ต้องไม่กลายเป็นกดเมนูหรือเล่นเพลง
  app.addEventListener('click', (e) => {
    if (performance.now() - swipedAt > CLICK_MS) return;
    swipedAt = -Infinity;
    e.preventDefault();
    e.stopPropagation();
  }, true);
}
