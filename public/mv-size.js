// ขนาดจอ MV ในหน้าเพลง (Man 12-04) · เลือกต่อเครื่อง ไม่กระทบคนอื่นในห้อง
//   ลากมุมขวาล่างของจอ = ย่อ/ขยายอิสระ (35%–100% ของความกว้างที่มี) · คงสัดส่วน 16:9 · อยู่กลางการ์ดเสมอ
//   ปุ่มโรงหนัง = เปลี่ยนเลย์เอาต์เป็นคอลัมน์เดียว (แผงคิว/แชทลงไปข้างล่าง) ให้ลากได้ใหญ่กว่าคอลัมน์เดิม · เฉพาะจอกว้างเกิน 900px
// ทำด้วย CSS ล้วน (--mv-scale + body[data-mv-theater]) ไม่ย้าย/สร้างตัวเล่นใหม่ เพราะถอดตัวเล่น YouTube ออกจากหน้า = เพลงหยุด
export const MV_SCALE_MIN = 0.35;
const SCALE_KEY = 'listen-together:mv-scale';
const THEATER_KEY = 'listen-together:mv-theater';
const KEY_STEP = 0.05;
const wideQuery = matchMedia('(min-width: 901px)');

export const clampScale = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(MV_SCALE_MIN, v)) : 1);

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // โหมดส่วนตัวบางเบราว์เซอร์เขียน localStorage ไม่ได้ → ใช้ได้แค่รอบนี้
  }
}

export function createMvSize({ screen, handle, theaterBtn }) {
  let scale = clampScale(Number(read(SCALE_KEY) ?? 1));
  let theater = read(THEATER_KEY) === '1';

  function apply() {
    document.body.style.setProperty('--mv-scale', String(scale));
    const on = theater && wideQuery.matches;
    document.body.toggleAttribute('data-mv-theater', on);
    theaterBtn.hidden = !wideQuery.matches;
    theaterBtn.setAttribute('aria-pressed', String(on));
    handle.setAttribute('aria-valuenow', String(Math.round(scale * 100)));
    handle.setAttribute('aria-valuetext', `${Math.round(scale * 100)}%`);
  }
  function setScale(next, save = true) {
    scale = clampScale(next);
    apply();
    if (save) write(SCALE_KEY, String(scale));
  }

  // จอวางกลาง → ลากมุมขวาออกไป 1 px ความกว้างเพิ่ม 2 px · ความกว้างเต็ม (scale 1) = ความกว้างตอนนี้ ÷ scale
  let drag = null;
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const rect = screen.getBoundingClientRect();
    drag = { id: e.pointerId, center: rect.left + rect.width / 2, full: rect.width / scale };
    handle.setPointerCapture(e.pointerId);
    screen.classList.add('is-resizing');
  });
  const end = (e) => {
    if (!drag || (e?.pointerId !== undefined && drag.id !== e.pointerId)) return;
    drag = null;
    screen.classList.remove('is-resizing');
    write(SCALE_KEY, String(scale));
  };
  handle.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    // ปุ่มเมาส์ไม่ได้กดแล้วแต่ไม่เคยได้ pointerup (ปล่อยเหนือ iframe/นอกหน้าต่าง) → ถือว่าจบการลาก
    if (e.pointerType === 'mouse' && e.buttons === 0) return end(e);
    setScale((2 * Math.abs(e.clientX - drag.center)) / drag.full, false);
  });
  // pointerup บางครั้งไม่มาถึงตัวจับ (เจอตอนลองใน Chrome 12-04) → ฟังที่ window + ตอนเสีย capture ด้วย กันค้างสถานะกำลังลาก
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, end);
  handle.addEventListener('lostpointercapture', end);
  handle.addEventListener('dblclick', () => setScale(1));
  handle.addEventListener('keydown', (e) => {
    const delta = { ArrowRight: KEY_STEP, ArrowUp: KEY_STEP, ArrowLeft: -KEY_STEP, ArrowDown: -KEY_STEP }[e.key];
    if (e.key === 'Home') setScale(MV_SCALE_MIN);
    else if (e.key === 'End') setScale(1);
    else if (delta) setScale(scale + delta);
    else return;
    e.preventDefault();
  });

  theaterBtn.addEventListener('click', () => {
    theater = !theater;
    write(THEATER_KEY, theater ? '1' : '0');
    apply();
  });
  wideQuery.addEventListener('change', apply);
  apply();
}
