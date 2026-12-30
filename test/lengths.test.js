import test from 'node:test';
import assert from 'node:assert/strict';
import { createLengths, LENGTHS_MAX } from '../server/lengths.js';
import { clockLabel, dayLabel } from '../public/long-list.js';

const id = (n) => `video${String(n).padStart(6, '0')}`;
const reply = (sec) => ({ videoDetails: { lengthSeconds: String(sec) } });

test('ความยาว: ใช้ Data API ก่อน แล้วถาม YouTube Music เฉพาะตัวที่ไม่มี key', async () => {
  const asked = [];
  const call = async (_path, { videoId }) => (asked.push(videoId), reply(200));
  const official = createLengths({ byKey: async (ids) => new Map(ids.map((x) => [x, 180])), call });
  assert.deepEqual(await official([id(1), id(1), 'ไม่ใช่รหัส']), { [id(1)]: 180 });
  assert.equal(asked.length, 0);
  const free = createLengths({ call });
  assert.deepEqual(await free([id(2)]), { [id(2)]: 200 });
  await free([id(2)]);
  assert.equal(asked.length, 1, 'ครั้งที่สองต้องมาจากที่จำไว้');
});

test('ความยาว: Data API ล่มแล้วยังถอยไปถามอีกทาง', async () => {
  const lengths = createLengths({ byKey: async () => { throw new Error('quota'); }, call: async () => reply(90) });
  assert.deepEqual(await lengths([id(3)]), { [id(3)]: 90 });
});

test('ความยาว: ไลฟ์ที่ได้เลขเป็นปีไม่นับ และไม่ถามซ้ำทันที', async () => {
  let calls = 0, at = 0;
  const lengths = createLengths({ call: async () => (calls++, reply(121601512)), now: () => at });
  assert.deepEqual(await lengths([id(4)]), {});
  await lengths([id(4)]);
  assert.equal(calls, 1);
  at = 11 * 60 * 1000;
  await lengths([id(4)]);
  assert.equal(calls, 2);
});

test('ความยาว: โดนบล็อกแล้วหยุดถาม และรับไม่เกินชุดละ 50', async () => {
  let calls = 0;
  const blocked = createLengths({ call: async () => { calls++; throw new Error('403'); } });
  assert.deepEqual(await blocked(Array.from({ length: 80 }, (_, i) => id(i))), {});
  assert.ok(calls <= 6);
  const many = createLengths({ call: async () => reply(100) });
  assert.equal(Object.keys(await many(Array.from({ length: 80 }, (_, i) => id(i)))).length, LENGTHS_MAX);
});

test('หัววันของฟังล่าสุดเป็นวันจริง', () => {
  const now = new Date(2026, 11, 24, 0, 30).getTime();
  const on = (...date) => dayLabel(new Date(...date).getTime(), now);
  assert.equal(dayLabel(now - 60_000, now), 'วันนี้');
  assert.equal(dayLabel(now - 3_600_000, now), 'เมื่อวาน');
  assert.equal(on(2026, 11, 22, 23, 59), 'อังคาร 22 ธ.ค.');
  assert.equal(on(2026, 9, 29, 8, 0), 'พฤหัสบดี 29 ต.ค.');
  assert.equal(on(2025, 11, 31, 20, 0), 'พุธ 31 ธ.ค. 2025', 'คนละปีต้องบอกปี ไม่งั้นดูเหมือนเพิ่งฟัง');
  assert.equal(dayLabel(undefined, now), 'ก่อนหน้านี้');
});

test('เวลาที่ฟังเป็นแบบ 24 ชั่วโมง · เพลงเก่าที่ไม่มีเวลาไม่แสดงอะไร', () => {
  assert.equal(clockLabel(new Date(2026, 11, 24, 9, 5).getTime()), '09:05 น.');
  assert.equal(clockLabel(new Date(2026, 11, 24, 0, 0).getTime()), '00:00 น.');
  assert.equal(clockLabel(undefined), '');
});
