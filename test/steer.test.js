// ปุ่มคุมโหมดแนวเดียวกันในแถวคิว (Man 12-04): "ต่อแนวจากเพลงนี้" + "ไม่เอาแนวนี้"
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRoomState, reduce } from '../server/room.js';
import { planDislike } from '../server/taste.js';
import { pickAutofill } from '../server/autofill.js';
import { pickSuggestions } from '../server/suggest.js';
import { sanitizeAction } from '../server/validate.js';

const vid = (s) => s.padEnd(11, 'x');
const song = (id, channel, auto = false) => ({ id, videoId: vid(id), title: `เพลง ${id}`, channel, auto });

// คิว: a (เล่นแล้ว) · b (กำลังเล่น, ระบบเติม) · c d (รอเล่น, ระบบเติม ศิลปินเดียวกับ b) · e (คนเพิ่มเอง ศิลปินเดียวกัน) · f (ระบบเติม ศิลปินอื่น)
function room() {
  const queue = [
    song('a', 'Nope - Topic', true),
    song('b', 'Nope - Topic', true),
    song('c', 'Nope - Topic', true),
    song('d', 'Nope', true),
    song('e', 'Nope - Topic'),
    song('f', 'Other - Topic', true),
  ];
  return { ...createRoomState(0), queue, currentId: 'b', isPlaying: true, whenEmpty: 'similar' };
}

test('ต่อแนว: กดเพลงในคิว = ล็อก · กดซ้ำหรือส่ง null = เลิก · id ที่ไม่มี = ไม่ทำอะไร', () => {
  const s0 = room();
  const s1 = reduce(s0, { type: 'seed', id: 'e' }, 1);
  assert.equal(s1.seedId, 'e');
  assert.equal(reduce(s1, { type: 'seed', id: 'e' }, 2).seedId, null);
  assert.equal(reduce(s1, { type: 'seed', id: null }, 2).seedId, null);
  assert.equal(reduce(s0, { type: 'seed', id: 'zzz' }, 1), s0);
});

test('ต่อแนว: เอาเพลงที่ล็อกไว้ออกจากคิว = เลิกล็อก', () => {
  const s1 = reduce(room(), { type: 'seed', id: 'e' }, 1);
  assert.equal(reduce(s1, { type: 'remove', id: 'e' }, 2).seedId, null);
  assert.equal(reduce(s1, { type: 'remove', id: 'f' }, 2).seedId, 'e');
});

test('ไม่เอาแนวนี้: กดเพลงที่กำลังเล่น = ข้าม + เอาเพลงที่ระบบเติมของศิลปินนี้ที่รอเล่นออก (เพลงที่คนเพิ่มเองเก็บไว้)', () => {
  const s0 = room();
  const action = planDislike(s0, 'b');
  assert.deepEqual(action.artist, { key: 'nope', name: 'Nope' });
  assert.deepEqual(action.removeIds, ['c', 'd']);
  const s1 = reduce(s0, action, 1);
  assert.deepEqual(s1.queue.map((q) => q.id), ['a', 'b', 'e', 'f']);
  assert.equal(s1.currentId, 'e');
  assert.deepEqual(s1.blockedArtists, [{ key: 'nope', name: 'Nope' }]);
});

test('ไม่เอาแนวนี้: กดเพลงที่รอเล่น = ไม่ข้ามเพลงที่เล่นอยู่ · กดซ้ำศิลปินเดิมไม่จำซ้ำ', () => {
  const s0 = room();
  const s1 = reduce(s0, planDislike(s0, 'f'), 1);
  assert.equal(s1.currentId, 'b');
  assert.deepEqual(s1.queue.map((q) => q.id), ['a', 'b', 'c', 'd', 'e']);
  const s2 = reduce(s1, planDislike(s1, 'c'), 2);
  const s3 = reduce(s2, { type: 'dislike', id: 'b', artist: { key: 'nope', name: 'Nope' }, removeIds: [] }, 3);
  assert.deepEqual(s3.blockedArtists.map((a) => a.key), ['other', 'nope']);
});

test('ไม่เอาแนวนี้: ใช้ได้เฉพาะเพลงที่ระบบเติม ที่ยังไม่เล่นผ่านไป', () => {
  const s0 = room();
  assert.equal(planDislike(s0, 'e'), null); // คนเพิ่มเอง
  assert.equal(planDislike(s0, 'a'), null); // เล่นผ่านไปแล้ว
  assert.equal(planDislike(s0, 'zzz'), null);
});

test('ไม่เอาแนวนี้: เพลงที่ล็อกแนวไว้ถูกเอาออกด้วย = เลิกล็อก', () => {
  const s1 = reduce(room(), { type: 'seed', id: 'c' }, 1);
  const s2 = reduce(s1, planDislike(s1, 'b'), 2);
  assert.equal(s2.seedId, null);
});

test('โหมด host: กดสองปุ่มนี้ไม่มีผล', () => {
  const s0 = { ...room(), host: { socketId: 'h', name: 'H' } };
  assert.equal(reduce(s0, { type: 'seed', id: 'e' }, 1), s0);
  assert.equal(reduce(s0, planDislike(s0, 'b'), 1), s0);
});

test('client ส่งได้แค่ id · ส่ง artist/removeIds มาเองไม่ได้', () => {
  assert.deepEqual(sanitizeAction({ type: 'dislike', id: 'b', removeIds: ['e'], artist: { key: 'x' } }, 'Man'), { type: 'dislike', id: 'b' });
  assert.deepEqual(sanitizeAction({ type: 'seed', id: null }, 'Man'), { type: 'seed', id: null });
  assert.equal(sanitizeAction({ type: 'seed', id: 5 }, 'Man'), null);
});

test('เติมเพลง: มีเพลงที่ล็อกแนว = ค้นต่อจากเพลงนั้น ไม่ใช่เพลงที่เล่นอยู่', async () => {
  const asked = [];
  const pinned = song('p', 'Pinned - Topic');
  const out = await pickAutofill(
    { seed: song('b', 'Nope - Topic'), history: [], queue: [], lastSeedArtist: null, count: 1, pinned },
    {
      useYouTube: false,
      upNext: async (base) => {
        asked.push(base.id);
        return [song('n1', 'New - Topic')];
      },
    },
  );
  assert.deepEqual(asked, ['p']);
  assert.equal(out.seedArtist, 'pinned');
  assert.deepEqual(out.picks.map((p) => p.videoId), [vid('n1')]);
});

test('เติมเพลงและแถบแนะนำ: ไม่หยิบศิลปินที่กด "ไม่เอาแนวนี้"', async () => {
  const cands = [song('x1', 'Nope - Topic'), song('x2', 'Fine - Topic')];
  const out = await pickAutofill(
    { seed: song('b', 'Seed - Topic'), history: [], queue: [], lastSeedArtist: null, count: 2, blocked: ['nope'] },
    { useYouTube: false, upNext: async () => cands },
  );
  assert.deepEqual(out.picks.map((p) => p.videoId), [vid('x2')]);
  const current = song('b', 'Seed - Topic');
  const picks = pickSuggestions(cands, { current, history: [], queue: [current], blocked: ['nope'] });
  assert.deepEqual(picks.map((p) => p.videoId), [vid('x2')]);
});
