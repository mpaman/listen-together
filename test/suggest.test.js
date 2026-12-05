// เพลงแนะนำต่อจากเพลงที่เล่นอยู่ (Man 12-04): กรองเพลงที่ห้องฟังแล้ว/อยู่ในคิว · ไม่ยิงซ้ำต่อเพลงเดิม
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSuggestCache, pickNameSuggestions, pickSuggestions, resolveNamed, suggestSearchQuery } from '../server/suggest.js';

const vid = (s) => s.padEnd(11, 'x');
const song = (id, title, channel) => ({ videoId: vid(id), title, channel, thumb: `t-${id}`, sec: 200 });
const current = { id: 'q1', ...song('cur', 'ปลายทาง', 'Bodyslam - Topic') };

test('แนะนำ: ไม่เอาเพลงที่อยู่ในคิว เพลงที่ห้องฟังแล้ว และศิลปินที่ห้องกดข้าม', () => {
  const cands = [
    song('cur', 'ปลายทาง', 'Bodyslam - Topic'), // เพลงที่เล่นอยู่เอง
    song('inq', 'คิดถึง', 'Potato - Topic'), // อยู่ในคิวแล้ว
    song('old', 'แสงสุดท้าย', 'Bodyslam - Topic'), // ห้องเคยฟังแล้ว
    song('skp', 'เพลงไม่ชอบ', 'Nope - Topic'), // ศิลปินที่ห้องกดข้าม
    song('new', 'เล่นของสูง', 'Big Ass - Topic'),
  ];
  const history = [
    { ...song('old', 'แสงสุดท้าย', 'Bodyslam - Topic'), outcome: 'played' },
    { ...song('sk1', 'อีกเพลง', 'Nope - Topic'), outcome: 'skipped' },
    { ...song('sk2', 'อีกเพลงสอง', 'Nope - Topic'), outcome: 'skipped' },
  ];
  const queue = [current, { id: 'q2', ...song('inq', 'คิดถึง', 'Potato - Topic') }];
  const picks = pickSuggestions(cands, { current, history, queue });
  assert.deepEqual(picks.map((p) => p.videoId), [vid('new')]);
  assert.deepEqual(Object.keys(picks[0]).sort(), ['artistKey', 'channel', 'sec', 'thumb', 'title', 'videoId']);
});

test('แนะนำ: ไม่มีเพลงเล่นอยู่ หรือไม่มีผลจาก YouTube = รายการว่าง', () => {
  assert.deepEqual(pickSuggestions([song('a', 'x', 'y')], { current: null, history: [], queue: [] }), []);
  assert.deepEqual(pickSuggestions([], { current, history: [], queue: [current] }), []);
});

test('แนะนำ: จำกัดจำนวนตาม max', () => {
  const cands = Array.from({ length: 20 }, (_, i) => song(`s${i}`, `เพลง ${i}`, `ศิลปิน ${i} - Topic`));
  assert.equal(pickSuggestions(cands, { current, history: [], queue: [current] }, 5).length, 5);
});

test('cache: key เดิมยิงครั้งเดียว (รวมคำขอที่มาพร้อมกัน) · หมดอายุแล้วยิงใหม่', async () => {
  let calls = 0;
  const load = async () => {
    calls += 1;
    return [song('a', 'x', 'y')];
  };
  const get = createSuggestCache(1000);
  await Promise.all([get('v1', 0, load), get('v1', 10, load)]);
  await get('v1', 500, load);
  assert.equal(calls, 1);
  await get('v1', 1500, load);
  assert.equal(calls, 2);
});

test('cache: พังแล้วไม่จำผลพัง รอบหน้าลองใหม่', async () => {
  let calls = 0;
  const load = async () => {
    calls += 1;
    if (calls === 1) throw new Error('403');
    return [];
  };
  const get = createSuggestCache();
  await assert.rejects(get('v1', 0, load));
  assert.deepEqual(await get('v1', 1, load), []);
  assert.equal(calls, 2);
});

test('สำรอง Last.fm: ได้ชื่อเพลงไม่มีคลิป · ไม่เอาศิลปินตั้งต้นและเพลงที่ห้องฟังแล้ว', () => {
  const similar = [
    { artist: 'Bodyslam', track: 'แสงสุดท้าย', match: 1 },
    { artist: 'Big Ass', track: 'เล่นของสูง', match: 0.9 },
    { artist: 'Potato', track: 'คิดถึง', match: 0.8 },
  ];
  const history = [{ ...song('old', 'คิดถึง - Potato', 'Potato - Topic'), outcome: 'played' }];
  const picks = pickNameSuggestions({ artist: 'Bodyslam', similar }, { current, history, queue: [current] }, 12, () => 0);
  assert.deepEqual(picks, [{ artist: 'Big Ass', track: 'เล่นของสูง', title: 'เล่นของสูง', channel: 'Big Ass', artistKey: 'big ass' }]);
});

test('กด + เพลงจาก Last.fm: ค้นเจอคลิปที่ตรงชื่อ = ได้คลิป · ไม่เจอ = คืนคำค้นให้เลือกเอง', async () => {
  const room = { current, history: [], queue: [current] };
  const deps = (results) => ({ search: async () => results, keepSongLength: async (items) => items });
  const hit = await resolveNamed({ artist: 'Big Ass', track: 'เล่นของสูง' }, room, deps([song('cov', 'เล่นของสูง cover', 'ใครก็ไม่รู้'), song('ok', 'เล่นของสูง', 'Big Ass - Topic')]));
  assert.equal(hit.item.videoId, vid('ok'));
  const miss = await resolveNamed({ artist: 'Big Ass', track: 'เล่นของสูง' }, room, deps([song('x', 'เพลงอื่น', 'ช่องอื่น')]));
  assert.deepEqual(miss, { query: 'Big Ass เล่นของสูง' });
  assert.ok((await resolveNamed({ artist: '', track: 'x' }, room, deps([]))).error);
});

test('suggestSearchQuery: ค้นด้วยชื่อศิลปิน (ช่อง Topic) ไม่ใช่ชื่อเพลงเต็ม', () => {
  const current = { id: 'c', videoId: 'v1', title: 'Yellow', channel: 'Coldplay - Topic' };
  assert.equal(suggestSearchQuery({ current, history: [], queue: [current], blocked: [] }), 'Coldplay');
});
