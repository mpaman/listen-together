// กระโดดฟัน (Man 12-04 เลือกแบบ ก: บล็อกกันได้แต่กระเด็นไกล) + ป้าย "กันไม่ทัน!"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, createArena, joinQueue, setPose, stepDuel } from '../server/duel.js';
import { COUNTDOWN_MS, PERFECT_BLOCK, PLUNGE, PLUNGES, plungeWindup, WEAPONS } from '../public/arena-rules.js';

// A (อาชีพ clsA) ยืน (0,0) หัน +z ลอยสูง y · B อยู่หน้า A ห่าง gap m หันกลับมาหา A
function duel(clsA, { clsB = 'sword', gap = 1.5, y = 0.8 } = {}) {
  const arena = createArena({ map: 'snow' });
  joinQueue(arena, 'a', 'A', 0, clsA);
  joinQueue(arena, 'b', 'B', 0, clsB);
  const t = COUNTDOWN_MS;
  stepDuel(arena, t);
  const match = arena.match;
  setPose(match, 'a', { x: 0, y, z: 0, ry: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: gap, ry: Math.PI });
  return { arena, match, t };
}
function advance(arena, from, ms) {
  const events = [];
  for (let now = from + 50; now <= from + ms; now += 50) events.push(...stepDuel(arena, now));
  return events;
}
const hitsOn = (events, id) => events.filter((e) => e.type === 'hit' && e.target === id);

test('กระโดดฟัน: กดตีตอนลอย = ท่าพุ่งลง · ดาเมจตามตาราง · ถึงพื้นตรงจุดลง · คอมโบขาด', () => {
  const { arena, match, t } = duel('sword');
  const res = attack(match, 'a', 0, t, { air: true });
  assert.equal(res.plunge, true);
  assert.equal(res.windup, plungeWindup());
  assert.ok(res.z > 0 && res.z <= PLUNGES.sword.reach, 'พุ่งไปข้างหน้าไม่เกินระยะ');
  const hit = hitsOn(advance(arena, t, res.windup + 50), 'b')[0];
  assert.equal(hit.dmg, PLUNGES.sword.dmg);
  assert.equal(hit.plunge, true);
  assert.equal(hit.heavy, true);
  assert.equal(match.fighters.a.pose.y, 0);
  assert.equal(match.fighters.a.pose.z, res.z);
  assert.equal(match.fighters.a.combo, 0);
  // ลงแล้วชะงัก = ตีต่อทันทีไม่ได้
  assert.ok(match.fighters.a.readyAt >= t + res.windup + PLUNGE.recover);
  assert.equal(attack(match, 'a', 0, t + res.windup + 100), null);
});

test('กระโดดฟัน: ยืนบนพื้น (server ไม่เห็นว่าลอย) = ตีปกติ', () => {
  const { match, t } = duel('sword', { y: 0 });
  const res = attack(match, 'a', 0, t, { air: true });
  assert.equal(res.plunge, undefined);
  assert.equal(res.windup, WEAPONS.sword.windup);
});

test('กระโดดฟัน: ธนู/คทา/มีดคู่ไม่มีท่านี้ (ตีกลางอากาศตามเดิม)', () => {
  for (const kind of ['bow', 'staff', 'dagger']) {
    const { match, t } = duel(kind);
    const res = attack(match, 'a', 0, t, { air: true });
    assert.equal(res.plunge, undefined, kind);
  }
});

test('กระโดดฟัน: คู่เดินออกนอกวงก่อนลง = ไม่โดน (หลบได้)', () => {
  const { arena, match, t } = duel('hammer');
  const res = attack(match, 'a', 0, t, { air: true });
  setPose(match, 'b', { x: 4, y: 0, z: 4, ry: Math.PI });
  assert.equal(hitsOn(advance(arena, t, res.windup + 50), 'b').length, 0);
});

test('กระโดดฟัน แบบ ก: บล็อกกันได้ (ลดดาเมจ) แต่กระเด็นไกล blockKnock', () => {
  const { arena, match, t } = duel('sword');
  act(match, 'b', 'block', t - 1000, true); // ยกการ์ดนานเกินช่วงปัด = บล็อกธรรมดา
  const res = attack(match, 'a', 0, t, { air: true });
  const hit = hitsOn(advance(arena, t, res.windup + 50), 'b')[0];
  assert.equal(hit.blocked, true);
  assert.ok(hit.dmg < PLUNGES.sword.dmg);
  assert.equal(hit.perfect, undefined);
  assert.equal(hit.knock, PLUNGE.blockKnock);
});

test('กระโดดฟัน: โดนปัด = คนกระโดดเสียหลักนานกว่าตีปกติ', () => {
  const { arena, match, t } = duel('sword');
  const res = attack(match, 'a', 0, t, { air: true });
  const hitAt = t + res.windup;
  act(match, 'b', 'block', hitAt - (PERFECT_BLOCK.window - 50), true);
  const hit = hitsOn(advance(arena, t, res.windup + 50), 'b')[0];
  assert.equal(hit.perfect, true);
  assert.equal(hit.dmg, 0);
  assert.equal(hit.stagger, PLUNGE.stagger);
  assert.ok(PLUNGE.stagger > PERFECT_BLOCK.stun);
});

test('ยกการ์ดอยู่แต่โดนจากข้างหลัง = ไม่กัน + บอก guardMiss', () => {
  const { arena, match, t } = duel('sword', { y: 0 });
  setPose(match, 'b', { x: 0, y: 0, z: 1.5, ry: 0 }); // หันหลังให้ a
  act(match, 'b', 'block', t - 1000, true);
  attack(match, 'a', 0, t);
  const hit = hitsOn(advance(arena, t, WEAPONS.sword.windup + 50), 'b')[0];
  assert.equal(hit.blocked, false);
  assert.equal(hit.guardMiss, true);
});
