import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artistFromByline, fetchUpNext, parseClock, parseUpNext } from '../server/ytmusic.js';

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
