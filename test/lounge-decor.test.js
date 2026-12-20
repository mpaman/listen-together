import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowerBeds, pebbles } from '../public/lounge-decor.js';
import { HALF_X, HALF_Z, pondRho, rng, terrainY, WATER_Y, nearTable } from '../public/lounge-terrain.js';

function collect() {
  return [...pebbles(rng(19)), ...flowerBeds(rng(63))];
}

test('ของประดับอยู่ในแมพทั้งหมด (ไม่หลุดขอบ)', () => {
  const items = collect();
  assert.ok(items.length > 150, `ของประดับน้อยผิดปกติ: ${items.length}`);
  for (const it of items) {
    assert.ok(Math.abs(it.x) <= HALF_X && Math.abs(it.z) <= HALF_Z, `หลุดแมพ ${it.x},${it.z}`);
  }
});

// เคยเจอ: ทางเดินเส้นขวาง (z≈9) ตัดผ่านสระ → หินริมทางไปลอยบนน้ำ (11-29)
test('ของบนบก (y ≥ 0) ไม่ไปอยู่กลางสระ · ของในสระมีแค่กก/ใบบัว (y < 0)', () => {
  for (const it of collect()) {
    assert.ok(!nearTable(it.x, it.z));
    if (it.y < 0) continue;
    assert.ok(terrainY(it.x, it.z) >= WATER_Y);
    assert.ok(pondRho(it.x, it.z) >= 0.95, `ของบนบกลอยกลางสระ ${it.x.toFixed(2)},${it.z.toFixed(2)}`);
  }
});
