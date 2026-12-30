// ลานประลอง 1v1 และ 2v2: คิว/ห้องรอทีม + ตัดสินว่าใครโดนอะไร เลือดเหลือเท่าไร ใครชนะ
// 1v1 คือกรณีทีมละคน (team = side) · กติกาเฉพาะ 2v2 (ล้ม/ชุบ/ออกกลางคัน) เปิดเมื่อ match.teams
// server เป็นคนตัดสินดาเมจทั้งหมด (คนตีแค่บอกว่า "ฟันแล้ว" คนโดนแค่ส่งตำแหน่ง) → โกงยิงโดนเองไม่ได้
// ฟังก์ชันในไฟล์นี้ไม่แตะ socket/เวลาเครื่อง: รับ now เข้ามา คืนรายการเหตุการณ์ ให้ index.js เป็นคนกระจาย
import {
  aimedSpec, attackSpec, BLOCK_ARC, BODY_HEIGHT, BODY_RADIUS, CHARGE, chargePower, chargeSpec, CHARGES, CLASS_CHARGE, PERFECT_BLOCK, RIPOSTE, riposteDmg, COMBO_WINDOW, nextComboStep, clampArena, cleanClass, cleanSkills, COUNTDOWN_MS, DASH_ENABLED, DASH_MS, FIGHT_MS, SHIELD,
  hpMaxOf, BACKSTAB_BLEED, canPlunge, leapLanding, PLUNGE, plungeBusy, plungeSpec, plungeWindup, linePoints, inPillar, obstaclesOf, BIG_MAPS, halfOf, isBigMap, pickMap, POTION, RESULT_MS, ROLL_IFRAME_MS, ROLL_MS, SHOT_HEIGHT, SKILL_RECOVER_MS, SKILLS, SLAM_DODGE_Y, SPAWNS, STAMINA, SWAP_MS, WEAPON_KINDS, WEAPONS,
  chessCell, chessHits, localOf, onBoard, FFA, REVIVE, SLOTS, TEAM_FIGHT_MS, TEAM_SIZE, TEAM_SPAWNS,
} from '../public/arena-rules.js';
import { beginSix, bookSix, clearSix, deferDamage, driven, isSix, landedSix, onStag, propShot, propSwing, recordShot, sendSix, stepSix, viewSix } from './duel-set6.js';
import { RESTS } from './avatar.js';
import {
  afterHit, canSwap, castArt, fill, freeSkills, hasteOf, countCast, isArt, keyIn, newKit, openPull, publicKit, pushKitChanges, resetKit, resolveArt, shadowOut, skillPower, slotIn, slotReady, spendSlot, staleAfterWarp, stepArts, swapShadow,
} from './duel-arts.js';
import { chaseBolt } from './duel-encore.js';
import { inkStroke, bounceOffWall, canMore, clearForge, drinkDots, hitWall, mimicOf, pressMore, resolveForge, stepForge } from './duel-forge.js';
import { afterShot, reward, sharpen, stepTraits, swallowed } from './duel-traits.js';
import { canAgain, chainLanded, clearWonders, pressAgain, resolveWonder, shotOnJelly, stepWonders, swingOnJelly } from './duel-wonders.js';
import { addCrack, newField, placeTrap, publicField, stepField } from './duel-field.js';
import { applyStatuses, clearStatuses, disabled, held, newStatuses, pushStatusChanges, statusLeft, stepDots } from './duel-status.js';
import { fellOut, ffaSpawns, ffaView, leaveFfa, stepHeat, stepStorm } from './duel-ffa.js';
import { assistAim, recordTrail, seenPoses, withGrace } from './duel-aim.js';

const MAX_Y = 6; // กระโดดในลาน (พื้นเรียบ) สูงสุด ~1.3 m เผื่อไว้
const round = (v) => Math.round(v * 100) / 100;
const isBot = (id) => typeof id === 'string' && id.startsWith('npc:'); // เหมือน isBotId ของ duel-bot.js (import กลับไม่ได้ วนกัน)
const wrapAngle = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

// ห้องหนึ่งมีได้หลายแมตช์พร้อมกัน (ทุกแมตช์ใช้ลานเดียวกันบนแมพ แต่คนสู้เห็นแค่คู่ของตัวเอง)
// จำกัดจำนวนไว้กัน server ทำงานหนักเกิน (ทุกแมตช์เดินทุก 50 ms)
export const MAX_MATCHES = 8;

