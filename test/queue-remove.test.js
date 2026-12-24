// เอาเพลงออกทีละหลายเพลง และเอากลับมาตำแหน่งเดิม
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoomState, MAX_QUEUE, reduce } from '../server/room.js';
import { restoreSolo, soloAction } from '../server/solo.js';
import { createUndo, takenOut, UNDO_MS } from '../server/queue-undo.js';
import { sanitizeAction } from '../server/validate.js';

const song = (id) => ({ id, videoId: id.padEnd(11, 'x'), title: id, channel: 'c', addedBy: 'บีม', auto: false });
const roomWith = (ids) => ({ ...createRoomState(0), queue: ids.map(song), currentId: ids[0], isPlaying: true });
const ids = (state) => state.queue.map((x) => x.id);

test('เอาออกหลายเพลง: เพลงที่เล่นอยู่ไม่ถูกแตะ และนับเป็นการเปลี่ยนครั้งเดียว', () => {
  const s = roomWith(['a', 'b', 'c', 'd']);
  const next = reduce(s, { type: 'removeMany', ids: ['b', 'd', 'ไม่มี'] }, 1);
  assert.deepEqual(ids(next), ['a', 'c']);
  assert.equal(next.currentId, 'a');
  assert.equal(next.version, s.version + 1);
  assert.equal(reduce(s, { type: 'removeMany', ids: ['ไม่มี'] }, 1), s);
});

test('เลือกเพลงที่เล่นอยู่ไปด้วย: ไปต่อที่เพลงที่เหลือถัดไป ไม่ใช่เพลงที่กำลังจะถูกเอาออก', () => {
  const next = reduce(roomWith(['a', 'b', 'c']), { type: 'removeMany', ids: ['a', 'b'] }, 1);
  assert.deepEqual([ids(next), next.currentId, next.isPlaying], [['c'], 'c', true]);
  const none = reduce(roomWith(['a']), { type: 'removeMany', ids: ['a'] }, 1);
  assert.deepEqual([none.currentId, none.isPlaying], [null, false]);
});

test('เอากลับมา: ลงที่เดิม คนเพิ่มและรหัสเดิม', () => {
  const s = roomWith(['a', 'b', 'c', 'd']);
  const next = reduce(s, { type: 'removeMany', ids: ['b', 'd'] }, 1);
  const back = reduce(next, { type: 'restore', entries: takenOut(s, next, ['b', 'd']) }, 2);
  assert.deepEqual(back.queue, s.queue);
});

test('เอากลับมาหลังเพลงเดินไปแล้ว: ยังได้ฟัง ไม่ตกไปอยู่ก่อนเพลงที่เล่นอยู่', () => {
  const s = roomWith(['a', 'b', 'c', 'd']);
  const removed = reduce(s, { type: 'remove', id: 'b' }, 1);
  const moved = reduce(removed, { type: 'jump', id: 'd' }, 2);
  assert.deepEqual(ids(reduce(moved, { type: 'restore', entries: takenOut(s, removed, ['b']) }, 3)), ['a', 'c', 'd', 'b']);
});

test('เอากลับมา: เพลงที่มีคนเพิ่มใหม่แล้วไม่ซ้ำ คิวเต็มไม่ล้น คิวว่างเล่นต่อได้', () => {
  const s = roomWith(['a', 'b']);
  const removed = reduce(s, { type: 'remove', id: 'b' }, 1);
  const entries = takenOut(s, removed, ['b']);
  const again = reduce(removed, { type: 'add', item: { ...song('b2'), videoId: song('b').videoId } }, 2);
  assert.equal(reduce(again, { type: 'restore', entries }, 3), again);
  const full = { ...removed, queue: [song('a'), ...Array.from({ length: MAX_QUEUE - 1 }, (_, i) => song(`f${i}`))] };
  assert.equal(reduce(full, { type: 'restore', entries }, 3), full);
  const last = roomWith(['a']);
  const empty = reduce(last, { type: 'remove', id: 'a' }, 1);
  assert.equal(reduce(empty, { type: 'restore', entries: takenOut(last, empty, ['a']) }, 2).currentId, 'a');
});

