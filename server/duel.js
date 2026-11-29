// ลานประลอง 1v1: คิวรอคู่ + ตัดสินว่าใครโดนอะไร เลือดเหลือเท่าไร ใครชนะ
// server เป็นคนตัดสินดาเมจทั้งหมด (คนตีแค่บอกว่า "ฟันแล้ว" คนโดนแค่ส่งตำแหน่ง) → โกงยิงโดนเองไม่ได้
// ฟังก์ชันในไฟล์นี้ไม่แตะ socket/เวลาเครื่อง: รับ now เข้ามา คืนรายการเหตุการณ์ ให้ index.js เป็นคนกระจาย
import {
  ARENA_HALF, attackSpec, BLOCK_ARC, BODY_HEIGHT, BODY_RADIUS, CHARGE, chargePower, chargeSpec, CHARGES, CLASS_CHARGE, PERFECT_BLOCK, RIPOSTE, riposteDmg, CLASS_SKILL, COMBO_WINDOW, nextComboStep, clampArena, cleanClass, COUNTDOWN_MS, DASH_ENABLED, DASH_MS, FIGHT_MS, SHIELD,
  HP_MAX, inPillar, obstaclesOf, pickMap, POTION, RESULT_MS, ROLL_IFRAME_MS, ROLL_MS, SHOT_HEIGHT, SKILL_RECOVER_MS, SKILLS, SLAM_DODGE_Y, SPAWNS, STAMINA, SWAP_MS, WEAPON_KINDS, WEAPONS,
} from '../public/arena-rules.js';
import { RESTS } from './avatar.js';

const MAX_Y = 6; // กระโดดในลาน (พื้นเรียบ) สูงสุด ~1.3 m เผื่อไว้
const round = (v) => Math.round(v * 100) / 100;
const wrapAngle = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

// ห้องหนึ่งมีได้หลายแมตช์พร้อมกัน (ทุกแมตช์ใช้ลานเดียวกันบนแมพ แต่คนสู้เห็นแค่คู่ของตัวเอง)
// จำกัดจำนวนไว้กัน server ทำงานหนักเกิน (ทุกแมตช์เดินทุก 50 ms)
export const MAX_MATCHES = 8;

// map = บังคับแผนที่ทุกแมตช์ (test ใช้ให้ผลไม่สุ่ม) · ไม่ส่ง = สุ่มทุกแมตช์
export function createArena({ map } = {}) {
  return {
    fixedMap: map ?? null,
    queue: [],
    matches: new Map(), // id → match
    seq: 0,
    wins: new Map(), // ชื่อ → จำนวนครั้งที่ชนะ (ไว้ใส่มงกุฎ)
    // แมตช์ล่าสุด (test เดิมกับโค้ดที่มีแมตช์เดียวใช้ได้เหมือนเดิม)
    get match() {
      return [...this.matches.values()].at(-1) ?? null;
    },
  };
}

// แมตช์ที่คนนี้สู้อยู่ (ไม่ได้สู้ = null)
export function matchOf(arena, id) {
  for (const match of arena.matches.values()) if (match.fighters[id]) return match;
  return null;
}
// ติดเลขแมตช์ให้ทุกเหตุการณ์ → index.js รู้ว่าต้องส่งให้ใคร · หน้าเว็บกรองเฉพาะแมตช์ตัวเอง
const tagged = (match, events) => events.map((e) => ({ ...e, matchId: match.id }));

// ---------- คิว ----------
// กดเข้าคิว: ถ้ามีคนรออยู่แล้วและลานว่าง → เริ่มแมตช์ทันที · คืน { queued } หรือ { match }
export function joinQueue(arena, id, name, now, cls) {
  if (isFighter(arena, id)) return { error: 'กำลังประลองอยู่' };
  if (!arena.queue.some((q) => q.id === id)) arena.queue.push({ id, name, cls: cleanClass(cls) });
  const match = startIfReady(arena, now);
  return match ? { match } : { queued: true };
}

export function leaveQueue(arena, id) {
  const before = arena.queue.length;
  arena.queue = arena.queue.filter((q) => q.id !== id);
  return arena.queue.length !== before;
}

export const queueNames = (arena) => arena.queue.map((q) => q.name);
export const isFighter = (arena, id) => Boolean(matchOf(arena, id));

// มีคนรอครบคู่ และยังเปิดแมตช์เพิ่มได้ → จับคู่สองคนแรกในคิว
export function startIfReady(arena, now) {
  if (arena.matches.size >= MAX_MATCHES || arena.queue.length < 2) return null;
  return createMatch(arena, arena.queue.splice(0, 2), now);
}

