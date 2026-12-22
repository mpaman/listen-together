import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIM, assistAim, recordTrail, seenPoses, velocityOf, withGrace } from '../server/duel-aim.js';
import { attack, createArena, createMatch, setPose, stepDuel } from '../server/duel.js';
import { COUNTDOWN_MS, WEAPONS } from '../public/arena-rules.js';

const at = (x, z, y = 0) => ({ pose: { x, y, z, ry: 0 } });
const SWORD = WEAPONS.sword;

test('assistAim: หันตามคู่ในมุม แต่ไม่เกินที่จำกัด', () => {
  const me = at(0, 0);
  const small = assistAim(me, [at(0.2, 2)], 0, SWORD, 0);
  assert.ok(Math.abs(small - Math.atan2(0.2, 2)) < 1e-9);
  assert.ok(Math.abs(assistAim(me, [at(1.4, 1.6)], 0, SWORD, 0) - AIM.turn) < 1e-9);
});

test('assistAim: คู่อยู่นอกมุม/ไกลเกินระยะ = ทิศเดิม', () => {
  assert.equal(assistAim(at(0, 0), [at(2, 0)], 0, SWORD, 0), 0);
  assert.equal(assistAim(at(0, 0), [at(0.5, 8)], 0, SWORD, 0), 0);
});

test('assistAim: ลูกยิงดักหน้าคู่ที่กำลังวิ่ง', () => {
  const foe = at(0, 6);
  for (let i = 0; i <= 4; i += 1) {
    foe.pose = { ...foe.pose, x: i * 0.2 };
    recordTrail(foe, i * 50);
  }
  const ry = assistAim(at(0, 0), [foe], 0, WEAPONS.bow, 200);
  assert.ok(velocityOf(foe, 200).vx > 3);
  assert.ok(ry > Math.atan2(0.8, 6), 'เล็งล้ำหน้าตำแหน่งปัจจุบัน');
});

test('seenPoses: นับตำแหน่งที่เพิ่งผ่านในช่วง rewind · ความสูงใช้ค่าปัจจุบัน', () => {
  const f = at(0, 0);
  recordTrail(f, 100);
  f.pose = { ...f.pose, x: 1, y: 1 };
  recordTrail(f, 150);
  assert.deepEqual(seenPoses(f, 100 + AIM.rewind).map((p) => [p.x, p.y]), [[1, 1], [0, 1], [1, 1]]);
  assert.equal(seenPoses(f, 800).length, 1, 'เก่าเกินไม่นับ');
});

test('withGrace: เผื่อระยะท่าประชิด/รอบตัว ไม่เผื่อค้อนทุบ (วงแดงต้องตรง)', () => {
  assert.ok(withGrace(SWORD).range > SWORD.range);
  assert.equal(withGrace(WEAPONS.hammer).range, WEAPONS.hammer.range);
  assert.equal(withGrace(WEAPONS.hammer).radius, WEAPONS.hammer.radius);
});

function duel(a, b, x) {
  const m = createMatch(createArena({ map: 'stone' }), [{ id: a, name: 'A', cls: 'spear' }, { id: b, name: 'B', cls: 'sword' }], 0);
  // คงกรณีระยะหอกเดิมเพื่อทดสอบการชดเชยเวลา แม้จะซ่อนอาชีพจากเกมแล้ว
  m.fighters[a].weapon = 'spear';
  const arena = { matches: new Map([[m.id, m]]), queue: [], lobby: [], challenges: new Map(), wins: new Map() };
  stepDuel(arena, COUNTDOWN_MS, 0.05);
  m.obstacles = [];
  setPose(m, a, { x: 0, y: 0, z: 0, ry: 0 });
  setPose(m, b, { x: 0, y: 0, z: 2.8, ry: 0 });
  attack(m, a, 0, COUNTDOWN_MS + 50);
  setPose(m, b, { x, y: 0, z: 2.8, ry: 0 });
  const out = [];
  for (let t = 100; t <= 500; t += 50) out.push(...stepDuel(arena, COUNTDOWN_MS + t, 0.05));
  return out.some((e) => e.type === 'hit');
}
test('คู่ขยับข้างนิดเดียวตอนท่าจะเข้า: คนจริงตีโดน · บอทไม่ได้ตัวช่วย · ขยับไกลจริง = หลบได้', () => {
  assert.equal(duel('p1', 'p2', 1.2), true);
  assert.equal(duel('npc:1', 'p2', 1.2), false);
  assert.equal(duel('p1', 'p2', 2.6), false);
});
