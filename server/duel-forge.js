// สกิลชุดที่ 5 (Man ติ 2026-12-26 ว่ากลไกซ้ำกัน): วงหมึกผนึก คืนจันทร์เลือด ตราประหาร เสาอัสนี หัวใจพายุ เหยี่ยวพายุ มังกรบัญชา
// + เงาตีตาม กำแพงสะท้อน เหวี่ยงวงดาว ลากคู่ย้อนเวลา · pure เหมือน duel.js · ดาเมจทุกครั้งผ่าน hit() = applyHit ที่เดียว
// event 'art' บอกทุกเครื่องว่าถึงช่วงไหน ภาพจึงตรงกับที่ตัดสินจริง
import { BODY_RADIUS, castPoint, clampArena, drakeStep, halfOf, inPillar, lineGap, localOf, PASSIVES, SKILLS } from '../public/arena-rules.js';
import { applyStatuses } from './duel-status.js';
import { heal } from './duel-traits.js';

const cm = (v) => Math.round(v * 100) / 100;
const spot = (p) => ({ x: cm(p.x), z: cm(p.z) });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const LOW_Y = 0.6; // ลอยสูงกว่านี้ = ข้ามเส้น/สายฟ้าได้
const TICK = 50;
const PAST_MS = 2700;
const SEND = 150; // ส่งตำแหน่งมังกรทุกกี่ ms (หน้าเว็บเดินตามสูตรเดียวกันระหว่างรอ)

export const newForgeKit = () => ({ more: {}, moonHarvestAt: 0, doomed: null, past3: [] });
export const newForgeField = () => ({ rings: [], pillars: [], hawks: [], drakes: [], forgeSeq: 0 });

const tell = (events, by, skill, step, more = {}) => events.push({ type: 'art', by, skill, step, ...more });
const alive = (match, team) => Object.values(match.fighters).filter((f) => f.team !== team && f.hp > 0);
const nearestFoe = (match, f, at = f.pose) => alive(match, f.team).sort((a, b) => gap(a.pose, at) - gap(b.pose, at))[0];
const nextId = (match) => (match.field.forgeSeq += 1);
const dodging = (f, now) => now < f.rollUntil || now < f.safeUntil || f.pose.y > LOW_Y;

// ---------- ออกท่า ----------
export const FORGE = {
  inkring(match, f, key, s, ry, now, power, foes) {
    const center = castPoint(f.pose, ry, s, foes, match.obstacles);
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'ring', center, power });
    return { ...spot(center), ms: s.windup };
  },
  // พลังเสริมตัวเอง: จันทร์เลือดกับหัวใจพายุ ต่างกันที่ status
  buff(match, f, key, s, ry, now) {
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'buff' });
    return { ms: s.windup };
  },
  // ม้วนภาพหมึก: ช่วงที่ภาพกางอยู่ ทุกดาบมีเส้นหมึกพุ่งตาม (inkStroke) · กดซ้ำ = ประทับตราปิดภาพ
  scroll(match, f, key, s, ry, now) {
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'scroll' });
    return { ms: s.windup };
  },
  doom(match, f, key, s, ry, now) {
    const foe = nearestFoe(match, f);
    if (!foe || gap(foe.pose, f.pose) > s.reach) return null; // ไม่มีใครในระยะ ไม่ให้เสียเกจฟรี
    f.stillUntil = now + s.windup;
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'doom', foe: foe.id });
    return { ...spot(foe.pose), target: foe.id, ms: s.windup };
  },
  pillar(match, f, key, s, ry, now, power, foes) {
    const center = castPoint(f.pose, ry, s, foes, match.obstacles);
    f.stillUntil = now + s.windup;
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, center, ...power, over: { ...power.over, type: 'area', dmg: s.slam + (power.surge ?? 0), heavy: true } });
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'pillar', center });
    return { ...spot(center), ms: s.windup };
  },
  // มาถึงแล้วโฉบจุดที่เล็งก่อนหนึ่งครั้ง จากนั้นค่อยบินรอตามคนยิง
  hawk(match, f, key, s, ry, now, power, foes) {
    const goal = castPoint(f.pose, ry, s, foes, match.obstacles);
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'hawk', goal });
    return { ...spot(goal), ms: s.windup };
  },
  drake(match, f, key, s, ry, now, power, foes) {
    const goal = castPoint(f.pose, ry, s, foes, match.obstacles);
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, forge: 'drake', goal });
    return { ...spot(goal), ms: s.windup };
  },
};

