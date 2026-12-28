// ส่วนที่คำนวณล้วนของหน้าฟังคนเดียวและหน้าแรก
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addHeard, addSkip, heardOnly } from '../public/heard.js';
import { mergeState } from '../public/library-sync.js';
import { nearestSize } from '../public/mv-size.js';
import { cleanLook, randomLook } from '../public/people-catalog.js';
import { DOES, isRoomId, normalizeRoomId, suggestRoomName, WHO } from '../public/room-name.js';
import { countArtists, topArtists } from '../public/taste-import.js';
import { cleanLibrary } from '../server/library.js';
import { restoreSolo } from '../server/solo.js';

const song = (key) => ({ videoId: key.padEnd(11, 'x'), title: key, channel: 'c' });
const read = (file) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8');

test('ชื่อห้องสุ่มทุกคู่ใช้ได้จริงและไม่ถูกตัด', () => {
  for (const who of WHO) for (const does of DOES) {
    assert.equal(normalizeRoomId(who + does), who + does);
    assert.ok(isRoomId(who + does), who + does);
  }
  assert.ok(isRoomId(suggestRoomName()));
});

test('ตัวละครที่สุ่มให้คนเข้าเว็บครั้งแรกผ่านตัวกรองของ server โดยไม่ถูกแก้', () => {
  for (let i = 0; i < 50; i += 1) {
    const look = randomLook();
    assert.deepEqual(cleanLook(look), look);
  }
});

test('ออกจากหน้ากำลังเล่นแล้วจอ MV ซ่อนเสมอ ไม่เหลือจอเล็กหรือช่องว่างบนแผงคิว', () => {
  const rule = read('player.css').match(/^body:not\(\[data-page='play'\]\) \.screen:not\(\.is-full\):not\(\.is-on-stage\) \{([^}]*)\}/m);
  assert.match(rule[1], /opacity: 0;/);
  assert.match(rule[1], /pointer-events: none;/);
  assert.doesNotMatch(rule[1], /display: none|visibility: hidden/); // ตัวเล่นต้องยังอยู่ ไม่งั้นเพลงอาจหยุด
  assert.doesNotMatch(read('index.html') + read('shell.css'), /mini-slot/);
});

test('ฟังซ้ำนับเพิ่มและขึ้นบนสุด · ข้ามนับแยก · เลิกถูกใจไม่เกี่ยว', () => {
  let history = addHeard([song('b'), { ...song('a'), at: 1, plays: 2 }], song('a'), 9);
  assert.deepEqual(history.map((x) => [x.title, x.plays]), [['a', 3], ['b', undefined]]);
  history = addSkip(history, song('a'), 20);
  assert.deepEqual([history[0].plays, history[0].at], [4, 9]);
  assert.equal(addHeard(history, song('a'), 10)[0].skips, 1);
  assert.equal(addHeard([], song('n'), 1)[0].plays, 1);
  const saved = cleanLibrary({ liked: [], lists: [], history, resume: null });
  assert.equal(saved.history[0].skips, 1);
});

test('ฟังล่าสุดไม่มีเพลงที่กดข้ามโดยยังไม่ได้ฟัง · เคยฟังแล้วข้ามรอบนี้ยังอยู่ที่เดิม', () => {
  const heard = addHeard(addHeard([], song('a'), 1), song('b'), 2);
  const history = addSkip(addSkip(heard, song('new'), 3), song('a'), 4);
  assert.deepEqual(heardOnly(history).map((x) => x.title), ['b', 'a']);
  assert.equal(history.find((x) => x.title === 'new').skips, 1);
  assert.deepEqual(heardOnly(addHeard(history, song('new'), 5)).map((x) => x.title), ['new', 'b', 'a']);
  assert.equal(heardOnly([song('old')]).length, 1);
});

test('รสนิยมจากแอปอื่น: เครื่องที่เพิ่งนำเข้าชนะ เครื่องอื่นได้ตามบัญชี', () => {
  const lib = (outside) => ({ library: { liked: [], lists: [], history: [], resume: null, ...(outside && { outside }) }, prefs: {} });
  const a = [{ name: 'A', plays: 1 }];
  const b = [{ name: 'B', plays: 1 }];
  assert.deepEqual(mergeState(lib(a), lib(b), lib(a)).library.outside, b);
  assert.deepEqual(mergeState(lib(a), lib(a), lib(b)).library.outside, b);
  assert.deepEqual(mergeState(null, lib(a), lib()).library.outside, a);
  assert.equal('outside' in mergeState(lib(), lib(), lib()).library, false);
});

test('อ่านไฟล์ Spotify, YouTube Takeout และ CSV', () => {
  const spotify = JSON.stringify([{ artistName: 'Bodyslam', msPlayed: 200000 }, { artistName: 'ข้าม', msPlayed: 900 }, { ms_played: 90000, master_metadata_album_artist_name: 'Bodyslam' }]);
  const takeout = JSON.stringify([{ header: 'YouTube Music', subtitles: [{ name: 'Tilly Birds - Topic' }] }, { header: 'YouTube', subtitles: [{ name: 'ช่องทำอาหาร' }] }]);
  const counts = countArtists(spotify);
  countArtists(takeout, counts);
  countArtists('\uFEFF"Track","Artist Name(s)"\r\n"a, b","NewJeans;X"\r\n', counts);
  assert.deepEqual(topArtists(counts), [{ name: 'Bodyslam', plays: 2 }, { name: 'Tilly Birds', plays: 1 }, { name: 'NewJeans', plays: 1 }]);
  assert.equal(countArtists('ไม่ใช่ไฟล์เพลง').size, 0);
});

