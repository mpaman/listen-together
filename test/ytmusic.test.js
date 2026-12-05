import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artistFromByline, BLOCK_MS, fetchUpNext, parseClock, parseUpNext, parseWebMix, resetSourceOrder, TIMEOUT_PAUSE_MS } from '../server/ytmusic.js';

const vid = (s) => s.padEnd(11, 'x');
const row = (id, title, byline, len) => ({
  playlistPanelVideoRenderer: {
    videoId: vid(id),
    title: { runs: [{ text: title }] },
    longBylineText: { runs: [{ text: byline }] },
    lengthText: { runs: [{ text: len }] },
  },
});
// โครง JSON เท่าที่ endpoint ส่งมาจริง (ลองยิง 2026-11-29)
const wrap = (rows) => ({
  contents: { singleColumnMusicWatchNextResultsRenderer: { tabbedRenderer: { watchNextTabbedResultsRenderer: {
    tabs: [{ tabRenderer: { content: { musicQueueRenderer: { content: { playlistPanelRenderer: { contents: rows } } } } } }],
  } } } },
});

test('parseClock: m:ss / h:mm:ss / อ่านไม่ออก', () => {
  assert.equal(parseClock('3:45'), 225);
  assert.equal(parseClock('1:02:03'), 3723);
  assert.equal(parseClock(''), 0);
  assert.equal(parseClock('abc'), 0);
});

test('artistFromByline: เอาท่อนแรกก่อน •', () => {
  assert.equal(artistFromByline('Bedroom Audio • 115M views • 317K likes'), 'Bedroom Audio');
  assert.equal(artistFromByline(''), '');
});

test('parseUpNext: แกะเพลง + ศิลปินเป็น channel · ทิ้งคลิปสั้น/ยาวเกิน · รองรับแถวที่ห่อ wrapper', () => {
  const wrapped = { playlistPanelVideoWrapperRenderer: { primaryRenderer: row('w1', 'สองรัก', 'Zeal • 139M views', '4:01') } };
  const songs = parseUpNext(wrap([
    row('a1', 'แพ้ทาง', 'Labanoon • 480M views', '4:03'),
    row('short', 'teaser', 'X • 1 view', '0:30'),
    row('long', 'รวมเพลง', 'Y • 1 view', '58:00'),
    { automixPreviewVideoRenderer: {} },
    wrapped,
  ]));
  assert.deepEqual(songs.map((s) => [s.videoId, s.title, s.channel, s.sec]), [
    [vid('a1'), 'แพ้ทาง', 'Labanoon', 243],
    [vid('w1'), 'สองรัก', 'Zeal', 241],
  ]);
});

test('parseUpNext: รูปแบบเปลี่ยน/ว่าง → [] ไม่ throw', () => {
  assert.deepEqual(parseUpNext({}), []);
  assert.deepEqual(parseUpNext(null), []);
});

test('fetchUpNext: ส่ง playlist RDAMVM<id> · status ไม่ ok → throw ให้ autofill ถอย', async () => {
  let sent;
  const ok = async (_url, opts) => {
    sent = JSON.parse(opts.body);
    return { ok: true, json: async () => wrap([row('a1', 'แพ้ทาง', 'Labanoon', '4:03')]) };
  };
  const songs = await fetchUpNext(vid('seed'), ok);
  assert.equal(sent.playlistId, `RDAMVM${vid('seed')}`);
  assert.equal(songs.length, 1);
  await assert.rejects(fetchUpNext(vid('seed'), async () => ({ ok: false, status: 400 })), /400/);
  assert.deepEqual(await fetchUpNext('bad id', ok), []);
});

// ---------- แหล่งสำรอง www.youtube.com ----------
const webWrap = (rows) => ({ contents: { twoColumnWatchNextResults: { playlist: { playlist: { contents: rows } } } } });
const webRow = (id, title, channel, len) => ({
  playlistPanelVideoRenderer: { videoId: vid(id), title: { simpleText: title }, shortBylineText: { runs: [{ text: channel }] }, lengthText: { simpleText: len } },
});

test('parseWebMix: แกะ Mix ของ www.youtube.com · ตัด " - Topic" · ทิ้งคลิปสั้น', () => {
  const songs = parseWebMix(webWrap([
    webRow('b1', 'ใจเหลือเหลือ', 'Dr.Fuu - Topic', '4:35'),
    webRow('b2', 'teaser', 'X', '0:20'),
  ]));
  assert.deepEqual(songs.map((s) => [s.videoId, s.title, s.channel, s.sec]), [[vid('b1'), 'ใจเหลือเหลือ', 'Dr.Fuu', 275]]);
  assert.deepEqual(parseWebMix({}), []);
});

