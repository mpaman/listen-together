import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toneOf } from '../public/cover-color.js';

// home.js พ่วง shell.js ที่ถามขนาดจอตอนโหลด ใน node ไม่มีจอให้ถาม
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const { mostPlayed } = await import('../public/home.js');

const pixels = (...colors) => colors.flatMap(([r, g, b, n]) => Array.from({ length: n }, () => [r, g, b, 255]).flat());

test('สีหน้ากำลังเล่น: ได้เฉดที่กินพื้นที่มากสุดของปก ไม่ใช่สีดำหรือขาว', () => {
  const { hue, sat } = toneOf(pixels([0, 0, 0, 40], [255, 255, 255, 40], [40, 80, 200, 30], [200, 60, 40, 8]));
  assert.ok(hue > 210 && hue < 240, `hue ${hue}`);
  assert.ok(sat > 0 && sat <= 60);
});

test('ปกขาวดำได้เทา · แดงที่คร่อม 0 องศาไม่กลายเป็นเขียว', () => {
  assert.equal(toneOf(pixels([20, 20, 20, 10], [230, 230, 230, 10])).sat, 0);
  const { hue } = toneOf(pixels([220, 30, 34, 10], [220, 34, 30, 10]));
  assert.ok(hue < 15 || hue > 345, `hue ${hue}`);
});

test('ฟังบ่อยช่วงนี้: เพลงที่เล่นซ้ำมากสุด ไม่เอาเพลงที่กำลังเล่นหรือฟังครั้งเดียว', () => {
  const history = [{ videoId: 'a', plays: 1 }, { videoId: 'b', plays: 9 }, { videoId: 'c', plays: 4 }];
  assert.equal(mostPlayed(history, 'b').videoId, 'c');
  assert.equal(mostPlayed([{ videoId: 'a', plays: 1 }], null), null);
});
