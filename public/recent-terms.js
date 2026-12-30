// คำค้นล่าสุดในหน้าค้นหา · เก็บในเครื่องนี้เท่านั้น ไม่ขึ้นบัญชี (Man 2026-12-30: ยังไม่แตะการซิงก์)
// แยกตามบัญชีเหมือนคลังเพลง คนที่ใช้เบราว์เซอร์เดียวกันจะไม่เห็นคำค้นของกันและกัน
import { icon } from './icons.js';
import { el, iconButton } from './ui.js';

const KEY = 'chok.terms.v1';
export const TERMS_MAX = 8;

const sameTerm = (a, b) => a.toLowerCase() === b.toLowerCase();

export function addTerm(terms, text) {
  const term = text.trim();
  if (!term) return terms;
  return [term, ...terms.filter((old) => !sameTerm(old, term))].slice(0, TERMS_MAX);
}

function parse(text) {
  try {
    const saved = JSON.parse(text);
    return Array.isArray(saved) ? saved.filter((term) => typeof term === 'string' && term).slice(0, TERMS_MAX) : [];
  } catch {
    return []; // ข้อมูลเสีย = เริ่มใหม่ ดีกว่าหน้าค้นหาพัง
  }
}

/** open(รหัสบัญชี) · '' = เซิร์ฟเวอร์ไม่ได้เปิดระบบบัญชี · null = ไม่ล็อกอิน ไม่จดอะไรเลย */
export function createTermStore(storage) {
  let key = null;
  let terms = [];

  function write() {
    try {
      if (terms.length) storage.setItem(key, JSON.stringify(terms));
      else storage.removeItem(key);
    } catch { /* โหมดส่วนตัวหรือที่เก็บเต็ม: จำได้แค่รอบนี้ */ }
  }
  function read() {
    try { return parse(storage.getItem(key)); } catch { return []; }
  }

  return {
    open(owner) {
      key = owner === null ? null : [KEY, owner].filter(Boolean).join(':');
      terms = key ? read() : [];
    },
    list: () => terms,
    set(next) {
      if (!key) return;
      terms = next;
      write();
    },
    // กำลังออกจากระบบ: ลบจากเครื่อง แต่ยังถือไว้เผื่อออกไม่สำเร็จ
    leave() {
      try { if (key) storage.removeItem(key); } catch { /* อ่านเขียนไม่ได้ = ไม่มีอะไรให้ลบ */ }
    },
    stay() { if (key) write(); },
  };
}

/** on = { pick(term), undo(ข้อความ, เอากลับมา) } */
export function createRecentTerms(on) {
  const box = document.getElementById('recent-terms');
  const list = document.getElementById('recent-list');
  // เข้าถึง localStorage ตรงนี้อาจพังในบางโหมด จึงห่อให้พังตอนใช้ ซึ่งมี try รออยู่แล้ว
  const store = createTermStore({
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  });

  function change(next) {
    store.set(next);
    draw();
  }
  function drop(next, message) {
    const before = store.list();
    change(next);
    on.undo(message, () => change(before));
  }

  // ปุ่มที่กดหายไปจากหน้าแล้ว คนที่ไล่ปุ่มด้วยคีย์บอร์ดต้องไม่หลุดไปต้นหน้า
  // ทำเฉพาะตอนใช้คีย์บอร์ด เพราะบนมือถือโฟกัสช่องค้นแล้วแป้นพิมพ์จะเด้งขึ้นมาเอง
  function keepFocus(next) {
    if (!document.documentElement.hasAttribute('data-keys')) return;
    (next?.querySelector('.recent-cut') ?? document.getElementById('search-input')).focus();
  }

  function row(term, index) {
    const node = el('li', 'recent-row');
    const pick = el('button', 'term-row');
    pick.type = 'button';
    pick.append(icon('clock'), el('span', '', term));
    pick.addEventListener('click', () => on.pick(term));
    const cut = iconButton('x', `เอา ${term} ออกจากคำค้นล่าสุด`, 'icon-btn recent-cut');
    cut.addEventListener('click', () => {
      drop(store.list().filter((kept) => kept !== term), 'เอาคำค้นออกแล้ว');
      keepFocus(list.children[index] ?? list.lastElementChild);
    });
    node.append(pick, cut);
    return node;
  }

  function draw() {
    const terms = store.list();
    box.hidden = !terms.length;
    list.replaceChildren(...terms.map(row));
  }

  document.getElementById('recent-clear').addEventListener('click', () => {
    drop([], 'ล้างคำค้นล่าสุดแล้ว');
    keepFocus(null);
  });

  return {
    open(owner) {
      store.open(owner);
      draw();
    },
    add: (term) => change(addTerm(store.list(), term)),
    leave: store.leave,
    stay: store.stay,
  };
}