test('fetchUpNext: music พัง → ลอง web ต่อ แล้วครั้งหน้าเริ่มที่ web ก่อน', async () => {
  resetSourceOrder();
  const hits = [];
  const fake = async (url) => {
    hits.push(url.includes('music.') ? 'music' : 'web');
    if (url.includes('music.')) throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    return { ok: true, json: async () => webWrap([webRow('b1', 'ใจเหลือเหลือ', 'Dr.Fuu', '4:35')]) };
  };
  const logs = [];
  const first = await fetchUpNext(vid('seed'), fake, (line) => logs.push(line));
  assert.equal(first.length, 1);
  assert.deepEqual(hits, ['music', 'web']);
  assert.match(logs[0], /music: TimeoutError/);
  hits.length = 0;
  await fetchUpNext(vid('seed'), fake);
  assert.deepEqual(hits, ['web']); // ไม่ต้องรอ music timeout ซ้ำ
  resetSourceOrder();
});

test('fetchUpNext: ทุกแหล่งพัง → throw รวมเหตุผลทุกแหล่ง', async () => {
  resetSourceOrder();
  const down = async (url) => ({ ok: false, status: url.includes('music.') ? 403 : 429 });
  await assert.rejects(fetchUpNext(vid('seed'), down), /music 403.*web 429/);
});

test('fetchUpNext: ส่ง User-Agent แบบ browser', async () => {
  resetSourceOrder();
  let ua;
  await fetchUpNext(vid('seed'), async (_u, opts) => {
    ua = opts.headers['user-agent'];
    return { ok: true, json: async () => wrap([row('a1', 'แพ้ทาง', 'Labanoon', '4:03')]) };
  });
  assert.match(ua, /Chrome/);
});

test('fetchUpNext: แหล่งที่ได้ 403 (โดนบล็อก IP) พักไว้ BLOCK_MS ไม่ยิงซ้ำทุกรอบ', async () => {
  resetSourceOrder();
  let calls = 0;
  const blocked = async () => {
    calls += 1;
    return { ok: false, status: 403 };
  };
  const t0 = 1_000_000;
  await assert.rejects(fetchUpNext(vid('seed'), blocked, () => {}, () => t0), /403/);
  assert.equal(calls, 2);
  // ช่วงพัก: ไม่ยิงเลย throw ทันที ให้ autofill ไป Last.fm เลย
  await assert.rejects(fetchUpNext(vid('seed'), blocked, () => {}, () => t0 + 60_000), /พัก/);
  assert.equal(calls, 2);
  // พ้นช่วงพัก → ลองใหม่
  await assert.rejects(fetchUpNext(vid('seed'), blocked, () => {}, () => t0 + BLOCK_MS + 1), /403/);
  assert.equal(calls, 4);
  resetSourceOrder();
});

test('fetchUpNext: 429 ไม่พัก ลองใหม่รอบหน้า', async () => {
  resetSourceOrder();
  let calls = 0;
  const busy = async () => {
    calls += 1;
    return { ok: false, status: 429 };
  };
  await assert.rejects(fetchUpNext(vid('seed'), busy));
  await assert.rejects(fetchUpNext(vid('seed'), busy));
  assert.equal(calls, 4);
  resetSourceOrder();
});

test('fetchUpNext: timeout พักแหล่งนั้น TIMEOUT_PAUSE_MS (สั้นกว่า 403) แล้วลองใหม่', async () => {
  resetSourceOrder();
  let calls = 0;
  const slow = async () => {
    calls += 1;
    throw Object.assign(new Error('aborted'), { name: 'TimeoutError' });
  };
  const t0 = 1_000_000;
  await assert.rejects(fetchUpNext(vid('seed'), slow, () => {}, () => t0), /TimeoutError/);
  assert.equal(calls, 2);
  // ช่วงพัก: ไม่ต้องรอ timeout ซ้ำ
  await assert.rejects(fetchUpNext(vid('seed'), slow, () => {}, () => t0 + 60_000), /พัก/);
  assert.equal(calls, 2);
  await assert.rejects(fetchUpNext(vid('seed'), slow, () => {}, () => t0 + TIMEOUT_PAUSE_MS + 1), /TimeoutError/);
  assert.equal(calls, 4);
  resetSourceOrder();
});
