// ประวัติการฟังรายวัน: เพลงเดิมขึ้นได้ทุกวัน วันเดียวกันเหลือแถวเดียวตามรอบล่าสุด
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addHeard, addSkip, createRound, HEARD_SEC } from '../public/heard.js';
import { byDay, createPlayLog, LOG_MAX } from '../public/play-log.js';

const song = (key, extra) => ({ videoId: key.padEnd(11, 'x'), title: key, channel: 'c', ...extra });
const on = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const seen = (rows) => rows.map((row) => [row.title, row.at]);

function fakeStorage() {
  const kept = new Map();
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
}
// ฟังเพลงหนึ่งครั้งแบบเดียวกับ library.js: จดของเดิมก่อน แล้วค่อยให้เวลาใหม่ทับ
function listenTo(log, history, key, at) {
  log.add(history);
  const next = addHeard(history, song(key), at);
  log.add(next);
  return next;
}

test('ฟังเพลงเดิมคนละวัน ได้แถวของทั้งสองวัน · วันเดียวกันเหลือรอบล่าสุดและขึ้นบนสุด', () => {
  const log = createPlayLog(fakeStorage());
  log.open('aaa');
  let history = [];
  history = listenTo(log, history, 'a', on(29, 9));
  history = listenTo(log, history, 'b', on(29, 10));
  history = listenTo(log, history, 'a', on(30, 8));
  history = listenTo(log, history, 'b', on(30, 9));
  history = listenTo(log, history, 'a', on(30, 21, 30));
  assert.deepEqual(seen(log.list(history)), [['a', on(30, 21, 30)], ['b', on(30, 9)], ['b', on(29, 10)], ['a', on(29, 9)]]);
  assert.equal(history.length, 2, 'คลังที่ซิงก์ยังเป็นเพลงละแถวเหมือนเดิม');
});

test('เที่ยงคืนแบ่งวันตามเวลาเครื่อง', () => {
  const rows = [song('a', { at: on(30, 0, 1) }), song('a', { at: on(29, 23, 59) }), song('a', { at: on(29, 0, 0) })];
  assert.deepEqual(seen(byDay(rows)), [['a', on(30, 0, 1)], ['a', on(29, 23, 59)]]);
});

test('เวลาเดิมที่มาจากเครื่องอื่นหรือจากก่อนมีบันทึกนี้ ไม่หายตอนฟังซ้ำ', () => {
  const log = createPlayLog(fakeStorage());
  log.open('aaa');
  const old = [song('a', { at: on(20, 12), plays: 4 })];
  assert.deepEqual(seen(log.list(listenTo(log, old, 'a', on(30, 8)))), [['a', on(30, 8)], ['a', on(20, 12)]]);
});

test('เพลงที่กดข้ามโดยไม่เคยฟังไม่ขึ้น · เพลงเก่าที่ไม่มีเวลาอยู่ท้ายสุด', () => {
  const log = createPlayLog(fakeStorage());
  log.open('aaa');
  const history = addSkip([song('b', { at: on(30, 7) }), song('old')], song('skip'), on(30, 9));
  log.add(history);
  assert.deepEqual(seen(log.list(history)), [['b', on(30, 7)], ['old', undefined]]);
});

test('แยกตามบัญชี เปิดใหม่ยังอยู่ และสองแท็บไม่ทับกัน', () => {
  const storage = fakeStorage();
  const [one, two] = [createPlayLog(storage), createPlayLog(storage)];
  one.open('aaa');
  two.open('aaa');
  one.add([song('a', { at: on(28, 9) })]);
  two.add([song('b', { at: on(29, 9) })]);
  const again = createPlayLog(storage);
  again.open('aaa');
  assert.deepEqual(seen(again.list([])), [['b', on(29, 9)], ['a', on(28, 9)]]);
  again.open('bbb');
  assert.deepEqual(again.list([]), []);
});

