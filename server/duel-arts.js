// สกิลชุดที่ 3 + เกจไม้ตาย + กลไกประจำอาชีพ (รอยแยก ตราเลือด ประจุ ลมส่ง เข็มเวลา)
// pure ไม่แตะ socket/เวลาเครื่อง เหมือน duel.js · ดาเมจยังตัดสินที่ applyHit ใน duel.js ที่เดียว ที่นี่แค่ตั้งคิวท่า
// ตัวเลข/กติกาอยู่ใน public/arena-rules.js
import { BODY_RADIUS, castPoint, clampArena, farthestSpot, GAUGE, halfOf, inPillar, loomLines, PASSIVES, pullSpeed, SKILLS, skillOf, throwPoint } from '../public/arena-rules.js';
import { disabled, held } from './duel-status.js';
import { ENCORE, newEncoreKit, surgeOf } from './duel-encore.js';
import { FORGE, newForgeKit } from './duel-forge.js';
import { heal, layPatch, newTraitKit, shardsOf } from './duel-traits.js';
import { newWonderKit, WONDERS } from './duel-wonders.js';

const cm = (v) => Math.round(v * 100) / 100;
const spot = (p) => ({ x: cm(p.x), z: cm(p.z) });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isBot = (f) => f.id.startsWith('npc:');
const WARP_MS = 600; // หลังย้ายที่ ไม่รับตำแหน่งเก่าที่ยังค้างอยู่ในสายนานเท่านี้
const WARP_NEAR = 2;
const STRAND_TICK = 100;
const PATH_STEP = 50; // เช็คค้อนที่บินอยู่ทุกกี่ ms (เท่ากับ 1 tick)

export const newKit = () => ({ rReadyAt: 0, gauge: 0, stack: 0, stackUntil: 0, windUntil: 0, stillUntil: 0, shadow: null, past: [], warp: null, ...newWonderKit(), ...newTraitKit(), ...newEncoreKit(), ...newForgeKit() });
export function resetKit(f) {
  Object.assign(f, newKit());
}

// ---------- ปุ่ม Q / R / V ----------
const READY = { q: 'skillReadyAt', r: 'rReadyAt' };
export const keyIn = (f, slot) => (slot === 'q' && f.skillKey) || skillOf(f, slot);
export const shadowOut = (f, now) => Boolean(f.shadow && now < f.shadow.until);
export function slotReady(match, f, slot, now) {
  if (slot !== 'v') return now >= f[READY[slot]];
  return match.practice || f.gauge >= GAUGE.max;
}
export const slotIn = (f, slot, now) => (READY[slot] ? Math.max(0, f[READY[slot]] - now) : 0);
export function spendSlot(f, slot, s, now) {
  if (slot === 'v') f.gauge = 0;
  else f[READY[slot]] = now + s.cd;
}
export function freeSkills(f) {
  f.skillReadyAt = f.rReadyAt = 0;
}

// ---------- แรงเสริมของครั้งนี้ ----------
// เข็มเวลา: ร่ายครั้งที่ 4 แรงขึ้น + คืนคูลดาวน์ (นับทั้งยิงปกติ ชาร์จ และสกิล) · คืน { boost } หรือว่าง
export function countCast(f) {
  if (f.cls !== 'staff') return {};
  const p = PASSIVES.staff;
  if (f.stack < p.max) {
    f.stack += 1;
    return {};
  }
  f.stack = 0;
  f.skillReadyAt -= p.refund;
  f.rReadyAt -= p.refund;
  return { boost: p.boost };
}
// ประจุเต็ม: สกิลนี้ทำให้มึน · ท่าที่ทำให้ลอยอยู่แล้ว = ลอยนานขึ้น (มึนซ้อนลอยไม่มีผล)
function useCharge(f, s) {
  const surge = surgeOf(s, f.stack);
  if (f.cls !== 'hammer' || (f.stack < PASSIVES.hammer.max && !surge)) return {};
  const full = f.stack >= PASSIVES.hammer.max;
  f.stack = 0;
  if (!full) return { surge };
  const kind = s.launch ? 'launch' : 'stun';
  return { surge, over: { [kind]: (s[kind] ?? 0) + PASSIVES.hammer.stun } };
}
export const skillPower = (f, s) => ({ ...countCast(f), ...useCharge(f, s) });
// ลมส่ง: ยิงเร็วขึ้นช่วงสั้น
export const hasteOf = (f, now) => Math.min(now < f.galeUntil ? SKILLS.galeheart.haste : 1, now < f.windUntil ? PASSIVES.bow.haste : 1); // ไม่คูณซ้อนกัน เอาอันที่แรงกว่า

