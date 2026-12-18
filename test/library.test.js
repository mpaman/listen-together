import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreSolo, soloAction, soloRoom } from '../server/solo.js';
import { checkLibrary, shuffle, toggleTrack, personalMix } from '../public/library.js';
import { songKeys } from '../server/taste.js';
import { isRoomId } from '../server/validate.js';

const song = { videoId: 'aaaaaaaaaaa', title: 'ฤดูที่แตกต่าง', channel: 'เพลง' };
const second = { ...song, videoId: 'bbbbbbbbbbb' };
const third = { ...song, videoId: 'ccccccccccc' };
const library = { liked: [song], history: [], lists: [] };

test('ห้องส่วนตัวใช้ลิงก์ปกติเข้าไม่ได้', () => {
  assert.ok(soloRoom(':solo:abc'));
  assert.equal(isRoomId(':solo:abc'), false);
  assert.equal(soloRoom('solo-abc'), false);
});

test('คืนคิวโดยสร้าง id ใหม่และกรองค่าที่ไม่ถูกต้อง', () => {
  const state = restoreSolo({ queue: [song, second, null], index: 1, position: 47, playing: true }, 100);
  assert.equal(state.currentId, state.queue[1].id);
  assert.equal(state.position, 47);
  assert.equal(state.queue.length, 2);
  assert.equal(state.refTime, 100);
  assert.equal(state.isPlaying, true);
  const next = soloAction(state, { type: 'replace', queue: Array.from({ length: 210 }, (_, i) => ({ ...song, videoId: String(i).padStart(11, 'x') })), position: -9 }, 200);
  assert.equal(next.queue.length, 200);
  assert.equal(next.position, 0);
  assert.equal(next.isPlaying, false);
  assert.ok(next.version > state.version);
});

test('เล่นถัดไปย้ายเพลงเดิมโดยไม่แทรกซ้ำ', () => {
  const state = restoreSolo({ queue: [song, second] }, 0);
  const add = soloAction(state, { type: 'playNext', item: third }, 10);
  assert.deepEqual(add.queue.map(x => x.videoId), [song.videoId, third.videoId, second.videoId]);
  const move = soloAction(add, { type: 'playNext', item: second }, 20);
  assert.equal(move.queue.length, 3);
  assert.equal(move.queue[1].videoId, second.videoId);
  assert.equal(move.currentId, state.currentId);
});

test('คืนคิวที่มีเพลงซ้ำ: เหลือเพลงละแถวและยังเล่นเพลงเดิม', () => {
  const state = restoreSolo({ queue: [song, second, song, third, second], index: 4, position: 12 }, 0);
  assert.deepEqual(state.queue.map(x => x.videoId), [song.videoId, second.videoId, third.videoId]);
  assert.equal(state.queue.find(x => x.id === state.currentId).videoId, second.videoId);
  assert.equal(state.position, 12);
});

test('เล่นถัดไปด้วยเพลงที่เล่นผ่านไปแล้ว: ย้ายมาต่อจากเพลงปัจจุบัน', () => {
  const state = restoreSolo({ queue: [song, second, third], index: 1 }, 0);
  const next = soloAction(state, { type: 'playNext', item: song }, 10);
  assert.deepEqual(next.queue.map(x => x.videoId), [second.videoId, song.videoId, third.videoId]);
  assert.equal(next.currentId, state.currentId);
});

test('คลังเพลง ตรวจไฟล์และกดถูกใจซ้ำเพื่อเอาออก', () => {
  assert.ok(checkLibrary(library));
  assert.equal(checkLibrary({ ...library, lists: [{}] }), false);
  assert.equal(checkLibrary({ ...library, liked: [null] }), false);
  assert.deepEqual(toggleTrack(toggleTrack([], song), song), []);
  const songs = [song, second, third];
  assert.deepEqual(new Set(shuffle(songs)), new Set(songs));
  assert.equal(songs[0], song);
});

test('เพลงเดียวกันที่มีชื่อผู้ร่วมร้องและเวอร์ชัน 12th', () => {
  const titles = ['Boyd Kosiyabong - ฤดูที่แตกต่าง ft. Nop Ponchamni (Official Lyric Video)', 'ฤดูที่แตกต่าง 12th'];
  for (const title of titles) assert.ok(songKeys(title).includes(song.title), title);
});

test('มิกซ์ตัดเพลงซ้ำและสลับช่องเมื่อมีตัวเลือก', () => {
  const mix = personalMix({ liked: [song, second], history: [song, { ...third, channel: 'อื่น' }] });
  assert.equal(new Set(mix.map(x => x.videoId)).size, 3);
  assert.notEqual(mix[0].channel, mix[1].channel);
});
