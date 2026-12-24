// กลไกของด่าน: อะไรชนแล้วกลับจุดเซฟ อะไรพาตัวไป และข้อความบอกใบ้ (pure)
import { beatOf, bridges, climbs, fanOf, fans, islandAt, islands, onBridge, posOf } from './sky-land.js';

const TAU = Math.PI * 2;
export const springs = islands.flatMap((p, i) => (p.kind === 'drum' ? [i] : []));
export const jumpSpeed = (index, normal) => (springs.includes(index) ? 13.6 : normal);

// ---------- ลูกตุ้มเมโทรนอมบนสะพาน ----------
const swingBridge = bridges.find(b => !b.wind);
export const PENDULUM = { length: 3.4, amp: 0.62, ball: 0.4, period: 3000 };
export const pendulums = [0.27, 0.52, 0.77].map((k, n) => ({
  index: swingBridge.index - 1, along: swingBridge.len * k, phase: n * 0.26, bridge: swingBridge,
  x: swingBridge.a.x + swingBridge.ux * swingBridge.len * k, z: swingBridge.a.z + swingBridge.uz * swingBridge.len * k,
  pivot: swingBridge.a.y + PENDULUM.length + 0.62,
}));
export const swingOf = (p, elapsed) => PENDULUM.amp * Math.sin((elapsed / PENDULUM.period + p.phase) * TAU);
function pendulumHit(pos, elapsed) {
  return pendulums.some(p => {
    const { along, side } = onBridge(p.bridge, pos.x, pos.z);
    const angle = swingOf(p, elapsed);
    const ballY = p.pivot - Math.cos(angle) * PENDULUM.length;
    // ลำตัวกว้าง .24 สูง 1.1 ม. เทียบกับลูกตุ้มจริง ไม่ใช้กล่องใหญ่กว่าที่เห็น
    return Math.abs(along - p.along) < PENDULUM.ball + 0.16
      && Math.abs(side - Math.sin(angle) * PENDULUM.length) < PENDULUM.ball + 0.2
      && pos.y < ballY + PENDULUM.ball && pos.y + 1.1 > ballY - PENDULUM.ball;
  });
}

// ---------- ก้านเข็มบนแผ่นเสียง ----------
export const ARM = { height: 0.34, half: 0.09, hub: 0.34 };
export const armAngle = (p, elapsed) => elapsed / p.period * TAU;
function armHit(index, pos, elapsed) {
  const p = islands[index];
  if (p.kind !== 'record' || pos.y > p.y + ARM.height || pos.y < p.y - 0.3) return false;
  const dx = pos.x - p.x, dz = pos.z - p.z;
  if (Math.hypot(dx, dz) > p.r) return false;
  for (let n = 0; n < p.arms; n += 1) {
    const a = armAngle(p, elapsed) + n * TAU / p.arms;
    const along = dx * Math.cos(a) + dz * Math.sin(a);
    if (along > ARM.hub && Math.abs(dx * Math.sin(a) - dz * Math.cos(a)) < ARM.half + 0.14) return true;
  }
  return false;
}

// ---------- บานเกล็ดบนบันไดปีน ----------
export const shutters = climbs.flatMap(c => [0.36, 0.72].map((k, n) => ({
  index: c.index - 1, x: c.x, z: c.start + (c.end - c.start) * k, y: c.bottom + (c.top - c.bottom) * k,
  period: 3400, open: 2100, phase: n * 0.92,
})));
export function gateOf(gate, elapsed) {
  const t = (elapsed + gate.period * (1 - gate.phase)) % gate.period;
  return t < gate.open ? { locked: false, left: gate.open - t } : { locked: true, left: gate.period - t };
}
const shutterHit = (index, pos, elapsed) => shutters.some(g => g.index === index
  && Math.abs(pos.y - g.y) < 0.36 && Math.abs(pos.z - g.z) < 0.5 && Math.abs(pos.x - g.x) < 0.7 && gateOf(g, elapsed).locked);

// แท่นถัดไปที่ก้านกำลังกวาดต้องนับด้วย เพราะโดดลงไปแล้วแต่ยังไม่ได้แตะพื้น
export function trapHit(index, pos, elapsed) {
  if (index === pendulums[0].index && pendulumHit(pos, elapsed)) return 'โดนลูกตุ้ม';
  if (armHit(index, pos, elapsed) || (index + 1 < islands.length && armHit(index + 1, pos, elapsed))) return 'โดนก้านเข็ม';
  if (shutterHit(index, pos, elapsed)) return 'โดนบานเกล็ด';
  return '';
}

