import test from 'node:test';
import assert from 'node:assert/strict';
import { canEquipWings, equippedWing, WARDROBE_WINGS } from '../public/wing-options.js';
import { buildWardrobeWingRig } from '../public/lounge-wardrobe-wings.js';
import { cleanLook } from '../server/avatar.js';

test('ปีกทุกแบบเลือกไว้ได้ ถอดได้ และค่าแปลกไม่สร้างปีก', () => {
  assert.equal(canEquipWings(), true);
  for (let n = 1; n <= WARDROBE_WINGS.length; n++) {
    assert.equal(equippedWing(cleanLook({ wing: n }, () => 0)), WARDROBE_WINGS[n-1]);
  }
  for (const wing of [0, -1, WARDROBE_WINGS.length + 1, 1.2, '3', NaN]) assert.equal(equippedWing(cleanLook({ wing }, () => 0)), null);
  assert.equal(equippedWing({ wing: 2 }, false), null);
});

test('ปีกทุกแบบมีผิวสองข้าง พับกางได้ และสีแต่ละตัวเป็นอิสระ', () => {
  for (const { id } of WARDROBE_WINGS) {
    const first = buildWardrobeWingRig(id);
    const second = buildWardrobeWingRig(id);
    assert.equal(first.mount.children.filter(side => side.name !== 'wing-aura').length, 2);
    const panel = first.mount.children[0].children[0].children[0];
    const copy = second.mount.children[0].children[0].children[0];
    assert.equal(panel.geometry, copy.geometry);
    assert.notEqual(panel.material, copy.material);
    for (const name of ['position', 'normal', 'color']) {
      assert.ok(panel.geometry.attributes[name].array.every(Number.isFinite), id);
    }
    const original = copy.material.color.getHex();
    first.setColor(6);
    assert.equal(copy.material.color.getHex(), original);
    first.update(0, 0);
    const folded = panel.parent.rotation.y;
    first.update(1, 0);
    assert.ok(Math.abs(folded) > Math.abs(panel.parent.rotation.y));
    assert.ok(panel.parent.scale.x > .9);
    first.dispose();
    second.dispose();
  }
});

test('ประกายบนปีกค่อยสว่างเมื่อกางและดับหลังหุบ โดยแยกสีต่อผู้เล่น', () => {
  const a = buildWardrobeWingRig('seraph');
  const b = buildWardrobeWingRig('seraph');
  const spark = a.mount.getObjectByName('wing-air-motes');
  const other = b.mount.getObjectByName('wing-air-motes');
  const original = other.material.color.getHex();
  a.setColor(6);
  assert.equal(other.material.color.getHex(), original);
  assert.notEqual(spark.material.color.getHex(), original);
  a.update(0, 0);
  assert.equal(spark.visible, false);
  a.update(1, .1);
  assert.equal(spark.visible, true);
  assert.ok(spark.geometry.attributes.position.array.every(Number.isFinite));
  for(let frame=2;frame<25;frame++) a.update(0,frame/10);
  assert.equal(spark.visible, false);
  a.dispose();
  b.dispose();
});
