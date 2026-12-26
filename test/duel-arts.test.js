// สกิลชุดที่ 3 + เกจไม้ตาย + กลไกประจำอาชีพ (server/duel-arts.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attack, createArena, joinQueue, publicMatch, setPose, stepDuel, useSkill } from '../server/duel.js';
import { CLASS_KINDS, COUNTDOWN_MS, GAUGE, hpMaxOf, PASSIVES, SKILLS, SKILLS_OFF, SLOTS, skillAt, slotsOf, throwPoint } from '../public/arena-rules.js';

const TICK = 50;
// A ที่ (0,0) หันไป +z · B ห่างไปข้างหน้า gap
function duel(clsA, { clsB = 'sword', gap = 1.5 } = {}) {
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, clsA);
  joinQueue(arena, 'b', 'B', 0, clsB);
  stepDuel(arena, COUNTDOWN_MS);
  const { match } = arena;
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: gap, ry: Math.PI });
  return { arena, match, t: COUNTDOWN_MS, a: match.fighters.a, b: match.fighters.b };
}
function advance(arena, from, ms, each) {
  const events = [];
  for (let now = from + TICK; now <= from + ms; now += TICK) {
    each?.(now);
    events.push(...stepDuel(arena, now));
  }
  return events;
}
const hitsOn = (events, id) => events.filter((e) => e.type === 'hit' && e.target === id);
const total = (events, id) => hitsOn(events, id).reduce((sum, e) => sum + e.dmg, 0);
const full = (f) => { f.gauge = GAUGE.max; };

test('ทุกอาชีพที่เปิดให้เล่นมี Q R V ครบ · ไม่มีท่าที่พักไว้หลุดมา', () => {
  for (const cls of CLASS_KINDS) {
    assert.deepEqual(slotsOf(cls), SLOTS, cls);
    for (const slot of SLOTS) assert.ok(!SKILLS_OFF.includes(skillAt(cls, slot)), `${cls} ${slot}`);
  }
  assert.equal(skillAt('ไม่มี', 'q'), null);
});

test('Q กับ R คูลดาวน์แยกกัน · ช่องแปลก ๆ ไม่ทำอะไร', () => {
  const { match, t, a } = duel('staff', { gap: 3 });
  assert.equal(useSkill(match, 'a', 0, t, 'x'), null);
  assert.equal(useSkill(match, 'a', 0, t, 'q').skill, 'blackhole');
  assert.ok(a.skillReadyAt > t && a.rReadyAt === 0);
  assert.equal(useSkill(match, 'a', 0, t + 700, 'q'), null);
  assert.equal(useSkill(match, 'a', 0, t + 700, 'r').skill, 'rewind');
});

test('เกจ: ทำดาเมจได้เต็ม โดนตีได้ครึ่ง · ไม่เต็มกดไม้ตายไม่ได้ · กดแล้วหมด', () => {
  const { arena, match, t, a, b } = duel('sword');
  attack(match, 'a', 0, t);
  const dmg = total(advance(arena, t, 600), 'b');
  assert.ok(dmg > 0);
  assert.equal(a.gauge, dmg * GAUGE.deal);
  assert.equal(b.gauge, dmg * GAUGE.take);
  assert.equal(useSkill(match, 'a', 0, t + 1500, 'v'), null);
  full(a);
  assert.equal(useSkill(match, 'a', 0, t + 1500, 'v').skill, 'riftcut');
  assert.equal(a.gauge, 0);
});

