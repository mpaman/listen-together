import test from 'node:test';
import assert from 'node:assert/strict';
import { wallBlocks, boxBlocks, WALL_SIDES } from '../public/arena-view.js';
import { arenaLook, arenaTints, TINT_GROUPS } from '../public/arena-outfit.js';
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

test('ชุดประลองล้างชุดที่แต่งเอง แต่เก็บหน้าและปีก และไม่แก้ชุดเดิม', () => {
  const mine = { cls: 1, skin: 2, mood: 3, glasses: 1, wing: 2, wingColor: 4, hat: 3, back: 1, armor: 8, arms: 8, legs: 8, helm: 1, mantle: 1, body: 5, outfit: 6, legsColor: 7 };
  const before = structuredClone(mine);
  const look = arenaLook(mine, 0, 3);
  for (const slot of ['armor', 'arms', 'legs', 'helm', 'mantle']) assert.ok(!look[slot]);
  for (const key of ['body', 'outfit', 'armsColor', 'legsColor', 'helmColor']) assert.equal(look[key], 3);
  assert.deepEqual([look.cls, look.skin, look.mood, look.glasses, look.wing, look.wingColor, look.hat], [0, 2, 3, 1, 2, 4, 0]);
  assert.deepEqual(mine, before);
});
