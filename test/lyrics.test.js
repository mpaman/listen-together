import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findLyrics, lyricsQueries, lyricsQuery, parseLrc, pickLyrics } from '../server/lyrics.js';

const LRC = '[ar:Bodyslam]\n[00:14.60] บรรทัดแรก\n[00:20.00]\n[01:02.5][00:30.25] ท่อนซ้ำ';

test('parseLrc: อ่านเวลา เรียงตามเวลา ข้าม metadata · บรรทัดเดียวหลายเวลาแตกเป็นหลายบรรทัด', () => {
  assert.deepEqual(parseLrc(LRC), [
    { t: 14.6, text: 'บรรทัดแรก' },
    { t: 20, text: '' },
    { t: 30.25, text: 'ท่อนซ้ำ' },
    { t: 62.5, text: 'ท่อนซ้ำ' },
  ]);
});

test('parseLrc: ค่าว่าง/ไม่ใช่ LRC → []', () => {
  assert.deepEqual(parseLrc(null), []);
  assert.deepEqual(parseLrc('ไม่มีเวลาเลย'), []);
});

test('lyricsQuery: ช่อง Topic ต่อชื่อศิลปิน · ช่องอื่นใช้ชื่อเพลงที่ล้างแล้ว', () => {
  assert.equal(lyricsQuery('ปลายทาง', 'Bodyslam - Topic'), 'ปลายทาง Bodyslam');
  assert.equal(lyricsQuery('ปลายทาง - Bodyslam【Official MV】', 'GMMTV Records'), 'ปลายทาง - Bodyslam');
});

const row = (over) => ({ trackName: 'ปลายทาง', artistName: 'Bodyslam', duration: 251, instrumental: false, plainLyrics: 'เนื้อ', syncedLyrics: '[00:01.00] a', ...over });

test('pickLyrics: เลือกแบบซิงค์ที่ความยาวใกล้ที่สุด', () => {
  const picked = pickLyrics([row({ duration: 305, syncedLyrics: '[00:01.00] ไกล' }), row({ duration: 252, syncedLyrics: '[00:02.00] ใกล้' })], 250);
  assert.deepEqual(picked.synced, [{ t: 2, text: 'ใกล้' }]);
  assert.equal(picked.plain, null);
});

test('pickLyrics: แบบซิงค์ความยาวต่างเกิน → ถอยไปเนื้อธรรมดา · instrumental ไม่นับ', () => {
  const picked = pickLyrics([row({ duration: 400 }), row({ instrumental: true })], 250);
  assert.equal(picked.synced, null);
  assert.equal(picked.plain, 'เนื้อ');
});

test('pickLyrics: ไม่ทราบความยาว (0) → ยอมรับทุกผล · ไม่มีอะไรเลย → null', () => {
  assert.ok(pickLyrics([row({ duration: 999 })], 0).synced);
  assert.equal(pickLyrics([], 250), null);
  assert.equal(pickLyrics('ไม่ใช่ array', 250), null);
});

const okFetch = (body, calls) => async (url, opts) => {
  calls.push({ url, opts });
  return { ok: true, json: async () => body };
};

test('findLyrics: ส่ง User-Agent + cache ผล (ขอซ้ำไม่ยิงใหม่ ทั้งเจอและไม่เจอ)', async () => {
  const calls = [];
  const song = { videoId: 'aaaaaaaaaa1', title: 'ปลายทาง', channel: 'Bodyslam - Topic', duration: 251 };
  const first = await findLyrics(song, okFetch([row()], calls));
  const again = await findLyrics({ ...song, duration: 252 }, okFetch([], calls));
  assert.equal(calls.length, 1);
  assert.deepEqual(first, again);
  assert.match(calls[0].opts.headers['User-Agent'], /listen-together/);
  assert.match(decodeURIComponent(calls[0].url), /q=ปลายทาง\+Bodyslam|q=ปลายทาง Bodyslam/);

  const missing = { ...song, videoId: 'bbbbbbbbbb2' };
  assert.equal(await findLyrics(missing, okFetch([], calls)), null);
  assert.equal(await findLyrics(missing, okFetch([row()], calls)), null);
  // ไม่เจอ = ลองคำค้นหลัก + ชื่อเพลงล้วน (2 ครั้ง) แล้ว cache null · ขอซ้ำไม่ยิงเพิ่ม
  assert.equal(calls.length, 3);
});

test('findLyrics: LRCLIB ล่ม → โยน error และไม่ cache', async () => {
  const song = { videoId: 'cccccccccc3', title: 'เพลง', channel: '', duration: 200 };
  await assert.rejects(findLyrics(song, async () => ({ ok: false, status: 503 })), /503/);
  const calls = [];
  await findLyrics(song, okFetch([row()], calls));
  assert.equal(calls.length, 1);
});

test('findLyrics: ชื่อเพลงล้างแล้วว่าง → null โดยไม่ยิง', async () => {
  const calls = [];
  assert.equal(await findLyrics({ videoId: 'dddddddddd4', title: '(Official MV)', channel: '', duration: 0 }, okFetch([], calls)), null);
  assert.equal(calls.length, 0);
});

test('lyricsQuery: ล้างคำที่ทำให้ LRCLIB ค้นพลาด (M/V, Visualizer, feat.)', () => {
  assert.equal(lyricsQuery('เขียว เหลือง แดง M/V', 'PUN'), 'เขียว เหลือง แดง');
  assert.equal(lyricsQuery('ปลายทาง Visualizer', 'Bodyslam'), 'ปลายทาง');
  assert.equal(lyricsQuery('PUN - เขียว เหลือง แดง feat. THE TOYS', 'PUN'), 'PUN - เขียว เหลือง แดง');
});

