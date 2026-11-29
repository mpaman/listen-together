import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildDecor } from '../public/lounge-decor.js';
import { HALF_X, HALF_Z, inRect, POND } from '../public/lounge-terrain.js';

// เก็บทุกชิ้นที่ buildDecor สั่งวาด (ไม่ต้องมี WebGL)
function collect(env = {}) {
  const items = [];
  const instanced = (_scene, _geo, list) => items.push(...list);
  buildDecor(new THREE.Scene(), {
    rand: (() => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })(),
    instanced,
    free: (x, z, pad) => !inRect(x, z, POND, pad), // เหมือน free() จริงตรงที่กันสระ · ที่เหลือปล่อยหมด
    grassy: () => true,
    trees: [{ x: -10, z: -10 }, { x: 5, z: -12 }],
    ...env,
  });
  return items;
}

test('ของประดับอยู่ในแมพทั้งหมด (ไม่หลุดรั้ว)', () => {
  const items = collect();
  assert.ok(items.length > 300, `ของประดับน้อยผิดปกติ: ${items.length}`);
  for (const it of items) {
    assert.ok(Math.abs(it.x) <= HALF_X && Math.abs(it.z) <= HALF_Z, `หลุดแมพ ${it.x},${it.z}`);
  }
});

// เคยเจอ: ทางเดินเส้นขวาง (z≈9) ตัดผ่านสระ → หินริมทางไปลอยบนน้ำ (11-29)
test('ของบนบก (y ≥ 0) ไม่ไปอยู่กลางสระ · ของในสระมีแค่กก/ใบบัว (y < 0)', () => {
  const inner = { x0: POND.x0 + 0.5, x1: POND.x1 - 0.5, z0: POND.z0 + 0.5, z1: POND.z1 - 0.5 };
  for (const it of collect()) {
    if (it.y < 0) continue;
    assert.ok(!inRect(it.x, it.z, inner), `ของบนบกลอยกลางสระ ${it.x.toFixed(2)},${it.z.toFixed(2)}`);
  }
});

test('free() ห้ามทุกที่ → เหลือแค่ของในสระ/หินริมทาง (ที่ไม่ได้ขึ้นกับ free)', () => {
  const items = collect({ free: () => false });
  // ต้นไม้ยังมี (เห็ดโคนต้นไม่เช็ค free) → อนุญาตเห็ดด้วย · ที่เหลือต้องไม่มีพุ่มไม้/หญ้าสูง/ดอกไม้หลุดมา
  const landNotPathOrTree = items.filter((it) => it.y >= 0 && !(Math.abs(it.x) <= 1.6 || Math.abs(it.z - 9) <= 1.6) && ![-10, 5].some((tx) => Math.abs(it.x - tx) < 1.2));
  assert.equal(landNotPathOrTree.length, 0);
});
