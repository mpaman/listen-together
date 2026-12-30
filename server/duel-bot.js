// NPC คู่ซ้อมในลานประลอง: คิดบน server ทุก tick (ใช้กฎเดียวกับคนจริงทุกอย่าง — เก็บอาวุธ ติด cooldown โดนตีเลือดลด)
// ความยากต่างกันที่ "ความไวในการตอบสนอง / ความแม่นในการเล็ง / โอกาสหลบ / ความเร็ว" ไม่ได้โกงดาเมจ
// ไม่แตะ socket: คืนเหตุการณ์ให้ index.js กระจาย เหมือน duel.js
import { driven, onStag } from './duel-set6.js';
import { gap, toward, turn } from './duel-set6-core.js';
import { act, attack, charge, createMatch, MAX_MATCHES, matchOf, specOf, startFfa, useSkill } from './duel.js';
import { keyIn, riftsOf, shadowOut, slotReady } from './duel-arts.js';
import { disabled, held, immune } from './duel-status.js';
import { cleanClass, FFA, BODY_RADIUS, chessCell, chessHits, CHARGE, CHARGES, CLASS_CHARGE, clampArena, halfOf, isBigMap, STORM, stormRadius, hpMaxOf, inPillar, lineGap, localOf, MIRE_MOVE, PASSIVES, PERFECT_BLOCK, PLUNGES, POTION, ROLL_MS, slideSpeed, SKILLS, SLAM_DODGE_Y, SLOTS, SLOW_MOVE, STAMINA, WEAPON_KINDS, WEAPONS } from '../public/arena-rules.js';

// kits = อาชีพที่บอทระดับนั้นสุ่มใช้ · skill = โอกาสใช้สกิล Q เมื่อจังหวะเหมาะ (ต่อรอบคิด) · charge = โอกาสกดค้างออกท่าชาร์จ
export const BOT_LEVELS = {
  easy: { name: 'NPC มือใหม่', react: 650, aimErr: 0.35, dodge: 0.15, speed: 0.75, skill: 0.25, charge: 0.1, parry: 0.08, plunge: 0, kits: ['sword', 'hammer', 'bow'] },
  normal: { name: 'NPC นักสู้', react: 380, aimErr: 0.14, dodge: 0.5, speed: 1, skill: 0.5, charge: 0.25, parry: 0.3, plunge: 0.3, kits: WEAPON_KINDS },
  dummy: { name: 'หุ่นซ้อม', react: 1e9, aimErr: 0, dodge: 0, speed: 0, skill: 0, charge: 0, parry: 0, plunge: 0, kits: ['sword'] }, // โหมดลองอาวุธ: ยืนนิ่ง ไม่ตีกลับ
  hard: { name: 'NPC แชมป์', react: 200, aimErr: 0.05, dodge: 0.85, speed: 1.2, skill: 0.8, charge: 0.35, parry: 0.6, plunge: 0.4, kits: ['dagger', 'hammer', 'sword', 'staff'] },
};
const BLIND_ERR = 0.7; // มองไม่เห็น เล็งเพี้ยนเพิ่มกี่เรเดียน
const TRAP_CLEAR = 0.95; // บอทเดินห่างกับดักที่รู้ว่ามีอย่างน้อยเท่านี้
// กับดักของคู่ บอทสังเกตเห็นตามระดับ (trapEye) · ตัดสินครั้งเดียวต่ออัน · ของตัวเองรู้เสมอ
function knownTraps(match, botId, brain, cfg) {
  return match.field.traps.filter((t) => {
    if (t.by === botId) return true;
    if (!brain.seenTraps.has(t.id)) brain.seenTraps.set(t.id, brain.rand() < (cfg.trapEye ?? 0.5));
    return brain.seenTraps.get(t.id);
  });
}
// อยากไปเก็บลูกแก้วไหม: ใกล้กว่าคู่ หรือเลือดน้อยแล้วเป็นลูกเติมเลือด
// วงพายุกำลังจะทัน: วิ่งเข้ากลางก่อนเรื่องอื่น · null = ยังปลอดภัย
function calmSpot(match, me, now) {
  if (!isBigMap(match.map) || !match.ffa) return null;
  const r = stormRadius(halfOf(match.obstacles), now - match.phaseAt + 2500);
  return now - match.phaseAt > STORM.at - 3000 && Math.hypot(me.x, me.z) > r - 0.8 ? { x: 0, z: 0 } : null;
}
function wantsOrb(match, bot, me, them) {
  const { orb } = match.field;
  if (!orb) return null;
  const mine = Math.hypot(me.x - orb.x, me.z - orb.z);
  const theirs = Math.hypot(them.x - orb.x, them.z - orb.z);
  const need = orb.kind === 'heal' ? bot.hp < hpMaxOf(bot.cls) - 15 : true;
  return need && mine < 7 && mine < theirs + 1 ? orb : null;
}

const PARRY_LEAD = 150; // บอทปัด: ยกการ์ดก่อนท่าเข้ากี่ ms (ต้องน้อยกว่า PERFECT_BLOCK.window)
export const isBotId = (id) => typeof id === 'string' && id.startsWith('npc:');

const WALK = 3;
const RUN = 5.2;
const GRAVITY = 22;
const JUMP = 7.6;
const LAUNCH_VY = 6; // ลอยราว 0.55 วิ (launch 0.7 วิ รวมล้ม)
const round = (v) => Math.round(v * 100) / 100;
const wrap = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
const angleTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const turnToward = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// สร้างสมองบอทให้ fighter ที่เป็นบอท (เก็บไว้ใน match.brain)
export function createBrain(level, rand = Math.random) {
  return { level, vy: 0, nextThinkAt: 0, blockUntil: 0, parryAt: 0, rollSpeed: 0, strafe: rand() < 0.5 ? 1 : -1, seenTraps: new Map(), launchFor: 0, dodgeUntil: 0, dodgeDir: null, nextAttackAt: 0, rand };
}