// ---------- กดซ้ำ ----------
// more = ท่าที่กดซ้ำได้ แยกตามชื่อท่า (กำแพงกับเสาอัสนีค้างพร้อมกันได้)
export const canMore = (f, key, now) => Boolean(f.more[key] && now < f.more[key].until);
export function pressMore(match, f, key, ry, now, aim = {}, foes = []) {
  const m = f.more[key];
  if (now < m.from) return null;
  const s = SKILLS[key];
  const at = castPoint(f.pose, ry, { ...s, ...(Number.isFinite(aim.put) ? { put: Math.min(s.reach, Math.max(0.5, aim.put)) } : {}) }, foes, match.obstacles);
  const reply = { skill: key, again: true, ry: cm(ry), windup: 0 };
  if (key === 'winddrake') {
    const drake = match.field.drakes.find((d) => d.by === f.id);
    if (!drake) return null;
    m.from = now + s.gap;
    drake.goal = { ...at };
    return { ...reply, ...spot(at), order: drake.id, ms: 0 };
  }
  if (key === 'hawk') {
    const hawk = match.field.hawks.find((h) => h.by === f.id);
    if (!hawk || now < hawk.readyAt) return null;
    hawk.order = at; // โฉบตอนเดิน tick ถัดไป (ที่นี่ไม่มีช่องส่งเหตุการณ์)
    return { ...reply, ...spot(at), ms: s.wait };
  }
  delete f.more[key];
  if (key === 'stormpillar') return recall(match, f, s, ry, now);
  if (key === 'orbit') return nova(match, f, s, ry, now);
  if (key === 'inkworld') return stamp(match, f, s, ry, now, at, reply);
  return null;
}
function stamp(match, f, s, ry, now, at, reply) {
  const { wait, from, ...over } = s.seal;
  f.scrollUntil = now + wait; // ภาพยังกางอยู่จนตราลงถึงพื้น
  match.pending.push({ by: f.id, skill: 'inkworld', ry, at: now + wait, center: at, own: true, over: { ...over, type: 'area', heavy: true } });
  return { ...reply, ...spot(at), ms: wait };
}
// เส้นหมึกที่พุ่งออกจากปลายดาบ (เรียกจาก attack) · กดประทับตราไปแล้วไม่มีเส้นอีก
export function inkStroke(match, f, ry, at, now) {
  if (now >= f.scrollUntil || !f.more.inkworld) return;
  match.pending.push({ by: f.id, skill: 'inkworld', ry, at, over: { type: 'shot', look: 'inkstroke', ...SKILLS.inkworld.stroke } });
}
function recall(match, f, s, ry, now) {
  const p = match.field.pillars.find((x) => x.by === f.id);
  if (!p) return null;
  const { windup, run, radius, dmg, stun } = s.recall;
  const struck = new Set();
  p.until = now + windup;
  p.called = true;
  const to = spot(f.pose);
  for (let t = 0; t <= run; t += TICK) {
    const k = t / run;
    match.pending.push({ by: f.id, skill: 'stormpillar', ry, at: now + windup + t, center: { x: p.x + (to.x - p.x) * k, z: p.z + (to.z - p.z) * k }, struck, over: { type: 'path', dmg, radius, stun, knock: 1.4, heavy: true } });
  }
  f.readyAt = Math.max(f.readyAt, now + windup + run);
  return { skill: 'stormpillar', again: true, ry: cm(ry), windup, ms: windup + run, x: p.x, z: p.z, to };
}
// เหวี่ยงวงดาวออก: วงแหวนขยาย โดนคนละครั้ง · ดาวชุดที่เหลือถูกใช้ไปหมด
function nova(match, f, s, ry, now) {
  match.pending = match.pending.filter((p) => !(p.by === f.id && p.skill === 'orbit'));
  const { outer, dmg, run, mire } = s.nova;
  const struck = new Set();
  const center = spot(f.pose);
  for (let t = 0; t <= run; t += TICK) {
    const r = s.radius + (outer - s.radius) * (t / run);
    match.pending.push({ by: f.id, skill: 'orbit', ry, at: now + t, center, struck, over: { type: 'band', dmg, mire, knock: 1.2, heavy: true, inner: Math.max(0, r - 0.7), outer: r } });
  }
  return { skill: 'orbit', again: true, ry: cm(ry), windup: 0, ms: run, ...center };
}

