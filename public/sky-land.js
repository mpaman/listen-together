// ด่าน "โรงช่างปีกเหนือเมฆ" — ผังและพื้นรับเท้าที่ขยับตามเวลา (pure ไม่แตะ THREE/DOM)
// ภาพ ฟิสิกส์ บอททดสอบ และเซิร์ฟเวอร์ใช้ตัวเลขชุดนี้ชุดเดียว แท่นที่เห็นจึงตรงกับแท่นที่เหยียบเสมอ
//
// จังหวะด่าน: สอนทีละกลไกในที่ปลอดภัย → ฝึก → พลิก → จุดพัก แล้วช่วงสุดท้ายเอาทุกอย่างมาสอบรวม
import { DASH_SPEED } from './sky-stride.js';

// แต่ละแถวกำหนดชนิด ระยะจากแกนหอ ความสูงที่เพิ่ม ช่องว่างระหว่างขอบ รัศมี และกลไก
const COURSE = [
  ['garden', 10, 0, 0, 2.35],
  ['deck', 10, .62, 1.6, 1.3],
  ['deck', 9, .78, 1.9, 1.15],
  ['deck', 10, .86, 2.05, 1.1],
  ['garden', 10, .62, 1.65, 1.95],
  // สะพานตัดวงแล้วออกไปเหยียบขนนกก่อนร่วง
  ['deck', 10, 0, 8, 1.4, { bridge: .6 }],
  ['feather', 9, .75, 2.15, 1, { fall: 2400 }],
  ['feather', 9.9, .82, 2.2, .93, { fall: 2100 }],
  ['feather', 10.8, .75, 2.25, .9, { fall: 1800 }],
  ['garden', 10, .84, 2.1, 1.85],
  ['record', 9.6, .72, 1.85, 2.3, { arms: 1, period: 3300, spin: .5 }],
  ['glider', 10, .7, 2, 1.05, { sway: [1.3, 0, 0], period: 5200 }],
  ['deck', 10, .78, 2.15, .93],
  ['glider', 9.1, .68, 2.15, 1.1, { sway: [0, 0, 1.35], period: 5600 }],
  ['garden', 10, .76, 2.15, 1.85],
  // พักที่ระเบียงก่อนขึ้นปล่องลมและไต่บันไดผ่านบานเกล็ด
  ['deck', 10, 4.2, 3, 1.5, { fan: { r: 1.2 } }],
  ['deck', 10, 0, 7, 1.15, { bridge: .46, wind: true }],
  ['deck', 10, 3.5, 5.2, 1.25, { fan: { r: 1.75, period: 3800, on: 2400 } }],
  ['garden', 10, .83, 2.1, 1.85],
  ['deck', 10, 6.4, .8, 1.25, { climb: .78 }],
  ['beat', 9, .8, 2.1, .98, { phase: 0 }],
  ['beat', 9.5, .82, 2.2, .98, { phase: .5 }],
  ['beat', 10.5, .8, 2.2, .94, { phase: 0 }],
  ['drum', 10, .83, 2, 1.3],
  ['garden', 9.6, 3.7, 1.9, 1.85],
  ['belt', 10, .72, 1.95, 1.35, { belt: [0, 1.7] }],
  ['press', 9.5, .75, 2.1, 1.4, { period: 3400, phase: 0 }],
  ['belt', 9, .75, 2.1, 1.3, { belt: [-1.8, 0] }],
  ['press', 10, .78, 1.85, 1.6, { period: 3350, phase: .36 }],
  ['garden', 10, .68, 1.6, 1.85],
  ['glider', 9.5, .85, 2, 1, { sway: [0, .72, 0], period: 4600 }],
  ['record', 10, .82, 1.9, 2, { arms: 2, period: 5600, spin: -.4 }],
  ['feather', 10, .75, 2.2, .92, { fall: 1950 }],
  ['deck', 9.6, 3.8, 4.6, 1.2, { fan: { r: 1.6, period: 3800, on: 2400 } }],
  ['deck', 9, .86, 1.9, 1.15],
  ['garden', 10, .87, 1.95, 1.9],
  // เหนือโรงประกอบต้องดีดตัวที่ยอดกระโดดแรก และเผื่อระยะเบรกหลังแดช
  ['deck', 10.8, 1.85, 2.6, 1.3, { star: 'rise' }],
  ['deck', 9.4, .87, 2.18, 1.1, { star: 'turn' }],
  ['deck', 9, .58, 3.9, 1.3, { star: 'dash' }],
  ['deck', 10.5, 2.05, 2.8, 1.08, { star: 'rise' }],
  ['garden', 10, .85, 2.12, 1.8],
  ['deck', 8.8, 2.12, 2.9, 1.04, { star: 'rise' }],
  ['feather', 9.5, .78, 2.18, .88, { fall: 1550 }],
  ['deck', 10.4, 2.15, 2.95, .96, { star: 'rise' }],
  ['drum', 9.5, .9, 2.1, 1.15],
  ['garden', 9, 3.72, 2.2, 1.8],
  ['record', 9.8, .8, 1.95, 1.8, { arms: 2, period: 4800, spin: .5 }],
  ['deck', 10.3, 2.15, 2.85, 1.02, { star: 'rise' }],
  ['deck', 9.6, .62, 3.95, 1.15, { star: 'dash' }],
  ['deck', 9, 2.23, 2.9, .94, { star: 'rise' }],
  ['garden', 10, .78, 2.1, 1.85],
  // ช่วงยอดหอค่อย ๆ หุบวงเข้าหาศูนย์กลาง
  ['deck', 10.6, 2.24, 2.9, .94, { star: 'rise' }],
  ['feather', 9.8, .81, 2.2, .83, { fall: 1450 }],
  ['deck', 9.1, 2.27, 3, .91, { star: 'rise' }],
  ['drum', 8.1, .86, 2.14, 1.05],
  ['garden', 0, 3.7, 3.6, 3.45],
];

