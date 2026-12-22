import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, charge, createArena, joinQueue, setPose, stepDuel, useSkill } from '../server/duel.js';
import { startBotMatch, tickBot } from '../server/duel-bot.js';
import { attackSpec, CHARGE, chargeSpec, CHARGES, CLASS_CHARGE, CLASS_KINDS, COMBO_WINDOW, COMBOS, COUNTDOWN_MS, HP_MAX, nextComboStep, WEAPONS } from '../public/arena-rules.js';

// แมตช์ A (อาชีพ clsA) vs B · A ยืน (0,0) หัน +z · B อยู่หน้า A ห่าง gap m หันกลับมาหา A
function duel(clsA, clsB = 'sword', gap = 1.5) {
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, clsA);
  joinQueue(arena, 'b', 'B', 0, clsB);
  const t = COUNTDOWN_MS;
  stepDuel(arena, t);
  const match = arena.match;
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: gap, ry: Math.PI });
  return { arena, match, t };
}
function advance(arena, from, ms) {
  const events = [];
  for (let now = from + 50; now <= from + ms; now += 50) events.push(...stepDuel(arena, now));
  return events;
}
const hitsOn = (events, id) => events.filter((e) => e.type === 'hit' && e.target === id);
// ตีต่อเนื่อง n ครั้ง กดทันทีที่พร้อม · คืนรายการ step + ดาเมจที่โดน
function chain(arena, match, t, n) {
  const out = [];
  let now = t;
  for (let i = 0; i < n; i += 1) {
    const res = attack(match, 'a', 0, now);
    const ev = hitsOn(advance(arena, now, res.windup + 50), 'b')[0];
    match.fighters.b.hp = HP_MAX; // เติมเลือดกันจบแมตช์กลางทาง
    out.push({ step: res.step, dmg: ev?.dmg });
    now = match.fighters.a.readyAt;
  }
  return out;
}

test('ทุกจังหวะคอมโบชี้ท่าที่มีจริง · จังหวะสุดท้ายแรงกว่าจังหวะแรกและง้างนานกว่า', () => {
  for (const [kind, steps] of Object.entries(COMBOS)) {
    assert.ok(WEAPONS[kind], kind);
    const first = attackSpec(kind, 0);
    const last = attackSpec(kind, steps.length - 1);
    assert.ok(last.heavy, `${kind} จังหวะสุดท้ายต้อง heavy`);
    assert.ok(last.dmg > first.dmg, `${kind} จังหวะสุดท้ายต้องแรงกว่า`);
    assert.ok(last.windup > first.windup, `${kind} จังหวะสุดท้ายต้องง้างนานกว่า (หลบได้)`);
  }
  // อาวุธที่ไม่มีคอมโบ = ค่าเดิม
  assert.equal(attackSpec('bow', 2).dmg, WEAPONS.bow.dmg);
});

test('nextComboStep: ต่อในช่วงเวลา = +1 · ครบชุดวนกลับ · เลยเวลา = เริ่มใหม่', () => {
  assert.equal(nextComboStep('sword', 0, 100, 200), 1);
  assert.equal(nextComboStep('sword', 1, 100, 200), 2);
  assert.equal(nextComboStep('sword', 2, 100, 200), 0);
  assert.equal(nextComboStep('sword', 0, 300, 200), 0);
  assert.equal(nextComboStep('bow', 0, 100, 200), 0);
});

test('ดาบตีติดกัน 3 ครั้ง: จังหวะ 1-2-3 · ครั้งที่ 3 แรงสุด · ครั้งที่ 4 วนกลับจังหวะแรก', () => {
  const { arena, match, t } = duel('sword');
  const out = chain(arena, match, t, 4);
  assert.deepEqual(out.map((o) => o.step), [0, 1, 2, 0]);
  assert.equal(out[2].dmg, attackSpec('sword', 2).dmg);
  assert.ok(out[2].dmg > out[0].dmg);
});

test('เว้นจังหวะนานเกิน COMBO_WINDOW = เริ่มจังหวะแรกใหม่', () => {
  const { match, t } = duel('sword');
  attack(match, 'a', 0, t);
  const later = match.fighters.a.readyAt + COMBO_WINDOW + 1;
  assert.equal(attack(match, 'a', 0, later).step, 0);
});

test('โดนตีเข้า / กลิ้ง = คอมโบขาด', () => {
  const { arena, match, t } = duel('sword');
  attack(match, 'a', 0, t);
  attack(match, 'b', Math.PI, t);
  advance(arena, t, 300);
  assert.equal(match.fighters.a.comboUntil, 0);
  const two = duel('sword');
  attack(two.match, 'a', 0, two.t);
  act(two.match, 'a', 'roll', two.t + 200);
  assert.equal(two.match.fighters.a.comboUntil, 0);
});

