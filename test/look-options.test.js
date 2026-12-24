import { WARDROBE_WINGS } from '../public/wing-options.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLOR_NAMES, EDITOR_OPTIONS, colorSwatch } from '../public/look-options.js';
import { chosenColor, GEAR_COLOR_STEPS, pickGear } from '../public/gear-slots.js';
import { cleanLook, LOOK_PARTS } from '../server/avatar.js';

// topColor เป็นปุ่มรวมของสีเสื้อกับแขน ไม่ได้ส่งเป็นช่องของตัวเอง
const DYED = EDITOR_OPTIONS.slice(1).filter(option => option.color && option.color !== 'topColor');

test('ตัวเลือกมีหมวก ผ้าคลุม และปีกแยกกัน แต่ละชิ้นส่งสีได้', () => {
  assert.deepEqual(EDITOR_OPTIONS.map(option => option.key), ['cls', 'casual', 'mood', 'glasses', 'helm', 'armor', 'arms', 'legs', 'mantle', 'wing']);
  assert.equal(EDITOR_OPTIONS[0].names.length, LOOK_PARTS.cls);
  assert.equal(new Set(DYED.map(option => option.color)).size, 6);
  assert.equal(EDITOR_OPTIONS.at(-1).names.length, WARDROBE_WINGS.length + 1); // ช่องแรกคือไม่ใส่ปีก
  for (const option of DYED) {
    assert.equal(cleanLook({ [option.color]: 3 }, () => 0)[option.color], 3);
    assert.notEqual(cleanLook({ [option.color]: -1 }, () => 0)[option.color], -1);
    assert.notEqual(cleanLook({ [option.color]: GEAR_COLOR_STEPS }, () => 0)[option.color], GEAR_COLOR_STEPS);
  }
});

test('สีทั้งชุดรวมหมวกกับผ้าคลุม และรักษาสีปีกเมื่อสลับชุด', () => {
  const look = pickGear({ cls: 1, wing: 2, wingColor: 9, mantle: 3 }, 'setColor', 4);
  assert.deepEqual([look.helmColor, look.body, look.armsColor, look.legsColor, look.outfit], [4, 4, 4, 4, 4]);
  assert.equal(look.wingColor, 9);
  assert.equal(chosenColor(look, 'setColor'), 4);
  const mixed = pickGear(look, 'helmColor', 1);
  assert.equal(chosenColor(mixed, 'setColor'), null);
  const nextClass = pickGear(mixed, 'cls', 2);
  assert.equal(nextClass.wing, 2);
  assert.equal(nextClass.wingColor, 9);
  assert.equal(nextClass.mantle, undefined);
  assert.equal(chosenColor(nextClass, 'setColor'), 0);
});

test('ตัวเลือกสีมีชื่อและค่าสีทุกช่อง ยกเว้นช่องแรกที่เป็นสีเดิม', () => {
  assert.equal(COLOR_NAMES.length, GEAR_COLOR_STEPS);
  assert.equal(colorSwatch(0), null);
  for (let i = 1; i < COLOR_NAMES.length; i++) assert.match(colorSwatch(i), /^#[0-9a-f]{6}$/);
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
