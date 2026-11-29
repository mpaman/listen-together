import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeIndex, clampOffset, formatOffset, introGap, isMostlyThai, syncOffset, withOffset } from '../public/lyrics-core.js';

const lines = [{ t: 10 }, { t: 15 }, { t: 15 }, { t: 30 }];

test('activeIndex: ก่อนบรรทัดแรก = -1 · ตรงเวลาพอดีนับเป็นบรรทัดนั้น · เวลาซ้ำเอาตัวหลัง · เลยท้าย = บรรทัดสุดท้าย', () => {
  assert.equal(activeIndex(lines, 0), -1);
  assert.equal(activeIndex(lines, 10), 0);
  assert.equal(activeIndex(lines, 14.9), 0);
  assert.equal(activeIndex(lines, 15), 2);
  assert.equal(activeIndex(lines, 999), 3);
  assert.equal(activeIndex([], 5), -1);
});

test('clampOffset: ปัดทีละครึ่งวิ และไม่เกิน ±90 (MV บางเพลงมีฉากเปิดเกินนาที)', () => {
  assert.equal(clampOffset(1.26), 1.5);
  assert.equal(clampOffset(-0.2), 0);
  assert.equal(clampOffset(199), 90);
  assert.equal(clampOffset(-199), -90);
  assert.equal(clampOffset('abc'), 0);
});

test('withOffset: คืน object ใหม่ · 0 = ลบ · ตั้งซ้ำย้ายไปท้าย (ล่าสุด)', () => {
  const saved = { a: 1, b: 2 };
  const next = withOffset(saved, 'a', 3);
  assert.deepEqual(saved, { a: 1, b: 2 });
  assert.deepEqual(Object.keys(next), ['b', 'a']);
  assert.equal(next.a, 3);
  assert.deepEqual(withOffset(next, 'b', 0), { a: 3 });
});

test('withOffset: เก็บแค่ 200 เพลงล่าสุด', () => {
  let saved = {};
  for (let i = 0; i < 205; i += 1) saved = withOffset(saved, `v${i}`, 1);
  const keys = Object.keys(saved);
  assert.equal(keys.length, 200);
  assert.equal(keys[0], 'v5');
});

test('formatOffset: ข้อความบนปุ่มปรับเวลา', () => {
  assert.equal(formatOffset(0), 'ตรงเวลา');
  assert.equal(formatOffset(1.5), '+1.5 วิ');
  assert.equal(formatOffset(-2), '−2 วิ');
});

test('isMostlyThai (เว็บ): ตัดสินโชว์ปุ่มแปลไทย', () => {
  assert.equal(isMostlyThai(['ปลายทางที่ฉันรอเธอ', 'oh baby']), true);
  assert.equal(isMostlyThai(['사랑해', 'I love you']), false);
  assert.equal(isMostlyThai([]), false);
});

test('syncOffset: แตะบรรทัดที่ได้ยินอยู่ → เลื่อนเนื้อให้บรรทัดนั้นตรงเวลาตอนนี้', () => {
  // ได้ยินบรรทัดที่ควรขึ้น 19.7 วิ ตอนคลิปเล่นถึง 53.4 วิ → เนื้อต้องช้าลง 33.5 วิ
  assert.equal(syncOffset(53.4, 19.7), 33.5);
  assert.equal(syncOffset(5, 19.7), -14.5);
  assert.equal(syncOffset(500, 1), 90);
});

test('introGap: คลิปยาวกว่าเนื้อตั้งแต่ 8 วิขึ้นไป → บอกจำนวนวิ (ไว้เตือนว่าอาจต้องซิงค์)', () => {
  assert.equal(introGap(243, 209), 34);
  assert.equal(introGap(214, 209), 0);
  assert.equal(introGap(243, 0), 0);
  assert.equal(introGap(0, 209), 0);
});
