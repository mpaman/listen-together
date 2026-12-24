import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_Y, ROOM_HALF_X, ROOM_HALF_Z, SEAT_COUNT } from '../server/avatar.js';
import { createItemState, spawnTick } from '../server/items.js';
import {
  BENCH_SEATS, PLATFORM, RISER, STAGE_SEATS, AIR_STEP, blockedAt, CAMP, CHILL_SEATS, GROVE, HALF_X, HALF_Z, cellAt, eachCell, GRID, GRID_RES, gridHeight, groundAt, LEVEL, MAX_LEVEL, PATHS, TABLE, SKY_ROUTE, SWIM, spawnAllowed, terrainY, WATER_Y, BRIDGES, PIER, slopeAt, STAGE, STEP_UP, supportAt,
} from '../public/lounge-terrain.js';

// ฟิสิกส์ใน public/lounge.js: กระโดดสูงสุด = v²/2g
const JUMP_HEIGHT = 7.6 ** 2 / (2 * 22);
const JUMP_LEVELS = Math.floor((JUMP_HEIGHT - AIR_STEP) / LEVEL); // ขึ้นได้กี่ขั้นด้วยการกระโดด 1 ครั้ง

test('เวที โต๊ะ และลานแผ่นเสียง ต้องแบน (ที่นั่ง/ฟลอร์/จอ MV คิดว่าพื้นสูง 0)', () => {
  for (let x = STAGE.x0; x <= STAGE.x1; x += 0.5) {
    for (let z = STAGE.z0; z <= STAGE.z1; z += 0.5) {
      assert.equal(terrainY(x, z), 0, `เวที ${x},${z}`);
      assert.ok([0, PLATFORM.h / 2, PLATFORM.h, RISER.h].includes(groundAt(x, z)));
    }
  }
  for (let a = 0; a < 6.3; a += 0.05) for (let r = 0; r <= TABLE.r; r += 0.25) {
    assert.equal(groundAt(TABLE.x + Math.cos(a) * r, TABLE.z + Math.sin(a) * r), 0);
  }
  for (let z = 6; z <= 14; z++) assert.equal(groundAt(0, z), 0);
});

test('แมพมีความสูงจริง: ภูเขาสูง ≥ 8 ขั้น และมีช่องที่ยกสูงจำนวนมาก', () => {
  let raised = 0;
  let max = 0;
  eachCell((x, z, level) => {
    if (level > 0) raised += 1;
    max = Math.max(max, level);
  });
  assert.ok(max >= 8, `สูงสุด ${max}`);
  assert.ok(raised > 300, `ยกสูง ${raised} ช่อง`);
  assert.ok(max <= MAX_LEVEL && MAX_LEVEL * LEVEL + JUMP_HEIGHT <= MAX_Y, 'server ต้องรับ y ได้สูงพอ');
});

test('ขั้นเตี้ยเดินขึ้นเอง · ขั้นสูงต้องกระโดด · กระโดดได้ 2 ขั้นแต่ไม่ถึง 3', () => {
  assert.ok(STEP_UP >= LEVEL && STEP_UP < 2 * LEVEL);
  assert.equal(JUMP_LEVELS, 2);
});

test('supportAt: ยืนคร่อมขอบหน้าผา = ยืนบนช่องที่สูงกว่า · blockedAt กันเดินทะลุผนัง', () => {
  // หาขอบที่ต่างกัน ≥ 2 ขั้นสักที่
  let edge = null;
  // หน้าผาเหลือแค่เนินชมวิว/เสากระโดด (ที่เหลือเป็นเนินลาด 11-29)
  eachCell((x, z, level, kind) => {
    if (!edge && (kind === 'pillar' || kind === 'mesa') && level >= 2 && cellAt(x - 1, z).level === 0) edge = { x, z, level };
  });
  assert.ok(edge, 'ต้องมีหน้าผาอย่างน้อย 1 จุด');
  const top = edge.level * LEVEL;
  assert.equal(supportAt(edge.x + 0.1, edge.z + 0.5), top); // เท้าเหยียบขอบบน
  assert.equal(groundAt(edge.x - 0.5, edge.z + 0.5), 0);
  assert.equal(blockedAt(edge.x + 0.1, edge.z + 0.5, 0), true); // จากพื้นเดินเข้าไม่ได้
  assert.equal(blockedAt(edge.x + 0.1, edge.z + 0.5, top), false);
  assert.equal(blockedAt(edge.x + 0.1, edge.z + 0.5, top - LEVEL, AIR_STEP), true); // ลอยไม่พ้นขอบ = ชน
});

