// ปิดหน้าเกมแล้วคืนหน่วยความจำการ์ดจอและหยุดวนเฟรม เปิดใหม่จึงขอคืน
// ปล่อย WebGL context ทั้งก้อนแทนการไล่ dispose ทีละชิ้น: ของในฉาก ปุ่ม และตำแหน่งตัวละครยังอยู่ครบ three.js ส่งขึ้นการ์ดจอใหม่ให้เอง
// ภาพที่อบไว้ในการ์ดจออย่างเดียวจะหาย เจ้าของต้องอบใหม่ใน event webglcontextrestored (lounge-detail.js, uno-space.js)

export const SLEEP_AFTER_MS = 5000; // เผื่อกดปิดแล้วเปิดใหม่ทันที จะได้ไม่ต้องรอโหลด
const RESTORE_WAIT_MS = 8000;
export const HARD_CAP_MS = 60_000; // ค้างบนแท่นที่ขยับตลอดก็ต้องได้หลับ

export function createSleeper(renderer, { onSleep, onWake, onFail }) {
  const canvas = renderer.domElement;
  let state = 'awake'; // awake → losing → asleep → waking → awake
  let hiddenAt = null;
  let wanted = false;
  let giveUp = 0;

  function restore() {
    state = 'waking';
    giveUp = setTimeout(onFail, RESTORE_WAIT_MS);
    renderer.forceContextRestore();
  }

  canvas.addEventListener('webglcontextlost', () => {
    if (state !== 'losing') return;
    state = 'asleep';
    // เบราว์เซอร์ยอมให้ขอคืนหลัง event นี้จบแล้วเท่านั้น
    if (wanted) setTimeout(() => state === 'asleep' && restore(), 0);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (state !== 'waking') return;
    clearTimeout(giveUp);
    state = 'awake';
    hiddenAt = null;
    onWake();
  });

  return {
    /** เรียกทุกเฟรม · คืน true = หลับแล้ว ห้ามขอเฟรมถัดไป */
    tick(now, { visible, still, busy }) {
      if (state !== 'awake') return true;
      if (visible) {
        hiddenAt = null;
        return false;
      }
      hiddenAt ??= now;
      const hidden = now - hiddenAt;
      if (busy || hidden < SLEEP_AFTER_MS || (!still && hidden < HARD_CAP_MS)) return false;
      if (renderer.getContext().isContextLost()) return false;
      state = 'losing';
      wanted = false;
      onSleep();
      renderer.forceContextLoss();
      return true;
    },
    wake() {
      wanted = true;
      if (state === 'asleep') restore();
    },
    asleep: () => state !== 'awake',
  };
}
