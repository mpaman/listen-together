import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfileSync, startingProfile } from '../public/profile-sync.js';

const look = cls => ({ cls, hat: 0 });
const tick = () => new Promise(resolve => setTimeout(resolve, 5));

function setup({ saved = null, write } = {}) {
  const calls = [];
  const states = [];
  const sync = createProfileSync({
    saved, delay: 0, onState: state => states.push(state),
    write: write ?? (async (profile, options) => { calls.push({ ...profile, ...options }); }),
  });
  return { calls, states, sync };
}

test('บัญชีใหม่รับชื่อและชุดที่ใช้อยู่ในเครื่องมาแทนการสุ่ม', () => {
  const device = { name: 'แมว', look: look(3) };
  assert.deepEqual(startingProfile({ name: '', look: null }, device), device);
});

test('บัญชีที่เคยบันทึกแล้วใช้ชุดของบัญชีทั้งตัว ไม่ปนกับชุดในเครื่อง', () => {
  const member = { name: 'chok', look: { cls: 1 } };
  assert.deepEqual(startingProfile(member, { name: 'แมว', look: look(3) }), { name: 'chok', look: { cls: 1 } });
  assert.deepEqual(startingProfile({ name: 'chok', look: {} }, { name: 'แมว', look: look(3) }).look, look(3));
});

test('ไม่เขียนซ้ำเมื่อค่าตรงกับบัญชี แม้ฐานข้อมูลเรียงคีย์ต่างกัน', async () => {
  const { calls, sync } = setup({ saved: { name: 'chok', look: { hat: 0, cls: 1 } } });
  sync.push({ name: 'chok', look: { cls: 1, hat: 0 } });
  await tick();
  assert.equal(calls.length, 0);
});

test('กดเปลี่ยนชุดรัวแล้วส่งเฉพาะชุดสุดท้าย', async () => {
  const { calls, states, sync } = setup();
  for (const cls of [1, 2, 3]) sync.push({ name: 'chok', look: look(cls) });
  await tick();
  assert.deepEqual(calls.map(x => x.look.cls), [3]);
  assert.deepEqual(states.at(-1), 'saved');
});

test('คำขอเก่าที่ช้าไม่ทับชุดใหม่ เพราะส่งทีละคำขอ', async () => {
  const finish = [];
  const sent = [];
  const { sync } = setup({ write: profile => new Promise(resolve => { sent.push(profile.look.cls); finish.push(resolve); }) });
  sync.push({ name: 'chok', look: look(1) });
  await tick();
  sync.push({ name: 'chok', look: look(2) });
  await tick();
  assert.deepEqual(sent, [1]);
  finish.shift()();
  await tick();
  assert.deepEqual(sent, [1, 2]);
});

test('ปิดหน้าก่อนครบเวลารอยังส่งชุดล่าสุดแบบ keepalive', () => {
  const { calls, sync } = setup();
  sync.push({ name: 'chok', look: look(4) });
  sync.flush();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].look.cls, 4);
  assert.equal(calls[0].keepalive, true);
});

test('บันทึกพลาดแล้วแจ้ง และลองค่าเดิมใหม่ได้', async () => {
  let fail = true;
  let count = 0;
  const { states, sync } = setup({ write: async () => { count++; if (fail) throw new Error('เน็ตหลุด'); } });
  sync.push({ name: 'chok', look: look(1) });
  await tick();
  assert.equal(states.at(-1), 'error');
  fail = false;
  sync.push({ name: 'chok', look: look(1) });
  await tick();
  assert.equal(count, 2);
  assert.equal(states.at(-1), 'saved');
});

test('ชื่อว่างไม่ถูกส่งไปทับชื่อเดิม', async () => {
  const { calls, sync } = setup();
  sync.push({ name: '  ', look: look(1) });
  await tick();
  assert.equal(calls.length, 0);
});

test('ออกจากระบบรอชุดล่าสุดบันทึกจบก่อน แม้มีคำขอค้างอยู่', async () => {
  const done = [];
  const { sync } = setup({ write: async profile => { await tick(); done.push(profile.look.cls); } });
  sync.push({ name: 'chok', look: look(1) });
  await new Promise(resolve => setTimeout(resolve, 2));
  sync.push({ name: 'chok', look: look(2) });
  await sync.settle();
  assert.deepEqual(done.at(-1), 2);
});
