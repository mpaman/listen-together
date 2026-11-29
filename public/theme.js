// ธีมสว่าง/มืด: ปุ่มบนแถบหัววน "ตามเครื่อง → สว่าง → มืด" แล้วจำไว้ในเครื่องนี้
// ค่าเริ่มแรกถูกตั้งตั้งแต่สคริปต์สั้นใน <head> ของ index.html (กันหน้ากระพริบสีผิดก่อนโหลด module) — ใช้ key เดียวกัน
const KEY = 'listen-together:theme';
const ORDER = ['system', 'light', 'dark'];
const LABEL = { system: 'ธีม: ตามเครื่อง', light: 'ธีม: สว่าง', dark: 'ธีม: มืด' };
// สีแถบ browser บนมือถือ ให้ตรงกับพื้นของธีม (ค่าเดียวกับ --bg ใน style.css)
const BAR_COLOR = { light: '#f4efe6', dark: '#1a1817' };

function readMode() {
  try {
    const saved = localStorage.getItem(KEY);
    return ORDER.includes(saved) ? saved : 'system';
  } catch {
    return 'system'; // โหมดส่วนตัวบางเบราว์เซอร์ห้ามอ่าน localStorage
  }
}

export function createThemeToggle(button) {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let mode = readMode();

  function apply() {
    const resolved = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[resolved]);
    button.dataset.mode = mode;
    button.setAttribute('aria-label', `${LABEL[mode]} (กดเพื่อเปลี่ยน)`);
    button.title = LABEL[mode];
  }

  button.addEventListener('click', () => {
    mode = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      // จำไม่ได้ก็ยังเปลี่ยนธีมได้ แค่รีโหลดแล้วกลับเป็นค่าเดิม
    }
    apply();
  });
  // ตั้งเป็น "ตามเครื่อง" แล้วเครื่องสลับมืด/สว่างเอง (เช่นตอนค่ำ) → เปลี่ยนตามทันที
  media.addEventListener('change', () => mode === 'system' && apply());
  apply();
}
