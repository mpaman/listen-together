// สกิลชุดที่ 4: ท่าที่มีหลายช่วงและเปลี่ยนไปตามที่เกิดขึ้นจริง (กดซ้ำ กำแพง คว้าตัว แมงกะพรุน กระดานหมาก)
// pure ไม่แตะ socket/เวลาเครื่อง เหมือน duel.js · ดาเมจทุกครั้งผ่าน hit() ซึ่งคือ applyHit ใน duel.js ที่เดียว
// event 'art' = บอกทุกเครื่องว่าถึงช่วงไหนแล้ว (step) ภาพจึงตรงกับที่ server ตัดสิน ไม่ต้องเดาเวลาเอง
import {
  aheadOf, BODY_RADIUS, castPoint, CHESS_HALF, chessCell, clampArena, crossOf, farthestSpot, graspAt, halfOf, inPillar, localOf, obstaclesOf, onBoard, withWalls, SKILL_RECOVER_MS, SKILLS, wallBox,
} from '../public/arena-rules.js';
import { applyStatuses, disabled, held } from './duel-status.js';

const cm = (v) => Math.round(v * 100) / 100;
const spot = (p) => ({ x: cm(p.x), z: cm(p.z) });
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isBot = (f) => f.id.startsWith('npc:');
const TICK = 50;
const WARP_MS = 600; // เท่ากับ duel-arts.js: ช่วงที่ไม่เชื่อตำแหน่งเก่าหลังถูกพาไป

export const newWonderKit = () => ({ again: null, carry: null, mark: null, guardOffUntil: 0, blindUntil: 0 });
export const newWonderField = () => ({ walls: [], wallSeq: 0, jellies: [], jellySeq: 0, boards: [] });

const tell = (events, by, skill, step, more = {}) => events.push({ type: 'art', by, skill, step, ...more });

// ---------- ออกท่า ----------
export const WONDERS = {
  // พู่กันสังหาร: พุ่งลากเส้นหมึก แล้วหมึกสาดทีหลัง · กดซ้ำ = เส้นที่สอง สาดพร้อมกันทั้งคู่
  ink(match, f, key, s, ry, now, power) {
    const res = drawInk(match, f, key, s, ry, now, [], power, now + s.windup + s.again);
    f.again = { key, from: now + s.windup + s.next, until: now + s.windup + s.again, lines: res.lines, power };
    return res;
  },
  wall(match, f, key, s, ry, now, power) {
    const from = { x: f.pose.x, z: f.pose.z };
    match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, raise: { from, power } });
    return { ...spot(from), ms: s.windup };
  },
  grab(match, f, key, s, ry, now, power, foes) {
    const center = castPoint(f.pose, ry, s, foes, match.obstacles);
    const dir = openDir(center, ry, s.out, match.obstacles);
    f.stillUntil = now + s.windup;
    match.pending.push({ by: f.id, skill: key, ry: dir, at: now + s.windup, grab: true, center, castAt: now, power });
    return { ...spot(center), dir: cm(dir), ms: s.windup };
  },
  jelly(match, f, key, s, ry, now, power) {
    const at = farthestSpot(f.pose, ry, 1.2, match.obstacles);
    match.field.jellySeq += 1;
    const jelly = { id: match.field.jellySeq, by: f.id, ...spot(at), hp: s.hp, from: now + s.windup, until: now + s.life, zaps: s.zaps.map((t) => now + t), boost: power.boost ?? 1, sentAt: 0 };
    match.field.jellies.push(jelly);
    return { ...spot(at), jelly: jelly.id, ms: s.windup };
  },
  // กระดานหมาก: หมากแต่ละตัวเลือกช่องก่อนตกแค่ warn ms (เล็งคู่ ณ ตอนนั้น) แล้วค้างช่องไว้ให้ก้าวหลบ
  chess(match, f, key, s, ry, now, power, foes) {
    const center = castPoint(f.pose, ry, s, foes, match.obstacles);
    f.stillUntil = now + s.windup;
    s.falls.forEach((t, i) => match.pending.push({ by: f.id, skill: key, ry, at: now + t - s.warn, pick: i, center, power }));
    match.field.boards.push({ by: f.id, ...center, ry, cell: s.cell, from: now + s.windup, until: now + s.falls.at(-1) });
    return { ...spot(center), ms: s.falls.at(-1) };
  },
};

