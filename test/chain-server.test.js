import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanChainPose, createChains, saveFor } from '../server/chain.js';

const POSE = { x: 0, y: 1, z: -3, ry: 0, vy: 0, g: true, r: 0, i: 2, t: 1 };

function room(ids) {
  const users = new Map(ids.map((id) => [id, { name: 'ชื่อ' + id }])), inbox = new Map(ids.map((id) => [id, []]));
  let now = 1000;
  const chains = createChains({ now: () => now });
  const sockets = Object.fromEntries(ids.map((id) => {
    const on = {}, put = (to) => (type, data) => inbox.get(to)?.push([type, data]);
    chains.bind({ id, on: (type, fn) => { on[type] = fn; }, emit: put(id), to: (other) => ({ emit: put(other) }) }, { users: () => users, allow: () => true });
    return [id, { send: (type, ...args) => on[type](...args), got: (type) => inbox.get(id).filter(([t]) => t === type).map(([, d]) => d) }];
  }));
  return { ...sockets, users, wait: (ms) => { now += ms; } };
}
const ask = (r, from, to) => { let res; r[from].send('chain:invite', to, (v) => { res = v; }); return res; };
function paired(ids = ['a', 'b', 'c']) {
  const r = room(ids);
  ask(r, 'a', 'b');
  r.b.send('chain:answer', { from: 'a', ok: true });
  return r;
}

test('ชวนแล้วตอบรับจึงผูกโซ่ ทั้งคู่ได้เวลาเริ่มเดียวกันและยืนคนละฝั่ง', () => {
  const r = paired(), [a] = r.a.got('chain:start'), [b] = r.b.got('chain:start');
  assert.equal(r.b.got('chain:invited')[0].name, 'ชื่อa');
  assert.deepEqual([a.partner, b.partner, a.at === b.at, a.side, b.side], ['b', 'a', true, 0, 1]);
  assert.ok(ask(r, 'c', 'a').error, 'คนที่ผูกอยู่แล้วชวนไม่ได้');
  assert.ok(ask(r, 'c', 'c').error);
  assert.ok(ask(r, 'c', 'ไม่มี').error);
});

test('รับแทนคนอื่นไม่ได้ คำชวนหมดอายุหรือยกเลิกแล้วใช้ไม่ได้ ปฏิเสธแล้วคนชวนรู้', () => {
  const r = room(['a', 'b', 'c']);
  ask(r, 'a', 'b');
  r.c.send('chain:answer', { from: 'a', ok: true });
  assert.equal(r.a.got('chain:start').length, 0);
  r.wait(60_000);
  r.b.send('chain:answer', { from: 'a', ok: true });
  assert.equal(r.a.got('chain:start').length, 0);
  ask(r, 'a', 'b');
  r.a.send('chain:cancel');
  r.b.send('chain:answer', { from: 'a', ok: true });
  assert.equal(r.a.got('chain:start').length, 0);
  assert.equal(r.b.got('chain:cancelled').length, 1);
  ask(r, 'a', 'b');
  r.b.send('chain:answer', { from: 'a', ok: false });
  assert.equal(r.a.got('chain:declined').at(-1).name, 'ชื่อb');
  for (const bad of [null, undefined, 5, {}]) r.b.send('chain:answer', bad);
});

test('ตำแหน่งส่งให้คู่คนเดียว ค่าแปลกและแพ็กเก็ตก่อนกลับจุดเซฟถูกทิ้ง ส่งถี่เกินถูกตัด', () => {
  const r = paired();
  r.a.send('chain:pose', POSE);
  assert.equal(r.b.got('chain:pose').length, 1);
  assert.equal(r.c.got('chain:pose').length, 0);
  r.c.send('chain:pose', POSE);
  r.a.send('chain:pose', { ...POSE, t: 9 });
  for (const bad of [{ x: NaN }, { x: 1e9 }, { y: '1' }, { i: 99 }, { i: 1.5 }, { r: -1 }]) assert.equal(cleanChainPose({ ...POSE, ...bad }), null);
  assert.equal(cleanChainPose(null), null);
  assert.equal(r.b.got('chain:pose').length, 1);
  for (let i = 0; i < 100; i += 1) r.a.send('chain:pose', POSE);
  assert.ok(r.b.got('chain:pose').length <= 20);
});

test('คนหนึ่งตกทั้งคู่กลับจุดเซฟที่ถึงแล้วทั้งสองคน ตกพร้อมกันนับครั้งเดียว', () => {
  const r = paired();
  r.a.send('chain:pose', { ...POSE, i: 10 });
  r.b.send('chain:pose', { ...POSE, i: 8 });
  r.a.send('chain:fall', { turn: 1, index: 10 });
  r.b.send('chain:fall', { turn: 1, index: 8 });
  assert.deepEqual(r.a.got('chain:reset'), [{ index: 4, turn: 2, by: 'a' }]);
  assert.deepEqual(r.b.got('chain:reset'), [{ index: 4, turn: 2, by: 'a' }]);
  assert.equal(saveFor(9, 12), 9);
  for (const bad of [null, {}, { turn: 2, index: 'x' }]) r.a.send('chain:fall', bad);
  assert.equal(r.a.got('chain:reset').length, 1);
});

test('ออกหรือหลุดแล้วปลดโซ่ให้อีกคน และอีกคนชวนคนใหม่ได้ทันที', () => {
  const r = paired();
  r.a.send('disconnect');
  assert.equal(r.b.got('chain:end')[0].name, 'ชื่อa');
  assert.equal(r.a.got('chain:end').length, 0);
  r.b.send('chain:leave');
  assert.ok(ask(r, 'b', 'c').ok);
});