// สร้างแมตช์จากผู้เล่น 2 คน (คนจริง หรือคน + NPC) · extra = ช่องเสริมของผู้เล่น เช่น look ของ NPC
export function createMatch(arena, pair, now, extra = {}) {
  arena.seq += 1;
  const fighters = {};
  pair.forEach(({ id, name, look, cls }, side) => {
    const spawn = SPAWNS[side];
    const kind = cleanClass(cls);
    // weapon = อาวุธในมือ = อาชีพ (ชื่อเดียวกัน) · skillReadyAt = สกิล Q ใช้ได้อีกเมื่อไหร่
    fighters[id] = {
      id, name, side, hp: HP_MAX, cls: kind, weapon: kind, readyAt: 0, skillReadyAt: 0, parryUntil: 0, slowUntil: 0, spinUntil: 0,
      combo: 0, comboUntil: 0, chargeFrom: 0, perfectUntil: 0, perfectReadyAt: 0, riposteUntil: 0,
      stamina: STAMINA.max, spentAt: 0, blocking: false, rollUntil: 0, stunUntil: 0, potionReadyAt: 0, drinkUntil: 0,
      pose: { x: spawn.x, y: 0, z: spawn.z, ry: spawn.ry }, ...(look ? { look } : {}),
    };
  });
  const match = {
    id: arena.seq,
    phase: 'countdown',
    phaseAt: now,
    order: pair.map((p) => p.id),
    fighters,
    weapons: [], // (เดิมมีอาวุธวางบนพื้น · ตอนนี้เลือกหลัก/รองก่อนเข้าลานแทน)
    pending: [], // ท่าที่กำลังง้าง รอถึงเวลาโดน
    shots: [], // ลูกธนู/ลูกไฟที่ลอยอยู่
    shotSeq: 0,
    winner: null,
    ...extra,
  };
  match.map ??= arena.fixedMap ?? pickMap();
  match.obstacles = obstaclesOf(match.map);
  arena.matches.set(match.id, match);
  return match;
}

const opponentOf = (match, id) => match.fighters[match.order.find((other) => other !== id)];

// ข้อมูลที่ส่งให้หน้าเว็บ: ms ที่เหลือ (ไม่ส่งเวลา server ตรงๆ เพราะนาฬิกาแต่ละเครื่องไม่ตรงกัน)
export function publicMatch(match, now) {
  const length = { countdown: COUNTDOWN_MS, fight: match.practice ? 0 : FIGHT_MS, over: RESULT_MS }[match.phase];
  return {
    id: match.id,
    phase: match.phase,
    map: match.map,
    msLeft: Math.max(0, match.phaseAt + length - now),
    fighters: match.order.map((id) => {
      const f = match.fighters[id];
      return {
        id, name: f.name, side: f.side, hp: f.hp, cls: f.cls, weapon: f.weapon, skillIn: Math.max(0, f.skillReadyAt - now),
        stamina: Math.round(f.stamina), blocking: f.blocking, charging: f.chargeFrom > 0, potionIn: Math.max(0, f.potionReadyAt - now), drinking: f.drinkUntil > now, pose: f.pose, ...(f.look ? { look: f.look, npc: true } : {}),
      };
    }),
    weapons: match.weapons,
    winner: match.winner,
    practice: Boolean(match.practice),
  };
}

// ---------- ตำแหน่ง ----------
// เชื่อตำแหน่งที่เครื่องคนเล่นส่งมา แต่บีบให้อยู่ในลาน และไม่ให้ยืนในเสา
export function setPose(match, id, raw) {
  const f = match?.fighters[id];
  if (!f || !raw || typeof raw !== 'object') return null;
  const { x, z, ry } = raw;
  if (![x, z, ry].every(Number.isFinite)) return null;
  const nx = clampArena(x);
  const nz = clampArena(z);
  if (inPillar(nx, nz, BODY_RADIUS * 0.5, match.obstacles)) return null;
  f.pose = {
    x: round(nx),
    y: Number.isFinite(raw.y) ? round(Math.min(MAX_Y, Math.max(0, raw.y))) : 0,
    z: round(nz),
    ry: round(wrapAngle(ry)),
    rest: RESTS.includes(raw.rest) ? raw.rest : null, // นั่ง/นอนยั่ว: แค่ท่า ไม่มีผลกับดาเมจ
  };
  return f.pose;
}

// ---------- สตามินา / บล็อก / กลิ้ง / แดช ----------
function spend(f, cost, now) {
  f.stamina = Math.max(0, f.stamina - cost);
  f.spentAt = now;
}
// มึน / ยังกลิ้งไม่จบท่า / กำลังดื่มยา = ทำอย่างอื่นไม่ได้
const busy = (f, now) => now < f.stunUntil || now < f.rollUntil + (ROLL_MS - ROLL_IFRAME_MS) || now < f.drinkUntil;