function drawInk(match, f, key, s, ry, now, before, power, burstAt) {
  const a = spot(f.pose);
  const to = farthestSpot(f.pose, ry, s.dash, match.obstacles);
  const lines = [...before, { a, b: spot(to) }];
  match.pending = match.pending.filter((p) => !(p.by === f.id && p.skill === key && p.inked)); // เส้นแรกรอสาดพร้อมเส้นที่สอง
  match.pending.push({ by: f.id, skill: key, ry, at: now + s.windup, warp: to });
  const cross = spot(crossOf(lines));
  match.pending.push({ by: f.id, skill: key, at: burstAt, inked: true, cue: { step: 'burst', lines, cross } });
  for (const line of lines) {
    const angle = Math.atan2(line.b.x - line.a.x, line.b.z - line.a.z);
    match.pending.push({ by: f.id, skill: key, ry: angle, at: burstAt, inked: true, center: line.a, ...power, over: { ...power.over, length: gap(line.a, line.b), radius: s.width } });
  }
  return { ...a, to: spot(to), lines, cross, ms: burstAt - now };
}

// ทิศที่ฟาดลงได้เต็มระยะโดยไม่ชนเสาหรือหลุดลาน · ไล่จากทิศที่เล็งออกไปทีละนิด
function openDir(center, ry, out, obstacles) {
  for (let i = 0; i < 16; i += 1) {
    const dir = ry + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4;
    const to = aheadOf(center, dir, out);
    if (clampArena(to.x, halfOf(obstacles)) === to.x && clampArena(to.z, halfOf(obstacles)) === to.z && !inPillar(to.x, to.z, BODY_RADIUS, obstacles)) return dir;
  }
  return ry;
}

// ---------- กดซ้ำ ----------
export const canAgain = (f, key, now) => Boolean(f.again && f.again.key === key && now < f.again.until);
export function pressAgain(match, f, ry, now) {
  const { key, from } = f.again;
  const s = SKILLS[key];
  if (now < from || (key === 'inkline' && held(f, now))) return null;
  if (key === 'inkline') {
    const { lines, power } = f.again;
    f.again = null;
    f.readyAt = Math.max(f.readyAt, now + s.windup + SKILL_RECOVER_MS);
    return { skill: key, again: true, ry: cm(ry), windup: s.windup, ...drawInk(match, f, key, s, ry, now, lines, power, now + s.windup + s.burst) };
  }
  const wall = match.field.walls.find((w) => w.by === f.id);
  const { power } = f.again;
  f.again = null;
  return wall ? pushWall(match, f, wall, s, now, power) : null;
}

