// กดแล้วเปลี่ยนเพลงเลยไม่รอ server: สิ่งที่หน้าเว็บคิดเองต้องตรงกับที่ server ตัดสินทุกกรณี
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInstant } from '../public/instant.js';
import { createRoomState, reduce } from '../server/room.js';
import { restoreSolo, SOLO_ACTIONS, soloAction } from '../server/solo.js';
import { makeQueueItem, sanitizeAction } from '../server/validate.js';

const ME = 'me';
const FRIEND = 'friend';
const song = (key) => ({ videoId: String(key).padEnd(11, 'x'), title: `เพลง ${key}`, channel: 'ศิลปิน', sec: 200 });
const songs = (n) => Array.from({ length: n }, (_, i) => song(i));
const currentTitle = (room) => room.queue.find((x) => x.id === room.currentId)?.title;
const ids = (room) => room.queue.map((x) => x.id);

// server จำลอง ใช้ตัวตรวจและ reducer ตัวจริง
function fakeServer(state, { solo }) {
  let event = null;
  const view = () => ({ ...state, event, serverTime: 0 });
  return {
    view,
    act(raw, now, by = ME, rand = Math.random) {
      const action = solo && SOLO_ACTIONS.has(raw.type) ? raw : sanitizeAction(raw, by);
      const next = solo ? soloAction(state, action, now, rand) : reduce(state, action, now);
      if (next === state) return null;
      state = next;
      event = { seq: next.version, type: action.type, by, bySocket: by, ...(raw.ref && { ref: raw.ref }) };
      return view();
    },
  };
}

function setup(state, { solo = true, rand, canMakeId = true } = {}) {
  const server = fakeServer(state, { solo });
  const timers = [];
  const undone = [];
  let now = 1000;
  let made = 0;
  const instant = createInstant({
    isSolo: () => solo,
    now: () => now,
    me: () => ME,
    newId: () => (canMakeId ? `00000000-0000-4000-8000-${String((made += 1)).padStart(12, '0')}` : undefined),
    giveUp: (room) => undone.push(room),
  }, { rand, wait: (run) => timers.push(run) });
  instant.receive(server.view(), true);
  return { server, instant, undone, expire: () => timers.splice(0).forEach((run) => run()), later: (ms) => { now += ms; return now; } };
}
const soloState = (n, extra = {}) => restoreSolo({ queue: songs(n), index: 0, playing: true, mode: 'stop', ...extra }, 0);
const roomState = (n) => reduce(createRoomState(0), { type: 'addMany', items: songs(n).map((s) => makeQueueItem(s, 'เพื่อน')) }, 0);

test('กดถัดไป: เพลงเปลี่ยนทันทีโดยยังไม่มีคำตอบจาก server', () => {
  const { instant } = setup(soloState(3));
  const { room, action } = instant.press({ type: 'next' });
  assert.equal(currentTitle(room), 'เพลง 1');
  assert.deepEqual([room.position, room.refTime, room.isPlaying], [0, 1000, true]);
  assert.equal(room.event.type, 'next', 'ประวัติต้องรู้ว่าเพลงก่อนหน้าถูกข้าม');
  assert.equal(action.type, 'next');
});

test('server ตอบกลับมา: เพลงเดิม ไม่ต้องเริ่มใหม่ และไม่เหลืออะไรค้าง', () => {
  const { instant, server, undone, expire } = setup(soloState(3));
  const { room, action } = instant.press({ type: 'next' });
  const back = instant.receive(server.act(action, 1200));
  assert.equal(back.room.currentId, room.currentId);
  assert.deepEqual([back.isEcho, back.isWrong], [true, false]);
  expire();
  assert.equal(undone.length, 0, 'ตอบแล้วต้องไม่ถูกยกเลิกทีหลัง');
});

// สุ่มสถานะและคำสั่งหลายร้อยแบบ แล้วเทียบกับ server ตัวจริงทุกครั้ง
test('ผลที่คิดเองตรงกับ server ทุกคำสั่ง ทั้งฟังคนเดียวและในห้อง', () => {
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const int = (n) => Math.floor(rand() * n);
  for (let round = 0; round < 600; round += 1) {
    const solo = round % 3 !== 0;
    const mode = ['stop', 'loop', 'similar'][int(3)];
    const n = 1 + int(16);
    const start = solo ? soloState(n, { mode, shuffle: rand() < 0.4, index: int(n), position: int(9) }) : { ...roomState(n), whenEmpty: mode };
    const queue = start.queue.map((x) => ({ ...x, blocked: rand() < 0.15 || undefined, auto: rand() < 0.4 }));
    const { instant, server, later } = setup({ ...start, queue, currentId: queue[int(queue.length)].id }, { solo, rand });
    for (let press = 0; press < 4; press += 1) {
      const now = later(int(6000));
      const view = server.view();
      const type = ['next', 'prev', 'jump', 'ended', ...(solo ? ['playNow', 'replace'] : [])][int(solo ? 6 : 4)];
      const raw = {
        next: { type }, prev: { type }, jump: { type, id: view.queue[int(view.queue.length)].id }, ended: { type, id: view.currentId },
        playNow: { type, item: song(int(20)) }, replace: { type, queue: [...songs(int(5)), song(1), song(9)], index: 0, playing: true, mode },
      }[type];
      const guess = instant.press(raw);
      const real = server.act(guess?.action ?? raw, now, ME, rand);
      assert.equal(Boolean(guess), Boolean(real), `${type}: คิดว่า${guess ? '' : 'ไม่'}มีผล แต่ server ตรงข้าม`);
      if (!real) continue;
      assert.equal(guess.room.currentId, real.currentId, `${type} (${mode}) คนละเพลง`);
      assert.deepEqual(ids(guess.room), ids(real), `${type} (${mode}) ลำดับคิวไม่ตรง`);
      assert.deepEqual([guess.room.position, guess.room.isPlaying, guess.room.finished], [real.position, real.isPlaying, real.finished]);
      assert.equal(instant.receive(real).isWrong, false);
    }
  }
});