// ดื่มยาเติมเลือด: ไม่จำกัดขวด แต่ cd เริ่มนับทันทีที่ยกดื่ม · เลือดเข้าตอนดื่มเสร็จ (stepMatch → finishDrinks)
// เลือดเต็มแล้วไม่ให้ดื่ม (กันกดพลาดแล้วเสีย cd ฟรี) · ซ้อมก็ติด cd เหมือนกัน จะได้ซ้อมจังหวะจริง
function drink(match, f, now) {
  if (busy(f, now) || now < f.potionReadyAt || f.hp >= HP_MAX) return null;
  f.potionReadyAt = now + POTION.cd;
  f.drinkUntil = now + POTION.ms;
  f.drinkPending = true;
  f.blocking = false;
  return { act: 'heal', ms: POTION.ms, potionIn: POTION.cd };
}
function finishDrinks(match, now, events) {
  for (const f of Object.values(match.fighters)) {
    if (!f.drinkPending || now < f.drinkUntil) continue;
    f.drinkPending = false;
    const before = f.hp;
    f.hp = Math.min(HP_MAX, f.hp + POTION.heal);
    events.push({ type: 'healed', id: f.id, hp: f.hp, gain: f.hp - before });
  }
}

// โหมดลองอาวุธ: เปลี่ยนอาชีพเป็นอันไหนก็ได้ระหว่างซ้อม (Man ขอ 11-28 ลองให้ครบทุกชิ้นโดยไม่ต้องออกจากลาน)
// เปลี่ยนแล้วสกิลพร้อมใช้ทันที จะได้ลองสกิลของอาชีพใหม่เลย
export function setPracticeWeapon(match, id, kind, now) {
  const f = match?.fighters[id];
  if (!f || !match.practice || match.phase !== 'fight' || !WEAPON_KINDS.includes(kind) || busy(f, now)) return null;
  f.cls = f.weapon = kind;
  f.skillReadyAt = 0;
  breakFlow(f);
  f.blocking = false;
  f.readyAt = Math.max(f.readyAt, now + SWAP_MS);
  return { weapon: kind };
}

// ---------- สกิล Q ----------
// กดสกิล: เช็ค cooldown แล้วตั้งให้ออกผลหลังง้าง (เหมือนท่าตี) · ry = ทิศที่เล็ง
// คืน { skill, ry, windup, ms, lunge? } ให้ทุกเครื่องเล่นท่า หรือ null ถ้ายังใช้ไม่ได้
// lunge = ระยะพุ่ง (กระแทกโล่) · ตัวคนพุ่งเองในเครื่อง (ตำแหน่งมากับ pose) · บอทให้ duel-bot.js ขยับเอง
export function useSkill(match, id, rawRy, now) {
  const f = match?.fighters[id];
  if (!f || match.phase !== 'fight' || now < f.skillReadyAt || busy(f, now)) return null;
  const key = CLASS_SKILL[f.cls];
  const s = SKILLS[key];
  if (!s) return null;
  const ry = Number.isFinite(rawRy) ? wrapAngle(rawRy) : f.pose.ry;
  f.skillReadyAt = now + s.cd;
  f.blocking = false;
  breakFlow(f);
  f.pose.ry = round(ry);
  if (s.type === 'parry') {
    f.parryUntil = now + s.window;
    return { skill: key, ry: round(ry), windup: 0, ms: s.window };
  }
  const windup = s.windup ?? 0;
  // ท่าที่กินเวลานาน (หมุนค้อน) ตีปกติไม่ได้จนจบท่า
  const ms = s.ticks ? windup + s.ticks * s.every : windup;
  f.readyAt = Math.max(f.readyAt, now + ms + SKILL_RECOVER_MS);
  if (s.ticks) {
    f.spinUntil = now + ms;
    for (let i = 1; i <= s.ticks; i += 1) match.pending.push({ by: id, skill: key, ry, at: now + windup + (i - 1) * s.every });
  } else match.pending.push({ by: id, skill: key, ry, at: now + windup });
  return { skill: key, ry: round(ry), windup, ms, ...(s.lunge ? { lunge: s.lunge } : {}) };
}

