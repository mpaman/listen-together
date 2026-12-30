// ยอดฟังในบัญชี: เซิร์ฟเวอร์กรองข้อมูล สองเครื่องรวมกันถูก และส่งซ้ำไม่บวม
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { cleanPlays, cleanRange, installPlays } from '../server/plays.js';
import { databasePlays, temporaryPlays } from '../server/plays-store.js';
import { createPlayLog } from '../public/play-log.js';
import { createPlaySync } from '../public/play-sync.js';

const NOW = new Date(2026, 11, 30, 20).getTime();
const song = (key, extra) => ({ videoId: key.padEnd(11, 'x'), title: key, channel: 'c', ...extra });
const row = (key, extra) => ({ ...song(key), day: '2026-12-30', at: 5, rounds: 1, heard: 60, ...extra });
const quiet = (t) => t.mock.method(console, 'warn', () => {});

test('กรองแถวที่ผิดทิ้ง ตัดยอดที่เกินจริง และเหลือแถวเดียวต่อวันต่อเพลง', () => {
  const { rows } = cleanPlays({
    device: 'device-01',
    rows: [row('a', { rounds: 1 }), row('a', { rounds: 2, heard: 1e9, sec: 200, title: 'ก\0ข' }), row('b', { day: '2026-02-31' }), row('c', { day: '2027-06-01' }),
      row('d', { day: 5 }), row('e', { rounds: -3, heard: 1.5, at: NOW * 2 }), { ...row('f'), videoId: 'สั้น' }, row('g', { title: 7 }), null],
  }, NOW);
  assert.deepEqual(rows.map((one) => [one.title, one.rounds, one.heard, one.at, one.sec]), [['กข', 2, 90_000, 5, 200], ['e', 0, 0, 0, null]]);
  for (const bad of [null, {}, { device: 'สั้น', rows: [] }, { device: 'device-01' }, { device: 'device-01', rows: Array(201).fill(row('a')) }]) assert.equal(cleanPlays(bad, NOW), null);
});

test('ช่วงเดือนที่ขอ', () => {
  const ask = (from, to, device = 'device-01') => cleanRange({ device, from, to });
  assert.deepEqual(ask('2026-11', '2026-12'), { device: 'device-01', from: '2026-11', to: '2026-12' });
  for (const [from, to, device] of [['2026-12', '2026-11'], ['2025-01', '2026-12'], ['2026-13', '2026-13'], ['2026-12', undefined], ['2026-12', '2026-12', 'x']]) assert.equal(ask(from, to, device), null);
  assert.equal(cleanRange(), null);
});