// คู่ของบอทตอนนี้ · หลายคนในลาน = คนที่ใกล้สุดที่ยังยืนอยู่ เกาะคนเดิมไว้จนกว่าจะมีคนใกล้กว่าชัดเจน ไม่งั้นหันไปหันมา
const SWITCH = 1.6;
function foeOf(match, botId) {
  const me = match.fighters[botId];
  const others = match.order.map((id) => match.fighters[id]).filter((f) => f.team !== me.team);
  if (!match.ffa) return others[0];
  const far = (f) => Math.hypot(f.pose.x - me.pose.x, f.pose.z - me.pose.z);
  const up = others.filter((f) => f.hp > 0 && !f.left).sort((a, b) => far(a) - far(b));
  if (!up.length) return others[0];
  const old = up.find((f) => f.id === match.brain?.target);
  const pick = old && far(old) < far(up[0]) + SWITCH ? old : up[0];
  if (match.brain) match.brain.target = pick.id;
  return pick;
}

// มีเสาบังระหว่างสองจุดไหม (ยิงไปก็ชนเสา) · obstacles = ของแผนที่แมตช์นั้น
export function blockedLine(a, b, obstacles = undefined) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.4);
  for (let i = 1; i < steps; i += 1) {
    const k = i / steps;
    if (inPillar(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, 0.15, obstacles)) return true;
  }
  return false;
}

// ระยะที่อยากยืนห่างคู่ตามอาวุธ (ระยะประชิดเข้าไปให้ถึง · ยิงไกลถอยมายิง)
export function preferredRange(kind) {
  const w = WEAPONS[kind];
  if (w.type === 'shot') return kind === 'bow' ? 7 : 5.5;
  if (w.type === 'slam') return w.range;
  return Math.max(0.9, w.range * 0.7);
}

// ของในคิวที่ไม่ใช่การตี (สัญญาณภาพ ยกกำแพง เลือกช่อง วางลาวา) หรือหลบไม่ได้แล้วเพราะติดตัวไปแล้ว (on)
const NOT_A_HIT = ['cue', 'raise', 'drop', 'pick', 'lay', 'scatter', 'pull', 'on', 'forge'];
// ยืนในช่องที่หมากจะลง → ก้าวไปช่องข้าง ๆ ที่ว่าง (null = ช่องนี้ปลอดภัย)
function offBoard(p, cellSize, me) {
  const board = { ...p.center, ry: p.ry, cell: cellSize };
  const { kind, x, z } = p.over.piece;
  const hits = (pos) => { const c = chessCell(board, pos); return chessHits(kind, c.x - x, c.z - z); };
  if (!hits(me)) return null;
  for (let i = 0; i < 8; i += 1) {
    const out = { x: Math.sin(i * 0.785 + p.ry), z: Math.cos(i * 0.785 + p.ry) };
    if (!hits({ x: me.x + out.x * cellSize * 1.2, z: me.z + out.z * cellSize * 1.2 })) return out;
  }
  return { x: Math.sin(p.ry), z: Math.cos(p.ry) };
}
// ท่าของคู่ที่กำลังจะโดนเรา (ง้างอยู่) → ต้องหลบ · ลูกยิงที่พุ่งมาหาเรา
function threat(match, botId, me, now) {
  for (const p of match.pending) {
    if (p.by === botId || p.counterOn || p.warp || NOT_A_HIT.some((k) => p[k] !== undefined)) continue;
    const w = specOf(p);
    if (p.at - now > (w.gauge ? 1000 : 700)) continue; // ไม้ตายวงกว้าง สัญญาณเตือนนาน ต้องเริ่มวิ่งก่อน
    const atk = p.center ? { ...p.center, y: 0 } : match.fighters[p.by].pose; // กระโจน/หอกผุด วงอยู่ที่จุดลง
    // ท่ารอบตัว (หมุนค้อน/วงน้ำแข็ง/ทุบแผ่นดิน) = เหมือนทุบเป็นวง แต่ศูนย์กลางคือตัวคนตี
    if (p.over?.piece) {
      const out = offBoard(p, w.cell, me);
      if (out) return { kind: 'strip', out };
    } else if (['strip', 'loom', 'ink', 'wall'].includes(w.type)) {
      const wide = w.type === 'wall' ? w.half : w.radius;
      if (w.type !== 'strip' && w.type !== 'loom' && Math.hypot(me.x - atk.x, me.z - atk.z) > (w.length ?? 3.2) + 1) continue;
      // แนวฟันข้ามลาน: ออกด้านข้างฝั่งที่ใกล้ขอบกว่า
      const side = (me.x - atk.x) * Math.cos(p.ry) - (me.z - atk.z) * Math.sin(p.ry);
      const out = side < 0 ? -1 : 1;
      if (Math.abs(side) < wide + BODY_RADIUS + 0.3) return { kind: 'strip', out: { x: Math.cos(p.ry) * out, z: -Math.sin(p.ry) * out } };
    } else if (w.type === 'around' || ['burst', 'area', 'path', 'grab'].includes(w.type) || w.type === 'leap' || w.type === 'line') {
      if (Math.hypot(me.x - atk.x, me.z - atk.z) < w.radius + BODY_RADIUS + 0.4) return { kind: 'slam', from: atk };
    } else if (w.type === 'slam') {
      const cx = atk.x + Math.sin(p.ry) * w.range;
      const cz = atk.z + Math.cos(p.ry) * w.range;
      if (Math.hypot(me.x - cx, me.z - cz) < w.radius + BODY_RADIUS + 0.4) return { kind: 'slam', from: { x: cx, z: cz } };
    } else if (w.type === 'plunge') {
      // กระโดดฟัน: กระโดดหลบไม่ได้ (ฟันจากข้างบน) → นับเป็นท่าประชิด ให้บล็อก/ปัด/กลิ้งแทน
      if (Math.hypot(me.x - atk.x, me.z - atk.z) < w.radius + BODY_RADIUS + 0.4) return { kind: 'melee', from: atk, at: p.at };
    } else if (['melee', 'flurry', 'shadow'].includes(w.type) && Math.hypot(me.x - atk.x, me.z - atk.z) < w.range + 0.8) {
      return { kind: 'melee', from: atk, at: p.at };
    }
  }
  for (const d of match.field.drakes) {
    if (d.by === botId) continue;
    const [dx, dz] = [me.x - d.x, me.z - d.z];
    const along = dx * Math.sin(d.ry) + dz * Math.cos(d.ry);
    const side = dx * Math.cos(d.ry) - dz * Math.sin(d.ry);
    if (along > 0 && along < 3 && Math.abs(side) < SKILLS.winddrake.radius + BODY_RADIUS + 0.2) return { kind: 'strip', out: { x: Math.cos(d.ry) * (side < 0 ? -1 : 1), z: -Math.sin(d.ry) * (side < 0 ? -1 : 1) } };
  }
  for (const s of match.shots) {
    if (s.by === botId) continue;
    const toMe = { x: me.x - s.x, z: me.z - s.z };
    const speed = Math.hypot(s.vx, s.vz);
    const ahead = (toMe.x * s.vx + toMe.z * s.vz) / speed; // ลูกจะผ่านเราในอีกกี่เมตร
    const side = Math.abs(toMe.x * s.vz - toMe.z * s.vx) / speed; // ห่างจากแนวลูกด้านข้าง
    // at = ลูกจะถึงตัวตอนไหน (ไว้ให้บอทยกการ์ดปัดให้ตรงจังหวะ)
    if (ahead > 0 && ahead < 5 && side < specOf(s).radius + 0.7) return { kind: 'shot', dir: { x: s.vx / speed, z: s.vz / speed }, arrow: ['bow', 'galeshot'].includes(s.look), at: now + (ahead / speed) * 1000 };
  }
  return null;
}

