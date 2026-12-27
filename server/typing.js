// สถานะ "กำลังพิมพ์" ของหนึ่งคน · ส่งแค่ว่าพิมพ์อยู่หรือไม่ ไม่ส่งตัวข้อความ
import { createChatLimiter } from './chat.js';

export const TYPING_BURST = 20;
export const TYPING_WINDOW_MS = 10_000;

/** รับค่าดิบจาก client คืน true/false ที่ต้องบอกเพื่อน หรือ null = ไม่ต้องส่ง */
export function createTypingGate() {
  const allow = createChatLimiter(TYPING_BURST, TYPING_WINDOW_MS);
  let on = false;
  return (raw, now) => {
    const next = raw === true;
    if (!next && !on) return null;
    if (!allow(now)) return null; // ส่งถี่ผิดปกติ ปล่อยให้จุดฝั่งเพื่อนหมดเวลาเอง
    on = next;
    return next;
  };
}