// ---------- กำแพงภูผา ----------
// กำแพงกันเดิน/กันลูกยิงด้วยระบบเดียวกับเสาของแผนที่ ทุกที่ที่เช็ค match.obstacles จึงรู้จักกำแพงเอง
const syncWalls = (match) => {
  const base = obstaclesOf(match.map);
  match.obstacles = withWalls(base, match.field.walls.map((w) => w.box));
};
function raiseWall(match, p, f, now, events) {
  const s = SKILLS.rockwall;
  const box = wallBox(p.raise.from, p.ry, s);
  match.field.wallSeq += 1;
  const wall = { id: match.field.wallSeq, by: f.id, box, until: now + s.again };
  match.field.walls.push(wall);
  syncWalls(match);
  f.again = { key: p.skill, from: now + 100, until: wall.until, power: p.raise.power };
  tell(events, f.id, p.skill, 'wall', publicWall(wall, now));
  // ใครยืนทับจุดที่กำแพงผุด ถูกดันออกฝั่งที่อยู่ใกล้กว่า ไม่งั้นติดอยู่ในหิน
  for (const one of Object.values(match.fighters)) {
    if (one.hp <= 0 || one.carry || !inPillar(one.pose.x, one.pose.z, BODY_RADIUS, [box])) continue;
    const { along, side } = localOf(box, box.ry, one.pose);
    const out = aheadOf(box, box.ry, (along < 0 ? -1 : 1) * (s.thick + BODY_RADIUS + 0.08), side);
    const to = { x: clampArena(out.x, halfOf(match.obstacles)), z: clampArena(out.z, halfOf(match.obstacles)) };
    if (!inPillar(to.x, to.z, BODY_RADIUS, match.obstacles)) carry(match, one, { to, ms: 120, skill: p.skill, by: f.id }, now, events);
  }
}
function pushWall(match, f, wall, s, now, power) {
  const { ry } = wall.box;
  const start = now + s.next;
  let { reach } = s;
  const free = (d) => { const p = aheadOf(wall.box, ry, d); return clampArena(p.x, halfOf(match.obstacles)) === p.x && clampArena(p.z, halfOf(match.obstacles)) === p.z; };
  while (reach > 1 && !free(reach)) reach -= 0.25;
  const struck = new Set();
  match.pending.push({ by: f.id, skill: 'rockwall', at: start, drop: wall.id });
  for (let t = 0; t <= s.run; t += TICK) {
    match.pending.push({ by: f.id, skill: 'rockwall', ry, at: start + t, center: aheadOf(wall.box, ry, reach * (t / s.run)), struck, ...power, over: { ...power.over, heavy: true } });
  }
  wall.until = Math.max(wall.until, start + TICK); // ชกแล้วกำแพงต้องอยู่จนเริ่มพุ่ง
  f.readyAt = Math.max(f.readyAt, start + SKILL_RECOVER_MS);
  return { skill: 'rockwall', again: true, wall: wall.id, ry: cm(ry), windup: s.next, ms: s.next + s.run, reach: cm(reach), ...spot(wall.box) };
}
function dropWall(match, id, events, why) {
  const wall = match.field.walls.find((w) => w.id === id);
  if (!wall) return;
  match.field.walls = match.field.walls.filter((w) => w !== wall);
  syncWalls(match);
  tell(events, wall.by, 'rockwall', 'wallEnd', { id, why, ...spot(wall.box), ry: cm(wall.box.ry) });
}
export const publicWall = (w, now) => ({ id: w.id, by: w.by, ...spot(w.box), ry: cm(w.box.ry), ms: Math.max(0, w.until - now) });
// เปลี่ยนอาชีพตอนซ้อม: ของที่วางไว้ต้องหายไปด้วย
export function clearWonders(match, id, events = []) {
  for (const w of match.field.walls.filter((x) => x.by === id)) dropWall(match, w.id, events, 'gone');
  for (const j of match.field.jellies.filter((x) => x.by === id)) endJelly(match, j, 'gone', events);
}

// ---------- พาตัวไป (โซ่ลาก มือยก กำแพงดัน) ----------
// ระหว่างถูกพา server เป็นคนกำหนดตำแหน่ง ไม่รับตำแหน่งจากเครื่องคนโดน · ทุกเครื่องขยับตัวเองจาก event เดียวกัน
function carry(match, f, { to, ms, skill, by, wait = 0, hold = null }, now, events) {
  f.carry = { from: { x: f.pose.x, z: f.pose.z }, to, start: now + wait, ms, hold };
  tell(events, by, skill, 'carry', { target: f.id, from: spot(f.pose), to: spot(to), wait, ms, ...(hold ? { hold: { x: cm(hold.x), z: cm(hold.z), ry: cm(hold.ry), at: hold.at } } : {}) });
}
export function carriedAt(c, now) {
  const k = Math.min(1, Math.max(0, (now - c.start) / c.ms));
  if (!c.hold) return { x: c.from.x + (c.to.x - c.from.x) * k * k, y: 0, z: c.from.z + (c.to.z - c.from.z) * k * k };
  const g = graspAt(SKILLS.titanhand, c.hold.at + (now - c.start));
  const pull = Math.min(1, (now - c.start) / 160); // ถูกรวบเข้ากลางมือก่อนยก
  const base = { x: c.from.x + (c.hold.x - c.from.x) * pull, z: c.from.z + (c.hold.z - c.from.z) * pull };
  return { ...aheadOf(base, c.hold.ry, g.out), y: g.y };
}
function stepCarry(f, now) {
  if (!f.carry || now < f.carry.start) return;
  const done = now >= f.carry.start + f.carry.ms;
  const at = done ? { ...f.carry.to, y: 0 } : carriedAt(f.carry, now);
  f.pose = { ...f.pose, x: cm(at.x), y: cm(at.y), z: cm(at.z) };
  f.trail = [];
  if (!done) return;
  f.rootUntil = 0;
  f.warp = isBot(f) ? null : { ...spot(f.carry.to), until: now + WARP_MS };
  f.carry = null;
}

