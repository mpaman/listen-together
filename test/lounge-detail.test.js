import { createRouter } from '../public/lounge-route.js';
import { SPOTS, PLAZA } from '../public/lounge-terrain.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildWorld, pushOutOfBlocks } from '../public/lounge-world.js';
import { PARK_SEATS as SEATS } from '../public/lounge-maps.js';
import { PATHS, HALF_X, HALF_Z, supportAt, groundAt, blockedAt, nearLawn, LAWN } from '../public/lounge-terrain.js';
import { TIERS } from '../public/lounge-settings.js';

test('ลานจริงทุกระดับใช้ทางชนเดียวกันและเปลี่ยนหิมะได้โดยไม่สร้างฉากใหม่', t => {
  // จำลองเฉพาะผิว canvas เพื่อให้ใช้ตำแหน่งชนจากฉากจริงใน Node ได้
  globalThis.matchMedia = () => ({ matches: false });
  const ctx = new Proxy({}, { get: (o, k) => o[k] ?? (() => ({ addColorStop() {} })) });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; delete globalThis.matchMedia; });
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  const renderer = { domElement: { addEventListener() {} } };
  const map = buildWorld(root, { renderer, camera, softwareGpu: false, sun: new THREE.DirectionalLight() });
  const find = createRouter(map.blocks, map.landscape.road);
  for (const spot of Object.values(SPOTS)) {
    for (const [from, to] of [[PLAZA, spot], [spot, PLAZA]]) {
      const route = find(from, to);
      assert.ok(route, to.name);
      let { x, z } = from;
      for (const end of route) {
        for (let n = Math.ceil(Math.hypot(end.x - x, end.z - z) / 0.1); n > 0; n--) {
          const y = supportAt(x, z);
          x += (end.x - x) / n;
          z += (end.z - z) / n;
          assert.ok(!blockedAt(x, z, y), to.name + ' ' + x + ',' + z);
          assert.deepEqual(pushOutOfBlocks(map.blocks, x, z, y), [x, z]);
        }
      }
      assert.ok(Math.hypot(x - to.x, z - to.z) < 0.15);
    }
  }
  for (const b of map.blocks) assert.ok(b.y1 < 22, 'ต้องบินข้ามได้ ' + b.x + ',' + b.z);
  map.landscape.adopt(root);
  const count = root.children.length;
  for (const { x, z, y, h, ry, kind, exit } of SEATS) {
    assert.ok(Math.abs(x) <= HALF_X && Math.abs(z) <= HALF_Z);
    assert.equal(groundAt(x, z), y);
    assert.ok(['sofa', 'bench', 'beanbag', 'hammock', 'floor'].includes(kind) && h > 0.25 && h < 0.6);
    // ลุกแล้วต้องยืนบนที่โล่ง ไม่โผล่ในเฟอร์นิเจอร์หรือลอย
    const ex = exit?.x ?? x + Math.sin(ry) * 0.9, ez = exit?.z ?? z + Math.cos(ry) * 0.9;
    assert.deepEqual(pushOutOfBlocks(map.blocks, ex, ez, supportAt(ex, ez)), [ex, ez], `จุดลุก ${kind} ${x},${z}`);
    assert.ok(Math.abs(supportAt(ex, ez) - y) < 0.55 && find({ x: ex, z: ez }, PLAZA), `เดินออกจาก ${kind} ${x},${z}`);
  }
  for (const b of map.blocks) assert.ok(!nearLawn(b.x, b.z, b.r ?? 0));
  for (const tier of TIERS) {
    map.landscape.quality(tier);
    for (const season of ['spring', 'green', 'autumn', 'snow']) for (const calm of [false, true]) map.updateSeason(season, 0.016, calm);
    assert.equal(root.children.length, count);
    for (const path of PATHS) for (const points of [path, path.toReversed()]) {
      let [x, z] = points[0];
      for (const [tx, tz] of points.slice(1)) {
        for (let n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1); n > 0; n--) {
          const y = supportAt(x, z);
          x += (tx - x) / n;
          z += (tz - z) / n;
          assert.ok(!blockedAt(x, z, y));
          assert.ok(Math.hypot(x - LAWN.x, z - LAWN.z) >= 2.45);
          assert.deepEqual(pushOutOfBlocks(map.blocks, x, z, y), [x, z]);
        }
      }
    }
  }
});
