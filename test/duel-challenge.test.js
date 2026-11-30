import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptChallenge, cancelChallenge, CHALLENGE_TTL_MS, createArena, declineChallenge, DECLINE_COOLDOWN_MS,
  forfeit, joinQueue, MAX_MATCHES, queueNames, sendChallenge,
} from '../server/duel.js';

const A = { id: 'a', name: 'เอ', cls: 'sword' };
const B = { id: 'b', name: 'บี', cls: 'bow' };
const C = { id: 'c', name: 'ซี', cls: 'staff' };
const arena = () => createArena({ map: 'stone' });

test('ท้าแล้วอีกฝ่ายรับ = ได้แมตช์ของสองคนนั้นพร้อมอาชีพที่เลือก', () => {
  const room = arena();
  assert.equal(sendChallenge(room, A, 'b', 0).sent, true);
  assert.equal(room.matches.size, 0);
  const { match } = acceptChallenge(room, B, 'a', 1000);
  assert.deepEqual(match.order, ['a', 'b']);
  assert.equal(match.fighters.a.cls, 'sword');
  assert.equal(match.fighters.b.cls, 'bow');
});

test('ท้าตัวเองไม่ได้', () => {
  assert.ok(sendChallenge(arena(), A, 'a', 0).error);
});

test('คนที่กำลังสู้อยู่ ทั้งท้าและถูกท้าไม่ได้', () => {
  const room = arena();
  joinQueue(room, 'a', 'เอ', 0);
  joinQueue(room, 'b', 'บี', 0);
  assert.ok(sendChallenge(room, A, 'c', 0).error);
  assert.ok(sendChallenge(room, C, 'b', 0).error);
});

test('รับคำท้าที่ไม่มีจริง หรือที่ท้าคนอื่น ไม่ได้', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  assert.ok(acceptChallenge(room, C, 'a', 1).error);
  assert.ok(acceptChallenge(room, B, 'c', 1).error);
  assert.equal(room.matches.size, 0);
});

test('คำท้าหมดอายุแล้วรับไม่ได้', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  assert.ok(acceptChallenge(room, B, 'a', CHALLENGE_TTL_MS + 1).error);
});

test('สองคนท้ากันเอง = เริ่มเลย', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  const { match } = sendChallenge(room, B, 'a', 10);
  assert.deepEqual(match.order, ['a', 'b']);
});

test('ท้าซ้ำคนเดิมไม่ส่งคำท้าใหม่', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  assert.equal(sendChallenge(room, A, 'b', 10).repeat, true);
});

test('เปลี่ยนไปท้าคนใหม่ = คำท้าเก่าถูกยกเลิก และบอกว่าเคยท้าใคร', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  assert.equal(sendChallenge(room, A, 'c', 10).replaced, 'b');
  assert.ok(acceptChallenge(room, B, 'a', 20).error);
  assert.ok(acceptChallenge(room, C, 'a', 20).match);
});

test('ยกเลิกคำท้าของตัวเอง = บอกว่าท้าใครไว้ และรับไม่ได้อีก', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  assert.equal(cancelChallenge(room, 'a'), 'b');
  assert.equal(cancelChallenge(room, 'a'), null);
  assert.ok(acceptChallenge(room, B, 'a', 1).error);
});

test('ปฏิเสธแล้วท้าคนเดิมซ้ำทันทีไม่ได้ (กันกวน) พ้นช่วงพักแล้วท้าได้', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  assert.equal(declineChallenge(room, 'b', 'a', 100), true);
  assert.ok(sendChallenge(room, A, 'b', 200).error);
  assert.equal(sendChallenge(room, A, 'c', 200).sent, true);
  assert.equal(sendChallenge(room, A, 'b', 100 + DECLINE_COOLDOWN_MS + 1).sent, true);
});

test('ปฏิเสธคำท้าที่ไม่มีจริง = false', () => {
  assert.equal(declineChallenge(arena(), 'b', 'a', 0), false);
});

test('รับคำท้าแล้วทั้งคู่ออกจากคิว และคำท้าอื่นของสองคนนี้หายไป', () => {
  const room = arena();
  joinQueue(room, 'a', 'เอ', 0);
  sendChallenge(room, C, 'b', 0);
  sendChallenge(room, A, 'b', 0);
  assert.ok(acceptChallenge(room, B, 'a', 1).match);
  assert.deepEqual(queueNames(room), []);
  assert.ok(acceptChallenge(room, B, 'c', 2).error);
});

test('คนท้าออกจากห้อง = คำท้าหายไป', () => {
  const room = arena();
  sendChallenge(room, A, 'b', 0);
  forfeit(room, 'a', 1);
  assert.ok(acceptChallenge(room, B, 'a', 2).error);
});

test('ลานเต็มแล้วรับคำท้าไม่ได้ และคำท้ายังอยู่ให้กดใหม่', () => {
  const room = arena();
  for (let i = 0; i < MAX_MATCHES; i += 1) {
    joinQueue(room, `x${i}`, `x${i}`, 0);
    joinQueue(room, `y${i}`, `y${i}`, 0);
  }
  sendChallenge(room, A, 'b', 0);
  assert.ok(acceptChallenge(room, B, 'a', 1).error);
  forfeit(room, 'x0', 2);
  room.matches.delete(1);
  assert.ok(acceptChallenge(room, B, 'a', 3).match);
});
