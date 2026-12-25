// ส่วนคำนวณล้วนของหน้าต่างเพลงลอย และจุดที่ต่อเข้ากับหน้าเว็บ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BAR_HEIGHT, createPlayNow, isTall, outerSize, SHEET_HEIGHT, upNext } from '../public/mini-core.js';

const read = (file) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');
const item = (id, extra = {}) => ({ id, videoId: `v-${id}`, title: id, ...extra });
const roomOf = (ids, currentId, extra = {}) => ({ queue: ids.map((id) => item(id)), currentId, finished: false, ...extra });
const SONG = { videoId: 'v-new', title: 'new' };

test('คิวในหน้าต่างลอยมีเฉพาะเพลงที่รอเล่น และตัดเพลงที่เล่นในเว็บไม่ได้', () => {
  const room = { ...roomOf(['a', 'b', 'c'], 'a'), queue: [item('a'), item('b', { blocked: true }), item('c')] };
  assert.deepEqual(upNext(room).map((q) => q.id), ['c']);
  assert.deepEqual(upNext(roomOf(['a'], 'a')), []);
  assert.deepEqual(upNext(roomOf([], null)), []);
  assert.deepEqual(upNext(null), []);
});

test('เล่นเลย: เพลงใหม่ถูกเพิ่มก่อน แล้วกระโดดไปครั้งเดียวเมื่อเข้าคิวจริง', () => {
  const sent = [];
  const playNow = createPlayNow((action) => sent.push(action));
  playNow.ask(SONG, roomOf(['a', 'b'], 'a'));
  assert.deepEqual(sent, [{ type: 'add', item: SONG }]);
  playNow.onRoom(roomOf(['a', 'b'], 'a')); // สถานะอื่นมาคั่น เพลงยังไม่เข้า
  assert.equal(sent.length, 1);
  playNow.onRoom(roomOf(['a', 'b', 'new'], 'a'));
  playNow.onRoom(roomOf(['a', 'b', 'new'], 'a'));
  assert.deepEqual(sent.slice(1), [{ type: 'jump', id: 'new' }]);
});

test('เล่นเลย: เพลงที่รออยู่ในคิวแล้วกระโดดไปทันที ไม่เพิ่มซ้ำ', () => {
  const sent = [];
  createPlayNow((action) => sent.push(action)).ask(SONG, roomOf(['a', 'new'], 'a'));
  assert.deepEqual(sent, [{ type: 'jump', id: 'new' }]);
});

test('เล่นเลย: กำลังเล่นเพลงนั้นอยู่ไม่ทำอะไร และคิวว่าง server เริ่มเพลงให้เองจึงไม่ต้องกระโดด', () => {
  const sent = [];
  const playNow = createPlayNow((action) => sent.push(action));
  playNow.ask(SONG, roomOf(['new'], 'new'));
  assert.deepEqual(sent, []);
  playNow.ask(SONG, roomOf([], null));
  playNow.onRoom(roomOf(['new'], 'new'));
  playNow.onRoom(roomOf(['new', 'b'], 'b'));
  assert.deepEqual(sent, [{ type: 'add', item: SONG }]);
});

test('เล่นเลย: เพลงที่เคยเล่นผ่านไปแล้วต้องเพิ่มใหม่ ไม่ย้อนกลับไปตัวเก่า', () => {
  const sent = [];
  const playNow = createPlayNow((action) => sent.push(action));
  playNow.ask(SONG, roomOf(['new', 'a'], 'a'));
  assert.equal(sent[0].type, 'add');
  playNow.onRoom({ ...roomOf([], 'a'), queue: [item('new'), item('a'), { ...item('again'), videoId: SONG.videoId }] });
  assert.deepEqual(sent[1], { type: 'jump', id: 'again' });
});

test('เล่นเลย: กดเพลงใหม่ระหว่างรอ เอาเพลงล่าสุด', () => {
  const sent = [];
  const playNow = createPlayNow((action) => sent.push(action));
  const other = { videoId: 'v-other', title: 'other' };
  playNow.ask(SONG, roomOf(['a'], 'a'));
  playNow.ask(other, roomOf(['a'], 'a'));
  playNow.onRoom(roomOf(['a', 'new', 'other'], 'a'));
  assert.deepEqual(sent.filter((a) => a.type === 'jump'), [{ type: 'jump', id: 'other' }]);
});

test('ขนาดหน้าต่างบวกกรอบของ Chrome และคงความกว้างที่ผู้ใช้ลากไว้', () => {
  const win = { outerWidth: 516, outerHeight: 118, innerHeight: 76 };
  assert.deepEqual(outerSize(win, true), [516, SHEET_HEIGHT + 42]);
  assert.deepEqual(outerSize({ ...win, outerHeight: 522, innerHeight: 480 }, false), [516, BAR_HEIGHT + 42]);
  assert.equal(isTall(BAR_HEIGHT), false);
  assert.equal(isTall(SHEET_HEIGHT), true);
});

test('ปุ่มเปิดซ่อนไว้ก่อน และทุกไอคอนที่ใช้มีอยู่ในหน้าเว็บจริง', () => {
  const html = read('index.html');
  assert.match(html, /<button[^>]*id="mini-open"[^>]*hidden/);
  const used = [...read('mini-player.js').matchAll(/(?:icon|key|textKey)\('([a-z0-9-]+)'/g)].map((m) => m[1]);
  assert.ok(used.length >= 5);
  for (const name of used) assert.ok(html.includes(`id="i-${name}"`), name);
});