// ---------- คิวท่า ----------
// คืน true = จัดการแล้ว ไม่ใช่การตีปกติ · hit(by, target, spec, from) คืน 'hit' | 'blocked' | 'dodge' | 'parry'
export function resolveWonder(match, p, f, now, events, hit, spec) {
  if (p.cue) {
    const { step, ...more } = p.cue;
    if (f.again?.key === p.skill) f.again = null;
    tell(events, p.by, p.skill, step, more);
    return true;
  }
  if (p.raise) {
    raiseWall(match, p, f, now, events);
    return true;
  }
  if (p.drop) {
    dropWall(match, p.drop, events, 'push');
    return true;
  }
  if (p.grab) {
    grab(match, p, f, now, events, hit, spec);
    return true;
  }
  if (p.pick !== undefined) {
    pickCell(match, p, f, now, events);
    return true;
  }
  if (p.on) {
    // ทีที่ตามติดตัวคนโดน (แทงหลังลาก บีบ ฟาด ศรวิญญาณ ชนเสา) · คนใช้ถูกปัดจนขยับไม่ได้ = แทงไม่ออก
    const target = match.fighters[p.on];
    if (target.hp > 0 && !(p.stab && disabled(f, now))) hit(p.by, target, spec, p.stab ? f.pose : p.center ?? f.pose);
    return true;
  }
  return false;
}

function grab(match, p, f, now, events, hit, spec) {
  const s = SKILLS.titanhand;
  const near = Object.values(match.fighters)
    .filter((one) => one.team !== f.team && one.hp > 0 && one.pose.y <= 1.3 && !one.carry && gap(one.pose, p.center) <= s.radius + BODY_RADIUS)
    .sort((a, b) => gap(a.pose, p.center) - gap(b.pose, p.center))[0];
  const got = near && hit(p.by, near, { ...spec, type: 'area', dmg: s.grab, knock: 0 }, p.center);
  if (got !== 'hit') {
    // คว้าลม/โดนกันไว้ = คนใช้โล่ง ให้อีกฝ่ายสวน
    f.whiffUntil = p.at + s.whiff;
    tell(events, p.by, p.skill, 'miss', { target: f.id, ms: s.whiff, ...spot(p.center), ry: cm(p.ry) });
    return;
  }
  if (match.phase !== 'fight') return;
  const left = s.slamAt - s.windup;
  f.stillUntil = now + left;
  f.readyAt = Math.max(f.readyAt, now + left + SKILL_RECOVER_MS);
  applyStatuses(near, { stun: left + 150 }, false, now, true);
  tell(events, p.by, p.skill, 'grab', { target: near.id, ...spot(p.center), ry: cm(p.ry) });
  carry(match, near, { to: aheadOf(p.center, p.ry, s.out), ms: left, skill: p.skill, by: p.by, hold: { ...p.center, ry: p.ry, at: s.windup } }, now, events);
  const grip = { by: p.by, skill: p.skill, on: near.id, center: p.center };
  match.pending.push({ ...grip, at: now + s.crushAt - s.windup, ...p.power, over: { type: 'area', dmg: s.crush, knock: 0, unblockable: true } });
  match.pending.push({ ...grip, at: now + left, ...p.power, over: { ...p.power.over, type: 'area', dmg: s.slam, knock: s.knock, heavy: true, unblockable: true } });
}