// ---------- คิวท่า ----------
export function resolveForge(match, p, f, now, events, hit) {
  if (!p.forge) return false;
  const s = SKILLS[p.skill];
  const { field } = match;
  const id = nextId(match);
  if (p.forge === 'ring') {
    const ring = { id, by: f.id, ...spot(p.center), radius: s.radius, until: now + s.life, boost: p.power?.boost ?? 1, inside: new Map(), cutAt: new Map() };
    for (const foe of alive(match, f.team)) ring.inside.set(foe.id, gap(foe.pose, ring) < s.radius);
    field.rings.push(ring);
    tell(events, f.id, p.skill, 'ring', publicRing(ring, now));
  } else if (p.forge === 'buff') {
    f[`${s.status}Until`] = now + s.life;
    if (s.status === 'moon') f.moonHarvestAt = now + s.life;
    if (s.status === 'gale') f.slowUntil = f.mireUntil = 0; // ลมปัดของที่ถ่วงขาออก
    tell(events, f.id, p.skill, 'buff', { target: f.id, ms: s.life });
  } else if (p.forge === 'scroll') {
    f.scrollUntil = now + s.life;
    f.more[p.skill] = { from: now + s.seal.from, until: f.scrollUntil };
    tell(events, f.id, p.skill, 'open', { target: f.id, ms: s.life });
  } else if (p.forge === 'doom') doomStart(match, p, f, s, now, events, hit);
  else if (p.forge === 'pillar') {
    const pillar = { id, by: f.id, ...spot(p.center), until: now + s.life, next: now + s.tether.every };
    field.pillars.push(pillar);
    f.more[p.skill] = { from: now + 300, until: pillar.until };
    tell(events, f.id, p.skill, 'pillar', publicPillar(pillar, now));
  } else if (p.forge === 'hawk') {
    const hawk = { id, by: f.id, left: s.dives, readyAt: now, until: now + s.life };
    field.hawks = [...field.hawks.filter((h) => h.by !== f.id), hawk];
    f.more[p.skill] = { from: now + 200, until: hawk.until };
    tell(events, f.id, p.skill, 'hawk', publicHawk(hawk, now));
    dive(match, hawk, p.goal, now, events);
  } else if (p.forge === 'drake') {
    const drake = { id, by: f.id, x: f.pose.x + Math.sin(p.ry) * 0.8, z: f.pose.z + Math.cos(p.ry) * 0.8, ry: p.ry, goal: p.goal, until: now + s.life, hitAt: new Map(), sentAt: 0 };
    field.drakes.push(drake);
    f.more[p.skill] = { from: now + s.gap, until: drake.until };
    tell(events, f.id, p.skill, 'drake', publicDrake(drake, now));
  }
  return true;
}
// โผล่หลังคู่แล้วฝังตรา · แทงไม่เข้า (บล็อก/สไลด์/สวน) = ฝังไม่ติด
function doomStart(match, p, f, s, now, events, hit) {
  const foe = match.fighters[p.foe];
  if (!foe || foe.hp <= 0) return;
  // ข้างหลังเป็นเสา ก็โผล่ข้าง ๆ แทน ไม่ให้เสียไม้ตายฟรีเพราะที่ยืนของคู่
  const beside = [0, 1, -1, 2].map((turn) => { const a = foe.pose.ry + Math.PI + turn * 1.3; return { x: clampArena(foe.pose.x + Math.sin(a) * 1.1, halfOf(match.obstacles)), z: clampArena(foe.pose.z + Math.cos(a) * 1.1, halfOf(match.obstacles)) }; });
  const to = beside.find((p) => !inPillar(p.x, p.z, BODY_RADIUS, match.obstacles)) ?? spot(f.pose);
  const ry = Math.atan2(foe.pose.x - to.x, foe.pose.z - to.z);
  f.pose = { ...f.pose, x: to.x, y: 0, z: to.z, ry };
  f.trail = [];
  f.warp = f.id.startsWith('npc:') ? null : { ...spot(to), until: now + 600 };
  events.push({ type: 'warp', id: f.id, skill: p.skill, ...spot(to), ry: cm(ry) });
  if (gap(to, foe.pose) > 2) return; // หลังคู่เป็นเสา ไปไม่ถึงตัว
  if (hit(f.id, foe, { ...s, key: p.skill, type: 'melee', dmg: s.stab }, f.pose) !== 'hit' || foe.hp <= 0) return;
  foe.doomed = { by: f.id, until: now + s.wait, sum: 0 };
  foe.doomUntil = foe.doomed.until;
  tell(events, f.id, p.skill, 'mark', { target: foe.id, ms: s.wait });
}

