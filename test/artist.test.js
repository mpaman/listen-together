// หน้าศิลปินกับปกอัลบั้ม: ไม่กินโควตาเมื่อไม่จำเป็น จำผล และถอยเป็นเมื่อโดนบล็อก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artistIdIn, createArtists, parseTopRow } from '../server/artist.js';
import { artOf, createMusicSearch, pickArt } from '../server/ytm-search.js';
import { findArtwork, pickArtwork } from '../public/itunes.js';

const id = (s) => s.padEnd(11, 'x');
const UC = (s) => `UC${s.padEnd(22, 'x')}`;
const ART = 'https://yt3.googleusercontent.com/abc_-1';
const run = (text, browseId) => ({ text, ...(browseId && { navigationEndpoint: { browseEndpoint: { browseId } } }) });
const col = (...runs) => ({ musicResponsiveListItemFlexColumnRenderer: { text: { runs } } });
const thumb = (url) => ({ musicThumbnailRenderer: { thumbnail: { thumbnails: [{ url }] } } });
const topRow = (key) => ({ musicResponsiveListItemRenderer: {
  playlistItemData: { videoId: id(key) }, thumbnail: thumb(`${ART}=w120-h120-l90-rj`), flexColumns: [col(run(key)), col(run('Bodyslam'))],
  fixedColumns: [{ musicResponsiveListItemFixedColumnRenderer: { text: { runs: [{ text: '4:11' }] } } }],
} });
const more = (token) => ({ continuationItemRenderer: { continuationEndpoint: { continuationCommand: { token } } } });
const PLAYLIST = 'VLtop';

// YouTube Music จำลอง: หน้าศิลปินชี้ไปเพลย์ลิสต์ที่มีสองหน้า
function fakeMusic({ pages = [[topRow('a'), topRow('b'), more('t2')], [topRow('b'), topRow('c')]], emptyFirst = false } = {}) {
  const calls = [];
  let empty = emptyFirst;
  const call = async (path, body) => {
    calls.push(body.browseId ?? body.continuation ?? path);
    if (path === 'music/get_queue') return { longBylineText: { runs: [run('GMM', 'MPREb_x'), run('Bodyslam', UC('b'))] } };
    if (body.continuation) return { continuationItems: pages[1] };
    if (body.browseId === PLAYLIST) {
      const contents = empty ? [] : pages[0];
      empty = false;
      return { musicPlaylistShelfRenderer: { contents } };
    }
    return {
      header: { musicImmersiveHeaderRenderer: { title: { runs: [run('bodyslam')] }, thumbnail: thumb(`${ART}=w10-h10`) } },
      contents: { musicShelfRenderer: { title: { runs: [run('Top songs', PLAYLIST)] }, contents: [] } },
    };
  };
  return { call, calls };
}
const noPaid = async () => assert.fail('ห้ามใช้โควตา');
const quiet = () => {};

test('ได้เพลงครบทุกหน้า ไม่ซ้ำ ไม่ใช้โควตา · เปิดซ้ำภายในวันไม่ยิงใหม่', async () => {
  const { call, calls } = fakeMusic();
  let time = 0;
  const artist = createArtists({ call, songs: noPaid, paid: noPaid, now: () => time, log: quiet });
  const [first, second] = await Promise.all([artist({ videoId: id('a'), name: 'Bodyslam' }), artist({ videoId: id('z'), name: 'BODYSLAM' })]);
  assert.deepEqual(first.songs.map((s) => s.title), ['a', 'b', 'c']);
  assert.deepEqual([first.name, first.photo, first.songs[0].sec, first.songs[0].art], ['bodyslam', ART, 251, ART]);
  assert.equal(second, first);
  const used = calls.length;
  time = 23 * 60 * 60 * 1000;
  await artist({ videoId: id('a'), name: 'Bodyslam' });
  assert.equal(calls.length, used);
  time = 25 * 60 * 60 * 1000;
  await artist({ videoId: id('a'), name: 'Bodyslam' });
  assert.ok(calls.length > used);
});

test('รายการว่างมาชั่วคราว ถามซ้ำแล้วได้ครบ', async () => {
  const { call } = fakeMusic({ emptyFirst: true });
  const found = await createArtists({ call, songs: noPaid, paid: noPaid, log: quiet })({ videoId: id('a'), name: 'Bodyslam' });
  assert.equal(found.songs.length, 3);
  assert.equal(found.partial, false);
});

test('โดนบล็อก: ค้นด้วยโควตาครั้งเดียวแล้วจำ เก็บเฉพาะเพลงของคนนั้น · งบหมดได้ null และรอบหน้าลองใหม่', async () => {
  const call = async () => { throw new Error('403'); };
  let spent = 0;
  const paid = async () => { spent += 1; return spent === 1 ? null : [{ videoId: id('a'), title: 'แสงสุดท้าย', channel: 'Bodyslam Official' }, { videoId: id('b'), title: 'อื่น', channel: 'ใครไม่รู้' }]; };
  const artist = createArtists({ call, songs: noPaid, paid, log: quiet });
  const ask = () => artist({ videoId: id('a'), name: 'Bodyslam' });
  assert.equal(await ask(), null);
  assert.deepEqual((await ask()).songs.map((s) => s.videoId), [id('a')]);
  await ask();
  assert.equal(spent, 2);
});

