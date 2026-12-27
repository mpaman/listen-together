import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { readPack, underCap } from '../public/people-pack.js';
import { FITS, HAIRS, SEXES, cleanLook } from '../public/people-catalog.js';
import { EDITOR_OPTIONS, choiceImage } from '../public/look-options.js';
import { WARDROBE_WINGS } from '../public/wing-options.js';

function pack(id) {
  const data = readFileSync(new URL('../public/models/people/' + id + '.bin', import.meta.url));
  return { id, ...readPack(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)) };
}

test('ผมทุกทรงอยู่ใต้โดมหมวกโดยไม่เปลี่ยนทรงของคนที่ไม่ได้สวม', () => {
  for (const id of ['skycourier','grandprix','allstar','lion']) {
    for (const body of SEXES) assert.equal(pack(id + '-' + body.id).head.cap, true);
  }
  for (const { id } of HAIRS) {
    const hair = pack('hair-' + id);
    const normal = hair.attrs.position;
    const originalData = normal.data.array.slice();
    const tucked = underCap(hair);
    assert.equal(underCap(hair), tucked);
    assert.notEqual(tucked.id, hair.id);
    assert.deepEqual(normal.data.array, originalData);
    const pos = tucked.attrs.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 12000;
      if (y < 1.89) continue;
      const x = pos.getX(i) / 12000, z = pos.getZ(i) / 12000;
      assert.ok((x/.446)**2 + ((y-1.904)/.266)**2 + (z/.407)**2 < .93, id);
    }
  }
});

const original = ['hoodie','denim','flannel','jersey','track','hoops','suit','gown','glam','santa','songkran','pajama'];

test('ชุดเดิมยังใช้เลขเดิม บัญชีเก่าไม่เปลี่ยนชุดตามจำนวนชุดที่เพิ่ม', () => {
  assert.deepEqual(FITS.slice(0, original.length).map(item => item.id), original);
  assert.equal(cleanLook({ cls: 3, body: 2, outfit: 4, skin: 2 }).fit, 33 % 12);
  assert.equal(cleanLook({ armor: 7 }).fit, 0);
  assert.equal(cleanLook({ cls: 1, wing: 0 }).wing, undefined);
  assert.equal(cleanLook({ cls: 1, wing: 5 }).wing, 5);
});

test('ชุดใหม่หมวดละห้าชุดเลือกคู่กับปีกใหม่ได้ทั้งสองเพศ', () => {
  assert.equal(new Set(FITS.map(item => item.id)).size, 32);
  const groups = new Set(FITS.slice(0, original.length).map(item => item.group));
  assert.equal(groups.size, 4);
  for (const group of groups) {
    assert.equal(FITS.slice(original.length).filter(item => item.group === group).length, 5);
  }
  for (const sex of SEXES.keys()) {
    for (let fit = original.length; fit < FITS.length; fit++) {
      for (let wing = 4; wing <= WARDROBE_WINGS.length; wing++) {
        const look = cleanLook({ v: 2, sex, fit, wing }, () => 0);
        assert.deepEqual([look.sex,look.fit,look.wing], [sex,fit,wing]);
      }
    }
  }
});

test('ทุกรายการมีภาพ WebP ของตัวเอง ชุดใช้ภาพตามร่างชายและหญิง', () => {
  const paths = new Set();
  for (const { key, names } of EDITOR_OPTIONS) {
    for (const index of names.keys()) {
      for (const sex of key === 'fit' ? SEXES.keys() : [0]) {
        const path = choiceImage(key, index, sex);
        assert.equal(paths.has(path), false, path);
        paths.add(path);
        const data = readFileSync(new URL('../public' + path, import.meta.url));
        assert.equal(data.toString('ascii', 0, 4), 'RIFF', path);
        assert.equal(data.toString('ascii', 8, 12), 'WEBP', path);
        assert.equal(data.readUInt32LE(4), data.length - 8, path);
      }
    }
  }
  assert.equal(paths.size, 98);
});
