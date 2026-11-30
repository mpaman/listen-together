import test from 'node:test';
import assert from 'node:assert/strict';
import { audienceOf, createArena, forfeit, joinQueue, watchRoom, watchTarget } from '../server/duel.js';

function arenaWithMatch() {
  const arena = createArena({ map: 'stone' });
  joinQueue(arena, 'a', 'เอ', 0, 'sword');
  const { match } = joinQueue(arena, 'b', 'บี', 0, 'bow');
  return { arena, match };
}

test('คนนอกดูแมตช์ที่กำลังแข่งได้', () => {
  const { arena, match } = arenaWithMatch();
  assert.equal(watchTarget(arena, 'c', match.id).match, match);
});

test('คนที่กำลังสู้อยู่ดูแมตช์ไม่ได้', () => {
  const { arena, match } = arenaWithMatch();
  assert.ok(watchTarget(arena, 'a', match.id).error);
});

test('ดูแมตช์ที่ไม่มีอยู่หรือเลขแมตช์ผิดรูปไม่ได้', () => {
  const { arena, match } = arenaWithMatch();
  for (const bad of [999, null, undefined, String(match.id), {}]) {
    assert.ok(watchTarget(arena, 'c', bad).error, `matchId = ${JSON.stringify(bad)}`);
  }
});

test('ดูแมตช์ที่จบแล้วไม่ได้', () => {
  const { arena, match } = arenaWithMatch();
  forfeit(arena, 'a', 10);
  assert.ok(watchTarget(arena, 'c', match.id).error);
});

test('ผู้รับเหตุการณ์ในลาน = คนสู้สองคน + กลุ่มคนดูของแมตช์นั้น', () => {
  const { match } = arenaWithMatch();
  assert.deepEqual(audienceOf('room1', match), ['a', 'b', watchRoom('room1', match.id)]);
});

test('กลุ่มคนดูแยกตามห้องและแมตช์', () => {
  assert.notEqual(watchRoom('room1', 1), watchRoom('room2', 1));
  assert.notEqual(watchRoom('room1', 1), watchRoom('room1', 2));
});
