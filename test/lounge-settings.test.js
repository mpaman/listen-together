import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO, cleanSettings, createAutoTier, isMac, SENS, TIERS } from '../public/lounge-settings.js';

test('ค่าที่เก็บไว้เสีย → ค่าเริ่มต้น · ความไวไม่เกินขอบ', () => {
  assert.deepEqual(cleanSettings(null, false), { quality: AUTO, sens: 100, drag: false, tips: true, aim: true });
  assert.deepEqual(cleanSettings({ quality: 'มั่ว', sens: 'abc', drag: 'ใช่', tips: 'ไม่' }, false), { quality: AUTO, sens: 100, drag: false, tips: true, aim: true });
  assert.equal(cleanSettings({ sens: 9999 }).sens, SENS.max);
  assert.equal(cleanSettings({ sens: 1 }).sens, SENS.min);
  assert.equal(cleanSettings({ sens: '' }).sens, SENS.def); // ลบเลขทิ้งแล้วออกจากช่อง
  assert.equal(cleanSettings({ quality: TIERS[1].label, sens: '85' }).sens, 85);
});

test('ปิดการสอนแล้วจำไว้', () => {
  assert.equal(cleanSettings({ tips: false }, false).tips, false);
  assert.equal(cleanSettings({ aim: false }, false).aim, false);
  assert.equal(cleanSettings({ tips: true }, false).tips, true);
});

test('ไม่ล็อกเมาส์: Mac เปิดให้เอง · เลือกเองแล้วยึดที่เลือก · iPad ไม่นับเป็น Mac', () => {
  assert.equal(cleanSettings(null, true).drag, true);
  assert.equal(cleanSettings({ drag: false }, true).drag, false);
  assert.equal(cleanSettings({ drag: true }, false).drag, true);
  assert.equal(isMac({ platform: 'MacIntel', maxTouchPoints: 0 }), true);
  assert.equal(isMac({ platform: 'MacIntel', maxTouchPoints: 5 }), false);
  assert.equal(isMac({ platform: 'Win32', maxTouchPoints: 0 }), false);
  assert.equal(isMac({}), false);
});

function play(auto, fps, seconds, from = 0) {
  let now = from;
  for (let i = 0; i < fps * seconds; i += 1) auto.frame((now += 1000 / fps));
  return now;
}

test('อัตโนมัติ: ช้าต่อเนื่องลดทีละระดับจนสุด · ลื่นไม่ลด', () => {
  const drops = [];
  const slow = createAutoTier({ start: 3, onDrop: (t) => drops.push(t) });
  play(slow, 20, 60);
  assert.deepEqual(drops, [2, 1, 0]);
  const ok = createAutoTier({ start: 3, onDrop: () => assert.fail('ไม่ควรลด') });
  play(ok, 60, 60);
});

test('อัตโนมัติ: ค้างแถว 40 เฟรมถือว่าช้า ต้องลด (การ์ดจอออนบอร์ดที่คมสุดได้ราวนี้)', () => {
  const drops = [];
  const auto = createAutoTier({ start: 3, onDrop: (t) => drops.push(t) });
  const now = play(auto, 42, 6);
  assert.deepEqual(drops, [2]);
  play(auto, 60, 30, now); // ลดแล้วลื่น หยุดที่ระดับนั้น
  assert.deepEqual(drops, [2]);
});

test('อัตโนมัติ: กระตุกชั่วคราวหรือสลับแท็บไม่นับ', () => {
  const auto = createAutoTier({ start: 3, onDrop: () => assert.fail('ไม่ควรลด') });
  let now = play(auto, 60, 10);
  now = play(auto, 15, 2, now); // ช่วงโหลดฉาก
  now = play(auto, 60, 10, now);
  for (let i = 0; i < 20; i += 1) auto.frame((now += 1000)); // แท็บซ่อน เฟรมละวินาที
  play(auto, 60, 10, now);
});
