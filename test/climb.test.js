import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createClimb, dropThin, NONE } from '../public/climb-core.js';
import { pushOutOfBlocks } from '../public/lounge-world.js';

const GRID = { x0: 0, z0: 0, w: 60, h: 60, cell: 0.1 };
const field = (fill) => Float32Array.from({ length: 3600 }, (_, i) => fill((i % 60 + 0.5) / 10, (Math.floor(i / 60) + 0.5) / 10) ?? NONE);
const inside = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
// โซฟา: เบาะสูง .45 พนักด้านหลังสูง .9 · หลังคาสูง 3 คลุมโต๊ะสูง .8
const TOP = field((x, z) => (inside(x, z, 1, 3, 1, 1.4) ? 0.9 : inside(x, z, 1, 3, 1.4, 2) ? 0.45 : inside(x, z, 3.5, 5.5, 3.5, 5.5) ? 3 : null));
const UNDER = field((x, z) => (inside(x, z, 4, 5, 4, 5) ? 0.8 : null));
const climb = createClimb(GRID, [TOP, UNDER], () => 0);
const SOFA = { box: true, x: 2, z: 1.5, hx: 1, hz: 0.5, y0: 0, y1: 0.9 };

test('ยืนได้เฉพาะผิวที่เท้าสูงพอ', () => {
  assert.equal(climb.surfaceAt(2, 1.7, 0), -Infinity);
  assert.ok(Math.abs(climb.surfaceAt(2, 1.7, 0.6, 0.05) - 0.45) < 1e-6);
  assert.ok(Math.abs(climb.surfaceAt(2, 1.2, 1, 0.05) - 0.9) < 1e-6);
});

test('ใต้หลังคายืนบนโต๊ะได้ และบนหลังคาไม่ตกทะลุลงโต๊ะ', () => {
  assert.equal(climb.surfaceAt(4.5, 4.5, 0), -Infinity);
  assert.ok(Math.abs(climb.surfaceAt(4.5, 4.5, 1) - 0.8) < 1e-6);
  assert.equal(climb.surfaceAt(4.5, 4.5, 3.2), 3);
});

test('พื้นที่สูงกว่าของไม่นับเป็นของที่เหยียบ', () => {
  const hill = createClimb(GRID, [TOP], () => 0.8);
  assert.equal(hill.surfaceAt(2, 1.7, 1), -Infinity);
});

test('กระโดดสูงพอแล้วเข้าไปเหยียบโซฟาได้ เดินชนจากพื้นยังโดนดันออก', () => {
  const at = (y, lift) => pushOutOfBlocks([SOFA], 2, 1.9, y, (b, x, z) => climb.clears(b, x, z, y, lift));
  assert.deepEqual(at(0.6, 0.05), [2, 1.9]);
  assert.ok(at(0, 0.3)[1] > 2);
});

test('ยืนบนเบาะแล้วเดินชนพนักจะไถตามขอบ ไม่ตกจากโซฟา', () => {
  const from = { x: 2, y: 0.45, z: 1.5 };
  const [x, z] = climb.slide(from, 2.1, 1.35, 0.3);
  assert.equal(x, 2.1);
  assert.equal(z, 1.5);
});

test('ตัดสายไฟบางทิ้ง แต่เก็บขนาดของชิ้นใหญ่ไว้เท่าเดิม', () => {
  const heights = field((x, z) => (inside(x, z, 0, 6, 3, 3.1) ? 2 : inside(x, z, 1, 2, 1, 2) ? 1 : null));
  const clean = dropThin(heights, 60, 60);
  assert.equal(clean.filter((v) => v === 2).length, 0);
  assert.equal(clean.filter((v) => v === 1).length, heights.filter((v) => v === 1).length);
});
