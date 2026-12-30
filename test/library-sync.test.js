import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeState, createLibrarySync, uniqueSongs } from '../public/library-sync.js';

const song = (n, extra = {}) => ({ videoId: String(n).repeat(11), title: 'เพลง ' + n, channel: 'ช่อง', ...extra });
const lib = (changes = {}) => ({ liked: [], lists: [], history: [], resume: null, ...changes });
const state = (library, prefs = {}) => ({ library: lib(library), prefs });
const ids = items => items.map(x => x.videoId[0]).join('');

test('สองเครื่องกดถูกใจคนละเพลง ได้ครบทั้งคู่', () => {
  const base = state({ liked: [song(1)] });
  const out = mergeState(base, state({ liked: [song(2), song(1)] }), state({ liked: [song(3), song(1)] }));
  assert.deepEqual(new Set(ids(out.library.liked)), new Set('123'));
});

test('เพลงที่เอาออกจากเครื่องหนึ่งไม่เด้งกลับมาจากอีกเครื่อง', () => {
  const base = state({ liked: [song(1), song(2)] });
  assert.equal(ids(mergeState(base, state({ liked: [song(2)] }), base).library.liked), '2');
  assert.equal(ids(mergeState(base, base, state({ liked: [song(2)] })).library.liked), '2');
});

test('ล็อกอินครั้งแรกรวมคลังในเครื่องเข้าบัญชี และฟังต่อจากของบัญชี', () => {
  const resume = n => ({ queue: [song(n)], index: 0, position: n });
  const out = mergeState(null, state({ liked: [song(1)], resume: resume(1) }, { a: 'เครื่อง', b: 'x' }),
    state({ liked: [song(2)], resume: resume(2) }, { a: 'บัญชี' }));
  assert.deepEqual(new Set(ids(out.library.liked)), new Set('12'));
  assert.equal(out.library.resume.position, 2);
  assert.deepEqual(out.prefs, { a: 'บัญชี', b: 'x' });
});

test('เพลย์ลิสต์ชื่อเดียวกันรวมเพลง ลบแล้วไม่กลับ เว้นแต่อีกเครื่องเพิ่งแก้', () => {
  const list = (name, ...items) => ({ name, items });
  const base = state({ lists: [list('เช้า', song(1)), list('เย็น', song(2))] });
  const local = state({ lists: [list('เช้า', song(1), song(3)), list('เย็น', song(2))] });
  const remote = state({ lists: [list('เช้า', song(1), song(4))] });
  const out = mergeState(base, local, remote).library.lists;
  assert.deepEqual(out.map(x => x.name), ['เช้า']);
  assert.deepEqual(new Set(ids(out[0].items)), new Set('134'));
  const edited = mergeState(base, state({ lists: [base.library.lists[0], list('เย็น', song(2), song(5))] }), remote).library.lists;
  assert.equal(ids(edited.find(x => x.name === 'เย็น').items), '25');
});

test('จัดลำดับเพลย์ลิสต์เครื่องเดียวแล้วใช้ลำดับใหม่', () => {
  const lists = (...n) => state({ lists: [{ name: 'a', items: n.map(x => song(x)) }] });
  assert.equal(ids(mergeState(lists(1, 2, 3), lists(1, 2, 3), lists(3, 1, 2)).library.lists[0].items), '312');
  assert.equal(ids(mergeState(lists(1, 2, 3), lists(2, 1, 3), lists(1, 2, 3)).library.lists[0].items), '213');
});

test('ประวัติรวมตามเวลา ไม่ซ้ำ และไม่เกิน 500', () => {
  const at = (n, time) => song(n, { at: time });
  const out = mergeState(null, state({ history: [at(1, 30), at(2, 10)] }), state({ history: [at(3, 20), at(2, 10)] }));
  assert.equal(ids(out.library.history), '132');
  const many = Array.from({ length: 500 }, (_, i) => ({ ...at(1, i + 100), videoId: String(i).padStart(11, 'x') }));
  assert.equal(mergeState(null, state({ history: many }), state({ history: [at(2, 1)] })).library.history.length, 500);
});

// เซิร์ฟเวอร์จำลองที่เรียงคีย์ใหม่แบบ jsonb และปฏิเสธรุ่นเก่า
function backend() {
  let row = { revision: 0, library: null, prefs: {} };
  const log = [];
  const flip = value => Array.isArray(value) ? value.map(flip) : value && typeof value === 'object'
    ? Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, flip(v)])) : value;
  return {
    log, get row() { return row; },
    async request(method, body) {
      log.push(method);
      if (method === 'GET') return structuredClone(flip(row));
      if (body.revision !== row.revision) throw Object.assign(new Error('ชน'), { status: 409 });
      row = structuredClone({ revision: row.revision + 1, library: body.library, prefs: body.prefs });
      return { revision: row.revision };
    },
  };
}

function device(server, library = {}, request = server.request) {
  const box = { now: state(library), states: [] };
  box.sync = createLibrarySync({
    request, delay: 0, retry: 1e6, read: () => structuredClone(box.now),
    apply: next => { box.now = next; }, onState: s => box.states.push(s),
  });
  return box;
}

test('สองเครื่องเริ่มพร้อมกัน ชนรุ่นแล้วรวมเอง ไม่มีเพลงหาย', async () => {
  const server = backend();
  const a = device(server, { liked: [song(1)] });
  const b = device(server, { liked: [song(2)] });
  await Promise.all([a.sync.run(), b.sync.run()]);
  assert.deepEqual(new Set(ids(server.row.library.liked)), new Set('12'));
  assert.equal(b.states.at(-1), 'saved');
});

