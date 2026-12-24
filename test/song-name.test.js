// ชื่อจริงจากชาร์ตไทยและผลค้นของเว็บ (24 ธ.ค. 2026)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayTitle, songArtist, songName } from '../public/song-name.js';

const CASES = [
  ['BLVCKHEART - ไม่ได้ตั้งตัว (Without Goodbye) (Official Music Video)', 'BLVCKHEART', 'ไม่ได้ตั้งตัว (Without Goodbye)', 'BLVCKHEART'],
  ['ฮักเด้อ - ไหมไทย หัวใจศิลป์【OFFICIAL MV】#ฮักเด้อ #ไหมไทยหัวใจศิลป์', 'ไหมไทย หัวใจศิลป์', 'ฮักเด้อ', 'ไหมไทย หัวใจศิลป์'],
  ['เด๋อ - โจอี้ ภูวศิษฐ์ [Orchestra Live Session]', 'JOEYPWS', 'เด๋อ', 'โจอี้ ภูวศิษฐ์'],
  ['fellow fellow - เพลงรักที่เธอไม่ฟัง feat. Kakagoesbackhome | Live Session', 'fellowfellowband', 'เพลงรักที่เธอไม่ฟัง feat. Kakagoesbackhome', 'fellow fellow'],
  ['ยังไงก็ไม่เลิกกัน - Three Man Down |Official MV|', 'BRIDGE Management', 'ยังไงก็ไม่เลิกกัน', 'Three Man Down'],
  ['[LIVE SESSION] เผื่อเราไม่ต้องลาจากกัน (Crossroads) - SERIOUS BACON feat. PURPEECH', 'SERIOUS BACON', 'เผื่อเราไม่ต้องลาจากกัน (Crossroads)', 'SERIOUS BACON feat. PURPEECH'],
  ['PURPEECH feat. SERIOUS BACON - อาจเป็นเพราะฉันเอง [Live Session]', 'PURPEECH Official', 'อาจเป็นเพราะฉันเอง', 'PURPEECH feat. SERIOUS BACON'],
  ['PUN - เขียว เหลือง แดง (Get high) | STRIPPED', 'PUN', 'เขียว เหลือง แดง (Get high)', 'PUN'],
  ['LANY - Stuck (Official Music Video)', 'LANY', 'Stuck', 'LANY'],
  ['Adele - Hello (Official Music Video)', 'AdeleVEVO', 'Hello', 'Adele'],
  ['เธอเทา', 'DTK BOY BAND - Topic', 'เธอเทา', 'DTK BOY BAND'],
  ['ขึ้นใจ (3am call) (feat. BLVCKHEART)', 'Mirrr', 'ขึ้นใจ (3am call) (feat. BLVCKHEART)', 'Mirrr'],
];

test('ตัดชื่อศิลปินออกจากชื่อเพลง และบอกศิลปินจริงแทนชื่อค่าย', () => {
  for (const [title, channel, name, artist] of CASES) {
    assert.equal(songName({ title, channel }), name);
    assert.equal(songArtist({ title, channel }), artist, title);
  }
});

test('เดาไม่ออกว่าฝั่งไหนคือศิลปิน = โชว์ชื่อเต็ม · ไม่มีข้อมูลก็ไม่พัง', () => {
  assert.equal(songName({ title: 'Somebody - Something', channel: 'Label' }), 'Somebody - Something');
  assert.equal(songName({ title: 'TATTOO COLOUR 1-100 [Music Video]', channel: 'SMALLROOM' }), 'TATTOO COLOUR 1-100');
  assert.equal(songName({ title: '(Official MV)', channel: '' }), '(Official MV)');
  assert.equal(songName({ title: 'A - B', channel: '' }), 'A - B');
  assert.equal(displayTitle(undefined), '');
  assert.equal(songArtist(null), 'YouTube');
});
