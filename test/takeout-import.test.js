// นำเข้าประวัติรายเพลงจาก Google Takeout ลง "ฟังล่าสุด" และเพลย์ลิสต์ฟังบ่อย
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addImported } from '../public/heard.js';
import { OUTSIDE_IMPORT_OPEN } from '../public/library-panel.js';
import { mergeState } from '../public/library-sync.js';
import { countArtists, heardSongs, openExport, OFTEN_LIMIT, OFTEN_NAME, withOften } from '../public/taste-import.js';
import { cleanLibrary } from '../server/library.js';

const NOW = Date.parse('2026-12-26T00:00:00Z');
const id = (n) => String(n).padStart(11, 'x');
const row = (n, title, time, extra = {}) => ({
  header: 'YouTube Music', title, titleUrl: `https://music.youtube.com/watch?v=${id(n)}`,
  subtitles: [{ name: 'Tilly Birds - Topic' }], time, ...extra,
});
const songs = (rows) => heardSongs([rows], NOW);

test('รวมเพลงเดิมเป็นรายการเดียว นับครั้ง และใช้เวลาที่ฟังล่าสุด', () => {
  const got = songs([
    row(1, 'Watched เพื่อนเล่น', '2026-01-02T00:00:00Z'),
    row(2, 'Watched ลู่วิ่ง', '2026-01-03T00:00:00Z'),
    row(1, 'Watched เพื่อนเล่น', '2026-01-01T00:00:00Z'),
  ]);
  assert.deepEqual(got.find((x) => x.videoId === id(1)), {
    videoId: id(1), title: 'เพื่อนเล่น', channel: 'Tilly Birds', at: Date.parse('2026-01-02T00:00:00Z'), plays: 2,
  });
  assert.equal(got.length, 2);
});

test('ข้ามคลิปทั่วไป คลิปที่ถูกลบ รหัสผิด เวลาผิด และแถวที่ไม่ใช่ข้อมูล', () => {
  const time = '2026-01-01T00:00:00Z';
  assert.deepEqual(songs([
    row(1, 'Watched ทำอาหาร', time, { header: 'YouTube', titleUrl: `https://www.youtube.com/watch?v=${id(1)}` }),
    row(2, 'Watched a video that has been removed', time, { subtitles: undefined }),
    row(3, 'Watched x', time, { titleUrl: 'https://music.youtube.com/watch?v=short' }),
    row(4, 'Watched x', 'ไม่ใช่เวลา'),
    row(5, undefined, time),
    null,
  ]), []);
  assert.deepEqual(heardSongs(['ไม่ใช่ JSON', { tracks: [] }], NOW), []);
});

test('บัญชีภาษาอื่น: ตัดคำที่ครอบชื่อเพลงทุกแถว · ไฟล์สั้นไม่เดา', () => {
  const thai = Array.from({ length: 25 }, (_, i) => row(i, `ดู ${String.fromCharCode(65 + i)}${i} แล้ว`, '2026-01-01T00:00:00Z'));
  assert.equal(songs(thai).find((x) => x.videoId === id(3)).title, 'D3');
  assert.equal(songs(thai.slice(0, 3))[0].title, 'ดู A0 แล้ว');
});

test('ฟังเพลงเดียวซ้ำ ๆ ไม่ทำให้ชื่อเพลงถูกตัดหาย', () => {
  const same = Array.from({ length: 40 }, () => row(1, 'Watched ลู่วิ่ง', '2026-01-01T00:00:00Z'));
  assert.equal(songs(same)[0].title, 'ลู่วิ่ง');
});

test('เลือกหลายไฟล์ที่ช่วงเวลาทับกัน ไม่นับการฟังครั้งเดิมสองรอบ', () => {
  const file = [row(1, 'Watched a', '2026-01-01T00:00:00Z')];
  assert.equal(heardSongs([file, file], NOW)[0].plays, 1);
});