test('คลื่นผ่ามิติ: โดนแล้วทิ้งรอยแยก · เกินจำนวนสูงสุด = รอยเก่าสุดหาย', () => {
  const { arena, match, t, a } = duel('sword', { gap: 4 });
  useSkill(match, 'a', 0, t, 'q');
  const events = advance(arena, t, 900);
  assert.equal(hitsOn(events, 'b')[0].weapon, 'riftwave');
  assert.equal(events.filter((e) => e.type === 'rift').length, 1);
  assert.equal(events.filter((e) => e.type === 'kit' && e.id === 'a').at(-1).stack, 1);
  assert.equal(publicMatch(match, t + 900).field.rifts.length, 1);
  let now = t + 900;
  for (const z of [1, 2, 3, 4]) {
    setPose(match, 'b', { x: 2, y: 0, z, ry: 0 });
    setPose(match, 'a', { x: 2, y: 0, z: z - 1.2, ry: 0 });
    match.fighters.b.hp = 100;
    a.readyAt = 0;
    now += 1500;
    attack(match, 'a', 0, now);
    advance(arena, now, 600);
  }
  assert.equal(match.field.rifts.length, PASSIVES.sword.max);
});

test('เก็บดาบ: ไม่มีรอยแยกกดไม่ได้และไม่เสียคูลดาวน์ · มีแล้วระเบิดตรงรอย เดินออกทันไม่โดน', () => {
  for (const [stay, want] of [[true, 1], [false, 0]]) {
    const { arena, match, t, a } = duel('sword');
    assert.equal(useSkill(match, 'a', 0, t, 'r'), null);
    assert.equal(a.rReadyAt, 0);
    attack(match, 'a', 0, t);
    advance(arena, t, 600);
    const at = t + 1200;
    const res = useSkill(match, 'a', 0, at, 'r');
    assert.equal(res.spots.length, 1);
    if (!stay) setPose(match, 'b', { x: 4, y: 0, z: 2, ry: 0 }, at);
    assert.equal(hitsOn(advance(arena, at, 700), 'b').filter((e) => e.weapon === 'riftburst').length, want);
    assert.equal(match.field.rifts.length, 0);
  }
});

test('ผ่ามิติ: โดนไกลสุดแนว · ก้าวออกข้างพ้น · ไม่โดนก่อนง้างครบ', () => {
  for (const [x, want] of [[0, 1], [2, 0]]) {
    const { arena, match, t, a } = duel('sword', { gap: 7 });
    full(a);
    useSkill(match, 'a', 0, t, 'v');
    match.fighters.b.pose = { ...match.fighters.b.pose, x };
    assert.equal(hitsOn(advance(arena, t, SKILLS.riftcut.windup - TICK), 'b').length, 0);
    assert.equal(hitsOn(advance(arena, t + SKILLS.riftcut.windup - TICK, 300), 'b').length, want);
  }
});

test('สลับเงา: กดซ้ำย้ายไปที่เงาแล้วฟันรอบตัว · เงาหมดเวลาแล้วกดซ้ำไม่ได้', () => {
  const { arena, match, t, a } = duel('dagger', { gap: 5 });
  const out = useSkill(match, 'a', 0, t, 'q');
  assert.ok(out.z > 3 && out.ms === SKILLS.shadow.life);
  advance(arena, t, 400);
  setPose(match, 'b', { x: 0, y: 0, z: out.z - 1, ry: 0 }, t + 400);
  const swap = useSkill(match, 'a', 0, t + 450, 'q');
  assert.ok(swap.swap);
  assert.deepEqual([a.pose.x, a.pose.z], [out.x, out.z]);
  // ตำแหน่งเก่าที่ยังค้างในสายต้องไม่ดึงตัวกลับ
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 }, t + 480);
  assert.equal(a.pose.z, out.z);
  assert.equal(hitsOn(advance(arena, t + 450, 400), 'b')[0].weapon, 'shadow');
  const again = duel('dagger', { gap: 5 });
  useSkill(again.match, 'a', 0, t, 'q');
  advance(again.arena, t, SKILLS.shadow.life + 100);
  assert.equal(useSkill(again.match, 'a', 0, t + SKILLS.shadow.life + 100, 'q'), null);
});

