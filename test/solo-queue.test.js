// คิวของโหมดฟังคนเดียวแบบ YouTube: เพลงที่ฟังแล้วออกจากคิว เพลงที่เลือกเองมาก่อนเพลงที่ระบบเติม
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KEEP_PLAYED, needsMix, restoreSolo, soloAction, upcoming } from '../server/solo.js';
import { makeQueueItem } from '../server/validate.js';

const song = (key) => ({ videoId: key.padEnd(11, 'x'), title: key, channel: 'c' });
const auto = (key) => makeQueueItem(song(key), 'ระบบ', true);
const titles = (items) => items.map((x) => x.title);
const start = (keys, extra = {}) => restoreSolo({ queue: keys.map(song), playing: true, ...extra }, 0);
const fill = (state, ...keys) => soloAction(state, { type: 'autofill', items: keys.map(auto) }, 1);
const many = (n) => Array.from({ length: n }, (_, i) => `s${i}`);

test('ฟังต่อเนื่อง 50 เพลง คิวไม่ยาวขึ้น · โหมดวนคิวเก็บครบ', () => {
  const play = (mode) => {
    let state = start(many(60), { mode });
    for (let i = 0; i < 50; i += 1) state = soloAction(state, { type: 'next' }, i);
    return state;
  };
  assert.equal(play('similar').queue.length, KEEP_PLAYED + 10);
  assert.equal(play('loop').queue.length, 60);
});

test('เพลงที่กดเพิ่มเองแทรกก่อนเพลงที่ระบบเติม', () => {
  const state = soloAction(fill(start(['a']), 'x', 'y'), { type: 'add', item: makeQueueItem(song('b'), 'ฉัน') }, 2);
  assert.deepEqual(titles(upcoming(state)), ['b', 'x', 'y']);
});

test('เล่นเพลงนี้เลย: เปลี่ยนเพลงทันที ทิ้งชุดที่ระบบเติม แต่เก็บเพลงที่เลือกเองไว้', () => {
  const state = soloAction(fill(start(['a', 'mine']), 'x', 'y'), { type: 'playNow', item: song('z') }, 2);
  assert.equal(state.queue.find((x) => x.id === state.currentId).title, 'z');
  assert.deepEqual(titles(upcoming(state)), ['mine']);
  assert.ok(needsMix(state));
  assert.equal(soloAction(state, { type: 'playNow', item: song('z') }, 3), state);
});

test('คิวว่าง กดเล่นเพลงเลย → เริ่มเล่น', () => {
  const state = soloAction(start([]), { type: 'playNow', item: song('z') }, 2);
  assert.equal(state.isPlaying, true);
  assert.equal(state.queue.length, 1);
});

test('ข้ามไปเพลงไกล ๆ เพลงระหว่างทางยังรอเล่นอยู่', () => {
  const state = start(['a', 'b', 'c', 'd']);
  const next = soloAction(state, { type: 'jump', id: state.queue[3].id }, 2);
  assert.deepEqual(titles(next.queue), ['a', 'd', 'b', 'c']);
  assert.equal(next.currentId, state.queue[3].id);
});

test('โหมดวนคิวก็เหมือนกัน เพลงระหว่างทางไม่หายไปกับเพลงที่เล่นแล้ว', () => {
  const state = { ...start(['a', 'b', 'c', 'd']), whenEmpty: 'loop' };
  const next = soloAction(state, { type: 'jump', id: state.queue[3].id }, 2);
  assert.deepEqual(titles(upcoming(next)), ['b', 'c']);
});

test('เปลี่ยนเป็น MV: แทนที่เพลงนี้ที่เดิม เริ่มต้นเพลง เพลงอื่นในคิวไม่ขยับ', () => {
  const state = soloAction(start(['a', 'b', 'c']), { type: 'drift', id: null, position: 1 }, 1);
  const next = soloAction(state, { type: 'swap', item: song('mv') }, 2);
  assert.deepEqual(titles(next.queue), ['mv', 'b', 'c']);
  assert.deepEqual([next.currentId, next.position, next.isPlaying], [next.queue[0].id, 0, true]);
  assert.equal(soloAction(next, { type: 'swap', item: song('mv') }, 3), next);
});

test('เปลี่ยนชุด: เอาเฉพาะเพลงที่ระบบเติมออก · ไม่มีอะไรให้เอาออก = ไม่เปลี่ยน', () => {
  const state = fill(start(['a', 'b']), 'x');
  const next = soloAction(state, { type: 'reroll' }, 2);
  assert.deepEqual(titles(next.queue), ['a', 'b']);
  assert.equal(soloAction(next, { type: 'reroll' }, 3), next);
});

test('รีเฟรชแล้วยังรู้ว่าเพลงไหนระบบเติม · เปิดครั้งแรกต่อเพลงให้เอง', () => {
  const state = restoreSolo({ queue: [song('a'), { ...song('x'), auto: true }] }, 0);
  assert.deepEqual(state.queue.map((x) => x.auto), [false, true]);
  assert.equal(state.whenEmpty, 'similar');
  assert.ok(needsMix(state));
  assert.equal(needsMix({ ...state, whenEmpty: 'stop' }), false);
});

test('ความยาวเพลงติดไปกับรายการในคิว ค่าแปลกถูกทิ้ง', () => {
  const item = (sec) => makeQueueItem({ videoId: 'DiTd771WumE', title: 'APT.', channel: 'ROSÉ', sec }, 'Man');
  assert.equal(item(169.6).sec, 170);
  for (const bad of [undefined, 0, -5, NaN, Infinity, '170', 1e9]) assert.equal('sec' in item(bad), false, String(bad));
});

test('สุ่มคิว: เพลงที่เล่นอยู่ไม่ถูกแตะ (รหัส ตำแหน่ง เวลาอ้างอิง) เปลี่ยนแค่ลำดับเพลงที่รอ', () => {
  const state = { ...start(many(12), { index: 1, position: 40 }), refTime: 5 };
  const next = soloAction(state, { type: 'shuffle' }, 9000, () => 0);
  for (const key of ['currentId', 'position', 'refTime', 'isPlaying']) assert.equal(next[key], state[key], key);
  assert.deepEqual(next.queue.slice(0, 2), state.queue.slice(0, 2));
  assert.notDeepEqual(titles(upcoming(next)), titles(upcoming(state)));
  assert.deepEqual(titles(upcoming(next)).toSorted(), titles(upcoming(state)).toSorted());
  const last = start(['a']);
  assert.equal(soloAction(last, { type: 'shuffle' }, 1), last);
});

test('ฟังคนเดียว: ตำแหน่งในห้องขยับตามตัวเล่นจริง เฉพาะเพลงที่เล่นอยู่', () => {
  const state = start(['a', 'b'], { position: 10 });
  const next = soloAction(state, { type: 'drift', id: state.currentId, position: 12 }, 5000);
  assert.deepEqual([next.position, next.refTime, next.currentId], [12, 5000, state.currentId]);
  for (const bad of [{ id: state.queue[1].id, position: 12 }, { id: state.currentId, position: -1 }, { id: state.currentId, position: 'x' }]) {
    assert.equal(soloAction(state, { type: 'drift', ...bad }, 5000), state);
  }
});