// ---------- เงาตีตาม ----------
// คืนท่าของเงา ณ จุดที่มันยืน · เงาหันหาคู่ที่ใกล้มันที่สุดเอง
export function mimicOf(match, f, now) {
  if (!f.shadow || now >= f.shadow.until) return null;
  const foe = nearestFoe(match, f, f.shadow);
  const ry = foe ? Math.atan2(foe.pose.x - f.shadow.x, foe.pose.z - f.shadow.z) : f.pose.ry;
  return { p: { center: spot(f.shadow), ry, boost: SKILLS.shadow.mimic, mimic: true, own: true }, tell: { ...spot(f.shadow), ry: cm(ry) } };
}

// ---------- กำแพงภูผาสะท้อน ----------
const wallOfFoe = (match, by, at, pad) => match.field.walls.find((w) => match.fighters[w.by].team !== match.fighters[by].team && inPillar(at.x, at.z, pad, [w.box]));
// ลูกยิงของอีกฝ่ายชนกำแพง: เด้งกลับเป็นของเจ้าของกำแพง · คืนลูกใหม่ (null = ชนอย่างอื่น)
export function bounceOffWall(match, shot, radius, now, events) {
  const wall = wallOfFoe(match, shot.by, shot, radius * 0.4 + 0.05);
  if (!wall) return null;
  const { ry } = wall.box;
  const n = { x: Math.sin(ry), z: Math.cos(ry) };
  const dot = shot.vx * n.x + shot.vz * n.z;
  match.shotSeq += 1;
  tell(events, wall.by, 'rockwall', 'wallHit', { id: wall.id, ...spot(shot), ry: cm(ry), back: true });
  const [vx, vz] = [shot.vx - 2 * dot * n.x, shot.vz - 2 * dot * n.z];
  return { ...shot, id: match.shotSeq, by: wall.by, mult: (shot.mult ?? 1) * SKILLS.rockwall.reflect, born: now, x: shot.x + vx * 0.03, z: shot.z + vz * 0.03, vx, vz };
}
// ฟันใส่กำแพง: แรงสะเทือนย้อนเข้ามือคนฟัน
export function hitWall(match, f, spec, now, events) {
  if (!['melee', 'slam'].includes(spec.type) || spec.key === 'rockwall') return;
  const reach = spec.type === 'slam' ? spec.range + spec.radius : spec.range;
  const wall = match.field.walls.find((w) => match.fighters[w.by].team !== f.team && (() => {
    const { along, side } = localOf(w.box, w.box.ry, f.pose);
    return Math.abs(side) < w.box.sx + 0.2 && Math.abs(along) < reach && Math.sign(-along) === Math.sign(Math.sin(f.pose.ry - w.box.ry + Math.PI / 2));
  })());
  if (!wall) return;
  const got = applyStatuses(f, { stun: SKILLS.rockwall.recoil }, false, now);
  const { side } = localOf(wall.box, wall.box.ry, f.pose);
  tell(events, wall.by, 'rockwall', 'wallHit', { id: wall.id, target: f.id, x: cm(wall.box.x + Math.cos(wall.box.ry) * side), z: cm(wall.box.z - Math.sin(wall.box.ry) * side), ry: cm(wall.box.ry), ...(got.stun ? { ms: got.stun } : {}) });
}

