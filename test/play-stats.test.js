// ตัวเลขของหน้าสรุปการฟัง: ยอดรวม กราฟ อันดับ และปฏิทินต้องมาจากแถวชุดเดียวกัน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareMonths, daysIn, durationParts, durationText, firstWeekday, monthStats, shiftMonth } from '../public/play-stats.js';

const row = (key, day, rounds, heard, extra) => ({
  videoId: key.padEnd(11, 'x'), title: key, channel: `ช่อง ${key[0]}`, day, rounds, heard, at: rounds ? Date.parse(`${day}T12:00:00`) : 0, ...extra,
});
const names = (entries) => entries.map(({ song, rounds, heard }) => [song.title, rounds, heard]);

test('รวมเวลา จัดอันดับ และแยกรายวันจากแถวเดียวกัน', () => {
  const stats = monthStats([
    row('a1', '2026-12-01', 2, 400), row('a2', '2026-12-01', 1, 250), row('b1', '2026-12-01', 1, 180),
    row('b1', '2026-12-03', 2, 390), row('c1', '2026-12-03', 0, 12),
  ], '2026-12');
  assert.equal(stats.heard, 1232);
  assert.equal(stats.days.reduce((total, day) => total + day.heard, 0), stats.heard, 'ผลรวมของแท่งเท่ากับยอดเดือน');
  assert.deepEqual(names(stats.topSongs), [['b1', 3, 570], ['a1', 2, 400], ['a2', 1, 250]]);
  assert.deepEqual(names(stats.topArtists), [['a1', 3, 650], ['b1', 3, 570]], 'รอบเท่ากันเรียงตามเวลา');
  assert.equal(stats.songs.length, 3, 'ข้ามก่อนครบรอบไม่นับเป็นเพลงที่ฟัง');
  assert.equal(stats.activeDays, 2);
  assert.deepEqual(names(stats.days[2].songs), [['b1', 2, 390]]);
  assert.equal(stats.days.length, 31);
  assert.equal(stats.countedFrom, null);
});

test('วันเก่าที่รู้แค่ว่าฟังขึ้นในปฏิทิน แต่ไม่ถูกนับเป็นรอบ และบอกวันที่เริ่มนับ', () => {
  const at = Date.parse('2026-12-05T09:00:00');
  const stats = monthStats([row('old', '2026-12-05', 0, 0, { at }), row('a1', '2026-12-30', 1, 200)], '2026-12');
  assert.equal(stats.days[4].songs.length, 1);
  assert.deepEqual(names(stats.topSongs), [['a1', 1, 200]]);
  assert.equal(stats.countedFrom, 30);
  assert.equal(monthStats([row('old', '2026-12-05', 0, 0, { at })], '2026-12').countedFrom, null);
});

test('เทียบเดือนก่อนในช่วงวันที่เท่ากัน · ข้อมูลไม่ครบไม่เทียบ', () => {
  const now = monthStats([row('a', '2026-12-02', 1, 500)], '2026-12');
  const before = monthStats([row('a', '2026-11-01', 1, 200), row('a', '2026-11-20', 1, 900)], '2026-11');
  assert.equal(compareMonths(now, before, 5), 300);
  assert.equal(compareMonths(now, before), -600);
  assert.equal(compareMonths(now, monthStats([], '2026-11')), null);
  const partial = monthStats([row('old', '2026-11-02', 0, 0, { at: 1 }), row('a', '2026-11-20', 1, 900)], '2026-11');
  assert.equal(compareMonths(now, partial), null);
});

test('ปฏิทินและเดือน', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.deepEqual(['2026-02', '2028-02', '2026-12'].map(daysIn), [28, 29, 31]);
  assert.deepEqual(['2026-11', '2026-12'].map(firstWeekday), [0, 2]);
});

test('ข้อความเวลาฟัง', () => {
  assert.deepEqual([12, 60, 3600, 7830].map(durationText), ['ไม่ถึง 1 นาที', '1 นาที', '1 ชม.', '2 ชม. 10 นาที']);
  assert.deepEqual(durationParts(7830), { hours: 2, minutes: 10 });
});