export const BEAT = { period: 2400, on: 1700 };
export const SAVES = [0, 4, 9, 14, 18, 19, 24, 29, 35, 40, 45, 50];
export const EDGE = .09;
const VOID = -60;
const TAU = Math.PI * 2;
export const CORE_RADIUS = 2.65;

function spiral() {
  // หามุมจากความยาวคอร์ด เพื่อให้ระยะโดดเท่าเดิมแม้เปลี่ยนรัศมีวงหรือขนาดแท่น
  let angle = 0, y = 0;
  const path = COURSE.map(([kind, radius, dy, gap, r, more], i) => {
    if (i && radius) {
      const [, prev, , , size] = COURSE[i - 1];
      const span = size + gap + r;
      angle += Math.acos((prev ** 2 + radius ** 2 - span ** 2) / (2 * prev * radius));
    }
    y += dy;
    return { kind, radius, angle, y, r, ...more };
  });
  // ให้บันไดไต่แนว -Z พอดี ทั้งฟิสิกส์ ซี่บันได และบานเกล็ดจึงอยู่ตำแหน่งเดียวกัน
  const i = path.findIndex(p => p.climb);
  const offset = (path[i].angle + path[i-1].angle) / 2;
  return path.map(({radius, angle, ...p}) => ({
    ...p, x: radius * Math.cos(angle - offset), z: -radius * Math.sin(angle - offset),
  }));
}
export const islands = spiral();

// นาฬิกาของด่าน: elapsed = เวลาตั้งแต่เริ่ม (แท่นขยับ/จังหวะ) · index+age = แท่นที่ยืนและนานเท่าไร (พื้นขนนก)
const clock = { elapsed: 0, index: 0, age: 0 };
export const setClock = (elapsed, index, age) => Object.assign(clock, { elapsed, index, age });

export function posOf(i, elapsed = clock.elapsed) {
  const p = islands[i];
  if (!p.sway) return p;
  const s = Math.sin(elapsed / p.period * TAU);
  return { x: p.x + p.sway[0] * s, y: p.y + p.sway[1] * s, z: p.z + p.sway[2] * s, r: p.r };
}

// เหลือเวลาอีกกี่ ms ก่อนแท่นจังหวะสลับสถานะ
export function beatOf(i, elapsed = clock.elapsed) {
  const t = (elapsed + BEAT.period * (1 - islands[i].phase)) % BEAT.period;
  return t < BEAT.on ? { on: true, left: BEAT.on - t } : { on: false, left: BEAT.period - t };
}

