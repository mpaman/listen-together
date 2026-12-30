// กดค้างดูระยะ: เขตที่เห็นต้องตรงกับที่ server ตัดสิน และปุ่มค้างต้องไม่ทำให้ท่าออกผิดจังหวะ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { charge, createArena, joinQueue, setPose, stepDuel, useSkill } from '../server/duel.js';
import { aimedSpec, ARENA_HALF, BODY_RADIUS, CHARGE, CHARGES, clampArena, CLASS_CHARGE, CLASS_KINDS, COUNTDOWN_MS, GAUGE, halfOf, inPillar, placeReach, SKILL_POOL, SKILLS } from '../public/arena-rules.js';
import { MAX_SHAPES, reachOf, shortOf } from '../public/duel-reach.js';
import { createDuelAim } from '../public/lounge-duelaim.js';

const TICK = 50;
const seeded = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const ALL = CLASS_KINDS.flatMap((cls) => Object.values(SKILL_POOL[cls]).flat());

// ออกท่าใส่คู่ที่ยืนนิ่งตรงนั้น คืนเขตที่คนกดเห็นกับจำนวนครั้งที่โดนจริง
function shoot(key, a, b, ry) {
  const s = SKILLS[key];
  const arena = createArena({ map: 'stone' });
  joinQueue(arena, 'a', 'A', 0, s.cls, s.gauge ? { v: key } : { q: key });
  joinQueue(arena, 'b', 'B', 0, 'hammer');
  stepDuel(arena, COUNTDOWN_MS);
  const { match } = arena;
  const [fa, fb] = [match.fighters.a, match.fighters.b];
  setPose(match, 'a', { ...a, y: 0, ry });
  setPose(match, 'b', { ...b, y: 0, ry: ry + Math.PI });
  fa.gauge = GAUGE.max;
  const slot = s.gauge ? 'v' : 'q';
  const rifts = [];
  if (key === 'riftburst') {
    rifts.push({ x: a.x + Math.sin(ry) * 2, z: a.z + Math.cos(ry) * 2 });
    match.field.rifts.push({ id: 1, by: 'a', ...rifts[0], until: Infinity });
  }
  const plan = reachOf(key, { from: a, ry, foes: [b], obstacles: match.obstacles, rifts });
  let now = COUNTDOWN_MS;
  const res = useSkill(match, 'a', ry, now, slot, { own: true }); // ไม่ให้ server ช่วยเบนลูกยิง จะได้เทียบเขตล้วน ๆ
  if (!res && s.type === 'doom') return { plan, hits: 0 }; // ไม่มีคู่ในระยะ = กดไม่ออก ไม่เสียเกจ
  assert.ok(res, `${key} ออกท่าไม่ได้`);
  if (res.hop) setPose(match, 'a', { ...plan.land, y: 0, ry }); // เครื่องคนเล่นเป็นคนพาตัวถอยเอง
  let hits = 0;
  for (const end = now + 5200; now < end;) {
    now += TICK;
    if (!fb.carry) fb.pose = { ...fb.pose, ...b, y: 0 };
    // ท่าที่ต้องกดซ้ำถึงจะทำดาเมจ: กดให้ทันทีที่กดได้
    if (['rockwall', 'shadow'].includes(key) && now === COUNTDOWN_MS + 600) useSkill(match, 'a', ry, now, slot);
    if (key === 'trap' && now === COUNTDOWN_MS + 500) fa.pose = { ...fa.pose, x: a.x > 0 ? -8 : 8, z: 8 }; // วางแล้วเดินออก ไม่งั้นเหยียบของตัวเองก่อน
    hits += stepDuel(arena, now).filter((e) => e.type === 'hit' && e.target === 'b' && e.by === 'a').length;
    if (hits) break;
  }
  return { plan, hits };
}

test('ทุกท่ามีเขตให้ดู ยกเว้นท่ารับ · จำนวนรูปทรงไม่เกินที่ตัววาดรับได้', () => {
  for (const key of ALL) {
    const plan = reachOf(key, { from: { x: 0, z: 0 }, ry: 0, foes: [{ x: 0, z: 3 }], obstacles: [], rifts: [{ x: 0, z: 1 }] });
    if (['parry', 'buff'].includes(SKILLS[key].type)) {
      assert.equal(plan, null);
      continue;
    }
    assert.ok(plan.shapes.length || plan.land, key);
    assert.ok(plan.shapes.length <= MAX_SHAPES, key);
    for (const s of plan.shapes) assert.ok([s.a.x, s.a.z, s.b.x, s.b.z, s.r].every(Number.isFinite) && s.r > 0, key);
  }
});

