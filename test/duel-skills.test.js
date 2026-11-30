import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, createArena, joinQueue, publicMatch, setPose, stepDuel, useSkill } from '../server/duel.js';
import { CLASS_KINDS, cleanClass, CLASSES_OFF, CLASS_SKILL, COUNTDOWN_MS, HP_MAX, ROLL_IFRAME_MS, SKILLS, WEAPONS } from '../public/arena-rules.js';

// เริ่มแมตช์ A (อาชีพ clsA) vs B (clsB) แล้วข้ามนับถอยหลัง · A ยืน (0, 0) หันไป +z · B ยืนหน้า A ห่าง gap m
function duel(clsA, clsB = 'sword', gap = 1.5) {
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, clsA);
  joinQueue(arena, 'b', 'B', 0, clsB);
  const t = COUNTDOWN_MS;
  stepDuel(arena, t);
  const match = arena.match;
  // อาชีพที่พักไว้ (CLASSES_OFF) เลือกผ่านเมนูไม่ได้ แต่กติกายังต้องถูก → ใส่ตรงๆ
  if (CLASSES_OFF.includes(clsA)) Object.assign(match.fighters.a, { cls: clsA, weapon: clsA });
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: gap, ry: Math.PI });
  return { arena, match, t };
}
// เดินเวลาไปทีละ 50 ms (ให้ลูกยิงบิน/ท่าง้างออกผล) · คืนเหตุการณ์ทั้งหมด
function advance(arena, from, ms) {
  const events = [];
  for (let now = from + 50; now <= from + ms; now += 50) events.push(...stepDuel(arena, now));
  return events;
}
const hitsOn = (events, id) => events.filter((e) => e.type === 'hit' && e.target === id);

test('ทุกอาชีพมีสกิล Q · สกิลทุกอันชี้กลับอาชีพที่มีจริง · ท่าแรงมีง้าง (ยกเว้นท่ารับ)', () => {
  for (const kind of CLASS_KINDS) assert.ok(SKILLS[CLASS_SKILL[kind]], `${kind} ไม่มีสกิล`);
  for (const s of Object.values(SKILLS)) {
    assert.ok(CLASS_KINDS.includes(s.cls) || CLASSES_OFF.includes(s.cls));
    assert.ok(s.cd > 0);
    if (s.type !== 'parry') assert.ok(s.windup > 0, `${s.name} ต้องมีง้างให้หลบได้`);
  }
});

test('อาชีพที่พักไว้ (ผู้พิทักษ์): ไม่อยู่ในรายการ · เครื่องที่เคยเลือกไว้กลับไปนักดาบ', () => {
  for (const kind of CLASSES_OFF) {
    assert.ok(!CLASS_KINDS.includes(kind));
    assert.equal(cleanClass(kind), 'sword');
    assert.equal(cleanClass([kind, 'bow']), 'sword');
  }
});

test('สกิลติด cooldown · ใช้ซ้ำก่อนครบไม่ได้ · publicMatch บอกเวลาที่เหลือ', () => {
  const { match, t } = duel('spear');
  assert.ok(useSkill(match, 'a', 0, t));
  assert.equal(useSkill(match, 'a', 0, t + 100), null);
  assert.equal(publicMatch(match, t + 1000).fighters[0].skillIn, SKILLS.sweep.cd - 1000);
  assert.ok(useSkill(match, 'a', 0, t + SKILLS.sweep.cd));
});

test('ใช้สกิลไม่ได้ตอนนับถอยหลัง / มึน', () => {
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, 'spear');
  joinQueue(arena, 'b', 'B', 0);
  assert.equal(useSkill(arena.match, 'a', 0, 10), null);
  const { match, t } = duel('spear');
  match.fighters.a.stunUntil = t + 500;
  assert.equal(useSkill(match, 'a', 0, t), null);
});

test('สวนกลับ (นักดาบ): โดนฟันช่วงตั้งท่า = ไม่เสียเลือด คนฟันโดนสวน + มึน · ใช้ได้ครั้งเดียว', () => {
  const { arena, match, t } = duel('hammer', 'sword');
  assert.deepEqual(useSkill(match, 'b', Math.PI, t), { skill: 'parry', ry: 3.14, windup: 0, ms: SKILLS.parry.window });
  // ค้อนทุบเป็นวงข้างหน้า · ยืนห่าง 1.5 m = กลางวงพอดี
  attack(match, 'a', 0, t);
  match.fighters.b.parryUntil = t + WEAPONS.hammer.windup + 50; // ยืดช่วงรับให้ครอบจังหวะทุบ (test เรื่องผล ไม่ใช่จังหวะ)
  const events = advance(arena, t, WEAPONS.hammer.windup + 50);
  assert.ok(events.some((e) => e.type === 'parry' && e.target === 'b'));
  assert.equal(match.fighters.b.hp, HP_MAX);
  assert.equal(match.fighters.a.hp, HP_MAX - SKILLS.parry.counter);
  assert.ok(match.fighters.a.stunUntil > t + WEAPONS.hammer.windup);
  assert.equal(match.fighters.b.parryUntil, 0);
});