// map = บังคับแผนที่ทุกแมตช์ (test ใช้ให้ผลไม่สุ่ม) · ไม่ส่ง = สุ่มทุกแมตช์
export function createArena({ map } = {}) {
  return {
    fixedMap: map ?? null,
    queue: [],
    ffa: [], // ห้องรอโหมดเหลือคนสุดท้าย: [{ id, name, cls, skills }]
    lobby: [], // ห้องรอ 2v2: [{ id, name, cls, team }] ครบสองฝั่งแล้วเริ่ม
    challenges: new Map(), // ไอดีคนท้า → { from: { id, name, cls }, to, at } (คนหนึ่งท้าค้างได้ทีละคน)
    declined: new Map(), // 'คนท้า>คนถูกท้า' → ท้าใหม่ได้เมื่อไหร่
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
  for (const match of arena.matches.values()) if (match.fighters[id] && !match.fighters[id].left) return match;
  return null;
}
// ติดเลขแมตช์ให้ทุกเหตุการณ์ → index.js รู้ว่าต้องส่งให้ใคร · หน้าเว็บกรองเฉพาะแมตช์ตัวเอง
const tagged = (match, events) => events.map((e) => ({ ...e, matchId: match.id }));

// อาชีพ + สกิลที่เลือกวาง · ตรวจตรงนี้ที่เดียวก่อนเก็บ (ของที่หน้าเว็บส่งมาเชื่อไม่ได้)
function pickOf(cls, skills) {
  const kind = cleanClass(cls);
  return { cls: kind, skills: cleanSkills(kind, skills) };
}

// ---------- คิว ----------
// กดเข้าคิว: ถ้ามีคนรออยู่แล้วและลานว่าง → เริ่มแมตช์ทันที · คืน { queued } หรือ { match }
export function joinQueue(arena, id, name, now, cls, skills) {
  if (isFighter(arena, id)) return { error: 'กำลังประลองอยู่' };
  leaveTeam(arena, id); // รอได้ทีละที่: คิว 1v1 หรือห้องรอ 2v2
  if (!arena.queue.some((q) => q.id === id)) arena.queue.push({ id, name, ...pickOf(cls, skills) });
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

// ---------- ห้องรอ 2v2 ----------
const teamCount = (arena, team) => arena.lobby.filter((p) => p.team === team).length;
// เลือกฝั่ง (0 = แดง, 1 = น้ำเงิน) หรือย้ายฝั่ง · คืน { joined, match? } / { error }
export function joinTeam(arena, { id, name, cls, skills }, team, now) {
  if (team !== 0 && team !== 1) return { error: 'ไม่มีทีมนี้' };
  if (isFighter(arena, id)) return { error: 'กำลังประลองอยู่' };
  const mine = arena.lobby.find((p) => p.id === id);
  if (mine?.team !== team && teamCount(arena, team) >= TEAM_SIZE) return { error: 'ทีมนี้เต็มแล้ว' };
  leaveTeam(arena, id);
  leaveQueue(arena, id);
  arena.lobby.push({ id, name, ...pickOf(cls, skills), team });
  const match = startTeamIfReady(arena, now);
  return { joined: true, ...(match ? { match } : {}) };
}
// ออกจากห้องรอทุกแบบ (2v2 และเหลือคนสุดท้าย) คนหนึ่งรอได้ทีละที่
export function leaveTeam(arena, id) {
  const before = arena.lobby.length;
  arena.lobby = arena.lobby.filter((p) => p.id !== id);
  return leaveFfa(arena, id) || arena.lobby.length !== before;
}
// ---------- ห้องรอเหลือคนสุดท้าย ----------
export { ffaView };
export function joinFfa(arena, { id, name, cls, skills }) {
  if (isFighter(arena, id)) return { error: 'กำลังประลองอยู่' };
  const at = arena.ffa.findIndex((p) => p.id === id);
  if (at < 0 && arena.ffa.length >= FFA.max) return { error: 'ห้องนี้เต็มแล้ว' };
  const me = { id, name, ...pickOf(cls, skills) };
  if (at >= 0) arena.ffa[at] = me; // เปลี่ยนอาชีพหรือสกิลระหว่างรอ
  else {
    leaveTeam(arena, id);
    leaveQueue(arena, id);
    arena.ffa.push(me);
  }
  return { joined: true };
}
// npcs = [{ id, name, look, cls }] ที่จะเติมให้ครบ (duel-bot.js สร้างมา)
export function startFfa(arena, id, now, npcs = [], extra = {}) {
  if (!arena.ffa.some((p) => p.id === id)) return { error: 'เข้าร่วมก่อนแล้วค่อยเริ่ม' };
  if (arena.matches.size >= MAX_MATCHES) return { error: 'ลานเต็ม รอแมตช์อื่นจบก่อน' };
  const players = [...arena.ffa, ...npcs].slice(0, FFA.max);
  if (players.length < FFA.min) return { error: `ต้องมีอย่างน้อย ${FFA.min} คน เติม NPC ได้` };
  return { match: createMatch(arena, players, now, { teams: true, ffa: true, ...extra }) };
}
export const lobbyView = (arena) => [0, 1].map((team) => arena.lobby.filter((p) => p.team === team).map(({ id, name, cls, skills }) => ({ id, name, cls, skills })));
// ครบสองฝั่งและยังเปิดแมตช์เพิ่มได้ → เริ่ม 2v2 (ลานเต็ม = รออยู่ในห้องรอ แมตช์อื่นจบแล้วเริ่มเอง)
export function startTeamIfReady(arena, now) {
  if (arena.matches.size >= MAX_MATCHES || arena.lobby.length < TEAM_SIZE * 2) return null;
  const players = [0, 1].flatMap((team) => arena.lobby.filter((p) => p.team === team));
  return createMatch(arena, players, now, { teams: true });
}

// ---------- ท้าเฉพาะคน ----------
export const CHALLENGE_TTL_MS = 30_000;
export const DECLINE_COOLDOWN_MS = 10_000;
const pairKey = (fromId, toId) => `${fromId}>${toId}`;
// คำท้าที่ยังไม่หมดอายุจาก fromId ถึง toId (ไม่มี = null)
function openChallenge(arena, fromId, toId, now) {
  const found = arena.challenges.get(fromId);
  return found && found.to === toId && now - found.at <= CHALLENGE_TTL_MS ? found : null;
}
function dropChallenges(arena, id) {
  for (const [fromId, c] of arena.challenges) if (fromId === id || c.to === id) arena.challenges.delete(fromId);
}
// from = { id, name, cls } · คืน { sent, replaced? } / { repeat } / { match } (อีกฝ่ายท้าเราอยู่แล้ว) / { error }
export function sendChallenge(arena, from, toId, now) {
  if (from.id === toId) return { error: 'ท้าตัวเองไม่ได้' };
  if (isFighter(arena, from.id)) return { error: 'กำลังประลองอยู่' };
  if (isFighter(arena, toId)) return { error: 'อีกฝ่ายกำลังประลองอยู่' };
  if (openChallenge(arena, toId, from.id, now)) return acceptChallenge(arena, from, toId, now);
  if (openChallenge(arena, from.id, toId, now)) return { repeat: true };
  if (now < (arena.declined.get(pairKey(from.id, toId)) ?? 0)) return { error: 'อีกฝ่ายเพิ่งปฏิเสธ รอแป๊บนึงค่อยท้าใหม่' };
  const replaced = cancelChallenge(arena, from.id);
  arena.challenges.set(from.id, { from: { id: from.id, name: from.name, ...pickOf(from.cls, from.skills) }, to: toId, at: now });
  return { sent: true, ...(replaced ? { replaced } : {}) };
}
// คืนไอดีคนที่เคยถูกท้าไว้ (ไม่ได้ท้าใคร = null)
export function cancelChallenge(arena, fromId) {
  const found = arena.challenges.get(fromId);
  arena.challenges.delete(fromId);
  return found?.to ?? null;
}
// me = { id, name, cls } รับคำท้าของ fromId · ลานเต็ม = คำท้ายังอยู่ กดรับใหม่ได้
export function acceptChallenge(arena, me, fromId, now) {
  const found = openChallenge(arena, fromId, me.id, now);
  if (!found) return { error: 'คำท้านี้หมดอายุหรือถูกยกเลิกแล้ว' };
  if (isFighter(arena, me.id) || isFighter(arena, fromId)) return { error: 'มีคนลงสนามไปแล้ว' };
  if (arena.matches.size >= MAX_MATCHES) return { error: 'ลานเต็มแล้ว รอคู่อื่นจบก่อน' };
  leaveQueue(arena, me.id);
  leaveQueue(arena, fromId);
  return { match: createMatch(arena, [found.from, { id: me.id, name: me.name, cls: me.cls, skills: me.skills }], now) };
}
export function declineChallenge(arena, id, fromId, now) {
  if (!openChallenge(arena, fromId, id, now)) return false;
  arena.challenges.delete(fromId);
  arena.declined.set(pairKey(fromId, id), now + DECLINE_COOLDOWN_MS);
  return true;
}

// ---------- คนดู ----------
// กลุ่มคนดูของแมตช์ (ชื่อห้องย่อยของ socket.io) · แยกตามห้องเพราะเลขแมตช์ของแต่ละห้องเริ่มที่ 1 เหมือนกัน
export const watchRoom = (roomId, matchId) => `watch:${roomId}:${matchId}`;
// ผู้รับเหตุการณ์ในลาน = คนสู้ + คนที่กดดูแมตช์นั้น (คนอื่นในห้องไม่ได้วาดลาน จึงไม่ต้องส่ง)
export const audienceOf = (roomId, match) => [...match.order.filter((id) => !match.fighters[id].left), watchRoom(roomId, match.id)];
export function watchTarget(arena, id, matchId) {
  if (isFighter(arena, id)) return { error: 'กำลังประลองอยู่ ดูคู่อื่นไม่ได้' };
  const match = arena.matches.get(matchId);
  if (!match || match.phase === 'over') return { error: 'แมตช์นี้จบแล้ว' };
  return { match };
}

// มีคนรอครบคู่ และยังเปิดแมตช์เพิ่มได้ → จับคู่สองคนแรกในคิว
export function startIfReady(arena, now) {
  if (arena.matches.size >= MAX_MATCHES || arena.queue.length < 2) return null;
  return createMatch(arena, arena.queue.splice(0, 2), now);
}

// สร้างแมตช์จากผู้เล่น 2 คน (คนจริง หรือคน + NPC) หรือ 4 คนแบบทีม (extra.teams) · extra = ช่องเสริม เช่น look ของ NPC
export function createMatch(arena, players, now, extra = {}) {
  arena.seq += 1;
  const fighters = {};
  const map = extra.map ?? arena.fixedMap ?? (extra.ffa ? pickMap(Math.random, BIG_MAPS) : pickMap());
  const spawns = extra.ffa ? ffaSpawns(players.length, obstaclesOf(map)) : extra.teams ? TEAM_SPAWNS : SPAWNS;
  players.forEach(({ id, name, look, cls, skills, team }, side) => {
    const spawn = spawns[side];
    const { cls: kind, skills: picked } = pickOf(cls, skills);
    // weapon = อาวุธในมือ = อาชีพ (ชื่อเดียวกัน) · skillReadyAt = สกิล Q ใช้ได้อีกเมื่อไหร่
    fighters[id] = {
      id, name, side, team: extra.teams && !extra.ffa ? team : side, kills: 0, place: 0, left: false, safeUntil: 0, reviveBy: null, reviveFrom: 0, hp: hpMaxOf(kind), cls: kind, weapon: kind, skills: picked, readyAt: 0, skillReadyAt: 0, parryUntil: 0, whiffUntil: 0, leapUntil: 0, spinUntil: 0,
      ...newStatuses(),
      ...newKit(), six: {},
      combo: 0, comboUntil: 0, chargeFrom: 0, perfectUntil: 0, perfectReadyAt: 0, riposteUntil: 0,
      stamina: STAMINA.max, spentAt: 0, blocking: false, rollUntil: 0, potionReadyAt: 0, drinkUntil: 0,
      pose: { x: spawn.x, y: 0, z: spawn.z, ry: spawn.ry }, ...(look ? { look } : {}),
    };
  });
  const match = {
    id: arena.seq,
    phase: 'countdown',
    phaseAt: now,
    order: players.map((p) => p.id),
    fighters,
    weapons: [], // (เดิมมีอาวุธวางบนพื้น · ตอนนี้เลือกหลัก/รองก่อนเข้าลานแทน)
    pending: [], // ท่าที่กำลังง้าง รอถึงเวลาโดน
    shots: [], // ลูกธนู/ลูกไฟที่ลอยอยู่
    shotSeq: 0,
    field: newField(now + COUNTDOWN_MS), // กับดัก พื้นแตก ลูกแก้ว
    winner: null,
    map,
    ...extra,
  };
  match.obstacles = obstaclesOf(match.map);
  arena.matches.set(match.id, match);
  // ลงสนามแล้ว คิว ห้องรอ และคำท้าที่ค้างของคนเหล่านี้ใช้ไม่ได้
  for (const id of match.order) {
    leaveQueue(arena, id);
    leaveTeam(arena, id);
    dropChallenges(arena, id);
  }
  return match;
}

// ศัตรูที่โดนตีได้: คนละทีม · แบบทีมไม่นับคนที่ล้ม/ออกไปแล้ว · เพื่อนร่วมทีมไม่โดน
function foesOf(match, id) {
  const { team } = match.fighters[id];
  return match.order.map((other) => match.fighters[other]).filter((f) => f.team !== team && (!match.teams || f.hp > 0));
}
const standing = (match, team) => match.order.map((id) => match.fighters[id]).filter((f) => f.team === team && f.hp > 0);
const fightMs = (match) => {
  if (match.practice) return 0;
  if (match.ffa) return FFA.heatAt; // ไม่มีหมดเวลา ครบแล้วเข้าช่วงเดือด
  return match.teams ? TEAM_FIGHT_MS : FIGHT_MS;
};

// ข้อมูลที่ส่งให้หน้าเว็บ: ms ที่เหลือ (ไม่ส่งเวลา server ตรงๆ เพราะนาฬิกาแต่ละเครื่องไม่ตรงกัน)
export function publicMatch(match, now) {
  const length = { countdown: COUNTDOWN_MS, fight: fightMs(match), over: RESULT_MS }[match.phase];
  return {
    id: match.id,
    phase: match.phase,
    map: match.map,
    msLeft: Math.max(0, match.phaseAt + length - now),
    fighters: match.order.map((id) => {
      const f = match.fighters[id];
      return {
        id, name: f.name, ...(match.ffa ? { kills: f.kills, place: f.place } : {}), side: f.side, team: f.team, left: f.left, reviveBy: f.reviveBy, reviveIn: f.reviveFrom ? Math.max(0, f.reviveFrom + REVIVE.ms - now) : 0, hp: f.hp, hpMax: hpMaxOf(f.cls), status: statusLeft(f, now), cls: f.cls, weapon: f.weapon, skills: f.skills, skillIn: slotIn(f, 'q', now), rIn: slotIn(f, 'r', now), kit: publicKit(match, f, now),
        stamina: Math.round(f.stamina), blocking: f.blocking, charging: f.chargeFrom > 0, potionIn: Math.max(0, f.potionReadyAt - now), drinking: f.drinkUntil > now, pose: f.pose, ...(f.look ? { look: f.look, npc: true } : {}),
      };
    }),
    weapons: match.weapons,
    field: publicField(match, now),
    six: Object.values(match.fighters).flatMap(f => viewSix(f, now)),
    winner: match.winner,
    winnerTeam: match.winnerTeam ?? null,
    teams: Boolean(match.teams && !match.ffa),
    ffa: Boolean(match.ffa),
    practice: Boolean(match.practice),
  };
}

// ---------- ตำแหน่ง ----------
// เชื่อตำแหน่งที่เครื่องคนเล่นส่งมา แต่บีบให้อยู่ในลาน และไม่ให้ยืนในเสา
const ROOT_SLACK = 0.5;
export function setPose(match, id, raw, now = 0) {
  const f = match?.fighters[id];
  if (!f || !raw || typeof raw !== 'object') return null;
  if (match.teams && f.hp <= 0 && match.phase !== 'over') return null; // ล้มอยู่ ขยับไม่ได้
  if (f.carry && match.phase === 'fight') return null; // ถูกโซ่ลาก/มือยกอยู่ server เป็นคนพาไป
  const { ry } = raw;
  if (![raw.x, raw.z, ry].every(Number.isFinite)) return null;
  if (match.phase === 'fight' && driven(f)) {
    const ride = onStag(f);
    if (ride) {
      if (Number.isFinite(raw.steer)) ride.aim = wrapAngle(raw.steer);
      f.pose.ry = wrapAngle(ry);
    }
    return null;
  }
  if (staleAfterWarp(f, raw, now)) return null;
  // ถูกตรึง: ขยับออกจากจุดที่โดนไม่ได้ (หันได้ · เผื่อเล็กน้อยเพราะเครื่องคนโดนอยู่ล้ำหน้า server นิดนึง)
  const stuck = match.phase === 'fight' && now < f.rootUntil && f.rootAt && Math.hypot(raw.x - f.rootAt.x, raw.z - f.rootAt.z) > ROOT_SLACK;
  const { x, z } = stuck ? f.pose : raw;
  const nx = clampArena(x, halfOf(match.obstacles));
  const nz = clampArena(z, halfOf(match.obstacles));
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
// ล้มอยู่ / มึน / ยังกลิ้งไม่จบท่า / กำลังดื่มยา = ทำอย่างอื่นไม่ได้
const busy = (f, now) => Boolean(f.six?.bloodtrail?.go) || f.hp <= 0 || disabled(f, now) || now < f.rollUntil + (ROLL_MS - ROLL_IFRAME_MS) || now < f.drinkUntil || now < f.leapUntil || (now >= f.parryUntil && now < f.whiffUntil);

// ดื่มยาเติมเลือด: ไม่จำกัดขวด แต่ cd เริ่มนับทันทีที่ยกดื่ม · เลือดเข้าตอนดื่มเสร็จ (stepMatch → finishDrinks)
// เลือดเต็มแล้วไม่ให้ดื่ม (กันกดพลาดแล้วเสีย cd ฟรี) · ซ้อมก็ติด cd เหมือนกัน จะได้ซ้อมจังหวะจริง
function drink(match, f, now) {
  if (busy(f, now) || now < f.potionReadyAt || f.hp >= hpMaxOf(f.cls)) return null;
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
    f.hp = Math.min(hpMaxOf(f.cls), f.hp + POTION.heal);
    events.push({ type: 'healed', id: f.id, hp: f.hp, gain: f.hp - before });
  }
}

// โหมดลองอาวุธ: เปลี่ยนอาชีพเป็นอันไหนก็ได้ระหว่างซ้อม (Man ขอ 11-28 ลองให้ครบทุกชิ้นโดยไม่ต้องออกจากลาน)
// เปลี่ยนแล้วสกิลพร้อมใช้ทันที จะได้ลองสกิลของอาชีพใหม่เลย
export function setPracticeWeapon(match, id, kind, now, skills, events = []) {
  const f = match?.fighters[id];
  // ลานทดลองเปลี่ยนท่าได้เสมอแม้ท่าก่อนยังไม่จบ ไม่งั้นหน้าเว็บกับ server ถือคนละชุด กดท่าใหม่แล้วไม่ออก
  if (!f || !match.practice || match.phase !== 'fight' || !WEAPON_KINDS.includes(kind)) return null;
  match.pending = match.pending.filter((p) => p.by !== id);
  f.leapUntil = f.whiffUntil = f.parryUntil = f.spinUntil = f.stillUntil = 0;
  f.cls = f.weapon = kind;
  f.skills = cleanSkills(kind, skills);
  f.hp = hpMaxOf(kind); // อาชีพใหม่เลือดเต็มไม่เท่ากัน
  freeSkills(f);
  resetKit(f);
  match.field.rifts = match.field.rifts.filter((r) => r.by !== id);
  clearWonders(match, id, events);
  clearForge(match, id, events);
  clearSix(match, id, events);
  breakFlow(f);
  f.blocking = false;
  f.readyAt = Math.max(f.readyAt, now + SWAP_MS);
  return { weapon: kind };
}

// ---------- สกิล Q / R / ไม้ตาย V ----------
// กดสกิล: เช็ค cooldown แล้วตั้งให้ออกผลหลังง้าง (เหมือนท่าตี) · ry = ทิศที่เล็ง
// คืน { skill, ry, windup, ms, lunge? } ให้ทุกเครื่องเล่นท่า หรือ null ถ้ายังใช้ไม่ได้
// lunge = ระยะพุ่ง (กระแทกโล่) · ตัวคนพุ่งเองในเครื่อง (ตำแหน่งมากับ pose) · บอทให้ duel-bot.js ขยับเอง
// aim.put = เล็งจุดลงเอง ห่างกี่เมตร (ไม่ส่ง = ล็อกคู่ที่อยู่ตรงหน้าให้) · aim.own = คนเล่นเลือกทิศเอง
export function useSkill(match, id, rawRy, now, slot = 'q', aim = {}) {
  const before = new Set(match?.pending);
  const res = castSkill(match, id, rawRy, now, slot, aim);
  if (res && aim.own === true) ownAim(match, before);
  return res;
}
// เล็งเอง (เช่น ดักหน้าคู่ที่กำลังวิ่ง): ไปตามที่เล็งเป๊ะ ห้ามเบนเข้าหาคู่ให้
function ownAim(match, before) {
  for (const p of match.pending) if (!before.has(p)) p.own = true;
}
function castSkill(match, id, rawRy, now, slot, aim) {
  const f = match?.fighters[id];
  if (!f || !SLOTS.includes(slot) || match.phase !== 'fight' || busy(f, now)) return null;
  const key = keyIn(f, slot); // f.skillKey = บังคับสกิล (เทสสกิลที่พักไว้)
  const s = aimedSpec(SKILLS[key], aim.put);
  if (!s || (['leap', 'hop'].includes(s.type) && held(f, now))) return null; // ขาถูกตรึงอยู่ กระโจนไม่ได้
  const ry = Number.isFinite(rawRy) ? wrapAngle(rawRy) : f.pose.ry;
  if (s.type === 'shadow' && shadowOut(f, now)) {
    if (!canSwap(f, now)) return null;
    f.blocking = false;
    breakFlow(f);
    return swapShadow(match, f, ry, now);
  }
  if (canAgain(f, key, now)) {
    f.blocking = false;
    breakFlow(f);
    return pressAgain(match, f, ry, now);
  }
  if (canMore(f, key, now)) {
    const res = pressMore(match, f, key, ry, now, aim, foesOf(match, id).map((foe) => foe.pose));
    if (res) f.blocking = false;
    return res;
  }
  if (!slotReady(match, f, slot, now)) return null;
  if (isSix(key) || isArt(s)) return useArt(match, f, { key, s, slot, ry, now });
  spendSlot(f, slot, s, now);
  f.blocking = false;
  breakFlow(f);
  f.pose.ry = round(ry);
  const power = skillPower(f, s);
  if (s.type === 'parry') {
    f.parryUntil = now + s.window;
    f.whiffUntil = now + s.window + (s.whiff ?? 0); // ไม่มีใครตี = เสียจังหวะต่อ (สวนติดแล้วล้างให้)
    f.readyAt = Math.max(f.readyAt, f.parryUntil);
    return { skill: key, ry: round(ry), windup: 0, ms: s.window };
  }
  const windup = s.windup ?? 0;
  // ท่าที่กินเวลานาน (หมุนค้อน) ตีปกติไม่ได้จนจบท่า
  const ms = s.ticks ? windup + s.ticks * s.every : windup;
  f.readyAt = Math.max(f.readyAt, now + (s.free ? windup : ms) + (s.recover ?? SKILL_RECOVER_MS));
  if (s.type === 'leap') {
    const to = leapLanding(f.pose, ry, s, foesOf(match, id).map((foe) => foe.pose), match.obstacles);
    f.leapUntil = now + windup;
    match.pending.push({ by: id, skill: key, ry, at: now + windup, center: to, ...power });
    // คลื่นดินลูกที่สอง: วงนอกเท่านั้น คนที่โดนทุบไปแล้วจึงไม่โดนซ้ำ
    if (s.quake) {
      const { wait, ...ring } = s.quake;
      match.pending.push({ by: id, skill: key, ry, at: now + windup + wait, center: to, over: { ...ring, type: 'quake', launch: 0, knock: 0.8 } });
    }
    return { skill: key, ry: round(ry), windup, ms, x: to.x, z: to.z };
  }
  if (s.type === 'line') {
    const struck = new Set(); // ทั้งแนวโดนคนเดิมได้ครั้งเดียว
    const points = linePoints(f.pose, ry, s, match.obstacles);
    points.forEach((center, i) => match.pending.push({ by: id, skill: key, ry, at: now + windup + i * s.every, center, struck, ...power, over: { ...power.over, ...(s.tip && i === points.length - 1 ? { dmg: s.dmg + s.tip, heavy: true } : {}) } }));
    return { skill: key, ry: round(ry), windup, ms, points };
  }
  if (s.ticks) {
    if (!s.free) f.spinUntil = now + ms;
    const link = { warm: new Map() }; // ใครโดนไปแล้วกี่ที (พายุเพลิงยิ่งโดนยิ่งร้อน)
    if (s.fling) match.pending.push({ by: id, skill: key, ry, at: now + ms, aimed: true, over: { type: 'shot', look: 'star', radius: 0.3, ...s.fling } });
    if (s.nova) f.more[key] = { from: now + windup, until: now + ms };
    for (let i = 1; i <= s.ticks; i += 1) match.pending.push({ by: id, skill: key, ry, link, at: now + windup + (i - 1) * s.every, ...(i === s.ticks && s.finish ? { over: s.finish } : {}) });
  } else match.pending.push({ by: id, skill: key, ry, at: now + windup, ...power });
  // เงาซัดมีดพัดตามด้วย
  const shade = key === 'bloodfan' && mimicOf(match, f, now);
  if (shade) {
    match.pending.push({ by: id, skill: key, at: now + windup, ...shade.p });
    return { skill: key, ry: round(ry), windup, ms, mimic: shade.tell };
  }
  return { skill: key, ry: round(ry), windup, ms, ...(s.lunge ? { lunge: s.lunge } : {}) };
}

// ท่าชุดที่ 3 (รูปแบบต่างกันมาก แยกไว้ duel-arts.js) · เงื่อนไขไม่ครบ = null ไม่เสียคูลดาวน์/เกจ
function useArt(match, f, { key, s, slot, ry, now }) {
  const res = isSix(key) ? bookSix(match, f, key, ry, now, s) : castArt(match, f, key, s, ry, now, foesOf(match, f.id).map((foe) => foe.pose));
  if (!res) return null;
  spendSlot(f, slot, s, now);
  f.blocking = false;
  breakFlow(f);
  f.pose.ry = round(ry);
  f.readyAt = Math.max(f.readyAt, now + s.windup + (s.recover ?? SKILL_RECOVER_MS));
  return res;
}

// คนเล่นกดท่า: block (on = ยก/ลดการ์ด) · roll · dash
// คืน { act, on? } ให้ส่งต่อทุกเครื่องเล่นท่า หรือ null ถ้าทำไม่ได้ (สตามินาไม่พอ/กลิ้งอยู่)
// บล็อกไม่ใช้สตามินา · แดชปิดไว้ (DASH_ENABLED)
export function act(match, id, type, now, on = true) {
  const f = match?.fighters[id];
  if (!f || match.phase !== 'fight') return null;
  if (onStag(f) && (type === 'roll' || (type === 'block' && on))) return null;
  if (type === 'block') {
    const next = Boolean(on) && !busy(f, now) && now >= f.guardOffUntil; // การ์ดเพิ่งแตก ยกไม่ได้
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
  if (now < f.rootUntil) return null; // ขาถูกตรึง กลิ้งไม่ได้ (บล็อก/ตีได้)
  spend(f, cost, now);
  f.blocking = false;
  if (type === 'roll') {
    f.rollUntil = now + ROLL_IFRAME_MS;
    f.petals = null; // สไลด์ = สลัดกลีบซากุระทิ้ง
    f.burnUntil = 0; // กลิ้งกับพื้น = ดับไฟ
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
// air = หน้าเว็บบอกว่ากดตอนลอย → ถ้าอาวุธมีท่ากระโดดฟัน และตำแหน่งที่ server รู้ลอยจริง = กระโดดฟัน (ไม่ผ่านเกณฑ์ = ตีปกติ)
export function attack(match, id, rawRy, now, { air = false } = {}) {
  const f = match?.fighters[id];
  if (!f || match.phase !== 'fight' || now < f.readyAt || busy(f, now) || f.chargeFrom) return null;
  const ry = Number.isFinite(rawRy) ? wrapAngle(rawRy) : f.pose.ry;
  if (air && canPlunge(f.weapon) && f.pose.y >= PLUNGE.serverMinY && !held(f, now)) return plunge(match, f, ry, now);
  // เพิ่งบล็อกได้ = ท่าสวน: จังหวะ 1 เสมอ ง้างเร็วขึ้น ดาเมจเพิ่ม (ใช้ได้ครั้งเดียว)
  const riposte = now < f.riposteUntil;
  const step = riposte ? 0 : nextComboStep(f.weapon, f.combo, now, f.comboUntil);
  const spec = attackSpec(f.weapon, step);
  const follow = f.weapon === 'hammer' && foesOf(match, id).some(g => g.flight6?.by === id && !g.flight6.bonus);
  const windup = follow ? SKILLS.seesaw.followMs : riposte ? Math.round(spec.windup * RIPOSTE.speed) : spec.windup;
  f.riposteUntil = 0;
  f.readyAt = now + Math.round(spec.cooldown * hasteOf(f, now));
  f.combo = step;
  f.comboUntil = f.readyAt + COMBO_WINDOW;
  f.blocking = false; // ตีแล้วลดการ์ดลงเอง
  f.pose.ry = round(ry);
  match.pending.push({ by: id, kind: f.weapon, step, ry, at: now + windup, ...countCast(f), ...(riposte ? { riposte: true } : {}) });
  inkStroke(match, f, ry, now + windup, now);
  const shade = mimicOf(match, f, now);
  if (shade) match.pending.push({ by: id, kind: f.weapon, step, at: now + windup, ...shade.p });
  return { weapon: f.weapon, ry: round(ry), windup, step, ...(riposte ? { riposte: true } : {}), ...(shade ? { mimic: shade.tell } : {}) };
}

// กระโดดฟัน: จุดลงตัดสินแบบเดียวกับกระโจน (เจอคู่ในทางก่อนก็ลงตรงคู่ · ติดเสาถอยเข้ามา) · ระหว่างพุ่งลงทำอย่างอื่นไม่ได้ (leapUntil)
// คอมโบขาด
function plunge(match, f, ry, now) {
  const p = plungeSpec(f.weapon);
  const windup = plungeWindup();
  const to = leapLanding(f.pose, ry, p, foesOf(match, f.id).map((foe) => foe.pose), match.obstacles);
  breakFlow(f);
  f.blocking = false;
  f.leapUntil = now + windup;
  f.readyAt = now + plungeBusy();
  f.pose.ry = round(ry);
  match.pending.push({ by: f.id, kind: f.weapon, plunge: true, ry, at: now + windup, center: to });
  return { weapon: f.weapon, ry: round(ry), windup, step: 0, plunge: true, x: to.x, z: to.z };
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
export function charge(match, id, on, rawRy, now, own = false) {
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
  match.pending.push({ by: id, charge: key, power, ry, at: now + windup, ...(own === true ? { own } : {}), ...countCast(f) });
  const shade = mimicOf(match, f, now);
  if (shade) match.pending.push({ by: id, charge: key, power, at: now + windup, ...shade.p });
  return { charge: key, ry: round(ry), windup, power: round(power), ...(c.lunge ? { lunge: c.lunge } : {}), ...(shade ? { mimic: shade.tell } : {}) };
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
  const spec = baseSpec(p);
  // เข็มเวลา: ร่ายครั้งที่ 4 แรงขึ้น · เงาตีตาม: แรงครึ่งเดียว ปัดเงาได้แต่ตัวจริงไม่เสียหลัก
  return p.boost ? { ...spec, dmg: Math.round(spec.dmg * p.boost), ...(p.mimic ? { mimic: true } : {}) } : spec;
}
function baseSpec(p) {
  if (p.counterOn) return { key: 'parry', type: 'melee', dmg: SKILLS.parry.counter, knock: 1.2, stun: SKILLS.parry.stun, range: 2.5, arc: 360, counter: true, heavy: true };
  if (p.charge) return chargeSpec(p.charge, p.power ?? 1);
  if (p.plunge) return plungeSpec(p.kind);
  if (p.skill) return { key: p.skill, ...SKILLS[p.skill], ...p.over, ...p.link }; // over = ค่าเฉพาะจังหวะ/ประจุ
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

// สวนกลับติด: ท่าประชิด = คนตีชะงักทันที แล้วโดนฟันสวนตามหลังนิดเดียว (เห็นเป็นจังหวะสวน ไม่ใช่เลือดหายเฉยๆ)
// ลูกยิง = ตีกลับไปหาคนยิง (moveShots เป็นคนกลับทิศ ดูจากค่าที่ match.reflect)
function counterBack(match, by, target, spec, events, now) {
  const p = SKILLS.parry;
  target.parryUntil = 0;
  target.whiffUntil = 0;
  target.readyAt = now + p.delay + 100;
  fill(target, p.gain);
  const attacker = match.fighters[by];
  const shot = spec.type === 'shot';
  const near = attacker && !shot && Math.hypot(attacker.pose.x - target.pose.x, attacker.pose.z - target.pose.z) < 4.2;
  events.push({ type: 'parry', by, target: target.id, counter: Boolean(near), reflect: shot, delay: p.delay, step: p.step });
  if (!near) return;
  applyStatuses(attacker, { stun: p.delay + 60 }, false, now, true);
  breakFlow(attacker);
  match.pending.push({ by: target.id, counterOn: by, ry: Math.atan2(attacker.pose.x - target.pose.x, attacker.pose.z - target.pose.z), at: now + p.delay });
}

// คืนผลของครั้งนี้: 'hit' | 'blocked' | 'dodge' | 'parry' (ท่าที่ต้องเกี่ยว/คว้าติดก่อนใช้ตัดสินช่วงถัดไป)
function applyHit(match, by, target, rawSpec, from, events, now) {
  // ช่วงต้นของการกลิ้ง หรือเพิ่งถูกชุบ = อมตะ
  if (!rawSpec.payment && (now < target.rollUntil || now < target.safeUntil)) {
    events.push({ type: 'dodge', by, target: target.id });
    return 'dodge';
  }
  // นักดาบตั้งท่าสวนกลับอยู่ (กับดักใต้เท้ารับไม่ได้) · ใช้ได้ครั้งเดียวต่อการตั้งท่า
  if (!rawSpec.payment && !rawSpec.counter && !rawSpec.unblockable && now < target.parryUntil) {
    counterBack(match, by, target, rawSpec, events, now);
    return 'parry';
  }
  const spec = rawSpec.fixedSix ? rawSpec : sharpen(match, by, target, rawSpec, from, now);
  let dmg = match.ffa ? Math.round(spec.dmg * FFA.hurt[spec.type === 'shot' ? 'far' : 'near'] * (FFA.guard[target.cls] ?? 1)) : spec.dmg;
  if (spec.fixedSix) dmg = spec.payment ? spec.dmg : Math.min(spec.dmg, dmg);
  const full = dmg; // ก่อนหักบล็อก
  let knock = spec.knock;
  let blocked = false;
  let perfect = false;
  let stagger = 0;
  const guarded = !spec.payment && !spec.unblockable && guarding(target, from);
  // ยกการ์ดอยู่แต่โดนจากข้าง/หลัง = บอกหน้าเว็บ ให้ขึ้น "กันไม่ทัน!" (คนเล่นจะได้ไม่งงว่าทำไมการ์ดไม่ช่วย)
  const guardMiss = !spec.payment && !guarded && !spec.unblockable && target.blocking;
  if (guarded && now < target.perfectUntil) {
    // ปัดจังหวะพอดี: ไม่เสียเลือด ไม่กระเด็น ไม่เสียสตามินา (ชนะทุกท่า แม้ท่าทะลุบล็อก เพราะต้องใช้ฝีมือ)
    // คนตีระยะประชิดเสียหลัก มึน + คอมโบขาด · ลูกยิงแค่ปัดทิ้ง เพราะคนยิงอยู่ไกล
    dmg = 0;
    knock = 0;
    blocked = perfect = true;
    target.riposteUntil = now + RIPOSTE.window;
    // ปัดติด = ยกการ์ดใหม่ได้ช่วงปัดทันที (ไม่ต้องรอ rearm) · ไม่งั้นโดนดาบ/มีดตีรัวทุก 0.6 วิ จะปัดได้แค่ครั้งแรก (จำลอง 11-29)
    target.perfectReadyAt = 0;
    const attacker = match.fighters[by];
    if (attacker && spec.type !== 'shot' && !spec.mimic) {
      stagger = spec.stagger ?? PERFECT_BLOCK.stun; // ปัดกระโดดฟันได้ = เสียหลักนานกว่า
      applyStatuses(attacker, { stun: stagger }, false, now, true);
      breakFlow(attacker);
    }
  } else if (guarded) {
    target.riposteUntil = now + RIPOSTE.window; // บล็อกธรรมดาก็ได้สิทธิ์สวน
    const shield = WEAPONS[target.weapon];
    const wallCost = Math.round(SHIELD.cost * (1 + 2 * (spec.pierce ?? 0)));
    if (shield.wall && target.stamina >= wallCost) {
      // โล่ใหญ่ + สตามินาพอ = รับได้เกือบหมด เหลือแค่ chip
      spend(target, wallCost, now);
      dmg = Math.min(dmg, SHIELD.chip);
    } else dmg -= Math.round(dmg * shield.guard * (1 - (spec.pierce ?? 0)));
    knock = spec.blockKnock ?? knock * 0.35; // กระโดดฟัน: กันได้แต่กระเด็นไกล (แบบ ก)
    blocked = true;
  }
  if (spec.nonLethal) dmg = Math.max(0, Math.min(dmg, target.hp - 1));
  const beforeDebt = dmg;
  if (!spec.payment) dmg = deferDamage(target, by, dmg, now);
  target.hp = Math.max(0, target.hp - dmg);
  // มึน: บล็อกได้ = ไม่มึน (ยกการ์ดรับกระแทกโล่ทันก็ไม่เสียจังหวะ) · ช้า: โดนแม้บล็อก (น้ำแข็ง/มีดเฉี่ยวก็ยังช้า)
  if (!blocked && !spec.payment) breakFlow(target);
  // โดนตีระหว่างดื่มยา = ยาหก ไม่ได้เลือด (Man 11-29) · cd ยังนับต่อ กันกดดื่มซ้ำทันทีกลางวงตี
  const spilled = !spec.payment && !blocked && target.drinkPending;
  if (spilled) {
    target.drinkPending = false;
    target.drinkUntil = 0;
  }
  const got = applyStatuses(target, spec, blocked, now, Boolean(spec.counter));
  // ปลดท่าที่ง้างอยู่กลางอากาศ (กระโจน) เมื่อโดนทำให้ขยับไม่ได้
  if (got.stun || got.launch || got.root) {
    target.leapUntil = 0;
    match.pending = match.pending.filter((p) => p.by !== target.id || (specOf(p).type !== 'leap' && !p.plunge)); // ร่วงลงเฉยๆ ไม่ฟัน
  }
  if (got.root) knock = 0;
  if (!blocked && spec.tire && spec.heavy) target.stamina = Math.max(0, target.stamina - spec.tire); // หยุดเวลา: หมดแรง
  if (match.teams) stopRevivesBy(match, target.id, events); // คนชุบโดนตี (แม้บล็อกได้) = นับใหม่
  const downed = match.teams && target.hp === 0;
  events.push({
    type: 'hit', by, target: target.id, weapon: spec.key, dmg, blocked, hp: target.hp, stamina: Math.round(target.stamina),
    ...got, ...(spec.counter ? { counter: true } : {}), ...(spec.heavy ? { heavy: true } : {}), ...(spec.backstab ? { backstab: true } : {}), ...(spilled ? { spilled: true } : {}),
    ...(downed ? { down: true } : {}), ...(blocked ? { raw: full } : {}), ...(perfect ? { perfect: true } : {}), ...(stagger ? { stagger } : {}), ...(spec.riposte ? { riposte: true } : {}),
    ...(guardMiss ? { guardMiss: true } : {}), ...(spec.type === 'plunge' ? { plunge: true } : {}), ...(spec.executed ? { executed: true } : {}), ...(spec.exposed ? { exposed: true } : {}),
    ...(beforeDebt > dmg ? { deferred: beforeDebt - dmg } : {}),
    ...knockbackOf(from, target.pose, knock),
  });
  const result = blocked ? 'blocked' : 'hit';
  if (!spec.payment && !spec.indirect) {
    afterHit(match, by, target, spec, { dmg, blocked, perfect }, now, events);
    reward(match, by, target, spec, { dmg, blocked }, now, events);
    if (!blocked && beforeDebt > 0 && target.hp) landedSix({ match, now, events }, match.fighters[by], target, spec, from);
  }
  if (target.hp > 0) return result;
  if (match.teams) {
    outOfFight(match, target, by, 'ko', events, now);
    return result;
  }
  // โหมดลองอาวุธ: หุ่นเลือดหมดแล้วฟื้นเต็ม ไม่จบแมตช์
  if (match.practice) {
    clearSix(match, target.id, events);
    target.hp = hpMaxOf(target.cls);
    clearStatuses(target);
    events.push({ type: 'state' });
  } else finish(match, match.order.find((id) => id !== target.id), 'ko', events);
  return result;
}

function finish(match, winnerId, reason, events, now = match.phaseAt) {
  if (match.phase === 'over') return;
  clearSix(match, null, events);
  match.phase = 'over';
  match.phaseAt = now;
  match.winner = winnerId ? match.fighters[winnerId].name : null;
  match.winnerId = winnerId;
  events.push({ type: 'end', winner: match.winner, winnerId, reason });
}

// ---------- 2v2: ล้ม / ชุบ / จบแบบทีม ----------
// ล้ม: ท่าที่ง้างค้างและสถานะทุกอย่างหายหมด (ลูกที่ยิงออกไปแล้วยังบินต่อ)
function knockDown(match, f) {
  breakFlow(f);
  f.pose = { ...f.pose, y: 0 }; // ล้มตอนกำลังกระเด็นลอย: หลังจากนี้ไม่รับตำแหน่งใหม่ จึงต้องวางลงพื้นเอง
  clearStatuses(f);
  Object.assign(f, { blocking: false, drinkPending: false, drinkUntil: 0, spinUntil: 0, parryUntil: 0, whiffUntil: 0, leapUntil: 0, rollUntil: 0, reviveBy: null, reviveFrom: 0, shadow: null, stillUntil: 0, again: null, more: {}, carry: null, mark: null, petals: null, doomed: null, moonHarvestAt: 0 });
  match.pending = match.pending.filter((p) => p.by !== f.id);
}
// ล้มแล้ว: 2v2 รอเพื่อนชุบ ทีมไม่เหลือใคร = อีกทีมชนะ · เหลือคนสุดท้าย = ตกรอบเลย
function outOfFight(match, f, by, reason, events, now) {
  clearSix(match, f.id, events);
  knockDown(match, f);
  if (match.ffa) {
    const winner = fellOut(match, f, by, events);
    if (winner) finishTeam(match, match.fighters[winner].team, reason, events, now);
  } else if (!standing(match, f.team).length) finishTeam(match, 1 - f.team, reason, events, now);
}
function stopRevive(f, events) {
  if (!f.reviveBy) return;
  f.reviveBy = null;
  f.reviveFrom = 0;
  events.push({ type: 'revive', id: f.id, by: null });
}
function stopRevivesBy(match, rescuerId, events) {
  for (const f of Object.values(match.fighters)) if (f.reviveBy === rescuerId) stopRevive(f, events);
}
// ชุบได้เมื่อ: เพื่อนร่วมทีมยังยืน อยู่ในระยะ และไม่ได้ออกท่า/บล็อก/ชาร์จ/กลิ้ง/ดื่มยา/มึน
function canRevive(f, down, now) {
  return f.team === down.team && now >= f.readyAt && now >= f.parryUntil && !busy(f, now) && !f.blocking && !f.chargeFrom
    && Math.hypot(f.pose.x - down.pose.x, f.pose.z - down.pose.z) <= REVIVE.range;
}
function stepRevives(match, now, events) {
  const all = Object.values(match.fighters);
  for (const down of all) {
    if (down.hp > 0 || down.left) continue;
    const rescuer = all.find((f) => canRevive(f, down, now));
    if (!rescuer) {
      stopRevive(down, events);
      continue;
    }
    if (down.reviveBy !== rescuer.id) {
      down.reviveBy = rescuer.id;
      down.reviveFrom = now;
      events.push({ type: 'revive', id: down.id, by: rescuer.id, ms: REVIVE.ms });
    }
    if (now - down.reviveFrom < REVIVE.ms) continue;
    Object.assign(down, { hp: REVIVE.hp, safeUntil: now + REVIVE.safeMs, reviveBy: null, reviveFrom: 0 });
    events.push({ type: 'revived', id: down.id, by: rescuer.id, hp: down.hp });
  }
}
// เลือดเหลือกี่ส่วนของเต็ม (อาชีพเลือดเต็มไม่เท่ากัน เทียบเลขตรงๆ ไม่แฟร์)
const hpRatio = (f) => f.hp / hpMaxOf(f.cls);
// team = ทีมที่ชนะ (null = เสมอ) · คนที่ออกกลางคันไม่นับเป็นผู้ชนะ
function finishTeam(match, team, reason, events, now = match.phaseAt) {
  if (match.phase === 'over') return;
  const winners = match.order.filter((id) => match.fighters[id].team === team && !match.fighters[id].left);
  clearSix(match, null, events);
  match.phase = 'over';
  match.phaseAt = now;
  match.winnerTeam = team;
  match.winnerId = winners.find((id) => match.fighters[id].hp > 0) ?? winners[0] ?? null;
  match.winner = winners.length ? winners.map((id) => match.fighters[id].name).join(' และ ') : null;
  events.push({ type: 'end', winner: match.winner, winnerId: match.winnerId, winnerTeam: team, winners, reason });
}
// หมดเวลาแบบทีม: คนยืนมากกว่าชนะ · เท่ากันดูเลือดรวม · เท่ากันอีก = เสมอ
function teamOnTime(match) {
  const score = [0, 1].map((team) => {
    const up = standing(match, team);
    return [up.length, up.reduce((sum, f) => sum + hpRatio(f), 0)];
  });
  const diff = score[0][0] - score[1][0] || score[0][1] - score[1][1];
  if (!diff) return null;
  return diff > 0 ? 0 : 1;
}

function sixContext(match, events, now) {
  return { match, events, now, hit: hitter(match, events, now),
    shoot: (p, at) => spawnShot(match, p, at, now, events) };
}
function resolvePending(match, now, events) {
  const ctx = sixContext(match, events, now);
  const due = match.pending.filter((p) => p.at <= now);
  match.pending = match.pending.filter((p) => p.at > now);
  for (const p of due) {
    if (match.phase !== 'fight') break;
    const attacker = match.fighters[p.by];
    if (match.teams && attacker.hp <= 0) continue; // ล้มไปก่อนท่าจะออก (เช่น โดนสวนกลับใน tick เดียวกัน)
    if (p.six) {
      beginSix(ctx, attacker, p);
      continue;
    }
    if (resolveArt(match, p, attacker, now, events)) continue;
    if (resolveForge(match, p, attacker, now, events, hitter(match, events, now))) continue;
    const spec = specOf(p);
    if (resolveWonder(match, p, attacker, now, events, hitter(match, events, now), spec)) continue;
    if (p.scatter) {
      for (const one of p.scatter) spawnShot(match, { by: p.by, skill: p.skill, over: one.over, born: now }, one, now, events);
      continue;
    }
    if (p.counterOn) {
      const foe = match.fighters[p.counterOn];
      if (foe.hp > 0) applyHit(match, p.by, foe, spec, attacker.pose, events, now);
      continue;
    }
    if (spec.type === 'trap') {
      placeTrap(match, attacker, now, events);
      continue;
    }
    if (spec.type === 'leap') {
      attacker.leapUntil = 0;
      attacker.pose = { ...attacker.pose, ...p.center, y: 0 };
      if (spec.crack) addCrack(match, p.by, p.center.x, p.center.z, spec.radius, spec.crack, now, events);
      if (spec.chase) chaseBolt(match, p.by, spec, p.center, foesOf(match, p.by), now, events);
    }
    if (p.plunge) {
      // กระโดดฟันถึงพื้น: วางตัวที่จุดลง (หน้าเว็บพุ่งไปเองแล้ว ส่งตำแหน่งตามมาทีหลัง) · ไม่มีพื้นแตก
      attacker.leapUntil = 0;
      attacker.pose = { ...attacker.pose, ...p.center, y: 0 };
    }
    // คนจริง: ชดเชยหน่วง (หันตามเป้าเท่าที่จำกัด) · ค้อนทุบไม่หันตาม เพราะพื้นร้าวที่เตือนไว้ต้องตรงกับที่ทุบจริง
    if (!isBot(p.by) && !p.own && (spec.type === 'shot' || spec.type === 'melee')) p.ry = assistAim(attacker, foesOf(match, p.by), p.ry, spec, now);
    if (spec.type === 'shot') {
      // ยิงกระจาย = หลายลูกแผ่เป็นพัดรอบทิศที่เล็ง · ลูกปกติ count ไม่มี = 1 ลูก
      const count = spec.count ?? 1;
      const aim = p.aimed ? nearestRy(match, attacker, p.ry) : p.ry;
      for (let i = 0; i < count; i += 1) {
        const ry = aim + (i - (count - 1) / 2) * (spec.spread ?? 0);
        const { fx, fz } = facingOf(ry);
        const from = p.mimic ? { ...p.center, y: 0 } : attacker.pose;
        const origin = { x: from.x + fx * 0.5, y: from.y + SHOT_HEIGHT, z: from.z + fz * 0.5, ry };
        recordShot(attacker, p, spec, ry, origin, now);
        spawnShot(match, { ...p, born: p.at }, origin, now, events);
      }
      continue;
    }
    // ท่าวง/ประชิดโดนศัตรูทุกคนที่อยู่ในระยะ
    for (const target of foesOf(match, p.by)) {
      if (match.phase !== 'fight' || (match.teams && attacker.hp <= 0)) break;
      strikeArea(match, p, spec, attacker, target, events, now);
    }
    if (match.phase === 'fight') propSwing(ctx, attacker, p, at => touches(p, spec,
      p.center ? { ...p.center, y: 0 } : attacker.pose, { ...at, y: 0 }));
    if (p.kind && !p.mimic && match.phase === 'fight') hitWall(match, attacker, spec, now, events);
    if (match.phase === 'fight') swingOnJelly(match, p.by, now, events, (at) => touches(p, spec, p.center ? { ...p.center, y: 0 } : { ...attacker.pose, y: 0 }, at));
  }
}
const hitter = (match, events, now) => (by, target, spec, from) => applyHit(match, by, target, spec, from, events, now);
// หันหาคู่ที่ใกล้ที่สุด (ดาวที่พุ่งออกตอนวงดาวหมดเวลา)
function nearestRy(match, f, ry) {
  const far = (one) => Math.hypot(one.pose.x - f.pose.x, one.pose.z - f.pose.z);
  const foe = foesOf(match, f.id).sort((a, b) => far(a) - far(b))[0];
  return foe ? Math.atan2(foe.pose.x - f.pose.x, foe.pose.z - f.pose.z) : ry;
}
// ปล่อยลูกหนึ่งลูกจากจุด at · look = หน้าตาลูก (ธนู/มีด/ลูกไฟ) · ลูกจากสกิลใช้ค่าของสกิล (spec) ตอนโดน ไม่ใช่ค่าอาวุธ
function spawnShot(match, p, at, now, events) {
  const spec = specOf(p);
  const { fx, fz } = facingOf(at.ry);
  match.shotSeq += 1;
  const shot = {
    ...(p.echo6 !== undefined ? { echo6: p.echo6 } : {}),
    id: match.shotSeq, by: p.by, kind: p.kind ?? null, skill: p.skill ?? null, charge: p.charge ?? null, power: p.power, ...(p.boost ? { boost: p.boost } : {}), ...(p.over ? { over: p.over } : {}), ...(p.riposte ? { riposte: true } : {}), look: spec.look ?? p.kind, born: p.born,
    x: at.x, y: at.y ?? SHOT_HEIGHT, z: at.z, vx: fx * spec.speed, vz: fz * spec.speed,
  };
  match.shots.push(shot);
  events.push({ type: 'shot', id: shot.id, by: p.by, kind: shot.look, x: round(shot.x), y: round(shot.y), z: round(shot.z), vx: round(shot.vx), vz: round(shot.vz), life: spec.life, ...(spec.size ? { size: spec.size } : {}) });
  return shot;
}

// คนจริงตี: โดนถ้าตำแหน่งคู่ตอนนี้ หรือที่เพิ่งผ่านไปในจอคนตี อยู่ในท่า · บอทดูแค่ตอนนี้
function strikeArea(match, p, spec, attacker, target, events, now) {
  const human = !isBot(p.by);
  const reach = human ? withGrace(spec) : spec;
  const poses = human ? seenPoses(target, now) : [target.pose];
  if (p.struck?.has(target.id)) return;
  if (!poses.some((pose) => touches(p, reach, p.center ? { ...p.center, y: 0 } : attacker.pose, pose))) return;
  p.struck?.add(target.id);
  strike(match, p, spec, attacker, target, events, now);
}

// ท่าชุดที่ 3 ที่โดนเป็นวงรอบจุด (p.center)
const AREAS = ['burst', 'area', 'path'];
function touches(p, spec, from, to) {
  if (spec.side) {
    // กรงเล็บของราตรีอสูรกวาดทีละฝั่ง ยืนคร่อมกลางยังโดน
    const { side } = localOf(from, p.ry, to);
    if (side * spec.side < -BODY_RADIUS) return false;
  }
  if (spec.type === 'chess') {
    const cell = chessCell({ ...from, ry: p.ry, cell: spec.cell }, to);
    return onBoard(cell) && chessHits(spec.piece.kind, cell.x - spec.piece.x, cell.z - spec.piece.z) && to.y <= 1.3;
  }
  if (spec.type === 'wall') {
    const at = localOf(from, p.ry, to);
    return Math.abs(at.side) <= spec.half + BODY_RADIUS && Math.abs(at.along) <= spec.thick + BODY_RADIUS + 0.2 && to.y <= SLAM_DODGE_Y;
  }
  if (spec.type === 'band') {
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    return d >= spec.inner - BODY_RADIUS && d <= spec.outer + BODY_RADIUS && to.y <= 1.3;
  }
  if (spec.type === 'loom' && to.y > SLAM_DODGE_Y) return false; // กระโดดข้ามด้ายได้
  if (spec.type === 'quake') {
    const d = Math.hypot(to.x - from.x, to.z - from.z);
    return d > spec.inner && d <= spec.outer + BODY_RADIUS && to.y <= SLAM_DODGE_Y;
  }
  if (AREAS.includes(spec.type)) return Math.hypot(to.x - from.x, to.z - from.z) <= spec.radius + BODY_RADIUS && to.y - from.y <= 1.3;
  if (spec.type === 'strip' || spec.type === 'loom' || spec.type === 'ink') {
    const { fx, fz } = facingOf(p.ry);
    const along = (to.x - from.x) * fx + (to.z - from.z) * fz;
    const side = Math.abs((to.x - from.x) * fz - (to.z - from.z) * fx);
    return along >= -BODY_RADIUS && along <= spec.length + BODY_RADIUS && side <= spec.radius + BODY_RADIUS && to.y - from.y <= 1.3;
  }
  if (spec.type === 'around' || spec.type === 'leap' || spec.type === 'line' || spec.type === 'plunge') {
    // รอบตัวเป็นวง (หมุนค้อน/วงน้ำแข็ง): อยู่ในรัศมี + ความสูงพอๆ กัน · กระโดดข้ามไม่ได้เพราะไม่ใช่ทุบพื้น
    // ground = ทุบแผ่นดิน: กระโดดลอยพ้นพื้นทันก็รอด (เหมือนค้อนทุบปกติ)
    const dodged = spec.ground && to.y - from.y > SLAM_DODGE_Y;
    return !dodged && Math.hypot(to.x - from.x, to.z - from.z) <= spec.radius + BODY_RADIUS && Math.abs(to.y - from.y) <= 1.3;
  }
  return (spec.type === 'slam' ? slamHits : meleeHits)(from, to, p.ry, spec);
}

function strike(match, p, spec, attacker, target, events, now) {
  // แทงหลัง: อยู่ข้างหลังคู่ = ดาเมจคูณ back
  // หลุมดำ: อยู่ครึ่งนอกของวงโดนแค่ส่วนเดียว (หนีออกขอบแล้วได้ผล)
  if (target.flight6?.by === attacker.id && p.kind && attacker.weapon === 'hammer') return;
  const rim = spec.edge && p.center && Math.hypot(target.pose.x - p.center.x, target.pose.z - p.center.z) > spec.radius / 2;
  if (rim) {
    applyHit(match, p.by, target, { ...spec, dmg: Math.round(spec.dmg * spec.edge) }, p.center, events, now);
    return;
  }
  const hitSpec = spec.back && behind(target.pose, attacker.pose) ? { ...spec, dmg: Math.round(spec.dmg * spec.back), backstab: true, bleed: BACKSTAB_BLEED } : spec;
  applyHit(match, p.by, target, hitSpec, p.center ?? attacker.pose, events, now);
}

const shotSpec = (shot) => {
  const spec = specOf(shot);
  return shot.mult ? { ...spec, dmg: Math.round(spec.dmg * shot.mult) } : spec;
};
// ลูกที่ถูกตีกลับ: ลูกใหม่วิ่งเร็วขึ้นไปหาคนยิง นับเป็นของคนตีกลับ ดาเมจเหลือ reflect ส่วน
function reflectShot(match, shot, target, now, events, spec) {
  const shooter = match.fighters[shot.by];
  const dx = shooter.pose.x - target.pose.x;
  const dz = shooter.pose.z - target.pose.z;
  const d = Math.hypot(dx, dz) || 1;
  const speed = spec.speed * 1.15;
  match.shotSeq += 1;
  const back = { ...shot, id: match.shotSeq, by: target.id, mult: (shot.mult ?? 1) * SKILLS.parry.reflect, born: now, x: target.pose.x + (dx / d) * 0.6, z: target.pose.z + (dz / d) * 0.6, vx: (dx / d) * speed, vz: (dz / d) * speed };
  events.push({ type: 'shot', id: back.id, by: back.by, kind: back.look, x: round(back.x), y: round(back.y), z: round(back.z), vx: round(back.vx), vz: round(back.vz), life: spec.life, reflected: true, ...(spec.size ? { size: spec.size } : {}) });
  return back;
}
const SHOT_STEP = 0.2; // เดินลูกทีละไม่เกิน 0.2 m ต่อการเช็ค (ลูกเร็วไม่ทะลุตัว/เสา)

function moveShots(match, dt, now, events) {
  const alive = [];
  const ctx = sixContext(match, events, now);
  const props = Object.values(match.fighters).some(f => f.six.stillair || f.six.timeloop);
  for (const shot of match.shots) {
    const replay = match.fighters[shot.by]?.six.timeloop;
    if (shot.echo6 !== undefined && shot.echo6 !== replay?.born) {
      events.push({ type: 'shotEnd', id: shot.id, x: shot.x, z: shot.z, why: 'away' });
      continue;
    }
    const weapon = shotSpec(shot);
    const steps = Math.max(1, Math.ceil((weapon.speed * dt) / SHOT_STEP));
    let gone = null;
    const half = halfOf(match.obstacles);
    for (let i = 0; i < steps && !gone; i += 1) {
      shot.x += (shot.vx * dt) / steps;
      shot.z += (shot.vz * dt) / steps;
      if (props && propShot(ctx, shot, p => shotHits(shot, { ...p, y: 0 }, weapon.radius))) {
        gone = 'hit';
        break;
      }
      const target = match.phase === 'fight' && foesOf(match, shot.by).find((f) => shotHits(shot, f.pose, weapon.radius));
      if (target) {
        const parried = now < target.parryUntil && now >= target.rollUntil && now >= target.safeUntil;
        const echo = shot.echo6 !== undefined;
        const paid = echo ? replay.spent.get(target.id) ?? 0 : 0;
        if (echo && paid >= SKILLS.timeloop.max) { gone = 'hit'; break; }
        const damage = echo ? Math.min(SKILLS.timeloop.max - paid, weapon.dmg) : weapon.dmg;
        const got = applyHit(match, shot.by, target, { ...weapon, dmg: damage, born: shot.born }, { x: shot.x - shot.vx, z: shot.z - shot.vz }, events, now);
        if (echo && (got === 'hit' || got === 'blocked')) replay.spent.set(target.id, paid + damage);
        if (weapon.drag) chainLanded(match, shot, target, got, now, events);
        gone = parried ? 'reflect' : 'hit';
        if (parried) alive.push(reflectShot(match, shot, target, now, events, weapon));
      } else if (swallowed(match, shot, now)) gone = 'swallow';
      else if (shotOnJelly(match, shot, weapon.radius, now, events)) gone = 'hit';
      else if (inPillar(shot.x, shot.z, weapon.radius * 0.4, match.obstacles)) {
        const back = bounceOffWall(match, shot, weapon.radius, now, events);
        gone = back ? 'reflect' : 'pillar';
        if (back) {
          alive.push(back);
          events.push({ type: 'shot', id: back.id, by: back.by, kind: back.look, x: round(back.x), y: round(back.y), z: round(back.z), vx: round(back.vx), vz: round(back.vz), life: weapon.life, reflected: true, ...(weapon.size ? { size: weapon.size } : {}) });
        }
      }
      else if (weapon.bounce && (Math.abs(shot.x) > half || Math.abs(shot.z) > half)) gone = 'edge';
      else if (Math.abs(shot.x) > half + 1 || Math.abs(shot.z) > half + 1 || now - shot.born > weapon.life * 1000) gone = 'away';
    }
    if (gone) events.push({ type: 'shotEnd', id: shot.id, x: round(shot.x), z: round(shot.z), why: gone });
    else alive.push(shot);
    if (gone && gone !== 'reflect' && weapon.pull) openPull(match, shot.by, shot, weapon.pull, shot.skill, now, events, { dir: Math.atan2(shot.vx, shot.vz) });
    if (gone && match.phase === 'fight') {
      const before = match.shots;
      match.shots = alive; // ลูกที่แตก/เด้งออกมาเริ่มบินใน tick ถัดไป
      for (const next of afterShot(shot, weapon, gone, match.obstacles)) spawnShot(match, { ...shot, born: now, over: { ...shot.over, ...next.over } }, { ...next, y: shot.y }, now, events);
      match.shots = before;
    }
  }
  match.shots = alive;
}

// เรียกทุก ~50 ms: เดินทุกแมตช์ในห้อง · คืนรายการเหตุการณ์ (ทุกอันมี matchId)
export function stepDuel(arena, now, dt = 0.05) {
  const events = [];
  for (const match of [...arena.matches.values()]) events.push(...tagged(match, stepMatch(arena, match, now, dt)));
  // แมตช์ปิดไปแล้ว → คนที่รอคิวได้ลงต่อ
  let next;
  while ((next = startIfReady(arena, now) ?? startTeamIfReady(arena, now))) events.push({ type: 'start', match: next, matchId: next.id });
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
    for (const f of Object.values(match.fighters)) recordTrail(f, now);
    regen(match, now, dt);
    finishDrinks(match, now, events);
    stepArts(match, now, dt);
    stepWonders(match, now, dt, events, hitter(match, events, now));
    stepForge(match, now, dt, events, hitter(match, events, now));
    stepTraits(match, now, events);
    stepSix(sixContext(match, events, now), dt);
    resolvePending(match, now, events);
    moveShots(match, dt, now, events);
    stepDots(match, now, events, deferDamage);
    drinkDots(match, now, events);
    stepField(match, now, events, hitter(match, events, now));
    if (match.ffa) {
      if (isBigMap(match.map)) stepStorm(match, now, events, (f) => outOfFight(match, f, null, 'ko', events, now));
      stepHeat(match, now, events, (f) => outOfFight(match, f, null, 'ko', events, now));
    } else if (match.teams && match.phase === 'fight') stepRevives(match, now, events);
    if (match.phase === 'fight' && !match.practice && !match.ffa && now - match.phaseAt >= fightMs(match)) finishOnTime(match, events, now);
  }
  if (match.phase === 'fight') {
    pushStatusChanges(match, now, events);
    pushKitChanges(match, now, events);
    sendSix(match, now, events);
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

function finishOnTime(match, events, now) {
  if (match.teams) {
    finishTeam(match, teamOnTime(match), 'time', events, now);
    return;
  }
  const [a, b] = match.order.map((id) => match.fighters[id]);
  finish(match, hpRatio(a) === hpRatio(b) ? null : (hpRatio(a) > hpRatio(b) ? a : b).id, 'time', events, now);
}

// นับชนะติดกัน (มงกุฎ + สิทธิ์แชมป์): ชนะคนจริง +1 · **แพ้ = กลับเป็น 0 มงกุฎหายหมด** (Man ขอ 11-28) · เสมอไม่เปลี่ยน
// นับเฉพาะคนจริงสู้คนจริง (Man 11-29: แชมป์ต้องมาจากสู้กับคน) → แมตช์ NPC / โหมดลองอาวุธ (หุ่น) ไม่นับทั้งชนะและแพ้
function recordWin(arena, match) {
  if (!match.winner || match.practice || match.botId || match.brains) return;
  const fighters = match.order.map((id) => match.fighters[id]);
  // 2v2: ทีมชนะได้แต้มทั้งคู่ · คนแพ้และคนที่ออกกลางคันเริ่มนับใหม่
  const won = (f) => (match.teams ? f.team === match.winnerTeam && !f.left : f.id === match.winnerId);
  for (const f of fighters) if (!won(f)) arena.wins.delete(f.name);
  for (const f of fighters) if (won(f)) arena.wins.set(f.name, (arena.wins.get(f.name) ?? 0) + 1);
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
  leaveTeam(arena, id);
  dropChallenges(arena, id);
  const match = matchOf(arena, id);
  if (!match || match.phase === 'over') return [];
  const events = [];
  if (match.teams) leaveMatch(arena, match, match.fighters[id], events, now);
  else finish(match, foesOf(match, id)[0].id, 'left', events, now);
  if (match.phase === 'over') recordWin(arena, match);
  return tagged(match, events);
}

// 2v2 ออกกลางคัน: ตัวนั้นหายจากเกม เพื่อนสู้ต่อ · ทีมไม่เหลือคนยืน = อีกทีมชนะ
function leaveMatch(arena, match, f, events, now) {
  const stood = f.hp > 0;
  f.hp = 0;
  f.left = true;
  arena.wins.delete(f.name);
  stopRevivesBy(match, f.id, events);
  events.push({ type: 'left', id: f.id });
  // ตกรอบไปแล้วกดออก = แค่กลับลานฟังเพลง ไม่นับอันดับซ้ำ
  if (match.ffa && !stood) return;
  outOfFight(match, f, null, 'left', events, now);
}
