import { WARDROBE_WINGS } from '../public/wing-options.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chosen, EDITOR_OPTIONS, pick } from '../public/look-options.js';
import { cleanLook, LOOK_PARTS } from '../server/avatar.js';

const LISTS = EDITOR_OPTIONS.flatMap((option) => (option.color ? [option, option.color] : [option]));

test('หน้าแต่งตัวมีครบทุกช่องที่เก็บได้ และทุกปุ่มกดแล้ว server รับค่านั้น', () => {
  assert.deepEqual(EDITOR_OPTIONS.map((option) => option.key), ['fit', 'sex', 'hair', 'skin', 'mood', 'glasses', 'wing']);
  assert.deepEqual(new Set(LISTS.map((list) => list.key)), new Set([...Object.keys(LOOK_PARTS), 'wing', 'wingColor']));
  assert.equal(EDITOR_OPTIONS.at(-1).names.length, WARDROBE_WINGS.length + 1); // ช่องแรกคือไม่ใส่ปีก
  for (const list of LISTS) for (let i = 0; i < list.names.length; i += 1) {
    assert.equal(chosen(cleanLook(pick(cleanLook(null, () => 0), list.key, i)), list.key), i, `${list.key} ${i}`);
  }
});

test('ปุ่มสีทุกปุ่มมีชื่อและค่าสี ชุดทุกชุดมีหมวด', () => {
  for (const list of LISTS.filter((item) => item.swatches)) {
    assert.equal(list.names.length, list.swatches.length);
    assert.equal(new Set(list.names).size, list.names.length);
    for (const [i, hex] of list.swatches.entries()) if (hex || i) assert.match(hex, /^#[0-9a-f]{6}$/, `${list.key} ${i}`);
  }
  const { groups, names } = EDITOR_OPTIONS[0];
  assert.equal(groups.length, names.length);
  assert.ok(groups.every(Boolean));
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