// ---------- ออกท่า ----------
// คืนข้อมูลให้ทุกเครื่องเล่นท่า · null = เงื่อนไขไม่ครบ (ผู้เรียกต้องไม่ตัดคูลดาวน์)
const ARTS = {
  burst(match, f, key, s, ry, now, power) {
    const mine = riftsOf(match, f.id);
    if (!mine.length) return null; // ไม่มีรอยแยก กดแล้วเสียคูลดาวน์ฟรี → ไม่ให้กด
    match.field.rifts = match.field.rifts.filter((r) => r.by !== f.id);
    mine.forEach((r, i) => match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup + i * s.every, center: { x: r.x, z: r.z }, ...power, over: { ...power.over, dmg: s.dmg + i * s.grow } }));
    return { spots: mine.map(spot), ms: s.windup + (mine.length - 1) * s.every };
  },
  strip(match, f, key, s, ry, now, power) {
    const from = { x: f.pose.x, z: f.pose.z }; // แนวล็อกตั้งแต่กด ตรงกับพื้นร้าวที่อีกฝ่ายเห็น
    const start = now + s.windup;
    const hits = s.hits ?? [{ at: 0 }];
    for (const { at, ...over } of hits) match.pending.push({ by: f.id, skill: key, ry, at: start + at, center: from, ...power, over: { ...over, ...power.over } });
    const ms = s.windup + hits.at(-1).at;
    f.stillUntil = s.dash ? start : now + ms; // ลำแสงยังออกจากตัวอยู่ เดินหนีไม่ได้
    if (!s.dash) return { ...spot(from), ms };
    // พุ่งทะลุแนว: โผล่ปลายทางตอนเริ่มฟัน · ระหว่างเงาฟันตามยังตีไม่ได้ แต่เดินได้
    const to = farthestSpot(f.pose, ry, s.length, match.obstacles);
    match.pending.push({ by: f.id, skill: key, ry, at: start, warp: to });
    f.readyAt = Math.max(f.readyAt, now + ms);
    return { ...spot(from), to: spot(to), ms };
  },
  loom(match, f, key, s, ry, now, power, foes) {
    const center = castPoint(f.pose, ry, s, foes, match.obstacles);
    f.stillUntil = now + s.windup;
    const struck = new Set(); // ตอนด้ายขาดพร้อมกัน ยืนทับหลายเส้นก็โดนทีเดียว
    const snapAt = now + s.windup + (s.strands - 1) * s.every + s.snap.wait;
    loomLines(center, ry, s).forEach((line, i) => {
      const base = { by: f.id, skill: key, ry: line.ry, center: { x: line.x, z: line.z }, ...power };
      const cut = new Set();
      for (let t = now + s.windup + i * s.every; t < snapAt; t += STRAND_TICK) match.pending.push({ ...base, at: t, struck: cut });
      match.pending.push({ ...base, at: snapAt, struck, over: { ...power.over, dmg: s.snap.dmg, heavy: true } });
    });
    return { ...spot(center), ms: s.windup + (s.strands - 1) * s.every };
  },
  shadow(match, f, key, s, ry, now) {
    const at = farthestSpot(f.pose, ry, s.put ?? s.reach, match.obstacles);
    f.shadow = { ...at, until: now + s.life };
    return { ...spot(at), ms: s.life };
  },
  flurry(match, f, key, s, ry, now) {
    const marks = f.stack;
    f.stack = 0;
    f.spinUntil = now + s.windup + (s.combo.length - 1) * s.every;
    s.combo.forEach((dmg, i) => {
      const last = i === s.combo.length - 1;
      match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup + i * s.every, flurry: true, over: { dmg: dmg + (last ? marks * s.perMark : 0), ...(last ? { heavy: true, knock: 1.4 } : {}) } });
    });
    return { ms: s.windup + s.combo.length * s.every, marks };
  },
  area(match, f, key, s, ry, now, power, foes) {
    const center = s.self ? { x: f.pose.x, z: f.pose.z } : castPoint(f.pose, ry, s, foes, match.obstacles);
    const start = now + s.windup;
    const link = s.swallow ? { eat: { n: 0 } } : null; // จำนวนลูกยิงที่หลุมดำกลืนไป ใช้ร่วมกันทั้งแรงดูดกับทีระเบิด
    s.hits.forEach(({ at, ...over }, i) => match.pending.push({ by: f.id, skill: key, ry, at: start + at, center, link, ...power, over: { ...over, ...power.over, ...(power.surge && !i ? { dmg: over.dmg + power.surge } : {}) } }));
    const end = start + s.hits.at(-1).at;
    if (s.pull) match.pending.push({ by: f.id, skill: key, at: start, pull: s.pull, center, ry, link });
    for (const kind of ['lava', 'glow']) if (s[kind]) match.pending.push({ by: f.id, skill: key, at: end, lay: kind, center });
    if (s.shards) match.pending.push({ by: f.id, skill: key, at: end, scatter: shardsOf(center, s) });
    if (s.vanish) {
      // หายตัว: ตีไม่โดนจนกว่าจะโผล่ข้างวงฝั่งที่มา (โผล่ก่อนฟันปิดนิดเดียว อีกฝ่ายเห็นทัน)
      f.leapUntil = f.safeUntil = end;
      match.pending.push({ by: f.id, skill: key, ry, at: end - 260, warp: besideOf(center, f.pose, match.obstacles), look: center });
    } else if (s.gauge) f.stillUntil = s.hold ? end : start;
    return { ...spot(center), ms: end - now };
  },
  path(match, f, key, s, ry, now, power) {
    // ชนเสา = ไปได้แค่หน้าเสาแล้ววนกลับ
    let { reach } = s;
    while (reach > 1.4 && inPillar(f.pose.x + Math.sin(ry) * reach, f.pose.z + Math.cos(ry) * reach, 0.2, match.obstacles)) reach -= 0.3;
    const from = { x: f.pose.x, z: f.pose.z };
    const total = s.out + s.ret;
    const legs = [new Set(), new Set()]; // ขาไป/ขากลับ โดนคนเดิมได้ขาละครั้ง
    for (let t = PATH_STEP; t <= total; t += PATH_STEP) {
      const back = t > s.out;
      match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup + t, center: throwPoint(from, ry, { ...s, reach }, t / total), struck: legs[back ? 1 : 0], ...(back ? { link: { first: legs[0] } } : {}), ...power });
    }
    if (s.ride) f.windUntil = Math.max(f.windUntil, now + s.windup + total);
    if (!s.free) f.readyAt = Math.max(f.readyAt, now + s.windup + total); // ค้อนไม่อยู่ในมือ ตีไม่ได้
    return { ...spot(from), reach: cm(reach), ms: s.windup + total };
  },
  rewind(match, f, key, s, ry, now) {
    const then = f.past.find((p) => p.at >= now - s.ago) ?? { ...f.pose, hp: f.hp };
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, warp: { x: then.x, z: then.z }, healFrom: then.hp });
    return { ...spot(then), ms: s.windup };
  },
};
Object.assign(ARTS, WONDERS, ENCORE, FORGE);
export const isArt = (s) => Boolean(ARTS[s.type]);
export function castArt(match, f, key, s, ry, now, foes) {
  if (s.type === 'burst' && !riftsOf(match, f.id).length) return null;
  const res = ARTS[s.type](match, f, key, s, ry, now, skillPower(f, s), foes);
  return res && { skill: key, ry: cm(ry), windup: s.windup, ...res };
}
// กดซ้ำตอนเงายังอยู่: สลับที่กับเงา แล้วฟันรอบตัว
export function swapShadow(match, f, ry, now) {
  const s = SKILLS.shadow;
  const from = spot(f.pose);
  const to = spot(f.shadow);
  f.shadow = null;
  warpTo(f, to, now);
  f.readyAt = Math.max(f.readyAt, now + s.strike + 200);
  match.pending.push({ by: f.id, skill: 'shadow', ry, at: now + s.strike });
  match.pending.push({ by: f.id, skill: 'shadow', ry, at: now + s.bomb.wait, center: from, over: { type: 'area', dmg: s.bomb.dmg, radius: s.bomb.radius } });
  return { skill: 'shadow', swap: true, ry: cm(ry), windup: s.strike, ms: s.strike, ...to, from, bomb: s.bomb.wait };
}

