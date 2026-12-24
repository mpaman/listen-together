import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cleanPose, SEAT_COUNT, spawnPose } from '../server/avatar.js';
import { DEFAULT_MAP, isMap, MAPS, SEATS } from '../public/lounge-maps.js';
import { pushOutOfBlocks } from '../public/lounge-world.js';
import { BLOCKS, DECK, ROOF, ROOF_SEATS, roofLand } from '../public/roof-land.js';
import { atHour, hourOf } from '../public/sky-core.js';
import { STEP_UP } from '../public/lounge-terrain.js';

const free = ({ x, z }, y = roofLand.groundAt(x, z)) => {
  assert.deepEqual([roofLand.clampX(x), roofLand.clampZ(z)], [x, z], `นอกขอบ ${x},${z}`);
  assert.deepEqual(pushOutOfBlocks(BLOCKS, x, z, y), [x, z], `ติดของ ${x},${z}`);
};

// ไล่ช่องละ 25 ซม. ว่าเดินจากจุดเกิดไปถึงไหนได้บ้าง ด้วยฟิสิกส์ชุดเดียวกับเกม
function walkable() {
  const step = 0.25, key = (i, j) => `${i},${j}`, seen = new Set([key(0, 21)]), queue = [[0, 21]];
  while (queue.length) {
    const [i, j] = queue.shift(), y = roofLand.groundAt(i * step, j * step);
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      const x = a * step, z = b * step;
      if (seen.has(key(a, b)) || roofLand.clampX(x) !== x || roofLand.clampZ(z) !== z || roofLand.blockedAt(x, z, y, STEP_UP)) continue;
      const [px, pz] = pushOutOfBlocks(BLOCKS, x, z, roofLand.groundAt(x, z));
      if (px !== x || pz !== z) continue;
      seen.add(key(a, b));
      queue.push([a, b]);
    }
  }
  return ({ x, z }) => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => seen.has(key(Math.round(x / step) + a, Math.round(z / step) + b))));
}

test('แมพเริ่มต้นมีจริง และรับเฉพาะชื่อที่รู้จัก', () => {
  assert.ok(isMap(DEFAULT_MAP) && isMap('park'));
  for (const bad of ['', 'moon', 'toString', '__proto__', null, 1, {}]) assert.equal(isMap(bad), false, String(bad));
  assert.equal(SEATS.length, SEAT_COUNT);
  for (const id of Object.keys(MAPS)) assert.ok(SEATS.some((s) => s.map === id));
});

test('ดาดฟ้า: จุดเกิด มุมชมวิว และจุดลุกจากที่นั่ง โล่งและเดินถึงกันได้หมด', () => {
  const can = walkable();
  for (let i = 0; i < 200; i += 1) {
    const pose = spawnPose(Math.random, 'roof');
    free(pose);
    assert.deepEqual(cleanPose(pose), pose);
  }
  // มุมของดาดฟ้าที่ควรเดินไปดูเมืองได้
  for (const [x, z] of [[-7.6, -2.4], [-8, 1.6], [-5, 6], [0, 5.6], [8.2, -0.8], [6.9, -5.6], [0, -1.6]]) assert.ok(can({ x, z }), `เดินไม่ถึง ${x},${z}`);
  for (const s of ROOF_SEATS) {
    assert.equal(roofLand.groundAt(s.x, s.z), s.y);
    const out = { x: s.x + Math.sin(s.ry) * 0.9, z: s.z + Math.cos(s.ry) * 0.9 };
    free(out);
    assert.ok(can(out), `ลุกแล้วติด ${s.kind}`);
  }
});

test('ดาดฟ้า: ขึ้นชานไม้ได้โดยไม่ต้องกระโดด และออกนอกขอบตึกไม่ได้', () => {
  assert.equal(roofLand.blockedAt(0, DECK.z1 - 0.1, 0, STEP_UP), false);
  for (const v of [-99, 99]) {
    assert.ok(roofLand.clampX(v) > ROOF.x0 && roofLand.clampX(v) < ROOF.x1);
    assert.ok(roofLand.clampZ(v) > ROOF.z0 && roofLand.clampZ(v) < ROOF.z1);
  }
  for (const b of BLOCKS) assert.ok(b.y1 > 0 && b.y1 < 5);
});

test('เปิดเกมบนมือถือ แผงคิวต้องซ่อนไปพร้อมหน้าเว็บข้างใต้', async () => {
  const css = await readFile(new URL('../public/shell.css', import.meta.url), 'utf8');
  assert.match(css, /body\.is-mv-stage :is\(\.app, \.botnav\) \{ visibility: hidden; \}/);
  assert.doesNotMatch(css, /visibility: visible !important/);
});

test('เวลาที่ตั้งเองตรงกับนาฬิกาไทยของวันนั้น ทั้งก่อนและหลังเที่ยงคืนสากล', () => {
  for (const now of [Date.UTC(2026, 11, 24, 3, 20), Date.UTC(2026, 11, 24, 18, 5)]) {
    for (const hour of [0, 7.2, 17.8, 23.75]) {
      const at = atHour(now, hour);
      assert.ok(Math.abs(hourOf(at) - hour) < 1e-6);
      assert.ok(Math.abs(at - now) < 86_400_000);
    }
  }
});
