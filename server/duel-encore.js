// สี่ท่าที่กลับมา (2026-12-26): กระโจนอัสนี ค้อนเทพสายฟ้า ก้าวลม ฝนดาวตก · pure เหมือน duel.js
// ค้อนเทพสายฟ้าเป็นท่าวงธรรมดา (area ใน duel-arts.js) ต่างแค่ใช้ประจุ จึงมีแต่ surgeOf ที่นี่
import { castPoint, farthestSpot, SKILLS, starDrops } from '../public/arena-rules.js';

const cm = (v) => Math.round(v * 100) / 100;
const spot = (p) => ({ x: cm(p.x), z: cm(p.z) });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const newEncoreKit = () => ({ skyUntil: 0, skyReadyAt: 0 });

export const ENCORE = {
  // ตีลังกาถอย: คนเล่นขยับในเครื่องตัวเอง (บอทขยับที่ duel-bot.js) · ธนูออกตอนลงพื้น จากจุดที่ลง
  hop(match, f, key, s, ry, now, power) {
    const to = farthestSpot(f.pose, ry + Math.PI, s.back, match.obstacles);
    f.leapUntil = now + s.windup;
    f.windUntil = Math.max(f.windUntil, now + s.windup + s.tail);
    // แรงระเบิดใส่พื้นคือสิ่งที่ดีดตัวเราออก คนที่ประชิดอยู่จึงโดนผลักไปด้วย
    match.pending.push({ by: f.id, skill: key, ry, at: now + 120, center: spot(f.pose), over: { type: 'area', dmg: s.blast.dmg, radius: s.blast.radius, knock: s.blast.push } });
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, ...power, over: { ...power.over, type: 'shot' } });
    return { ...spot(to), hop: true, ms: s.windup };
  },
  // ทุกเครื่องได้จุดตกชุดเดียวกับที่ server คิด พื้นที่สว่างจึงตรงกับที่โดนจริง
  stars(match, f, key, s, ry, now, power, foes) {
    const center = castPoint(f.pose, ry, s, foes, match.obstacles);
    const start = now + s.windup;
    const drops = starDrops(center, s, now % 7);
    const base = { by: f.id, skill: key, ry, ...power };
    drops.forEach((p, i) => match.pending.push({ ...base, at: start + i * s.every, center: p, over: { ...power.over, type: 'area', radius: s.star } }));
    const { wait, ...finale } = s.finale;
    const end = start + (s.count - 1) * s.every + wait;
    match.pending.push({ ...base, at: end, center, over: { ...finale, ...power.over, type: 'area' } });
    f.stillUntil = start;
    f.skyUntil = end;
    return { ...spot(center), drops, ms: end - now };
  },
};

// ค้อนเทพสายฟ้า: ประจุทุกขีดกลายเป็นดาเมจของทีแรก
export const surgeOf = (s, stack) => (s.overload ?? 0) * stack;

// กระโจนอัสนีถึงพื้น: เล็งคู่ที่ใกล้สุดตอนนั้น แล้วค่อยผ่าทีหลัง (มีเวลาเดินออก)
export function chaseBolt(match, by, spec, center, foes, now, events) {
  const { wait, reach, dmg, radius } = spec.chase;
  const near = foes.map((f) => ({ f, d: gap(f.pose, center) })).filter((x) => x.d <= reach).sort((a, b) => a.d - b.d)[0];
  if (!near) return;
  const at = spot(near.f.pose);
  match.pending.push({ by, skill: spec.key, at: now + wait, center: at, over: { type: 'area', dmg, radius, knock: 0.2, ground: false, bolt: true } });
  events.push({ type: 'art', by, skill: spec.key, step: 'chase', ...at, ms: wait });
}

// ฟ้ายังเปิดอยู่: ธนูที่โดนเรียกดาวลงตรงที่คู่ยืนอีกดวง · เว้นช่วง ไม่งั้นยิงพัดทีเดียวได้สามดวง
export function skyfire(match, f, target, spec, now, events) {
  const s = SKILLS.starfall.skyfire;
  if (spec.type !== 'shot' || now >= f.skyUntil || now < f.skyReadyAt) return;
  f.skyReadyAt = now + s.gap;
  const at = spot(target.pose);
  match.pending.push({ by: f.id, skill: 'starfall', at: now + s.wait, center: at, over: { type: 'area', dmg: s.dmg, radius: s.radius } });
  events.push({ type: 'art', by: f.id, skill: 'starfall', step: 'skyfire', ...at, ms: s.wait });
}