test('สวนกลับกันลูกยิงได้ แต่ไม่สวนคนยิง', () => {
  const { arena, match, t } = duel('bow', 'sword', 5);
  attack(match, 'a', 0, t);
  useSkill(match, 'b', Math.PI, t + WEAPONS.bow.windup);
  const events = advance(arena, t, 900);
  assert.ok(events.some((e) => e.type === 'parry'));
  assert.equal(match.fighters.b.hp, HP_MAX);
  assert.equal(match.fighters.a.hp, HP_MAX);
});

test('กระแทกโล่ (ผู้พิทักษ์): โดนแล้วมึน · บอกระยะพุ่ง · ยกการ์ดรับได้ = ไม่มึน', () => {
  const { arena, match, t } = duel('shield');
  const res = useSkill(match, 'a', 0, t);
  assert.equal(res.lunge, SKILLS.bash.lunge);
  const ev = hitsOn(advance(arena, t, SKILLS.bash.windup + 50), 'b')[0];
  assert.equal(ev.dmg, SKILLS.bash.dmg);
  assert.equal(ev.stun, SKILLS.bash.stun);
  assert.ok(match.fighters.b.stunUntil > t);

  const two = duel('shield');
  act(two.match, 'b', 'block', two.t, true);
  useSkill(two.match, 'a', 0, two.t);
  const blocked = hitsOn(advance(two.arena, two.t, SKILLS.bash.windup + 50), 'b')[0];
  assert.ok(blocked.blocked);
  assert.equal(blocked.stun, undefined);
  assert.equal(two.match.fighters.b.stunUntil, 0);
});

test('หมุนค้อน (คนเถื่อน): ตีรอบตัวหลายจังหวะ โดนแม้อยู่ข้างหลัง · ระหว่างหมุนตีปกติไม่ได้', () => {
  const { arena, match, t } = duel('hammer');
  setPose(match, 'b', { x: 0, y: 0, z: -1.5, ry: 0 }); // อยู่ข้างหลัง
  useSkill(match, 'a', 0, t);
  assert.equal(attack(match, 'a', 0, t + 500), null);
  const hits = hitsOn(advance(arena, t, 2000), 'b');
  assert.equal(hits.length, SKILLS.whirl.ticks);
  assert.equal(match.fighters.b.hp, HP_MAX - SKILLS.whirl.ticks * SKILLS.whirl.dmg);
});

test('กวาดหอก (ทหารหอก): โดนคนที่อยู่ด้านข้าง (หอกแทงปกติไม่โดน)', () => {
  const { arena, match, t } = duel('spear');
  setPose(match, 'b', { x: 1.8, y: 0, z: 0.2, ry: 0 }); // ข้างขวาเกือบตั้งฉาก
  attack(match, 'a', 0, t);
  assert.equal(hitsOn(advance(arena, t, 400), 'b').length, 0);
  useSkill(match, 'a', 0, t + 1000);
  const ev = hitsOn(advance(arena, t + 1000, 400), 'b')[0];
  assert.equal(ev.dmg, SKILLS.sweep.dmg);
});

test('ยิงกระจาย (นักธนู): 3 ลูกแผ่ออก · ใช้ค่าดาเมจของสกิล', () => {
  const { arena, match, t } = duel('bow', 'sword', 6);
  useSkill(match, 'a', 0, t);
  const events = advance(arena, t, 1200);
  assert.equal(events.filter((e) => e.type === 'shot').length, SKILLS.volley.count);
  const hits = hitsOn(events, 'b');
  assert.ok(hits.length >= 1);
  assert.ok(hits.every((h) => h.dmg === SKILLS.volley.dmg && h.weapon === 'volley'));
});

test('วงน้ำแข็ง (จอมเวท): โดนรอบตัว + ช้าลง · อยู่นอกวงไม่โดน', () => {
  const { arena, match, t } = duel('staff');
  useSkill(match, 'a', 0, t);
  const ev = hitsOn(advance(arena, t, 300), 'b')[0];
  assert.equal(ev.slow, SKILLS.frost.slow);
  assert.ok(match.fighters.b.slowUntil > t);

  const far = duel('staff', 'sword', 4);
  useSkill(far.match, 'a', 0, far.t);
  assert.equal(hitsOn(advance(far.arena, far.t, 300), 'b').length, 0);
});

test('มีดบิน (นักฆ่า): ลูกเดียว หน้าตาเป็นมีด โดนแล้วช้า', () => {
  const { arena, match, t } = duel('dagger', 'sword', 5);
  useSkill(match, 'a', 0, t);
  const events = advance(arena, t, 900);
  const shots = events.filter((e) => e.type === 'shot');
  assert.equal(shots.length, 1);
  assert.equal(shots[0].kind, 'knife');
  const ev = hitsOn(events, 'b')[0];
  assert.equal(ev.dmg, SKILLS.knife.dmg);
  assert.equal(ev.slow, SKILLS.knife.slow);
});

test('กลิ้งหลบสกิลได้เหมือนท่าตีปกติ', () => {
  const { arena, match, t } = duel('shield');
  useSkill(match, 'a', 0, t);
  act(match, 'b', 'roll', t + SKILLS.bash.windup - ROLL_IFRAME_MS + 50);
  const events = advance(arena, t, SKILLS.bash.windup + 50);
  assert.ok(events.some((e) => e.type === 'dodge'));
  assert.equal(match.fighters.b.hp, HP_MAX);
});
