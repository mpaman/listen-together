// pow ฐานติดลบใน shader ได้ค่าเสีย (NaN) จุดเดียว แสงฟุ้งในลานประลองจะลามเป็นจอดำทั้งจอ
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const dir = new URL('../public/', import.meta.url);
const RISKY = /(?<!Math\.)\bpow\(\s*1\.0?\s*-\s*abs\(\s*dot\(/;

test('ขอบเรืองแสงที่คิดจาก 1 - |dot| ต้องกันค่าติดลบก่อนเข้า pow', () => {
  const bad = readdirSync(dir).filter((f) => f.endsWith('.js')).filter((f) => RISKY.test(readFileSync(new URL(f, dir), 'utf8')));
  assert.deepEqual(bad, []);
});