test('ทุกอาชีพมีท่าชาร์จ · ชาร์จสั้นเกิน = ยกเลิก ไม่ออกท่า', () => {
  for (const kind of CLASS_KINDS) assert.ok(CHARGES[CLASS_CHARGE[kind]], `${kind} ไม่มีท่าชาร์จ`);
  const { match, t } = duel('sword');
  assert.deepEqual(charge(match, 'a', true, 0, t), { charge: 'thrust', on: true });
  assert.deepEqual(charge(match, 'a', false, 0, t + CHARGE.min - 50), { charge: 'thrust', on: false });
  assert.equal(match.pending.length, 0);
});

// ยังทดสอบเครื่องยนต์คอมโบตามข้อมูลแมตช์เดิมได้ แม้จะปิดการเลือกหอก
test('ชาร์จเต็ม = ดาเมจเต็ม · ชาร์จขั้นต่ำ = ดาเมจลดตาม minMult', () => {
  const full = duel('spear', 'sword', 3.5);
  full.match.fighters.a.cls = full.match.fighters.a.weapon = 'spear';
  charge(full.match, 'a', true, 0, full.t);
  const res = charge(full.match, 'a', false, 0, full.t + CHARGE.full);
  assert.equal(res.power, 1);
  const ev = hitsOn(advance(full.arena, full.t + CHARGE.full, res.windup + 50), 'b')[0];
  assert.equal(ev.dmg, CHARGES.pierce.dmg);
  assert.ok(ev.heavy);

  const weak = duel('spear', 'sword', 3.5);
  weak.match.fighters.a.cls = weak.match.fighters.a.weapon = 'spear';
  charge(weak.match, 'a', true, 0, weak.t);
  const r2 = charge(weak.match, 'a', false, 0, weak.t + CHARGE.min);
  const ev2 = hitsOn(advance(weak.arena, weak.t + CHARGE.min, r2.windup + 50), 'b')[0];
  assert.equal(ev2.dmg, chargeSpec('pierce', 0).dmg);
});

test('แทงทะลวง (หอก) ทะลุการบล็อก: ยกการ์ดก็โดนเต็ม', () => {
  const { arena, match, t } = duel('spear', 'sword', 3.5);
  match.fighters.a.cls = match.fighters.a.weapon = 'spear';
  act(match, 'b', 'block', t, true);
  charge(match, 'a', true, 0, t);
  const res = charge(match, 'a', false, 0, t + CHARGE.full);
  const ev = hitsOn(advance(arena, t + CHARGE.full, res.windup + 50), 'b')[0];
  assert.ok(ev.blocked);
  assert.equal(ev.dmg, CHARGES.pierce.dmg);
});

test('โดนตีระหว่างชาร์จ = หลุด ปล่อยแล้วไม่ออกท่า', () => {
  const { arena, match, t } = duel('sword');
  charge(match, 'a', true, 0, t);
  attack(match, 'b', Math.PI, t);
  advance(arena, t, 300);
  assert.equal(match.fighters.a.chargeFrom, 0);
  assert.equal(charge(match, 'a', false, 0, t + CHARGE.full), null);
});

test('ชาร์จอยู่ตีปกติไม่ได้ · ยังติด cooldown ตอนปล่อย = เลื่อนออกท่าไปตอนพร้อม', () => {
  const { match, t } = duel('hammer');
  attack(match, 'a', 0, t);
  charge(match, 'a', true, 0, t + 100);
  assert.equal(attack(match, 'a', 0, t + 2000), null);
  const readyAt = match.fighters.a.readyAt;
  const res = charge(match, 'a', false, 0, t + 600);
  assert.equal(res.windup, readyAt - (t + 600) + CHARGES.quake.windup);
});

