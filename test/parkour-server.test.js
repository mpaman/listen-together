import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWingPasses, earliest, finished, signPass, startRun, stepRun, verifyPass, wornLook } from '../server/parkour.js';
import { islands } from '../public/sky-land.js';

const FINISH = islands.length - 1;
const SECRET = 'test-only';
const climb = (run, pace) => {
  let r = run;
  for (let i = 1; i <= FINISH; i += 1) r = stepRun(r, i, earliest[i] * pace);
  return r;
};

test('ผ่านครบตามลำดับในเวลาที่เป็นไปได้เท่านั้นถึงนับว่าผ่าน', () => {
  assert.ok(earliest[FINISH] > 10_000);
  assert.ok(finished(climb(startRun(0), 1)));
  assert.equal(finished(climb(startRun(0), 0.9)), false, 'เร็วเกินคนวิ่ง');
  assert.equal(finished(stepRun(startRun(0), FINISH, 1e6)), false, 'กระโดดไปแท่นสุดท้ายเลย');
  assert.equal(finished(stepRun(stepRun(startRun(0), 1, 1e6), 3, 1e6)), false, 'ข้ามแท่น');
  assert.equal(finished(null), false);
});

test('ตกแล้ววิ่งซ้ำจากจุดเซฟไม่ผิด แต่รอบที่เสียแล้วกู้ไม่ได้ และค่าแปลกไม่พัง', () => {
  let run = stepRun(stepRun(startRun(0), 1, 9e5), 2, 9e5);
  run = stepRun(stepRun(run, 1, 9e5), 2, 9e5);
  assert.deepEqual([run.reached, run.broken], [2, false]);
  for (const bad of ['3', NaN, null, 3.5, {}]) assert.equal(stepRun(run, bad, 9e5), run);
  const broken = stepRun(run, 9, 9e5);
  assert.equal(stepRun(broken, 3, 9e5).broken, true);
  assert.equal(run.broken, false, 'ไม่แก้ของเดิม');
});

test('ใบผ่านด่านปลอมหรือของบัญชีอื่นใช้ไม่ได้ ใบของแขกใช้ต่อหลังล็อกอินได้', () => {
  const mine = signPass('a', 1, SECRET), guest = signPass(null, 1, SECRET);
  assert.ok(verifyPass(mine, 'a', SECRET));
  assert.equal(verifyPass(mine, 'b', SECRET), false);
  assert.ok(verifyPass(guest, 'b', SECRET));
  assert.equal(verifyPass(mine, 'a', 'other'), false);
  const forged = Buffer.from('{"owner":"b","at":1}').toString('base64url') + '.' + mine.split('.')[1];
  for (const bad of [forged, '', 'x', 'a.b', null, 5, 'z'.repeat(500)]) assert.equal(verifyPass(bad, 'b', SECRET), false);
});

function fakeSocket(account = null) {
  const on = {};
  return { data: { account }, on: (type, fn) => { on[type] = fn; }, send: (type, ...args) => on[type](...args) };
}

test('บอกว่าถึงยอดเฉย ๆ ไม่ได้ปีก · ใบจากรอบก่อนได้ปีกคืน · บัญชีเดียวกันอีกเครื่องได้ด้วย', () => {
  const passes = createWingPasses(SECRET, { open: false });
  let grants = 0;
  const env = { ready: () => true, allow: () => true, onGrant: () => { grants += 1; } };
  const cheat = fakeSocket();
  passes.bind(cheat, env);
  cheat.send('parkour:start');
  let reply;
  cheat.send('parkour:step', FINISH, res => { reply = res; });
  assert.deepEqual([reply, passes.allowed(cheat), grants], [{ ok: false }, false, 0]);
  const back = fakeSocket({ id: 'a' });
  passes.bind(back, env);
  back.send('parkour:claim', 'ปลอม', res => { reply = res; });
  assert.equal(reply.ok, false);
  back.send('parkour:claim', signPass('a', 1, SECRET), res => { reply = res; });
  assert.deepEqual([reply.ok, passes.allowed(back), grants], [true, true, 1]);
  assert.equal(passes.allowed(fakeSocket({ id: 'a' })), true);
  assert.equal(passes.allowed(fakeSocket({ id: 'b' })), false);
});

test('เปิดปีกให้ทุกคนก็ยังต้องยืนยันการผ่านก่อนรับกรอบและแจกครั้งเดียว', () => {
  const passes = createWingPasses(SECRET, { open: true });
  let grants = 0, reply;
  const guest = fakeSocket();
  passes.bind(guest, { ready: () => true, allow: () => true, onGrant: () => { grants++; } });
  guest.send('parkour:claim', '', res => { reply = res; });
  assert.deepEqual([reply.ok, passes.allowed(guest), grants], [false, true, 0]);
  for (let i = 0; i < 2; i++) guest.send('parkour:claim', signPass(null, 1, SECRET), res => { reply = res; });
  assert.deepEqual([reply.ok, passes.cleared(guest), grants], [true, true, 1]);
});

test('ยังไม่ผ่านด่านคนอื่นไม่เห็นปีก แต่ที่เลือกไว้ไม่หาย', () => {
  const wish = Object.freeze({ cls: 1, wing: 3 });
  assert.deepEqual(wornLook(wish, false), { cls: 1 });
  assert.equal(wornLook(wish, true), wish);
  assert.equal(wish.wing, 3);
});