test('ขนาดจอที่เคยลากไว้ปัดเข้าขนาดในเมนู', () => {
  assert.deepEqual([0.35, 0.7, 0.95].map(nearestSize), [0.5, 0.75, 1]);
});

test('หน้าฟังเพลงไม่โหลด three.js ตั้งแต่แรก และทุก id ที่เรียกมีจริง', () => {
  const seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const [, from] of read(file).matchAll(/^\s*(?:import|export)\s[^;]*?from\s*'([^']+)'/gm)) {
      assert.ok(!from.startsWith('three'), `${file} ดึง ${from}`);
      walk(from.replace('./', ''));
    }
  };
  walk('app.js');
  const html = read('index.html');
  for (const file of ['app.js', 'ui.js', 'library.js', 'library-panel.js']) {
    for (const [, id] of read(file).matchAll(/\$\('([\w-]+)'\)/g)) {
      if (id.startsWith('host-toggle')) continue; // ปุ่มที่ปิดไว้
      assert.ok(html.includes(`id="${id}"`), `${file}: #${id}`);
    }
  }
  for (const n of '1234567890') assert.ok(html.includes(`data-num="${n}"`));
});

test('คิวฟังต่อจำว่าเพลงไหนเป็นเพลงใหม่ หลังเก็บลงคลังแล้วเปิดใหม่', () => {
  const resume = { queue: [song('a'), { ...song('b'), auto: true, why: 'new' }], index: 0, position: 0, mode: 'similar' };
  const saved = cleanLibrary({ liked: [], lists: [], history: [], resume }).resume;
  const { queue } = restoreSolo(saved, 0);
  assert.deepEqual([queue[0].why, queue[1].auto, queue[1].why], [undefined, true, 'new']);
});

test('ซิงก์สองเครื่อง: จำนวนฟังและข้ามไม่หาย', () => {
  const lib = (entry) => ({ library: { liked: [], lists: [], history: [{ ...song('a'), ...entry }], resume: null }, prefs: {} });
  const [merged] = mergeState(null, lib({ at: 5, plays: 2, skips: 1 }), lib({ at: 9, plays: 1 })).library.history;
  assert.deepEqual([merged.at, merged.plays, merged.skips], [9, 2, 1]);
  const [tied] = mergeState(null, lib({ at: 5, plays: 1, skips: 1 }), lib({ at: 5, plays: 1 })).library.history;
  assert.equal(tied.skips, 1);
});

test('เวทีไม่ล้นไปใต้แผงคิว และชื่อเพลงไม่ถูกปุ่มสลับเบียดที่จอแคบ', () => {
  const css = read('player.css');
  assert.match(css, /body\[data-page='play'\] \.stage \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
  const narrow = css.slice(css.indexOf('(max-width: 1080px) and (min-width: 701px)'), css.indexOf('/* แถบลอยบนคอม'));
  assert.match(narrow, /\.now-row \{ flex-wrap: wrap; \}/);
  assert.match(narrow, /\.view-switch \{ order: 3; \}/);
});

test('ไอคอนทุกตัวที่หน้าเว็บเรียกมีจริง และมาจากชุดเดียวกัน', () => {
  const html = read('index.html');
  const symbols = new Map([...html.matchAll(/<symbol id="i-([\w-]+)" viewBox="([^"]+)"/g)].map((m) => [m[1], m[2]]));
  for (const [, id] of html.matchAll(/<use href="#i-([\w-]+)"/g)) assert.ok(symbols.has(id), id);
  for (const [id, box] of symbols) if (!['slide-left', 'slide-right', 'floor-sit', 'more'].includes(id)) assert.equal(box, '0 0 256 256', id);
  for (const id of ['home', 'search', 'heart', 'clock', 'library', 'users', 'disc']) assert.match(html, new RegExp(`id="i-${id}"[^>]*><g style="display:var\\(--icon-off`), id);
});

test('หุบแผงต้องลื่น: ห้ามใส่ transition ให้ตัวแปร CSS เพราะทำให้คิดสไตล์ทั้งหน้าใหม่ทุกเฟรม', () => {
  for (const file of ['style.css', 'shell.css', 'player.css', 'library.css', 'account.css']) {
    for (const [, value] of read(file).matchAll(/transition:([^;}]*)/g)) assert.doesNotMatch(value, /(?:^|,)\s*--/, `${file}: ${value}`);
  }
});

test('เลื่อนหน้าต้องลื่น: ขอบจางไม่สืบทอดไปถึงลูก และการ์ดหน้าแรกที่อยู่นอกจอไม่ถูกวาด', () => {
  const css = read('shell.css');
  for (const name of ['--ft', '--fb']) assert.match(css, new RegExp(`@property ${name} \\{[^}]*inherits: false`));
  assert.match(css, /\.tile, \.plain-row \{[^}]*content-visibility: auto/);
  assert.doesNotMatch(css.match(/\.tile-btn \{[^}]*\}/)[0], /backdrop-filter/);
});