// เดินไปทาง (dx, dz) ทีละนิด · ชนเสาลองเบี่ยงซ้าย/ขวา · ไม่ออกนอกลาน
// avoid = จุดที่ไม่อยากเหยียบ (กับดักที่รู้ว่ามี)
// side = ข้างที่เลือกอ้อม จำไว้จนพ้น ไม่งั้นเจอกำแพงยาวแล้วขยับซ้ายขวาอยู่กับที่ (ใช้ในลานใหญ่)
const DETOUR_MS = 900;
function step(pose, dx, dz, speed, dt, obstacles, avoid = [], memo = null, now = 0) {
  const len = Math.hypot(dx, dz);
  if (len < 1e-3) return;
  const ux = dx / len;
  const uz = dz / len;
  const half = halfOf(obstacles);
  const sides = [[uz, -ux], [-uz, ux]];
  // อ้อมอยู่ = เดินตามแกนเดิมที่เลือกไว้ก่อน ค่อยหันเข้าหาเป้าหมายใหม่ตอนครบเวลา
  const held = memo?.detour && now < memo.detour.until ? memo.detour.dir : null;
  for (const [ax, az] of [...(held ? [held] : []), [ux, uz], ...sides]) {
    const nx = clampArena(pose.x + ax * speed * dt, half);
    const nz = clampArena(pose.z + az * speed * dt, half);
    if (inPillar(nx, nz, BODY_RADIUS, obstacles)) continue;
    if (avoid.some((t) => Math.hypot(nx - t.x, nz - t.z) < TRAP_CLEAR && Math.hypot(nx - t.x, nz - t.z) < Math.hypot(pose.x - t.x, pose.z - t.z))) continue;
    if (memo && !held && ax !== ux && speed > 0) memo.detour = { dir: [ax, az], until: now + DETOUR_MS };
    pose.x = round(nx);
    pose.z = round(nz);
    return;
  }
}

function inStrikeRange(kind, me, them, ry, obstacles) {
  const w = WEAPONS[kind];
  const d = Math.hypot(them.x - me.x, them.z - me.z);
  if (w.type === 'shot') return d < 14 && !blockedLine(me, them, obstacles);
  if (w.type === 'slam') return Math.abs(d - w.range) < w.radius * 0.8;
  const facing = Math.cos(angleTo(me, them) - ry);
  return d <= w.range + BODY_RADIUS * 0.6 && facing > Math.cos(((w.arc / 2) * Math.PI) / 180);
}

// จังหวะนี้ควรใช้สกิล Q ไหม (danger = ท่าของคู่ที่กำลังมา) · สวนกลับใช้ตอนโดนฟันประชิดเท่านั้น ที่เหลือดูระยะ
export function skillFits(key, d, danger, clearLine) {
  switch (key) {
    case 'bloodtrail': return d < SKILLS.bloodtrail.range && clearLine;
    case 'blooddoll': return d < 6 && clearLine;
    case 'seesaw': return d > 1.3 && d < SKILLS.seesaw.reach && clearLine;
    case 'stillair': return d > 3 && d < 9 && clearLine;
    case 'windstag': return d < 8 && clearLine;
    case 'timedebt': return Boolean(danger) || d < 4;
    case 'timeloop': return d < 7 && clearLine;
    case 'parry': return danger?.kind === 'melee' || danger?.kind === 'slam';
    case 'leap': case 'voltleap': return d > 1.2 && d < 5.4;
    case 'spikes': return d > 0.8 && d < 5.4;
    case 'trap': return d < 6;
    case 'icegrip': return d < 2.5;
    case 'venom': return d > 1.8 && d < 9 && clearLine;
    // ชุดที่ 3
    case 'riftwave': return d > 1.2 && d < 6 && clearLine;
    case 'riftburst': return true; // ใช้ได้ทุกระยะ ดูรอยแยกใน wasted
    case 'riftcut': return d < 8;
    case 'shadow': return d > 2 && d < 6;
    case 'bloodrush': return d < 2.1;
    case 'redmoon': case 'timestop': case 'blackhole': return d < 6.5;
    case 'thrown': return d > 0.8 && d < 6 && clearLine;
    case 'cyclone': return d > 2 && d < 8.5 && clearLine;
    case 'rewind': return true;
    // ชุดที่พักไว้ (SKILLS_OFF)
    case 'bash': return d < 3;
    case 'whirl': return d < 2.3;
    case 'sweep': return d < 2.8;
    case 'frost': return d < 2.6;
    // ท่าเพิ่ม 2026-12-26
    case 'daybreak': return d < 5.5 && clearLine;
    case 'gravity': case 'loom': return d < 7;
    case 'bloodweb': return d < 5.4;
    case 'nightline': return d < 6.5;
    case 'riftstep': return d > 1.5 && d < 4.8;
    case 'bloodfan': return d > 1.2 && d < 5 && clearLine;
    case 'eruption': return d > 1 && d < 6.5;
    case 'galepush': return d < 4; // ไว้ผลักคนที่เข้ามาใกล้
    case 'sandglass': return d < 6.8;
    case 'faultline': return d > 0.8 && d < 6;
    case 'firewheel': return d < 3;
    case 'orbit': return d < 2.8;
    case 'skybeam': return d < 12 && clearLine;
    case 'stormbird': return d > 1.5 && d < 8.5;
    case 'volley': return d > 3.5 && d < 12 && clearLine;
    // ชุดที่ 4
    case 'inkline': return d > 1 && d < 6;
    case 'sakura': return d < 3.4;
    case 'shadowchain': return d > 1.8 && d < 6 && clearLine;
    case 'nightbeast': return d < 4.8 && clearLine;
    case 'rockwall': return danger?.kind === 'shot' || (d > 2 && d < 5);
    case 'titanhand': return d < 6;
    case 'huntmark': return d > 1.5 && d < 10 && clearLine;
    case 'winddragon': return d < 8;
    case 'starjelly': return d < 6;
    case 'starchess': return d < 7;
    // ท่าที่กลับมา
    case 'thundergod': return d < 6;
    case 'windstep': return d < 4 && clearLine; // ไว้หนีคนที่เข้ามาติดตัว
    case 'starfall': return d < 7.5;
    // ชุดที่ 5
    case 'inkring': return d < 6.5 && clearLine;
    case 'inkworld': return d < 6;
    case 'bloodmoon': return d < 3.5;
    case 'deathmark': return d < 6.3;
    case 'stormpillar': return d < 6;
    case 'galeheart': return d > 2.5 && d < 9;
    case 'hawk': return d < 10 && clearLine;
    case 'winddrake': return d < 8;
    case 'knife': return d > 3 && d < 10 && clearLine;
    default: return false;
  }
}