// คนเล่นกดท่า: block (on = ยก/ลดการ์ด) · roll · dash
// คืน { act, on? } ให้ส่งต่อทุกเครื่องเล่นท่า หรือ null ถ้าทำไม่ได้ (สตามินาไม่พอ/กลิ้งอยู่)
// บล็อกไม่ใช้สตามินา · แดชปิดไว้ (DASH_ENABLED)
export function act(match, id, type, now, on = true) {
  const f = match?.fighters[id];
  if (!f || match.phase !== 'fight') return null;
  if (type === 'block') {
    const next = Boolean(on) && !busy(f, now);
    if (next === f.blocking) return null;
    f.blocking = next;
    // ยกการ์ด = เปิดช่วงปัดสั้นๆ (ถ้าไม่ได้เพิ่งยกไป) · ลดการ์ด = ปิดช่วงปัด
    if (next && now >= f.perfectReadyAt) f.perfectUntil = now + PERFECT_BLOCK.window;
    if (next) f.perfectReadyAt = now + PERFECT_BLOCK.rearm;
    else f.perfectUntil = 0;
    return { act: 'block', on: next };
  }
  if (type === 'heal') return drink(match, f, now);
  const cost = { roll: STAMINA.roll, ...(DASH_ENABLED ? { dash: STAMINA.dash } : {}) }[type];
  if (cost === undefined || busy(f, now) || f.stamina < cost) return null;
  spend(f, cost, now);
  f.blocking = false;
  if (type === 'roll') {
    f.rollUntil = now + ROLL_IFRAME_MS;
    breakFlow(f);
  }
  return { act: type, ms: type === 'roll' ? ROLL_MS : DASH_MS };
}

// สตามินาฟื้นเองเมื่อไม่ได้กลิ้งสักพัก
function regen(match, now, dt) {
  for (const f of Object.values(match.fighters)) {
    if (now - f.spentAt < STAMINA.regenDelay || f.stamina >= STAMINA.max) continue;
    f.stamina = Math.min(STAMINA.max, f.stamina + STAMINA.regen * dt);
  }
}

// ---------- โจมตี ----------
// กดฟัน/ยิง: เช็คช่วงเวลา + cooldown แล้วตั้งให้โดนจริงหลังง้างเสร็จ · ry = ทิศที่เล็ง (หน้าเว็บช่วยเล็งหาคู่ให้นิดนึง)
// กดต่อเนื่องในช่วง COMBO_WINDOW = จังหวะคอมโบถัดไป (ท่า/ดาเมจต่างกัน ดู COMBOS)
// คืน { weapon, ry, windup, step } ให้ทุกเครื่องเล่นท่า หรือ null ถ้ายังกดไม่ได้ (ชาร์จอยู่ก็ตีปกติไม่ได้)
export function attack(match, id, rawRy, now) {
  const f = match?.fighters[id];
  if (!f || match.phase !== 'fight' || now < f.readyAt || busy(f, now) || f.chargeFrom) return null;
  const ry = Number.isFinite(rawRy) ? wrapAngle(rawRy) : f.pose.ry;
  // เพิ่งบล็อกได้ = ท่าสวน: จังหวะ 1 เสมอ ง้างเร็วขึ้น ดาเมจเพิ่ม (ใช้ได้ครั้งเดียว)
  const riposte = now < f.riposteUntil;
  const step = riposte ? 0 : nextComboStep(f.weapon, f.combo, now, f.comboUntil);
  const spec = attackSpec(f.weapon, step);
  const windup = riposte ? Math.round(spec.windup * RIPOSTE.speed) : spec.windup;
  f.riposteUntil = 0;
  f.readyAt = now + spec.cooldown;
  f.combo = step;
  f.comboUntil = f.readyAt + COMBO_WINDOW;
  f.blocking = false; // ตีแล้วลดการ์ดลงเอง
  f.pose.ry = round(ry);
  match.pending.push({ by: id, kind: f.weapon, step, ry, at: now + windup, ...(riposte ? { riposte: true } : {}) });
  return { weapon: f.weapon, ry: round(ry), windup, step, ...(riposte ? { riposte: true } : {}) };
}

// ล้างคอมโบ + ชาร์จที่ค้างอยู่ (โดนตี/กลิ้ง/ใช้สกิล/เปลี่ยนอาชีพ)
function breakFlow(f) {
  f.combo = 0;
  f.comboUntil = 0;
  f.chargeFrom = 0;
  f.riposteUntil = 0;
}