function besideOf(center, from, obstacles) {
  const d = gap(center, from) || 1;
  const at = { x: clampArena(center.x + ((from.x - center.x) / d) * 1.5, halfOf(obstacles)), z: clampArena(center.z + ((from.z - center.z) / d) * 1.5, halfOf(obstacles)) };
  return inPillar(at.x, at.z, BODY_RADIUS, obstacles) ? { x: from.x, z: from.z } : at;
}

// ---------- ย้ายที่ทันที ----------
// ตำแหน่งปกติมาจากเครื่องคนเล่น → หลังย้าย server ต้องไม่เชื่อตำแหน่งเก่าที่ส่งมาก่อนเครื่องนั้นรู้ตัว
export function warpTo(f, to, now) {
  f.pose = { ...f.pose, x: to.x, y: 0, z: to.z };
  f.rootUntil = 0;
  f.trail = [];
  f.warp = isBot(f) ? null : { x: to.x, z: to.z, until: now + WARP_MS };
}
export function staleAfterWarp(f, raw, now) {
  if (!f.warp) return false;
  if (now < f.warp.until && gap(raw, f.warp) > WARP_NEAR) return true;
  f.warp = null;
  return false;
}

// ท่าในคิวที่ไม่ใช่การตี (ย้ายที่ / เปิดแรงดูด) · คืน true = จัดการแล้ว
export function resolveArt(match, p, f, now, events) {
  if (p.pull) {
    openPull(match, p.by, p.center, p.pull, p.skill, now, events, { eat: p.link?.eat });
    return true;
  }
  if (p.lay) {
    layPatch(match, p.by, p.skill, p.lay, p.center, now, events);
    return true;
  }
  if (!p.warp) return Boolean(p.flurry && disabled(f, now)); // โดนปัดกลางชุดฟันรัว = ที่เหลือไม่ออก
  warpTo(f, p.warp, now);
  if (p.look) f.pose.ry = Math.atan2(p.look.x - f.pose.x, p.look.z - f.pose.z);
  events.push({ type: 'warp', id: f.id, skill: p.skill, ...spot(p.warp), ry: cm(f.pose.ry) });
  if (p.healFrom === undefined) return true;
  const s = SKILLS[p.skill];
  heal(f, Math.min(s.heal, Math.max(0, p.healFrom - f.hp) * s.share), events);
  if (s.cleanse) f.slowUntil = f.mireUntil = f.poisonUntil = f.bleedUntil = f.burnUntil = f.rootUntil = f.dotAt = 0;
  return true;
}

