// สลับภาษาหน้าเว็บ ไทย ↔ อังกฤษ · โค้ดเขียนข้อความไทยตามปกติ ชั้นนี้แปลสิ่งที่ขึ้นจอให้
// ทำไมไม่โหลดหน้าใหม่ตอนสลับ: ตัวเล่น YouTube จะถูกสร้างใหม่ เพลงหยุด · ภาษาไทย = ไม่ทำงานเลย ไม่มีต้นทุน
// ข้อความใหม่ที่ยังไม่มีใน i18n-en.js จะเป็นไทยต่อ (test/i18n.test.js เตือนให้)
import { EN } from './i18n-en.js';

export const LANG_KEY = 'listen-together:lang';
const THAI = /[\u0E00-\u0E7F]/;
const ATTRS = ['title', 'aria-label', 'placeholder'];
// ชื่อเพลง ชื่อคน แชท เนื้อเพลง เป็นของผู้ใช้ ห้ามแปล · ในเกมยังเป็นไทย
const RAW = '.song-title, .plain-name, .tile-title, .lead-card strong, .lib-name, .artist-link, .mini-name, .chat-text, .chat-name, .person-name, .lyrics-lines, .term, .term-row span, #member-name, #gate-playing, #room-id, .game, script, style';
const CACHE_MAX = 2000;

const exact = new Map();
const patterns = []; // ข้อความที่มีตัวแปร · '{}' = ช่องตัวแปร ฝั่งอังกฤษใช้ {1} {2} เมื่อลำดับสลับ
for (const [th, en] of Object.entries(EN)) {
  if (!th.includes('{}')) exact.set(th, en);
  else patterns.push({ fixed: th.replaceAll('{}', '').length, en, re: new RegExp(`^${th.split('{}').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`, 's') });
}
patterns.sort((a, b) => b.fixed - a.fixed); // แบบที่เจาะจงกว่าก่อน

const cache = new Map();
function lookUp(text) {
  if (exact.has(text)) return exact.get(text);
  for (const { re, en } of patterns) {
    const match = re.exec(text);
    if (!match) continue;
    let next = 0;
    return en.replace(/\{(\d?)\}/g, (_, n) => {
      next += 1;
      return translate(match[Number(n) || next]);
    });
  }
  return text;
}
/** ไทย → อังกฤษ · ไม่รู้จัก = คืนข้อความเดิม */
export function translate(text) {
  if (!THAI.test(text)) return text;
  const core = text.trim();
  if (!cache.has(core)) {
    if (cache.size >= CACHE_MAX) cache.clear();
    cache.set(core, lookUp(core));
  }
  return text.replace(core, () => cache.get(core));
}

let lang = 'th';
/** สำหรับกล่องของเบราว์เซอร์ (confirm) ที่ชั้นแปลเข้าไม่ถึง */
export const t = (text) => (lang === 'en' ? translate(text) : text);

const texts = new WeakMap(); // text node → { th, en }
const attrs = new WeakMap(); // element → { ชื่อ attribute: { th, en } }

function putText(node) {
  const now = node.data;
  if (!THAI.test(now) || node.parentElement?.closest(RAW)) return;
  const en = translate(now);
  if (en === now) return;
  texts.set(node, { th: now, en });
  node.data = en;
}
function putAttr(node, name) {
  const now = node.getAttribute(name);
  if (!now || !THAI.test(now) || node.closest('.game')) return;
  const en = translate(now);
  if (en === now) return;
  attrs.set(node, { ...attrs.get(node), [name]: { th: now, en } });
  node.setAttribute(name, en);
}
function each(root, onText, onAttr) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let node = root; node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) onText(node);
    else if (node.nodeType === Node.ELEMENT_NODE) for (const name of ATTRS) if (node.hasAttribute(name)) onAttr(node, name);
  }
}
const toEnglish = (root) => each(root, putText, putAttr);
// กลับเป็นไทย: คืนเฉพาะที่ยังเป็นคำที่เราแปลไว้ ถ้าโค้ดเขียนทับไปแล้วไม่ยุ่ง
const toThai = (root) => each(root, (node) => {
  const kept = texts.get(node);
  if (kept?.en === node.data) node.data = kept.th;
}, (node, name) => {
  const kept = attrs.get(node)?.[name];
  if (kept?.en === node.getAttribute(name)) node.setAttribute(name, kept.th);
});

const roots = new Set();
let observer = null;
const listen = (root) => observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

function apply(next) {
  if (next === lang) return;
  lang = next;
  document.documentElement.lang = next;
  if (next === 'th') {
    observer?.disconnect();
    roots.forEach(toThai);
    return;
  }
  observer ??= new MutationObserver((changes) => {
    for (const { type, target, attributeName, addedNodes } of changes) {
      if (type === 'attributes') putAttr(target, attributeName);
      else if (type === 'characterData') putText(target);
      else addedNodes.forEach(toEnglish);
    }
  });
  roots.forEach((root) => {
    toEnglish(root);
    listen(root);
  });
}

/** หน้าต่างเพลงลอยเป็นคนละเอกสาร ต้องบอกให้แปลด้วย */
export function alsoTranslate(root) {
  for (const old of roots) if (!old.isConnected) roots.delete(old); // หน้าต่างที่ปิดไปแล้ว
  roots.add(root);
  if (lang !== 'en') return;
  toEnglish(root);
  listen(root);
}

const read = () => { try { return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'th'; } catch { return 'th'; } };

/** buttons = ปุ่มเลือกภาษาในหน้าตั้งค่า แต่ละปุ่มมี data-lang · preview = ลองดูก่อน save = เก็บ reload = กลับค่าที่เก็บไว้ */
export function createLanguage(buttons) {
  roots.add(document.body);
  function preview(next) {
    apply(next === 'en' ? 'en' : 'th');
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  }
  preview(read());
  return {
    preview,
    save() { try { localStorage.setItem(LANG_KEY, lang); } catch { /* โหมดส่วนตัว: ใช้ได้แค่รอบนี้ */ } },
    reload: () => preview(read()),
  };
}
