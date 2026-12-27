// จอบนเวที แสดงได้ 3 แบบ (เลือกต่อเครื่อง ไม่กระทบคนอื่นในห้อง):
//   video  = MV
//   cover  = ปกเพลงแทนวิดีโอ (ค่าเริ่มต้น · Man 2026-12-24 · MV กินแรมกับเน็ต)
//   lyrics = เนื้อเพลงวิ่งตามเพลง บนพื้นเบลอจากปก
// ตัวเล่น YouTube ยังอยู่ข้างหลังเสมอ (แค่ถูกบัง) — ถ้าเอาออกจากหน้า เพลงจะหยุดและหลุด sync
import { stageCover } from './cover.js';

const VIEW_KEY = 'listen-together:screen'; // คีย์ใหม่ ทุกเครื่องจึงเริ่มที่ปกเพลงแม้เคยเปิด MV ค้างไว้
const VIEWS = new Set(['video', 'cover', 'lyrics']);
const COVER_SIDE = 620; // ปกในหน้ากำลังเล่นสูงสุดราวนี้
const $ = (id) => document.getElementById(id);

function loadView() {
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    return VIEWS.has(saved) ? saved : 'cover';
  } catch {
    return 'cover';
  }
}

export function createStageView({ onChange }) {
  const stage = document.querySelector('.stage');
  const buttons = [...document.querySelectorAll('.view-switch [data-view]')];
  let view = loadView();
  let videoId = null;

  function apply() {
    stage.dataset.view = view;
    document.body.dataset.view = view; // จอเล็กในแผงขวามีเฉพาะตอนดู MV
    for (const btn of buttons) btn.setAttribute('aria-checked', String(btn.dataset.view === view));
    $('screen-art').hidden = view === 'video';
    $('lyrics').hidden = view !== 'lyrics';
    $('cover-art').hidden = view !== 'cover';
    onChange(view);
  }

  function setView(next) {
    if (!VIEWS.has(next) || next === view) return;
    view = next;
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      // จำไม่ได้ก็แค่กลับเป็นปกเพลงตอนเปิดใหม่
    }
    apply();
  }

  for (const btn of buttons) btn.addEventListener('click', () => setView(btn.dataset.view));
  // ลูกศรซ้าย/ขวาในกลุ่มปุ่ม (radiogroup มาตรฐาน)
  buttons[0].parentElement.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const i = buttons.findIndex((btn) => btn.dataset.view === view);
    const next = buttons[(i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length];
    setView(next.dataset.view);
    next.focus();
  });
  apply();

  return {
    view: () => view,
    async setItem(item) {
      const next = item?.videoId ?? null;
      if (next === videoId) return;
      videoId = next;
      const { url, square } = next ? await stageCover(item, COVER_SIDE) : { url: null, square: true };
      if (videoId !== next) return; // เปลี่ยนเพลงไประหว่างรอรูป
      $('screen-art').style.setProperty('--cover', url ? `url("${url}")` : 'none');
      $('screen-art').classList.toggle('is-wide', !square); // ไม่มีปกจัตุรัส โชว์เฟรมเต็ม ไม่ตัดหัวตัดท้าย
    },
  };
}
