import { cleanLook } from '../public/people-catalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import express from 'express';
import { OAuth2Client } from 'google-auth-library';
import { Server } from 'socket.io';
import { installAccounts, googleVerifier } from '../server/accounts.js';
import { openStore } from '../server/account-store.js';

const clientId = 'test.apps.googleusercontent.com';
const origin = 'http://localhost:3030';
const env = { GOOGLE_CLIENT_ID: clientId, ACCOUNT_ORIGIN: origin, ACCOUNT_STORE: 'memory' };
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const encode = data => Buffer.from(JSON.stringify(data)).toString('base64url');

// ใช้กุญแจชั่วคราวในเทสต์ ตรวจผ่านไลบรารีจริงโดยไม่ส่งข้อมูลไปที่ Google
function token(nonce, sub, changes = {}) {
  const now = Math.floor(Date.now() / 1000);
  const claims = { iss: 'https://accounts.google.com', aud: clientId, iat: now, exp: now + 3600, sub, nonce, ...changes };
  const payload = encode({ alg: 'RS256', kid: 'local' }) + '.' + encode(claims);
  return payload + '.' + sign('RSA-SHA256', Buffer.from(payload), privateKey).toString('base64url');
}

function verifier() {
  const client = new OAuth2Client(clientId);
  client.getFederatedSignonCertsAsync = async () => ({ certs: { local: publicKey.export({ type: 'spki', format: 'pem' }) } });
  return googleVerifier(clientId, client);
}

async function start(t, settings = env) {
  const app = express();
  const server = createServer(app);
  const io = new Server(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://localhost:' + server.address().port;
  settings = { ...settings, ACCOUNT_ORIGIN: url };
  const store = openStore(null, true);
  installAccounts(app, io, settings, { verify: verifier(), store });
  t.after(() => io.close());
  const call = (path, cookie = '', data, from = url, { method = data ? 'POST' : 'GET', marker = '' } = {}) => fetch(url + '/api/auth/' + path, {
    method,
    headers: { Cookie: cookie, Origin: from, 'X-Chok-Account': '1', 'X-Chok-Marker': marker, 'Content-Type': 'application/json' },
    body: data && JSON.stringify(data),
  });
  return { call, io, store };
}

const takeCookie = r => r.headers.getSetCookie().find(x => /^chok-local-\d+=/.test(x))?.split(';')[0];

async function login(call, sub) {
  const challenge = await call('challenge', '', {});
  const { nonce } = await challenge.json();
  const flow = challenge.headers.get('set-cookie').split(';')[0];
  const data = { credential: token(nonce, sub), nonce };
  const result = await call('google', flow, data);
  assert.equal(result.status, 204);
  assert.match(result.headers.get('set-cookie'), /HttpOnly/);
  assert.equal((await call('google', flow, data)).status, 401);
  return takeCookie(result);
}

test('ตรวจลายเซ็น ผู้รับ ผู้ออก อายุ และ nonce ด้วยกุญแจทดสอบ', async () => {
  const verify = verifier();
  assert.equal(await verify(token('n', 'test'), 'n'), 'test');
  for (const change of [{ aud: 'other' }, { iss: 'other' }, { exp: 100 }, { nonce: 'wrong' }, { sub: '' }]) {
    await assert.rejects(verify(token('n', 'test', change), 'n'));
  }
  await assert.rejects(verify(token('n', 'test') + 'xxx', 'n'));
});

test('ปิดโหมดชั่วคราวบนเครื่องจริง และใช้ Guest ได้เมื่อยังไม่ตั้งค่า', async t => {
  for (const settings of [{}, { ...env, NODE_ENV: 'production' }]) {
    const { call } = await start(t, settings);
    assert.deepEqual(await (await call('me')).json(), { enabled: false });
    assert.equal((await call('google', '', {})).status, 404);
  }
});

test('โปรไฟล์คนละบัญชีใช้ชื่อซ้ำได้และเรียกคืนบนเครื่องใหม่ได้โดยไม่เผย sub', async t => {
  const { call } = await start(t);
  const me = async c => (await (await call('me', c)).json()).member;
  assert.equal(await me(''), null);
  const first = await login(call, 'alpha');
  const second = await login(call, 'beta');
  const { marker } = await me(first);
  const profile = { marker, name: 'DJ', look: { cls: 1 } };
  assert.equal((await call('profile', second, profile)).status, 401);
  assert.equal((await call('profile', first, profile)).status, 204);
  assert.equal((await me(second)).name, '');
  assert.equal((await call('profile', second, { ...profile, marker: (await me(second)).marker })).status, 204);
  const other = await login(call, 'alpha');
  const shared = await me(other);
  assert.equal(shared.name, 'DJ');
  assert.deepEqual(shared.look, { ...cleanLook({ cls: 1 }) }); // ตัวละครรุ่นก่อนถูกแปลงตอนบันทึก
  assert.deepEqual(Object.keys(shared).sort(), ['avatar', 'key', 'look', 'marker', 'name']);
  assert.equal((await call('logout', first, {})).status, 204);
  assert.equal(await me(first), null);
  assert.equal((await me(other)).name, 'DJ');
});

test('ปฏิเสธคำขอต่างเว็บ คำขอหมดอายุ และการใช้คุกกี้เก่าหลังออกจากระบบ', async t => {
  const { call, store } = await start(t);
  assert.equal((await call('challenge', '', {}, 'https://other.example')).status, 403);
  assert.equal((await call('google', '', { credential: 'bad' })).status, 401);
  const flow = await call('challenge', '', {});
  const cookie = flow.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('google', cookie, { credential: 'bad', nonce: (await flow.json()).nonce })).status, 401);
  await store.create('subject', 'expired', 1);
  assert.equal(await store.get('expired'), null);
  assert.equal(await store.save('expired', 'name', {}), false);
  const session = await login(call, 'subject');
  await call('logout', session, {});
  assert.equal((await call('profile', session, {})).status, 401);
});

