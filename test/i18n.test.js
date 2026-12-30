// ภาษาอังกฤษของหน้าเพลง: ข้อความใหม่ที่ลืมใส่คำแปลต้องถูกจับได้ที่นี่
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EN } from '../public/i18n-en.js';
import { translate } from '../public/i18n.js';

const THAI = /[\u0E00-\u0E7F]/;
const FILES = ['app', 'ui', 'home', 'queue-view', 'library', 'library-panel', 'artist-page', 'color-wheel', 'account', 'profile-sheet', 'friends', 'mv-find', 'mv-size', 'volume', 'lyrics', 'mini-player', 'long-list', 'shell', 'recent-terms', 'stats-page', 'play-stats'];
const read = (file) => readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const without = (text, from, to) => {
  const [a, b] = [text.indexOf(from), text.indexOf(to)];
  assert.ok(a >= 0 && b > a, from);
  return text.slice(0, a) + text.slice(b);
};

// ข้อความไทยในโค้ด · ตัวแปรใน template กลายเป็น {}
function stringsIn(src) {
  const found = [];
  let i = 0;
  const keep = (text) => THAI.test(text) && found.push(text);
  function template() {
    let text = '';
    for (i += 1; src[i] !== '`'; i += 1) {
      if (src[i] === '\\') text += src[(i += 1)];
      else if (src[i] === '$' && src[i + 1] === '{') {
        i += 2;
        code('}');
        text += '{}';
      } else text += src[i];
    }
    keep(text);
  }
  function quoted(mark) {
    let text = '';
    for (i += 1; src[i] !== mark; i += 1) text += src[i] === '\\' ? src[(i += 1)] : src[i];
    keep(text);
  }
  function regex() {
    let inSet = false;
    for (i += 1; src[i] !== '/' || inSet; i += 1) {
      if (src[i] === '\\') i += 1;
      else if (src[i] === '[') inSet = true;
      else if (src[i] === ']') inSet = false;
    }
  }
  function code(end) {
    for (let depth = 0; i < src.length; i += 1) {
      const c = src[i];
      if (c === end && depth === 0) return;
      if (c === '{') depth += 1;
      else if (c === '}') depth -= 1;
      else if (src.startsWith('//', i)) i = src.indexOf('\n', i);
      else if (src.startsWith('/*', i)) i = src.indexOf('*/', i) + 1;
      else if (c === '/' && /[(,=:[!&|?{};\n]\s*$/.test(src.slice(Math.max(0, i - 12), i))) regex();
      else if (c === "'" || c === '"') quoted(c);
      else if (c === '`') template();
    }
  }
  code(null);
  return found;
}

// ข้อความในเกมและกล่องดูค่ายังเป็นไทย ไม่ต้องมีคำแปล
function pageCode(file) {
  const src = read(`${file}.js`);
  if (file !== 'app') return src;
  return without(without(without(src, 'let duelQueued', '// ---------- ฟังตามผม'), 'async function initLounge', 'const MV_W'), 'const STATE_NAMES', 'function updateSyncBadge');
}
// ชิ้นส่วนที่โค้ดเอาไปประกอบ ไม่ได้ขึ้นจอเดี่ยว ๆ
const PARTS = new Set(['ซ้าย', 'ขวา', 'เลื่อนไป{}', 'ซ่อน', 'ดู', '{}เพลงที่เล่นไปแล้ว {} เพลง{}', ' (เห็น {} เพลงท้าย)', 'ภาษาไทย']);

test('ทุกข้อความของหน้าเพลงมีคำแปลอังกฤษ', () => {
  const page = without(read('index.html').replace(/<!--[\s\S]*?-->/g, ''), '<div class="game" id="game"', '<aside class="panel"');
  const html = [...page.slice(page.indexOf('<body')).matchAll(/>([^<>]*)<|(?:title|aria-label|placeholder)="([^"]*)"/g)].map((m) => (m[1] ?? m[2]).trim()).filter((s) => THAI.test(s));
  const all = [...html, ...FILES.flatMap((file) => stringsIn(pageCode(file)))].map((s) => s.replace(/<[^>]*>/g, ''));
  assert.ok(new Set(all).size > 300, 'ตัวดึงข้อความพัง ได้ข้อความน้อยผิดปกติ');
  const missing = [...new Set(all)].filter((s) => !PARTS.has(s) && THAI.test(translate(s.replaceAll('{}', 'X'))));
  assert.deepEqual(missing, []);
});

test('ตัวแปรอยู่ครบ ลำดับถูก และค่าที่เป็นคำไทยในตัวแปรถูกแปลด้วย', () => {
  for (const [th, en] of Object.entries(EN)) assert.equal((en.match(/\{\d?\}/g) ?? []).length, (th.match(/\{\}/g) ?? []).length, th);
  assert.equal(translate('เพิ่ม Say So เข้าคิว'), 'Add Say So to queue');
  assert.equal(translate('Top 28 มาแรง · ไทย'), 'Top 28 Trending · Thailand');
  assert.equal(translate('วนเพลงเดียว: เปิดอยู่'), 'Repeat One: On');
  assert.equal(translate(' ใหม่ · '), ' New · ');
  assert.equal(translate('เพิ่ม $& เข้าคิว'), 'Add $& to queue');
  assert.equal(translate('พุธ 30 ธ.ค.'), 'Wednesday, 30 Dec');
  assert.equal(translate('พฤหัสบดี 31 ต.ค. 2025'), 'Thursday, 31 Oct 2025');
  assert.equal(translate('14:32 น.'), '14:32');
  assert.equal(translate('เดือนนี้ 18 ชม. 39 นาที'), '18 hr 39 min this month');
  assert.equal(translate('เดือนนี้ 5 นาที'), '5 min this month');
  assert.equal(translate('3 ธันวาคม ฟัง 1 ชม. 17 นาที'), '3 December: 1 hr 17 min');
  assert.equal(translate('3 ธันวาคม ฟัง ไม่ถึง 1 นาที'), '3 December: under 1 min');
  assert.equal(translate('มากกว่าช่วงเดียวกันของเดือนก่อน 1 ชม. 10 นาที'), '1 hr 10 min more than this point last month');
});

test('ข้อความที่ไม่รู้จักและชื่อเพลงคงเดิม', () => {
  assert.equal(translate('แสงสุดท้าย'), 'แสงสุดท้าย');
  assert.equal(translate('Say So'), 'Say So');
});
