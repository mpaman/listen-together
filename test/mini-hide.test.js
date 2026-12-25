// ซ่อนแอปใหญ่ตอนเปิดแถบเล็ก: ย่อจริงก่อน ไม่ได้ค่อยหดไปซ่อนใต้แถบ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAppHider } from '../public/mini-hide.js';

const FULL = [10, 10, 1256, 1000];
const memory = (first = {}) => {
  const map = new Map(Object.entries(first));
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
};
function fakeWin({ app = true, size = FULL, permission, minimize } = {}) {
  const on = {};
  const win = {
    screenX: size[0], screenY: size[1], outerWidth: size[2], outerHeight: size[3], calls: [],
    screen: { availWidth: 1920, availHeight: 1032 },
    matchMedia: (q) => ({ matches: app && q.includes('standalone') }),
    resizeTo(w, h) { win.outerWidth = Math.max(178, w); win.outerHeight = h; },
    moveTo(x, y) { win.screenX = x; win.screenY = y; },
    focus: () => win.calls.push('focus'),
    addEventListener: (name, fn) => (on[name] = fn),
    fire: (name) => on[name]?.(),
    rect: () => [win.screenX, win.screenY, win.outerWidth, win.outerHeight],
  };
  if (permission) win.navigator = { permissions: { query: async () => permission } };
  if (minimize) {
    win.minimize = async () => { win.calls.push('minimize'); return minimize(); };
    win.restore = async () => win.calls.push('restore');
  }
  return win;
}
function fakeMini() {
  const mini = { screenX: 1500, screenY: 890, closed: false, timers: [], setInterval: (fn) => mini.timers.push(fn), clearInterval: () => (mini.timers = []) };
  return mini;
}
const granted = () => ({ state: 'granted' });
let clock = 0;
const make = (win, storage = memory()) => createAppHider({ win, storage, now: () => (clock += 5000) });

test('ไม่มีคำสั่งย่อ: หดไปซ่อนใต้แถบเล็ก ตามเมื่อแถบขยับ และคืนที่เดิมเมื่อปิดแถบ', async () => {
  const win = fakeWin();
  const storage = memory();
  const hider = make(win, storage);
  const mini = fakeMini();
  await hider.ready;
  await hider.hide(mini);
  assert.deepEqual(win.rect(), [1508, 898, 178, 100]);
  mini.screenY = 510;
  mini.timers.forEach((fn) => fn());
  assert.equal(win.screenY, 518);
  hider.miniClosed();
  assert.deepEqual(win.rect(), FULL);
  assert.equal(mini.timers.length, 0);
});

test('เปิดเป็นแท็บธรรมดา ไม่แตะหน้าต่าง', async () => {
  const win = fakeWin({ app: false });
  const hider = make(win);
  await hider.hide(fakeMini());
  assert.deepEqual(win.rect(), FULL);
  assert.equal(hider.canHideAll(), false);
});

test('ย่อจริงได้: ไม่หด และปิดแถบเล็กแล้วแอปยังย่ออยู่', async () => {
  const win = fakeWin({ permission: granted(), minimize: async () => {} });
  const hider = make(win);
  await hider.ready;
  hider.begin();
  await hider.hide(fakeMini());
  hider.miniClosed();
  assert.deepEqual(win.calls, ['minimize']);
  assert.deepEqual(win.rect(), FULL);
  await hider.show();
  assert.deepEqual(win.calls, ['minimize', 'restore', 'focus']);
});

test('ย่อถูกสั่งทันทีในคลิกเปิด ไม่รอถามสถานะสิทธิ์ก่อน', () => {
  const win = fakeWin({ permission: { state: 'prompt' }, minimize: async () => {} });
  make(win).begin();
  assert.deepEqual(win.calls, ['minimize']);
});