test('ล้างคิวแล้วระบบเติมเพลงมาก่อน: เอากลับมาได้ลำดับเดิมครบ เพลงที่ระบบเติมไปต่อท้าย', () => {
  const s = roomWith(['a', 'b', 'c', 'd']);
  const cleared = reduce(s, { type: 'removeMany', ids: ['b', 'c', 'd'] }, 1);
  const filled = { ...cleared, queue: [...cleared.queue, { ...song('new'), auto: true }, { ...song('c2'), videoId: song('c').videoId, auto: true }] };
  assert.deepEqual(ids(reduce(filled, { type: 'restore', entries: takenOut(s, cleared, ['b', 'c', 'd']) }, 2)), ['a', 'b', 'c', 'd', 'new']);
});

test('ฟังคนเดียวใช้ได้เหมือนกัน และฟังตาม host อยู่ลบไม่ได้', () => {
  const solo = restoreSolo({ queue: ['a', 'b', 'c'].map(song), playing: true }, 0);
  const next = soloAction(solo, { type: 'removeMany', ids: [solo.queue[1].id] }, 1);
  assert.deepEqual(next.queue.map((x) => x.title), ['a', 'c']);
  assert.deepEqual(soloAction(next, { type: 'restore', entries: takenOut(solo, next, [solo.queue[1].id]) }, 2).queue.map((x) => x.title), ['a', 'b', 'c']);
  const hosted = { ...roomWith(['a', 'b']), host: { socketId: 's', name: 'h' } };
  assert.equal(reduce(hosted, { type: 'removeMany', ids: ['b'] }, 1), hosted);
  assert.equal(reduce(hosted, { type: 'restore', entries: [{ item: song('z'), index: 1, ahead: true }] }, 1), hosted);
});

test('คำสั่งจากหน้าเว็บ: รับเฉพาะรหัสที่ถูกรูป · เอากลับมาไม่รับเพลงที่หน้าเว็บส่งมาเอง', () => {
  assert.deepEqual(sanitizeAction({ type: 'removeMany', ids: ['a', 5, 'x'.repeat(65), 'a', 'b'] }), { type: 'removeMany', ids: ['a', 'b'] });
  assert.equal(sanitizeAction({ type: 'removeMany', ids: [] }), null);
  assert.equal(sanitizeAction({ type: 'removeMany', ids: 'a' }), null);
  assert.equal(sanitizeAction({ type: 'removeMany', ids: Array(5000).fill(0).map(String) }).ids.length <= MAX_QUEUE, true);
  assert.deepEqual(sanitizeAction({ type: 'restore', entries: [{ item: song('evil') }] }), { type: 'restore' });
});

test('เอาเพลงที่เล่นอยู่ออกแล้วเปลี่ยนใจ: ได้ฟังเป็นเพลงถัดไป · เพลงที่ไม่ได้สั่งลบไม่ถูกเอากลับ', () => {
  const s = roomWith(['a', 'b', 'c']);
  const next = reduce(s, { type: 'remove', id: 'a' }, 1);
  assert.deepEqual(ids(reduce(next, { type: 'restore', entries: takenOut(s, next, ['a']) }, 2)), ['b', 'a', 'c']);
  assert.deepEqual(takenOut(s, next, ['b']), []);
});

test('ที่พักของที่ลบ: คนละชุดล่าสุด ใช้ได้ครั้งเดียว และหมดอายุ', () => {
  const undo = createUndo();
  undo.keep('me', ['x'], 0);
  undo.keep('you', ['y'], 0);
  assert.deepEqual([undo.take('me', UNDO_MS), undo.take('me', UNDO_MS), undo.take('you', UNDO_MS + 1)], [['x'], [], []]);
});
