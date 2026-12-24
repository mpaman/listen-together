// การเคลื่อนไหวที่สั่งจากโค้ด (แผ่นสไลด์ ปกบินเข้าคิว แถวเลื่อนตำแหน่ง) · จังหวะเดียวกันทั้งเว็บ
const MS = 340;
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

export const canMove = () => !still?.matches && !document.hidden;

/** เล่นจบแล้ว resolve เสมอ แท็บที่ถูกซ่อนจะหยุดเดินภาพ จึงมีเวลาสำรองไม่ให้ขั้นถัดไปค้าง */
export function move(node, frames, { ms = MS, delay = 0, hold = false } = {}) {
  if (!node || !canMove()) return Promise.resolve();
  const animation = node.animate(frames, { duration: ms, delay, easing: EASE, fill: hold ? 'both' : 'backwards' });
  const spare = new Promise((resolve) => { setTimeout(resolve, ms + delay + 120); });
  return Promise.race([animation.finished.catch(() => {}), spare]);
}

export const pop = (node) => move(node, [{ transform: 'scale(0.55)' }, { transform: 'scale(1.18)', offset: 0.6 }, { transform: 'none' }]);

/** ปกเพลงบินจากแถวที่กดไปหาปุ่มคิว บอกว่าเพลงไปอยู่ตรงไหน */
export async function fly(img, target) {
  if (!img || !target?.clientWidth || !canMove()) return;
  const from = img.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const copy = document.createElement('img');
  copy.src = img.currentSrc || img.src;
  copy.alt = '';
  copy.className = 'fly';
  Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(copy);
  const end = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`;
  await move(copy, [{ transform: 'none', opacity: 1 }, { transform: end, opacity: 0.7 }], { ms: 460, hold: true });
  copy.remove();
  pop(target);
}
