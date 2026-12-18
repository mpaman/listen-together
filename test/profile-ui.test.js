import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMALS, AVATAR_BG, lookOf, photoOf, setFace, setRoomLooks } from '../public/animal-avatar.js';
import { menuPlace } from '../public/library-menu.js';
import { marqueePlan } from '../public/marquee.js';
import { createProfileSync } from '../public/profile-sync.js';
import { cleanFace } from '../server/face.js';

test('จำนวนสัตว์กับสีฝั่งเซิร์ฟเวอร์ตรงกับหน้าเว็บ', () => {
  assert.ok(cleanFace(`a:${ANIMALS.length - 1}:${AVATAR_BG.length - 1}`));
  assert.equal(cleanFace(`a:${ANIMALS.length}:0`), undefined);
  assert.equal(cleanFace(`a:0:${AVATAR_BG.length}`), undefined);
});

test('คนที่เลือกรูปเองได้ตามที่เลือก คนอื่นในห้องเลี่ยงให้', () => {
  const taken = lookOf('เบส');
  setFace('แมน', `a:${taken.animal}:${taken.color}`);
  setRoomLooks(['เบส', 'แมน']);
  assert.deepEqual(lookOf('แมน'), taken);
  assert.notEqual(lookOf('เบส').animal, taken.animal);
  setFace('แมน', 'data:image/jpeg;base64,/9j/AAAA');
  assert.ok(photoOf('แมน'));
  setFace('แมน', null);
  assert.equal(photoOf('แมน'), null);
});

test('ชื่อที่พอดีช่องไม่วิ่ง ชื่อยาววิ่งแล้วกลับที่เดิม', () => {
  assert.equal(marqueePlan(0), null);
  const { frames, duration } = marqueePlan(200);
  assert.ok(duration > 3000);
  assert.equal(frames.at(-1).transform, 'none');
  assert.deepEqual(frames.map(f => f.offset), frames.map(f => f.offset).toSorted((a, b) => a - b));
});

test('เมนูไม่ล้นจอและเด้งขึ้นเมื่อด้านล่างไม่พอ', () => {
  const screen = { width: 375, height: 800 };
  const menu = { width: 220, height: 200 };
  assert.deepEqual(menuPlace({ right: 360, top: 100, bottom: 144 }, menu, screen), { left: 140, top: 150 });
  assert.deepEqual(menuPlace({ right: 100, top: 700, bottom: 744 }, menu, screen), { left: 8, top: 494 });
});

test('อีกเครื่องแก้โปรไฟล์ไปแล้ว การเปลี่ยนกลับเป็นค่าเดิมต้องถูกส่ง', async () => {
  const sent = [];
  const first = { name: 'DJ', look: { cls: 1 }, avatar: null };
  const sync = createProfileSync({ saved: first, write: async profile => { sent.push(profile); }, delay: 0 });
  sync.seen({ name: 'DJ', avatar: 'a:1:1' });
  sync.push(first);
  await sync.settle();
  assert.deepEqual(sent, [first]);
});
