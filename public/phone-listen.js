// ฟังเพลงบนมือถือและ iPad: YouTube ที่ฝังในเว็บเล่นต่อหลังพับจอไม่ได้ (กฎของ YouTube)
// จึงทำสามอย่างแทน คือไม่ฝืนตอนระบบหยุดให้ กันจอดับระหว่างฟัง และส่งต่อไปแอป YouTube ที่วินาทีเดิม

export const HIDE_PAUSE_MS = 4000; // หยุดภายในเวลานี้หลังพับจอ = ระบบหยุดให้ ไม่ใช่คนกด

// พับจอแล้วระบบหยุดเพลง: ถ้ายังสั่งเล่นซ้ำจะไม่ติด แล้วเว็บจะเข้าใจผิดว่าเบราว์เซอร์บล็อกเสียงและปิดเสียงเอง
// จบเพลงหรือกำลังโหลดไม่นับ เครื่องที่ระบบยอมให้เล่นต่อจึงยังไปเพลงถัดไปได้
export function createRest({ touch }) {
  let hiddenAt = null;
  let resting = false;
  return {
    hide(now) {
      hiddenAt = now;
      resting = false;
    },
    show() {
      hiddenAt = null;
      resting = false;
    },
    /** เรียกทุกรอบ · คืน true = ปล่อยตัวเล่นไว้ รอผู้ใช้กลับมา */
    check(paused, now) {
      if (!touch || hiddenAt === null || !paused) resting = false;
      else if (now - hiddenAt < HIDE_PAUSE_MS) resting = true;
      return resting;
    },
  };
}

export const watchUrl = (videoId, seconds) =>
  `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}&t=${Math.max(0, Math.floor(seconds || 0))}s`;