// โซ่ล่าวิญญาณ: เกี่ยวติดแล้วลากมาหน้าตัว · โดนกันไว้ = โซ่เด้ง คนปาเสียจังหวะ
export function chainLanded(match, shot, target, got, now, events) {
  const { drag } = SKILLS.shadowchain;
  const f = match.fighters[shot.by];
  if (got === 'blocked') {
    f.whiffUntil = now + drag.whiff;
    tell(events, f.id, 'shadowchain', 'miss', { target: f.id, ms: drag.whiff, ...spot(target.pose), ry: cm(f.pose.ry) });
    return;
  }
  if (got !== 'hit' || target.hp <= 0 || target.carry || match.phase !== 'fight') return;
  const d = gap(f.pose, target.pose) || 1;
  const ry = Math.atan2(target.pose.x - f.pose.x, target.pose.z - f.pose.z);
  const to = d <= drag.to ? { ...spot(target.pose) } : farthestSpot(f.pose, ry, drag.to, match.obstacles);
  applyStatuses(target, { stun: drag.bind + drag.ms + drag.after + 80 }, false, now, true);
  tell(events, f.id, 'shadowchain', 'hook', { target: target.id, ...spot(target.pose), ry: cm(ry), ms: drag.bind + drag.ms });
  carry(match, target, { to, wait: drag.bind, ms: drag.ms, skill: 'shadowchain', by: f.id }, now, events);
  const stabAt = now + drag.bind + drag.ms + drag.after;
  f.readyAt = Math.max(f.readyAt, stabAt + 100);
  match.pending.push({ by: f.id, skill: 'shadowchain', on: target.id, stab: true, at: stabAt, over: { type: 'melee', dmg: drag.stab, knock: 0.8, heavy: true, drag: null } });
}

// ตราล่าเหยื่อ: ลูกแรกติดตรา ลูกปกติที่โดนต่อเติมตรา ครบแล้วศรวิญญาณล้อมแทง
export function markHit(match, by, target, spec, now, events) {
  if (spec.type !== 'shot' || match.phase !== 'fight') return;
  const { mark } = SKILLS.huntmark;
  const fresh = spec.key === 'huntmark';
  const live = target.mark?.by === by && now < target.mark.until;
  if (!fresh && !live) return;
  const n = Math.min(mark.need, (live ? target.mark.n : 0) + 1);
  target.mark = { by, n, until: now + mark.ms };
  target.huntUntil = target.mark.until;
  if (n < mark.need) {
    tell(events, by, 'huntmark', 'mark', { target: target.id, n, ms: mark.ms });
    return;
  }
  target.mark = null;
  target.huntUntil = 0;
  tell(events, by, 'huntmark', 'full', { target: target.id, ms: mark.wait });
  match.pending.push({ by, skill: 'huntmark', on: target.id, at: now + mark.wait, over: { type: 'melee', dmg: mark.dmg, knock: 0.6, heavy: true } });
}

// ---------- กระดานหมาก ----------
const L_MOVES = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const inBoard = (v) => Math.max(-CHESS_HALF, Math.min(CHESS_HALF, v));
function pickCell(match, p, f, now, events) {
  const s = SKILLS.starchess;
  const board = { ...p.center, ry: p.ry, cell: s.cell };
  const foe = Object.values(match.fighters).filter((one) => one.team !== f.team && one.hp > 0).sort((a, b) => gap(a.pose, board) - gap(b.pose, board))[0];
  const aim = foe ? chessCell(board, foe.pose) : { x: 0, z: 0 };
  let cell = { x: inBoard(aim.x), z: inBoard(aim.z) };
  const kind = s.pieces[p.pick];
  if (kind === 'knight') {
    // ม้าฟาดช่องตัวแอล จึงต้องตกห่างจากคู่หนึ่งตาเดิน
    const from = L_MOVES.map(([x, z]) => ({ x: cell.x + x, z: cell.z + z })).filter(onBoard);
    cell = from[Math.floor(now / 100) % from.length];
  }
  const last = p.pick === s.pieces.length - 1;
  tell(events, p.by, p.skill, 'piece', { kind, cell, board: { ...spot(p.center), ry: cm(p.ry) }, ms: s.warn, last });
  match.pending.push({ by: p.by, skill: p.skill, ry: p.ry, center: p.center, at: now + s.warn, ...p.power, over: { dmg: s.hit[p.pick], piece: { kind, ...cell }, ...(last ? { heavy: true, knock: 1.6 } : {}) } });
}

