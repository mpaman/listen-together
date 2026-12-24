import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createHuman } from '../public/lounge-human.js';
import { chosenColor, chosenGear, FACE_PARTS, pickGear } from '../public/gear-slots.js';
import { FASHION_NAMES, FASHION_START } from '../public/lounge-fashion-tones.js';
import { colorPreview, EDITOR_OPTIONS } from '../public/look-options.js';
import { colorway } from '../public/lounge-palette.js';
import { cleanLook } from '../server/avatar.js';

function dummy() {
  const model = new T.Group();
  for (const name of ['hips', 'spine', 'chest', 'head', ...['arm', 'leg'].flatMap(k => ['lower', 'upper'].flatMap(a => [a + k + 'l', a + k + 'r'])), 'handl', 'handr', 'footl', 'footr']) {
    const bone = new T.Bone();
    bone.name = name;
    model.add(bone);
  }
  return { model, rig: createHuman(model) };
}

test('ชุดลำลอง: ใส่ได้ทุกอาชีพ จำแยกชิ้น และถอดกลับเป็นชุดอาชีพ', () => {
  for (let cls = 0; cls < 5; cls += 1) FASHION_NAMES.forEach((_, i) => {
    const look = pickGear({ cls, helm: 3, mantle: 4, legsColor: 2 }, 'casual', i + 1);
    assert.equal(look.cls, cls, 'อาชีพและอาวุธต้องไม่เปลี่ยน');
    assert.equal(chosenGear(look, 'casual'), i + 1);
    const saved = cleanLook(look, () => 0);
    for (const slot of ['armor', 'arms', 'legs', 'helm', 'mantle']) assert.equal(saved[slot], look[slot]);
    assert.equal(chosenGear(pickGear(look, 'legs', 2), 'casual'), 0, 'ผสมชิ้นแล้วไม่นับเป็นทั้งชุด');
    const off = pickGear(look, 'casual', 0);
    assert.deepEqual([off.armor, off.arms, off.legs, off.helm, off.mantle], Array(5).fill(undefined));
  });
  const dyed = pickGear(pickGear({ cls: 0 }, 'casual', 1), 'topColor', 4);
  assert.equal(chosenColor(dyed, 'topColor'), 4);
  assert.equal(dyed.legsColor, undefined, 'เปลี่ยนสีเสื้อต้องไม่ย้อมกางเกง');
});

test('สีหน้าและแว่น: ถอดหมวกปิดหน้าให้ และ server กันค่าเกิน', () => {
  assert.equal(pickGear({ cls: 0 }, 'glasses', 2).helm, 1);
  assert.equal(pickGear({ cls: 1 }, 'glasses', 2).helm, undefined, 'หมวกเปิดหน้าไม่ต้องถอด');
  assert.equal(pickGear({ cls: 0 }, 'mood', 0).helm, undefined);
  for (const [key, count] of Object.entries(FACE_PARTS)) {
    assert.equal(cleanLook({ [key]: count - 1 }, () => 0)[key], count - 1);
    for (const bad of [count, -1, 1.5, '1']) assert.equal(cleanLook({ [key]: bad }, () => 0)[key], undefined);
  }
  assert.equal(cleanLook({ helm: 7 }, () => 0).helm, undefined, 'หมวกไม่มีแบบลำลอง');
  assert.equal(cleanLook({ armor: 12 }, () => 0).armor, undefined);
});

test('ชุดลำลอง: รูปทรงครบทุกชิ้น สีทุกช่องมีโครง และคืนหน่วยความจำได้', () => {
  const { model, rig } = dummy();
  for (let i = 0; i < FASHION_NAMES.length; i += 1) {
    rig.dress({ ...pickGear({ cls: 2 }, 'casual', i + 1), mood: i + 1, glasses: i + 1 });
    for (const name of ['armor-chest', 'armor-spine', 'arms-upperarml', 'legs-hips', 'legs-footr', 'mood-head', 'glasses-head']) assert.ok(model.getObjectByName(name), name);
    assert.equal(model.getObjectByName('person-upperlegl').visible, false, 'กางเกงวอร์มต้องไม่โผล่ใต้ขาสั้น');
    model.traverse(o => {
      if (!o.isMesh) return;
      for (const a of Object.values(o.geometry.attributes)) assert.ok(a.array.every(Number.isFinite), o.name);
      if (o.geometry.index) assert.ok(o.geometry.index.array.every(k => k < o.geometry.attributes.position.count));
    });
  }
  rig.dress({ cls: 0, mood: 2, glasses: 1 });
  assert.equal(model.getObjectByName('glasses-head').visible, false, 'หมวกอัศวินปิดหน้า แว่นต้องไม่โผล่ทะลุ');
  let freed = 0;
  for (const mat of rig.mats) mat.addEventListener('dispose', () => { freed += 1; });
  rig.dispose();
  assert.equal(freed, rig.mats.length);
  for (let id = FASHION_START; id < FASHION_START + FASHION_NAMES.length; id += 1) for (const slot of ['armor', 'arms', 'legs']) for (let c = 0; c <= 10; c += 1) {
    const way = colorway(id, c, slot);
    assert.equal(way.tones.length, 9);
    assert.ok(way.motif >= 0 && way.finish?.trim, `${id}/${slot}/${c}`);
  }
});

test('ปุ่มสีไม่พังเมื่อช่องนั้นถอดออก', () => {
  for (const option of EDITOR_OPTIONS.filter(o => o.color)) for (let c = 0; c <= 10; c += 1) assert.doesNotThrow(() => colorPreview(option, { cls: 0, helm: 1, armor: 1, arms: 1, legs: 1, mantle: 1 }, c));
});
