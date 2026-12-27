import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createSleeper, HARD_CAP_MS, SLEEP_AFTER_MS } from '../public/lounge-sleep.js';

function setup({ lost = false } = {}) {
  const canvas = new EventTarget();
  const calls = [];
  const renderer = {
    domElement: canvas,
    getContext: () => ({ isContextLost: () => lost }),
    forceContextLoss: () => calls.push('lose'),
    forceContextRestore: () => calls.push('restore'),
  };
  const sleeper = createSleeper(renderer, { onSleep: () => calls.push('sleep'), onWake: () => calls.push('wake'), onFail: () => calls.push('fail') });
  const fire = (type) => canvas.dispatchEvent(new Event(type));
  return { sleeper, calls, fire };
}
mock.timers.enable({ apis: ['setTimeout'] });
const HIDDEN = { visible: false, still: true, busy: false };

test('ปิดเกมครบเวลาและตัวนิ่ง → คืนการ์ดจอครั้งเดียวและหยุดวน', () => {
  const { sleeper, calls } = setup();
  assert.equal(sleeper.tick(1000, HIDDEN), false);
  assert.equal(sleeper.tick(1000 + SLEEP_AFTER_MS - 1, HIDDEN), false);
  assert.equal(sleeper.tick(1000 + SLEEP_AFTER_MS, HIDDEN), true);
  assert.deepEqual(calls, ['sleep', 'lose']);
});

test('เปิดกลับมาก่อนครบเวลา → เริ่มนับใหม่ ไม่ต้องโหลดฉากซ้ำ', () => {
  const { sleeper, calls } = setup();
  sleeper.tick(0, HIDDEN);
  sleeper.tick(SLEEP_AFTER_MS - 1, { ...HIDDEN, visible: true });
  assert.equal(sleeper.tick(SLEEP_AFTER_MS + 1, HIDDEN), false);
  sleeper.wake();
  assert.deepEqual(calls, []);
});

test('ตัวยังขยับ (ตก เดิน ลอย) → รอให้นิ่งก่อน แต่ไม่รอเกินเพดาน', () => {
  const { sleeper } = setup();
  const moving = { ...HIDDEN, still: false };
  sleeper.tick(0, moving);
  assert.equal(sleeper.tick(SLEEP_AFTER_MS * 2, moving), false);
  assert.equal(sleeper.tick(HARD_CAP_MS, moving), true);
});

test('ประลองกับคนจริงหรือผูกโซ่อยู่ → ไม่หลับแม้เกินเพดาน จบแล้วจึงหลับ', () => {
  const { sleeper } = setup();
  const busy = { ...HIDDEN, busy: true };
  sleeper.tick(0, busy);
  assert.equal(sleeper.tick(HARD_CAP_MS * 2, busy), false);
  assert.equal(sleeper.tick(HARD_CAP_MS * 2 + 1, HIDDEN), true);
});

test('เปิดเกมใหม่ → ขอ context คืน แล้ววนต่อครั้งเดียวเมื่อได้คืนจริง', () => {
  const { sleeper, calls, fire } = setup();
  sleeper.tick(0, HIDDEN);
  sleeper.tick(SLEEP_AFTER_MS, HIDDEN);
  fire('webglcontextlost');
  sleeper.wake();
  sleeper.wake();
  assert.deepEqual(calls, ['sleep', 'lose', 'restore']);
  fire('webglcontextrestored');
  assert.deepEqual(calls, ['sleep', 'lose', 'restore', 'wake']);
  assert.equal(sleeper.tick(SLEEP_AFTER_MS * 2, HIDDEN), false); // นับรอบใหม่
});

test('เปิดเกมก่อน event ที่ context หลุดมาถึง → รอให้หลุดจริงก่อนค่อยขอคืน', () => {
  const { sleeper, calls, fire } = setup();
  sleeper.tick(0, HIDDEN);
  sleeper.tick(SLEEP_AFTER_MS, HIDDEN);
  sleeper.wake();
  assert.deepEqual(calls, ['sleep', 'lose']);
  fire('webglcontextlost');
  assert.deepEqual(calls, ['sleep', 'lose']); // ขอคืนใน event เดียวกันไม่ได้ เบราว์เซอร์ยังไม่ยอม
  mock.timers.tick(1);
  assert.deepEqual(calls, ['sleep', 'lose', 'restore']);
});

test('เปิดแล้วปิดทันทีระหว่างรอ context คืน → ไม่ค้าง หลับใหม่ได้', () => {
  const { sleeper, calls, fire } = setup();
  sleeper.tick(0, HIDDEN);
  sleeper.tick(SLEEP_AFTER_MS, HIDDEN);
  fire('webglcontextlost');
  sleeper.wake();
  fire('webglcontextrestored');
  sleeper.tick(10_000, HIDDEN);
  assert.equal(sleeper.tick(10_000 + SLEEP_AFTER_MS, HIDDEN), true);
  assert.equal(calls.filter((c) => c === 'lose').length, 2);
});

test('นาฬิกาสั่งหลับไปแล้ว → เฟรมที่ค้างอยู่ต้องหยุดเอง และไม่คืนการ์ดจอซ้ำ', () => {
  const { sleeper, calls } = setup();
  sleeper.tick(0, HIDDEN);
  sleeper.tick(SLEEP_AFTER_MS + 500, HIDDEN);
  assert.equal(sleeper.tick(SLEEP_AFTER_MS + 600, HIDDEN), true);
  assert.deepEqual(calls, ['sleep', 'lose']);
});

test('เบราว์เซอร์ไม่คืน context → แจ้งให้รีเฟรช ไม่ค้างหน้ารอ', () => {
  const { sleeper, calls, fire } = setup();
  sleeper.tick(0, HIDDEN);
  sleeper.tick(SLEEP_AFTER_MS, HIDDEN);
  fire('webglcontextlost');
  sleeper.wake();
  mock.timers.tick(9000);
  assert.equal(calls.at(-1), 'fail');
});

test('การ์ดจอหลุดเองระหว่างเล่น → ไม่ใช่การหลับของเรา ห้ามเปิดวงวนซ้อน', () => {
  const { sleeper, calls, fire } = setup({ lost: true });
  fire('webglcontextlost');
  fire('webglcontextrestored');
  assert.deepEqual(calls, []);
  sleeper.tick(0, HIDDEN);
  assert.equal(sleeper.tick(SLEEP_AFTER_MS, HIDDEN), false);
});