// ---------- แมงกะพรุน ----------
const JELLY_SIZE = 0.75;
const JELLY_SEND = 200; // ส่งตำแหน่งทุกกี่ ms (หน้าเว็บไล่ให้นุ่มเอง)
export const publicJelly = (j, now) => ({ id: j.id, by: j.by, ...spot(j), hp: j.hp, ms: Math.max(0, j.until - now) });
function endJelly(match, j, why, events) {
  match.field.jellies = match.field.jellies.filter((x) => x !== j);
  tell(events, j.by, 'starjelly', 'jellyEnd', { id: j.id, why, ...spot(j) });
}
function hurtJelly(match, j, events) {
  j.hp -= 1;
  if (j.hp <= 0) endJelly(match, j, 'pop', events);
  else tell(events, j.by, 'starjelly', 'jellyHit', { id: j.id, hp: j.hp, ...spot(j) });
}
const foeJellies = (match, by, now) => match.field.jellies.filter((j) => match.fighters[j.by].team !== match.fighters[by].team && now >= j.from);
// ลูกยิงของอีกฝ่ายชนแมงกะพรุน = ลูกหาย แมงกะพรุนเจ็บ
export function shotOnJelly(match, shot, radius, now, events) {
  const j = foeJellies(match, shot.by, now).find((one) => gap(one, shot) <= JELLY_SIZE + radius);
  if (j) hurtJelly(match, j, events);
  return Boolean(j);
}
export function swingOnJelly(match, by, now, events, reaches) {
  for (const j of foeJellies(match, by, now)) if (reaches({ x: j.x, y: 0, z: j.z })) hurtJelly(match, j, events);
}
function stepJellies(match, now, dt, events, hit) {
  const s = SKILLS.starjelly;
  for (const j of [...match.field.jellies]) {
    const { team } = match.fighters[j.by];
    const foes = Object.values(match.fighters).filter((f) => f.team !== team && f.hp > 0);
    const goal = foes.sort((a, b) => gap(a.pose, j) - gap(b.pose, j))[0];
    if (goal && now >= j.from) {
      const d = gap(goal.pose, j);
      const k = d > 0.6 ? Math.min(1, (s.speed * dt) / d) : 0;
      j.x += (goal.pose.x - j.x) * k;
      j.z += (goal.pose.z - j.z) * k;
    }
    if (j.zaps.length && now >= j.zaps[0]) {
      j.zaps.shift();
      const near = foes.filter((f) => gap(f.pose, j) <= s.radius + BODY_RADIUS && f.pose.y <= 2);
      tell(events, j.by, 'starjelly', 'jellyZap', { id: j.id, ...spot(j), targets: near.map((f) => f.id) });
      for (const f of near) if (match.phase === 'fight') hit(j.by, f, { ...s, key: 'starjelly', type: 'area', dmg: Math.round(s.dmg * j.boost) }, j);
    }
    if (now >= j.until) endJelly(match, j, 'time', events);
    else if (now >= j.sentAt) {
      j.sentAt = now + JELLY_SEND;
      tell(events, j.by, 'starjelly', 'jellyAt', { id: j.id, ...spot(j) });
    }
  }
}

// ---------- ทุก tick ----------
export function stepWonders(match, now, dt, events, hit) {
  for (const w of match.field.walls.filter((one) => now >= one.until)) dropWall(match, w.id, events, 'time');
  for (const f of Object.values(match.fighters)) {
    stepCarry(f, now);
    if (f.again && now >= f.again.until) f.again = null;
    if (f.mark && now >= f.mark.until) f.mark = null;
  }
  stepJellies(match, now, dt, events, hit);
  stepBoards(match, now);
}
// กระดานหมากหนืด: ยืนบนกระดานเดินช้าลง (ต่อทีละนิด เดินออกแล้วหาย)
function stepBoards(match, now) {
  match.field.boards = match.field.boards.filter((b) => now < b.until);
  for (const b of match.field.boards) {
    if (now < b.from) continue;
    for (const f of Object.values(match.fighters)) {
      if (f.team === match.fighters[b.by].team || f.hp <= 0 || f.pose.y > 0.3 || !onBoard(chessCell(b, f.pose))) continue;
      if (f.mireUntil < now + 150) f.mireUntil = now + SKILLS.starchess.tar;
    }
  }
}