// ---------- หลังโดน ----------
export function forgeHit(match, by, target, spec, { dmg, blocked }, now, events) {
  const f = match.fighters[by];
  if (!f || f === target) return;
  const doom = target.doomed;
  if (doom?.by === by && spec.key !== 'deathmark') doom.sum += dmg;
  if (blocked) return;
  if (now < f.moonUntil && dmg > 0) applyStatuses(target, { bleed: SKILLS.bloodmoon.bleed }, false, now);
  if (f.cls === 'dagger' && f.stack >= PASSIVES.dagger.max && dmg > 0) applyStatuses(target, { bleed: PASSIVES.dagger.bleed }, false, now);
  if (spec.key === 'bloodrush' && spec.heavy) applyStatuses(target, { bleed: SKILLS.bloodrush.gash }, false, now);
  if (spec.key === 'timestop' && spec.stun) undo(match, f, target, now, events);
  if (spec.type === 'shot') {
    const hawk = match.field.hawks.find((h) => h.by === by);
    if (hawk && now >= hawk.readyAt) dive(match, hawk, target.pose, now, events);
  }
  // แมงกะพรุนวาร์ปตามเวทที่โดน
  const jelly = spec.key !== 'starjelly' && match.field.jellies.find((j) => j.by === by && now >= j.from && now >= (j.hopAt ?? 0) && gap(j, target.pose) > 1.4);
  if (jelly) {
    jelly.hopAt = now + SKILLS.starjelly.hop;
    Object.assign(jelly, spot(target.pose));
    tell(events, by, 'starjelly', 'jellyHop', { id: jelly.id, ...spot(jelly) });
  }
}
function dive(match, hawk, at, now, events) {
  const s = SKILLS.hawk;
  hawk.left -= 1;
  hawk.readyAt = now + s.gap;
  if (hawk.left <= 0) hawk.until = Math.min(hawk.until, now + s.wait + 500);
  const p = spot(at);
  match.pending.push({ by: hawk.by, skill: 'hawk', at: now + s.wait, center: p, over: { type: 'area', heavy: hawk.left <= 0 } });
  tell(events, hawk.by, 'hawk', 'dive', { id: hawk.id, ...p, ms: s.wait, left: hawk.left });
}
// นาฬิกาหยุดโลก: ลากคนโดนกลับไปจุดที่เขายืนเมื่อ ago ms ก่อน แล้วระเบิดตรงนั้น
function undo(match, f, target, now, events) {
  const s = SKILLS.timestop.undo;
  const then = spot(target.past3.find((p) => p.at >= now - s.ago) ?? target.pose);
  tell(events, f.id, 'timestop', 'undo', { target: target.id, ...then, from: spot(target.pose), wait: s.wait, ms: s.ms, boom: s.boom });
  target.carry = { from: { x: target.pose.x, z: target.pose.z }, to: then, start: now + s.wait, ms: s.ms, hold: null };
  tell(events, f.id, 'timestop', 'carry', { target: target.id, from: spot(target.pose), to: then, wait: s.wait, ms: s.ms });
  match.pending.push({ by: f.id, skill: 'timestop', at: now + s.boom, center: then, over: { type: 'area', dmg: s.dmg, radius: s.radius, knock: s.knock, stun: 0, heavy: true } });
}

