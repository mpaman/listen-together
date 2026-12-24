// เพลงถัดไปของโหมดฟังคนเดียว: ความชอบ สัดส่วนใหม่/คุ้น และทางสำรองเมื่อวิทยุใช้ไม่ได้
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artistAffinity, blend, cleanTaste, exploreShare, pickMix, secondSeed } from '../server/mix.js';

const DAY = 86_400_000;
const NOW = 100 * DAY;
const id = (s) => s.padEnd(11, 'x');
const song = (key, artist, extra = {}) => ({ videoId: id(key), title: `เพลง ${key}`, channel: artist, thumb: 't', ...extra });
const heard = (key, artist, plays, { skips = 0, days = 5 } = {}) => song(key, artist, { plays, skips, at: NOW - days * DAY });
const taste = (part = {}) => ({ liked: [], history: [], outside: [], ...part });
const current = song('cur', 'Now');
const radio = (n, prefix = 'r') => Array.from({ length: n }, (_, i) => song(`${prefix}${i}`, `Artist ${prefix}${i}`));
const run = (input) => blend({ current, taste: taste(), radios: [], want: 5, now: NOW, ...input }, () => 0);

test('ความชอบ: ถูกใจและฟังบ่อยเป็นบวก ข้ามบ่อยเป็นลบ ของเก่าน้ำหนักลด ไม่เกิน 1', () => {
  const map = artistAffinity(taste({
    liked: [song('a', 'Love')],
    history: [heard('b', 'Skip', 1, { skips: 4 }), heard('c', 'New', 5, { days: 0 }), heard('d', 'Old', 5, { days: 90 }), heard('e', 'Mad', 9999, { days: 0 })],
    outside: [{ name: 'Spotify Star', plays: 500 }],
  }), NOW);
  assert.ok(map.get('love') > 0 && map.get('skip') < 0 && map.get('spotify star') > 0);
  assert.ok(map.get('new') > map.get('old'));
  assert.ok(map.get('mad') < 1);
});

test('ศิลปินที่ฟังบ่อยขึ้นก่อน และบอกว่าเพลงไหนใหม่', () => {
  const picks = run({ taste: taste({ history: [heard('zz', 'Artist r4', 20)] }), radios: [{ songs: radio(6), share: 1 }], want: 2 });
  assert.equal(picks[0].channel, 'Artist r4');
  assert.equal(picks[0].why, 'new');
});

test('มีทั้งเพลงใหม่และเพลงคุ้นราว 60:40 · เพลงที่เพิ่งฟังหรือเคยข้ามไม่กลับมา', () => {
  const known = Array.from({ length: 6 }, (_, i) => heard(`k${i}`, `Artist r${i}`, 5));
  const bad = [heard('today', 'Artist r7', 9, { days: 0 }), heard('nope', 'Artist r8', 1, { skips: 3 })];
  const picks = run({ taste: taste({ history: [...known, ...bad] }), radios: [{ songs: radio(12), share: 1 }], want: 10 });
  assert.equal(picks.length, 10);
  assert.equal(picks.filter((p) => p.why === 'new').length, 6);
  assert.ok(!picks.some((p) => [id('today'), id('nope')].includes(p.videoId)));
});

test('ศิลปินเดียวกันไม่ติดกันและไม่เกินสองเพลงเมื่อมีตัวเลือก', () => {
  const same = Array.from({ length: 5 }, (_, i) => song(`s${i}`, 'Same'));
  const picks = run({ radios: [{ songs: [...same, ...radio(5)], share: 1 }], want: 6 });
  assert.equal(picks.filter((p) => p.channel === 'Same').length, 2);
  picks.slice(1).forEach((p, i) => assert.notEqual(p.channel, picks[i].channel));
});

test('ไม่เอาเพลงในคิว เพลงที่เล่นอยู่ และศิลปินที่บอกว่าไม่เอา · เพลงที่เพิ่งเสนอไปได้ทีหลังสุด', () => {
  const songs = [current, ...radio(4)];
  const picks = run({ radios: [{ songs, share: 1 }], queue: [current, songs[1]], blocked: ['artist r1'], avoid: new Set([id('r2')]) });
  assert.deepEqual(picks.map((p) => p.videoId), [id('r3'), id('r2')]);
});

test('ข้ามเพลงใหม่บ่อย → ลดเพลงใหม่ · ฟังจบ → เพิ่ม', () => {
  const tried = (outcome) => Array.from({ length: 6 }, () => ({ why: 'new', outcome }));
  assert.ok(exploreShare(tried('skipped')) < exploreShare([]));
  assert.ok(exploreShare(tried('played')) > exploreShare([]));
});

test('เพลงเปิดแนวตัวที่สองเป็นคนละศิลปิน และไม่ใช่เพลงที่ข้าม', () => {
  const t = taste({ history: [heard('a', 'Now', 50), heard('b', 'Fav', 9), heard('c', 'Fav', 1, { skips: 2 })] });
  for (const r of [0, 0.5, 0.99]) assert.equal(secondSeed(t, current, artistAffinity(t, NOW), () => r).videoId, id('b'));
  assert.equal(secondSeed(taste(), current, new Map()), null);
});

test('วิทยุพังหมด → ยังเล่นเพลงจากคลังต่อได้ · คลังว่างด้วย = รายการว่าง', async () => {
  const errors = [];
  const deps = { radio: async () => { throw new Error('403'); }, onError: (err) => errors.push(err.message), rand: () => 0 };
  const base = { current, want: 5, now: NOW };
  const picks = await pickMix({ ...base, taste: taste({ liked: [song('a', 'A'), song('b', 'B')] }) }, deps);
  assert.equal(picks.length, 2);
  assert.ok(errors.length > 0 && picks.every((p) => p.why === 'known'));
  assert.deepEqual(await pickMix({ ...base, taste: taste() }, deps), []);
});

test('ศิลปินจากแอปอื่นใช้เปิดแนวได้เมื่อคลังยังว่าง', async () => {
  const asked = [];
  await pickMix({ current, want: 3, now: NOW, taste: taste({ outside: [{ name: 'Tilly Birds', plays: 90 }] }) }, {
    radio: async (videoId) => { asked.push(videoId); return radio(3, videoId[0]); },
    findSongs: async () => [song('tb', 'Tilly Birds')], rand: () => 0,
  });
  assert.deepEqual(asked.sort(), [id('cur'), id('tb')]);
});

test('cleanTaste: ข้อมูลเพี้ยนไม่ทำให้พัง', () => {
  assert.deepEqual(cleanTaste(null), taste());
  const t = cleanTaste({ liked: [null, { videoId: '<b>', title: 'x' }, { videoId: id('a'), title: 'ok', plays: -5, at: 'x' }], outside: [{ name: '', plays: 3 }, { name: 'A', plays: 2 }] });
  assert.deepEqual(t.liked, [{ videoId: id('a'), title: 'ok', channel: '', at: 0, plays: 0, skips: 0 }]);
  assert.deepEqual(t.outside, [{ name: 'A', plays: 2 }]);
});
