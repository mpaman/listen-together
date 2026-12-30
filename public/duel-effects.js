// ผลของแต่ละสกิลเป็นป้ายสั้น ๆ มีไอคอน แยกว่า "ใส่คู่" หรือ "ให้เรา" (Man ขอ 2026-12-26: เดิมมีสีแค่ไฟไหม้ ดูดเลือดกับวิ่งเร็วกลืนไปกับข้อความ)
// ตัวเลขดึงจากกติกาเสมอ ปรับสมดุลแล้วคำบอกตามเอง
import { PASSIVES, SKILLS, STATUS_KINDS, STATUSES } from './arena-rules.js';
import { statusIcon } from './duel-status.js';

const sec = (ms) => `${ms / 1000} วิ`;
const pct = (x) => `${Math.round(x * 100)}%`;
const P = (d) => `<path d="${d}"/>`;
// ผลที่ไม่ใช่สถานะติดตัว
const EXTRA = {
  drain: { name: 'ดูดเลือด', hex: 0xff4d6d, icon: P('M9 3c3 4 5 6.5 5 9.5a5 5 0 01-10 0C4 9.5 6 7 9 3z') + P('M21 9h-5M18.5 6.5L16 9l2.5 2.5') },
  heal: { name: 'ฟื้นเลือด', hex: 0x4ade80, icon: P('M12 5v14M5 12h14') },
  speed: { name: 'วิ่งเร็ว', hex: 0x5df2c0, icon: P('M4 6l6 6-6 6M12 6l6 6-6 6') },
  haste: { name: 'ยิงถี่', hex: 0x7ddcff, icon: P('M3 7h10M3 12h14M3 17h10') + P('M14 4l6 8-6 8') },
  cleanse: { name: 'ล้างสถานะ', hex: 0xbdf5ff, icon: P('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z') + P('M18 17v4M16 19h4') },
  guard: { name: 'กันดาเมจ', hex: 0x9ec5ff, icon: P('M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z') },
  reflect: { name: 'สะท้อนลูกยิง', hex: 0x8fb8ff, icon: P('M19 4v16M4 7l10 5-10 5') + P('M7 4L4 7l3 3') },
  gauge: { name: 'ได้เกจ', hex: 0xc07bff, icon: P('M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7z') },
  warp: { name: 'ย้ายที่', hex: 0xb79bff, icon: P('M12 21a4 4 0 100-8 4 4 0 000 8z') + P('M12 10V3M8.5 6.5L12 3l3.5 3.5') },
  clone: { name: 'เงาตีตาม', hex: 0xd08cff, icon: P('M9 11a3 3 0 100-6 3 3 0 000 6zM4 20c0-4 2-6 5-6s5 2 5 6') + P('M15 5a3 3 0 010 6M17 14c2 .5 3 2.5 3 6') },
  far: { name: 'ฟันไกล', hex: 0xe9e2d0, icon: P('M4 20C9 19 17 13 20 4') + P('M14 4h6v6') },
  charge: { name: 'ได้ประจุ', hex: 0x6fb7ff, icon: P('M13 2L5 14h6l-1 8 8-12h-6z') },
  rift: { name: 'ทิ้งรอยแยก', hex: 0xb48bff, icon: P('M13 2l-4 7 4 3-5 10') + P('M17 7l-2 4 2 3') },
  shatter: { name: 'การ์ดแตก', hex: 0xffa14d, icon: P('M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z') + P('M12 3l-2 6 4 3-3 9') },
  blind: { name: 'ตาบอด', hex: 0xa9a4c9, icon: P('M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7z') + P('M4 4l16 16') },
  knock: { name: 'ผลักกระเด็น', hex: 0x86e3b0, icon: P('M4 5v14M8 12h12M15 7l5 5-5 5') },
  pull: { name: 'ดูดเข้าหา', hex: 0xa78bfa, icon: P('M20 5v14M16 12H4M9 7l-5 5 5 5') },
  grab: { name: 'คว้าตัว', hex: 0xd2b48c, icon: P('M7 12V6a1.5 1.5 0 013 0v5M10 11V4.5a1.5 1.5 0 013 0V11M13 11V6a1.5 1.5 0 013 0v7c0 5-2 8-5 8s-5-2-7-6l-1-3') },
  rewound: { name: 'ลากกลับที่เดิม', hex: 0xf0cf8a, icon: P('M4 12a8 8 0 108-8H6') + P('M9 1L6 4l3 3') + P('M12 8v4l3 2') },
  tire: { name: 'เสียสตามินา', hex: 0xe8b04a, icon: P('M4 8h14v8H4zM21 11v2M7 11v2') },
  cdup: { name: 'คูลดาวน์คู่', hex: 0xd9b36c, icon: P('M12 21a9 9 0 100-18 9 9 0 000 18z') + P('M12 7v5h4') },
};
export const EFFECTS = {
  ...Object.fromEntries(STATUS_KINDS.map((k) => [k, { name: STATUSES[k].name, hex: STATUSES[k].hex, svg: statusIcon(k) }])),
  ...Object.fromEntries(Object.entries(EXTRA).map(([k, x]) => [k, { ...x, svg: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${x.icon}</svg>` }])),
};

// จุดเด่นข้อเดียวของแต่ละท่า ขึ้นบรรทัดใหญ่สุดในการ์ด
export const STARS = {
  bloodtrail: 'พุ่งตามรอยโดยอัตโนมัติ', blooddoll: 'หุ่นลากตัวจริงเอง',
  seesaw: 'ดีดเองหลังปลายหินปริ', stillair: 'เรียกศรพร้อมกันแล้วพุ่งใส่จุดเล็ง', windstag: 'กวางพุ่งปิดท้ายเอง',
  timedebt: 'ส่งแผลบางส่วนคืนโดยอัตโนมัติ', timeloop: 'มีร่างอดีตช่วยยิงหนึ่งร่าง',
  riftwave: 'ทิ้งรอยแยกจากระยะไกล', riftburst: 'ระเบิดรอยแยกทุกรอยพร้อมกัน', parry: 'รับแล้วสวนกลับ มึนยาว', inkring: 'ขังคู่ไว้ในวง ข้ามเส้นเมื่อไหร่โดน', inkline: 'ลากสองเส้นให้ตัดกัน โดนสองที',
  riftcut: 'ทำการ์ดแตก', daybreak: 'ทิ้งวงฟื้นเลือดไว้ให้เรา', sakura: 'ยิ่งติดกลีบมาก ดอกยิ่งแรง', inkworld: 'ฟันดาบแล้วโดนไกล 7 เมตร',
  shadow: 'มีเงาช่วยตีอีกแรง', bloodrush: 'ฟันรัวแล้วดูดเลือดคืน', bloodweb: 'ตรึงขาแล้วติดพิษ', bloodfan: 'ปักครบ 3 เล่ม เลือดไหลยาว', shadowchain: 'ลากคู่เข้ามาหาตัว',
  bloodmoon: 'ตีทุกครั้งเลือดไหล แล้วไหลกลับมาหาเรา', deathmark: 'เก็บดาเมจไว้ระเบิดทีเดียว', nightbeast: 'ทำให้คู่ตาบอด',
  thrown: 'โดนสองขา มึน', leap: 'กระโจนไปทุบให้มึน', voltleap: 'ฟ้าผ่าตามคู่เอง ได้ประจุ', faultline: 'ทำให้ลอยล้ม', eruption: 'ทิ้งแอ่งลาวา เหยียบแล้วติดไฟ', rockwall: 'กำแพงสะท้อนลูกยิง',
  gravity: 'ดูดเข้ามาแล้วทุ่มภูเขาใส่', stormpillar: 'ลากสายฟ้าผ่านตัวคู่', titanhand: 'คว้าติดแล้วหนีไม่ได้',
  cyclone: 'ดูดคู่ให้อยู่กับที่', windstep: 'ดีดตัวหนีคนประชิด', trap: 'กับดักล่องหน รัดขา', volley: 'เด้งขอบลานได้', galepush: 'ผลักไปชนขอบให้มึน', huntmark: 'ยิงให้ครบ 3 ตรา ระเบิดแรง', galeheart: 'วิ่งไวขึ้น ยิงถี่ขึ้น',
  skybeam: 'ยิ่งไกลยิ่งแรง', hawk: 'เหยี่ยวโฉบตามธนูที่โดน', winddrake: 'สั่งมังกรเลี้ยวได้ไม่จำกัด',
  blackhole: 'ดูดคู่และกลืนลูกยิง', rewind: 'ย้อนที่เดิมแล้วคืนเลือด', orbit: 'กันคนเข้าประชิด', sandglass: 'ยืดคูลดาวน์ของคู่', starjelly: 'ไล่ตามคู่เอง วาร์ปได้', timestop: 'หยุดเวลาแล้วลากกลับที่เดิม', loom: 'ขังด้วยกรงด้าย', starchess: 'หมากตกทีละตัว ต้องอ่านช่อง',
};
// ผลที่กติกาไม่ได้เก็บเป็นชื่อสถานะตรง ๆ · foe = ใส่คู่, self = ให้เรา · [ผล, ตัวเลขประกอบ]
const windy = () => ['haste', sec(SKILLS.windstep.tail?.wind ?? 2500)];
const MORE = {
  bloodtrail: s => ({ self: [['warp', 'ตามรอย ' + s.speed + ' ม./วิ']] }),
  blooddoll: s => ({ foe: [['pull', s.drag + ' ม.']], self: [['stun', 'ถูกชิง ' + sec(s.selfStun)]] }),
  seesaw: s => ({ foe: [['launch', sec(s.launch)]] }),
  stillair: s => ({ self: [['quiver', s.count + ' ดอก']] }),
  windstag: s => ({ self: [['rider', sec(s.rideMs)], ['speed', s.speed + ' ม./วิ'], ['stun', 'ตกกวาง ' + sec(s.selfStun)]] }),
  timedebt: s => ({ self: [['debt', 'พักได้ ' + s.max]], foe: [['debt', 'รับได้ ' + s.cap]] }),
  timeloop: s => ({ self: [['loop', sec(s.life)], ['clone', pct(s.share)], ['stun', 'วงแตก ' + sec(s.selfStun)]] }),
  riftwave: () => ({ self: [['rift']] }), inkring: () => ({ self: [['rift']] }),
  parry: (s) => ({ self: [['guard'], ['reflect'], ['gauge', `+${s.gain}`]] }),
  riftcut: (s) => ({ foe: [['shatter', sec(s.shatter)]] }),
  daybreak: (s) => ({ self: [['heal', `${s.glow.heal} ทุก ${sec(s.glow.every)}`]] }),
  inkworld: (s) => ({ self: [['far', `7 m เส้นละ ${s.stroke.dmg}`]] }),
  shadow: (s) => ({ self: [['clone', `แรง ${pct(s.mimic)}`], ['warp']] }),
  bloodrush: (s) => ({ foe: [['bleed', sec(s.gash)]], self: [['drain', pct(s.drain)]] }),
  shadowchain: () => ({ foe: [['pull']] }),
  bloodmoon: (s) => ({ self: [['drain', pct(s.sip)], ['speed', `+${pct(s.move - 1)}`]] }),
  deathmark: (s) => ({ foe: [['doom', sec(s.wait)]], self: [['warp']] }),
  nightbeast: (s) => ({ foe: [['blind', sec(s.blind)]] }),
  leap: () => ({ foe: [['mire']] }),
  voltleap: () => ({ self: [['charge', '+2']] }),
  rockwall: (s) => ({ self: [['reflect', pct(s.reflect)]] }),
  gravity: () => ({ foe: [['pull']] }), cyclone: () => ({ foe: [['pull']] }), blackhole: () => ({ foe: [['pull']] }),
  titanhand: () => ({ foe: [['grab']] }),
  windstep: () => ({ foe: [['knock']], self: [windy(), ['speed', `+${pct(PASSIVES.bow.move - 1)}`]] }),
  trap: () => ({ foe: [['expose']] }),
  galepush: () => ({ foe: [['knock']] }),
  huntmark: () => ({ foe: [['hunt', '3.5 วิ']] }),
  galeheart: (s) => ({ self: [['speed', `+${pct(s.move - 1)}`], ['haste', `+${pct(1 - s.haste)}`], ['cleanse']] }),
  rewind: (s) => ({ self: [['heal', `ไม่เกิน ${s.heal}`], ['cleanse'], ['warp']] }),
  sandglass: () => ({ foe: [['cdup', '+2 วิ']] }),
  timestop: (s) => ({ foe: [['rewound'], ['tire', `${s.tire}`]] }),
  starchess: () => ({ foe: [['mire']] }),
};
// สถานะที่ซ่อนอยู่ในค่าของแต่ละจังหวะ (ทีแรกติดไฟ ทีปิดมึน) ก็ต้องขึ้นป้ายด้วย · ซ้ำกันเอาอันนานสุด
function statusesIn(o, found = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object') statusesIn(v, found);
    else if (STATUS_KINDS.includes(k) && v > 0) found[k] = Math.max(found[k] ?? 0, v);
  }
  return found;
}
const chip = ([kind, note = '']) => ({ kind, name: EFFECTS[kind].name, note, hex: EFFECTS[kind].hex });
export function skillEffects(key) {
  const s = SKILLS[key];
  if (!s) return { foe: [], self: [] };
  const more = MORE[key]?.(s) ?? {};
  const auto = Object.entries(statusesIn(s)).map(([k, ms]) => [k, sec(ms)]);
  return { foe: [...auto, ...(more.foe ?? []).filter(([k]) => !auto.some(([a]) => a === k))].map(chip), self: (more.self ?? []).map(chip) };
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const cssHex = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
// Man ติว่าทาสีเยอะจนรก (2026-12-26): สีเหลือที่ไอคอนเท่านั้น ข้อความสีเดียวทั้งหมด จุดเด่นใช้ตัวหนาบรรทัดเดียว
export const starHtml = (key) => (STARS[key] ? `<p class="fx-star">${esc(STARS[key])}</p>` : '');
export const hintHtml = (key) => `<p class="fx-hint">${esc(SKILLS[key].hint)}</p>`;
const chipHtml = ({ kind, name, note, hex }) => `<li style="--k:${cssHex(hex)}">${EFFECTS[kind].svg}${esc(name)}${note ? ` ${esc(note)}` : ''}</li>`;
export function effectsHtml(key) {
  const { foe, self } = skillEffects(key);
  const row = (label, list) => (list.length ? `<div class="fx-row"><span>${label}</span><ul class="skill-chips">${list.map(chipHtml).join('')}</ul></div>` : '');
  return row('ใส่คู่', foe) + row('ให้เรา', self);
}