// ใช้ไปก็เสียเปล่า: วางกับดักซ้อนจุดเดิม · น้ำแข็งใส่คนที่ยังกันสถานะซ้ำอยู่
function wasted(match, botId, key, now) {
  const bot = match.fighters[botId];
  const me = bot.pose;
  const foe = foeOf(match, botId);
  if (key === 'riftburst') return !riftsOf(match, botId).some((r) => Math.hypot(r.x - foe.pose.x, r.z - foe.pose.z) < SKILLS.riftburst.radius + 0.2);
  if (key === 'rewind') return (bot.past[0]?.hp ?? 0) - bot.hp < 14;
  if (key === 'trap') return match.field.traps.some((t) => t.by === botId && Math.hypot(t.x - me.x, t.z - me.z) < 1.6);
  if (key === 'icegrip' || key === 'bloodweb') return immune(foe, now);
  return false;
}

// กดซ้ำตอนไหน: หมึกเส้นสอง = คู่ยังอยู่ใกล้ · กำแพง = คู่อยู่ในแนวที่กำแพงจะพุ่งไป
function againFits(match, bot, foe, d) {
  if (bot.again.key === 'inkline') return d < 5.5;
  const wall = match.field.walls.find((w) => w.by === bot.id);
  if (!wall) return false;
  const { along, side } = localOf(wall.box, wall.box.ry, foe);
  return along > 0 && along < SKILLS.rockwall.reach + 0.4 && Math.abs(side) < SKILLS.rockwall.half + 0.2;
}
// ท่าชุดที่ 5 กดซ้ำตอนไหน
function moreFits(match, bot, foe, key, d, now) {
  if (key === 'orbit') return d > 2.2 && d < 5;
  if (key === 'hawk') return false; // ปล่อยให้โฉบตามธนูที่โดนเอง
  if (key === 'winddrake') return true;
  if (key === 'inkworld') return bot.scrollUntil - now < 900 && d < SKILLS.inkworld.reach; // ฟันให้คุ้มก่อนค่อยประทับตรา
  const p = match.field.pillars.find((x) => x.by === bot.id);
  return Boolean(p) && (lineGap(p, bot.pose, foe) < 0.8 || p.until - now < 500);
}
// สกิลที่ควรกดตอนนี้: ไม้ตายก่อน แล้ว R แล้ว Q · เงาที่ปล่อยไว้ใกล้คู่ = กดซ้ำเพื่อสลับ
function pickSlot(match, botId, now, d, danger, clearLine) {
  const bot = match.fighters[botId];
  const foe = foeOf(match, botId).pose;
  return [...SLOTS].reverse().find((slot) => {
    const key = keyIn(bot, slot);
    if (!key) return false;
    if (key === 'shadow' && shadowOut(bot, now)) return Math.hypot(bot.shadow.x - foe.x, bot.shadow.z - foe.z) < SKILLS.shadow.range;
    if (bot.again?.key === key) return now >= bot.again.from && againFits(match, bot, foe, d);
    const more = bot.more[key];
    if (more) return now >= more.from && moreFits(match, bot, foe, key, d, now);
    return slotReady(match, bot, slot, now) && skillFits(key, d, danger, clearLine) && !wasted(match, botId, key, now);
  });
}

// ความเร็วระหว่างหมุน/ฟันรัว ตามท่าที่ใช้อยู่ (วงล้อเพลิงวิ่งเต็มสปีด หมุนค้อนเดิมช้า)
const spinMove = (bot) => Math.max(...SLOTS.map((slot) => SKILLS[keyIn(bot, slot)]).filter((s) => s && (s.ticks || s.combo)).map((s) => s.move ?? 1), 0) || SKILLS.whirl.move;

