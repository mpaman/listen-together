// คำค้นล่าสุด: เก็บในเครื่องแยกตามบัญชี คนที่ไม่ล็อกอินไม่ถูกจด
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { addTerm, createRecentTerms, createTermStore, TERMS_MAX } from '../public/recent-terms.js';

function fakeStorage(start = {}) {
  const kept = new Map(Object.entries(start));
  return {
    kept,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => kept.set(key, value),
    removeItem: (key) => kept.delete(key),
  };
}

test('คำใหม่ขึ้นบนสุด ค้นซ้ำไม่เกิดสองแถว และเก็บไม่เกินจำนวนที่ตั้งไว้', () => {
  assert.deepEqual(addTerm(['bnk48', 'scrubb'], '  Scrubb '), ['Scrubb', 'bnk48']);
  assert.deepEqual(addTerm(['a'], '   '), ['a']);
  const many = Array.from({ length: TERMS_MAX }, (_, i) => `คำ${i}`);
  const next = addTerm(many, 'ใหม่');
  assert.equal(next.length, TERMS_MAX);
  assert.equal(next[0], 'ใหม่');
  assert.ok(!next.includes(many.at(-1)));
});

test('แต่ละบัญชีเห็นเฉพาะคำค้นของตัวเอง และเปิดใหม่ยังอยู่', () => {
  const storage = fakeStorage();
  const first = createTermStore(storage);
  first.open('aaa');
  first.set(addTerm(first.list(), 'เพลงของ a'));
  first.open('bbb');
  assert.deepEqual(first.list(), []);
  first.set(['เพลงของ b']);
  const again = createTermStore(storage);
  again.open('aaa');
  assert.deepEqual(again.list(), ['เพลงของ a']);
});

test('ไม่ล็อกอิน: ไม่จดและไม่เขียนลงเครื่อง', () => {
  const storage = fakeStorage();
  const store = createTermStore(storage);
  store.set(['ความลับ']);
  assert.deepEqual(store.list(), []);
  store.open('aaa');
  store.set(['x']);
  store.open(null);
  store.set(['ความลับ']);
  assert.deepEqual(store.list(), []);
  assert.ok(![...storage.kept.values()].join().includes('ความลับ'));
});

test('ออกจากระบบแล้วลบจากเครื่อง · ออกไม่สำเร็จได้ของเดิมกลับ', () => {
  const storage = fakeStorage();
  const store = createTermStore(storage);
  store.open('aaa');
  store.set(['scrubb']);
  store.leave();
  assert.equal(storage.kept.size, 0);
  store.stay();
  assert.deepEqual(store.list(), ['scrubb']);
  assert.equal(storage.kept.size, 1);
});

test('ข้อมูลในเครื่องเสียหรือเก็บไม่ได้ ต้องไม่ทำให้ค้นหาพัง', () => {
  const broken = createTermStore(fakeStorage({ 'chok.terms.v1:aaa': '{เสีย' }));
  broken.open('aaa');
  assert.deepEqual(broken.list(), []);
  const odd = createTermStore(fakeStorage({ 'chok.terms.v1:aaa': '["ok",5,null,""]' }));
  odd.open('aaa');
  assert.deepEqual(odd.list(), ['ok']);
  const full = createTermStore({ getItem: () => null, setItem() { throw new Error('เต็ม'); }, removeItem() {} });
  full.open('aaa');
  full.set(['ใช้ได้รอบนี้']);
  assert.deepEqual(full.list(), ['ใช้ได้รอบนี้']);
});

// ---------- ส่วนที่วาดบนหน้าจอ ----------
class FakeNode {
  constructor(tag) { Object.assign(this, { tag, children: [], attrs: {}, on: {}, hidden: false, className: '', textContent: '' }); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attrs[name] = value; }
  hasAttribute(name) { return name in this.attrs; }
  addEventListener(type, run) { this.on[type] = run; }
  click() { this.on.click(); }
  focus() { document.focused = this; }
  get lastElementChild() { return this.children.at(-1) ?? null; }
  querySelector(selector) {
    for (const child of this.children) {
      const found = child.className?.split(' ').includes(selector.slice(1)) ? child : child.querySelector?.(selector);
      if (found) return found;
    }
    return null;
  }
}

const REAL = { document: globalThis.document, storage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage') };
afterEach(() => {
  globalThis.document = REAL.document;
  if (REAL.storage) Object.defineProperty(globalThis, 'localStorage', REAL.storage);
});

function screen({ keys = false } = {}) {
  const nodes = Object.fromEntries(['recent-terms', 'recent-list', 'recent-clear', 'search-input'].map((id) => [id, new FakeNode('div')]));
  const storage = fakeStorage();
  globalThis.document = {
    documentElement: new FakeNode('html'), focused: null,
    getElementById: (id) => nodes[id], createElement: (tag) => new FakeNode(tag), createElementNS: (_ns, tag) => new FakeNode(tag),
  };
  if (keys) document.documentElement.setAttribute('data-keys', '');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  const said = [];
  const recent = createRecentTerms({ pick: (term) => said.push(['pick', term]), undo: (text, back) => said.push([text, back]) });
  const rows = () => nodes['recent-list'].children;
  const terms = () => rows().map((row) => row.children[0].children[1].textContent);
  return { nodes, storage, said, recent, rows, terms };
}

test('หน้าค้นหา: ยังไม่มีคำค้นไม่เห็นหัวข้อ ค้นแล้วขึ้นรายการ แตะคำ = ค้นซ้ำ', () => {
  const { nodes, said, recent, rows, terms } = screen();
  recent.open('aaa');
  assert.equal(nodes['recent-terms'].hidden, true);
  recent.add('scrubb');
  recent.add('bnk48');
  assert.equal(nodes['recent-terms'].hidden, false);
  assert.deepEqual(terms(), ['bnk48', 'scrubb']);
  rows()[1].children[0].click();
  assert.deepEqual(said, [['pick', 'scrubb']]);
});

test('เอาออกทีละคำและล้างทั้งหมด เอากลับมาได้', () => {
  const { nodes, storage, said, recent, rows, terms } = screen();
  recent.open('aaa');
  for (const term of ['ก', 'ข', 'ค']) recent.add(term);
  rows()[1].children[1].click();
  assert.deepEqual(terms(), ['ค', 'ก']);
  said.at(-1)[1]();
  assert.deepEqual(terms(), ['ค', 'ข', 'ก']);
  nodes['recent-clear'].click();
  assert.equal(nodes['recent-terms'].hidden, true);
  assert.equal(storage.kept.size, 0);
  said.at(-1)[1]();
  assert.deepEqual(terms(), ['ค', 'ข', 'ก']);
});

test('เอาออกแล้วโฟกัสไม่หลุดเมื่อใช้คีย์บอร์ด แต่แตะบนมือถือต้องไม่เปิดแป้นพิมพ์', () => {
  const byKeys = screen({ keys: true });
  byKeys.recent.open('aaa');
  for (const term of ['ก', 'ข']) byKeys.recent.add(term);
  byKeys.rows()[0].children[1].click();
  assert.equal(document.focused, byKeys.rows()[0].children[1]);
  byKeys.rows()[0].children[1].click();
  assert.equal(document.focused, byKeys.nodes['search-input']);

  const byTouch = screen();
  byTouch.recent.open('aaa');
  byTouch.recent.add('ก');
  byTouch.rows()[0].children[1].click();
  assert.equal(document.focused, null);
});
