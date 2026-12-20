import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BITE_MAX_MS, BITE_MIN_MS, BITE_WINDOW_MS, CAST_MS, cast, createFishing, FISH, logCatch, reel, rollFish, tick,
} from '../public/lounge-fishing.js';
import { fishingSpot, inPond, PIER, pondEdge, pondRho, POND, pushOutOfPond } from '../public/lounge-terrain.js';

test('rollFish: สุ่มตามน้ำหนัก · ขนาดอยู่ในช่วงของชนิดนั้น', () => {
  assert.equal(rollFish(() => 0).kind, FISH[0].kind);
  assert.equal(rollFish(() => 0.9999).kind, FISH[FISH.length - 1].kind);
  for (let i = 0; i < 200; i += 1) {
    const f = rollFish();
    const spec = FISH.find((x) => x.kind === f.kind);
    assert.ok(f.size >= spec.size[0] && f.size <= spec.size[1], `${f.kind} ${f.size}`);
  }
});

test('ตกปลา: เหวี่ยง → รอ → ทุ่นจม → กดทัน = ได้ปลา', () => {
  let s = cast(createFishing(), 1000, () => 0);
  assert.equal(s.phase, 'wait');
  assert.equal(s.biteAt, 1000 + CAST_MS + BITE_MIN_MS);
  assert.equal(tick(s, s.biteAt - 1).event, null);
  const bit = tick(s, s.biteAt);
  assert.equal(bit.event, 'bite');
  s = bit.state;
  const got = reel(s, s.bitAt + BITE_WINDOW_MS - 1, () => 0);
  assert.ok(got.fish);
  assert.equal(got.state.phase, 'idle');
});

test('ตกปลา: กดช้า = ปลาหลุดแล้วรอตัวใหม่ · กดก่อนปลากิน = เก็บเบ็ดเปล่า', () => {
  let s = cast(createFishing(), 0, () => 1);
  assert.equal(s.biteAt, CAST_MS + BITE_MAX_MS);
  s = tick(s, s.biteAt).state;
  const late = tick(s, s.bitAt + BITE_WINDOW_MS + 1, () => 0);
  assert.equal(late.event, 'escape');
  assert.equal(late.state.phase, 'wait');
  const early = reel(late.state, late.state.bitAt + 10);
  assert.equal(early.fish, null);
  assert.equal(early.state.phase, 'idle');
});

test('logCatch: ชนิดใหม่ / ทำสถิติตัวใหญ่สุด', () => {
  const a = logCatch({}, { kind: 'koi', size: 40 });
  assert.equal(a.isNew, true);
  const b = logCatch(a.book, { kind: 'koi', size: 55 });
  assert.equal(b.isNew, false);
  assert.equal(b.isRecord, true);
  assert.deepEqual(b.book.koi, { n: 2, best: 55 });
  assert.equal(logCatch(b.book, { kind: 'koi', size: 20 }).isRecord, false);
});

test('สระโค้ง: ขอบอยู่ในกรอบ POND · ดันออกจากน้ำแล้วพ้นขอบ · สะพานเดินได้ถึงปลาย', () => {
  for (let i = 0; i < 64; i += 1) {
    const { x, z } = pondEdge((i / 64) * Math.PI * 2);
    assert.ok(x >= POND.x0 && x <= POND.x1 && z >= POND.z0 && z <= POND.z1, `ขอบหลุดกรอบ ${x},${z}`);
    assert.ok(Math.abs(pondRho(x, z) - 1) < 1e-9);
  }
  const [nx, nz] = pushOutOfPond(34.5, 22);
  assert.ok(!inPond(nx, nz) && pondRho(nx, nz) > 1);
  // บนสะพาน: เดินได้ ไม่โดนดันลงน้ำ · เลยปลายสะพาน = หยุดที่ปลาย
  assert.deepEqual(pushOutOfPond(32.5, PIER.z), [32.5, PIER.z]);
  const [ex] = pushOutOfPond(PIER.x1 + 0.1, PIER.z);
  assert.ok(ex <= PIER.x1);
  assert.equal(fishingSpot(PIER.x1 - 0.3, PIER.z), true);
  assert.equal(fishingSpot(PIER.x0 + 0.2, PIER.z), false); // ต้นสะพานยังไกลน้ำ
  assert.equal(fishingSpot(15, 15), false);
});
