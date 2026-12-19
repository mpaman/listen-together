import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LOOK_PARTS } from '../public/lounge-avatar.js';
import { capeHidden, LOOK_OPTIONS } from '../public/look-options.js';
import { LOOK_PARTS as SERVER_PARTS } from '../server/avatar.js';

test('ตัวเลือกแต่งตัวมีครบตามที่เซิร์ฟเวอร์รับ', () => {
  for (const { key, names } of LOOK_OPTIONS) {
    assert.equal(names.length, LOOK_PARTS[key], key);
    assert.equal(names.length, SERVER_PARTS[key], key);
  }
});

test('ตัวเลือกสีมีสีทุกช่อง ยกเว้นช่องแรกที่เป็นสีเดิม', () => {
  for (const { names, swatch } of LOOK_OPTIONS.filter(option => option.swatch)) {
    assert.equal(swatch(0), null);
    for (let i = 1; i < names.length; i += 1) assert.match(swatch(i), /^#[0-9a-f]{6}$/);
  }
});

test('บอกว่ามองไม่เห็นผ้าคลุมเฉพาะตอนมีของบนหลัง', () => {
  assert.equal(capeHidden({ back: 0 }), false);
  assert.equal(capeHidden({ back: 3 }), true);
});

test('ทุกปุ่มที่โค้ดหน้าโปรไฟล์อ้างถึงมีอยู่ในหน้าเว็บ', () => {
  const read = name => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');
  const html = read('index.html');
  for (const file of ['account.js', 'profile-sheet.js', 'character-editor.js', 'lounge-panels.js', 'app.js']) {
    for (const [, id] of read(file).matchAll(/(?:\$|el|getElementById)\('([\w-]+)'\)/g)) {
      assert.ok(html.includes(`id="${id}"`), `${file}: ${id}`);
    }
  }
});
