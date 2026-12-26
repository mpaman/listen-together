// เรียกฟังก์ชันที่ไม่มีอยู่จริง จะพังตอนเล่นเท่านั้น (เคยเกิด: ลบ warn ออกแต่ยังเรียกอยู่ → ฟาดค้อนไม่มีภาพ)
// ไฟล์หน้าเว็บก้อนใหญ่ไม่มีเทสต์ที่เปิดจอจริง จึงตรวจจากตัวหนังสือแทน
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = fileURLToPath(new URL('../public/', import.meta.url));
const KEYWORDS = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'typeof', 'await', 'super', 'import', 'of', 'in', 'async', 'do', 'void', 'new', 'case']);
// ของเบราว์เซอร์ และคำสั่ง CSS ที่อยู่ใน template
const BROWSER = new Set(['Image', 'Audio', 'url', 'scale', 'scaleX', 'scaleY', 'translate', 'translate3d', 'translateX', 'translateY', 'rotate', 'calc', 'rgb', 'rgba', 'hsl', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'getComputedStyle', 'addEventListener', 'removeEventListener', 'confirm', 'prompt', 'alert']);

// ตัดคอมเมนต์และข้อความธรรมดา เหลือโค้ด (ใน template ยังมีโค้ดจริงอยู่ จึงเก็บไว้)
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");

export function missingCalls(src) {
  const code = strip(src);
  const called = new Set([...code.matchAll(/(?<![.\w$])([a-zA-Z_$][\w$]*)\(/g)].map((m) => m[1]));
  return [...called].filter((name) => {
    if (KEYWORDS.has(name) || BROWSER.has(name) || name in globalThis) return false;
    const n = name.replace(/\$/g, '\\$');
    // ประกาศ/นำเข้า/เป็นพารามิเตอร์ = มีที่ไหนสักแห่งที่เขียนชื่อโดยไม่เรียก · เมธอดย่อ = ตามด้วย ) {
    return !new RegExp(`(?<![.\\w$])${n}(?![\\w$(])|function\\*? ${n}\\(|(?<![.\\w$])${n}\\([^\\n]*\\) \\{`).test(code);
  });
}

test('ตัวตรวจจับชื่อที่หายไปได้จริง', () => {
  assert.deepEqual(missingCalls("import { a } from './a.js';\nfunction go(b) { a(1); b(2); gone(3); }\ngo(1);"), ['gone']);
});
test('ไฟล์ลานประลองไม่เรียกฟังก์ชันที่ไม่มีอยู่', () => {
  for (const f of readdirSync(PUBLIC).filter((n) => /^(lounge-duel|duel).*\.js$/.test(n))) assert.deepEqual(missingCalls(readFileSync(join(PUBLIC, f), 'utf8')), [], f);
});

// ไฟล์ที่แตะ DOM ไม่มีเทสต์ไหน import → เขียนผิดไวยากรณ์หรือประกาศชื่อซ้ำก็ยังผ่านหมด แต่เปิดเกมไม่ได้ (เคยเกิดกับ lounge.js 2026-12-26)
test('ทุกไฟล์หน้าเว็บอ่านเป็นโมดูลได้ ไม่มีชื่อประกาศซ้ำ', () => {
  const files = ['', 'vfx', 'skill-preview'].flatMap((dir) => readdirSync(join(PUBLIC, dir)).filter((n) => n.endsWith('.js') && n !== 'sw.js').map((n) => join(PUBLIC, dir, n)));
  const parse = `const vm = require('vm'), fs = require('fs');
for (const f of JSON.parse(fs.readFileSync(0, 'utf8'))) try { new vm.SourceTextModule(fs.readFileSync(f, 'utf8')); } catch (e) { console.log(f + ' ' + e.message); }`;
  const out = spawnSync(process.execPath, ['--no-warnings', '--experimental-vm-modules', '-e', parse], { input: JSON.stringify(files), encoding: 'utf8' });
  assert.equal(out.stdout + out.stderr, '');
});