test('ระบำเลือด: 5 ครั้งรวมตามตัวเลข · ตราเลือดเพิ่มทีสุดท้ายแล้วถูกใช้หมด', () => {
  const s = SKILLS.bloodrush;
  const base = duel('dagger', { gap: 1.2 });
  useSkill(base.match, 'a', 0, base.t, 'r');
  const events = advance(base.arena, base.t, 1000);
  assert.equal(hitsOn(events, 'b').length, s.combo.length);
  assert.equal(total(events, 'b'), s.dmg);
  const marked = duel('dagger', { gap: 1.2 });
  Object.assign(marked.a, { stack: 2, stackUntil: marked.t + 5000 });
  assert.equal(useSkill(marked.match, 'a', 0, marked.t, 'r').marks, 2);
  assert.equal(total(advance(marked.arena, marked.t, 1000), 'b'), s.dmg + 2 * s.perMark);
});

test('จันทร์แดง: หายตัวระหว่างท่าตีไม่โดน · โผล่ข้างวงแล้วฟันปิด · รวมตามตัวเลข', () => {
  const { arena, match, t, a, b } = duel('dagger', { gap: 4 });
  full(a);
  a.skillKey = 'redmoon'; // พักไว้แล้ว ใส่ในชุดไม่ได้ แต่กติกายังต้องใช้ได้
  const res = useSkill(match, 'a', 0, t, 'q');
  assert.deepEqual([res.x, res.z], [0, 4]);
  b.pose = { ...b.pose, z: 4 };
  attack(match, 'b', Math.PI, t + 100);
  const events = advance(arena, t, res.ms + 200);
  assert.equal(hitsOn(events, 'a').length, 0);
  assert.equal(total(events, 'b'), SKILLS.redmoon.dmg);
  const warp = events.find((e) => e.type === 'warp');
  assert.equal(warp.skill, 'redmoon');
  assert.ok(Math.hypot(warp.x - 0, warp.z - 4) < 2);
});

test('ขว้างค้อน: โดนได้ขาไปหนึ่งขากลับหนึ่ง · ตีไม่ได้จนค้อนกลับ', () => {
  const { arena, match, t } = duel('hammer', { gap: 3 });
  const res = useSkill(match, 'a', 0, t, 'q');
  assert.equal(attack(match, 'a', 0, t + 600), null);
  const hits = hitsOn(advance(arena, t, res.ms + 100, () => setPose(match, 'b', { x: 0, y: 0, z: 3, ry: 0 })), 'b');
  assert.ok(hits.length >= 1 && hits.length <= 2, `${hits.length}`);
  const [out, back] = [throwPoint({ x: 0, z: 0 }, 0, SKILLS.thrown, 0.25), throwPoint({ x: 0, z: 0 }, 0, SKILLS.thrown, 0.75)];
  assert.ok(out.x * back.x < 0, 'ขาไปกับขากลับคนละข้าง');
});

test('ประจุคนเถื่อน: ครบแล้วสกิลถัดไปทำให้มึน แล้วเริ่มนับใหม่', () => {
  const { arena, match, t, a } = duel('hammer', { gap: 2.5 });
  a.stack = PASSIVES.hammer.max;
  useSkill(match, 'a', 0, t, 'q');
  assert.equal(a.stack, 0);
  assert.equal(hitsOn(advance(arena, t, 500), 'b')[0].stun, PASSIVES.hammer.stun);
});

test('ธนูพายุหมุน: โดนแล้วเปิดวงดูดตรงนั้น · พลาดก็เปิดที่สุดระยะ · ยิงไกลได้ลมส่ง', () => {
  for (const x of [0, 5]) {
    const { arena, match, t, a } = duel('bow', { gap: 7 });
    match.fighters.b.pose = { ...match.fighters.b.pose, x };
    useSkill(match, 'a', 0, t, 'q');
    const events = advance(arena, t, 1100);
    const pull = events.find((e) => e.type === 'pull');
    assert.equal(pull.skill, 'cyclone');
    assert.ok(pull.z > 5);
    assert.equal(a.windUntil > t, x === 0);
  }
});

