// ช่องเวลาเพลงของทุกรายการ · เพลงไหนไม่มีความยาวติดมา จะรวบถาม server ทีเดียวแล้วเติมให้
// จำไว้ในเครื่อง เปิดเว็บครั้งหน้าจึงขึ้นทันที
const KEY = 'listen-together:lengths';
const KEEP = 1500;
const BATCH = 50; // ตรงกับ LENGTHS_MAX ของ server
const WAIT_MS = 120;

export const formatTime = (sec) => {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600);
  const tail = `${h ? String(Math.floor(s / 60) % 60).padStart(2, '0') : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return h ? `${h}:${tail}` : tail;
};

function load() {
  try {
    return new Map(Object.entries(JSON.parse(localStorage.getItem(KEY)) ?? {}).filter(([, sec]) => sec > 0));
  } catch {
    return new Map();
  }
}
const known = load();
const asked = new Set(); // ถามไปแล้วในรอบเปิดเว็บนี้ ไม่ถามซ้ำทุกครั้งที่วาดคิวใหม่
let waiting = new Set();
let timer = 0;

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries([...known].slice(-KEEP))));
  } catch { /* เครื่องเต็มหรือปิดที่เก็บ: ครั้งหน้าแค่ถามใหม่ */ }
}

// หน้าต่างเพลงลอยเป็นคนละเอกสารกับหน้าเว็บ ต้องเติมเวลาให้ทั้งสองที่
const pages = () => [document, globalThis.documentPictureInPicture?.window?.document].filter(Boolean);
function show(videoId) {
  for (const page of pages()) {
    for (const cell of page.querySelectorAll(`.song-len[data-video="${CSS.escape(videoId)}"]`)) cell.textContent = formatTime(known.get(videoId));
  }
}

async function ask() {
  const ids = [...waiting];
  waiting = new Set();
  for (let i = 0; i < ids.length; i += BATCH) {
    const part = ids.slice(i, i + BATCH);
    try {
      const res = await fetch(`/api/lengths?ids=${part.join(',')}`);
      if (!res.ok) throw new Error(String(res.status));
      const { lengths } = await res.json();
      for (const [videoId, sec] of Object.entries(lengths)) {
        known.set(videoId, sec);
        show(videoId);
      }
      save();
    } catch {
      for (const id of part) asked.delete(id); // เน็ตสะดุด วาดรายการครั้งหน้าลองใหม่
    }
  }
}

// ตัวเล่นรู้ความยาวจริง ใช้เติมเพลงที่ถาม server ไม่ได้
export function learnLength(videoId, sec) {
  if (!videoId || !(sec > 0) || known.has(videoId)) return;
  known.set(videoId, Math.round(sec));
  show(videoId);
  save();
}

export function lengthCell({ videoId, sec }) {
  const cell = document.createElement('span');
  cell.className = 'song-len';
  if (!videoId) return cell; // เพลงแนะนำจาก Last.fm ยังไม่มีคลิป
  cell.dataset.video = videoId;
  if (sec > 0 && !known.has(videoId)) known.set(videoId, sec);
  if (known.has(videoId)) cell.textContent = formatTime(known.get(videoId));
  else if (!asked.has(videoId)) {
    asked.add(videoId);
    waiting.add(videoId);
    clearTimeout(timer);
    timer = setTimeout(ask, WAIT_MS);
  }
  return cell;
}
