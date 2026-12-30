// Space = เล่น/หยุดเพลง เหมือนเว็บเพลงทั่วไป
// ดักก่อนปุ่มอื่น (capture) เพราะคลิกแถวเพลงแล้วโฟกัสค้างที่แถวนั้น กด Space จะกลายเป็นกดแถวซ้ำแทนที่จะหยุดเพลง
export const TYPING = 'input:not([type="range"]), textarea, select, [contenteditable]';
export const PRESSABLE = 'button, a[href], summary, [role="button"], [tabindex]';

function isPlayKey(e, { byKeys, busy }) {
  if (busy || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  // หน้าต่างเพลงลอยอยู่ใน shadow DOM ตรงนี้เห็น target เป็นกล่องนอก ต้องถามหาตัวที่กดจริง
  const target = e.composedPath()[0];
  if (target.closest?.(TYPING)) return false;
  return !(byKeys && target.closest?.(PRESSABLE)); // ไล่ปุ่มด้วย Tab อยู่ Space ต้องกดปุ่มนั้น
}

/** isBusy() = เปิดเกมหรือมีกล่องเปิดอยู่ · byKeys() = กำลังใช้คีย์บอร์ดไล่ปุ่ม · press() = เล่น/หยุด */
export function bindPlayKey({ root = document, isBusy, byKeys, press }) {
  let held = false; // ปุ่มที่กดอยู่ตอนนี้เป็นของเรา
  function take(e) {
    e.preventDefault();
    e.stopPropagation();
  }
  root.addEventListener('keydown', (e) => {
    if (e.code !== 'Space') return;
    if (!e.repeat) held = isPlayKey(e, { byKeys: byKeys(), busy: isBusy() });
    if (!held) return;
    take(e);
    if (!e.repeat) press();
  }, true);
  // Firefox กดปุ่มที่โฟกัสอยู่ตอนปล่อย Space ถึงจะกันไว้ตอนกดแล้วก็ตาม
  root.addEventListener('keyup', (e) => {
    if (e.code !== 'Space' || !held) return;
    held = false;
    take(e);
  }, true);
}