// เดิน 1 tick ของบอท · คืนเหตุการณ์ (swing / state / act) ให้ index.js กระจาย
// บอทอ่านสัญญาณที่ผู้เล่นมองเห็น เลือกหลบหรือยืนตัดจังหวะตามระดับ
// เส้นหมึกค้างอยู่หลังพุ่ง บอทต้องก้าวออกด้านข้างก่อนกลับไปไล่คู่ต่อสู้
function inkExit(match, bot, now) {
  for (const p of match.pending) {
    if (!p.inked || !p.center || match.fighters[p.by].team === bot.team || p.at - now > 440) continue;
    const x = bot.pose.x - p.center.x, z = bot.pose.z - p.center.z;
    const sn = Math.sin(p.ry), cs = Math.cos(p.ry);
    const along = x * sn + z * cs, side = x * cs - z * sn;
    if (along < -BODY_RADIUS || along > p.over.length + BODY_RADIUS || Math.abs(side) > p.over.radius + BODY_RADIUS + .12) continue;
    const dir = side < 0 ? -1 : 1;
    return { x: bot.pose.x + cs * dir, z: bot.pose.z - sn * dir };
  }
}
function respondSix(match, bot, enemy, now, brain) {
  const other = enemy.six;
  const aim = toward(bot.pose, enemy.pose);
  if (onStag(bot)) onStag(bot).aim = aim;
  if (brain.level === 'easy' || bot.blindUntil > now) return {};
  const exit = inkExit(match, bot, now);
  if (exit) return { walk: exit };
  if (other.blooddoll?.target === bot.id && !other.blooddoll.kicks) return { walk: other.blooddoll.at };
  if (other.bloodtrail?.target === bot.id && now > other.bloodtrail.born + BOT_LEVELS[brain.level].react) return { hold: true, guard: Boolean(other.bloodtrail.go) };
  if (other.timedebt && now < other.timedebt.born + SKILLS.timedebt.deferMs) return { wait: true };
  if (other.stillair?.release) return { evade: true };
  const board = other.seesaw;
  if (board?.flip && now >= board.flip.at - (brain.level === 'hard' ? 205 : 95) && gap(bot.pose, board.ends[1 - board.flip.side]) < SKILLS.seesaw.radius) return { evade: true };
  const ghost = other.timeloop?.past[0];
  if (ghost) return { walk: ghost, hit: ghost };
  const arrow = other.stillair?.arrows.find(p => gap(p, bot.pose) < 1.7);
  if (arrow) return { hit: arrow };
  const stag = onStag(enemy);
  if (stag) return { walk: { x: enemy.pose.x - Math.sin(stag.ry), z: enemy.pose.z - Math.cos(stag.ry) } };
  return {};
}

