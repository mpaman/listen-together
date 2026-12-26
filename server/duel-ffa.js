// โหมดเหลือคนสุดท้าย (Man ขอ 2026-12-26): 3–6 คน ทุกคนเป็นศัตรูกัน ล้มแล้วตกรอบ ไม่มีชุบ · คนสุดท้ายที่ยืนอยู่ชนะ
// ใช้กฎสู้เดียวกับ 1v1 ทุกอย่าง ที่นี่มีแค่ห้องรอ อันดับ รางวัลตอนล้มคน และช่วงเดือด
import { BODY_RADIUS, FFA, GAUGE, halfOf, hpMaxOf, inPillar, STORM, stormRadius } from '../public/arena-rules.js';

export const ffaView = (arena) => arena.ffa.map(({ id, name, cls, skills }) => ({ id, name, cls, skills }));
export function leaveFfa(arena, id) {
  const before = arena.ffa.length;
  arena.ffa = arena.ffa.filter((p) => p.id !== id);
  return arena.ffa.length !== before;
}

// จุดเกิดรอบวง หันเข้ากลาง ห่างเท่ากันทุกคน · โดนเสาบังก็เลื่อนไปตามวงจนพ้น
export function ffaSpawns(n, obstacles) {
  const far = halfOf(obstacles) - 1.4;
  return Array.from({ length: n }, (_, i) => {
    for (let k = 0; k < 40; k += 1) {
      const a = (i / n) * Math.PI * 2 + Math.ceil(k / 2) * 0.06 * (k % 2 ? 1 : -1);
      const [x, z] = [Math.sin(a) * far, Math.cos(a) * far];
      if (!inPillar(x, z, BODY_RADIUS + 0.2, obstacles)) return { x, z, ry: (a + Math.PI) % (Math.PI * 2) };
    }
    return { x: 0, z: 0, ry: 0 };
  });
}

const upNow = (match) => match.order.map((id) => match.fighters[id]).filter((f) => f.hp > 0 && !f.left);
// คนหนึ่งตกรอบ: จดอันดับ ให้รางวัลคนล้ม · คืนไอดีผู้ชนะถ้าเหลือคนเดียว
export function fellOut(match, f, by, events) {
  const up = upNow(match);
  f.place = up.length + 1;
  const killer = by && by !== f.id ? match.fighters[by] : null;
  if (killer) killer.kills += 1;
  // เลือดคืนกับเกจให้คนที่กล้าเข้าไปสู้ ไม่งั้นคนที่ยืนรอเก็บตกได้เปรียบเสมอ
  if (killer?.hp > 0) {
    const gain = Math.min(FFA.heal, hpMaxOf(killer.cls) - killer.hp);
    killer.hp += gain;
    killer.gauge = Math.min(GAUGE.max, killer.gauge + FFA.gauge);
    if (gain) events.push({ type: 'healed', id: killer.id, hp: killer.hp, gain, art: true });
  }
  events.push({ type: 'ko', id: f.id, by: killer?.id ?? null, place: f.place, left: up.length });
  if (up.length !== 1) return null;
  up[0].place = 1;
  return up[0].id;
}

// วงพายุของลานใหญ่: คนที่อยู่นอกวงเสียเลือดทุกวินาที คนสุดท้ายไม่ตายเพราะพายุ · drop เหมือน stepHeat
export function stepStorm(match, now, events, drop) {
  const since = now - match.phaseAt;
  if (since < STORM.at) return;
  if (!match.stormNext) events.push({ type: 'storm' });
  if (now < (match.stormNext ?? 0)) return;
  match.stormNext = now + STORM.every;
  const r = stormRadius(halfOf(match.obstacles), since);
  for (const f of upNow(match).sort((a, b) => a.hp - b.hp)) {
    if (match.phase !== 'fight') return;
    if (Math.hypot(f.pose.x, f.pose.z) <= r) continue;
    const dmg = Math.min(STORM.dmg, upNow(match).length === 1 ? f.hp - 1 : f.hp);
    if (dmg <= 0) continue;
    f.hp -= dmg;
    events.push({ type: 'dot', target: f.id, kinds: ['storm'], dmg, hp: f.hp });
    if (f.hp <= 0) drop(f);
  }
}

// ช่วงเดือด: สู้กันเกิน FFA.heatAt แล้วเลือดทุกคนลดเรื่อย ๆ · คนสุดท้ายไม่ตายเพราะความร้อน จึงมีผู้ชนะเสมอ
// drop(f) = คนนี้ล้มเพราะความร้อน เรียกทีละคน (เลือดน้อยสุดก่อน) อันดับจึงไม่ซ้ำแม้หมดเลือดพร้อมกัน
export function stepHeat(match, now, events, drop) {
  const since = now - match.phaseAt - FFA.heatAt;
  if (since < 0) return;
  if (!match.heatNext) events.push({ type: 'heat' });
  if (now < (match.heatNext ?? 0)) return;
  match.heatNext = now + FFA.heatEvery;
  const up = upNow(match).sort((a, b) => a.hp - b.hp);
  for (const f of up) {
    if (match.phase !== 'fight') return;
    const dmg = Math.min(FFA.heatDmg, upNow(match).length === 1 ? f.hp - 1 : f.hp);
    if (dmg <= 0) continue;
    f.hp -= dmg;
    events.push({ type: 'dot', target: f.id, kinds: ['heat'], dmg, hp: f.hp });
    if (f.hp <= 0) drop(f);
  }
}
