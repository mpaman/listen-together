// ซ่อนแอปใหญ่ตอนเปิดแถบเล็ก (Man ขอ 2026-12-25) · ใช้เฉพาะตอนเปิดเป็นแอป แท็บธรรมดามีแท็บอื่นอยู่ด้วยจึงไม่แตะ
// 1) ย่อจริงด้วย window.minimize ของ Chrome 155+ มีเฉพาะแอปที่ติดตั้ง ครั้งแรก Chrome ถามสิทธิ์ให้เอง
// 2) ย่อไม่ได้: หดหน้าต่างให้เล็กกว่าแถบแล้วซ่อนไว้ข้างใต้ แถบอยู่บนสุดเสมอจึงบังมิด
const KEY = 'listen-together:app-size';
const APP_MODES = ['standalone', 'minimal-ui', 'window-controls-overlay'];
const TUCK_SIDE = 100; // Chrome ปรับให้เป็นขนาดเล็กสุดที่ยอมเอง (วัดได้ 178×100)
const TUCKED_MAX_WIDTH = 250;
const INSET = 8;
const FOLLOW_MS = 120;
const FOCUS_GRACE_MS = 800; // ตอนหดใหม่ ๆ Windows อาจส่งโฟกัสมาเอง ยังไม่ใช่ผู้ใช้เรียกแอปขึ้นมา

export function createAppHider({ win = window, storage = localStorage, now = () => performance.now(), onReturn = () => {} } = {}) {
  const isApp = APP_MODES.some((mode) => win.matchMedia(`(display-mode: ${mode})`).matches);
  const canMinimize = isApp && typeof win.minimize === 'function';
  let permission = null;
  let attempt = null;
  let full = null; // ขนาดก่อนหด · null = ไม่ได้หดอยู่
  let isMinimized = false;
  let tuckedAt = 0;
  let stopFollow = () => {};

  function remember(rect) {
    try {
      storage.setItem(KEY, JSON.stringify(rect));
    } catch { /* เก็บไม่ได้: เสียแค่การคืนขนาดหลังปิดแอปทั้งที่หดอยู่ */ }
  }
  function apply([x, y, width, height]) {
    win.resizeTo(width, height);
    win.moveTo(x, y);
  }
  function untuck() {
    stopFollow();
    if (!full) return;
    const rect = full;
    full = null;
    apply(rect); // ไม่ลบค่าที่จำไว้ เพราะถ้าแอปกำลังปิด คำสั่งนี้ไม่ทันมีผล ครั้งหน้ายังต้องใช้
  }
  // Chrome จำขนาดหน้าต่างแอปไว้ ปิดแอปทั้งที่หดอยู่แล้วเปิดใหม่จะได้หน้าต่างจิ๋ว
  function recover() {
    try {
      const rect = JSON.parse(storage.getItem(KEY));
      if (rect?.length === 4 && win.outerWidth <= TUCKED_MAX_WIDTH) apply(rect);
    } catch { /* ค่าเสีย: ใช้ขนาดที่เปิดมา */ }
  }

  const isMaximized = () => win.outerWidth >= win.screen.availWidth && win.outerHeight >= win.screen.availHeight;

  function tuck(mini) {
    if (isMaximized()) return; // Chrome ไม่ยอมให้หดหน้าต่างที่เต็มจออยู่
    if (!full) {
      full = [win.screenX, win.screenY, win.outerWidth, win.outerHeight];
      remember(full);
    }
    tuckedAt = now();
    let last = '';
    const follow = () => {
      const spot = [mini.screenX + INSET, mini.screenY + INSET];
      if (spot.join() === last) return;
      last = spot.join();
      win.moveTo(...spot);
    };
    win.resizeTo(TUCK_SIDE, TUCK_SIDE);
    follow();
    // จับเวลาจากแถบเล็ก เพราะแอปที่ถูกบังโดน Chrome หน่วงเวลา
    stopFollow();
    const timer = mini.setInterval(follow, FOLLOW_MS);
    stopFollow = () => {
      mini.clearInterval(timer);
      stopFollow = () => {};
    };
  }

  async function minimize() {
    if (!canMinimize || permission?.state === 'denied') return false;
    try {
      await win.minimize();
      isMinimized = true;
      return true;
    } catch {
      return false; // ไม่อนุญาต ปิดคำถามทิ้ง หรือระบบไม่ยอม: ผู้เรียกเลือกทางสำรองเอง
    }
  }

  if (isApp) recover();
  // ผู้ใช้เรียกแอปใหญ่กลับจากทาสก์บาร์ · onReturn ให้ปิดแถบเล็ก เพราะ Man อยากเห็นทีละอันเดียว
  win.addEventListener('focus', () => {
    if (!full && !isMinimized) return;
    if (full && !isMinimized && now() - tuckedAt < FOCUS_GRACE_MS) return;
    isMinimized = false;
    untuck();
    onReturn();
  });
  const ready = canMinimize
    ? win.navigator.permissions.query({ name: 'window-management' }).then((status) => { permission = status; }, () => {})
    : Promise.resolve();

  return {
    ready,
    /** เรียกก่อนขอหน้าต่างลอยโดยไม่มี await คั่น: Chrome ตรวจการกดตอนเรียก แต่หักสิทธิ์ทีหลัง คลิกเดียวจึงได้ทั้งคู่ */
    begin() {
      attempt = minimize();
    },
    /** เรียกเมื่อหน้าต่างลอยเปิดแล้ว */
    async hide(mini) {
      if (!isApp || (await attempt) || mini.closed) return;
      tuck(mini);
    },
    canHideAll: () => canMinimize && permission?.state !== 'denied',
    async hideAll() {
      if (isMinimized) return true;
      if (permission?.state !== 'granted') {
        untuck(); // คำถามของ Chrome ขึ้นที่แอปใหญ่ ต้องเห็นก่อนถึงจะตอบได้
        win.focus();
      }
      return minimize();
    },
    async show() {
      if (isMinimized) {
        isMinimized = false;
        await win.restore().catch(() => {}); // เรียกไม่ขึ้น ผู้ใช้ยังกดที่ทาสก์บาร์ได้
      }
      untuck();
      win.focus();
    },
    miniClosed() {
      stopFollow();
      if (!isMinimized) untuck();
    },
  };
}
