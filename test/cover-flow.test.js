// พื้นหลังหน้ากำลังเล่นต้องเบลอทุกเบราว์เซอร์ Safari บน iPad ไม่มี ctx.filter เคยเห็นปกหมุนคมชัดเหมือนมี MV ซ่อนอยู่
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canBlur, softBlur } from '../public/cover-flow.js';

const [WIDTH, HEIGHT] = [96, 60];
const paint = (colorAt) => {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let i = 0; i < WIDTH * HEIGHT; i += 1) data.set([...colorAt(i % WIDTH, Math.floor(i / WIDTH)), 255], i * 4);
  return data;
};
const steepest = (data) => {
  let most = 0;
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 1; x < WIDTH; x += 1) most = Math.max(most, Math.abs(data[(y * WIDTH + x) * 4] - data[(y * WIDTH + x - 1) * 4]));
  }
  return most;
};

test('ขอบคมของปกละลายหายไปหลังเบลอเอง', () => {
  const data = paint((x) => (x < WIDTH / 2 ? [0, 0, 0] : [255, 255, 255]));
  assert.equal(steepest(data), 255);
  softBlur(data, WIDTH, HEIGHT);
  assert.ok(steepest(data) < 25, `ยังเห็นขอบ: ต่างกัน ${steepest(data)}`);
});

test('สีพื้นเดียวไม่เพี้ยนและขอบจอไม่โปร่ง', () => {
  const data = paint(() => [40, 90, 200]);
  softBlur(data, WIDTH, HEIGHT);
  for (const at of [0, WIDTH - 1, WIDTH * HEIGHT - 1]) assert.deepEqual([...data.slice(at * 4, at * 4 + 4)], [40, 90, 200, 255]);
});

test('รู้ว่าเบราว์เซอร์เบลอให้ได้จริงไหม', () => {
  assert.equal(canBlur({}), false); // Safari ที่ปิดไว้: ไม่มี property นี้เลย
  assert.equal(canBlur({ get filter() { return 'none'; }, set filter(_) { /* รับค่าแต่ไม่ทำ */ } }), false);
  const chrome = { filter: 'none' };
  assert.equal(canBlur(chrome), true);
  assert.equal(chrome.filter, 'none');
});
