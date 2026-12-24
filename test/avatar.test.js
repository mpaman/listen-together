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
  assert.deepEqual(randomLook(() => 0), { body: 0, skin: 0, hat: 0, face: 0, back: 0, outfit: 0, cls: 0 });
});

test('cleanLook: เก็บค่าที่ถูก แทนค่าที่ผิดด้วยค่าสุ่ม ตัด key แปลกทิ้ง', () => {
  const look = cleanLook({ body: 3, skin: 99, hat: -1, face: 1.5, cls: 4, evil: 'x' }, () => 0);
  assert.deepEqual(look, { body: 3, skin: 0, hat: 0, face: 0, back: 0, outfit: 0, cls: 4 });
  // คลาสเกินช่วง (มี 5 แบบ: 0..4) → สุ่มแทน
  assert.equal(cleanLook({ cls: 5 }, () => 0).cls, 0);
  // client รุ่นเก่า (ยังไม่มีของบนหลัง/ลายชุด/คลาส) → สุ่มเติมให้ ไม่ปัดทิ้งทั้งตัว
  assert.deepEqual(cleanLook({ body: 2, skin: 1, hat: 3, face: 2 }, () => 0), { body: 2, skin: 1, hat: 3, face: 2, back: 0, outfit: 0, cls: 0 });
  // ตัวโมเดล: สีเสื้อ/ผ้าคลุม 0 = สีเดิม + 10 สี (0..10) · หมวก 7 = ไม่ใส่
  assert.deepEqual(cleanLook({ body: 10, outfit: 10, hat: 7 }, () => 0), { body: 10, skin: 0, hat: 7, face: 0, back: 0, outfit: 10, cls: 0 });
  assert.equal(cleanLook({ hat: 8 }, () => 0).hat, 0);
  assert.ok(inRange(cleanLook('nope')));
  assert.ok(inRange(cleanLook(null)));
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
