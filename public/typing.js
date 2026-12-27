// บอกเพื่อนว่าเรากำลังพิมพ์ · ส่งซ้ำเป็นระยะระหว่างพิมพ์ คนที่เพิ่งเข้าห้องจะได้เห็นด้วย
const BEAT_MS = 2500;
const IDLE_MS = 4000; // หยุดพิมพ์นานเท่านี้ = เลิกแสดง แม้ข้อความยังค้างในช่อง
export const TYPING_TTL_MS = 6000; // ฝั่งคนดู: เน็ตเพื่อนหลุดกลางคัน จุดต้องหายเอง

export function createTypingSender(send, now = Date.now) {
  let on = false;
  let sentAt = 0;
  let idle = 0;
  function stop() {
    clearTimeout(idle);
    if (!on) return;
    on = false;
    send(false);
  }
  return {
    stop,
    input(text) {
      if (!text.trim()) return stop();
      clearTimeout(idle);
      idle = setTimeout(stop, IDLE_MS);
      if (on && now() - sentAt < BEAT_MS) return undefined;
      on = true;
      sentAt = now();
      return send(true);
    },
  };
}