test('กดถัดไปรัว 3 ครั้งก่อน server ตอบ: จอไม่ย้อนกลับไปเพลงกลางทาง', () => {
  const { instant, server } = setup(soloState(6));
  const sent = [1, 2, 3].map(() => instant.press({ type: 'next' }).action);
  for (const action of sent) assert.equal(currentTitle(instant.receive(server.act(action, 1300)).room), 'เพลง 3');
});

test('เพื่อนกดถัดไปพร้อมกัน: นับทั้งสองครั้งเหมือนที่ server นับ', () => {
  const { instant, server } = setup(roomState(5), { solo: false });
  const { action } = instant.press({ type: 'next' });
  assert.equal(currentTitle(instant.receive(server.act({ type: 'next' }, 1100, FRIEND)).room), 'เพลง 2');
  const back = instant.receive(server.act(action, 1200));
  assert.equal(currentTitle(back.room), 'เพลง 2');
  assert.equal(back.isWrong, false);
});

test('เพลงจบพร้อมกันทั้งห้อง เพื่อนแจ้งไปก่อน: ไม่ข้ามเพลงซ้ำ', () => {
  const { instant, server, undone, expire } = setup(roomState(4), { solo: false });
  const ended = { type: 'ended', id: server.view().currentId };
  const { room, action } = instant.press(ended);
  const back = instant.receive(server.act(ended, 1100, FRIEND));
  assert.equal(back.room.currentId, room.currentId);
  assert.equal(server.act(action, 1200), null, 'server เมินคำสั่งที่มาทีหลัง');
  expire();
  assert.equal(undone.length, 0);
});

test('server ไม่ได้รับคำสั่ง: กลับไปเพลงเดิมเอง', () => {
  const { instant, undone, expire } = setup(soloState(3));
  instant.press({ type: 'next' });
  expire();
  assert.equal(currentTitle(undone[0]), 'เพลง 0');
});

test('คำสั่งแรกหายกลางทางแต่คำสั่งหลังถึง: ยึดตาม server ทันที ไม่ต้องรอหมดเวลา', () => {
  const { instant, server } = setup(soloState(6));
  instant.press({ type: 'next' });
  const { action } = instant.press({ type: 'next' });
  const back = instant.receive(server.act(action, 1200));
  assert.equal(currentTitle(back.room), 'เพลง 1');
  assert.equal(back.isWrong, true);
});

test('เข้าห้องใหม่ระหว่างรอ: ของที่ค้างจากห้องเดิมไม่ตามมา', () => {
  const { instant } = setup(soloState(3));
  instant.press({ type: 'next' });
  const { room, isWrong } = instant.receive({ ...soloState(4), event: null }, true);
  assert.equal(currentTitle(room), 'เพลง 0');
  assert.equal(isWrong, false);
});

test('ข้อความเก่ามาช้า: ทิ้ง', () => {
  const { instant, server } = setup(soloState(3));
  const old = server.view();
  instant.receive(server.act({ type: 'next' }, 1100));
  assert.equal(instant.receive(old), null);
});

test('เรื่องที่เดาแทน server ไม่ได้ ให้รอเหมือนเดิม', () => {
  const { instant } = setup(soloState(3));
  assert.equal(instant.press({ type: 'add', item: song('z') }), null);
  assert.equal(instant.press({ type: 'replace', queue: songs(2), index: 0, playing: false }), null, 'นำเข้าคลังแล้วไม่ได้เริ่มเล่น');
  assert.equal(instant.press({ type: 'replace', queue: [], index: 0, playing: true }), null);
  const old = setup(soloState(3), { canMakeId: false }).instant;
  assert.equal(old.press({ type: 'playNow', item: song('z') }), null);
  assert.equal(old.press({ type: 'replace', queue: songs(2), index: 0, playing: true }), null);
  assert.equal(createInstant({}).press({ type: 'next' }), null, 'ยังไม่ได้เข้าห้อง');
});

test('ห้องที่มี host คุมเพลงอยู่: กดแล้วไม่เปลี่ยนเอง', () => {
  const host = reduce(roomState(3), { type: 'hostStart', host: { socketId: FRIEND, name: 'เพื่อน' } }, 0);
  assert.equal(setup(host, { solo: false }).instant.press({ type: 'next' }), null);
});

test('กดค้างรัว ๆ: ล้ำหน้า server ได้ไม่เกิน 6 เพลง', () => {
  const { instant } = setup(soloState(20));
  const results = Array.from({ length: 9 }, () => instant.press({ type: 'next' }));
  assert.equal(results.filter(Boolean).length, 6);
});

test('รหัสแถวที่หน้าเว็บตั้งมา: รับเฉพาะรูปแบบถูกและไม่ซ้ำในคิว', () => {
  const state = soloState(2);
  const id = '12345678-1234-4123-8123-123456789abc';
  const playNow = (from, key, wanted) => soloAction(from, { type: 'playNow', item: { ...song(key), id: wanted } }, 1);
  const first = playNow(state, 'n1', id);
  assert.equal(first.currentId, id);
  assert.notEqual(playNow(first, 'n2', id).currentId, id, 'ซ้ำกับแถวที่มีอยู่');
  assert.notEqual(playNow(state, 'n3', '<b>').currentId, '<b>');
  const twins = soloAction(state, { type: 'replace', queue: [{ ...song(1), id }, { ...song(2), id }], index: 0, playing: true }, 1);
  assert.equal(new Set(ids(twins)).size, 2);
});
