import test from 'node:test';
import assert from 'node:assert/strict';
import { wallBlocks, boxBlocks, WALL_SIDES } from '../public/arena-view.js';
import { arenaCostume, arenaTints, TINT_GROUPS } from '../public/arena-outfit.js';
import { ARENA_MAPS, SPAWNS } from '../public/arena-rules.js';

const PLUS_Z = ['z', 1];
const spawn = { x: 0, y: 0, z: 6.5 };

test('กล้องก้มต่ำหลังจุดเกิด ซ่อนเฉพาะกำแพงฝั่งกล้อง', () => {
  const low = { x: 0, y: 1.5, z: 13.8 };
  assert.deepEqual(WALL_SIDES.filter((s) => wallBlocks(s, low, spawn)), [PLUS_Z]);
  assert.equal(wallBlocks(PLUS_Z, { x: 0, y: 6.3, z: 11.7 }, spawn), false); // มองจากบน เห็นกำแพงได้ตามปกติ
  assert.equal(wallBlocks(PLUS_Z, { x: 0, y: 1, z: 8 }, spawn), false); // กล้องอยู่ในลาน
});

test('มุมที่ก้ำกึ่งไม่ทำให้กำแพงกะพริบ', () => {
  const foot = { x: 0, y: 0, z: 6.5 };
  const edge = { x: 0, y: 3, z: 13.3 }; // แนวมองผ่านเหนือยอดกำแพงนิดเดียว
  assert.equal(wallBlocks(PLUS_Z, edge, foot), false);
  assert.equal(wallBlocks(PLUS_Z, edge, foot, true), true);
});

test('เสาคั่นหรือกล้องมุดในเสา = บัง · เสาข้างทางไม่นับ', () => {
  const [pillar] = ARENA_MAPS.stone.obstacles; // (-4.5, -4.5)
  assert.equal(boxBlocks(pillar, { x: -4.5, y: 1.5, z: 2 }, { x: -4.5, y: 0, z: -7 }), true);
  assert.equal(boxBlocks(pillar, { x: -4.5, y: 1.5, z: -4.5 }, { x: 0, y: 0, z: -6.5 }), true);
  assert.equal(boxBlocks(pillar, { x: 0, y: 1.5, z: -13 }, { x: 0, y: 0, z: -6.5 }), false);
  assert.equal(boxBlocks(pillar, { x: -4.5, y: 14, z: 0 }, { x: -4.5, y: 0, z: -7 }), false);
});

const pair = (a, b) => [{ id: 'a', cls: a }, { id: 'b', cls: b }];
test('อาชีพซ้ำได้คนละสีทั้งสองฝั่ง และทุกเครื่องได้ผลเดียวกัน', () => {
  const seen = new Set();
  for (let id = 1; id <= 200; id++) {
    const tints = arenaTints(id, pair('sword', 'sword'));
    const [a, b] = [tints.get('a'), tints.get('b')];
    const group = (c) => TINT_GROUPS.findIndex((g) => g.includes(c));
    assert.ok(a > 0 && b > 0 && group(a) !== group(b));
    assert.deepEqual([...arenaTints(id, pair('sword', 'sword'))], [...tints]);
    seen.add(`${a}-${b}`);
  }
  assert.ok(seen.size > 20, 'สีต้องสุ่มจริง ไม่ใช่คู่เดิมทุกแมตช์');
});

test('อาชีพต่างกันใช้สีเดิม · ทีม 2v2 อาชีพเดียวกันทั้งสี่คนไม่ซ้ำสี', () => {
  assert.deepEqual([...arenaTints(3, pair('sword', 'bow')).values()], [0, 0]);
  const four = SPAWNS.concat(SPAWNS).map((_, i) => ({ id: i, cls: 'bow' }));
  assert.equal(new Set(arenaTints(5, four).values()).size, 4);
});

test('ชุดประลอง: สีเดิมไม่ย้อม · อาชีพซ้ำได้สีผ้าหลักกับผ้ารองคนละคู่ทุกเลขสี', () => {
  assert.deepEqual(arenaCostume('sword', 0), { costume: 'sword', tint: null });
  const pairs = TINT_GROUPS.flat().map((n) => arenaCostume('bow', n));
  for (const { costume, tint } of pairs) {
    assert.equal(costume, 'bow');
    assert.match(tint.main, /^#[0-9a-f]{6}$/);
    assert.match(tint.deep, /^#[0-9a-f]{6}$/);
  }
  assert.equal(new Set(pairs.map((p) => p.tint.main)).size, pairs.length);
});
