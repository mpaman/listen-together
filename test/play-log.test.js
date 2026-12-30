// บันทึกการฟังรายวัน: เพลงเดิมขึ้นได้ทุกวัน วันเดียวกันเหลือแถวเดียวตามรอบล่าสุด · ยอดของแต่ละเครื่องไม่ปนกัน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addHeard, addSkip, createRound, HEARD_SEC } from '../public/heard.js';
import { byDay, createPlayLog, LIST_MAX, LOG_MAX } from '../public/play-log.js';

const song = (key, extra) => ({ videoId: key.padEnd(11, 'x'), title: key, channel: 'c', ...extra });
const on = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const seen = (rows) => rows.map((row) => [row.title, row.at]);
const totals = (rows) => rows.map((row) => [row.day.slice(8), row.title, row.rounds, row.heard]).sort();

function fakeStorage() {
  const kept = new Map();
  return { kept, getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
}
let devices = 0;
function openLog(storage = fakeStorage(), owner = 'aaa', clock = { at: on(30, 8) }) {
  const log = createPlayLog(storage, { now: () => clock.at, newId: () => `device-${(devices += 1)}` });
  log.open(owner);
  return log;
}
// ฟังครบหนึ่งรอบแบบเดียวกับ library.js: บอกแถวเดิมของคลังไปด้วย แล้วค่อยให้เวลาใหม่ทับ
function listenTo(log, history, key, at) {
  log.addRound(song(key), at, history.find((x) => x.title === key));
  return addHeard(history, song(key), at);
}

test('ฟังเพลงเดิมคนละวัน ได้แถวของทั้งสองวัน · วันเดียวกันเหลือรอบล่าสุดและขึ้นบนสุด', () => {
  const log = openLog();
  let history = [];
  history = listenTo(log, history, 'a', on(29, 9));
  history = listenTo(log, history, 'b', on(29, 10));
  history = listenTo(log, history, 'a', on(30, 8));
  history = listenTo(log, history, 'b', on(30, 9));
  history = listenTo(log, history, 'a', on(30, 21, 30));
  assert.deepEqual(seen(log.list(history)), [['a', on(30, 21, 30)], ['b', on(30, 9)], ['b', on(29, 10)], ['a', on(29, 9)]]);
  assert.equal(history.length, 2, 'คลังที่ซิงก์ยังเป็นเพลงละแถวเหมือนเดิม');
  assert.deepEqual(totals(log.month('2026-12')), [['29', 'a', 1, 0], ['29', 'b', 1, 0], ['30', 'a', 2, 0], ['30', 'b', 1, 0]]);
});

test('เที่ยงคืนแบ่งวันตามเวลาเครื่อง', () => {
  const rows = [song('a', { at: on(30, 0, 1) }), song('a', { at: on(29, 23, 59) }), song('a', { at: on(29, 0, 0) })];
  assert.deepEqual(seen(byDay(rows)), [['a', on(30, 0, 1)], ['a', on(29, 23, 59)]]);
});

test('เวลาเดิมที่มาจากเครื่องอื่นหรือจากก่อนมีบันทึกนี้ ไม่หายตอนฟังซ้ำ และไม่ถูกนับเป็นรอบ', () => {
  const log = openLog();
  const old = [song('a', { at: on(20, 12), plays: 4 })];
  const history = listenTo(log, old, 'a', on(30, 8));
  assert.deepEqual(seen(log.list(history)), [['a', on(30, 8)], ['a', on(20, 12)]]);
  assert.deepEqual(totals(log.month('2026-12')), [['20', 'a', 0, 0], ['30', 'a', 1, 0]]);
});

test('เพลงที่กดข้ามโดยไม่เคยฟังไม่ขึ้น · เพลงเก่าที่ไม่มีเวลาอยู่ท้ายสุด', () => {
  const log = openLog();
  const history = addSkip([song('b', { at: on(30, 7) }), song('old')], song('skip'), on(30, 9));
  log.keep(history);
  log.addTime(song('skip'), 20);
  assert.deepEqual(seen(log.list(history)), [['b', on(30, 7)], ['old', undefined]]);
  assert.deepEqual(totals(log.month('2026-12')), [['30', 'b', 0, 0], ['30', 'skip', 0, 20]], 'เวลาที่ฟังก่อนกดข้ามยังนับ');
});

test('เวลาฟังรวมเป็นก้อนก่อนเขียน เปลี่ยนเพลงหรือข้ามเที่ยงคืนแล้วลงถูกแถว', () => {
  const clock = { at: on(29, 23, 59) };
  const storage = fakeStorage();
  const log = openLog(storage, 'aaa', clock);
  for (let i = 0; i < 40; i += 1) log.addTime(song('a'), 1.02);
  clock.at = on(30, 0, 1);
  for (let i = 0; i < 10; i += 1) log.addTime(song('a'), 1);
  for (let i = 0; i < 5; i += 1) log.addTime(song('b'), 1);
  assert.deepEqual(totals(log.month('2026-12')), [['29', 'a', 0, 40], ['30', 'a', 0, 10], ['30', 'b', 0, 5]]);
  assert.deepEqual(log.list([]), [], 'ยังไม่ครบรอบ ไม่ขึ้นในประวัติ');
  log.addTime(song('b'), 0);
  assert.deepEqual(totals(openLog(storage).month('2026-12')), [['29', 'a', 0, 40], ['30', 'a', 0, 10], ['30', 'b', 0, 5]]);
});

test('แยกตามบัญชี เปิดใหม่ยังอยู่ และสองแท็บบวกยอดกันครบ', () => {
  const storage = fakeStorage();
  const [one, two] = [openLog(storage), openLog(storage)];
  one.addRound(song('a'), on(28, 9));
  two.addRound(song('a'), on(28, 10));
  two.addRound(song('b'), on(29, 9));
  one.addRound(song('a'), on(28, 11));
  const again = openLog(storage);
  assert.equal(again.device(), one.device(), 'แท็บในเครื่องเดียวกันใช้รหัสเครื่องเดียวกัน');
  assert.deepEqual(totals(again.month('2026-12')), [['28', 'a', 3, 0], ['29', 'b', 1, 0]]);
  again.open('bbb');
  assert.deepEqual(again.list([]), []);
});

test('ยังไม่เปิดบัญชี (ผู้เยี่ยมชม) ไม่จดอะไรเลย', () => {
  const storage = fakeStorage();
  const log = createPlayLog(storage);
  log.addTime(song('a'), 60);
  log.addRound(song('a'), on(30, 8), song('a', { at: on(29, 8) }));
  log.keep([song('b', { at: on(30, 8) })]);
  log.replace([song('b', { at: on(30, 8) })]);
  log.leave();
  log.stay();
  assert.equal(storage.kept.size, 0);
  assert.deepEqual(log.list([]), []);
});

test('ออกจากระบบแล้วลบจากเครื่อง · ออกไม่สำเร็จได้ของเดิมกลับ', () => {
  const storage = fakeStorage();
  const log = openLog(storage);
  log.addRound(song('a'), on(28, 9));
  log.leave();
  assert.equal(storage.kept.size, 0);
  log.addRound(song('b'), on(29, 9));
  assert.equal(storage.kept.size, 0, 'เพลงที่ฟังครบระหว่างกำลังออก ต้องไม่ถูกเขียนกลับลงเครื่อง');
  log.stay();
  assert.deepEqual(seen(openLog(storage).list([])), [['b', on(29, 9)], ['a', on(28, 9)]]);
});

test('ย้ายประวัติรุ่นแรกมาครบ รอส่งขึ้นบัญชี และลบของเก่าเมื่อเขียนสำเร็จ', () => {
  const storage = fakeStorage();
  storage.setItem('chok.plays.v1:aaa', JSON.stringify([song('a', { at: on(30, 9) }), song('a', { at: on(29, 9) }), { title: 'เสีย' }]));
  const log = openLog(storage);
  assert.deepEqual(seen(log.list([])), [['a', on(30, 9)], ['a', on(29, 9)]]);
  assert.equal(log.pending(10).length, 2);
  assert.deepEqual([...storage.kept.keys()], ['chok.plays.v2:aaa']);
});

test('กู้คืนจากไฟล์สำรองแทนที่ของเดิม ได้ยอดกลับ และทิ้งแถวที่ไม่ใช่เพลง', () => {
  const source = openLog();
  source.addRound(song('b'), on(27, 9));
  source.addTime(song('b'), 42);
  const log = openLog();
  log.addRound(song('a'), on(28, 9));
  log.replace([...source.rows(), { videoId: 'สั้น', title: 'x', at: 1 }, song('c'), null]);
  assert.deepEqual(totals(log.rows()), [['27', 'b', 1, 0], ['30', 'b', 0, 42]]);
  log.replace([song('d', { at: on(26, 9) })]);
  assert.deepEqual(totals(log.rows()), [['26', 'd', 0, 0]], 'ไฟล์รุ่นก่อนมีแค่เวลา');
  log.replace(undefined);
  assert.deepEqual(log.rows(), []);
});

test('เก็บไม่เกินเพดาน และที่เก็บเสียหรือเต็มไม่ทำให้พัง', () => {
  const log = openLog();
  log.keep(Array.from({ length: LOG_MAX + 5 }, (_, i) => song(`s${i}`, { at: on(1, 0) + i })));
  assert.equal(log.rows().length, LOG_MAX);
  assert.equal(log.rows()[0].title, `s${LOG_MAX + 4}`);
  assert.equal(log.list([]).length, LIST_MAX);
  const broken = openLog({ getItem: () => '{เสีย', setItem() { throw new Error('เต็ม'); }, removeItem() { throw new Error('ปิด'); } });
  broken.addRound(song('a'), on(28, 9));
  broken.leave();
  assert.equal(broken.list([]).length, 1);
});

// ---------- ยอดจากเครื่องอื่น ----------
const remote = (key, day, extra) => ({ ...song(key), day: `2026-12-${day}`, at: on(Number(day), 12), rounds: 0, heard: 0, ...extra });

test('ยอดเครื่องอื่นบวกกับเครื่องนี้ ดึงซ้ำกี่ครั้งก็เท่าเดิม และไม่ถูกส่งกลับขึ้นไป', () => {
  const log = openLog();
  log.addRound(song('a'), on(30, 8));
  const found = { mine: [], others: [remote('a', '30', { rounds: 2, heard: 400 }), remote('b', '29', { rounds: 1, heard: 200 })], since: '2026-10-03' };
  log.absorb(found, '2026-12', '2026-12');
  log.absorb(found, '2026-12', '2026-12');
  assert.deepEqual(totals(log.month('2026-12')), [['29', 'b', 1, 200], ['30', 'a', 3, 400]]);
  assert.deepEqual(seen(log.list([])), [['a', on(30, 12)], ['b', on(29, 12)]]);
  assert.deepEqual(log.pending(10).map((row) => [row.title, row.rounds]), [['a', 1]]);
  assert.equal(log.firstMonth(), '2026-10');
  log.absorb({ mine: [], others: [] }, '2026-11', '2026-11');
  assert.equal(log.month('2026-12').length, 2, 'ดึงเดือนอื่นไม่ล้างเดือนนี้');
});

test('แถวของเครื่องนี้ที่หายไปได้คืนจากบัญชี โดยไม่ทับยอดที่ใหม่กว่า', () => {
  const log = openLog();
  log.addRound(song('a'), on(30, 8));
  log.addRound(song('a'), on(30, 9));
  log.absorb({ mine: [remote('a', '30', { at: on(30, 8), rounds: 1, heard: 90 }), remote('z', '02', { rounds: 4 })], others: [] }, '2026-12', '2026-12');
  assert.deepEqual(totals(log.month('2026-12')), [['02', 'z', 4, 0], ['30', 'a', 2, 90]]);
});

test('ส่งแล้วไม่ส่งซ้ำ แต่ฟังเพิ่มระหว่างส่งต้องส่งอีก', () => {
  const log = openLog();
  log.addRound(song('a'), on(30, 8));
  log.addRound(song('b'), on(30, 8));
  const first = log.pending(10);
  log.addRound(song('a'), on(30, 9));
  log.sent(first);
  assert.deepEqual(log.pending(10).map((row) => [row.title, row.rounds, 'dirty' in row]), [['a', 2, false]]);
});

test('เดือนแรกนับรวมประวัติเก่าในคลัง · ไม่มีอะไรเลย = เดือนนี้', () => {
  const log = openLog();
  assert.equal(log.firstMonth([song('a')]), '2026-12');
  assert.equal(log.firstMonth([song('a', { at: new Date(2026, 8, 5).getTime() })]), '2026-09');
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

test('เวลาฟังจริงไม่รวมช่วงที่กดเลื่อนหรือหยุดอยู่', () => {
  const round = createRound();
  round.start(0, { solo: true, isLast: false });
  const secs = [1, 2, 2, 90, 91, 40].map((at) => {
    round.tick(at);
    return round.listenedSec;
  });
  assert.deepEqual(secs, [1, 1, 0, 0, 1, 0]);
});