// เซิร์ฟเวอร์จริงของเส้นทางนี้ แต่ใช้คุกกี้เป็นรหัสบัญชีตรง ๆ
async function serve(t, store) {
  const app = express();
  installPlays(app, { store, read: async (cookie) => (cookie ? { hash: cookie, marker: `tab:${cookie}` } : null) });
  const server = app.listen(0);
  t.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const requestAs = (account, marker = `tab:${account}`) => async (method, body, { path }) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/${path}`, {
      method, headers: { Cookie: account, 'X-Chok-Marker': marker, 'Content-Type': 'application/json' }, ...(body && { body: JSON.stringify(body) }),
    });
    if (!res.ok) throw Object.assign(new Error('ไม่ผ่าน'), { status: res.status });
    return res.status === 204 ? null : res.json();
  };
  return requestAs;
}
function device(request, id) {
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  const log = createPlayLog(storage, { now: () => NOW, newId: () => id });
  log.open('me');
  return { log, storage, sync: createPlaySync({ log, request, delay: 1, retry: 10 }) };
}
const totals = (log) => log.month('2026-12').map((one) => [one.day.slice(8), one.title, one.rounds, one.heard]).sort();

test('มือถือกับคอมบัญชีเดียวกันเห็นยอดรวมเท่ากัน · อีกบัญชีไม่เห็น', async (t) => {
  const requestAs = await serve(t, temporaryPlays((hash) => hash));
  const phone = device(requestAs('man'), 'phone-0001');
  const computer = device(requestAs('man'), 'computer-01');
  const stranger = device(requestAs('other'), 'other-0001');
  phone.log.addRound(song('a'), NOW - 5000);
  phone.log.addTime(song('a'), 200);
  computer.log.addRound(song('a'), NOW);
  computer.log.addTime(song('a'), 100);
  computer.log.addRound(song('b'), NOW - 86_400_000);
  for (const one of [phone, computer, phone, computer]) {
    await one.sync.push();
    await one.sync.load('2026-11', '2026-12');
  }
  await phone.sync.load('2026-12');
  const expected = [['29', 'b', 1, 0], ['30', 'a', 2, 300]];
  assert.deepEqual(totals(phone.log), expected);
  assert.deepEqual(totals(computer.log), expected);
  assert.deepEqual(phone.log.list([]).map((one) => [one.title, one.at]), [['a', NOW], ['b', NOW - 86_400_000]], 'ประวัติรายวันเห็นเหมือนกันทุกเครื่อง');
  await stranger.sync.load('2026-12');
  assert.deepEqual(totals(stranger.log), []);
});

test('ออกจากระบบแล้วเข้าใหม่ในเครื่องเดิม ยอดเดิมยังอยู่และไม่นับซ้ำ', async (t) => {
  const requestAs = await serve(t, temporaryPlays((hash) => hash));
  const before = device(requestAs('man'), 'phone-0001');
  before.log.addRound(song('a'), NOW);
  await before.sync.push();
  before.log.leave();
  const after = device(requestAs('man'), 'phone-0002');
  after.log.addRound(song('a'), NOW);
  await after.sync.push();
  await after.sync.load('2026-12');
  assert.deepEqual(totals(after.log), [['30', 'a', 2, 0]]);
  assert.equal(after.log.firstMonth(), '2026-12');
});

test('ข้อมูลเยอะส่งเป็นชุดจนหมด · ฟังเพลงใหม่แล้วส่งเองโดยไม่ต้องสั่ง', async (t) => {
  const requestAs = await serve(t, temporaryPlays((hash) => hash));
  const one = device(requestAs('man'), 'phone-0001');
  one.log.keep(Array.from({ length: 450 }, (_, i) => song(`s${i}`, { at: NOW - i })));
  await one.sync.push({ leaving: true });
  assert.ok(one.sync.clean());
  one.log.addRound(song('new'), NOW);
  one.sync.changed();
  for (let i = 0; i < 100 && !one.sync.clean(); i += 1) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(one.sync.clean());
});

test('เซิร์ฟเวอร์ล่มชั่วคราว เก็บในเครื่องแล้วลองใหม่เอง · เซสชันหมดแล้วไม่ยิงซ้ำ', async () => {
  let calls = 0;
  let status = 503;
  const one = device(async () => {
    calls += 1;
    if (status) throw Object.assign(new Error('ล่ม'), { status });
    return null;
  }, 'phone-0001');
  one.log.addRound(song('a'), NOW);
  await one.sync.push();
  assert.equal(one.sync.clean(), false);
  status = 0;
  for (let i = 0; i < 100 && !one.sync.clean(); i += 1) await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(one.sync.clean());
  status = 401;
  one.log.addRound(song('b'), NOW);
  await one.sync.push();
  const after = calls;
  await one.sync.push();
  assert.equal(calls, after);
  assert.equal(one.log.list([]).length, 2, 'ยอดยังอยู่ในเครื่อง');
});

test('รหัสแท็บไม่ตรงหรือไม่ได้ล็อกอินเข้าไม่ได้ · คำขอผิดได้ 400 · ฐานล่มได้ 503 · เต็มได้ 413', async (t) => {
  const warn = quiet(t);
  const requestAs = await serve(t, temporaryPlays((hash) => hash));
  const range = { path: 'plays?device=device-01&from=2026-12&to=2026-12' };
  await assert.rejects(requestAs('man', 'tab:other')('GET', null, range), { status: 401 });
  await assert.rejects(requestAs('')('GET', null, range), { status: 401 });
  await assert.rejects(requestAs('man')('GET', null, { path: 'plays' }), { status: 400 });
  await assert.rejects(requestAs('man')('PUT', { rows: [] }, { path: 'plays' }), { status: 400 });
  assert.equal(await requestAs('man')('PUT', { device: 'device-01', rows: [null] }, { path: 'plays' }), null);
  const down = await serve(t, { getPlays: async () => { throw Object.assign(new Error('x'), { code: '42P01' }); }, savePlays: async () => false });
  await assert.rejects(down('man')('GET', null, range), { status: 503 });
  await assert.rejects(down('man')('PUT', { device: 'device-01', rows: [row('a')] }, { path: 'plays' }), { status: 413 });
  assert.equal(warn.mock.callCount(), 1);
});

test('ที่เก็บจริงส่งค่าเป็นพารามิเตอร์ ไม่ต่อข้อความลงในคำสั่ง', async () => {
  const calls = [];
  const pool = { query: async (sql, values) => { calls.push([sql, values]); return { rows: /AS since/.test(sql) ? [{ since: '2026-10-01' }] : [row('a', { isMine: true }), row('b', { isMine: false })], rowCount: 1 }; } };
  const store = databasePlays(pool);
  const found = await store.getPlays('hash', { device: 'device-01', from: '2026-11', to: '2026-12' });
  assert.deepEqual([found.mine[0].title, found.others[0].title, found.since, 'isMine' in found.mine[0]], ['a', 'b', '2026-10-01', false]);
  assert.deepEqual(calls[0][1], ['hash', 'device-01', '2026-11-01', '2027-01-01']);
  assert.equal(await store.savePlays('hash', { device: "x'; DROP", rows: [row('a')] }), true);
  assert.ok(calls.every(([sql]) => !sql.includes('DROP')));
  assert.equal(temporaryPlays(() => undefined).savePlays('x', { device: 'device-01', rows: [] }), false);
});
