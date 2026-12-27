import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVolume, iconFor, parseSaved, VOLUME_KEY } from '../public/volume.js';

// ตัวเล่นปลอม: จดว่าโดนสั่งอะไรล่าสุด
function fakePlayer() {
  return { level: null, muted: null, setVolume(v) { this.level = v; }, mute() { this.muted = true; }, unmute() { this.muted = false; } };
}
function memoryStorage(init = {}) {
  const data = { ...init };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, data };
}
// ปุ่ม/แถบปลอมพอให้ render + ยิง event ได้ (ไม่ต้องมี DOM จริง)
function fakeControl() {
  const listeners = {};
  const attrs = {};
  return {
    value: '',
    style: { setProperty() {} },
    setAttribute: (k, v) => { attrs[k] = v; },
    querySelector: () => ({ setAttribute: (k, v) => { attrs[`use:${k}`] = v; } }),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    fire: (type, e = {}) => listeners[type]?.({ preventDefault() {}, stopPropagation() {}, ...e }),
    attrs,
  };
}

test('parseSaved: ค่าเสีย/ไม่มี = ค่าเริ่มต้น · ปัดให้อยู่ 0..100', () => {
  assert.deepEqual(parseSaved(null), { level: 100, muted: false });
  assert.deepEqual(parseSaved('{bad json'), { level: 100, muted: false });
  assert.deepEqual(parseSaved('{"level":150,"muted":true}'), { level: 100, muted: true });
  assert.deepEqual(parseSaved('{"level":80,"muted":false}'), { level: 80, muted: false }); // เคยตั้งเองไว้ที่ค่าเริ่มต้นเดิม ห้ามเปลี่ยนให้
  assert.deepEqual(parseSaved('{"level":-3}'), { level: 0, muted: false });
});

test('iconFor: ปิด/0 = กากบาท · เบา = คลื่นเดียว · ดัง = สองคลื่น', () => {
  assert.equal(iconFor(60, true), 'i-volume-off');
  assert.equal(iconFor(0, false), 'i-volume-off');
  assert.equal(iconFor(30, false), 'i-volume-low');
  assert.equal(iconFor(80, false), 'i-volume');
});

test('เลื่อนแถบ → ตั้งเสียงตัวเล่น + จำค่า + อีกแถบตามด้วย', () => {
  const player = fakePlayer();
  const storage = memoryStorage();
  const v = createVolume({ getPlayer: () => player, forcedMute: () => false, storage });
  const a = { btn: fakeControl(), slider: fakeControl() };
  const b = { btn: fakeControl(), slider: fakeControl() };
  v.bind(a.btn, a.slider);
  v.bind(b.btn, b.slider);
  a.slider.value = '35';
  a.slider.fire('input');
  assert.equal(player.level, 35);
  assert.equal(player.muted, false);
  assert.equal(b.slider.value, '35');
  assert.deepEqual(JSON.parse(storage.data[VOLUME_KEY]), { level: 35, muted: false });
});

test('กดลำโพง = ปิด/เปิดเสียง โดยระดับเดิมไม่หาย · ระดับ 0 แล้วกด = กลับมา 80 ไม่ดังเต็มทันที', () => {
  const player = fakePlayer();
  const v = createVolume({ getPlayer: () => player, forcedMute: () => false, storage: memoryStorage() });
  const btn = fakeControl();
  const slider = fakeControl();
  v.bind(btn, slider);
  btn.fire('click');
  assert.equal(player.muted, true);
  assert.equal(slider.value, '0');
  btn.fire('click');
  assert.equal(player.muted, false);
  assert.equal(v.get().level, 100);
  slider.value = '0';
  slider.fire('input');
  btn.fire('click');
  assert.equal(v.get().level, 80);
  assert.equal(player.muted, false);
});

// host ฟังจาก YouTube Music อยู่แล้ว → เว็บต้องเงียบ แต่ไม่ลบค่าที่ผู้ใช้ตั้ง
test('เป็น host = ปิดเสียงเว็บ · เลิก host แล้วเสียงกลับมาเท่าเดิม', () => {
  const player = fakePlayer();
  let hosting = true;
  const v = createVolume({ getPlayer: () => player, forcedMute: () => hosting, storage: memoryStorage({ [VOLUME_KEY]: '{"level":55}' }) });
  v.apply();
  assert.equal(player.muted, true);
  assert.equal(player.level, 55);
  hosting = false;
  v.apply();
  assert.equal(player.muted, false);
  assert.equal(player.level, 55);
});

test('ลูกศรบนปุ่มลำโพงปรับทีละ 5 · ตันที่ 0..100', () => {
  const player = fakePlayer();
  const v = createVolume({ getPlayer: () => player, forcedMute: () => false, storage: memoryStorage({ [VOLUME_KEY]: '{"level":98}' }) });
  const btn = fakeControl();
  v.bind(btn, fakeControl());
  btn.fire('keydown', { key: 'ArrowUp' });
  assert.equal(v.get().level, 100);
  btn.fire('keydown', { key: 'ArrowDown' });
  assert.equal(v.get().level, 95);
});

test('ตัวเล่นยังโหลดไม่เสร็จ → ไม่พัง (initPlayer เรียก apply อีกรอบ)', () => {
  const v = createVolume({ getPlayer: () => null, forcedMute: () => false, storage: memoryStorage() });
  assert.doesNotThrow(() => v.apply());
});