test('เปิดค้างไว้แล้วกลับมาดู ได้ของที่อีกเครื่องเพิ่งบันทึก โดยของที่แก้ในเครื่องนี้ไม่หาย', async () => {
  const server = backend();
  const phone = device(server);
  const computer = device(server);
  await phone.sync.run();
  await computer.sync.run();
  phone.now.library.liked = [song(1)];
  await phone.sync.run();
  await computer.sync.run();
  assert.equal(ids(computer.now.library.liked), '', 'รันปกติไม่ถามบัญชีซ้ำ');
  computer.now.library.liked = [song(2)];
  await Promise.all([computer.sync.run(), computer.sync.refresh()]);
  assert.deepEqual(new Set(ids(computer.now.library.liked)), new Set('12'));
  await phone.sync.refresh();
  assert.deepEqual(new Set(ids(phone.now.library.liked)), new Set('12'));
  assert.ok(phone.sync.clean() && computer.sync.clean());
});

test('ไม่มีอะไรเปลี่ยน = ไม่เขียนฐานซ้ำ แม้ฐานเรียงคีย์ต่างกัน', async () => {
  const server = backend();
  const a = device(server, { liked: [song(1)] });
  await a.sync.run();
  await a.sync.run();
  const again = device(server);
  await again.sync.run();
  assert.equal(server.log.filter(x => x === 'PUT').length, 1);
  assert.equal(ids(again.now.library.liked), '1');
});

test('เน็ตหลุดเก็บในเครื่องไว้ก่อน แล้วส่งได้เมื่อกลับมา', async () => {
  const server = backend();
  let offline = true;
  const a = device(server, { liked: [song(1)] }, (...args) => offline ? Promise.reject(new Error('หลุด')) : server.request(...args));
  await a.sync.run();
  assert.equal(a.states.at(-1), 'error');
  assert.equal(a.sync.clean(), false);
  offline = false;
  await a.sync.run();
  assert.equal(ids(server.row.library.liked), '1');
  assert.equal(a.sync.clean(), true);
});

test('แก้ระหว่างกำลังส่ง ของใหม่ต้องถูกส่งตามไป', async () => {
  const server = backend();
  let once = true;
  const a = device(server, { liked: [song(1)] }, async (method, body) => {
    if (method === 'PUT' && once) { once = false; a.now.library.liked.unshift(song(2)); }
    return server.request(method, body);
  });
  await a.sync.run();
  assert.equal(ids(server.row.library.liked), '21');
});

test('แก้คลังก้อนเดิมหลังบันทึกแล้ว ยังส่งขึ้นบัญชี และไม่หายเมื่อเปิดใหม่', async () => {
  // หน้าเว็บแก้ data ตัวเดิมตรง ๆ ถ้าสำเนาซิงก์ชี้ก้อนเดียวกันจะมองไม่เห็นการแก้
  const data = { liked: [], lists: [], history: [], resume: null };
  const account = { revision: 0, library: null, prefs: {} };
  let stored = null;
  const request = async (method, body) => {
    if (method === 'GET') return structuredClone(account);
    Object.assign(account, structuredClone(body), { revision: account.revision + 1 });
    return { revision: account.revision };
  };
  const sync = createLibrarySync({ request, read: () => ({ library: data, prefs: {} }), apply() {}, onBase: base => { stored = base; } });

  data.lists.push({ name: 'เช้า', items: [] });
  await sync.run();
  data.lists.push({ name: 'เย็น', items: [] });
  assert.equal(sync.clean(), false);
  assert.deepEqual(stored.library.lists.map(list => list.name), ['เช้า']);
  await sync.run();
  data.lists[0].items.push({ videoId: 'aaaaaaaaaaa', title: 'เพลงเอ', channel: '' });
  await sync.run();

  assert.deepEqual(account.library.lists.map(list => [list.name, list.items.length]), [['เช้า', 1], ['เย็น', 0]]);
});

test('แก้ระหว่างที่กำลังส่ง ไม่ถูกนับว่าบันทึกแล้ว', async () => {
  const data = { liked: [], lists: [{ name: 'เช้า', items: [] }], history: [], resume: null };
  const request = async method => {
    if (method === 'GET') return { revision: 0, library: null, prefs: {} };
    data.lists.push({ name: 'เพิ่มระหว่างส่ง', items: [] });
    return { revision: 1 };
  };
  const sync = createLibrarySync({ request, read: () => ({ library: data, prefs: {} }), apply() {} });
  await sync.run();
  assert.equal(sync.clean(), false);
});

test('ฟังเพลงเดิมอีกครั้ง: ย้ายขึ้นบนสุดพร้อมเวลาใหม่', () => {
  const songs = [song(1, { at: 9 }), song(2, { at: 8 }), song(1, { at: 7 }), song(3, { at: 6 }), song(2, { at: 5 })];
  assert.deepEqual(uniqueSongs(songs).map(x => [x.videoId[0], x.at]), [['1', 9], ['2', 8], ['3', 6]]);
});

test('ฟังล่าสุดเก็บเพลงละหนึ่งรายการ ใช้เวลาที่ฟังล่าสุด', () => {
  const heard = (videoId, at) => ({ videoId, title: videoId, channel: '', at });
  const remote = { library: { liked: [], lists: [], history: [heard('a', 5), heard('b', 4), heard('a', 3)], resume: null }, prefs: {} };
  const local = { library: { liked: [], lists: [], history: [heard('b', 9), heard('a', 1)], resume: null }, prefs: {} };
  const { history } = mergeState(null, local, remote).library;
  assert.deepEqual(history.map(x => [x.videoId, x.at]), [['b', 9], ['a', 5]]);
});
