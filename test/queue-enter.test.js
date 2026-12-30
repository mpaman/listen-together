// เพลงใหม่เข้าคิว: ปกต้องบินไปลงช่องเดียวกับที่ server วางเพลงจริง
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clampTop, createEntrance, rowBefore } from '../public/queue-enter.js';
import { createRoomState, reduce } from '../server/room.js';
import { restoreSolo, soloAction } from '../server/solo.js';
import { makeQueueItem } from '../server/validate.js';

const song = (key) => ({ videoId: String(key).padEnd(11, 'x'), title: `เพลง ${key}`, channel: 'ศิลปิน', sec: 200 });
const landedAfter = (room, videoId) => room.queue[room.queue.findIndex((x) => x.videoId === videoId) - 1]?.id;

test('ฟังคนเดียว: ชี้ช่องก่อนเพลงที่ระบบเติม ตรงกับที่ server แทรก', () => {
  const base = restoreSolo({ queue: [0, 1, 2, 3, 4].map(song), index: 1, playing: true, mode: 'similar' }, 0);
  for (const autoFrom of [2, 3, 4, 5]) {
    const state = { ...base, queue: base.queue.map((x, i) => ({ ...x, auto: i >= autoFrom })) };
    const next = soloAction(state, { type: 'add', item: song('new') }, 1);
    assert.equal(rowBefore(state.queue, state.currentId, true).id, landedAfter(next, song('new').videoId), `เพลงเติมเริ่มที่ ${autoFrom}`);
  }
});

test('ในห้อง: ต่อท้ายคิวเสมอ · คิวว่างไม่มีเพลงให้ต่อ', () => {
  const state = reduce(createRoomState(0), { type: 'addMany', items: [0, 1, 2].map((k) => ({ ...makeQueueItem(song(k), 'เพื่อน'), auto: k === 2 })) }, 0);
  const next = reduce(state, { type: 'add', item: makeQueueItem(song('new'), 'เพื่อน') }, 1);
  assert.equal(rowBefore(state.queue, state.currentId, false).id, landedAfter(next, song('new').videoId));
  assert.equal(rowBefore([], null, true), null);
});

test('ช่องอยู่นอกจอ: ชี้ที่ขอบคิวแทน', () => {
  const part = { from: 100, to: 500 };
  assert.deepEqual([clampTop(900, 44, part), clampTop(20, 44, part), clampTop(300, 44, part)], [456, 100, 300]);
});

test('คิวไม่ได้เปิดอยู่: ไม่มีช่องให้บินไป', () => {
  assert.equal(createEntrance({ clientWidth: 0 }).landing({ queue: [], currentId: null }, true), null);
  assert.equal(createEntrance({ clientWidth: 300, checkVisibility: () => false }).landing({ queue: [], currentId: null }, true), null);
});