export function stepBot(match, botId, now, dt) {
  const bot = match.fighters[botId];
  const brain = match.brain;
  const cfg = BOT_LEVELS[brain.level];
  const enemy = foeOf(match, botId);
  const them = enemy.pose;
  const me = bot.pose;
  const events = [];

  // โดนทำให้ลอย: ตัวลอยขึ้นจริง (คนจริงเครื่องตัวเองทำ)
  if (now < bot.launchUntil && brain.launchFor !== bot.launchUntil) {
    brain.launchFor = bot.launchUntil;
    brain.vy = LAUNCH_VY;
    brain.dodgeUntil = 0;
  }
  // แรงโน้มถ่วง (กระโดดหลบ)
  if (me.y > 0 || brain.vy > 0) {
    brain.vy -= GRAVITY * dt;
    me.y = round(Math.max(0, me.y + brain.vy * dt));
    if (me.y === 0) brain.vy = 0;
  }
  if (match.phase !== 'fight' || brain.level === 'dummy') {
    me.ry = round(wrap(turnToward(me.ry, angleTo(me, them), 0.2)));
    return events;
  }

  const plan = respondSix(match, bot, enemy, now, brain);
  const dist = Math.hypot(them.x - me.x, them.z - me.z);
  if (plan.guard && !bot.blocking) raiseGuard(match, botId, brain, now, events);
  if (plan.evade && brain.dodgeUntil <= now && !held(bot, now)) {
    const side = angleTo(me, them) + Math.PI / 2;
    brain.dodgeDir = { x: Math.sin(side), z: Math.cos(side) };
    brain.dodgeUntil = now + 380;
    if (!me.y && !onStag(bot)) brain.vy = JUMP;
  }
  // ปล่อยการ์ดเมื่อครบเวลา
  if (bot.blocking && now >= brain.blockUntil) {
    const res = act(match, botId, 'block', now, false);
    if (res) events.push({ type: 'act', id: botId, ...res });
  }
  // รอยกการ์ดให้ตรงจังหวะปัด (ตั้งไว้ตอนเห็นท่ามา) · ถือการ์ดต่ออีกนิดหลังท่าเข้า
  if (brain.parryAt && now >= brain.parryAt) {
    brain.parryAt = 0;
    const res = !bot.blocking && act(match, botId, 'block', now, true);
    if (res) events.push({ type: 'act', id: botId, ...res });
    brain.blockUntil = now + 450;
  }
  // เพิ่งบล็อกได้ + คู่อยู่ในระยะ → ลดการ์ดแล้วสวนทันที (ระดับสูงสวนบ่อยกว่า · สุ่มครั้งเดียวต่อสิทธิ์สวน)
  if (now < bot.riposteUntil && brain.riposteFor !== bot.riposteUntil) {
    brain.riposteFor = bot.riposteUntil;
    if (brain.rand() < cfg.parry + 0.2 && now >= bot.readyAt && inStrikeRange(bot.weapon, me, them, angleTo(me, them), match.obstacles)) {
      if (bot.blocking) {
        const res = act(match, botId, 'block', now, false);
        if (res) events.push({ type: 'act', id: botId, ...res });
      }
      const swing = attack(match, botId, angleTo(me, them), now);
      if (swing) events.push({ type: 'swing', id: botId, ...swing });
    }
  }

  // คิดใหม่ตามรอบความไว (ระดับง่าย = ช้ากว่า → หลบไม่ทัน ตีช้า)
  if (now >= brain.nextThinkAt) {
    brain.nextThinkAt = now + cfg.react * (0.7 + brain.rand() * 0.6);
    // โดนอสูรบังตา: ไม่เห็นท่าที่กำลังมา และเล็งพลาดง่าย
    const blind = now < bot.blindUntil;
    const danger = blind ? null : threat(match, botId, me, now);
    const slot = !plan.wait && !plan.guard && !bot.chargeFrom && now >= bot.readyAt ? pickSlot(match, botId, now, dist, danger, !blockedLine(me, them, match.obstacles)) : undefined;
    // สกิล: เข้าจังหวะ + สุ่มผ่านตามระดับ → ใช้แทนการหลบรอบนี้ (สวนกลับ = รับท่าที่มา)
    const skilled = slot && brain.rand() < cfg.skill
      && useBotSkill(match, botId, brain, { ry: angleTo(me, them) + (brain.rand() - 0.5) * 2 * (cfg.aimErr + (blind ? BLIND_ERR : 0)), slot }, now, events);
    if (!skilled && danger && now >= brain.dodgeUntil && brain.rand() < cfg.dodge) {
      // โล่ใหญ่ (wall) บล็อกได้แทบหมด → ต้องนับว่าการ์ดดีด้วย (เดิมเช็คแค่ guard ≥ 0.6 → บอทถือโล่ไม่เคยยกโล่เลย)
      const sturdy = WEAPONS[bot.weapon].guard >= 0.6 || Boolean(WEAPONS[bot.weapon].wall);
      // อาวุธบล็อกดี + โดนฟันระยะประชิด → ครึ่งหนึ่งยกการ์ดรับ อีกครึ่งกลิ้งหลบ (ให้เดาทางยาก)
      // ค้อนทุบไม่บล็อก เพราะทะลุครึ่งหนึ่งและกระเด็น
      // ปัดจังหวะ (ตามระดับ): รอยกการ์ดให้ตรงช่วงปัด · ไม่ได้ปัด = ยกค้างไว้ก่อนเหมือนเดิม
      // แต่ถ้าเห็นท่าช้าจนเหลือเวลาน้อยกว่าช่วงปัด ยกตอนนี้ก็กลายเป็นปัดฟรี → ให้กลิ้ง/โดนแทน (ระดับง่ายจะได้ไม่ปัดเก่งเกิน)
      const lead = danger.at - now;
      // ลูกยิงปัดได้ทุกอาวุธ (ปัดไม่สนค่า guard) · เดิมบอทปัดแค่ท่าประชิด → จำลองแล้วสายยิงได้เปรียบเกินจริง
      const parrying = (danger.kind === 'shot' || (danger.kind === 'melee' && sturdy)) && brain.rand() < cfg.parry;
      if (parrying) {
        if (lead > PARRY_LEAD) brain.parryAt = danger.at - PARRY_LEAD;
        else raiseGuard(match, botId, brain, now, events);
      } else if (danger.kind === 'melee' && sturdy && lead > PERFECT_BLOCK.window && brain.rand() < 0.5) {
        raiseGuard(match, botId, brain, now, events);
      } else {
        if (danger.kind === 'shot') brain.dodgeDir = { x: -danger.dir.z * brain.strafe, z: danger.dir.x * brain.strafe }; // หลบข้าง
        else if (danger.kind === 'strip') brain.dodgeDir = danger.out;
        else brain.dodgeDir = { x: me.x - danger.from.x, z: me.z - danger.from.z }; // ถอยออก
        const rolled = bot.stamina >= STAMINA.roll + 10 && act(match, botId, 'roll', now);
        if (rolled) {
          events.push({ type: 'act', id: botId, ...rolled });
          brain.dodgeUntil = now + ROLL_MS;
          brain.rollSpeed = slideSpeed(0);
          brain.slideUntil = brain.dodgeUntil;
        } else {
          brain.dodgeUntil = now + 450;
          brain.rollSpeed = 0;
          if (!held(bot, now) && (danger.kind === 'slam' || (danger.kind === 'shot' && danger.arrow)) && me.y === 0) brain.vy = JUMP; // สตามินาไม่พอ → กระโดดแทน
        }
      }
    }
    if (brain.rand() < 0.15) brain.strafe *= -1;
    // เลือดน้อย + ไม่มีอะไรพุ่งมา + อยู่ห่างคู่ → ดื่มยา (ระหว่างดื่มเดินช้า ตีไม่ได้ เลยต้องห่างก่อน)
    if (!danger && bot.hp <= 40 && dist > 4 && now >= bot.potionReadyAt) {
      const res = act(match, botId, 'heal', now);
      if (res) events.push({ type: 'act', id: botId, ...res });
    }
  }

  const drinking = now < bot.drinkUntil;
  const spinning = now < bot.spinUntil;
  const avoid = knownTraps(match, botId, brain, cfg);
  const memo = match.ffa ? brain : null;
  const calm = calmSpot(match, me, now);
  const orb = calm ?? wantsOrb(match, bot, me, them);
  const frozen = held(bot, now);
  const speed = (WALK + 1) * cfg.speed * WEAPONS[bot.weapon].move * (bot.blocking ? 0.5 : 1) * (drinking ? POTION.move : 1) * (bot.chargeFrom ? CHARGE.move : 1)
    * (now < bot.slowUntil ? SLOW_MOVE : 1) * (spinning ? spinMove(bot) : 1) * (now < bot.mireUntil ? MIRE_MOVE : 1) * Math.max(now < bot.windUntil ? PASSIVES.bow.move : 1, now < bot.galeUntil ? SKILLS.galeheart.move : 1, now < bot.moonUntil ? SKILLS.bloodmoon.move : 1)
    * (frozen || now < bot.parryUntil || now < bot.stillUntil || now < bot.leapUntil ? 0 : 1);
  if (frozen || plan.hold || driven(bot)) {
    brain.dodgeUntil = 0;
    if (driven(bot)) brain.vy = 0;
  } else if (now < brain.dodgeUntil && brain.dodgeDir) {
    const speed = brain.slideUntil === brain.dodgeUntil
      ? slideSpeed(now - (brain.dodgeUntil - ROLL_MS))
      : brain.rollSpeed || RUN * cfg.speed;
    step(me, brain.dodgeDir.x, brain.dodgeDir.z, speed, dt, match.obstacles, avoid);
  } else if (plan.walk && gap(me, plan.walk) > 0.38) {
    step(me, plan.walk.x - me.x, plan.walk.z - me.z, speed, dt, match.obstacles, avoid, memo, now);
  } else if (plan.walk) {
    brain.dodgeUntil = 0;
  } else if (orb) {
    step(me, orb.x - me.x, orb.z - me.z, speed, dt, match.obstacles, avoid, memo, now);
  } else {
    // รักษาระยะที่ถนัด + เดินวนข้าง (ยิงไกลวนมากกว่า)
    const dx = them.x - me.x;
    const dz = them.z - me.z;
    const d = dist || 1;
    const want = spinning ? 0 : preferredRange(bot.weapon); // หมุนค้อนอยู่ = เดินเข้าหาคู่
    const radial = d > want + 0.3 ? 1 : d < want - 0.6 ? -1 : 0;
    const orbit = WEAPONS[bot.weapon].type === 'shot' ? 0.8 : 0.35;
    step(me, (dx / d) * radial + (-dz / d) * brain.strafe * orbit, (dz / d) * radial + (dx / d) * brain.strafe * orbit, speed, dt, match.obstacles, avoid, memo, now);
  }

  // หันหาคู่ + โจมตีเมื่อเข้าระยะ (เล็งพลาดได้ตามระดับ)
  if (disabled(bot, now) || plan.wait || plan.guard) return events;
  if (plan.hit && gap(me, plan.hit) < 2.6) {
    const swing = attack(match, botId, angleTo(me, plan.hit), now);
    if (swing) events.push({ type: 'swing', id: botId, ...swing });
    if (!bot.chargeFrom) return events;
  } // มึน/ลอย หันก็ไม่ได้
  me.ry = round(wrap(turnToward(me.ry, angleTo(me, them), 0.35)));
  botCharge(match, botId, brain, cfg, dist, now, events);
  if (botPlunge(match, botId, brain, cfg, dist, now, events)) return events;
  if (now >= bot.readyAt && now >= brain.nextAttackAt && !bot.blocking && me.y < SLAM_DODGE_Y && inStrikeRange(bot.weapon, me, them, me.ry, match.obstacles)) {
    const aim = angleTo(me, them) + (brain.rand() - 0.5) * 2 * (cfg.aimErr + (now < bot.blindUntil ? BLIND_ERR : 0));
    const swing = attack(match, botId, aim, now);
    if (swing) events.push({ type: 'swing', id: botId, ...swing });
    brain.nextAttackAt = now + cfg.react * (0.4 + brain.rand() * 0.8);
  }
  return events;
}