test('นำเข้าซ้ำยอดไม่บวม เพลงที่เคยข้ามกับความยาวเพลงไม่หาย', () => {
  const before = [{ videoId: id(1), title: 'ชื่อในเว็บ', channel: 'c', sec: 200, at: 50, plays: 3, skips: 1 }];
  const incoming = [{ videoId: id(1), title: 'a', channel: 'c', at: 10, plays: 8 }, { videoId: id(2), title: 'b', channel: 'c', at: 99, plays: 1 }];
  const once = addImported(before, incoming);
  assert.deepEqual(once.map((x) => x.videoId), [id(2), id(1)]);
  assert.deepEqual(once[1], { videoId: id(1), title: 'ชื่อในเว็บ', channel: 'c', sec: 200, at: 50, plays: 8, skips: 1 });
  assert.deepEqual(addImported(once, incoming), once);
  assert.deepEqual([before[0].plays, before.length], [3, 1]);
});

test('ฟังล่าสุดเก็บ 500 เพลงใหม่สุด', () => {
  const many = Array.from({ length: 700 }, (_, i) => ({ videoId: id(i), title: 't', channel: 'c', at: i, plays: 1 }));
  const got = addImported([], many);
  assert.deepEqual([got.length, got[0].at, got.at(-1).at], [500, 699, 200]);
});

test('เพลย์ลิสต์ฟังบ่อย: เรียงตามจำนวนครั้ง ไม่เอาเพลงที่ฟังครั้งเดียว ไม่แตะรายการอื่น', () => {
  const lists = [{ name: 'ของฉัน', items: [] }];
  const heard = [1, 5, 2].map((plays, i) => ({ videoId: id(i), title: 't', channel: 'c', at: i, plays }));
  const got = withOften(lists, heard);
  assert.deepEqual(got.map((x) => x.name), ['ของฉัน', OFTEN_NAME]);
  assert.deepEqual(got[1].items, [{ videoId: id(1), title: 't', channel: 'c' }, { videoId: id(2), title: 't', channel: 'c' }]);
  assert.equal(withOften(lists, [heard[0]]), lists);
  const many = Array.from({ length: 300 }, (_, i) => ({ ...heard[1], videoId: id(i) }));
  assert.equal(withOften([], many)[0].items.length, OFTEN_LIMIT);
});

test('นำเข้าซ้ำอัปเดตเพลย์ลิสต์เดิม เพลงที่ผู้ใช้เพิ่มเองยังอยู่ท้ายรายการ', () => {
  const mine = { videoId: id(9), title: 'เพิ่มเอง', channel: 'c' };
  const heard = [{ videoId: id(1), title: 't', channel: 'c', at: 1, plays: 4 }];
  const got = withOften([{ name: OFTEN_NAME, items: [mine] }], heard);
  assert.deepEqual([got.length, got[0].items.map((x) => x.videoId)], [1, [id(1), id(9)]]);
});

test('ผลนำเข้าผ่านตัวกรองของบัญชีและการรวมข้ามเครื่องโดยไม่เพี้ยน', () => {
  const rows = [row(1, 'Watched a', '2026-01-01T00:00:00Z'), row(1, 'Watched a', '2026-01-02T00:00:00Z')];
  const heard = songs(rows);
  const library = { liked: [], history: addImported([], heard), lists: withOften([], heard), resume: null };
  assert.deepEqual(cleanLibrary(library), library);
  const blank = { liked: [], history: [], lists: [], resume: null };
  assert.deepEqual(mergeState({ library: blank, prefs: {} }, { library, prefs: {} }, { library: blank, prefs: {} }).library, library);
  assert.equal(countArtists(openExport(JSON.stringify(rows))).get('Tilly Birds'), 2);
});

test('เมนูนำเข้าประวัติปิดไว้สำหรับทุกคนจนกว่าจะตั้งใจเปิด', () => {
  assert.equal(OUTSIDE_IMPORT_OPEN, false);
});
