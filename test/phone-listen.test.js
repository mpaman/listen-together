// ฟังบนมือถือ: พับจอแล้วต้องไม่ฝืนสั่งเล่น และกันจอดับเฉพาะตอนเพลงเล่น
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRest, watchUrl } from '../public/phone-listen.js';
import { createWakeLock } from '../public/pwa.js';

test('พับจอแล้วระบบหยุดเพลงให้ = พักรอจนกลับมา ไม่สั่งเล่นซ้ำ', () => {
  const rest = createRest({ touch: true });
  assert.equal(rest.check(true, 0), false);
  rest.hide(1000);
  assert.equal(rest.check(false, 1100), false);
  assert.equal(rest.check(true, 1500), true);
  assert.equal(rest.check(true, 600_000), true);
  rest.show();
  assert.equal(rest.check(true, 600_100), false);
});

test('คนกดหยุดเองจากหน้าจอล็อกหลังพับไปนานแล้ว ยังส่งเข้าห้องตามเดิม', () => {
  const rest = createRest({ touch: true });
  rest.hide(0);
  rest.check(false, 1000);
  assert.equal(rest.check(true, 30_000), false);
});

test('คอมสลับแท็บแล้วเพลงต้องเดินต่อ ไม่เข้าโหมดพัก', () => {
  const rest = createRest({ touch: false });
  rest.hide(0);
  assert.equal(rest.check(true, 100), false);
});

test('ลิงก์ไปแอป YouTube เริ่มที่วินาทีเดิม', () => {
  assert.equal(watchUrl('dQw4w9WgXcQ', 83.9), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=83s');
  assert.equal(watchUrl('a', NaN), 'https://www.youtube.com/watch?v=a&t=0s');
});

function wakeSetup(t, stored = '') {
  const log = { asked: 0, released: 0 };
  const kept = { navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), document: globalThis.document, localStorage: globalThis.localStorage };
  const wakeLock = {
    async request() {
      log.asked += 1;
      let onRelease;
      return { addEventListener: (_, fn) => { onRelease = fn; }, release() { log.released += 1; onRelease(); } };
    },
  };
  const doc = { hidden: false, addEventListener: (_, fn) => { doc.wake = fn; } };
  Object.defineProperty(globalThis, 'navigator', { value: { wakeLock }, configurable: true });
  globalThis.document = doc;
  globalThis.localStorage = { getItem: () => stored, setItem() {} };
  t.after(() => {
    Object.defineProperty(globalThis, 'navigator', kept.navigator);
    globalThis.document = kept.document;
    globalThis.localStorage = kept.localStorage;
  });
  const button = { setAttribute() {}, addEventListener: (_, fn) => { button.press = fn; } };
  return { log, button, doc, lock: createWakeLock(button, { onNotice() {} }) };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

test('จอไม่ดับเฉพาะตอนเพลงเล่น หยุดเพลงแล้วปล่อยให้จอดับ', async (t) => {
  const { log, button, lock } = wakeSetup(t);
  lock.update(true);
  await settle();
  assert.equal(log.asked, 0, 'ยังไม่ได้กดเปิด');
  button.press();
  await settle();
  assert.equal(log.asked, 1);
  lock.update(false);
  assert.equal(log.released, 1);
  lock.update(true);
  await settle();
  assert.equal(log.asked, 2);
});

test('ขอค้างอยู่แล้วเพลงหยุดก่อนได้คำตอบ ต้องปล่อยทันที', async (t) => {
  const { log, lock } = wakeSetup(t, '1');
  lock.update(true);
  lock.update(true);
  lock.update(false);
  await settle();
  assert.deepEqual(log, { asked: 1, released: 1 });
});

// เคยพังทั้งหน้าบนมือถือเพราะเรียกใช้แต่ลืม import เทสต์บนคอมมองไม่เห็น
test('app.js นำเข้าทุกตัวที่ใช้กับมือถือ', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const imported = [...source.matchAll(/^import \{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((name) => name.trim()));
  for (const name of ['createWakeLock', 'registerServiceWorker', 'createRest', 'watchUrl', 'HIDE_PAUSE_MS']) assert.ok(imported.includes(name), name);
});
