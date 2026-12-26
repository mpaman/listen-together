import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, charge, createArena, joinQueue, publicMatch, setPose, stepDuel, useSkill } from '../server/duel.js';
import { CC_IMMUNE_MS, CHARGE, CLASS_KINDS, cleanClass, CLASSES_OFF, CLASS_SKILL, COUNTDOWN_MS, DOT, HP_MAX, hpMaxOf, ORB, ROLL_IFRAME_MS, SKILLS, SKILLS_OFF, STATUS_KINDS, WEAPONS } from '../public/arena-rules.js';

// เริ่มแมตช์ A (อาชีพ clsA) vs B (clsB) แล้วข้ามนับถอยหลัง · A ยืน (0, 0) หันไป +z · B ยืนหน้า A ห่าง gap m
// skill = บังคับสกิลของ A (สกิลที่พักไว้ใน SKILLS_OFF เลือกผ่านอาชีพไม่ได้แล้ว)
function duel(clsA, clsB = 'sword', gap = 1.5, skill = undefined) {
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, clsA);
  joinQueue(arena, 'b', 'B', 0, clsB);
  const t = COUNTDOWN_MS;
  stepDuel(arena, t);
  const match = arena.match;
  // อาชีพที่พักไว้ (CLASSES_OFF) เลือกผ่านเมนูไม่ได้ แต่กติกายังต้องถูก → ใส่ตรงๆ
  if (CLASSES_OFF.includes(clsA)) Object.assign(match.fighters.a, { cls: clsA, weapon: clsA });
  // ชุดที่ 2 พักไว้/ย้ายปุ่ม แต่กติกายังต้องถูก → Q ของเทสต์นี้ = ชุดที่ 2
  const OLD_Q = { sword: 'parry', hammer: 'leap', bow: 'trap', staff: 'icegrip', dagger: 'venom' };
  match.fighters.a.skillKey = skill ?? OLD_Q[clsA];
  match.fighters.b.skillKey = OLD_Q[clsB];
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
  assert.equal(publicMatch(match, t + 1000).fighters[0].skillIn, SKILLS.spikes.cd - 1000);
  assert.ok(useSkill(match, 'a', 0, t + SKILLS.spikes.cd));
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

test('สวนกลับ (นักดาบ): โดนฟันช่วงตั้งท่า = ไม่เสียเลือด คนฟันชะงักแล้วโดนสวน + มึนยาว · ใช้ได้ครั้งเดียว', () => {
  const { arena, match, t } = duel('hammer', 'sword');
  const p = SKILLS.parry;
  assert.deepEqual(useSkill(match, 'b', Math.PI, t), { skill: 'parry', ry: 3.14, windup: 0, ms: p.window });
  // ค้อนทุบเป็นวงข้างหน้า · ยืนห่าง 1.5 m = กลางวงพอดี
  attack(match, 'a', 0, t);
  match.fighters.b.parryUntil = t + WEAPONS.hammer.windup + 50; // ยืดช่วงรับให้ครอบจังหวะทุบ (test เรื่องผล ไม่ใช่จังหวะ)
  const at = t + WEAPONS.hammer.windup + 30;
  const first = stepDuel(arena, at);
  assert.equal(first.find((e) => e.type === 'parry').counter, true);
  assert.equal(match.fighters.a.hp, hpMaxOf('hammer'), 'ฟันสวนตามมาทีหลัง ไม่ใช่เลือดหายทันที');
  assert.ok(match.fighters.a.stunUntil > at, 'คนตีชะงักทันที หนีไม่ได้');
  const ev = hitsOn(advance(arena, at, p.delay + 50), 'a')[0];
  assert.equal(ev.dmg, p.counter);
  assert.equal(ev.stun, p.stun);
  assert.equal(match.fighters.b.hp, HP_MAX);
  assert.ok(match.fighters.a.stunUntil >= at + p.delay + p.stun);
  assert.equal(match.fighters.b.parryUntil, 0);
});

