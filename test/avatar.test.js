import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGesture,
  cleanLook,
  cleanPose,
  createPerSecondLimiter,
  LOOK_PARTS,
  MAX_Y, MIN_Y,
  randomLook,
  ROOM_HALF_X,
  SEAT_COUNT,
  spawnPose,
} from '../server/avatar.js';

const inRange = (look) => Object.entries(LOOK_PARTS).every(([k, n]) => Number.isInteger(look[k]) && look[k] >= 0 && look[k] < n);

test('randomLook: ทุกส่วนอยู่ในช่วงตัวเลือก', () => {
  for (let i = 0; i < 50; i += 1) assert.ok(inRange(randomLook()));
  assert.deepEqual(randomLook(() => 0), { v: 2, sex: 0, fit: 0, hair: 0, hairColor: 0, skin: 0, mood: 0, glasses: 0 });
});

test('cleanLook: เก็บค่าที่ถูก แทนค่าที่ผิดด้วยค่าสุ่ม ตัด key แปลกทิ้ง', () => {
  const look = cleanLook({ v: 2, sex: 1, fit: 99, hair: -1, hairColor: 1.5, skin: 3, mood: '1', glasses: 5, evil: 'x', npc: 'santa', cls: 4 }, () => 0);
  assert.deepEqual(look, { v: 2, sex: 1, fit: 0, hair: 0, hairColor: 0, skin: 3, mood: 0, glasses: 5 });
  for (const [key, n] of Object.entries(LOOK_PARTS)) {
    assert.equal(cleanLook({ v: 2, [key]: n - 1 }, () => 0)[key], n - 1);
    assert.equal(cleanLook({ v: 2, [key]: n }, () => 0)[key], 0);
  }
  for (const bad of ['nope', null, undefined, 7, []]) assert.ok(inRange(cleanLook(bad)));
});

test('cleanLook: เก็บปีกกับสีปีกที่ถูกต้อง ตัดค่าเกินช่วง', () => {
  assert.deepEqual([cleanLook({ v: 2, wing: 2, wingColor: 10 }).wing, cleanLook({ v: 2, wing: 2, wingColor: 10 }).wingColor], [2, 10]);
  for (const wing of [0, 9, -1, '1', 1.5]) assert.equal(cleanLook({ v: 2, wing }).wing, undefined);
  for (const wingColor of [11, -1, '3']) assert.equal(cleanLook({ v: 2, wing: 1, wingColor }).wingColor, undefined);
});

test('cleanLook: ตัวละครรุ่นก่อนแปลงได้ผลเดิมทุกครั้ง และเก็บปีกไว้', () => {
  const old = { body: 3, skin: 2, hat: 1, face: 1, cls: 3, armor: 8, wing: 1, wingColor: 4, mood: 2, glasses: 1 };
  const look = cleanLook(old);
  for (let i = 0; i < 20; i += 1) assert.deepEqual(cleanLook(old), look);
  assert.ok(inRange(look));
  assert.deepEqual([look.v, look.wing, look.wingColor, look.mood, look.glasses], [2, 1, 4, 2, 1]);
  assert.deepEqual(cleanLook(look), look);
});

test('cleanPose: บีบให้อยู่ในห้อง ปัดทศนิยม หมุนมุมให้อยู่ 0..2π', () => {
  const pose = cleanPose({ x: 999, z: -1.23456, ry: -Math.PI / 2, sit: 2 });
  assert.equal(pose.x, ROOM_HALF_X);
  assert.equal(pose.z, -1.23);
  assert.ok(Math.abs(pose.ry - (3 * Math.PI) / 2) < 0.01);
  assert.equal(pose.sit, 2);
});

test('cleanPose: ค่าไม่ใช่ตัวเลข → null · ที่นั่งเกินช่วง → ไม่นั่ง', () => {
  assert.equal(cleanPose({ x: Number.NaN, z: 0, ry: 0 }), null);
  assert.equal(cleanPose({ x: '1', z: 0, ry: 0 }), null);
  assert.equal(cleanPose(undefined), null);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, sit: SEAT_COUNT }).sit, null);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, sit: '1' }).sit, null);
});

test('cleanGesture: รับเฉพาะท่าในรายการ', () => {
  assert.equal(cleanGesture('jump'), 'jump');
  assert.equal(cleanGesture('fly'), null);
  assert.equal(cleanGesture({ type: 'jump' }), null);
});

test('spawnPose: เกิดในห้องและไม่นั่ง', () => {
  const pose = spawnPose(() => 0.5);
  assert.ok(Math.abs(pose.x) <= ROOM_HALF_X);
  assert.equal(pose.sit, null);
});

test('createPerSecondLimiter: เกินโควต้าในวินาทีเดียวกันโดนปัด แล้วรีเซ็ตเมื่อขึ้นวินาทีใหม่', () => {
  const allow = createPerSecondLimiter(2);
  assert.equal(allow(0), true);
  assert.equal(allow(10), true);
  assert.equal(allow(20), false);
  assert.equal(allow(1000), true);
});

test('cleanPose: y = ความสูงเท้า บีบให้อยู่ MIN_Y..MAX_Y · client เก่าไม่ส่ง y → 0', () => {
  assert.equal(cleanPose({ x: 0, y: 3.456, z: 0, ry: 0 }).y, 3.46);
  assert.equal(cleanPose({ x: 0, y: 999, z: 0, ry: 0 }).y, MAX_Y);
  assert.equal(cleanPose({ x: 0, y: -99, z: 0, ry: 0 }).y, MIN_Y);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0 }).y, 0);
  assert.equal(cleanPose({ x: 0, y: 'up', z: 0, ry: 0 }).y, 0);
});
test('cleanPose: ท่าค้าง rest รับแค่ sit/lie/hello/sneak · อื่นๆ หรือไม่ส่ง → null', () => {
  for (const kind of ['sit', 'lie', 'hello', 'sneak']) assert.equal(cleanPose({ x: 0, z: 0, ry: 0, rest: kind }).rest, kind);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, rest: 'dance' }).rest, null);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0 }).rest, null);
});

test('cleanPose: glide ต้องเป็น true เท่านั้น ค่าอื่น/ไม่ส่งมา = false', () => {
  const base = { x: 0, z: 0, ry: 0 };
  assert.equal(cleanPose({ ...base, glide: true }).glide, true);
  assert.equal(cleanPose({ ...base, glide: 'yes' }).glide, false);
  assert.equal(cleanPose(base).glide, false);
});

test('cleanPose: fly/fish ต้องเป็น true จริงๆ ถึงนับ', () => {
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, fly: true }).fly, true);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, fly: 'yes' }).fly, false);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, fish: true }).fish, true);
  assert.equal(cleanPose({ x: 0, z: 0, ry: 0, fish: 1 }).fish, false);
});