test('lyricsQueries: คำหลัก → แต่ละท่อน → ชื่อเพลงล้วน · ไม่ซ้ำ ไม่เกิน 3', () => {
  assert.deepEqual(lyricsQueries('ปลายทาง', 'Bodyslam - Topic'), ['ปลายทาง Bodyslam', 'ปลายทาง']);
  assert.deepEqual(lyricsQueries('Bodyslam - ปลายทาง (Official MV)', 'GMM'), ['Bodyslam - ปลายทาง', 'Bodyslam', 'ปลายทาง']);
  assert.deepEqual(lyricsQueries('ปลายทาง', 'Bodyslam'), ['ปลายทาง']);
  assert.deepEqual(lyricsQueries('(Official MV)', ''), []);
});

test('findLyrics: คำหลักไม่เจอ → ลองคำสำรองต่อ หยุดที่อันแรกที่เจอ', async () => {
  const urls = [];
  const fetchImpl = async (url) => {
    const q = new URL(url).searchParams.get('q');
    urls.push(q);
    return { ok: true, json: async () => (q === 'ปลายทาง' ? [row({ artistName: 'บอดี้สแลม' })] : []) };
  };
  const got = await findLyrics({ videoId: 'eeeeeeeeee5', title: 'ปลายทาง', channel: 'Bodyslam - Topic', duration: 251 }, fetchImpl);
  assert.equal(got.artist, 'บอดี้สแลม');
  assert.deepEqual(urls, ['ปลายทาง Bodyslam', 'ปลายทาง']);
});

// ---------- เนื้อไม่ตรงท่อน (Man แจ้ง 2026-11-29) ----------
test('lyricsQuery: ชื่อศิลปินที่มีคำว่า Audio/Music ไม่โดนตัด · ตัด OST ท้ายชื่อ', () => {
  // เดิมตัด "Audio" ทิ้ง → ค้นได้วงฝรั่ง "Bedroom" เพลง Nothing Lasts
  assert.equal(lyricsQuery('Bedroom Audio - ไม่บอกเธอ Ost.Hormones (Official MV)', 'CRISPY SOUND OFFICIAL'), 'Bedroom Audio - ไม่บอกเธอ');
  assert.equal(lyricsQuery('Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)', 'Rick Astley'), 'Rick Astley - Never Gonna Give You Up');
  assert.equal(lyricsQuery('คนไม่เอาถ่าน - Big Ass【OFFICIAL MV】', 'GMM GRAMMY OFFICIAL'), 'คนไม่เอาถ่าน - Big Ass');
  assert.equal(lyricsQuery('ปลายทาง Official Audio', 'Bodyslam'), 'ปลายทาง');
});

test('pickLyrics: ชื่อเพลงในผลต้องตรงกับชื่อคลิป ไม่งั้นทิ้ง (กันได้เนื้อคนละเพลง)', () => {
  const want = { title: 'Bedroom Audio - ไม่บอกเธอ', channel: 'CRISPY SOUND OFFICIAL' };
  const wrong = [
    row({ artistName: 'Bedroom', trackName: 'Nothing Lasts', duration: 292 }),
    row({ artistName: 'Bedroom Audio', trackName: 'Bedroom Audio - เพลงไม่รัก', duration: 300 }), // ชื่อศิลปินตรงแต่คนละเพลง
  ];
  assert.equal(pickLyrics(wrong, 315, want), null);
  const right = pickLyrics([...wrong, row({ artistName: 'Bedroom Audio', trackName: 'ไม่บอกเธอ', duration: 300, syncedLyrics: '[00:20.00] ok' })], 315, want);
  assert.equal(right.track, 'ไม่บอกเธอ');
  // ชื่อเพลงในผลมีภาษาอื่นพ่วง ("Khon mai aow tarn : คนไม่เอาถ่าน") ก็ยังนับว่าตรง
  assert.ok(pickLyrics([row({ trackName: 'Khon mai aow tarn : คนไม่เอาถ่าน', artistName: 'BIG ASS' })], 250, { title: 'คนไม่เอาถ่าน - Big Ass', channel: 'GMM' }));
});

test('pickLyrics: หลายเวอร์ชันจับเวลาไม่ตรงกัน → เลือกกลุ่มที่เวลาท่อนแรกตรงกันมากสุด', () => {
  // แพ้ทาง บน LRCLIB: 3 ชุดเริ่ม 19.7 วิ · 2 ชุดเริ่ม 9.9 วิ ความยาวเท่ากัน
  const rows = [
    // ชุดที่เวลาเพี้ยนบังเอิญยาวใกล้คลิปกว่า — แบบเดิมเลือกตามความยาวอย่างเดียวจะได้ชุดนี้
    row({ duration: 212, syncedLyrics: '[00:09.90] early' }),
    row({ duration: 212, syncedLyrics: '[00:09.90] early' }),
    row({ duration: 209, syncedLyrics: '[00:19.69] late' }),
    row({ duration: 208, syncedLyrics: '[00:19.70] late' }),
    row({ duration: 209, syncedLyrics: '[00:19.69] late' }),
  ];
  assert.equal(pickLyrics(rows, 243).synced[0].text, 'late');
});

test('pickLyrics: บอกความยาวของเนื้อที่เลือก ให้หน้าเว็บรู้ว่า MV ยาวกว่ากี่วิ', () => {
  assert.equal(pickLyrics([row({ duration: 209 })], 243).duration, 209);
});