test('แทงหลัง (นักฆ่า): อยู่ข้างหลังคู่ = ดาเมจ ×2 · อยู่ข้างหน้า = ปกติ', () => {
  const back = duel('dagger');
  setPose(back.match, 'b', { x: 0, y: 0, z: 1.2, ry: 0 }); // หันหนีไปทาง +z = หลังให้ A
  charge(back.match, 'a', true, 0, back.t);
  const r = charge(back.match, 'a', false, 0, back.t + CHARGE.full);
  const ev = hitsOn(advance(back.arena, back.t + CHARGE.full, r.windup + 50), 'b')[0];
  assert.ok(ev.backstab);
  assert.equal(ev.dmg, CHARGES.backstab.dmg * CHARGES.backstab.back);

  const front = duel('dagger', 'sword', 1.2);
  charge(front.match, 'a', true, 0, front.t);
  const r2 = charge(front.match, 'a', false, 0, front.t + CHARGE.full);
  const ev2 = hitsOn(advance(front.arena, front.t + CHARGE.full, r2.windup + 50), 'b')[0];
  assert.equal(ev2.backstab, undefined);
  assert.equal(ev2.dmg, CHARGES.backstab.dmg);
});

test('ทุบแผ่นดิน (คนเถื่อน): โดนรอบตัว + มึน · กระโดดลอยอยู่ = รอด', () => {
  const { arena, match, t } = duel('hammer');
  setPose(match, 'b', { x: -2, y: 0, z: -1, ry: 0 }); // ข้างหลังเฉียง
  charge(match, 'a', true, 0, t);
  const r = charge(match, 'a', false, 0, t + CHARGE.full);
  const ev = hitsOn(advance(arena, t + CHARGE.full, r.windup + 50), 'b')[0];
  assert.equal(ev.stun, CHARGES.quake.stun);

  const jump = duel('hammer');
  setPose(jump.match, 'b', { x: 0, y: 1, z: 1.5, ry: Math.PI });
  charge(jump.match, 'a', true, 0, jump.t);
  const r2 = charge(jump.match, 'a', false, 0, jump.t + CHARGE.full);
  assert.equal(hitsOn(advance(jump.arena, jump.t + CHARGE.full, r2.windup + 50), 'b').length, 0);
});

test('อุกกาบาต (จอมเวท): ลูกยิงบอกขนาดให้หน้าเว็บ · โดนใช้ดาเมจตามพลังชาร์จ', () => {
  const { arena, match, t } = duel('staff', 'sword', 4);
  charge(match, 'a', true, 0, t);
  const r = charge(match, 'a', false, 0, t + CHARGE.full);
  const events = advance(arena, t + CHARGE.full, 1500);
  const shot = events.find((e) => e.type === 'shot');
  assert.equal(shot.size, CHARGES.meteor.size);
  assert.equal(hitsOn(events, 'b')[0].dmg, CHARGES.meteor.dmg);
  assert.ok(r.windup > 0);
});

test('บอทไม่พังตอนคนใช้สกิล/ท่าชาร์จใส่ (เดิม threat อ่าน WEAPONS[undefined])', () => {
  const arena = createArena({ map: 'snow' });
  const { match } = startBotMatch(arena, 'p', 'P', 'normal', 0, null, () => 0.3, 'bow', 'sword');
  stepDuel(arena, COUNTDOWN_MS);
  setPose(match, 'p', { x: 0, y: 0, z: 6, ry: Math.PI });
  useSkill(match, 'p', Math.PI, COUNTDOWN_MS + 10);
  charge(match, 'p', true, Math.PI, COUNTDOWN_MS + 20);
  assert.doesNotThrow(() => {
    for (let now = COUNTDOWN_MS + 50; now < COUNTDOWN_MS + 3000; now += 50) {
      if (now === COUNTDOWN_MS + 1100) charge(match, 'p', false, Math.PI, now);
      tickBot(arena, now, 0.05);
      stepDuel(arena, now);
    }
  });
});

test('บอทระดับยากใช้ท่าชาร์จเองได้ (กดค้าง → ปล่อย)', () => {
  const arena = createArena({ map: 'snow' });
  let seed = 1;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const { match } = startBotMatch(arena, 'p', 'P', 'hard', 0, null, rand, 'sword', 'spear');
  stepDuel(arena, COUNTDOWN_MS);
  const seen = new Set();
  for (let now = COUNTDOWN_MS + 50; now < COUNTDOWN_MS + 30_000 && match.phase === 'fight'; now += 50) {
    setPose(match, 'p', { x: 0, y: 0, z: 2, ry: Math.PI }); // ยืนนิ่งใกล้ๆ ให้บอทเข้ามา
    for (const ev of tickBot(arena, now, 0.05)) if (ev.type === 'charge') seen.add(ev.on === true ? 'start' : ev.on === false ? 'cancel' : 'release');
    stepDuel(arena, now);
    match.fighters.p.hp = HP_MAX;
  }
  assert.ok(seen.has('start'), 'บอทต้องเริ่มชาร์จ');
  assert.ok(seen.has('release'), 'บอทต้องปล่อยท่าชาร์จ');
});