// ขอบเขตผ่อนให้: คนจริงได้ชดเชยหน่วงนิดหน่อย และดาวตกกระจายมีช่องว่างริมวง
const EDGE = 0.45;
// ท่าที่โดนได้นอกเขตที่บอก (ของที่ตามมาทีหลังแล้วเล็งเอง) ไม่ใช้ตรวจฝั่ง "ไม่ถึง"
const CHASES = new Set(['voltleap', 'riftwave', 'gravity', 'cyclone', 'blackhole', 'orbit', 'starchess', 'volley']);
// วงหมึกโดนตอนข้ามเส้นหรือตอนวงหุบ พลังเสริมไม่มีเขต มังกรเลื้อยไปเอง: ตรวจใน duel-forge.test.js
// ชุด 6 ที่ต้องกดต่อหรือรอหลายรอบ ตรวจตำแหน่งโดนจริงใน duel-set6.test.js
for (const key of ALL.filter((k) => !['parry', 'rewind', 'inkring', 'buff', 'drake', 'scroll', 'seesaw', 'stillair', 'timedebt', 'timeloop', 'windstag'].includes(SKILLS[k].type))) {
  test(`${key}: บอกว่าถึง = โดนจริง · บอกว่าไม่ถึง = ไม่โดน`, () => {
    const rand = seeded(ALL.indexOf(key) * 97 + 11);
    const seen = { near: 0, far: 0 };
    for (let i = 0; i < 400 && (seen.near < 12 || seen.far < 12); i += 1) {
      const a = { x: (rand() - 0.5) * 10, z: (rand() - 0.5) * 10 };
      const b = { x: (rand() - 0.5) * 2 * (ARENA_HALF - 1), z: (rand() - 0.5) * 2 * (ARENA_HALF - 1) };
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      const spare = SKILLS[key].type === 'trap' ? 0 : 0.9;
      if (d < spare) continue;
      // สลับกับหันเฉียง/หันหลัง: คู่ที่ไม่ได้อยู่ตรงหน้าต้องไม่ถูกบอกว่าถึง
      const aim = Math.atan2(b.x - a.x, b.z - a.z) + (i % 3 === 0 ? (rand() - 0.5) * 6 : 0);
      const { obstacles } = createStone();
      if ([a, b].some((p) => inPillar(p.x, p.z, BODY_RADIUS + 0.1, obstacles))) continue;
      const plan = reachOf(key, { from: a, ry: aim, foes: [b], obstacles, rifts: key === 'riftburst' ? [{ x: a.x + Math.sin(aim) * 2, z: a.z + Math.cos(aim) * 2 }] : [] });
      const short = shortOf(plan, b);
      const inside = short === 0 && shortOf(plan, { x: b.x + Math.sin(aim) * 0.25, z: b.z + Math.cos(aim) * 0.25 }) === 0;
      const kind = inside ? 'near' : short > EDGE + (SKILLS[key].speed ?? 0) * 0.05 ? 'far' : null;
      if (!kind || seen[kind] >= 12 || (kind === 'far' && CHASES.has(key))) continue;
      seen[kind] += 1;
      const { hits } = shoot(key, a, b, aim);
      assert.equal(hits > 0, kind === 'near', `${key} ${kind} ห่าง ${d.toFixed(2)} ขาด ${short.toFixed(2)} a=${JSON.stringify(a)} b=${JSON.stringify(b)}`);
    }
    if (SKILLS[key].type !== 'trap') assert.ok(seen.near >= 5, `${key} ตรวจฝั่งถึงแค่ ${seen.near}`);
  });
}
let stone = null;
const createStone = () => (stone ??= (() => { const arena = createArena({ map: 'stone' }); joinQueue(arena, 'a', 'A', 0, 'sword'); joinQueue(arena, 'b', 'B', 0, 'sword'); stepDuel(arena, COUNTDOWN_MS); return { obstacles: arena.match.obstacles }; })());

