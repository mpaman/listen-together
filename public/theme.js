// ธีมของหน้าเว็บ (ตามเครื่อง/สว่าง/มืด) · เทศกาลเปลี่ยนแค่ฉากในเกมผ่าน data-scene-theme
const KEY = 'listen-together:theme';
const ORDER = ['system', 'light', 'dark'];
const BAR_COLOR = { light: '#ffffff', dark: '#1f1f1f' };
const MAX_WAIT_MS = 2_147_483_647; // setTimeout รับได้ไม่เกินนี้

function readMode() {
  try {
    const saved = localStorage.getItem(KEY);
    return ORDER.includes(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

/** buttons = ปุ่มเลือกธีมในหน้าตั้งค่า แต่ละปุ่มมี data-mode */
export function createTheme(buttons) {
  const root = document.documentElement;
  const schedule = JSON.parse(document.getElementById('seasonal-themes').textContent)
    .map(({ scene, start, end }) => ({ scene, start: Date.parse(start), end: Date.parse(end) }));
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let mode = readMode();
  let timer;

  function paint() {
    const resolved = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
    root.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[resolved]);
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }

  function setScene() {
    clearTimeout(timer);
    const now = Date.now();
    root.dataset.sceneTheme = schedule.find(({ start, end }) => start <= now && now < end)?.scene ?? '';
    // ปลุกแท็บเมื่อถึงรอยต่อของฤดูกาล
    const next = Math.min(...schedule.flatMap(({ start, end }) => [start, end]).filter((date) => date > now));
    if (Number.isFinite(next)) timer = setTimeout(setScene, Math.min(next - now, MAX_WAIT_MS));
  }

  // ลองดูก่อน ยังไม่เก็บ · reload() = กลับไปค่าที่บันทึกไว้
  function preview(next) {
    if (!ORDER.includes(next)) return;
    mode = next;
    paint();
  }
  function save() {
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      // โหมดส่วนตัวยังสลับธีมได้ในแท็บนี้
    }
  }
  media.addEventListener('change', paint);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setScene(); });
  paint();
  setScene();

  return {
    preview,
    save,
    // ค่าจากบัญชีมาถึงหลังหน้าโหลดแล้ว → อ่านใหม่
    reload() {
      mode = readMode();
      paint();
    },
  };
}
