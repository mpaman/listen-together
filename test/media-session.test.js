import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMediaSession } from '../public/media-session.js';

const SONG = { id: 'a', videoId: 'v1', title: 'เพลงหนึ่ง', channel: 'วง ก - Topic' };
const NEXT = { id: 'b', videoId: 'v2', title: 'เพลงสอง', channel: 'วง ข' };

function setup({ refuse = false, hasSilence = true } = {}) {
  const sent = [], handlers = {}, positions = [], waiting = [];
  const session = {
    setActionHandler: (name, fn) => (handlers[name] = fn),
    setPositionState: (s) => positions.push(s),
  };
  const silence = { paused: true, refuse, play() { if (this.refuse) return Promise.reject(new Error('NotAllowedError')); this.paused = false; return Promise.resolve(); }, pause() { this.paused = true; } };
  const media = createMediaSession({
    onAction: (a) => sent.push(a), session, silence: hasSilence ? silence : null,
    makeMetadata: (m) => m, onNextPress: (fn) => waiting.push(fn),
  });
  return { media, sent, handlers, positions, session, silence, press: () => waiting.splice(0).forEach((fn) => fn()) };
}
const settle = () => new Promise((done) => setImmediate(done));

test('ปุ่มก่อนหน้า ถัดไป เล่น หยุด ในแถบสื่อส่งคำสั่งตรงตามปุ่ม', () => {
  const { handlers, sent } = setup();
  handlers.nexttrack();
  handlers.previoustrack();
  handlers.pause();
  handlers.pause(); // กดซ้ำต้องยังเป็นหยุด ไม่สลับเป็นเล่น
  handlers.play();
  assert.deepEqual(sent.map((a) => a.type), ['next', 'prev', 'pause', 'pause', 'play']);
});

test('ลากเวลาในแถบสื่อ เลื่อนเพลงไปตรงนั้น', () => {
  const { handlers, sent } = setup();
  handlers.seekto({ seekTime: 42.5 });
  assert.deepEqual(sent, [{ type: 'seek', position: 42.5 }]);
});

test('เสียงเงียบเล่นและหยุดตามห้อง แถบสื่อจึงเป็นของเว็บเราและบอกสถานะถูก', () => {
  const { media, silence, session } = setup();
  media.update(SONG, true);
  assert.equal(silence.paused, false);
  assert.equal(session.metadata.title, 'เพลงหนึ่ง');
  assert.equal(session.metadata.artist, 'วง ก');
  media.update(SONG, false);
  assert.equal(silence.paused, true);
  assert.equal(session.playbackState, 'paused');
  media.update(null, false);
  assert.equal(session.playbackState, 'none');
  assert.equal(session.metadata, null);
});

test('มี host คุมเพลง ไม่แย่งแถบสื่อ เพราะปุ่มกดไปก็ไม่มีผล', () => {
  const { media, silence } = setup();
  media.update(SONG, true);
  media.update(SONG, true, { mine: false });
  assert.equal(silence.paused, true);
});

test('เบราว์เซอร์ไม่ยอมให้เริ่มเสียงเอง ลองใหม่ตอนกดครั้งถัดไป และไม่เล่นถ้าหยุดไปแล้ว', async () => {
  const { media, silence, press } = setup({ refuse: true });
  media.update(SONG, true);
  await settle();
  silence.refuse = false;
  press();
  assert.equal(silence.paused, false);

  const late = setup({ refuse: true });
  late.media.update(SONG, true);
  await settle();
  late.media.update(SONG, false);
  late.silence.refuse = false;
  late.press();
  assert.equal(late.silence.paused, true);
});

test('เวลาในแถบสื่อเป็นของเพลง และส่งใหม่เฉพาะตอนที่เปลี่ยนจริง', () => {
  const { media, positions } = setup();
  let now = 0;
  const at = (position, extra = {}) => media.progress({ position, duration: 200, isPlaying: true, now, ...extra });
  media.update(SONG, true);
  at(10);
  now = 4000;
  at(14.1);
  assert.equal(positions.length, 1); // เดินตามปกติ ไม่ต้องส่ง
  assert.deepEqual(positions[0], { duration: 200, position: 10, playbackRate: 1 });
  at(90);
  assert.equal(positions.length, 2); // มีคนเลื่อนเพลง
  at(90, { isPlaying: false });
  assert.equal(positions.length, 3);
  media.update(NEXT, true);
  at(0);
  assert.equal(positions.length, 4);
  at(500);
  assert.equal(positions.at(-1).position, 200); // เกินความยาว เบราว์เซอร์จะโยน error
  const count = positions.length;
  at(5, { duration: 0 });
  assert.equal(positions.length, count); // ยังไม่รู้ความยาว
});

test('ไม่มีเสียงเงียบ (มือถือ) ยังตั้งชื่อเพลงและปุ่มได้เหมือนเดิม แต่ไม่ส่งเวลา', () => {
  const { media, session, positions } = setup({ hasSilence: false });
  media.update(SONG, true);
  media.progress({ position: 1, duration: 200, isPlaying: true, now: 0 });
  assert.equal(session.metadata.title, 'เพลงหนึ่ง');
  assert.equal(positions.length, 0);
});

test('เบราว์เซอร์ไม่มี Media Session ใช้งานต่อได้', () => {
  const media = createMediaSession({ onAction() {}, session: undefined, silence: null });
  media.update(SONG, true);
  media.progress({ position: 1, duration: 2, isPlaying: true, now: 0 });
});
