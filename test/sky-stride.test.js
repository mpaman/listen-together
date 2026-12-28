import test from 'node:test';
import assert from 'node:assert/strict';
import { createStride, SPIN_SECONDS } from '../public/sky-stride.js';

test('ดีดตัวรอบสองสูงกว่าเดิม หมุนครบรอบและกระโดดครั้งที่สามไม่ได้จนกว่าจะลงพื้น', () => {
  const s = createStride();
  assert.equal(s.leap(7.6, true), 7.6);
  assert.ok(s.leap(7.6, false) > 7.6);
  assert.equal(s.leap(7.6, false), 0);
  s.step(SPIN_SECONDS/2, false, false, false);
  assert.ok(Math.abs(s.rotation()-Math.PI) < .001);
  s.step(SPIN_SECONDS/2, false, false, true);
  assert.equal(s.rotation(), 0);
  assert.equal(s.leap(13.6, true), 13.6);
  s.reset();
  assert.equal(s.state.jumps, 0);
  assert.ok(s.leap(7.6, false) > 0);
  assert.equal(s.leap(7.6, false), 0);
});

test('ยืนนิ่งไม่เสียพลัง เมื่อแดชหมดต้องผ่อนก่อนเร่งใหม่ และความถี่เฟรมไม่ทำให้พลังต่างกัน', () => {
  for (const rate of [30,60,120]) {
    const s = createStride();
    assert.equal(s.step(1, true, false, true), false);
    assert.equal(s.state.energy, 1);
    for (let i = 0; i < rate * 1.4; i++) s.step(1/rate, true, true, true);
    assert.ok(Math.abs(s.state.energy - .5) < .01);
    s.step(1.5,true,true,false);
    assert.equal(s.state.energy,0);
    assert.equal(s.step(.1,true,true,true), false);
    s.step(.1,false,true,true);
    assert.equal(s.state.energy,0);
    for (let i = 0; i < rate; i++) s.step(1/rate,false,true,true);
    assert.equal(s.step(.01,true,true,true),true);
    s.reset();
    assert.equal(s.state.energy,1);
  }
});
