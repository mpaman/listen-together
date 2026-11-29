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
    trees: [{ x: -10, z: -10 }, { x: 5, z: -12 }],
    ...env,
  });
  return items;
}

test('ของประดับอยู่ในแมพทั้งหมด (ไม่หลุดรั้ว)', () => {
  const items = collect();
  assert.ok(items.length > 150, `ของประดับน้อยผิดปกติ: ${items.length}`);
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
