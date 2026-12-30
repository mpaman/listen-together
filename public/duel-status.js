// ไอคอน + หลอดเวลาของสถานะในลานประลอง (ใต้หลอดเลือด และบนหัวตัวละคร)
// ไอคอนลายเส้น SVG วาดเอง ชุดเดียวกันทั้งหมด (viewBox 24) · สีจาก STATUSES
import { STATUS_KINDS, STATUSES } from './arena-rules.js';

const PATHS = {
  stun: '<path d="M12 3l2 5 5 .5-4 3.5 1.2 5L12 14.5 7.8 17 9 12 5 8.5 10 8z"/><path d="M4 20c5 2 11 2 16 0"/>',
  launch: '<path d="M12 15V4M7 9l5-5 5 5"/><path d="M4 20h16M7 17.5h10"/>',
  root: '<path d="M9 2v9l-3 4v6h12v-6l-3-4V2"/><path d="M3 21l3-6M21 21l-3-6M12 13v8"/>',
  slow: '<path d="M8 4h5v9l7 3v4H8z"/><path d="M2 8h3M2 12h3M2 16h3"/>',
  poison: '<path d="M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z"/><path d="M9.5 13h.1M14.5 13h.1M10 17h4"/>',
  mire: '<path d="M7 4v7a3 3 0 006 0V4"/><path d="M3 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0M5 21.5c2-1.6 4-1.6 6 0s4 1.6 6 0"/>',
  burn: '<path d="M12 2.5c1 4 5.5 5.5 5.5 11a5.5 5.5 0 01-11 0c0-2.5 1.5-3.5 2-5.5 1.5 1 2 2 2 3.5 1.5-2 2-5 1.5-9z"/>',
  hunt: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  expose: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M13 6l-3 5h4l-3 6"/>',
  doom: '<circle cx="12" cy="12" r="9"/><path d="M7.5 7.5l9 9M16.5 7.5l-9 9"/>',
  moon: '<path d="M19 14.5A8 8 0 119.5 5a6.5 6.5 0 009.5 9.5z"/>',
  gale: '<path d="M3 8h10a3 3 0 10-3-3M3 12h15a3 3 0 11-3 3M3 16h7a2.5 2.5 0 11-2.5 2.5"/>',
  debt: '<path d="M12 4a8 8 0 1 0 8 8M12 8v5l4 2M15 3h6v6M21 3l-6 6"/>',
  loop: '<path d="M6 7a7 7 0 1 1-1 8M6 2v5h5M12 9v4l3 2"/>',
  quiver: '<path d="M4 20L19 5M12 5h7v7M3 14l6 6M2 9l6-6M15 22l6-6"/>',
  rider: '<path d="M9 22l-2-9 5-4 5 4-2 9H9zM10 11L3 5V2M14 11l7-6V2M7 8V2M17 8V2"/>',
  scroll: '<path d="M6 4h12M6 20h12M7.5 4v16M16.5 4v16"/><path d="M10 15c1-4 2-6 4.5-7"/>',
  bleed: '<path d="M4 4l9 9M8 3l10 10"/><path d="M17 15c2 2.5 2.5 3.5 2.5 4.5a2.5 2.5 0 01-5 0c0-1 .5-2 2.5-4.5z"/>',
};
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
// server ส่งค่าเดิมซ้ำมาตอนสถานะอื่นเปลี่ยน · ต่างกันไม่เกินนี้ถือเป็นอันเดิม หลอดจะได้ไม่กระโดด
const SAME_MS = 150;

export const statusIcon = (kind) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${PATHS[kind]}</svg>`;

// เวลาหมดของสถานะแต่ละคน (เวลาเครื่องเรา) · server ส่ง "เหลือกี่ ms" มาเมื่อเปลี่ยน แล้วเครื่องนับเอง
export function createStatusBook() {
  const book = new Map(); // ไอดี → { kind: { until, total } }
  return {
    // คืนรายการสถานะที่เพิ่งติดใหม่ (ไว้เด้งตัวหนังสือครั้งเดียว)
    set(id, left, now) {
      const prev = book.get(id) ?? {};
      const next = {};
      const fresh = [];
      for (const kind of STATUS_KINDS) {
        const ms = left?.[kind];
        if (!(ms > 0)) continue;
        const until = now + ms;
        const old = prev[kind];
        const same = old && old.until > now && Math.abs(old.until - until) < SAME_MS;
        next[kind] = same ? old : { until, total: ms };
        if (!(old?.until > now)) fresh.push(kind);
      }
      book.set(id, next);
      return fresh;
    },
    active(id, now) {
      const own = book.get(id);
      if (!own) return [];
      return STATUS_KINDS.filter((k) => own[k]?.until > now).map((kind) => ({ kind, ...own[kind] }));
    },
    has: (id, kind, now) => (book.get(id)?.[kind]?.until ?? 0) > now,
    until: (id, kind) => book.get(id)?.[kind]?.until ?? 0,
    clear: () => book.clear(),
  };
}

function buildChip(kind) {
  const chip = document.createElement('span');
  chip.className = 'duel-chip';
  chip.dataset.kind = kind;
  chip.style.setProperty('--k', css(STATUSES[kind].hex));
  chip.innerHTML = `<span class="duel-chip-in">${statusIcon(kind)}<span class="duel-chip-nm">${STATUSES[kind].name}</span><b></b></span><u></u>`;
  return chip;
}
// ป้ายสถานะใต้หลอดเลือด: ไอคอน + ชื่อ + วินาที + หลอดเวลา
// สร้าง node เฉพาะตอนรายการเปลี่ยน ที่เหลือแก้ตัวเลขกับ transform อย่างเดียว (เรียกทุกเฟรมได้)
export function renderChips(box, list, now) {
  const key = list.map((s) => s.kind).join();
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    // ป้ายเดิมใช้ต่อ (ไม่งั้นแอนิเมชันเด้งเล่นซ้ำทุกป้ายเมื่อมีอันใหม่)
    const old = new Map([...box.children].map((c) => [c.dataset.kind, c]));
    box.replaceChildren(...list.map(({ kind }) => old.get(kind) ?? buildChip(kind)));
  }
  list.forEach((s, i) => {
    const chip = box.children[i];
    const left = Math.max(0, s.until - now);
    const text = (left / 1000).toFixed(1);
    const b = chip.querySelector('b');
    if (b.textContent !== text) b.textContent = text;
    chip.querySelector('u').style.transform = `scaleX(${(left / s.total).toFixed(3)})`;
  });
}

// ไอคอนเล็กบนหัว (ไม่มีตัวหนังสือ)
export const headIcons = (list) => list
  .map(({ kind }) => `<i style="--k:${css(STATUSES[kind].hex)}">${statusIcon(kind)}</i>`).join('');