// ---------- ทุก tick ----------
export function stepForge(match, now, dt, events, hit) {
  const all = Object.values(match.fighters);
  for (const f of all) {
    f.past3.push({ at: now, x: f.pose.x, z: f.pose.z });
    while (f.past3[0].at < now - PAST_MS) f.past3.shift();
    for (const [key, m] of Object.entries(f.more)) if (now >= m.until) delete f.more[key];
    if (f.moonHarvestAt && now >= f.moonHarvestAt) harvest(match, f, now, events);
    if (f.doomed && now >= f.doomed.until) doomEnd(match, f, now, events);
  }
  stepRings(match, now, events, hit);
  stepPillars(match, now, events, hit);
  for (const h of match.field.hawks) {
    if (!h.order) continue;
    dive(match, h, h.order, now, events);
    h.order = null;
  }
  for (const h of match.field.hawks.filter((x) => now >= x.until || match.fighters[x.by].hp <= 0)) {
    match.field.hawks = match.field.hawks.filter((x) => x !== h);
    delete match.fighters[h.by].more.hawk;
    tell(events, h.by, 'hawk', 'hawkEnd', { id: h.id });
  }
  stepDrakes(match, now, dt, events, hit);
}
// จันทร์ดับ: เลือดที่ยังไหลอยู่ของทุกคนระเบิดทีเดียว
function harvest(match, f, now, events) {
  const { base, perSec, max, reach } = SKILLS.bloodmoon.harvest;
  f.moonHarvestAt = 0;
  for (const foe of alive(match, f.team)) {
    const left = Math.max(foe.bleedUntil, foe.poisonUntil) - now;
    if (left <= 0 || gap(foe.pose, f.pose) > reach) continue;
    foe.bleedUntil = foe.poisonUntil = 0;
    const dmg = Math.min(max, Math.round(base + (left / 1000) * perSec + f.stack * 2));
    tell(events, f.id, 'bloodmoon', 'harvest', { target: foe.id, ms: 350 });
    match.pending.push({ by: f.id, skill: 'bloodmoon', on: foe.id, at: now + 350, over: { type: 'melee', dmg, bleed: 0, knock: 0.4, heavy: true } });
  }
}
function doomEnd(match, foe, now, events) {
  const s = SKILLS.deathmark;
  const { by, sum } = foe.doomed;
  foe.doomed = null;
  foe.doomUntil = 0;
  const f = match.fighters[by];
  if (!f || f.hp <= 0 || foe.hp <= 0) return;
  tell(events, by, 'deathmark', 'pop', { target: foe.id, ms: 300 });
  match.pending.push({ by, skill: 'deathmark', on: foe.id, at: now + 300, over: { type: 'melee', dmg: Math.min(s.max, Math.round(s.base + sum * s.share)), knock: 1.6, heavy: true } });
}
function stepRings(match, now, events, hit) {
  const s = SKILLS.inkring;
  for (const ring of [...match.field.rings]) {
    const spec = { ...s, key: 'inkring', type: 'area', dmg: Math.round(s.dmg * ring.boost) };
    for (const foe of alive(match, match.fighters[ring.by].team)) {
      const inside = gap(foe.pose, ring) < ring.radius;
      const was = ring.inside.get(foe.id) ?? inside;
      ring.inside.set(foe.id, inside);
      if (inside === was || now < (ring.cutAt.get(foe.id) ?? 0) || foe.carry) continue;
      if (dodging(foe, now)) {
        events.push({ type: 'dodge', by: ring.by, target: foe.id });
        continue;
      }
      ring.cutAt.set(foe.id, now + s.gap);
      tell(events, ring.by, 'inkring', 'cut', { id: ring.id, target: foe.id, ...spot(foe.pose) });
      hit(ring.by, foe, spec, ring);
    }
    if (now < ring.until) continue;
    match.field.rings = match.field.rings.filter((x) => x !== ring);
    tell(events, ring.by, 'inkring', 'ringEnd', { id: ring.id, ...spot(ring), radius: ring.radius });
    for (const foe of alive(match, match.fighters[ring.by].team)) if (match.phase === 'fight' && gap(foe.pose, ring) < ring.radius && !dodging(foe, now)) hit(ring.by, foe, { ...spec, dmg: s.close, heavy: true }, ring);
  }
}
function stepPillars(match, now, events, hit) {
  const s = SKILLS.stormpillar;
  for (const p of [...match.field.pillars]) {
    const f = match.fighters[p.by];
    if (now >= p.until || f.hp <= 0) {
      match.field.pillars = match.field.pillars.filter((x) => x !== p);
      delete f.more.stormpillar;
      tell(events, p.by, 'stormpillar', 'pillarEnd', { id: p.id, ...spot(p), why: p.called ? 'recall' : 'time' });
      continue;
    }
    if (p.called || now < p.next) continue;
    p.next += s.tether.every;
    const linked = gap(p, f.pose) <= s.tether.max;
    const caught = linked ? alive(match, f.team).filter((foe) => foe.pose.y <= LOW_Y && lineGap(p, f.pose, foe.pose) <= s.tether.radius + BODY_RADIUS) : [];
    tell(events, p.by, 'stormpillar', 'shock', { id: p.id, linked, targets: caught.map((x) => x.id) });
    for (const foe of caught) if (match.phase === 'fight') hit(p.by, foe, { ...s, key: 'stormpillar', type: 'area', dmg: s.tether.dmg, knock: 0 }, p);
  }
}
function stepDrakes(match, now, dt, events, hit) {
  const s = SKILLS.winddrake;
  for (const d of [...match.field.drakes]) {
    const f = match.fighters[d.by];
    Object.assign(d, drakeStep(d, s, dt, halfOf(match.obstacles)));
    if (now >= d.until || f.hp <= 0) {
      match.field.drakes = match.field.drakes.filter((x) => x !== d);
      delete f.more.winddrake;
      tell(events, d.by, 'winddrake', 'drakeEnd', { id: d.id, ...spot(d) });
      continue;
    }
    for (const foe of alive(match, f.team)) {
      if (match.phase !== 'fight' || foe.pose.y > 1.6 || now < (d.hitAt.get(foe.id) ?? 0) || gap(foe.pose, d) > s.radius + BODY_RADIUS) continue;
      d.hitAt.set(foe.id, now + s.every);
      hit(d.by, foe, { ...s, key: 'winddrake', type: 'area', heavy: true }, { x: d.x - Math.sin(d.ry), z: d.z - Math.cos(d.ry) });
    }
    if (now < d.sentAt) continue;
    d.sentAt = now + SEND;
    tell(events, d.by, 'winddrake', 'drakeAt', publicDrake(d, now));
  }
}
// จันทร์เลือด: เลือดที่ไหลจากคู่กลับมาหาเรา (เรียกหลัง stepDots ด้วยรายการของ tick นั้น)
export function drinkDots(match, now, events) {
  for (const ev of events.filter((e) => e.type === 'dot' && e.kinds.includes('bleed'))) {
    const foe = match.fighters[ev.target];
    for (const f of Object.values(match.fighters)) if (f.team !== foe.team && now < f.moonUntil) heal(f, ev.dmg * SKILLS.bloodmoon.sip, events);
  }
}

