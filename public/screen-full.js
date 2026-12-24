// ดู MV/ปก/เนื้อเพลงเต็มจอ (เฉพาะเครื่องนี้)
// ใช้ Fullscreen API กับกรอบ .screen ทั้งกรอบ ไม่ใช่กับ iframe → ปก/เนื้อเพลงที่บังวิดีโออยู่ก็เต็มจอตามไปด้วย
// iPhone Safari ไม่มี requestFullscreen ให้ element ทั่วไป → ขยายด้วย CSS (.is-max = fixed เต็มหน้า) แทน
// openBtn = ปุ่มเดียวหรือหลายปุ่ม (หน้าหลัก + หน้าเกม) · onChange = เรียกทุกครั้งที่เข้า/ออกเต็มจอ
export function createScreenFull({ screen, openBtn, closeBtn, onChange }) {
  const openBtns = [openBtn].flat().filter(Boolean);
  const native = typeof screen.requestFullscreen === 'function';
  let maxed = false; // โหมด CSS สำรอง

  const isOn = () => document.fullscreenElement === screen || maxed;
  const sync = () => {
    const on = isOn();
    screen.classList.toggle('is-full', on);
    for (const btn of openBtns) btn.setAttribute('aria-pressed', String(on));
    closeBtn.hidden = !on;
    onChange?.(on);
  };

  const fallback = () => {
    if (isOn()) return;
    maxed = true;
    sync();
  };

  async function enter() {
    if (!native) return fallback();
    // ถูกปฏิเสธ (เช่นหน้าเว็บอยู่ใน iframe/webview ที่ไม่ให้เต็มจอ) → ใช้โหมด CSS
    // เจอจริง: บางที่ยิง fullscreenerror แต่ promise ไม่จบเลย → ดักทั้ง event และตั้งเวลากันค้าง
    document.addEventListener('fullscreenerror', fallback, { once: true });
    const timer = setTimeout(fallback, 1500);
    try {
      await screen.requestFullscreen({ navigationUI: 'hide' });
      // มือถือแนวตั้ง: พยายามหมุนเป็นแนวนอนให้วิดีโอเต็ม (บางเครื่องไม่ยอม ก็ไม่เป็นไร)
      await window.screen.orientation?.lock?.('landscape').catch(() => {});
    } catch {
      fallback();
    } finally {
      clearTimeout(timer);
      document.removeEventListener('fullscreenerror', fallback);
    }
  }

  async function exit() {
    if (maxed) {
      maxed = false;
      sync();
      return;
    }
    if (document.fullscreenElement === screen) await document.exitFullscreen().catch(() => {});
  }

  for (const btn of openBtns) btn.addEventListener('click', () => (isOn() ? exit() : enter()));
  closeBtn.addEventListener('click', exit);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement === screen) maxed = false; // เต็มจอจริงมาทีหลังโหมด CSS → ใช้ของจริงแทน
    sync();
  });
  // Esc ออกจากโหมด CSS (โหมด native เบราว์เซอร์จัดการเอง)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && maxed) exit();
  });
  sync();
  return { isOn, exit, toggle: () => (isOn() ? exit() : enter()) };
}
