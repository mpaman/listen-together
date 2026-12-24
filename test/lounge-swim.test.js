import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDiveKey, deepAt, diveBlocked, diveCeil, SWIM_MOVE, SWIM_Y, swimStep } from '../public/lounge-swim.js';
import { swellAt } from '../public/lounge-water.js';
import { blockedAt, deckAt, HALF_X, HALF_Z, PIER, POOL, supportAt, terrainY, WATER_Y } from '../public/lounge-terrain.js';
import { cleanPose, MIN_Y } from '../server/avatar.js';

const BAY = { x: 36, z: 25 };
function swim(body, input, seconds, fps = 60) {
  let now = body;
  for (let i = 0; i < seconds * fps; i += 1) now = { ...now, ...(swimStep(now, input, 1 / fps) ?? {}) };
  return now;
}
const float = { ...BAY, y: SWIM_Y, vy: 0, swim: null };

test('ถึงน้ำลึกแล้วลอยที่ผิว · กดลงถึงก้น · กดขึ้นกลับมาลอย ทุกเฟรมเรต', () => {
  for (const fps of [10, 30, 60, 144]) {
    const up = swim(float, {}, 0.5, fps);
    assert.equal(up.swim, 'surface');
    assert.equal(up.y, SWIM_Y);
    const down = swim(up, { down: true }, 4, fps);
    assert.equal(down.swim, 'dive');
    assert.ok(down.y >= terrainY(BAY.x, BAY.z) && down.y < terrainY(BAY.x, BAY.z) + 0.3, `ก้น ${down.y}`);
    const back = swim(down, { up: true }, 4, fps);
    assert.deepEqual([back.swim, back.y], ['surface', SWIM_Y]);
  }
});

test('ปล่อยปุ่มใต้น้ำแล้วลอยขึ้นเอง ไม่มีใครติดอยู่ก้นอ่าว', () => {
  const down = swim(float, { down: true }, 3);
  assert.equal(swim(down, {}, 14).swim, 'surface');
});

test('ตกจากที่สูงจมก่อนแล้วลอยขึ้น · ตกเบาลอยเลย', () => {
  assert.equal(swimStep({ ...float, y: SWIM_Y + 0.1, vy: -12 }, {}, 1 / 60).swim, 'dive');
  assert.equal(swimStep({ ...float, y: SWIM_Y + 0.05, vy: -5 }, {}, 1 / 60).swim, 'surface');
  assert.equal(swimStep({ ...float, y: 3, vy: -5 }, {}, 1 / 60), null); // ยังอยู่กลางอากาศ
});

test('พุ่งจากผิวน้ำขึ้นสะพานปลาได้ แต่กระโดดปกติไม่ถึง', () => {
  const need = 0.27 - SWIM_Y;
  assert.ok(SWIM_MOVE.leap ** 2 / 44 > need + 0.1);
  assert.ok(7.6 ** 2 / 44 < need);
  assert.ok(blockedAt(30, PIER.z, SWIM_Y));
});

test('ลอดใต้สะพานได้และหัวไม่ทะลุไม้ · โผล่ใต้สะพานไม่ถูกดีดขึ้นไปยืนบนสะพาน', () => {
  const x = PIER.x1 - 0.5, z = PIER.z;
  assert.ok(!diveBlocked(x, z, -2.6));
  const under = swim({ x, z, y: -2.6, vy: 0, swim: 'dive' }, { up: true }, 3);
  assert.equal(under.swim, 'dive');
  assert.ok(under.y + 1.9 < deckAt(x, z));
  assert.equal(under.y, diveCeil(x, z));
});

test('ว่ายใต้น้ำเข้าหาฝั่งแล้วยืนขึ้นเดินต่อได้', () => {
  let body = swim(float, { down: true }, 2);
  let steps = 0;
  while (body.swim && body.x > 20 && steps < 2000) {
    const x = body.x - 0.05;
    if (!diveBlocked(x, body.z, body.y)) body = { ...body, x };
    body = { ...body, ...(swimStep(body, {}, 1 / 60) ?? { swim: null }) };
    steps += 1;
  }
  assert.equal(body.swim, null);
  assert.ok(supportAt(body.x, body.z) >= SWIM_Y);
});

test('วิ่งกด Shift ลงทะเลไม่ดำเอง ต้องปล่อยแล้วกดใหม่', () => {
  const key = createDiveKey();
  assert.equal(key(false, true), false);
  assert.equal(key(true, true), false);
  assert.equal(key(true, false), false);
  assert.equal(key(true, true), true);
  assert.equal(key(false, true), false);
});

test('มีที่ดำน้ำจริง: อ่าวลึกเกินสองช่วงตัว แอ่งน้ำตกดำได้ ลำธารยังเดินลุย', () => {
  let area = 0, low = 0;
  for (let x = -HALF_X; x <= HALF_X; x += 0.5) for (let z = -HALF_Z; z <= HALF_Z; z += 0.5) {
    low = Math.min(low, terrainY(x, z));
    if (terrainY(x, z) < WATER_Y - 2) area += 0.25;
  }
  assert.ok(area > 120, `พื้นที่ดำน้ำ ${area}`);
  assert.ok(low > MIN_Y, `ลึกสุด ${low} ต้องอยู่ในช่วงที่ server รับ`);
  assert.ok(deepAt(POOL.x, POOL.z));
  assert.ok(!deepAt(18, 4)); // กลางลำธารใต้สะพาน
});

test('คลื่นสูงไม่เกินครึ่งฟุตและราบที่ริมฝั่ง · server ส่งท่าว่ายต่อเฉพาะค่าที่รู้จัก', () => {
  for (let t = 0; t < 20; t += 0.7) {
    assert.ok(Math.abs(swellAt(BAY.x, BAY.z, t)) < 0.15);
    assert.equal(Math.abs(swellAt(18, 4, t)), 0);
  }
  const base = { x: 36, y: -3, z: 25, ry: 0 };
  assert.deepEqual(['surface', 'dive', 'fly', undefined].map((swim) => cleanPose({ ...base, swim }).swim), ['surface', 'dive', null, null]);
  assert.equal(cleanPose(base).y, -3);
});
