// ของที่อยู่บนพื้นลาน: กับดักของนักธนู · พื้นแตกจากกระโจนถล่ม · ลูกแก้วกลางลาน
// pure ไม่แตะ socket/เวลาเครื่อง · การทำดาเมจส่งกลับไปให้ duel.js (hit) ตัดสินที่เดียว
import { BIG_ORB_EVERY, BODY_RADIUS, isBigMap, ORB, orbSpot, hpMaxOf, SKILLS } from '../public/arena-rules.js';
import { publicRift } from './duel-arts.js';
import { immune } from './duel-status.js';
import { newForgeField, publicForge } from './duel-forge.js';
import { publicPatch } from './duel-traits.js';
import { newWonderField, publicJelly, publicWall } from './duel-wonders.js';

const round = (v) => Math.round(v * 100) / 100;
const STEP_Y = 0.25; // ลอยสูงกว่านี้ = ข้ามกับดัก/พื้นแตกได้
const near = (pose, at, r) => Math.hypot(pose.x - at.x, pose.z - at.z) <= r;

export const newField = (now) => ({ traps: [], trapSeq: 0, zones: [], rifts: [], riftSeq: 0, pulls: [], patches: [], ...newWonderField(), ...newForgeField(), orb: null, orbCount: 0, orbAt: now + ORB.every });

// ---------- กับดัก ----------
// วางที่เท้า · เกินเพดานต่อคน = อันเก่าสุดของคนนั้นหายไป
export function placeTrap(match, f, now, events) {
  const s = SKILLS.trap;
  const { field } = match;
  const mine = field.traps.filter((t) => t.by === f.id);
  if (mine.length >= s.max) removeTrap(match, mine[0], 'old', events);
  field.trapSeq += 1;
  const trap = { id: field.trapSeq, by: f.id, x: f.pose.x, z: f.pose.z, armAt: now + s.arm };
  field.traps.push(trap);
  events.push({ type: 'trap', ...publicTrap(trap, now) });
}
export const publicTrap = (t, now) => ({ id: t.id, by: t.by, x: round(t.x), z: round(t.z), armIn: Math.max(0, t.armAt - now) });
function removeTrap(match, trap, why, events, target = null) {
  match.field.traps = match.field.traps.filter((t) => t !== trap);
  events.push({ type: 'trapEnd', id: trap.id, why, target, x: round(trap.x), z: round(trap.z) });
}
// เหยียบ = โดนทุกคน รวมคนวางและเพื่อน · กลิ้งผ่านช่วงอมตะ/ลอยข้าม = ไม่โดน
// คนที่ยังกันสถานะซ้ำอยู่เหยียบแล้วไม่ทำงาน (ไม่งั้นวางซ้อนจุดเดียว 6 อันโดนรวดเดียว 36)
function stepTraps(match, now, events, hit) {
  const s = SKILLS.trap;
  for (const trap of [...match.field.traps]) {
    if (now < trap.armAt || match.phase !== 'fight') continue;
    const victim = Object.values(match.fighters).find((f) => f.hp > 0 && f.pose.y <= STEP_Y && now >= f.rollUntil && now >= f.safeUntil && !immune(f, now)
      && near(f.pose, trap, s.radius));
    if (!victim) continue;
    removeTrap(match, trap, 'sprung', events, victim.id);
    hit(trap.by, victim, { key: 'trap', type: 'trap', dmg: s.dmg, knock: 0, root: s.root, ground: true, unblockable: true, nonLethal: victim.id === trap.by }, trap);
  }
}

// ---------- พื้นแตก ----------
export function addCrack(match, by, x, z, radius, ms, now, events) {
  match.field.zones.push({ by, x, z, radius, until: now + ms });
  events.push({ type: 'zone', x: round(x), z: round(z), radius, ms });
}
// ยืนบนเศษหิน = หนืด (ต่ออายุสั้นๆ ทุก tick เดินออกแล้วหายเร็ว) · ไม่โดนคนทำ/เพื่อนของเขา
function stepZones(match, now) {
  match.field.zones = match.field.zones.filter((z) => z.until > now);
  for (const z of match.field.zones) {
    const { team } = match.fighters[z.by];
    for (const f of Object.values(match.fighters)) {
      if (f.team === team || f.hp <= 0 || f.pose.y > STEP_Y || !near(f.pose, z, z.radius + BODY_RADIUS)) continue;
      // ต่อทีละ 400 ms เมื่อเหลือน้อย จะได้ไม่ส่ง event สถานะทุก tick
      if (f.mireUntil < now + 150) f.mireUntil = now + 400;
    }
  }
}

// ---------- ลูกแก้ว ----------
export const publicOrb = (orb) => (orb ? { kind: orb.kind, x: orb.x, z: orb.z } : null);
function stepOrb(match, now, events) {
  const { field } = match;
  if (!field.orb) {
    if (now < field.orbAt) return;
    field.orb = { kind: ORB.kinds[field.orbCount % ORB.kinds.length], ...orbSpot(match.map, field.orbCount) };
    field.orbCount += 1;
    events.push({ type: 'orb', state: 'spawn', ...publicOrb(field.orb) });
    return;
  }
  const taker = Object.values(match.fighters).filter((f) => f.hp > 0 && f.pose.y < 1.5 && near(f.pose, field.orb, ORB.radius))
    .sort((a, b) => Math.hypot(a.pose.x - field.orb.x, a.pose.z - field.orb.z) - Math.hypot(b.pose.x - field.orb.x, b.pose.z - field.orb.z))[0];
  if (!taker) return;
  const { kind, x, z } = field.orb;
  field.orb = null;
  field.orbAt = now + (isBigMap(match.map) ? BIG_ORB_EVERY : ORB.every);
  const before = taker.hp;
  if (kind === 'heal') taker.hp = Math.min(hpMaxOf(taker.cls), taker.hp + ORB.heal);
  else taker.skillReadyAt = taker.rReadyAt = 0;
  events.push({ type: 'orb', state: 'taken', kind, x, z, id: taker.id, hp: taker.hp, gain: taker.hp - before });
}

export function stepField(match, now, events, hit) {
  stepTraps(match, now, events, hit);
  stepZones(match, now);
  stepOrb(match, now, events);
}
export const publicField = (match, now) => ({
  traps: match.field.traps.map((t) => publicTrap(t, now)),
  zones: match.field.zones.map((z) => ({ x: round(z.x), z: round(z.z), radius: z.radius, ms: z.until - now })),
  rifts: match.field.rifts.map((r) => publicRift(r, now)),
  walls: match.field.walls.map((w) => publicWall(w, now)),
  patches: match.field.patches.map((p) => publicPatch(p, now)),
  jellies: match.field.jellies.map((j) => publicJelly(j, now)),
  forge: publicForge(match, now),
  orb: publicOrb(match.field.orb),
});