// ---------- รอยแยก + แรงดูด ----------
export const riftsOf = (match, id) => match.field.rifts.filter((r) => r.by === id);
function addRift(match, f, at, now, events) {
  const p = PASSIVES.sword;
  const { field } = match;
  const mine = riftsOf(match, f.id);
  // ทับจุดเดิม = ต่ออายุรอยเดิม ไม่งั้นยืนฟันที่เดียวได้ 3 รอยซ้อนกัน · เกิน 3 = อันเก่าสุดหาย
  const old = mine.find((r) => gap(r, at) < p.gap) ?? (mine.length >= p.max ? mine[0] : null);
  field.rifts = field.rifts.filter((r) => r !== old);
  field.riftSeq += 1;
  const rift = { id: field.riftSeq, by: f.id, ...spot(at), until: now + p.ttl };
  field.rifts.push(rift);
  events.push({ type: 'rift', ...publicRift(rift, now), ...(old ? { old: old.id } : {}) });
}
export const publicRift = (r, now) => ({ id: r.id, by: r.by, x: r.x, z: r.z, ms: r.until - now });
// dir = ทิศที่จุดดูดเคลื่อนไป (พายุ) · eat = ตัวนับลูกยิงที่ถูกกลืน (หลุมดำ)
export function openPull(match, by, at, pull, skill, now, events, { dir = 0, eat = null } = {}) {
  const drift = pull.drift ?? 0;
  const move = { vx: cm(Math.sin(dir) * drift), vz: cm(Math.cos(dir) * drift) };
  const zone = { by, ...spot(at), ...move, radius: pull.radius, speed: pull.speed, ramp: pull.ramp ?? 1, born: now, until: now + pull.ms, eat };
  match.field.pulls.push(zone);
  events.push({ type: 'pull', by, skill, x: zone.x, z: zone.z, ...move, radius: zone.radius, speed: zone.speed, ramp: zone.ramp, ms: pull.ms });
}
// ดูดบอทเข้ากลาง · คนจริงเครื่องตัวเองขยับเอง (ตำแหน่งเป็นของเครื่องเขา)
function stepPulls(match, now, dt) {
  const { field } = match;
  field.pulls = field.pulls.filter((z) => z.until > now);
  for (const z of field.pulls) {
    z.x += z.vx * dt;
    z.z += z.vz * dt;
  }
  for (const z of field.pulls) for (const f of Object.values(match.fighters)) {
    if (!isBot(f) || f.team === match.fighters[z.by].team || f.hp <= 0 || f.carry || now < f.rollUntil || now < f.leapUntil) continue;
    const d = gap(f.pose, z);
    if (d > z.radius || d < 0.15) continue;
    const k = Math.min(1, (pullSpeed(z, (now - z.born) / (z.until - z.born)) * dt) / d);
    const x = f.pose.x + (z.x - f.pose.x) * k;
    const zz = f.pose.z + (z.z - f.pose.z) * k;
    if (!inPillar(x, zz, BODY_RADIUS, match.obstacles)) f.pose = { ...f.pose, x: cm(x), z: cm(zz) };
  }
}

