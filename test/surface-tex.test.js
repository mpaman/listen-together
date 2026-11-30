import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, surfaceSteps, tileNoise } from '../public/surface-tex.js';

const N = 128;
function build() {
  const px = new Uint8Array(N * N * 4).fill(128);
  let steps = 0;
  for (const _ of surfaceSteps(px, N)) steps += 1;
  return { px, steps };
}

test('surfaceSteps: ทุกช่องมีลายจริงและค่าเฉลี่ยราวกึ่งกลาง (แปะแล้วแมพไม่มืด/สว่างขึ้น)', () => {
  const { px, steps } = build();
  assert.ok(steps > 50, 'แบ่งงานเป็นช่วงสั้นๆ ไม่ทำรวดเดียว');
  for (let c = 0; c < 4; c += 1) {
    const ch = [];
    for (let i = c; i < px.length; i += 4) ch.push(px[i]);
    const mean = ch.reduce((a, b) => a + b, 0) / ch.length;
    const dev = Math.sqrt(ch.reduce((a, b) => a + (b - mean) ** 2, 0) / ch.length);
    assert.ok(Math.abs(mean - 127.5) < 4, `ช่อง ${c} เฉลี่ย ${mean}`);
    assert.ok(dev > 20, `ช่อง ${c} มีลาย (${dev})`);
  }
});

test('surfaceSteps: ได้ภาพเดิมทุกครั้ง (ทุกเครื่องเห็นลายเดียวกัน)', () => {
  assert.deepEqual(build().px, build().px);
});

test('surfaceSteps: ขอบซ้าย-ขวา/บน-ล่างต่อกันสนิท ไม่เห็นรอยต่อเวลาปูซ้ำ', () => {
  const { px } = build();
  const at = (x, y, c) => px[((y % N) * N + (x % N)) * 4 + c];
  // ต่างกันข้ามขอบ ต้องไม่มากกว่าต่างกันระหว่างพิกเซลติดกันกลางภาพแบบผิดปกติ
  for (let c = 0; c < 4; c += 1) {
    const jump = (dx, dy, x0, y0) => {
      let sum = 0;
      for (let k = 0; k < N; k += 1) sum += Math.abs(at(x0 + (dy ? k : 0), y0 + (dx ? k : 0), c) - at(x0 + (dy ? k : 0) + dx, y0 + (dx ? k : 0) + dy, c));
      return sum / N;
    };
    let insideX = 0;
    let insideY = 0;
    for (let m = 8; m < N - 8; m += 8) {
      insideX = Math.max(insideX, jump(1, 0, m, 0));
      insideY = Math.max(insideY, jump(0, 1, 0, m));
    }
    assert.ok(jump(1, 0, N - 1, 0) <= insideX * 1.5, `แนวนอนช่อง ${c}`);
    assert.ok(jump(0, 1, 0, N - 1) <= insideY * 1.5, `แนวตั้งช่อง ${c}`);
  }
});

test('tileNoise: วนครบรอบ · normalize: ตัดค่าไม่ให้เกิน 0..1', () => {
  assert.ok(Math.abs(tileNoise(0, 0.3, 7, 5, 1) - tileNoise(1, 0.3, 7, 5, 1)) < 1e-9);
  const out = normalize(new Float32Array([0, 0, 0, 0, 0, 0, 0, 100]));
  assert.ok(out.every((v) => v >= 0 && v <= 1));
});
