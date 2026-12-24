// ทางสำรองของคำแนะนำตอนพิมพ์: ใช้ Google เมื่อ YouTube Music โดนบล็อก (เจอจริงบน Render 2026-12-24)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGoogleTerms, PAUSE_MS, parseGoogleTerms } from '../server/google-terms.js';
import { createMusicSearch } from '../server/ytm-search.js';

const BLOCKED = 'YouTube Music พักอยู่';
const musicTerms = (...words) => ({
  contents: [{ searchSuggestionsSectionRenderer: { contents: words.map((text) => ({ searchSuggestionRenderer: { suggestion: { runs: [{ text }] } } })) } }],
});
const blocked = async () => { throw new Error(BLOCKED); };

test('parseGoogleTerms: หยิบเฉพาะข้อความ · รูปแบบแปลกได้รายการว่าง', () => {
  assert.deepEqual(parseGoogleTerms(['รัก', ['รักแรกพบ', '', 7, 'รักสามเศร้า'], [], {}]), ['รักแรกพบ', 'รักสามเศร้า']);
  assert.deepEqual(parseGoogleTerms({ error: 1 }), []);
  assert.deepEqual(parseGoogleTerms(null), []);
});

test('ถาม Google: คำไทยและอักขระพิเศษถูกเข้ารหัสในลิงก์', async () => {
  let asked;
  const terms = createGoogleTerms({ fetchImpl: async (url) => { asked = new URL(url); return { ok: true, json: async () => ['', ['ok']] }; } });
  assert.deepEqual(await terms('รัก & เธอ'), ['ok']);
  assert.equal(asked.searchParams.get('q'), 'รัก & เธอ');
  assert.equal(asked.searchParams.get('ds'), 'yt');
});

test('Google พัง → log ครั้งเดียวแล้วพัก พ้นช่วงพักค่อยลองใหม่', async () => {
  let time = 0;
  let calls = 0;
  const logs = [];
  const terms = createGoogleTerms({ fetchImpl: async () => { calls += 1; return { ok: false, status: 403 }; }, now: () => time, log: (line) => logs.push(line) });
  await assert.rejects(terms('คำลับ'), /403/);
  await assert.rejects(terms('คำลับ'), /พัก/);
  assert.equal(calls, 1);
  assert.equal(logs.length, 1);
  assert.ok(!logs[0].includes('คำลับ')); // ไม่เก็บสิ่งที่คนพิมพ์ลง log
  time = PAUSE_MS;
  await assert.rejects(terms('คำลับ'), /403/);
  assert.equal(calls, 2);
});

test('YouTube Music ใช้ได้ → ไม่ถาม Google', async () => {
  const music = createMusicSearch({ call: async () => musicTerms('ปลายทาง'), backupTerms: async () => assert.fail('ไม่ควรถาม Google') });
  assert.deepEqual(await music.terms('ปลาย'), ['ปลายทาง']);
});

test('YouTube Music โดนบล็อก → ได้คำจาก Google · log เฉพาะตอนสถานะเปลี่ยน', async () => {
  const logs = [];
  let down = true;
  const music = createMusicSearch({
    call: async () => (down ? blocked() : musicTerms('จากเพลง')),
    backupTerms: async (input) => [`${input} google`],
    log: (line) => logs.push(line),
  });
  assert.deepEqual(await music.terms('a'), ['a google']);
  assert.deepEqual(await music.terms('b'), ['b google']);
  assert.equal(logs.length, 1);
  assert.match(logs[0], new RegExp(BLOCKED));
  down = false;
  assert.deepEqual(await music.terms('c'), ['จากเพลง']);
  assert.equal(logs.length, 2);
});

test('YouTube Music ช้าหรือตอบว่าง → ไม่ปล่อยให้คนพิมพ์รอ ใช้ Google', async () => {
  const backupTerms = async () => ['google'];
  const slow = createMusicSearch({ call: () => new Promise(() => {}), backupTerms, log: () => {}, termsWaitMs: 5 });
  assert.deepEqual(await slow.terms('a'), ['google']);
  const empty = createMusicSearch({ call: async () => ({}), backupTerms });
  assert.deepEqual(await empty.terms('a'), ['google']);
});

test('พังทั้งสองแหล่ง → โยน error และไม่จำผลไว้ รอบหน้าลองใหม่ได้', async () => {
  let broken = true;
  const music = createMusicSearch({ call: blocked, backupTerms: async () => { if (broken) throw new Error('google 403'); return ['กลับมาแล้ว']; }, log: () => {} });
  await assert.rejects(music.terms('a'), /google 403/);
  broken = false;
  assert.deepEqual(await music.terms('a'), ['กลับมาแล้ว']);
});
