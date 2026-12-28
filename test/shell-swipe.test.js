// ปัดนิ้วหุบ/กางเมนูซ้ายและแผงเพลงขวา
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindShellSwipe, swipeGoal } from '../public/shell-swipe.js';

const goal = (zone, dir, side, panel) => swipeGoal({ zone, dir, side, panel });

test('บนเมนู: ปัดซ้ายหุบ ปัดขวากาง', () => {
  assert.deepEqual(goal('side', -1, 'on', 'on'), ['side', 'off']);
  assert.deepEqual(goal('side', 1, 'off', 'on'), ['side', 'on']);
  assert.equal(goal('side', -1, 'off', 'on'), null);
});

test('บนแผงเพลง: ปัดขวาหุบ ส่วนปัดซ้ายเป็นของแถวคิว', () => {
  assert.deepEqual(goal('panel', 1, 'on', 'on'), ['panel', 'off']);
  assert.equal(goal('panel', -1, 'on', 'on'), null);
});

test('ขอบขวาตอนหุบอยู่: ปัดซ้ายกางแผงเพลง', () => {
  assert.deepEqual(goal('edge', -1, 'on', 'off'), ['panel', 'on']);
  assert.equal(goal('edge', 1, 'on', 'off'), null);
});

test('กลางหน้ากำลังเล่น: หุบฝั่งที่เปิดอยู่ก่อน แล้วค่อยกางอีกฝั่ง', () => {
  assert.deepEqual(goal('stage', -1, 'on', 'off'), ['side', 'off']);
  assert.deepEqual(goal('stage', -1, 'off', 'off'), ['panel', 'on']);
  assert.deepEqual(goal('stage', 1, 'off', 'on'), ['panel', 'off']);
  assert.deepEqual(goal('stage', 1, 'off', 'off'), ['side', 'on']);
  assert.equal(goal('stage', 1, 'on', 'off'), null);
});

function setup(zone = 'side') {
  const on = {};
  const done = [];
  const app = { addEventListener: (type, run) => { on[type] = run; }, querySelector: () => null };
  bindShellSwipe(app, { zoneOf: () => zone, state: () => ({ side: 'on', panel: 'on' }), apply: (...args) => done.push(args) });
  const fire = (type, x, y = 0, more = {}) => on[type]({ type, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, target: {}, ...more });
  return { fire, done };
}

test('ปัดยาวพอสั่งครั้งเดียว ไม่ต้องรอยกนิ้ว', () => {
  const { fire, done } = setup();
  fire('pointerdown', 200);
  fire('pointermove', 185);
  assert.deepEqual(done, []);
  fire('pointermove', 140);
  fire('pointermove', 60);
  assert.deepEqual(done, [['side', 'off']]);
});

test('เลื่อนขึ้นลง เมาส์ และปัดผิดทาง ไม่ทำอะไร', () => {
  const { fire, done } = setup();
  fire('pointerdown', 200);
  fire('pointermove', 190, 40);
  fire('pointermove', 60, 60);
  fire('pointerdown', 200, 0, { pointerType: 'mouse' });
  fire('pointermove', 60, 0, { pointerType: 'mouse' });
  fire('pointerdown', 100);
  fire('pointermove', 115);
  fire('pointermove', 10);
  assert.deepEqual(done, []);
});