// ---------- ท่าชาร์จ (กดค้างแล้วปล่อย) ----------
// on = true: เริ่มชาร์จ (หน้าเว็บส่งมาเมื่อกดค้างเกิน CHARGE.start) · on = false: ปล่อย → ชาร์จพอ = ออกท่า · ไม่พอ = ยกเลิก
// ยังติด cooldown ท่าตีอยู่ก็เริ่มชาร์จได้ แต่ท่าจะออกตอนพร้อมตีเท่านั้น (เลื่อนให้เอง ไม่ปฏิเสธ คนกดจะได้ไม่งง)
// คืน { charge, on } ตอนเริ่ม/ยกเลิก · { charge, ry, windup, power, lunge? } ตอนออกท่า · null = ทำไม่ได้
export function charge(match, id, on, rawRy, now) {
  const f = match?.fighters[id];
  const key = CLASS_CHARGE[f?.cls];
  if (!f || !key || match.phase !== 'fight') return null;
  if (on) {
    if (f.chargeFrom || busy(f, now)) return null;
    f.chargeFrom = now;
    f.blocking = false;
    return { charge: key, on: true };
  }
  if (!f.chargeFrom) return null;
  const power = chargePower(now - f.chargeFrom);
  f.chargeFrom = 0;
  if (power === null || busy(f, now)) return { charge: key, on: false };
  const c = CHARGES[key];
  const ry = Number.isFinite(rawRy) ? wrapAngle(rawRy) : f.pose.ry;
  const startAt = Math.max(now, f.readyAt);
  const windup = startAt - now + c.windup;
  f.readyAt = now + windup + CHARGE.recover;
  f.combo = 0;
  f.comboUntil = 0;
  f.pose.ry = round(ry);
  match.pending.push({ by: id, charge: key, power, ry, at: now + windup });
  return { charge: key, ry: round(ry), windup, power: round(power), ...(c.lunge ? { lunge: c.lunge } : {}) };
}

function facingOf(ry) {
  return { fx: Math.sin(ry), fz: Math.cos(ry) };
}

// ฟันแบบพัด: อยู่ในระยะ + อยู่ในมุมด้านหน้า + ความสูงพอๆ กัน
export function meleeHits(attacker, target, ry, weapon) {
  const dx = target.x - attacker.x;
  const dz = target.z - attacker.z;
  const dist = Math.hypot(dx, dz);
  if (dist > weapon.range + BODY_RADIUS || Math.abs(target.y - attacker.y) > 1.3) return false;
  if (dist < BODY_RADIUS) return true; // ติดตัวกันอยู่ = โดน
  const { fx, fz } = facingOf(ry);
  return (fx * dx + fz * dz) / dist >= Math.cos(((weapon.arc / 2) * Math.PI) / 180);
}

// ทุบพื้นเป็นวงข้างหน้า: ในวง + ไม่ได้ลอยอยู่ (กระโดดหลบได้)
export function slamHits(attacker, target, ry, weapon) {
  const { fx, fz } = facingOf(ry);
  const cx = attacker.x + fx * weapon.range;
  const cz = attacker.z + fz * weapon.range;
  if (target.y - attacker.y > SLAM_DODGE_Y) return false;
  return Math.hypot(target.x - cx, target.z - cz) <= weapon.radius + BODY_RADIUS;
}

// ลูกยิงโดนตัว: ใกล้พอในแนวราบ + ลูกอยู่ระหว่างเท้ากับหัว
export function shotHits(shot, target, radius) {
  if (Math.hypot(target.x - shot.x, target.z - shot.z) > radius + BODY_RADIUS) return false;
  const above = shot.y - target.y;
  return above >= -radius * 0.5 && above <= BODY_HEIGHT;
}

function knockbackOf(from, to, knock) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  return { kx: round(dx / d), kz: round(dz / d), knock };
}

// ยกการ์ดหันเข้าหาทางที่ดาเมจมาไหม (from = จุดที่ดาเมจมา)
function guarding(target, from) {
  if (!target.blocking) return false;
  const dx = from.x - target.pose.x;
  const dz = from.z - target.pose.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) return true;
  const { fx, fz } = facingOf(target.pose.ry);
  return (fx * dx + fz * dz) / d >= Math.cos(((BLOCK_ARC / 2) * Math.PI) / 180);
}

// ค่าท่าที่ใช้ตัดสินดาเมจ: อาวุธปกติ หรือสกิล (โครงเดียวกัน dmg/knock/pierce + stun/slow ของสกิล) · key = ชื่อท่าที่ส่งให้หน้าเว็บ
// (export ให้บอทใช้ประเมินท่าที่กำลังมา · ท่าสกิล/ชาร์จไม่มี kind ใช้ WEAPONS ตรงๆ ไม่ได้)
export function specOf(p) {
  if (p.charge) return chargeSpec(p.charge, p.power ?? 1);
  if (p.skill) return { key: p.skill, ...SKILLS[p.skill] };
  const spec = attackSpec(p.kind, p.step ?? 0);
  return p.riposte ? { ...spec, dmg: riposteDmg(spec.dmg), riposte: true } : spec;
}

// คนตีอยู่ข้างหลังเป้าไหม (แทงหลังของนักฆ่า) · ดูจากทิศที่เป้าหันเทียบกับทิศไปหาคนตี
function behind(target, attacker) {
  const dx = attacker.x - target.x;
  const dz = attacker.z - target.z;
  const d = Math.hypot(dx, dz) || 1;
  const { fx, fz } = facingOf(target.ry);
  return (fx * dx + fz * dz) / d < -0.2;
}