// ท่าชาร์จของบอท: เข้าระยะ + สุ่มผ่าน → เริ่มชาร์จ ตั้งเวลาปล่อยสุ่มระหว่างขั้นต่ำถึงเต็ม · ถึงเวลาปล่อยเล็งใหม่
// โดนตีระหว่างชาร์จ server ตัดให้เอง (chargeFrom = 0) → ล้างเวลาปล่อยทิ้ง
// ยกการ์ดค้างไว้รับท่าที่มา
function raiseGuard(match, botId, brain, now, events) {
  const res = act(match, botId, 'block', now, true);
  if (res) events.push({ type: 'act', id: botId, ...res });
  brain.blockUntil = now + 650;
}

export function chargeFits(key, d, clearLine) {
  const c = CHARGES[key];
  if (!c) return false;
  if (c.type === 'shot') return d > 3 && d < 12 && clearLine;
  if (c.type === 'around') return d < c.radius;
  return d < c.range + (c.lunge ?? 0);
}
function botCharge(match, botId, brain, cfg, dist, now, events) {
  const bot = match.fighters[botId];
  const them = foeOf(match, botId).pose;
  if (brain.releaseAt && !bot.chargeFrom) brain.releaseAt = 0; // โดนตีหลุดชาร์จ
  if (brain.releaseAt && now >= brain.releaseAt) {
    brain.releaseAt = 0;
    const res = charge(match, botId, false, angleTo(bot.pose, them) + (brain.rand() - 0.5) * 2 * cfg.aimErr, now);
    if (!res) return;
    events.push({ type: 'charge', id: botId, ...res });
    if (res.lunge) lungeBot(brain, res, now);
    return;
  }
  const key = CLASS_CHARGE[bot.cls];
  if (bot.chargeFrom || !key || bot.blocking || now < brain.nextAttackAt || now < bot.readyAt) return;
  if (!chargeFits(key, dist, !blockedLine(bot.pose, them, match.obstacles)) || brain.rand() >= cfg.charge * 0.1) return;
  const res = charge(match, botId, true, undefined, now);
  if (!res) return;
  events.push({ type: 'charge', id: botId, ...res });
  brain.releaseAt = now + CHARGE.min + brain.rand() * (CHARGE.full - CHARGE.min);
}
// พุ่งไปทางที่ตี (กระแทกโล่/แทงพุ่ง) · ใช้ทางเดียวกับกลิ้ง
function lungeBot(brain, res, now) {
  brain.dodgeDir = { x: Math.sin(res.ry), z: Math.cos(res.ry) };
  brain.dodgeUntil = now + res.windup;
  brain.rollSpeed = res.lunge / (Math.max(50, res.windup) / 1000);
}

// กระโดดฟันของบอท: คู่อยู่ในระยะพุ่ง + สุ่มผ่าน (คู่ยกการ์ดค้าง = โอกาสสองเท่า เพราะท่านี้ดันคนบล็อกกระเด็น)
// → กระโดด แล้วกดตีตอนลอยพ้น minY (plungeAt) · ระหว่างรอไม่ตีปกติ · คืน true = รอบนี้จัดการแล้ว
const PLUNGE_PRESS_MS = 120; // กระโดดแล้วนานเท่านี้ตัวสูงเกิน PLUNGE.minY แน่
function botPlunge(match, botId, brain, cfg, dist, now, events) {
  const bot = match.fighters[botId];
  const me = bot.pose;
  if (brain.plungeAt) {
    if (now < brain.plungeAt) return true;
    brain.plungeAt = 0;
    const them = foeOf(match, botId).pose;
    const res = attack(match, botId, angleTo(me, them) + (brain.rand() - 0.5) * 2 * cfg.aimErr, now, { air: true });
    if (!res) return true;
    events.push({ type: 'swing', id: botId, ...res });
    if (res.plunge) {
      // พุ่งไปจุดลงในเวลาง้าง (ทางเดียวกับกระโจน) · ตกถึงพื้นพอดีตอนท่าเข้า
      const t = res.windup / 1000;
      brain.dodgeDir = { x: res.x - me.x, z: res.z - me.z };
      brain.dodgeUntil = now + res.windup;
      brain.rollSpeed = Math.hypot(res.x - me.x, res.z - me.z) / t;
      brain.vy = -me.y / t + (GRAVITY * t) / 2;
    }
    brain.nextAttackAt = now + cfg.react * (0.4 + brain.rand() * 0.8);
    return true;
  }
  const p = PLUNGES[bot.weapon];
  if (!p || !cfg.plunge || me.y > 0 || now < bot.readyAt || now < brain.nextAttackAt || now < (brain.plungeTryAt ?? 0) || bot.blocking || held(bot, now)) return false;
  if (dist > p.reach + p.radius || dist < 0.6) return false;
  const foe = foeOf(match, botId);
  const odds = cfg.plunge * (foe.blocking ? 2 : 0.5);
  brain.plungeTryAt = now + cfg.react * 2; // สุ่มไม่ผ่านแล้วรอรอบหน้า (ไม่สุ่มใหม่ทุก tick · ไม่ไปหน่วงตีปกติ)
  if (brain.rand() >= odds) return false;
  brain.vy = JUMP;
  brain.plungeAt = now + PLUNGE_PRESS_MS;
  return true;
}

