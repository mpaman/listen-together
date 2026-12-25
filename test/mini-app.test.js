// แอปหดตัวเองเป็นแถบเล็กในหน้าต่างเดียว: ขนาด ตำแหน่ง และการคืนที่เดิม
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppBar, isAppWindow } from '../public/mini-app.js';
import { APP_BAR_WIDTH, BAR_HEIGHT, SHEET_HEIGHT } from '../public/mini-core.js';

const FULL = [10, 10, 1256, 1000];
const FRAME = 39; // แถบหัวกับขอบของหน้าต่างแอปที่วัดได้
const SCREEN = { availLeft: 0, availTop: 0, availWidth: 1920, availHeight: 1032 };
const memory = (value) => {
  const map = new Map(value === undefined ? [] : [['listen-together:app-size', typeof value === 'string' ? value : JSON.stringify(value)]]);
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), saved: () => JSON.parse(map.get('listen-together:app-size')) };
};
function fakeWin({ app = true, rect = FULL, screen = SCREEN } = {}) {
  const win = {
    screenX: rect[0], screenY: rect[1], outerWidth: rect[2], outerHeight: rect[3], screen,
    get innerHeight() { return win.outerHeight - FRAME; },
    matchMedia: (q) => ({ matches: app && q.includes('standalone') }),
    resizeTo(w, h) { win.outerWidth = w; win.outerHeight = h; },
    moveTo(x, y) { win.screenX = x; win.screenY = y; },
    rect: () => [win.screenX, win.screenY, win.outerWidth, win.outerHeight],
  };
  return win;
}

test('แท็บธรรมดาไม่ใช่แอป และหน้าต่างไม่ถูกแตะ', () => {
  const win = fakeWin({ app: false, rect: [0, 0, 500, 120] });
  assert.equal(isAppWindow(win), false);
  createAppBar({ win, storage: memory({ rect: FULL, isBar: true }) });
  assert.deepEqual(win.rect(), [0, 0, 500, 120]);
});

test('หดเป็นแถบไปอยู่มุมขวาล่าง แล้วคืนขนาดและที่เดิมเป๊ะ', () => {
  const win = fakeWin();
  const storage = memory();
  const bar = createAppBar({ win, storage });
  assert.equal(bar.isBar(), false);
  bar.enter();
  assert.equal(bar.isBar(), true);
  assert.equal(win.outerWidth, APP_BAR_WIDTH);
  assert.equal(win.innerHeight, BAR_HEIGHT);
  assert.ok(win.screenX + win.outerWidth <= 1920 && win.screenX > 1300);
  assert.ok(win.screenY + win.outerHeight <= 1032 && win.screenY > 850);
  assert.equal(storage.saved().isBar, true);
  bar.leave();
  assert.deepEqual(win.rect(), FULL);
  assert.equal(bar.isBar(), false);
  assert.equal(storage.saved().isBar, false);
});

test('ยืดคิวที่ขอบล่างจอ: เลื่อนขึ้นให้พอดีจอ หุบแล้วกลับที่เดิม', () => {
  const win = fakeWin();
  const bar = createAppBar({ win, storage: memory() });
  bar.enter();
  const small = win.rect();
  bar.setTall(true);
  assert.equal(win.innerHeight, SHEET_HEIGHT);
  assert.ok(win.screenY >= 0 && win.screenY + win.outerHeight <= 1032);
  bar.setTall(false);
  assert.deepEqual(win.rect(), small);
});

test('ยืดคิวที่กลางจอ: มีที่พอ แถบไม่ขยับ', () => {
  const win = fakeWin();
  const bar = createAppBar({ win, storage: memory() });
  bar.enter();
  win.moveTo(300, 200);
  bar.setTall(true);
  assert.deepEqual([win.screenX, win.screenY], [300, 200]);
});

test('จำที่วางแถบครั้งก่อน แม้ออกตอนยืดคิวอยู่ และไม่วางนอกจอ', () => {
  const win = fakeWin();
  const storage = memory();
  const bar = createAppBar({ win, storage });
  bar.enter();
  win.moveTo(40, 900);
  bar.setTall(true);
  bar.leave();
  bar.enter();
  assert.deepEqual([win.screenX, win.screenY], [40, 900]);
  bar.leave();
  const other = fakeWin({ screen: { ...SCREEN, availWidth: 1280, availHeight: 700 }, rect: [0, 0, 1200, 650] });
  createAppBar({ win: other, storage: memory({ rect: FULL, spot: [1800, 900], isBar: false }) }).enter();
  assert.ok(other.screenX + other.outerWidth <= 1280 && other.screenY + other.outerHeight <= 700);
});

test('แอปเต็มจออยู่ Chrome ไม่ยอมให้หด: ไม่แตะและบอกผู้เรียก', () => {
  const win = fakeWin({ rect: [-8, -8, 1936, 1048] });
  const bar = createAppBar({ win, storage: memory() });
  assert.equal(bar.isMaximized(), true);
  assert.equal(bar.enter(), false);
  assert.deepEqual(win.rect(), [-8, -8, 1936, 1048]);
});

test('ปิดแอปตอนเป็นแถบ เปิดใหม่ได้ขนาดเต็ม ทั้งตอนหุบและตอนยืด', () => {
  for (const height of [115, 519]) {
    const win = fakeWin({ rect: [1388, 905, 520, height] });
    const storage = memory({ rect: FULL, spot: [1388, 905], isBar: true });
    createAppBar({ win, storage });
    assert.deepEqual(win.rect(), FULL);
    assert.equal(storage.saved().isBar, false);
  }
});

test('ข้อมูลจากรุ่นก่อน (เก็บเป็นขนาดล้วน) หรือค่าเสีย: หน้าต่างจิ๋วต้องกลับมาใช้ได้', () => {
  const old = fakeWin({ rect: [1508, 898, 516, 100] });
  createAppBar({ win: old, storage: memory(FULL) });
  assert.deepEqual(old.rect(), FULL);
  const broken = fakeWin({ rect: [1508, 898, 516, 100] });
  createAppBar({ win: broken, storage: memory('{พัง') });
  assert.ok(broken.outerHeight > 500 && broken.outerWidth > 800);
});

test('ผู้ใช้กดขยายเต็มจอตอนเป็นแถบ: เลิกเป็นแถบ และกดคืนขนาดแล้วไม่ค้างเป็นหน้าต่างจิ๋ว', () => {
  const win = fakeWin();
  const bar = createAppBar({ win, storage: memory() });
  bar.enter();
  const small = win.rect();
  assert.equal(bar.isOutgrown(), false);
  bar.setTall(true);
  assert.equal(bar.isOutgrown(), false);
  bar.setTall(false);
  win.moveTo(-8, -8);
  win.resizeTo(1936, 1048);
  assert.equal(bar.isOutgrown(), true);
  bar.leave({ keepSize: true });
  assert.deepEqual(win.rect(), [-8, -8, 1936, 1048]);
  win.moveTo(small[0], small[1]); // Windows คืนขนาดก่อนขยาย ซึ่งคือขนาดแถบ
  win.resizeTo(small[2], small[3]);
  bar.recover();
  assert.deepEqual(win.rect(), FULL);
});

test('หน้าต่างปกติที่ผู้ใช้ปรับเอง recover ไม่แตะ', () => {
  const win = fakeWin({ rect: [50, 50, 700, 600] });
  const bar = createAppBar({ win, storage: memory({ rect: FULL, isBar: false }) });
  bar.recover();
  assert.deepEqual(win.rect(), [50, 50, 700, 600]);
});