function applyHit(match, by, target, spec, from, events, now) {
  // ช่วงต้นของการกลิ้ง = อมตะ
  if (now < target.rollUntil) {
    events.push({ type: 'dodge', by, target: target.id });
    return;
  }
  // นักดาบตั้งท่าสวนกลับอยู่: ไม่เสียเลือด · ท่าประชิด/รอบตัว = สวนกลับใส่คนตี (ลูกยิงแค่กันได้ เพราะคนยิงอยู่ไกล)
  // ใช้ได้ครั้งเดียวต่อการตั้งท่า (ลูกกระจาย 3 ดอกโดนพร้อมกัน ดอกที่ 2–3 เข้าตามปกติ)
  if (!spec.counter && now < target.parryUntil) {
    target.parryUntil = 0;
    events.push({ type: 'parry', by, target: target.id });
    const attacker = match.fighters[by];
    const p = SKILLS.parry;
    if (spec.type !== 'shot' && attacker) applyHit(match, target.id, attacker, { key: 'parry', type: 'melee', dmg: p.counter, knock: 1.2, stun: p.stun, counter: true }, target.pose, events, now);
    return;
  }
  let dmg = spec.dmg;
  let knock = spec.knock;
  let blocked = false;
  let perfect = false;
  let stagger = 0;
  if (guarding(target, from) && now < target.perfectUntil) {
    // ปัดจังหวะพอดี: ไม่เสียเลือด ไม่กระเด็น ไม่เสียสตามินา (ชนะทุกท่า แม้ท่าทะลุบล็อก เพราะต้องใช้ฝีมือ)
    // คนตีระยะประชิดเสียหลัก มึน + คอมโบขาด · ลูกยิงแค่ปัดทิ้ง เพราะคนยิงอยู่ไกล
    dmg = 0;
    knock = 0;
    blocked = perfect = true;
    target.riposteUntil = now + RIPOSTE.window;
    // ปัดติด = ยกการ์ดใหม่ได้ช่วงปัดทันที (ไม่ต้องรอ rearm) · ไม่งั้นโดนดาบ/มีดตีรัวทุก 0.6 วิ จะปัดได้แค่ครั้งแรก (จำลอง 11-29)
    target.perfectReadyAt = 0;
    const attacker = match.fighters[by];
    if (attacker && spec.type !== 'shot') {
      stagger = PERFECT_BLOCK.stun;
      attacker.stunUntil = Math.max(attacker.stunUntil, now + stagger);
      attacker.blocking = false;
      breakFlow(attacker);
    }
  } else if (guarding(target, from)) {
    target.riposteUntil = now + RIPOSTE.window; // บล็อกธรรมดาก็ได้สิทธิ์สวน
    const shield = WEAPONS[target.weapon];
    const wallCost = Math.round(SHIELD.cost * (1 + 2 * (spec.pierce ?? 0)));
    if (shield.wall && target.stamina >= wallCost) {
      // โล่ใหญ่ + สตามินาพอ = รับได้เกือบหมด เหลือแค่ chip
      spend(target, wallCost, now);
      dmg = Math.min(dmg, SHIELD.chip);
    } else dmg -= Math.round(dmg * shield.guard * (1 - (spec.pierce ?? 0)));
    knock *= 0.35;
    blocked = true;
  }
  target.hp = Math.max(0, target.hp - dmg);
  // มึน: บล็อกได้ = ไม่มึน (ยกการ์ดรับกระแทกโล่ทันก็ไม่เสียจังหวะ) · ช้า: โดนแม้บล็อก (น้ำแข็ง/มีดเฉี่ยวก็ยังช้า)
  if (!blocked) breakFlow(target);
  // โดนตีระหว่างดื่มยา = ยาหก ไม่ได้เลือด (Man 11-29) · cd ยังนับต่อ กันกดดื่มซ้ำทันทีกลางวงตี
  const spilled = !blocked && target.drinkPending;
  if (spilled) {
    target.drinkPending = false;
    target.drinkUntil = 0;
  }
  const stun = !blocked && spec.stun ? spec.stun : 0;
  if (stun) {
    target.stunUntil = Math.max(target.stunUntil, now + stun);
    target.blocking = false;
  }
  if (spec.slow) target.slowUntil = Math.max(target.slowUntil, now + spec.slow);
  events.push({
    type: 'hit', by, target: target.id, weapon: spec.key, dmg, blocked, hp: target.hp, stamina: Math.round(target.stamina),
    ...(stun ? { stun } : {}), ...(spec.slow ? { slow: spec.slow } : {}), ...(spec.heavy ? { heavy: true } : {}), ...(spec.backstab ? { backstab: true } : {}), ...(spilled ? { spilled: true } : {}),
    ...(blocked ? { raw: spec.dmg } : {}), ...(perfect ? { perfect: true } : {}), ...(stagger ? { stagger } : {}), ...(spec.riposte ? { riposte: true } : {}),
    ...knockbackOf(from, target.pose, knock),
  });
  if (target.hp > 0) return;
  // โหมดลองอาวุธ: หุ่นเลือดหมดแล้วฟื้นเต็ม ไม่จบแมตช์
  if (match.practice) {
    target.hp = HP_MAX;
    events.push({ type: 'state' });
  } else finish(match, by, 'ko', events);
}

