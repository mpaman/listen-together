import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera } from 'three';
import { mapFlight } from '../public/roof-view.js';

test('กล้องบินหมุนได้รอบ ขึ้นลงตามปุ่ม ซูมไปตามสายตา แล้วปล่อยปุ่มได้โดยไม่เปลี่ยน FOV', () => {
  const camera = new PerspectiveCamera(53, 16 / 9, 0.1, 600);
  camera.position.y = 20;
  const view = mapFlight(camera);
  view.enter();
  view.key('KeyW', true);
  view.update(0.5);
  assert.ok(camera.position.z < -4);
  view.turn(Math.PI, 0);
  view.update(0.5);
  assert.ok(Math.abs(camera.position.z) < 0.001);
  view.release();
  view.hold(1, 'up');
  view.hold(2, 'left');
  view.update(0.5);
  assert.ok(camera.position.y > 20 && camera.position.x > 0);
  view.hold(1, null);
  view.hold(2, null);
  const before = camera.position.clone();
  view.update(0.5);
  assert.ok(camera.position.equals(before));
  view.turn(0, Math.PI / 4);
  view.zoom(0.8);
  assert.ok(camera.position.y < before.y && camera.position.z > before.z);
  view.exit();
  assert.equal(view.active(), false);
  assert.equal(camera.fov, 53);
});

test('บินในลานเดิมไม่หลุดขอบ และความเร็วไม่เปลี่ยนตาม FPS', () => {
  for (const fps of [30, 60]) {
    const camera = new PerspectiveCamera();
    camera.position.y = 5;
    const view = mapFlight(camera);
    view.enter();
    view.key('KeyD', true);
    for (let i = 0; i < 2 * fps; i += 1) view.update(1 / fps);
    assert.ok(Math.abs(camera.position.x - 18) < 0.001);
    view.key('KeyE', true);
    view.key('ShiftLeft', true);
    for (let i = 0; i < 8 * fps; i += 1) view.update(1 / fps);
    assert.ok(camera.position.x <= 57 && camera.position.y <= 49);
  }
});
