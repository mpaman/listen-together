// Space เล่น/หยุดเพลง: ห้ามแย่งปุ่มจากช่องพิมพ์ เกม กล่องที่เปิดอยู่ และคนที่ไล่ปุ่มด้วยคีย์บอร์ด
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindPlayKey, PRESSABLE, TYPING } from '../public/play-key.js';

const target = (...kinds) => ({ closest: (selector) => (kinds.includes(selector) ? {} : null) });
const page = target();

function setup({ busy = false, byKeys = false } = {}) {
  const on = {};
  const state = { busy, byKeys, pressed: 0 };
  bindPlayKey({
    root: { addEventListener: (type, run) => { on[type] = run; } },
    isBusy: () => state.busy, byKeys: () => state.byKeys, press: () => { state.pressed += 1; },
  });
  // ส่งปุ่มหนึ่งครั้ง คืนว่าโค้ดเรารับปุ่มนั้นไว้เองไหม
  const fire = (type, node, extra = {}) => {
    let taken = false;
    on[type]({ code: 'Space', target: node, composedPath: () => [node], stopPropagation() {}, preventDefault() { taken = true; }, ...extra });
    return taken;
  };
  return { state, fire };
}

test('Space ที่หน้าเว็บ = เล่น/หยุด · กดค้างนับครั้งเดียวและหน้าไม่เลื่อน', () => {
  const { state, fire } = setup();
  assert.equal(fire('keydown', page), true);
  assert.equal(fire('keydown', page, { repeat: true }), true);
  assert.equal(fire('keyup', page), true);
  assert.equal(state.pressed, 1);
  fire('keydown', page);
  assert.equal(state.pressed, 2);
});

test('กำลังพิมพ์อยู่ Space ต้องเป็นเว้นวรรค แม้ช่องอยู่ในหน้าต่างเพลงลอย', () => {
  const { state, fire } = setup();
  assert.equal(fire('keydown', target(TYPING)), false);
  assert.equal(fire('keyup', target(TYPING)), false);
  const host = page; // shadow DOM: หน้าเว็บเห็นแค่กล่องนอก ช่องจริงอยู่ใน composedPath
  assert.equal(fire('keydown', host, { composedPath: () => [target(TYPING), host] }), false);
  assert.equal(state.pressed, 0);
});

test('เพิ่งคลิกปุ่มด้วยเมาส์ Space คุมเพลง · ไล่ด้วย Tab อยู่ Space กดปุ่มนั้น', () => {
  const { state, fire } = setup();
  assert.equal(fire('keydown', target(PRESSABLE)), true);
  state.byKeys = true;
  assert.equal(fire('keydown', target(PRESSABLE)), false);
  assert.equal(fire('keyup', target(PRESSABLE)), false);
  assert.equal(fire('keydown', page), true);
  assert.equal(state.pressed, 2);
});

test('เปิดเกมหรือมีกล่องเปิดอยู่ และปุ่มผสม ไม่ยุ่งกับเพลง', () => {
  const { state, fire } = setup({ busy: true });
  assert.equal(fire('keydown', page), false);
  state.busy = false;
  for (const mod of ['ctrlKey', 'metaKey', 'altKey', 'shiftKey']) assert.equal(fire('keydown', page, { [mod]: true }), false);
  assert.equal(fire('keydown', page, { code: 'KeyK' }), false);
  assert.equal(state.pressed, 0);
});