// ---------- ผลหลังโดนตี: เกจ + กลไกอาชีพ ----------
export const fill = (f, n) => (f.gauge = Math.min(GAUGE.max, f.gauge + n));
const STABS = ['dagger', 'backstab', 'shadow', 'bloodweb', 'shadowchain', 'deathmark'];
const NO_RIFT = ['riftburst', 'riftcut', 'daybreak', 'sakura', 'inkworld']; // ท่าที่ใช้รอยแยกหรือเป็นไม้ตาย ไม่ทิ้งรอยเพิ่ม
const FAR_SHOT = (spec, a, b) => spec.type === 'shot' && gap(a, b) > PASSIVES.bow.range;
export function afterHit(match, by, target, spec, { dmg, blocked, perfect }, now, events) {
  const f = match.fighters[by];
  if (!f || by === target.id) return; // เหยียบกับดักตัวเองไม่ได้เกจ
  fill(f, dmg * GAUGE.deal);
  fill(target, dmg * GAUGE.take + (perfect ? GAUGE.perfect : 0));
  const charge = (one) => one.cls === 'hammer' && (one.stack = Math.min(PASSIVES.hammer.max, one.stack + 1));
  charge(target);
  if (blocked || dmg <= 0) return;
  charge(f);
  if (f.cls === 'sword' && !NO_RIFT.includes(spec.key)) addRift(match, f, target.pose, now, events);
  if (f.cls === 'dagger' && STABS.includes(spec.key)) {
    f.stack = Math.min(PASSIVES.dagger.max, f.stack + 1);
    f.stackUntil = now + PASSIVES.dagger.ttl;
  }
  if (f.cls === 'bow' && FAR_SHOT(spec, f.pose, target.pose)) f.windUntil = Math.max(f.windUntil, now + PASSIVES.bow.ms); // นกพายุให้ลมส่งยาวกว่า ห้ามตัดสั้น
}

// ---------- ทุก tick ----------
export function stepArts(match, now, dt) {
  match.field.rifts = match.field.rifts.filter((r) => r.until > now);
  stepPulls(match, now, dt);
  for (const f of Object.values(match.fighters)) {
    if (f.cls === 'dagger' && f.stack && now >= f.stackUntil) f.stack = 0;
    if (f.shadow && now >= f.shadow.until) f.shadow = null;
    if (f.cls !== 'staff') continue;
    f.past.push({ at: now, x: f.pose.x, z: f.pose.z, hp: f.hp });
    while (f.past[0].at < now - SKILLS.rewind.ago - 100) f.past.shift();
  }
}
// ขีดของอาชีพ + เกจ ที่ต้องโชว์ · ส่งเฉพาะตอนเปลี่ยน
export const publicKit = (match, f, now) => ({
  gauge: match.practice ? GAUGE.max : Math.floor(f.gauge),
  stack: f.cls === 'sword' ? riftsOf(match, f.id).length : f.stack,
  wind: Math.max(0, f.windUntil - now),
});
export function pushKitChanges(match, now, events) {
  for (const f of Object.values(match.fighters)) {
    const kit = publicKit(match, f, now);
    const sig = `${kit.gauge}|${kit.stack}|${f.windUntil}`;
    if (sig === (f.kitSent ?? '0|0|0')) continue;
    f.kitSent = sig;
    events.push({ type: 'kit', id: f.id, ...kit });
  }
}
export const canSwap = (f, now) => shadowOut(f, now) && !held(f, now);