// ไล่หาว่าจากเวทีไปถึงไหนได้บ้าง: เดิน/กระโดดไปช่องติดกัน หรือกระโดดข้ามช่องว่าง 1 ช่อง
function reachable() {
  const key = (x, z) => `${x},${z}`;
  const seen = new Set([key(0, 0)]);
  const queue = [[0, 0]];
  const steps = [];
  for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) if (dx || dz) steps.push([dx, dz]);
  while (queue.length) {
    const [x, z] = queue.shift();
    const from = cellAt(x, z).level;
    for (const [dx, dz] of steps) {
      const nx = x + dx;
      const nz = z + dz;
      if (Math.abs(nx) > HALF_X || Math.abs(nz) > HALF_Z || seen.has(key(nx, nz))) continue;
      const to = cellAt(nx, nz).level;
      const far = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      if (to - from > (far ? JUMP_LEVELS : Math.max(JUMP_LEVELS, 1))) continue;
      if (far && to < from - 4) continue; // กระโดดข้ามแล้วตกลงไปลึกมาก ไม่นับ (ไม่ใช่เส้นทางที่ตั้งใจ)
      seen.add(key(nx, nz));
      queue.push([nx, nz]);
    }
  }
  return (x, z) => seen.has(key(x, z));
}

test('ปีนถึงได้: ยอดเขาหิมะ · เนินชมวิว · หอชมวิวบนเสากระโดด', () => {
  const can = reachable();
  let peak = null;
  eachCell((x, z, level, kind) => {
    if (kind === 'mountain' && (!peak || level > peak.level)) peak = { x, z, level };
  });
  assert.ok(can(peak.x, peak.z), `ยอดเขา ${peak.x},${peak.z} (${peak.level} ขั้น)`);
  assert.ok(groundAt(7, -27.5) >= 5);
  assert.ok(can(7, -27), 'เนินชมวิว');
  assert.equal(cellAt(12, 22).level, 10);
  assert.ok(can(12, 22), 'หอชมวิว');
});

test('เสากระโดด: ขึ้นจากพื้นตรงๆ ไม่ได้ ต้องไต่ทีละต้น', () => {
  // ต้นที่ 3 ขึ้นไป (≥ 3 ขั้น) สูงเกินกระโดดจากพื้น
  assert.ok(cellAt(8, 27).level > JUMP_LEVELS);
  assert.equal(cellAt(8, 26).level, 0); // ระหว่างเสาเป็นช่องว่าง
});

// พื้นลาด (11-29): ความสูงระหว่างจุดตารางต้องตรงกับสามเหลี่ยมที่วาด และไม่มีขั้นสูงเกินก้าวในเนินดิน
test('ผิวดินลาด: ตรงจุดตารางเป๊ะ · ต่อเนื่อง (ขยับ 5 ซม. สูงต่างกันไม่เกินก้าว)', () => {
  for (const [i, j] of [[10, 10], [30, 40], [60, 20]]) {
    assert.equal(slopeAt(GRID.x0 + i * GRID_RES, GRID.z0 + j * GRID_RES), gridHeight(i, j));
  }
  let worst = 0;
  for (let x = -29; x < 29; x += 0.05) {
    for (const z of [-19, -15, -11, -5, 3, 12.5, 15, 19]) worst = Math.max(worst, Math.abs(slopeAt(x + 0.05, z) - slopeAt(x, z)));
  }
  assert.ok(worst < STEP_UP, `ชันสุด ${worst.toFixed(3)} ม. ต่อ 5 ซม.`);
});

test('เดินขึ้นภูเขาได้โดยไม่ต้องกระโดด (ไล่ทีละ 10 ซม. จากเวทีไปยอดเขา ไม่มีจุดไหนติด)', () => {
  assert.equal(PATHS.length, 9);
  for (const path of PATHS) for (const route of [path, path.toReversed()]) {
    let [x, z] = route[0];
    for (const [tx, tz] of route.slice(1)) {
      const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1);
      for (let k = n; k > 0; k--) {
        const nx = x + (tx - x) / k, nz = z + (tz - z) / k;
        assert.equal(blockedAt(nx, nz, supportAt(x, z)), false, 'ติด ' + nx + ',' + nz);
        x = nx; z = nz;
      }
    }
  }
  assert.ok(supportAt(...PATHS[6].at(-1)) > 12);
});