function finish(match, winnerId, reason, events, now = match.phaseAt) {
  if (match.phase === 'over') return;
  match.phase = 'over';
  match.phaseAt = now;
  match.winner = winnerId ? match.fighters[winnerId].name : null;
  match.winnerId = winnerId;
  events.push({ type: 'end', winner: match.winner, winnerId, reason });
}

function resolvePending(match, now, events) {
  const due = match.pending.filter((p) => p.at <= now);
  match.pending = match.pending.filter((p) => p.at > now);
  for (const p of due) {
    if (match.phase !== 'fight') break;
    const attacker = match.fighters[p.by];
    const target = opponentOf(match, p.by);
    const spec = specOf(p);
    if (spec.type === 'shot') {
      // ยิงกระจาย = หลายลูกแผ่เป็นพัดรอบทิศที่เล็ง · ลูกปกติ count ไม่มี = 1 ลูก
      const count = spec.count ?? 1;
      for (let i = 0; i < count; i += 1) {
        const ry = p.ry + (i - (count - 1) / 2) * (spec.spread ?? 0);
        const { fx, fz } = facingOf(ry);
        match.shotSeq += 1;
        // look = หน้าตาลูก (ธนู/มีด/ลูกไฟ) · ลูกจากสกิลใช้ค่าของสกิล (spec) ตอนโดน ไม่ใช่ค่าอาวุธ
        const shot = {
          id: match.shotSeq, by: p.by, kind: p.kind ?? null, skill: p.skill ?? null, charge: p.charge ?? null, power: p.power, ...(p.riposte ? { riposte: true } : {}), look: spec.look ?? p.kind, born: p.at,
          x: attacker.pose.x + fx * 0.5, y: attacker.pose.y + SHOT_HEIGHT, z: attacker.pose.z + fz * 0.5,
          vx: fx * spec.speed, vz: fz * spec.speed,
        };
        match.shots.push(shot);
        events.push({ type: 'shot', id: shot.id, by: p.by, kind: shot.look, x: round(shot.x), y: round(shot.y), z: round(shot.z), vx: round(shot.vx), vz: round(shot.vz), life: spec.life, ...(spec.size ? { size: spec.size } : {}) });
      }
      continue;
    }
    if (spec.type === 'around') {
      // รอบตัวเป็นวง (หมุนค้อน/วงน้ำแข็ง): อยู่ในรัศมี + ความสูงพอๆ กัน · กระโดดข้ามไม่ได้เพราะไม่ใช่ทุบพื้น
      // ground = ทุบแผ่นดิน: กระโดดลอยพ้นพื้นทันก็รอด (เหมือนค้อนทุบปกติ)
      const d = Math.hypot(target.pose.x - attacker.pose.x, target.pose.z - attacker.pose.z);
      const dodged = spec.ground && target.pose.y - attacker.pose.y > SLAM_DODGE_Y;
      if (!dodged && d <= spec.radius + BODY_RADIUS && Math.abs(target.pose.y - attacker.pose.y) <= 1.3) applyHit(match, p.by, target, spec, attacker.pose, events, now);
      continue;
    }
    const hits = spec.type === 'slam' ? slamHits : meleeHits;
    if (!hits(attacker.pose, target.pose, p.ry, spec)) continue;
    // แทงหลัง: อยู่ข้างหลังคู่ = ดาเมจคูณ back
    const hitSpec = spec.back && behind(target.pose, attacker.pose) ? { ...spec, dmg: Math.round(spec.dmg * spec.back), backstab: true } : spec;
    applyHit(match, p.by, target, hitSpec, attacker.pose, events, now);
  }
}

const SHOT_STEP = 0.2; // เดินลูกทีละไม่เกิน 0.2 m ต่อการเช็ค (ลูกเร็วไม่ทะลุตัว/เสา)

