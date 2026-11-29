import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALS, AVATAR_BG, animalFor, animalIndex, animalSvg, assignLooks } from '../public/animal-avatar.js';

test('animalIndex: ชื่อเดิมได้สัตว์เดิมเสมอ (ทุกเครื่องเห็นตรงกันโดยไม่ต้องส่งผ่าน server)', () => {
  assert.equal(animalIndex('เบส'), animalIndex('เบส'));
  assert.equal(animalFor('chok').name, animalFor('chok').name);
});

test('animalIndex: อยู่ในช่วงเสมอ รวมชื่อว่าง/emoji/ยาวมาก', () => {
  for (const name of ['', 'a', '🐱🐶', 'ก'.repeat(500), 'Man', 'ไม้']) {
    const i = animalIndex(name);
    assert.ok(Number.isInteger(i) && i >= 0 && i < ANIMALS.length, `${name} → ${i}`);
  }
});

test('animalIndex: กระจายพอ ไม่ใช่ทุกคนได้ตัวเดียวกัน', () => {
  const seen = new Set(Array.from({ length: 200 }, (_, n) => animalIndex(`user${n}`)));
  assert.equal(seen.size, ANIMALS.length);
});

test('animalSvg: ไม่เอาชื่อผู้ใช้ไปปนใน markup (ใส่ innerHTML ได้ปลอดภัย)', () => {
  const svg = animalSvg('<img src=x onerror=alert(1)>');
  assert.ok(svg.startsWith('<svg') && !svg.includes('onerror'));
});

const names = (n) => Array.from({ length: n }, (_, i) => `คน${i}`);

test('assignLooks: ในห้องไม่เกิน 12 คน สัตว์ไม่ซ้ำ · ไม่เกิน 8 คน สีไม่ซ้ำ', () => {
  const looks12 = [...assignLooks(names(12)).values()];
  assert.equal(new Set(looks12.map((l) => l.animal)).size, 12);
  const looks8 = [...assignLooks(names(8)).values()];
  assert.equal(new Set(looks8.map((l) => l.color)).size, AVATAR_BG.length);
});

test('assignLooks: คนเข้าก่อนได้ตัวที่ชอบ (ตามชื่อ) · คนหลังที่ชนเลื่อนไปตัวอื่น', () => {
  const [a, b] = names(200).filter((n, _, all) => all.some((m) => m !== n && animalIndex(m) === animalIndex(n))).reduce((pair, n) => {
    if (pair.length === 0) return [n];
    if (pair.length === 1 && animalIndex(n) === animalIndex(pair[0])) return [pair[0], n];
    return pair;
  }, []);
  const looks = assignLooks([a, b]);
  assert.equal(looks.get(a).animal, animalIndex(a));
  assert.notEqual(looks.get(b).animal, looks.get(a).animal);
});

test('assignLooks: ชื่อซ้ำ = หน้าตาเดียวกัน · คนเกินจำนวนแบบยังได้ค่าที่ใช้ได้', () => {
  const looks = assignLooks(['เบส', 'เบส', ...names(20)]);
  assert.equal(looks.size, 21);
  for (const l of looks.values()) {
    assert.ok(l.animal >= 0 && l.animal < ANIMALS.length && l.color >= 0 && l.color < AVATAR_BG.length);
  }
});