test('ขนาดลาน/จำนวนที่นั่งตรงกับ server · มุมนั่งเล่นแบนสนิท (ตัวนั่งไม่จมดิน/ไม่ลอย)', () => {
  assert.deepEqual([HALF_X, HALF_Z], [ROOM_HALF_X, ROOM_HALF_Z]);
  assert.equal(STAGE_SEATS.length + CHILL_SEATS.length + BENCH_SEATS.length, SEAT_COUNT);
  for (const s of BENCH_SEATS) assert.equal(groundAt(s.x, s.z), s.y); // แถวหลังนั่งบนพื้นยก
  for (const s of CHILL_SEATS) assert.ok(Math.abs(groundAt(s.x, s.z)) < 0.005, `ที่นั่ง ${s.x},${s.z}`);
  for (const c of [CAMP, GROVE]) for (let a = 0; a < 6.3; a += 0.3) assert.ok(Math.abs(groundAt(c.x + Math.cos(a) * c.r, c.z + Math.sin(a) * c.r)) < 0.005);
});

test('ของไม่เกิดทับกองไฟ/ผ้าปูใต้ต้นซากุระ', () => {
  for (let i = 0; i < 1000; i += 1) {
    const spot = spawnTick(createItemState(), 1e9);
    assert.ok(spot);
    assert.ok(Math.abs(spot.x) <= HALF_X && Math.abs(spot.z) <= HALF_Z);
    assert.ok(spawnAllowed(spot.x, spot.z) && terrainY(spot.x, spot.z) > WATER_Y);
    assert.ok(Math.hypot(spot.x - CAMP.x, spot.z - CAMP.z) > 2, 'เกิดในกองไฟ');
    assert.ok(Math.hypot(spot.x - GROVE.rug.x, spot.z - GROVE.rug.z) > 1.2, 'เกิดกลางผ้าปู');
  }
});

test('สะพานข้ามน้ำได้ทั้งสองแห่งและปลายสะพานปลาอยู่เหนือทะเล', () => {
  for (const b of BRIDGES) {
    assert.ok(terrainY(b.x, b.z) < WATER_Y);
    assert.equal(supportAt(b.x, b.z), 1.1);
  }
  assert.equal(supportAt(PIER.x1, PIER.z), 0.27);
  assert.ok(!blockedAt(PIER.x1 + 0.1, PIER.z, 0.27)); // ก้าวเลยปลายสะพาน = ลงน้ำ
  for (const [x, z, level] of SKY_ROUTE) assert.equal(groundAt(x + 0.5, z + 0.5), level * LEVEL);
});

test('ลงน้ำได้ทุกที่ ตัวลอยในน้ำลึก และเดินกลับขึ้นฝั่งได้เสมอ', () => {
  const step = 0.5, key = (x, z) => x + ',' + z;
  const wet = (x, z) => supportAt(x, z) < WATER_Y;
  const seen = new Set(), queue = [];
  // ไล่ย้อนจากฝั่ง: ช่องน้ำไหนก้าวไปช่องที่ถึงฝั่งแล้วได้ = ขึ้นฝั่งได้
  const all = [];
  for (let x = -HALF_X; x <= HALF_X; x += step) for (let z = -HALF_Z; z <= HALF_Z; z += step) {
    if (wet(x, z)) {
      all.push([x, z]);
      assert.ok(supportAt(x, z) >= WATER_Y - SWIM);
      assert.equal(blockedAt(x, z, 5), false, `บินข้ามไม่ได้ ${x},${z}`);
    } else if (terrainY(x, z) < 1) { seen.add(key(x, z)); queue.push([x, z]); }
  }
  const walk = (x, z, tx, tz) => {
    let y = supportAt(x, z);
    for (let i = 1; i <= 5; i += 1) {
      const a = x + (tx - x) * i / 5, b = z + (tz - z) * i / 5;
      if (blockedAt(a, b, y)) return false;
      y = supportAt(a, b);
    }
    return true;
  };
  while (queue.length) {
    const [x, z] = queue.pop();
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const nx = x + dx, nz = z + dz;
      if (Math.abs(nx) > HALF_X || Math.abs(nz) > HALF_Z || seen.has(key(nx, nz)) || !wet(nx, nz) || !walk(nx, nz, x, z)) continue;
      seen.add(key(nx, nz)); queue.push([nx, nz]);
    }
  }
  assert.ok(all.length > 500);
  assert.deepEqual(all.filter(([x, z]) => !seen.has(key(x, z))), []);
});
