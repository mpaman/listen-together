// แชทในเกม: สถานะกำลังพิมพ์ เวลาที่คำพูดค้าง และกล่องที่ต้องไม่ตกขอบจอ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTypingGate, TYPING_BURST, TYPING_WINDOW_MS } from '../server/typing.js';
import { createTypingSender } from '../public/typing.js';
import { clip, MAX_LETTERS, readMs, shiftInside } from '../public/speech.js';
import { colorOf } from '../public/game-chat.js';

test('server ส่งต่อแค่พิมพ์อยู่หรือไม่ และไม่ส่ง "เลิกพิมพ์" ให้คนที่ไม่ได้เริ่ม', () => {
  const gate = createTypingGate();
  assert.equal(gate(false, 0), null);
  assert.equal(gate(true, 1), true);
  assert.equal(gate(true, 2), true, 'ส่งซ้ำเพื่อต่ออายุได้');
  assert.equal(gate(false, 3), false);
  assert.equal(gate(false, 4), null);
  assert.equal(gate({ text: 'ความลับ' }, 5), null, 'ค่าแปลกถือว่าไม่ได้พิมพ์');
});

test('ส่งสถานะรัวเกินกำหนดถูกทิ้ง พ้นช่วงแล้วส่งได้อีก', () => {
  const gate = createTypingGate();
  for (let i = 0; i < TYPING_BURST; i += 1) assert.equal(gate(true, i), true);
  assert.equal(gate(true, TYPING_BURST), null);
  assert.equal(gate(true, TYPING_WINDOW_MS * 2), true);
});

test('พิมพ์ต่อเนื่องส่งเป็นระยะ ไม่ส่งทุกตัวอักษร · ลบจนว่างหรือส่งแล้ว = เลิก', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sent = [];
  let now = 0;
  const typing = createTypingSender((on) => sent.push(on), () => now);
  typing.input('ส');
  typing.input('สว');
  assert.deepEqual(sent, [true]);
  now = 3000;
  typing.input('สวั');
  assert.deepEqual(sent, [true, true]);
  typing.input('   ');
  assert.deepEqual(sent, [true, true, false]);
  typing.stop();
  assert.equal(sent.length, 3, 'หยุดซ้ำไม่ส่งซ้ำ');
  typing.input('ค้างไว้');
  t.mock.timers.tick(4000);
  assert.deepEqual(sent.slice(3), [true, false], 'หยุดพิมพ์นาน จุดต้องหายแม้ข้อความยังค้าง');
});

test('ข้อความยาวค้างนานกว่า แต่มีเพดาน และตัดท้ายโดยสระไม่หลุดจากพยัญชนะ', () => {
  assert.ok(readMs('ได้') < readMs('มานั่งโซฟาฝั่งนี้สิ เพลงกำลังจะเข้าฮุค'));
  assert.equal(readMs('ก'.repeat(300)), 11_000);
  assert.equal(clip('สั้น'), 'สั้น');
  assert.equal(clip('กี่'.repeat(MAX_LETTERS + 5)), `${'กี่'.repeat(MAX_LETTERS)}…`);
});

test('กล่องคำพูดอยู่ในจอเสมอ', () => {
  assert.equal(shiftInside(500, 200, 1000), 0);
  assert.equal(shiftInside(50, 200, 1000), 58);
  assert.equal(shiftInside(980, 200, 1000), -88);
  assert.equal(shiftInside(100, 400, 300), 108, 'กว้างกว่าจอ ชิดซ้ายให้อ่านต้นประโยคได้');
});

test('ชื่อเดิมได้สีเดิม', () => {
  assert.equal(colorOf('บอส'), colorOf('บอส'));
  assert.match(colorOf(''), /^#[0-9a-f]{6}$/);
});