test('หลุมดำจิ๋ว: อยู่กลางโดนเต็ม อยู่ขอบโดนครึ่ง ออกนอกวงไม่โดน', () => {
  const s = SKILLS.blackhole;
  for (const [away, want] of [[0, s.dmg], [1.8, s.dmg / 2], [4, 0]]) {
    const { arena, match, t, b } = duel('staff', { gap: 4 });
    const res = useSkill(match, 'a', 0, t, 'q');
    assert.equal(res.z, 4);
    b.pose = { ...b.pose, x: away };
    assert.equal(total(advance(arena, t, res.ms + 100), 'b'), want, `ห่าง ${away}`);
  }
});

test('ย้อนเวลา: กลับจุดเดิมและคืนเลือดไม่เกินที่กำหนด', () => {
  const { arena, match, t, a } = duel('staff', { gap: 6 });
  a.past = []; // ทิ้งจุดเกิดที่จดไว้ก่อนเทสต์ย้ายตัว
  advance(arena, t, 1000);
  const walk = (now) => setPose(match, 'a', { x: 3, y: 0, z: 0, ry: 0 }, now);
  advance(arena, t + 1000, 1000, walk);
  a.hp -= 60;
  const at = t + 2000;
  const res = useSkill(match, 'a', 0, at, 'r');
  assert.equal(res.x, 0);
  const events = advance(arena, at, 700);
  assert.deepEqual([a.pose.x, a.pose.z], [0, 0]);
  assert.equal(events.find((e) => e.type === 'healed').gain, SKILLS.rewind.heal);
  assert.ok(a.hp <= hpMaxOf('staff'));
});

test('นาฬิกาหยุดโลก: วิ่งออกก่อนหน้าปัดเต็มไม่โดนเลย · อยู่ในวงโดนครบและมึน', () => {
  for (const [stay, want] of [[true, SKILLS.timestop.dmg], [false, 0]]) {
    const { arena, match, t, a, b } = duel('staff', { gap: 5 });
    full(a);
    const res = useSkill(match, 'a', 0, t, 'v');
    if (!stay) b.pose = { ...b.pose, x: 6 };
    const events = advance(arena, t, SKILLS.timestop.windup + SKILLS.timestop.undo.boom + 100);
    assert.equal(total(events, 'b'), want);
    if (stay) assert.ok(hitsOn(events, 'b')[0].stun > 0);
    else assert.ok(res);
  }
});

test('เข็มเวลา: ร่ายครบแล้วครั้งถัดไปแรงขึ้นและคืนคูลดาวน์', () => {
  const { match, t, a } = duel('staff', { gap: 4 });
  a.stack = PASSIVES.staff.max;
  a.rReadyAt = t + 9000;
  useSkill(match, 'a', 0, t, 'q');
  assert.equal(a.stack, 0);
  assert.equal(a.rReadyAt, t + 9000 - PASSIVES.staff.refund);
  assert.equal(match.pending.find((p) => p.skill === 'blackhole' && !p.pull).boost, PASSIVES.staff.boost);
});

test('ทุกท่าแรงมีเวลาให้หลบ: ไม้ตายง้างอย่างน้อย 1 วิ · แรงดูดช้ากว่าเดิน', () => {
  for (const cls of CLASS_KINDS) for (const slot of SLOTS) {
    const s = SKILLS[skillAt(cls, slot)];
    if (!s) continue;
    // ท่าเสริมพลัง เรียกสัตว์ และฝังตรา ไม่ได้ทำดาเมจตอนออกท่า ช่วงให้หลบอยู่ทีหลัง
    if (s.gauge && !['buff', 'hawk', 'drake', 'doom'].includes(s.type)) assert.ok(s.windup >= 1000, s.name);
    if (s.pull) assert.ok(s.pull.speed < 4.2 * 0.7, s.name);
  }
});