// ---------- เล็งจุดลงเอง ----------
test('เล็งเอง: ลงตรงระยะที่เลือก ไม่ดูดเข้าหาคู่ · เกินระยะ = สุดระยะ · จุดที่เห็นตรงกับที่ server ใช้', () => {
  const { obstacles } = createStone();
  const from = { x: 0, z: -2 };
  for (const key of ALL.filter((k) => placeReach(SKILLS[k]) && SKILLS[k].type !== 'scroll')) { // ม้วนภาพเล็งตอนกดซ้ำ ตรวจใน duel-forge.test.js
    const s = SKILLS[key];
    for (const put of [2, 99]) {
      const arena = createArena({ map: 'stone' });
      joinQueue(arena, 'a', 'A', 0, s.cls, s.gauge ? { v: key } : { q: key });
      joinQueue(arena, 'b', 'B', 0, 'hammer');
      stepDuel(arena, COUNTDOWN_MS);
      const { match } = arena;
      setPose(match, 'a', { ...from, y: 0, ry: 0 });
      setPose(match, 'b', { x: 0.6, y: 0, z: from.z + 3.4, ry: 0 });
      match.fighters.a.gauge = GAUGE.max;
      const res = useSkill(match, 'a', 0, COUNTDOWN_MS, s.gauge ? 'v' : 'q', { put });
      const want = Math.min(put, s.reach);
      assert.ok(Math.abs(res.x) < 0.02 && Math.abs(res.z - clampArena(from.z + want, halfOf(obstacles))) < 0.35, `${key} ${put} → ${res.x},${res.z}`);
      const plan = reachOf(key, { from, ry: 0, put, foes: [{ x: 0.6, z: from.z + 3.4 }], obstacles });
      const mid = plan.land ?? { x: (plan.shapes[0].a.x + plan.shapes[0].b.x) / 2, z: (plan.shapes[0].a.z + plan.shapes[0].b.z) / 2 };
      if (key !== 'loom') assert.ok(Math.hypot(mid.x - res.x, mid.z - res.z) < 0.05, key);
    }
  }
  assert.equal(aimedSpec(SKILLS.thrown, 2), SKILLS.thrown, 'ท่าที่เลือกได้แค่ทิศ ไม่รับจุดลง');
  for (const bad of [NaN, '3', null, undefined]) assert.equal(aimedSpec(SKILLS.leap, bad), SKILLS.leap);
});

test('ช่วยเล็งเบนเข้าหาคู่เฉพาะตอนล็อก · เล็งเองต้องไปตามที่เล็งเป๊ะ', () => {
  const wide = 0.2; // เล็งเฉียดคู่ไปนิดเดียว (ในมุมที่ server ช่วยเบน)
  const angleOf = (own) => {
    const arena = createArena({ map: 'stone' });
    joinQueue(arena, 'a', 'A', 0, 'bow');
    joinQueue(arena, 'b', 'B', 0, 'hammer');
    stepDuel(arena, COUNTDOWN_MS);
    const { match } = arena;
    setPose(match, 'a', { x: 0, y: 0, z: -3, ry: 0 });
    setPose(match, 'b', { x: 0, y: 0, z: 3, ry: 0 });
    charge(match, 'a', true, wide, COUNTDOWN_MS);
    charge(match, 'a', false, wide, COUNTDOWN_MS + CHARGE.full, own);
    for (let now = COUNTDOWN_MS + CHARGE.full; now < COUNTDOWN_MS + CHARGE.full + 600;) {
      now += TICK;
      const shot = stepDuel(arena, now).find((e) => e.type === 'shot');
      if (shot) return Math.atan2(shot.vx, shot.vz);
    }
    return NaN;
  };
  assert.ok(Math.abs(angleOf(true) - wide) < 0.01);
  assert.ok(Math.abs(angleOf(false)) < wide - 0.05);
});

// ---------- ท่าชาร์จ ----------
for (const [cls, key] of CLASS_KINDS.map((c) => [c, CLASS_CHARGE[c]])) {
  test(`ชาร์จ ${key}: เขตที่เห็นตรงกับที่โดนจริง`, () => {
    const rand = seeded(CLASS_KINDS.indexOf(cls) * 53 + 7);
    const spec = CHARGES[key];
    const seen = { near: 0, far: 0 };
    const { obstacles } = createStone();
    for (let i = 0; i < 900 && (seen.near < 12 || seen.far < 12); i += 1) {
      const a = { x: (rand() - 0.5) * 8, z: (rand() - 0.5) * 8 };
      const ry = rand() * 6.28;
      const d = 1 + rand() * 7;
      const off = ry + (rand() - 0.5) * 1.2;
      const b = { x: a.x + Math.sin(off) * d, z: a.z + Math.cos(off) * d };
      if (Math.max(Math.abs(b.x), Math.abs(b.z)) > ARENA_HALF - 0.6 || [a, b].some((p) => inPillar(p.x, p.z, BODY_RADIUS + 0.1, obstacles))) continue;
      const plan = reachOf(key, { from: a, ry, obstacles, spec });
      const short = shortOf(plan, b);
      const kind = short === 0 && [-0.25, 0.25].every((x) => shortOf(plan, { x: b.x + x, z: b.z + x }) === 0) ? 'near' : short > EDGE + (spec.speed ?? 0) * 0.05 ? 'far' : null;
      if (!kind || seen[kind] >= 12) continue;
      seen[kind] += 1;
      const arena = createArena({ map: 'stone' });
      joinQueue(arena, 'a', 'A', 0, cls);
      joinQueue(arena, 'b', 'B', 0, 'hammer');
      stepDuel(arena, COUNTDOWN_MS);
      const { match } = arena;
      setPose(match, 'a', { ...a, y: 0, ry });
      setPose(match, 'b', { ...b, y: 0, ry });
      charge(match, 'a', true, ry, COUNTDOWN_MS);
      let now = COUNTDOWN_MS + CHARGE.full + 50;
      assert.ok(charge(match, 'a', false, ry, now, true).windup);
      if (plan.land) setPose(match, 'a', { ...plan.land, y: 0, ry }); // เครื่องคนเล่นเป็นคนพาตัวพุ่งเอง
      let hits = 0;
      for (const end = now + 3500; now < end && !hits;) {
        now += TICK;
        match.fighters.b.pose = { ...match.fighters.b.pose, ...b, y: 0 };
        hits += stepDuel(arena, now).filter((e) => e.type === 'hit' && e.target === 'b').length;
      }
      assert.equal(hits > 0, kind === 'near', `${key} ${kind} ห่าง ${d.toFixed(2)} ขาด ${short.toFixed(2)}`);
    }
    assert.ok(seen.near >= 5 && seen.far >= 5, `${key} ${JSON.stringify(seen)}`);
  });
}

