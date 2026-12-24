// แผง "แมพและเวลา" (Man เลือกแบบ 12-24): แมพเปลี่ยนให้ทั้งห้อง ส่วนฤดูกับเวลาเห็นเฉพาะเครื่องนี้
// เปิด/ปิดแผงและ Esc อยู่ที่ lounge-panels.js เหมือนแผงอื่นบนลาน
import { icon } from './icons.js';
import { MAPS } from './lounge-maps.js';
import { hourOf } from './sky-core.js';

const HOUR_KEY = 'lounge-hour';
const TIMES = [['auto', 'อัตโนมัติ', null, 'clock'], ['dawn', 'เช้า', 7.2, 'sunrise'], ['noon', 'กลางวัน', 12.5, 'sun'], ['dusk', 'เย็น', 17.8, 'sunset'], ['night', 'กลางคืน', 21.5, 'moon']];
// อัตโนมัติ = เขียวตามปกติ และเป็นหิมะช่วงคริสต์มาส
const SEASON_KEY = 'lounge-season';
const SEASONS = [['auto', 'อัตโนมัติ', 'clock'], ['spring', 'ใบไม้ผลิ', 'blossom'], ['green', 'ร้อน', 'sun'], ['autumn', 'ใบไม้ร่วง', 'leaf'], ['snow', 'หนาว', 'snow']];
const clockText = (hour) => `${String(Math.floor(hour)).padStart(2, '0')}:${String(Math.floor(hour % 1 * 60)).padStart(2, '0')}`;

function loadHour() {
  try {
    const hour = Number.parseFloat(localStorage.getItem(HOUR_KEY));
    return hour >= 0 && hour < 24 ? hour : null;
  } catch {
    return null; // โหมดส่วนตัว: ใช้เวลาจริง
  }
}
function saveHour(hour) {
  try {
    if (hour === null) localStorage.removeItem(HOUR_KEY);
    else localStorage.setItem(HOUR_KEY, String(hour));
  } catch {
    // จำไม่ได้ก็ใช้ได้ในรอบนี้
  }
}

function loadSeason() {
  try {
    const saved = localStorage.getItem(SEASON_KEY);
    return SEASONS.some(([id]) => id === saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
}
function saveSeason(season) {
  try {
    localStorage.setItem(SEASON_KEY, season);
  } catch {
    // จำไม่ได้ก็ใช้ได้ในรอบนี้
  }
}

export function createMapMenu(panel, { onMap, onHour, onSeason, serverNow }) {
  const maps = panel.querySelector('.map-cards');
  const times = panel.querySelector('.map-times');
  const slider = panel.querySelector('input');
  const mode = panel.querySelector('.map-mode');
  const clock = panel.querySelector('output');
  let hour = loadHour();
  let busy = false;

  const button = (parent, ...children) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.append(...children);
    parent.append(b);
    return b;
  };
  const cards = Object.entries(MAPS).map(([id, { name }]) => {
    const img = Object.assign(new Image(320, 180), { alt: '', loading: 'lazy', src: `/img/map-${id}.webp` });
    const b = button(maps, img, name);
    b.onclick = async () => {
      if (busy || b.getAttribute('aria-pressed') === 'true') return;
      busy = true; // กดรัวระหว่างรอเซิร์ฟเวอร์ = เปลี่ยนไปมาทั้งห้อง
      maps.setAttribute('aria-busy', 'true');
      try {
        await onMap(id);
      } finally {
        busy = false;
        maps.removeAttribute('aria-busy');
      }
    };
    return [id, b];
  });
  const presets = TIMES.map(([, name, at, iconName]) => {
    const b = button(times, icon(iconName), name);
    b.onclick = () => setHour(at);
    return [at, b];
  });

  const seasonPart = panel.querySelector('.map-season');
  const seasons = SEASONS.map(([id, name, iconName]) => {
    const b = button(seasonPart.querySelector('.map-seasons'), icon(iconName), name);
    b.onclick = () => {
      saveSeason(id);
      setSeason(id);
    };
    return [id, b];
  });
  function setSeason(id) {
    onSeason(id === 'auto' ? null : id);
    for (const [key, b] of seasons) b.setAttribute('aria-pressed', String(key === id));
  }

  function paint() {
    const shown = hour ?? hourOf(serverNow());
    for (const [at, b] of presets) b.setAttribute('aria-pressed', String(at === hour));
    mode.textContent = hour === null ? 'ตามเวลาจริง' : 'ตั้งเอง';
    clock.textContent = clockText(shown);
    slider.value = shown;
    slider.setAttribute('aria-valuetext', clockText(shown));
  }
  function setHour(next) {
    hour = next;
    saveHour(hour);
    onHour(hour);
    paint();
  }
  slider.addEventListener('input', () => setHour(Math.min(23.99, Number(slider.value))));
  // เปิดค้างไว้ตอนใช้เวลาจริง นาฬิกาต้องเดินตาม
  setInterval(() => { if (hour === null && !panel.hidden) paint(); }, 10_000);
  new MutationObserver(paint).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  onHour(hour);
  setSeason(loadSeason());
  paint();
  return {
    setMap(id) {
      for (const [key, b] of cards) b.setAttribute('aria-pressed', String(key === id));
      seasonPart.hidden = id !== 'park'; // ดาดฟ้าไม่มีต้นไม้ให้เปลี่ยนฤดู
    },
  };
}
