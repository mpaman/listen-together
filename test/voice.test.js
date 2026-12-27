import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendVoice, cleanVoice, MAX_VOICE_BYTES, MAX_VOICE_SEC, VOICE_HISTORY } from '../server/voice.js';
import { formatDur, pickMime } from '../public/voice.js';
import { createVolume } from '../public/volume.js';

// สร้างไฟล์เสียงปลอมที่หัวไฟล์ถูกต้อง ยาวตามต้องการ
const webm = (size = 1000) => Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(size - 4)]);
const ogg = (size = 1000) => Buffer.concat([Buffer.from('OggS', 'latin1'), Buffer.alloc(size - 4)]);
const mp4 = (size = 1000) => Buffer.concat([Buffer.alloc(4), Buffer.from('ftyp', 'latin1'), Buffer.alloc(size - 8)]);

test('cleanVoice: รับ webm/ogg/mp4 และใช้ mime ตามหัวไฟล์จริง ไม่ใช่ที่ client บอก', () => {
  assert.equal(cleanVoice({ audio: webm(), mime: 'audio/mp4', dur: 3 }).mime, 'audio/webm');
  assert.equal(cleanVoice({ audio: ogg(), dur: 3 }).mime, 'audio/ogg');
  assert.equal(cleanVoice({ audio: mp4(), dur: 3 }).mime, 'audio/mp4');
});

test('cleanVoice: รับ ArrayBuffer/Uint8Array ได้เหมือน Buffer', () => {
  const buf = webm();
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  assert.equal(cleanVoice({ audio: ab, dur: 1 }).audio.length, 1000);
  assert.equal(cleanVoice({ audio: new Uint8Array(ab), dur: 1 }).audio.length, 1000);
});

test('cleanVoice: ไฟล์อื่น/ว่าง/ใหญ่เกิน → error', () => {
  assert.ok(cleanVoice({ audio: Buffer.from('<html>'.padEnd(1000)), dur: 2 }).error);
  assert.ok(cleanVoice({ audio: webm(100), dur: 2 }).error);
  assert.ok(cleanVoice({ audio: webm(MAX_VOICE_BYTES + 1), dur: 2 }).error);
  assert.ok(cleanVoice({ audio: 'not-a-buffer', dur: 2 }).error);
  assert.ok(cleanVoice(null).error);
});

test('cleanVoice: ความยาวต้องเป็นบวก และถูกตัดไม่เกิน 30 วิ', () => {
  assert.ok(cleanVoice({ audio: webm(), dur: 0 }).error);
  assert.ok(cleanVoice({ audio: webm(), dur: 'x' }).error);
  assert.equal(cleanVoice({ audio: webm(), dur: 999 }).dur, MAX_VOICE_SEC);
  assert.equal(cleanVoice({ audio: webm(), dur: 4.26 }).dur, 4.3);
});

test('appendVoice: เก็บแค่คลิปล่าสุด ไม่แก้ Map เดิม', () => {
  let store = new Map();
  for (let i = 1; i <= VOICE_HISTORY + 2; i += 1) store = appendVoice(store, i, { audio: webm(), mime: 'audio/webm' });
  assert.equal(store.size, VOICE_HISTORY);
  assert.equal(store.has(1), false);
  assert.equal(store.has(VOICE_HISTORY + 2), true);
  const before = new Map();
  appendVoice(before, 1, {});
  assert.equal(before.size, 0);
});

test('pickMime: เลือกตัวแรกที่เบราว์เซอร์รองรับ · Safari ได้ mp4 · ไม่มีเลย = ให้เบราว์เซอร์เลือกเอง', () => {
  assert.equal(pickMime(() => true), 'audio/webm;codecs=opus');
  assert.equal(pickMime((m) => m === 'audio/mp4'), 'audio/mp4');
  assert.equal(pickMime(() => false), '');
});

test('formatDur: แสดงเป็น m:ss', () => {
  assert.equal(formatDur(0), '0:00');
  assert.equal(formatDur(4.6), '0:05');
  assert.equal(formatDur(30), '0:30');
  assert.equal(formatDur(75), '1:15');
  assert.equal(formatDur(undefined), '0:00');
});

test('volume.duck: ลดเสียงเพลงชั่วคราวแล้วคืนระดับเดิม โดยไม่จำลง storage', () => {
  const player = { level: null, setVolume(v) { this.level = v; }, mute() {}, unmute() {} };
  const data = {};
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  const volume = createVolume({ getPlayer: () => player, forcedMute: () => false, storage });
  volume.apply();
  assert.equal(player.level, 100);
  volume.duck(true);
  assert.equal(player.level, 25);
  assert.equal(volume.get().level, 100);
  volume.duck(false);
  assert.equal(player.level, 100);
});