// ---------- ของที่ยังอยู่ในลาน (คนเข้ามาดูกลางคัน) ----------
const publicRing = (r, now) => ({ id: r.id, x: r.x, z: r.z, radius: r.radius, ms: Math.max(0, r.until - now) });
const publicPillar = (p, now) => ({ id: p.id, x: p.x, z: p.z, ms: Math.max(0, p.until - now) });
const publicHawk = (h, now) => ({ id: h.id, left: h.left, ms: Math.max(0, h.until - now) });
const publicDrake = (d, now) => ({ id: d.id, ...spot(d), ry: cm(d.ry), goal: spot(d.goal), ms: Math.max(0, d.until - now) });
export const publicForge = (match, now) => [
  ...match.field.rings.map((r) => ({ by: r.by, skill: 'inkring', step: 'ring', ...publicRing(r, now) })),
  ...match.field.pillars.map((p) => ({ by: p.by, skill: 'stormpillar', step: 'pillar', ...publicPillar(p, now) })),
  ...match.field.hawks.map((h) => ({ by: h.by, skill: 'hawk', step: 'hawk', ...publicHawk(h, now) })),
  ...match.field.drakes.map((d) => ({ by: d.by, skill: 'winddrake', step: 'drake', ...publicDrake(d, now) })),
];
export function clearForge(match, id, events = []) {
  const { field } = match;
  for (const [list, skill, step] of [['rings', 'inkring', 'ringEnd'], ['pillars', 'stormpillar', 'pillarEnd'], ['hawks', 'hawk', 'hawkEnd'], ['drakes', 'winddrake', 'drakeEnd']]) {
    for (const x of field[list].filter((one) => one.by === id)) tell(events, id, skill, step, { id: x.id, why: 'gone', ...(Number.isFinite(x.x) ? { ...spot(x), ...(x.radius ? { radius: x.radius } : {}) } : {}) });
    field[list] = field[list].filter((one) => one.by !== id);
  }
  Object.assign(match.fighters[id], { moonUntil: 0, galeUntil: 0, scrollUntil: 0 });
}
