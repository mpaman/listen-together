// สีที่ผู้ใช้เลือกเอง ปกที่ไม่เพี้ยน และรายการที่แสดงครบ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accentVars, ALPHA_MIN, GLASS_DEFAULT, GLASS_MAX, parseAccent, parseGlass } from '../public/appearance.js';
import { contrast, hexToRgb, hsvToRgb, readable, rgbToHex, rgbToHsv } from '../public/color-math.js';
import { contentBox } from '../public/cover.js';
import { tame } from '../public/cover-flow.js';
import { createLongList } from '../public/long-list.js';
import { cleanPrefs } from '../server/library.js';

test('แปลงสีไปกลับไม่เพี้ยนทั่ววงล้อ', () => {
  for (const hex of ['#ff8468', '#111113', '#ffffff', '#3ea6ff', '#7f00ff', '#00ff01']) assert.equal(rgbToHex(hsvToRgb(rgbToHsv(hexToRgb(hex)))), hex);
  assert.equal(hexToRgb('แดง'), null);
  assert.equal(hexToRgb('#fff'), null);
});

test('สีที่กลืนกับพื้นถูกขยับจนเห็น สีที่เห็นอยู่แล้วไม่แตะ', () => {
  for (const bg of [[243, 243, 244], [46, 46, 48]]) {
    for (const hex of ['#ffffff', '#000000', '#ffff00', '#0000ff', '#808080']) assert.ok(contrast(readable(hexToRgb(hex), bg, 3), bg) >= 3, `${hex} บน ${bg}`);
  }
  assert.deepEqual(readable([255, 132, 104], [46, 46, 48], 3), [255, 132, 104]);
});

test('ค่าที่เก็บไว้: ผิดรูปกลับไปใช้ของธีม เกินขอบถูกดึงกลับ และเก็บกับบัญชีได้', () => {
  assert.deepEqual(parseAccent('#FF6FAE/60'), { hex: '#ff6fae', alpha: 60 });
  assert.deepEqual(parseAccent('#ff6fae'), { hex: '#ff6fae', alpha: 100 });
  assert.equal(parseAccent('#ff6fae/1').alpha, ALPHA_MIN);
  for (const bad of [null, '', 'red', 'url(x)/50']) assert.equal(parseAccent(bad), null);
  assert.deepEqual(['', null, 'x', '0', '999'].map(parseGlass), [GLASS_DEFAULT, GLASS_DEFAULT, GLASS_DEFAULT, 0, GLASS_MAX]);
  const prefs = { 'listen-together:accent': '#ff6fae/60', 'listen-together:glass': '30' };
  assert.deepEqual(cleanPrefs(prefs), prefs);
});

test('ตัวหนังสือบนปุ่มสีเน้นอ่านออกทั้งสองธีม', () => {
  for (const theme of ['light', 'dark']) {
    for (const hex of ['#ffffff', '#111113', '#f5c542', '#3ea6ff']) {
      const vars = accentVars({ hex, alpha: 50 }, theme);
      const solid = vars['--amber'].match(/\d+/g).map(Number);
      assert.ok(contrast(solid, hexToRgb(vars['--on-accent'])) >= 4.5, `${hex} ${theme}`);
      assert.match(vars['--accent-text'], /\/ 50%\)$/);
    }
  }
});

const image = (w, h, paint) => Uint8ClampedArray.from(Array.from({ length: w * h }, (_, i) => [...paint(i % w, Math.floor(i / w)), 255]).flat());
test('ตัดขอบของเฟรมวิดีโอ: ปกอัลบั้ม คลิปแนวตั้ง รูป 4:3 · ฉากมืดฝั่งเดียวและภาพดำล้วนไม่ถูกตัด', () => {
  const noisy = (x, y) => [(x * 37 + y * 11) % 256, (x * 5) % 256, (y * 29) % 256];
  const box = (w, h, bar, paint = noisy) => contentBox(image(w, h, (x, y) => (bar(x, y) ? [8, 8, 8] : paint(x, y))), w, h);
  assert.deepEqual(contentBox(image(160, 90, (x, y) => (x < 35 || x >= 125 ? [70, 30, 50] : noisy(x, y))), 160, 90), { x: 35, y: 0, w: 90, h: 90 });
  assert.deepEqual(box(160, 90, (x) => x < 48 || x >= 112), { x: 48, y: 0, w: 64, h: 90 });
  assert.deepEqual(box(160, 120, (x, y) => y < 15 || y >= 105 || x < 48 || x >= 112), { x: 48, y: 15, w: 64, h: 90 });
  assert.deepEqual(box(160, 90, (x) => x < 48), { x: 0, y: 0, w: 160, h: 90 });
  assert.deepEqual(box(160, 90, () => true), { x: 0, y: 0, w: 160, h: 90 });
});

test('พื้นหลังจากปก: ปกขาวเทาไม่ถูกย้อมสี ความสว่างอยู่ในช่วงที่ตัวหนังสืออ่านออก', () => {
  const gray = tame(Uint8ClampedArray.from([250, 248, 247, 255]), 'dark');
  assert.ok(Math.max(...gray.slice(0, 3)) - Math.min(...gray.slice(0, 3)) <= 6, [...gray].join());
  for (const rgb of [[255, 255, 255], [0, 0, 0], [255, 230, 0], [20, 40, 255], [0, 255, 80], [230, 20, 30]]) {
    assert.ok(contrast([...tame(Uint8ClampedArray.from([...rgb, 255]), 'dark')].slice(0, 3), [255, 255, 255]) >= 4.5, `มืด ${rgb}`);
    assert.ok(contrast([...tame(Uint8ClampedArray.from([...rgb, 255]), 'light')].slice(0, 3), [28, 28, 30]) >= 4.5, `สว่าง ${rgb}`);
  }
});

test('แสดงครบทุกเพลง ไม่มีแถวดูเพิ่ม', () => {
  const list = createLongList({ first: 15, step: 30, redraw() {} });
  assert.equal(Array.from({ length: 400 }).slice(0, list.limit).length, 400);
  assert.equal(list.footer(400), null);
});