test('สวนกลับ: ไม่มีใครตี = เสียจังหวะ ทำอะไรไม่ได้ช่วงหนึ่ง', () => {
  const { match, t } = duel('sword');
  const p = SKILLS.parry;
  useSkill(match, 'a', 0, t);
  assert.equal(attack(match, 'a', 0, t + p.window - 50), null, 'ตั้งท่าอยู่ตีไม่ได้');
  assert.equal(act(match, 'a', 'roll', t + p.window + 100), null);
  assert.equal(attack(match, 'a', 0, t + p.window + p.whiff - 50), null);
  assert.ok(attack(match, 'a', 0, t + p.window + p.whiff + 10));
});

test('สวนกลับลูกยิง: ลูกวิ่งย้อนไปหาคนยิง ดาเมจเหลือ 60%', () => {
  const { arena, match, t } = duel('bow', 'sword', 5);
  attack(match, 'a', 0, t);
  useSkill(match, 'b', Math.PI, t + WEAPONS.bow.windup);
  const events = advance(arena, t, 1200);
  assert.ok(events.some((e) => e.type === 'parry' && e.reflect));
  assert.equal(events.filter((e) => e.type === 'shot' && e.reflected).length, 1);
  assert.equal(match.fighters.b.hp, HP_MAX);
  assert.equal(match.fighters.a.hp, hpMaxOf('bow') - Math.round(WEAPONS.bow.dmg * SKILLS.parry.reflect));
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
  const { arena, match, t } = duel('hammer', 'sword', 1.5, 'whirl');
  setPose(match, 'b', { x: 0, y: 0, z: -1.5, ry: 0 }); // อยู่ข้างหลัง
  useSkill(match, 'a', 0, t);
  assert.equal(attack(match, 'a', 0, t + 500), null);
  const hits = hitsOn(advance(arena, t, 2000), 'b');
  assert.equal(hits.length, SKILLS.whirl.ticks);
  assert.equal(match.fighters.b.hp, HP_MAX - SKILLS.whirl.ticks * SKILLS.whirl.dmg);
});

test('กวาดหอก (ทหารหอก): โดนคนที่อยู่ด้านข้าง (หอกแทงปกติไม่โดน)', () => {
  const { arena, match, t } = duel('spear', 'sword', 1.5, 'sweep');
  setPose(match, 'b', { x: 1.8, y: 0, z: 0.2, ry: 0 }); // ข้างขวาเกือบตั้งฉาก
  attack(match, 'a', 0, t);
  assert.equal(hitsOn(advance(arena, t, 400), 'b').length, 0);
  useSkill(match, 'a', 0, t + 1000);
  const ev = hitsOn(advance(arena, t + 1000, 400), 'b')[0];
  assert.equal(ev.dmg, SKILLS.sweep.dmg);
});

test('ยิงกระจาย (นักธนู): 3 ลูกแผ่ออก · ใช้ค่าดาเมจของสกิล', () => {
  const { arena, match, t } = duel('bow', 'sword', 6, 'volley');
  useSkill(match, 'a', 0, t);
  const events = advance(arena, t, 1200);
  assert.equal(events.filter((e) => e.type === 'shot' && e.life === SKILLS.volley.life).length, SKILLS.volley.count); // ลูกที่เด้งขอบอายุสั้นกว่า
  const hits = hitsOn(events, 'b');
  assert.ok(hits.length >= 1);
  assert.ok(hits.every((h) => h.dmg === SKILLS.volley.dmg && h.weapon === 'volley'));
});

test('วงน้ำแข็ง (จอมเวท): โดนรอบตัว + ช้าลง · อยู่นอกวงไม่โดน', () => {
  const { arena, match, t } = duel('staff', 'sword', 1.5, 'frost');
  useSkill(match, 'a', 0, t);
  const ev = hitsOn(advance(arena, t, 300), 'b')[0];
  assert.equal(ev.slow, SKILLS.frost.slow);
  assert.ok(match.fighters.b.slowUntil > t);

  const far = duel('staff', 'sword', 4, 'frost');
  useSkill(far.match, 'a', 0, far.t);
  assert.equal(hitsOn(advance(far.arena, far.t, 300), 'b').length, 0);
});