export function solid(i, { elapsed, index, age } = clock) {
  const p = islands[i];
  if (p.kind === 'beat') return beatOf(i, elapsed).on;
  if (p.kind === 'feather') return index !== i || age < p.fall;
  return true;
}

// บนเกลียวเดียวกันมีแท่นซ้อนกันหลายชั้น ต้องเทียบระดับเท้าก่อนเลือกพื้นทุกครั้ง
export function islandAt(x, z, y = islands[clock.index].y, lift = .55) {
  return islands.findIndex((_, i) => {
    const p = posOf(i);
    return p.y <= y + lift && p.y >= y - 5 && Math.hypot(x - p.x, z - p.z) <= p.r + EDGE && solid(i);
  });
}

// สะพานเชื่อมแท่นก่อนหน้ากับแท่นนี้ · along = ระยะตามแนวสะพาน, side = เยื้องออกจากแกน
export const bridges = islands.flatMap((p, index) => {
  if (!p.bridge) return [];
  const a = islands[index - 1];
  const len = Math.hypot(p.x - a.x, p.z - a.z);
  return [{ index, a, b: p, len, half: p.bridge, ux: (p.x - a.x) / len, uz: (p.z - a.z) / len, wind: Boolean(p.wind) }];
});
export function onBridge(b, x, z) {
  const px = x - b.a.x, pz = z - b.a.z;
  return { along: px * b.ux + pz * b.uz, side: px * b.uz - pz * b.ux };
}
const bridgeAt = (x, z, y, lift) => bridges.find(b => {
  if (b.a.y > y + lift || b.a.y < y - 5) return false;
  const { along, side } = onBridge(b, x, z);
  return Math.abs(side) <= b.half && along > 0 && along < b.len;
});

// ใบพัดลม: ปล่องลมอยู่กลางช่องว่างก่อนถึงแท่น index
export const fans = islands.flatMap((p, index) => {
  if (!p.fan) return [];
  const a = islands[index - 1];
  const from = a.r + (Math.hypot(p.x - a.x, p.z - a.z) - a.r - p.r) / 2;
  const k = from / Math.hypot(p.x - a.x, p.z - a.z);
  return [{ index, x: a.x + (p.x - a.x) * k, z: a.z + (p.z - a.z) * k, bottom: a.y - 2.4, top: p.y + 1.15, period: 0, on: 0, ...p.fan }];
});
export function fanOf(f, elapsed = clock.elapsed) {
  if (!f.period) return { on: true, left: Infinity };
  const t = elapsed % f.period;
  return t < f.on ? { on: true, left: f.on - t } : { on: false, left: f.period - t };
}

// ทุกช่วงปีนหันไปทาง -Z ความชันและตำแหน่งซี่บันไดใช้พิกัดเดียวกับฟิสิกส์
export const climbs = islands.flatMap((high, index) => {
  if (!high.climb) return [];
  const low = islands[index - 1];
  const start = low.z - low.r + 0.16;
  const end = high.z + high.r - 0.16;
  return [{ index, x: low.x, bottom: low.y, top: high.y, start, end, width: high.climb, slope: (high.y - low.y) / (start - end), gap: (high.y - low.y) / Math.ceil((high.y - low.y) / 0.3) }];
});
export const ladderAt = (x, z, y = islands[clock.index].y) => climbs.find(c =>
  y >= c.bottom - .2 && y <= c.top + .3 && Math.abs(x - c.x) <= c.width / 2 && z <= c.start && z >= c.end);

// กำลังเกาะบันไดอยู่ไหม: พ้นพื้นแล้วและยังไม่ถึงปากบันได ตัวละครจึงใช้ท่าปีนแทนท่าเดิน
export function ladderGrip(x, y, z) {
  const c = ladderAt(x, z, y);
  if (!c || y < c.bottom + 0.12 || y > c.top - 0.35) return null;
  return { up: y - c.bottom, gap: c.gap, slope: c.slope };
}

