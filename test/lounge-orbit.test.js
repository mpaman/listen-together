import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boomLimit, clampPitch, clearAt, easeBoom, orbit, PITCH_ARENA, PITCH_LOW, PITCH_MAX } from '../public/lounge-orbit.js';
import { cameraFree, islands } from '../public/sky-land.js';
import { ROOF, ROOF_CAMERA } from '../public/roof-land.js';

const focus = { x: 0, y: 0.6, z: 1 };
const pitches = Array.from({ length: 27 }, (_, i) => PITCH_LOW + (PITCH_MAX - PITCH_LOW) * i / 26);

test('หมุนได้รอบตัว และกล้องไม่ต่ำกว่าจุดมองสักมุม', () => {
  for (let a = 0; a < 64; a += 1) for (const pitch of pitches) {
    const yaw = a / 64 * Math.PI * 2, p = orbit(focus, yaw, pitch, 12);
    assert.ok(p.y >= focus.y - 1e-9, `มุดพื้นที่ ${yaw},${pitch}`);
    // ทิศราบจากกล้องไปตัวละครต้องตรงกับมุมที่หมุน
    const flat = Math.hypot(p.x - focus.x, p.z - focus.z);
    assert.ok(Math.abs((p.x - focus.x) / flat - Math.sin(yaw)) < 1e-9 && Math.abs((p.z - focus.z) / flat - Math.cos(yaw)) < 1e-9);
  }
});

test('เงยตามที่ลากจริง และผ่านระดับสายตาโดยภาพไม่กระโดด', () => {
  const angle = (pitch, boom) => { const p = orbit(focus, 0.7, pitch, 12, boom); return Math.atan2(p.look.y - p.y, Math.hypot(p.look.x - p.x, p.look.z - p.z)); };
  for (const boom of [1, 0.4]) for (const pitch of pitches) assert.ok(Math.abs(angle(pitch, boom) + pitch) < 1e-6);
  const a = orbit(focus, 0, 0.0005, 12), b = orbit(focus, 0, -0.0005, 12);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.03);
  assert.equal(clampPitch(-9), PITCH_LOW);
  assert.equal(clampPitch(-9, PITCH_ARENA), PITCH_ARENA);
  assert.equal(clampPitch(9), PITCH_MAX);
});

// ยืนเบียดระหว่างกระบะกับขอบปูน กล้องอยู่ในระยะเผื่อได้ แต่ต้องไม่จมในเนื้อของ
const sunk = (p) => ROOF_CAMERA.walls.some((w) => p.y < w.y1 && Math.abs(p.x - w.x) < w.hx + 0.05 && Math.abs(p.z - w.z) < w.hz + 0.05);
test('ดาดฟ้า: ยืนมุมไหน หมุนทางไหน กล้องไม่อยู่ในบ้าน ในจอ หรือนอกขอบตึกตอนมองต่ำ', () => {
  for (const [x, z] of [[0, 1], [0, 5], [-10, 7.25], [7.6, -7.6], [-6, -7], [-6.2, -3], [0, -5.5], [10.2, 3.5]]) {
    for (let a = 0; a < 48; a += 1) for (const pitch of pitches) {
      const at = { x, y: 0.6, z }, yaw = a / 48 * Math.PI * 2, k = boomLimit(at, yaw, pitch, 12.6, (q) => clearAt(q, ROOF_CAMERA));
      const p = orbit(at, yaw, pitch, 12.6, k);
      assert.ok(k > 0 && k <= 1 && !sunk(p), `${x},${z} ${yaw.toFixed(2)} ${pitch.toFixed(2)}`);
      if (p.y < 1.15) assert.ok(p.x > ROOF.x0 + 0.2 && p.x < ROOF.x1 - 0.2 && p.z > ROOF.z0 + 0.2 && p.z < ROOF.z1 - 0.2, "จมในขอบปูน");
    }
  }
});

test('ผนังบังแล้วหลบไว พ้นแล้วค่อย ๆ ถอย', () => {
  assert.ok(1 - easeBoom(1, 0.3, 0.05) > 0.4);
  assert.ok(easeBoom(0.3, 1, 0.05) < 0.45);
  assert.equal(easeBoom(1, 0.3, 0), 0.3);
  assert.equal(easeBoom(0.3, 1, 0), 0.3);
});

test('ด่านเหนือเมฆ: หมุนรอบแท่นไหนกล้องก็ไม่จมในแท่นหรือหอ', () => {
  for (const p of islands) for (let a = 0; a < 32; a += 1) for (const pitch of pitches) {
    const at = { x: p.x, y: p.y + 1.12, z: p.z }, yaw = a / 32 * Math.PI * 2;
    const view = orbit(at, yaw, pitch, 6.4, boomLimit(at, yaw, pitch, 6.4, cameraFree));
    for (const q of islands) assert.ok(Math.hypot(view.x - q.x, view.z - q.z) > q.r || view.y > q.y || view.y < q.y - 0.8, `${yaw} ${pitch}`);
  }
});
