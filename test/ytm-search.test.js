// ค้นเพลงจาก YouTube Music: แกะผล รวมแท็บเพลงกับวิดีโอ และพักแหล่งเมื่อโดนบล็อก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMusicSearch, mergeResults, parseSearch, parseTerms, pickMv } from '../server/ytm-search.js';
import { callMusic, fetchUpNext, resetSourceOrder } from '../server/ytmusic.js';

const id = (s) => s.padEnd(11, 'x');
const col = (text) => ({ musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text }] } } });
const row = (videoId, title, sub) => ({ musicResponsiveListItemRenderer: { playlistItemData: { videoId }, flexColumns: [col(title), col(sub)] } });
const page = (...rows) => ({ contents: { tabbedSearchResultsRenderer: { tabs: [{ tabRenderer: { content: { sectionListRenderer: { contents: [{ musicShelfRenderer: { contents: rows } }] } } } }] } } });

test('parseSearch: ได้ชื่อ ศิลปิน ความยาว · แถวที่ไม่มีความยาวหรือรหัสผิดถูกทิ้ง', () => {
  const songs = parseSearch(page(row(id('a'), 'ปลายทาง', 'Bodyslam • Dharmajāti • 4:11'), row('bad', 'x', 'y • 3:00'), row(id('b'), 'ศิลปิน', 'Artist')));
  assert.deepEqual(songs, [{ videoId: id('a'), title: 'ปลายทาง', channel: 'Bodyslam', thumb: `https://i.ytimg.com/vi/${id('a')}/mqdefault.jpg`, sec: 251 }]);
  assert.deepEqual(parseSearch({}), []);
});

test('mergeResults: เพลงมาก่อนวิดีโอ ไม่ซ้ำ ตัดคาราโอเกะ เว้นแต่ค้นหาคาราโอเกะเอง', () => {
  const songs = [{ videoId: id('a'), title: 'A' }];
  const videos = [{ videoId: id('a'), title: 'A' }, { videoId: id('b'), title: 'A คาราโอเกะ' }, { videoId: id('c'), title: 'A live' }];
  assert.deepEqual(mergeResults(songs, videos, 'A').map((s) => s.videoId), [id('a'), id('c')]);
  assert.equal(mergeResults(songs, videos, 'A คาราโอเกะ').length, 3);
});

test('ผลค้นบอกได้ว่าคลิปไหนเป็น MV และ MV มาก่อนวิดีโอทั่วไป', () => {
  const mvRow = row(id('m'), 'A', 'B • 3:00');
  mvRow.musicResponsiveListItemRenderer.flexColumns[0].musicResponsiveListItemFlexColumnRenderer.text.runs[0].navigationEndpoint = {
    watchEndpoint: { watchEndpointMusicSupportedConfigs: { watchEndpointMusicConfig: { musicVideoType: 'MUSIC_VIDEO_TYPE_OMV' } } },
  };
  const videos = parseSearch(page(row(id('u'), 'A แฟนถ่าย', 'C • 3:00'), mvRow));
  assert.deepEqual(videos.map((v) => Boolean(v.mv)), [false, true]);
  assert.deepEqual(mergeResults([], videos, 'A').map((v) => v.videoId), [id('m'), id('u')]);
});

test('หา MV ของเพลง: ต้องตรงทั้งชื่อและศิลปิน ไม่ตรงคือไม่มี', () => {
  const videos = [
    { videoId: '1', title: 'วาดไว้ (recall)', channel: 'BOWKYLION', mv: true },
    { videoId: '2', title: 'ลงใจ (cover)', channel: 'แฟนเพลง', mv: true },
    { videoId: '3', title: 'BOWKYLION - ลงใจ', channel: 'What The Duck', mv: true },
    { videoId: '4', title: 'คิดถึงแต่', channel: 'BOWKYLION' },
  ];
  const find = (title, artist = 'BOWKYLION') => pickMv(videos, { title, artist })?.videoId ?? null;
  assert.equal(find('ลงใจ (longjai)'), '3');
  assert.equal(find('วาดไว้'), '1');
  assert.equal(find('คิดถึงแต่'), null);
  assert.equal(find('ลงใจ', ''), null);
});

test('ค้นคำเดิมไม่ยิงซ้ำ · แท็บวิดีโอพังยังได้เพลง', async () => {
  let calls = 0;
  const call = async (_path, { params }) => {
    calls += 1;
    if (calls % 2 === 0) throw new Error('วิดีโอพัง');
    assert.ok(params);
    return page(row(id('a'), 'A', 'B • C • 3:00'));
  };
  const music = createMusicSearch({ call });
  assert.equal((await music.songs('A')).length, 1);
  assert.equal((await music.songs('a')).length, 1);
  assert.equal(calls, 2);
});

test('parseTerms: รวมคำที่เน้นกับไม่เน้นเป็นคำเดียว', () => {
  const json = { contents: [{ searchSuggestionsSectionRenderer: { contents: [{ searchSuggestionRenderer: { suggestion: { runs: [{ text: 'ปลาย' }, { text: 'ทาง' }] } } }] } }] };
  assert.deepEqual(parseTerms(json), ['ปลายทาง']);
  assert.deepEqual(parseTerms(null), []);
});

test('โดน 403 ตอนค้น → พักทั้ง YouTube Music คิวเพลงถัดไปไม่ไปรอ 403 ซ้ำ', async () => {
  resetSourceOrder();
  const urls = [];
  const blocked = async (url) => { urls.push(url); return { ok: false, status: 403 }; };
  await assert.rejects(callMusic('search', { query: 'x' }, blocked), /403/);
  await assert.rejects(callMusic('search', { query: 'x' }, blocked), /พักอยู่/);
  await assert.rejects(fetchUpNext(id('a'), blocked));
  assert.equal(urls.filter((url) => url.includes('music.youtube')).length, 1);
  resetSourceOrder();
});