const CLIMB_SPEED = 3.2;
export function climbStep(pos, vx, vz, dt) {
  const dz = vz * dt;
  const c = ladderAt(pos.x, pos.z, pos.y) ?? ladderAt(pos.x + vx * dt, pos.z + dz, pos.y);
  if (!c || pos.y < c.bottom - 0.1 || pos.y > c.top + 0.1) return [vx * dt, dz];
  const limit = CLIMB_SPEED * dt / c.slope;
  return [vx * dt * 0.22, Math.max(-limit, Math.min(limit, dz))];
}

function floor(x, z, y = islands[clock.index].y, lift = .55) {
  const c = ladderAt(x, z, y);
  if (c) return c.bottom + (c.start - z) * c.slope;
  const i = islandAt(x, z, y, lift);
  if (i >= 0) return posOf(i).y;
  return bridgeAt(x, z, y, lift)?.a.y ?? VOID;
}

const insideCore = (x, y, z) => y < islands.at(-1).y - .55 && Math.hypot(x, z) < CORE_RADIUS;
export const skyLand = {
  groundAt: floor, supportAt: floor, clampX: x => x, clampZ: z => z,
  push: (x, z) => [x, z], dust: 0xffd98a,
  blockedAt: (x, z, y, step = .55) => insideCore(x, y, z) || floor(x, z, y, 2.4) > y + step,
};

// กล้องอยู่ตรงนี้ได้ไหม: ห้ามจมในตัวแท่น (เกาะหนาลงไปใต้พื้น) หรือในหอที่มีบันไดปีน
export function cameraFree({ x, y, z }) {
  if (insideCore(x, y, z)) return false;
  if (climbs.some(c => Math.abs(x - c.x) < 1.9 && z < c.start && z > c.end - 1.6 && y > c.bottom - 1 && y < c.top + 0.4)) return false;
  return !islands.some((_, i) => {
    const p = posOf(i);
    return y < p.y + 0.4 && y > p.y - 2.2 && Math.hypot(x - p.x, z - p.z) < p.r + 0.35;
  });
}

// จุดที่ควรมุ่งหน้าไปตอนนี้ (ปุ่ม "วิ่ง" บนมือถือและบอททดสอบใช้ตัวเดียวกัน)
export function aim(index, pos) {
  const next = posOf(index + 1);
  const bridge = bridges.find(b => b.index === index + 1);
  if (bridge) {
    const s = Math.min(bridge.len, Math.max(bridge.a.r - 0.2, onBridge(bridge, pos.x, pos.z).along + 0.9));
    return { x: bridge.a.x + bridge.ux * s, y: next.y, z: bridge.a.z + bridge.uz * s };
  }
  const c = climbs.find(q => q.index === index + 1);
  // ยังไม่ตรงบันได: ไปยืนหน้าบันไดก่อน ไม่งั้นชนผนังหอแล้วค้าง
  if (c && pos.z > c.start && Math.abs(pos.x - c.x) > c.width / 2 - 0.12) return { x: c.x, y: c.bottom, z: c.start + 0.35 };
  const fan = fans.find(f => f.index === index + 1);
  if (fan && pos.y < next.y + 0.2) return { x: fan.x, y: next.y, z: fan.z };
  return next;
}

// เวลาต่ำสุดที่คนจริงไปถึงแท่นถัดไปได้ (ms) เผื่อไว้หลวม ๆ เซิร์ฟเวอร์ใช้จับคนที่ส่งผลมาเร็วเกินไป
// ขั้นดาวสูงเกินยอดกระโดดแรก เวลาขึ้นรวมสองจังหวะแม้ไม่มีระยะทางราบ
const riseTime = (i) => islands[i].star === 'rise' ? .48 : 0;
export function minStepMs(i) {
  const a = islands[i - 1], b = islands[i];
  const slack = Math.hypot(...(a.sway ?? [0])) + Math.hypot(...(b.sway ?? [0]));
  const flat = Math.max(0, Math.hypot(b.x - a.x, b.z - a.z) - a.r - b.r - 0.4 - slack) / DASH_SPEED;
  const lift = b.climb ? (b.y - a.y) / CLIMB_SPEED : b.fan ? (b.y - a.y) / 9 : 0;
  return Math.round(Math.max(flat, lift, riseTime(i)) * 800);
}