test('ออกจากระบบแล้วลบจากเครื่อง · ออกไม่สำเร็จได้ของเดิมกลับ', () => {
  const storage = fakeStorage();
  const log = createPlayLog(storage);
  log.open('aaa');
  const history = [song('a', { at: on(28, 9) })];
  log.add(history);
  log.leave();
  assert.equal(storage.kept.size, 0);
  log.add([song('b', { at: on(29, 9) }), ...history]);
  assert.equal(storage.kept.size, 0, 'เพลงที่ฟังครบระหว่างกำลังออก ต้องไม่ถูกเขียนกลับลงเครื่อง');
  log.stay();
  const again = createPlayLog(storage);
  again.open('aaa');
  assert.deepEqual(seen(again.list([])), [['b', on(29, 9)], ['a', on(28, 9)]]);
});

test('กู้คืนจากไฟล์สำรองแทนที่ของเดิม และทิ้งแถวที่ไม่ใช่เพลง', () => {
  const log = createPlayLog(fakeStorage());
  log.open('aaa');
  log.add([song('a', { at: on(28, 9) })]);
  log.replace([song('b', { at: on(27, 9) }), { videoId: 'สั้น', title: 'x', at: 1 }, song('c'), null]);
  assert.deepEqual(seen(log.rows()), [['b', on(27, 9)]]);
  log.replace(undefined);
  assert.deepEqual(log.rows(), []);
});

test('เก็บไม่เกินเพดาน และที่เก็บเสียหรือเต็มไม่ทำให้พัง', () => {
  const log = createPlayLog(fakeStorage());
  log.open('aaa');
  log.add(Array.from({ length: LOG_MAX + 5 }, (_, i) => song(`s${i}`, { at: on(1, 0) + i })));
  assert.equal(log.rows().length, LOG_MAX);
  assert.equal(log.rows()[0].title, `s${LOG_MAX + 4}`);
  const broken = createPlayLog({ getItem: () => '{เสีย', setItem() { throw new Error('เต็ม'); }, removeItem() { throw new Error('ปิด'); } });
  broken.open('aaa');
  broken.add([song('a', { at: on(28, 9) })]);
  broken.leave();
  assert.equal(broken.list([]).length, 1);
});

// ---------- นับรอบฟัง ----------
const play = (round, from, to) => {
  let count = 0;
  for (let at = from; at <= to; at += 1) if (round.tick(at)) count += 1;
  return count;
};

test('ฟังถึงเกณฑ์นับหนึ่งครั้งต่อรอบ · วนเพลงเดียวนับทุกรอบ', () => {
  const round = createRound();
  round.start(0, { solo: true, isLast: false });
  assert.equal(play(round, 0, HEARD_SEC - 1), 0);
  assert.equal(play(round, HEARD_SEC, 200), 1);
  assert.equal(round.isReplay, false);
  assert.equal(play(round, 0, 200), 1);
  assert.equal(round.isReplay, true, 'กดข้ามกลางรอบวนต้องไม่นับว่าไม่ชอบ');
});

test('เปิดเพลงที่เพิ่งฟังล่าสุดซ้ำตั้งแต่ต้น = รอบใหม่ · รีเฟรชหน้ากลางเพลงไม่นับซ้ำ', () => {
  const round = createRound();
  round.start(0, { solo: true, isLast: true });
  assert.equal(play(round, 0, 60), 1);
  round.start(90, { solo: true, isLast: true });
  assert.equal(play(round, 90, 200), 0);
  round.start(90, { solo: true, isLast: false });
  assert.equal(play(round, 90, 95), 1, 'ฟังค้างจากอีกหน้า นับเวลาที่ฟังมาแล้ว');
});

test('เข้าห้องเพื่อนกลางเพลงเริ่มนับจากศูนย์ · กดเลื่อนไปข้างหน้าไม่นับเป็นเวลาฟัง', () => {
  const round = createRound();
  round.start(100, { solo: false, isLast: false });
  assert.equal(play(round, 100, 110), 0);
  assert.equal(round.tick(180), false);
  assert.equal(play(round, 181, 210), 1);
});