// ---------- แรงที่พาตัวไป ----------
export const GUST = { period: 3200, on: 1300, push: 1.9 };
// + = พัดไปทางขวาของคนที่หันหน้าไปปลายสะพาน สลับทิศทุกครั้ง · before = เหลือเวลาก่อนลมมา
export function gustOf(elapsed) {
  const t = elapsed % GUST.period;
  const side = Math.floor(elapsed / GUST.period) % 2 ? 1 : -1;
  if (t < GUST.on) return { side, force: Math.sin(Math.PI * Math.min(1, t / 260, (GUST.on - t) / 260) / 2), left: GUST.on - t };
  return { side: -side, force: 0, left: GUST.period - t };
}
const FAN_RISE = 5.4;
export const inFan = (f, pos) => Math.hypot(pos.x - f.x, pos.z - f.z) < f.r && pos.y > f.bottom && pos.y < f.top;

// พาตัวไปกับแท่นที่ยืนอยู่ + ลม + ใบพัด · คืนระยะขยับและความเร็วขึ้นใหม่ ให้ผู้เรียกเอาไปใช้เอง
export function forces(entry, before, now) {
  const dt = (now - before) / 1000;
  const { pos } = entry;
  let dx = 0, dy = 0, dz = 0, { vy } = entry;
  const i = entry.grounded ? islandAt(pos.x, pos.z) : -1;
  if (i >= 0) {
    const a = posOf(i, before), b = posOf(i, now), spin = islands[i].spin ?? 0;
    dx = b.x - a.x + spin * (pos.z - b.z) * dt;
    dy = b.y - a.y;
    dz = b.z - a.z - spin * (pos.x - b.x) * dt;
  }
  const windy = bridges.find(b => b.wind);
  const { along, side } = onBridge(windy, pos.x, pos.z);
  if (along > windy.a.r && along < windy.len - windy.b.r && Math.abs(side) < 2 && Math.abs(pos.y - windy.a.y) < 2) {
    const g = gustOf(now), push = -g.side * g.force * GUST.push * dt;
    dx += windy.uz * push;
    dz -= windy.ux * push;
  }
  const fan = fans.find(f => inFan(f, pos) && fanOf(f, now).on);
  if (fan) {
    const rise = FAN_RISE * Math.min(1, (fan.top - pos.y) / 0.9);
    if (vy < rise) vy = Math.min(rise, vy + 62 * dt) + 22 * dt; // ชดเชยแรงโน้มถ่วงที่เกมจะหักในเฟรมเดียวกัน
  }
  return { dx, dy, dz, vy, lifted: Boolean(fan) };
}

const sec = ms => (ms / 1000).toFixed(1) + ' วิ';
export function obstacleHint(index, elapsed, age, pos) {
  const p = islands[index], next = islands[index + 1];
  if (!next) return '';
  if (index === pendulums[0].index) return 'รอลูกตุ้มแกว่งพ้นสะพานแล้ววิ่ง';
  const fan = fans.find(f => f.index === index + 1);
  if (fan) {
    const s = fanOf(fan, elapsed);
    if (!fan.period) return 'กระโดดเข้าปล่องลม แล้วบังคับไปที่ระเบียง';
    return s.on ? 'ลมพัดอยู่อีก ' + sec(s.left) : 'รอลมใน ' + sec(s.left);
  }
  if (p.kind === 'feather') return 'พื้นขนนกร่วงใน ' + sec(Math.max(0, p.fall - age));
  if (next.kind === 'beat') {
    const s = beatOf(index + 1, elapsed);
    return s.on ? 'แท่นถัดไปหายใน ' + sec(s.left) : 'แท่นถัดไปมาใน ' + sec(s.left);
  }
  if (next.bridge && next.wind) {
    const g = gustOf(elapsed);
    return g.force ? 'ลมขวาง เดินต้านไว้' : 'ลมมาอีกใน ' + sec(g.left);
  }
  if (next.climb) {
    const g = shutters.find(s => s.y > pos.y - 0.3);
    if (!g) return 'ปีนต่อได้เลย';
    const s = gateOf(g, elapsed);
    return (s.locked ? 'บานเกล็ดเปิดใน ' : 'บานเกล็ดปิดใน ') + sec(s.left);
  }
  if (p.kind === 'drum') return 'กระโดดจากหน้ากลอง จะดีดตัวสูง';
  if (p.kind === 'record') return 'กระโดดข้ามก้านเข็ม';
  if (next.kind === 'record') return 'ลงหลังก้านเข็มกวาดผ่าน';
  if (next.sway) return next.sway[1] ? 'รอลิฟต์ลงต่ำแล้วโดด' : 'รอกระเช้าเข้ามาใกล้แล้วโดด';
  return '';
}