test('เปิดหน้าล็อกอินสองแท็บพร้อมกันแล้วใช้คำขอแท็บแรกได้ครั้งเดียว', async t => {
  const { call } = await start(t);
  const jar = new Map();
  const flows = [];
  for (let i = 0; i < 2; i++) {
    const r = await call('challenge', Array.from(jar.values()).join('; '), {});
    const pair = r.headers.get('set-cookie').split(';')[0];
    jar.set(pair.split('=')[0], pair);
    flows.push(await r.json());
  }
  const cookies = Array.from(jar.values()).join('; ');
  for (const { nonce } of flows) {
    const data = { credential: token(nonce, 'same'), nonce };
    assert.equal((await call('google', cookies, data)).status, 204);
    assert.equal((await call('google', cookies, data)).status, 401);
  }
});

const track = { videoId: 'aaaaaaaaaaa', title: 'เพลง', channel: 'ช่อง' };
const library = { liked: [track], history: [], lists: [], resume: null };

async function owner(call, sub) {
  const cookie = await login(call, sub);
  const { marker } = (await (await call('me', cookie)).json()).member;
  const open = (method, data, from) => call('library', cookie, data, from, { method, marker });
  return { cookie, marker, open };
}

test('คลังเพลงแยกตามบัญชี เห็นตรงกันทุกเครื่อง และไม่ยอมให้รุ่นเก่าเขียนทับ', async t => {
  const { call } = await start(t);
  const phone = await owner(call, 'alpha');
  const laptop = await owner(call, 'alpha');
  const friend = await owner(call, 'beta');
  const body = { revision: 0, library, prefs: { 'duel-class': 'sword', 'other-key': 'x' } };
  assert.equal((await phone.open('GET')).status, 200);
  assert.deepEqual(await (await phone.open('PUT', body)).json(), { revision: 1 });
  assert.deepEqual(await (await laptop.open('GET')).json(), { revision: 1, library, prefs: { 'duel-class': 'sword' } });
  assert.equal((await laptop.open('PUT', body)).status, 409);
  assert.equal((await (await friend.open('GET')).json()).library, null);
});

test('คลังเพลงปฏิเสธคนไม่ล็อกอิน แท็บของบัญชีเก่า คำขอต่างเว็บ และข้อมูลผิดรูป', async t => {
  const { call } = await start(t);
  const one = await owner(call, 'alpha');
  const two = await owner(call, 'beta');
  const body = { revision: 0, library, prefs: {} };
  assert.equal((await call('library')).status, 401);
  assert.equal((await call('library', two.cookie, body, undefined, { method: 'PUT', marker: one.marker })).status, 401);
  assert.equal((await one.open('PUT', body, 'https://other.example')).status, 403);
  assert.equal((await one.open('PUT', { ...body, library: { liked: 1 } })).status, 400);
  assert.equal((await one.open('PUT', { ...body, revision: -1 })).status, 400);
  assert.equal((await one.open('PUT', { ...body, library: { ...library, liked: Array(5001).fill(track) } })).status, 413);
  const dirty = { liked: [{ ...track, title: 'ก\0\ud800', secret: 1 }, { videoId: 'x' }], history: [], lists: [null], resume: 5 };
  assert.equal((await one.open('PUT', { ...body, library: dirty })).status, 200);
  const saved = (await (await one.open('GET')).json()).library;
  assert.deepEqual(saved.liked, [{ ...track, title: 'ก\ufffd' }]);
  assert.deepEqual([saved.lists, saved.resume], [[], null]);
});

test('รูปโปรไฟล์: เก็บที่เลือกไว้ รับเฉพาะรูปแบบที่อนุญาต และแท็บรุ่นเก่าไม่ล้างรูป', async t => {
  const { call } = await start(t);
  const session = await login(call, 'face');
  const me = async () => (await (await call('me', session)).json()).member;
  const { marker } = await me();
  const save = extra => call('profile', session, { marker, name: 'DJ', look: { cls: 1 }, ...extra });
  assert.equal((await save({ avatar: 'a:3:5' })).status, 204);
  assert.equal((await save({})).status, 204);
  assert.equal((await me()).avatar, 'a:3:5');
  for (const bad of ['a:12:0', 'a:0:8', 'https://example.com/x.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,/9j/"><b>', 5]) {
    assert.equal((await save({ avatar: bad })).status, 400, String(bad));
  }
  const photo = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(20000);
  assert.equal((await save({ avatar: photo })).status, 204);
  assert.equal((await me()).avatar, photo);
  assert.equal((await save({ avatar: photo + 'A'.repeat(5000) })).status, 400);
  assert.equal((await save({ avatar: null })).status, 204);
  assert.equal((await me()).avatar, null);
});