// บอทใช้สกิล: กระแทกโล่ต้องพุ่งเอง (คนจริงพุ่งในเครื่องตัวเอง) → ใช้ทางเดียวกับกลิ้ง (dodgeDir/rollSpeed)
function useBotSkill(match, botId, brain, { ry, slot }, now, events) {
  const res = useSkill(match, botId, ry, now, slot);
  if (!res) return false;
  events.push({ type: 'skill', id: botId, slot, ...res });
  if (res.lunge) lungeBot(brain, res, now);
  if (SKILLS[res.skill].type === 'leap' || res.hop) {
    const { pose } = match.fighters[botId];
    const d = Math.hypot(res.x - pose.x, res.z - pose.z);
    brain.dodgeDir = { x: res.x - pose.x, z: res.z - pose.z };
    brain.dodgeUntil = now + res.windup;
    brain.rollSpeed = d / (res.windup / 1000);
    brain.vy = (GRAVITY * res.windup) / 2000; // ลอยเป็นโค้งลงพอดีตอนถึงจุด
  }
  return true;
}

// เริ่มแมตช์ซ้อม คน vs NPC (เฉพาะตอนลานว่าง) · ไม่นับสถิติชนะ
// level 'dummy' = โหมดลองอาวุธ (หุ่นไม่ตอบโต้ ไม่จับเวลา เลือดหมดฟื้นใหม่ · ออกเองด้วย duel:quit)
// คนเลือกอาชีพให้ NPC เอง (ไว้ทดสอบว่าสู้กับอาชีพนั้นยังไง · Man ขอ 11-28)
// ชื่อผิด/ไม่ส่งมา = null (สุ่มตามระดับเหมือนเดิม)
export function botKitFor(kind) {
  return WEAPON_KINDS.includes(kind) ? kind : null;
}

export function startBotMatch(arena, id, name, level, now, look, rand = Math.random, cls = undefined, botWeapon = undefined, skills = undefined) {
  if (matchOf(arena, id)) return { error: 'กำลังประลองอยู่' };
  if (arena.matches.size >= MAX_MATCHES) return { error: 'ลานเต็ม รอแมตช์อื่นจบก่อน' };
  if (!BOT_LEVELS[level]) return { error: 'ไม่มีโหมดนี้' };
  arena.queue = arena.queue.filter((q) => q.id !== id); // ออกจากคิวหาคู่ก่อน
  const botId = `npc:${arena.seq + 1}`;
  const kits = BOT_LEVELS[level].kits;
  const botKit = botKitFor(botWeapon) ?? kits[Math.floor(rand() * kits.length)];
  const match = createMatch(arena, [{ id, name, cls, skills }, { id: botId, name: BOT_LEVELS[level].name, look, cls: botKit }], now, { brain: createBrain(level, rand), botId, ...(level === 'dummy' ? { practice: true } : {}) });
  return { match };
}

// เหลือคนสุดท้าย: เติม NPC ให้ครบ คละอาชีพ ชื่อไม่ซ้ำ · looks = ฟังก์ชันสุ่มหน้าตา
const NPC_NAMES = ['NPC แดง', 'NPC ฟ้า', 'NPC เขียว', 'NPC ม่วง', 'NPC ส้ม'];
export function startFfaMatch(arena, id, bots, now, looks, rand = Math.random) {
  const want = Math.min(Math.max(0, Math.floor(Number(bots) || 0)), FFA.max - arena.ffa.length);
  const kits = BOT_LEVELS.normal.kits.filter((k) => cleanClass(k) === k).sort(() => rand() - 0.5);
  const npcs = Array.from({ length: want }, (_, i) => ({ id: `npc:${arena.seq + 1}:${i}`, name: NPC_NAMES[i], look: looks(), cls: kits[i % kits.length] }));
  return startFfa(arena, id, now, npcs, npcs.length ? { brains: Object.fromEntries(npcs.map((n) => [n.id, createBrain('normal', rand)])) } : {});
}

// เดินบอททุกแมตช์ 1 tick (เรียกก่อน stepDuel) · คืนเหตุการณ์ swing/state + ตำแหน่งบอทให้ส่งคนเล่น (มี matchId กำกับ)
export function tickBot(arena, now, dt) {
  const events = [];
  for (const match of arena.matches.values()) {
    if (match.phase === 'over') continue;
    const ids = match.brains ? Object.keys(match.brains) : match.botId ? [match.botId] : [];
    for (const id of ids) {
      if (match.phase === 'over' || (match.ffa && match.fighters[id].hp <= 0)) continue;
      if (match.brains) match.brain = match.brains[id]; // สมองทีละตัว โค้ดที่เหลือใช้ร่วมกับ 1v1
      const own = stepBot(match, id, now, dt);
      own.push({ type: 'pose', id, pose: { ...match.fighters[id].pose } });
      events.push(...own.map((e) => ({ ...e, matchId: match.id })));
    }
  }
  return events;
}
