// เก็บธีมเทศกาลแยกจากธีมประจำ เพื่อคืนค่าเดิมเมื่อถึงวันสิ้นสุด
const KEY = 'listen-together:theme';
const SEASON_KEY = 'listen-together:season';
const ORDER = ['system', 'light', 'dark'];
const LABEL = { system: 'ธีม: ตามเครื่อง', light: 'ธีม: สว่าง', dark: 'ธีม: มืด' };
const BAR_COLOR = { light: '#f4efe6', dark: '#1a1817' };

function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function createThemeToggle(button) {
  const schedule = JSON.parse(document.getElementById('seasonal-themes').textContent).map((season) => ({
    ...season,
    start: Date.parse(season.start),
    end: Date.parse(season.end),
  }));
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let base = readPreference(KEY);
  let override;
  let seasonKey;
  let timer;

  function refresh(advance = false) {
    clearTimeout(timer);
    const now = Date.now();
    const season = schedule.find(({ start, end }) => start <= now && now < end);
    const key = season ? `${SEASON_KEY}:${season.id}:${season.start}` : null;
    if (seasonKey !== key) {
      seasonKey = key;
      override = key ? readPreference(key) : null;
    }
    const normal = season ? override : base;
    const choices = season ? [season.id, ...ORDER] : ORDER;
    let mode = ORDER.includes(normal) ? normal : season?.id ?? 'system';

    if (advance) {
      mode = choices[(choices.indexOf(mode) + 1) % choices.length];
      if (season) override = mode;
      else base = mode;
      try {
        localStorage.setItem(seasonKey ?? KEY, mode);
      } catch {
        // โหมดส่วนตัวยังสลับธีมได้ในแท็บนี้
      }
    }

    const active = mode === season?.id;
    const resolved = mode === 'system' ? (media.matches ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.sceneTheme = active ? season.scene : '';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', active ? season.barColor : BAR_COLOR[resolved]);
    const label = active ? season.label : LABEL[mode];
    button.dataset.mode = mode;
    button.setAttribute('aria-label', `${label} (กดเพื่อเปลี่ยน)`);
    button.title = label;

    // ปลุกแท็บเมื่อถึงรอยต่อของฤดูกาล โดยจำกัดเวลาตามขนาดที่ setTimeout รับได้
    const next = Math.min(...schedule.flatMap(({ start, end }) => [start, end]).filter((date) => date > now));
    if (Number.isFinite(next)) timer = setTimeout(refresh, Math.min(next - now, 2_147_483_647));
  }

  button.addEventListener('click', () => refresh(true));
  media.addEventListener('change', () => refresh());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  refresh();

  return {
    // ค่าจากบัญชีมาถึงหลังหน้าโหลดแล้ว → อ่านใหม่ทั้งธีมประจำและธีมเทศกาล
    reload() {
      base = readPreference(KEY);
      seasonKey = undefined;
      refresh();
    },
  };
}