test('เพลงหลายศิลปิน: เลือกคนที่ชื่อตรง ไม่ตรงใครเลยเอาคนแรก', () => {
  const runs = [run('Tilly Birds', UC('t')), run(' & '), run('KLEAR', UC('k')), run('อัลบั้ม', 'MPREb_1')];
  assert.equal(artistIdIn(runs, 'klear'), UC('k'));
  assert.equal(artistIdIn(runs, 'ใคร'), UC('t'));
  assert.equal(artistIdIn([run('ไม่มีลิงก์')], 'x'), null);
  assert.equal(parseTopRow({}), null);
});

test('ปก: รับเฉพาะที่อยู่ของ Google ที่เป็นปกจัตุรัส ภาพจากคลิปไม่นับ', () => {
  const of = (url) => artOf({ thumbnail: thumb(url) });
  assert.equal(of(`${ART}=w544-h544`), ART);
  assert.equal(of('https://i.ytimg.com/vi/x/hqdefault.jpg'), null);
  assert.equal(of('https://evil.example/yt3.googleusercontent.com/a'), null);
  assert.equal(artOf(undefined), null);
});

test('ปกของ MV ยืมจากเพลงเดียวกันเท่านั้น', () => {
  const songs = [{ title: 'Woman (Remix)', channel: 'คนอื่น', art: '1' }, { title: 'Woman Like Me', channel: 'Doja Cat', art: '2' }, { title: 'Woman', channel: 'Doja Cat', art: '3' }];
  assert.equal(pickArt(songs, { title: 'Woman (Official Video)', artist: 'Doja Cat' }), '3');
  assert.equal(pickArt(songs, { title: 'Streets', artist: 'Doja Cat' }), null);
  assert.equal(pickArt(songs, { title: 'Woman', artist: '' }), null);
  assert.equal(pickArt(songs, { title: 'Woman', artist: 'Doja Cat (somebody cover)' }), null);
});

test('เพลงที่ไม่มีปกก็จำไว้ ไม่ถามซ้ำทุกครั้งที่เล่น', async () => {
  let calls = 0;
  const music = createMusicSearch({ call: async () => { calls += 1; return {}; } });
  const song = { videoId: id('m'), title: 'A', artist: 'B' };
  assert.equal(await music.cover(song), null);
  assert.equal(await music.cover(song), null);
  assert.equal(calls, 2);
});

test('iTunes: ปกของเพลงและศิลปินที่ตรงเท่านั้น ชื่อศิลปินคนละภาษาใช้ได้ เพลงคนอื่นร้องไม่ใช้ปกต้นฉบับ', async () => {
  const base = 'https://is1-ssl.mzstatic.com/image/thumb/Music/v4/a/b.jpg';
  const hit = (trackName, artistName, n = base) => ({ trackName, artistName, artworkUrl100: `${n}/100x100bb.jpg` });
  const rows = [hit('Woman (Live)', 'Doja Cat', `${base}1`), hit('Woman', 'ใครก็ไม่รู้ X', `${base}2`), hit('Woman', 'Doja Cat'), hit('ฮักเด้อ', 'Maithai Huajaisil', `${base}3`)];
  assert.equal(pickArtwork(rows, { title: 'Woman (Official Video)', artist: 'Doja Cat' }), base);
  assert.equal(pickArtwork(rows, { title: 'Woman (Live)', artist: 'Doja Cat' }), `${base}1`);
  assert.equal(pickArtwork(rows, { title: 'ฮักเด้อ', artist: 'ไหมไทย หัวใจศิลป์' }), `${base}3`);
  for (const miss of [{ title: 'Streets', artist: 'Doja Cat' }, { title: 'Woman', artist: 'Adele' }, { title: 'Woman', artist: 'Doja Cat (x cover)' }]) {
    assert.equal(pickArtwork(rows.filter((x) => !x.artistName.includes('ใคร')), miss), null, JSON.stringify(miss));
  }
  assert.equal(pickArtwork([{ trackName: 'Woman', artistName: 'Doja Cat', artworkUrl100: 'https://evil.example/100x100bb.jpg' }], { title: 'Woman', artist: 'Doja Cat' }), null);
  let asked = '';
  assert.equal(await findArtwork({ title: 'Woman (feat. X)', artist: 'Doja Cat' }, async (url) => { asked = url; return { ok: true, json: async () => ({ results: rows }) }; }), base);
  assert.match(asked, /term=Doja\+Cat\+Woman&/);
  await assert.rejects(findArtwork({ title: 'a', artist: 'b' }, async () => ({ ok: false, status: 403 })));
});