function moveShots(match, dt, now, events) {
  const alive = [];
  for (const shot of match.shots) {
    const weapon = specOf(shot);
    const target = opponentOf(match, shot.by);
    const steps = Math.max(1, Math.ceil((weapon.speed * dt) / SHOT_STEP));
    let gone = null;
    for (let i = 0; i < steps && !gone; i += 1) {
      shot.x += (shot.vx * dt) / steps;
      shot.z += (shot.vz * dt) / steps;
      if (match.phase === 'fight' && shotHits(shot, target.pose, weapon.radius)) {
        applyHit(match, shot.by, target, weapon, { x: shot.x - shot.vx, z: shot.z - shot.vz }, events, now);
        gone = 'hit';
      } else if (inPillar(shot.x, shot.z, weapon.radius * 0.4, match.obstacles)) gone = 'pillar';
      else if (Math.abs(shot.x) > ARENA_HALF + 1 || Math.abs(shot.z) > ARENA_HALF + 1 || now - shot.born > weapon.life * 1000) gone = 'away';
    }
    if (gone) events.push({ type: 'shotEnd', id: shot.id, x: round(shot.x), z: round(shot.z), why: gone });
    else alive.push(shot);
  }
  match.shots = alive;
}

// เรียกทุก ~50 ms: เดินทุกแมตช์ในห้อง · คืนรายการเหตุการณ์ (ทุกอันมี matchId)
export function stepDuel(arena, now, dt = 0.05) {
  const events = [];
  for (const match of [...arena.matches.values()]) events.push(...tagged(match, stepMatch(arena, match, now, dt)));
  // แมตช์ปิดไปแล้ว → คนที่รอคิวได้ลงต่อ
  let next;
  while ((next = startIfReady(arena, now))) events.push({ type: 'start', match: next, matchId: next.id });
  return events;
}

// เปลี่ยนช่วง (นับถอยหลัง → สู้ → จบ) + ท่าที่ง้างเสร็จ + ลูกยิง ของแมตช์เดียว
function stepMatch(arena, match, now, dt) {
  const events = [];
  if (match.phase === 'countdown' && now - match.phaseAt >= COUNTDOWN_MS) {
    match.phase = 'fight';
    match.phaseAt = now;
    events.push({ type: 'phase', phase: 'fight' });
  }
  if (match.phase === 'fight') {
    regen(match, now, dt);
    finishDrinks(match, now, events);
    resolvePending(match, now, events);
    moveShots(match, dt, now, events);
    if (match.phase === 'fight' && !match.practice && now - match.phaseAt >= FIGHT_MS) {
      const [a, b] = match.order.map((id) => match.fighters[id]);
      finish(match, a.hp === b.hp ? null : (a.hp > b.hp ? a : b).id, 'time', events, now);
    }
  }
  if (match.phase === 'over') {
    if (events.some((e) => e.type === 'end')) {
      match.phaseAt = now;
      recordWin(arena, match);
    }
    if (now - match.phaseAt >= RESULT_MS) {
      arena.matches.delete(match.id);
      events.push({ type: 'close', order: match.order });
    }
  }
  return events;
}

// นับชนะติดกัน (มงกุฎ + แท่นแชมป์): ชนะคนจริง +1 · **แพ้ = กลับเป็น 0 มงกุฎหายหมด** (Man ขอ 11-28) · เสมอไม่เปลี่ยน
// นับเฉพาะคนจริงสู้คนจริง (Man 11-29: แชมป์บนแท่นต้องมาจากสู้กับคน) → แมตช์ NPC / โหมดลองอาวุธ (หุ่น) ไม่นับทั้งชนะและแพ้
function recordWin(arena, match) {
  if (!match.winner || match.practice || match.botId) return;
  const loserId = match.order.find((id) => id !== match.winnerId);
  arena.wins.delete(match.fighters[loserId].name);
  arena.wins.set(match.winner, (arena.wins.get(match.winner) ?? 0) + 1);
}

// แชมป์ของห้อง = ชนะติดกันมากสุด · เท่ากัน = คนที่ถึงจำนวนนั้นก่อน (Map เรียงตามลำดับที่ถูกเพิ่ม) · ยังไม่มีใครชนะ = null
export function championOf(arena) {
  let best = null;
  for (const [name, wins] of arena.wins) if (wins > 0 && (!best || wins > best.wins)) best = { name, wins };
  return best;
}
export const allWins = (arena) => Object.fromEntries(arena.wins);

export const winsOf = (arena, names) => Object.fromEntries(names.map((name) => [name, arena.wins.get(name) ?? 0]));

// หลุด/ออกจากห้องระหว่างประลอง → อีกฝ่ายชนะเลย · ยังอยู่ในคิว → เอาออก
export function forfeit(arena, id, now) {
  leaveQueue(arena, id);
  const match = matchOf(arena, id);
  if (!match || match.phase === 'over') return [];
  const events = [];
  finish(match, opponentOf(match, id).id, 'left', events, now);
  recordWin(arena, match);
  return tagged(match, events);
}