// ---------- ปุ่ม ----------
function rig({ instant = () => false, far = 0, foe = { ry: 1, d: 5 } } = {}) {
  const log = [];
  const state = { alive: true, foe, looks: [] };
  const view = { show: () => log.push('show'), hide: () => log.push('hide') };
  const aim = createDuelAim({ view, use: (slot, a) => { log.push(`use ${slot}`); state.aim = a; }, instant, alive: () => state.alive, reachOf: () => far, lock: () => state.foe, look: (what, now, a) => { state.looks.push(a); return { plan: {}, text: 'x' }; } });
  return { aim, log, state, count: (k) => log.filter((x) => x === k).length };
}
test('แตะเร็ว = ออกท่าตอนปล่อยโดยไม่วาดเขต · กดค้าง = เห็นเขตก่อน แล้วปล่อยถึงออก', () => {
  const tap = rig();
  tap.aim.press('q', 0);
  assert.equal(tap.aim.tick(80), null);
  assert.equal(tap.count('use q'), 0);
  tap.aim.release('q');
  assert.deepEqual([tap.count('show'), tap.count('use q')], [0, 1]);
  const hold = rig();
  hold.aim.press('q', 0);
  assert.equal(hold.aim.tick(200).text, 'x');
  assert.equal(hold.aim.slot(), 'q');
  hold.aim.release('q');
  assert.deepEqual([hold.count('show'), hold.count('hide'), hold.count('use q')], [1, 1, 1]);
  hold.aim.release('q');
  assert.equal(hold.count('use q'), 1, 'ปล่อยซ้ำต้องไม่ออกซ้ำ');
});
test('ยกเลิก / เปลี่ยนไปกดอีกท่า / แพ้ระหว่างค้าง = ท่าเดิมไม่ออก · ท่าที่ต้องไวออกทันทีตอนกด', () => {
  const a = rig();
  a.aim.press('q', 0);
  assert.equal(a.aim.cancel(), true);
  assert.equal(a.aim.cancel(), false);
  a.aim.release('q');
  a.aim.press('q', 0);
  a.aim.press('v', 50);
  a.aim.release('q');
  assert.equal(a.count('use q'), 0);
  a.aim.release('v');
  assert.equal(a.count('use v'), 1);
  const b = rig();
  b.aim.press('r', 0);
  b.state.alive = false;
  assert.equal(b.aim.tick(300), null);
  b.aim.release('r');
  assert.equal(b.count('use r'), 0);
  const c = rig({ instant: () => true });
  c.aim.press('q', 0);
  assert.equal(c.count('use q'), 1);
  c.aim.release('q');
  assert.equal(c.count('use q'), 1);
});

test('กดค้าง: ล็อกตามคู่ที่ขยับ · ปล่อยแล้วใช้ทิศจริงแม้ภาพยังหมุนตามไม่ทัน · แตะเร็วก็ล็อกให้', () => {
  const r = rig({ far: 6 });
  r.aim.press('q', 0);
  r.aim.tick(200);
  r.state.foe = { ry: -2, d: 3 };
  r.aim.tick(216);
  assert.ok(Math.abs(r.state.looks.at(-1).ry - 1) < 0.4, 'ภาพต้องไม่กระโดดไปทิศใหม่ในเฟรมเดียว');
  r.aim.release('q');
  assert.deepEqual(r.state.aim, { ry: -2 });
  r.aim.press('q', 1000);
  r.aim.release('q');
  assert.deepEqual(r.state.aim, { ry: -2 });
});