test('ไม่อนุญาต: ซ่อนใต้แถบแทน และครั้งต่อไปไม่ถามซ้ำ', async () => {
  const permission = { state: 'prompt' };
  const win = fakeWin({ permission, minimize: async () => { permission.state = 'denied'; throw new Error('ไม่ให้'); } });
  const hider = make(win);
  await hider.ready;
  assert.equal(hider.canHideAll(), true);
  hider.begin();
  await hider.hide(fakeMini());
  assert.equal(win.outerWidth, 178);
  assert.equal(hider.canHideAll(), false);
  hider.miniClosed();
  hider.begin();
  await hider.hide(fakeMini());
  assert.deepEqual(win.calls, ['minimize']);
});

test('ซ่อนใต้แถบแล้วกดซ่อนหมด: คืนขนาดก่อนย่อ เรียกกลับจากทาสก์บาร์จึงได้หน้าต่างเต็ม', async () => {
  const permission = { state: 'prompt' };
  let isAllowed = false;
  const win = fakeWin({ permission, minimize: async () => { if (!isAllowed) throw new Error('ปิดคำถามทิ้ง'); } });
  const hider = make(win);
  await hider.ready;
  hider.begin();
  await hider.hide(fakeMini());
  isAllowed = true;
  assert.equal(await hider.hideAll(), true);
  hider.miniClosed();
  assert.deepEqual(win.rect(), FULL);
});

test('เห็นทีละอัน: เรียกแอปใหญ่กลับจากทาสก์บาร์แล้วแจ้งให้ปิดแถบ แต่โฟกัสตอนไม่ได้ซ่อนไม่แจ้ง', async () => {
  for (const options of [{}, { permission: granted(), minimize: async () => {} }]) {
    const win = fakeWin(options);
    let returned = 0;
    const hider = createAppHider({ win, storage: memory(), now: () => (clock += 5000), onReturn: () => (returned += 1) });
    await hider.ready;
    win.fire('focus');
    assert.equal(returned, 0);
    hider.begin();
    await hider.hide(fakeMini());
    win.fire('focus');
    win.fire('focus');
    assert.equal(returned, 1);
    assert.deepEqual(win.rect(), FULL);
  }
});

test('แอปเต็มจออยู่ หดไม่ได้ จึงไม่แตะ', async () => {
  const win = fakeWin({ size: [-8, -8, 1936, 1048] });
  await make(win).hide(fakeMini());
  assert.deepEqual(win.rect(), [-8, -8, 1936, 1048]);
});

test('ซ่อนหมด: สำเร็จเมื่อย่อจริงได้เท่านั้น', async () => {
  const win = fakeWin({ permission: granted(), minimize: async () => { throw new Error('ไม่ให้'); } });
  const hider = make(win);
  await hider.ready;
  assert.equal(await hider.hideAll(), false);
  const ok = make(fakeWin({ permission: granted(), minimize: async () => {} }));
  await ok.ready;
  assert.equal(await ok.hideAll(), true);
});

test('กดไอคอนแอปที่ทาสก์บาร์ตอนซ่อนใต้แถบ คืนขนาดเต็ม แต่โฟกัสที่เกิดจากการหดเองไม่นับ', async () => {
  const win = fakeWin();
  let at = 0;
  const hider = createAppHider({ win, storage: memory(), now: () => at });
  await hider.hide(fakeMini());
  at = 100;
  win.fire('focus');
  assert.equal(win.outerWidth, 178);
  at = 3000;
  win.fire('focus');
  assert.deepEqual(win.rect(), FULL);
});

test('ปิดแอปทั้งที่ยังหดอยู่ เปิดครั้งหน้าต้องได้ขนาดเดิม', async () => {
  const storage = memory();
  const first = make(fakeWin(), storage);
  await first.hide(fakeMini());
  first.miniClosed(); // แถบเล็กปิดตามแอป คำสั่งคืนขนาดตอนนั้นไม่ทันมีผล
  const again = fakeWin({ size: [1508, 898, 178, 100] });
  make(again, storage);
  assert.deepEqual(again.rect(), FULL);
});

test('ปิดแถบเล็กไปก่อนตอบคำถามสิทธิ์ ไม่ซ่อนแอป', async () => {
  const win = fakeWin();
  const mini = { ...fakeMini(), closed: true };
  await make(win).hide(mini);
  assert.deepEqual(win.rect(), FULL);
});