test('มีดบิน (นักฆ่า): ลูกเดียว หน้าตาเป็นมีด โดนแล้วช้า', () => {
  const { arena, match, t } = duel('dagger', 'sword', 5, 'knife');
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

// ---------- สกิลชุดที่ 2 + สถานะ ----------
test('ทุกอาชีพใช้สกิลที่ไม่ได้พักไว้ · สกิลที่พักไว้ยังอยู่ครบใน SKILLS', () => {
  for (const kind of CLASS_KINDS) assert.ok(!SKILLS_OFF.includes(CLASS_SKILL[kind]), kind);
  for (const key of SKILLS_OFF) assert.ok(SKILLS[key]);
});

test('กระโจนถล่ม: ลงตรงตัวคู่ในระยะ · โดนแล้วมึน · เศษหินทำให้หนืด · กระโดดทันไม่โดน', () => {
  const { arena, match, t } = duel('hammer', 'sword', 4);
  const s = SKILLS.leap;
  const res = useSkill(match, 'a', 0, t);
  assert.ok(Math.abs(res.z - 3.6) < 0.05, `ลงที่ ${res.z}`);
  assert.equal(act(match, 'a', 'roll', t + 100), null, 'กลางอากาศทำอย่างอื่นไม่ได้');
  const events = advance(arena, t, s.windup + 50);
  const ev = hitsOn(events, 'b')[0];
  assert.equal(ev.stun, s.stun);
  assert.ok(events.some((e) => e.type === 'zone'));
  assert.ok(Math.abs(match.fighters.a.pose.z - 3.6) < 0.05);
  advance(arena, t + s.windup + 50, 200);
  assert.ok(match.fighters.b.mireUntil > t + s.windup + 250);

  const two = duel('hammer', 'sword', 4);
  useSkill(two.match, 'a', 0, two.t);
  setPose(two.match, 'b', { x: 0, y: 1, z: 4, ry: Math.PI });
  assert.equal(hitsOn(advance(two.arena, two.t, s.windup + 50), 'b').length, 0);
});

test('กระโจนถล่ม: ถูกตรึงใช้ไม่ได้ · โดนมึนกลางอากาศ = ยกเลิก', () => {
  const { match, t } = duel('hammer', 'sword', 4);
  match.fighters.a.rootUntil = t + 500;
  assert.equal(useSkill(match, 'a', 0, t), null);
});

test('แนวหอกผุด: ไล่จุดไปข้างหน้า โดนคนเดิมครั้งเดียว + ลอย · ยืนนอกแนวไม่โดน', () => {
  const { arena, match, t } = duel('spear', 'sword', 2.6); // คาบเกี่ยวสองจุดแรก
  const s = SKILLS.spikes;
  assert.equal(useSkill(match, 'a', 0, t).points.length, s.points.length);
  const hits = hitsOn(advance(arena, t, 1000), 'b');
  assert.equal(hits.length, 1);
  assert.equal(hits[0].launch, s.launch);
  const side = duel('spear');
  setPose(side.match, 'b', { x: 2.2, y: 0, z: 2, ry: 0 });
  useSkill(side.match, 'a', 0, side.t);
  assert.equal(hitsOn(advance(side.arena, side.t, 1000), 'b').length, 0);
});

test('กับดัก: อยู่จนมีคนเหยียบ โดนแล้วตรึง เดิน/กลิ้งไม่ได้ แต่ตีได้ · โดดข้ามไม่โดน', () => {
  const { arena, match, t } = duel('bow', 'sword', 5);
  const s = SKILLS.trap;
  useSkill(match, 'a', 0, t);
  assert.ok(advance(arena, t, s.windup + 50).some((e) => e.type === 'trap'));
  setPose(match, 'a', { x: 0, y: 0, z: -4, ry: 0 });
  advance(arena, t + s.windup + 50, 10_000);
  assert.equal(match.field.traps.length, 1);
  const now = t + s.windup + 10_100;
  setPose(match, 'b', { x: 0, y: 0.8, z: 0.2, ry: Math.PI }, now);
  stepDuel(arena, now);
  assert.equal(match.field.traps.length, 1, 'โดดข้ามได้');
  setPose(match, 'b', { x: 0, y: 0, z: 0.2, ry: Math.PI }, now + 50);
  const events = stepDuel(arena, now + 50);
  const ev = hitsOn(events, 'b')[0];
  assert.equal(ev.dmg, s.dmg);
  assert.equal(ev.root, s.root);
  assert.equal(match.field.traps.length, 0);
  assert.ok(events.some((e) => e.type === 'status' && e.id === 'b' && e.status.root === s.root));
  assert.equal(act(match, 'b', 'roll', now + 100), null);
  setPose(match, 'b', { x: 3, y: 0, z: 0, ry: 0 }, now + 100);
  assert.ok(Math.hypot(match.fighters.b.pose.x, match.fighters.b.pose.z - 0.2) < 0.01, 'ขยับออกไม่ได้');
  assert.ok(attack(match, 'b', 0, now + 100), 'ตีได้');
  setPose(match, 'b', { x: 3, y: 0, z: 0, ry: 0 }, now + 60 + s.root);
  assert.equal(match.fighters.b.pose.x, 3);
});

test('กับดัก: โดนคนวางเองได้แต่ไม่ฆ่า · เกินเพดานอันเก่าหาย · บล็อกไม่ได้', () => {
  const { arena, match, t } = duel('bow', 'sword', 7);
  const s = SKILLS.trap;
  match.fighters.a.hp = 3;
  useSkill(match, 'a', 0, t);
  act(match, 'a', 'block', t + s.windup + 100, true);
  const events = advance(arena, t, s.windup + s.arm + 150);
  assert.equal(hitsOn(events, 'a')[0].blocked, false);
  assert.equal(match.fighters.a.hp, 1);
  const two = duel('bow', 'sword', 7);
  for (let i = 0; i <= s.max; i += 1) {
    two.match.fighters.a.skillReadyAt = 0;
    setPose(two.match, 'a', { x: 0, y: 0, z: -i, ry: 0 });
    useSkill(two.match, 'a', 0, two.t + i * 400);
    advance(two.arena, two.t + i * 400, 350);
  }
  assert.equal(two.match.field.traps.length, s.max);
});

test('น้ำแข็งเกาะขา: โดนในวง ตรึง · กระโดดหลบได้', () => {
  const { arena, match, t } = duel('staff');
  const s = SKILLS.icegrip;
  useSkill(match, 'a', 0, t);
  assert.equal(hitsOn(advance(arena, t, s.windup + 50), 'b')[0].root, s.root);
  const two = duel('staff');
  useSkill(two.match, 'a', 0, two.t);
  setPose(two.match, 'b', { x: 0, y: 1, z: 1.5, ry: 0 });
  assert.equal(hitsOn(advance(two.arena, two.t, s.windup + 50), 'b').length, 0);
});

test('มีดพิษ: ช้า + พิษเสียเลือดทุกวิ ไม่ฆ่า · บล็อกได้ = ไม่ติดพิษ', () => {
  const { arena, match, t } = duel('dagger', 'sword', 5);
  const s = SKILLS.venom;
  match.fighters.b.hp = s.dmg + 4;
  useSkill(match, 'a', 0, t);
  const events = advance(arena, t, 6000);
  const ev = hitsOn(events, 'b')[0];
  assert.equal(ev.poison, s.poison);
  assert.equal(ev.slow, s.slow);
  assert.equal(match.fighters.b.hp, 1);
  assert.ok(events.filter((e) => e.type === 'dot').every((e) => e.kinds.includes('poison')));
  const two = duel('dagger', 'sword', 5);
  act(two.match, 'b', 'block', two.t, true);
  two.match.fighters.b.perfectUntil = 0;
  useSkill(two.match, 'a', 0, two.t);
  const blocked = hitsOn(advance(two.arena, two.t, 900), 'b')[0];
  assert.ok(blocked.blocked);
  assert.equal(blocked.poison, undefined);
  assert.equal(two.match.fighters.b.poisonUntil, 0);
});

test('พิษ 4 วิ = เสียเลือด 4 ครั้งพอดี', () => {
  const { arena, match, t } = duel('dagger', 'sword', 5);
  useSkill(match, 'a', 0, t);
  const dots = advance(arena, t, 8000).filter((e) => e.type === 'dot');
  assert.equal(dots.length, SKILLS.venom.poison / DOT.every);
});

test('แทงหลัง (ท่าชาร์จนักฆ่า): เลือดไหล', () => {
  const { arena, match, t } = duel('dagger');
  setPose(match, 'b', { x: 0, y: 0, z: 1.2, ry: 0 }); // หันหลังให้
  charge(match, 'a', true, 0, t);
  charge(match, 'a', false, 0, t + CHARGE.full);
  const ev = hitsOn(advance(arena, t + CHARGE.full, 300), 'b')[0];
  assert.ok(ev.backstab && ev.bleed > 0);
});

test('กันล็อกต่อเนื่อง: เพิ่งหายมึน/ตรึง โดนซ้ำไม่ติด แต่ดาเมจยังเข้า', () => {
  const { arena, match, t } = duel('staff');
  useSkill(match, 'a', 0, t);
  advance(arena, t, 400);
  const until = match.fighters.b.rootUntil;
  match.fighters.a.skillReadyAt = 0;
  useSkill(match, 'a', 0, until + 100);
  const again = hitsOn(advance(arena, until + 100, 400), 'b')[0];
  assert.equal(again.dmg, SKILLS.icegrip.dmg);
  assert.equal(again.root, undefined);
  match.fighters.a.skillReadyAt = 0;
  const late = until + CC_IMMUNE_MS + 10;
  useSkill(match, 'a', 0, late);
  assert.ok(hitsOn(advance(arena, late, 400), 'b')[0].root);
});

test('publicMatch ส่งสถานะที่เหลือ เลือดเต็มตามอาชีพ และของบนพื้น', () => {
  const { match, t } = duel('hammer');
  match.fighters.b.stunUntil = t + 500;
  const pub = publicMatch(match, t);
  assert.equal(pub.fighters[0].hpMax, hpMaxOf('hammer'));
  assert.deepEqual(pub.fighters[1].status, { stun: 500 });
  assert.deepEqual(pub.field, { traps: [], zones: [], orb: null, rifts: [], walls: [], patches: [], jellies: [], forge: [] });
  assert.ok(STATUS_KINDS.includes('bleed'));
});

test('ลูกแก้ว: โผล่ทุก 25 วิ สลับเลือด/คูลดาวน์ · ใครถึงก่อนได้', () => {
  const { arena, match, t } = duel('sword', 'sword', 6);
  setPose(match, 'a', { x: 0, y: 0, z: -6, ry: 0 });
  match.fighters.a.hp = 50;
  const spawned = advance(arena, t, ORB.every + 100).filter((e) => e.type === 'orb');
  assert.deepEqual(spawned.map((e) => [e.state, e.kind]), [['spawn', 'heal']]);
  let now = t + ORB.every + 150;
  setPose(match, 'a', { x: 0, y: 0, z: 0.5, ry: 0 }, now);
  const took = stepDuel(arena, now).find((e) => e.type === 'orb');
  assert.equal(took.id, 'a');
  assert.equal(match.fighters.a.hp, 50 + ORB.heal);
  setPose(match, 'a', { x: 0, y: 0, z: -6, ry: 0 }, now);
  match.fighters.b.skillReadyAt = 1e9;
  advance(arena, now, ORB.every + 100);
  now += ORB.every + 150;
  setPose(match, 'b', { x: 0, y: 0, z: 0.5, ry: 0 }, now);
  assert.equal(stepDuel(arena, now).find((e) => e.type === 'orb').kind, 'cd');
  assert.equal(match.fighters.b.skillReadyAt, 0);
});
