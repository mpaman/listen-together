import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTO, cleanSettings, createAutoTier, SENS, TIERS } from '../public/lounge-settings.js';

test('ค่าที่เก็บไว้เสีย → ค่าเริ่มต้น · ความไวไม่เกินขอบ', () => {
  assert.deepEqual(cleanSettings(null), { quality: AUTO, sens: 100 });
  assert.deepEqual(cleanSettings({ quality: 'มั่ว', sens: 'abc' }), { quality: AUTO, sens: 100 });
  assert.equal(cleanSettings({ sens: 9999 }).sens, SENS.max);
  assert.equal(cleanSettings({ sens: 1 }).sens, SENS.min);
  assert.equal(cleanSettings({ sens: '' }).sens, SENS.def); // ลบเลขทิ้งแล้วออกจากช่อง
  assert.equal(cleanSettings({ quality: TIERS[1].label, sens: '85' }).sens, 85);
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

test('อัตโนมัติ: กระตุกชั่วคราวหรือสลับแท็บไม่นับ', () => {
  const auto = createAutoTier({ start: 3, onDrop: () => assert.fail('ไม่ควรลด') });
  let now = play(auto, 60, 10);
  now = play(auto, 15, 2, now); // ช่วงโหลดฉาก
  now = play(auto, 60, 10, now);
  for (let i = 0; i < 20; i += 1) auto.frame((now += 1000)); // แท็บซ่อน เฟรมละวินาที
  play(auto, 60, 10, now);
});
