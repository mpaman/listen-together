// โหมดเหลือคนสุดท้าย: ทุกคนเป็นศัตรูกัน ล้มแล้วตกรอบ คนสุดท้ายชนะ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arenaTints } from '../public/arena-outfit.js';
import { BIG_MAPS, BODY_RADIUS, clampArena, halfOf, isBigMap, orbSpot, STORM, stormRadius, withWalls, COUNTDOWN_MS, FFA, inPillar, MAP_KINDS, obstaclesOf } from '../public/arena-rules.js';
import { attack, createArena, ffaView, forfeit, joinFfa, joinQueue, joinTeam, matchOf, publicMatch, setPose, startFfa, stepDuel } from '../server/duel.js';
import { startFfaMatch, tickBot } from '../server/duel-bot.js';
import { ffaSpawns } from '../server/duel-ffa.js';

const TICK = 50;
function room(n = 4, cls = 'sword') {
  const arena = createArena({ map: 'stone' });
  const ids = 'abcdef'.slice(0, n).split('');
  for (const id of ids) assert.ok(joinFfa(arena, { id, name: id.toUpperCase(), cls }).joined);
  const { match } = startFfa(arena, 'a', 0);
  stepDuel(arena, COUNTDOWN_MS);
  return { arena, match, ids, now: COUNTDOWN_MS };
}
// by ฟัน target จนล้ม · คืนเหตุการณ์
function knock(r, by, target) {
  const { match } = r;
  for (const id of r.ids) if (match.fighters[id].hp > 0) setPose(match, id, { x: -7 + r.ids.indexOf(id) * 2.8, y: 0, z: -7.5, ry: 0 });
  setPose(match, by, { x: 0, y: 0, z: 0, ry: 0 });
  setPose(match, target, { x: 0, y: 0, z: 1.2, ry: Math.PI });
  match.fighters[target].hp = 1;
  match.fighters[by].readyAt = 0;
  const swing = attack(match, by, 0, r.now);
  assert.ok(swing, `${by} ตีไม่ได้`);
  r.now += swing.windup + TICK;
  return stepDuel(r.arena, r.now);
}

test('ห้องรอ: เข้าได้ถึงหกคน รอได้ทีละที่ คนไม่พอเริ่มไม่ได้ คนนอกห้องกดเริ่มไม่ได้', () => {
  const arena = createArena({ map: 'stone' });
  for (const id of ['a', 'b']) joinFfa(arena, { id, name: id, cls: 'bow' });
  assert.ok(startFfa(arena, 'a', 0).error);
  joinTeam(arena, { id: 'b', name: 'b', cls: 'bow' }, 0, 0);
  assert.deepEqual(ffaView(arena).map((p) => p.id), ['a']);
  joinQueue(arena, 'a', 'a', 0);
  assert.deepEqual(ffaView(arena), []);
  for (const id of 'cdefgh') joinFfa(arena, { id, name: id, cls: 'bow' });
  assert.ok(joinFfa(arena, { id: 'i', name: 'i' }).error);
  assert.ok(startFfa(arena, 'zz', 0).error);
  joinFfa(arena, { id: 'c', name: 'c', cls: 'staff' });
  assert.equal(ffaView(arena).length, FFA.max);
  assert.equal(ffaView(arena)[0].cls, 'staff', 'เปลี่ยนอาชีพระหว่างรอไม่เสียที่');
});
test('จุดเกิด: ทุกจำนวนคน ทุกแมพ อยู่ในลาน ไม่ทับเสา และไม่เกิดติดกัน', () => {
  for (const map of [...MAP_KINDS, ...BIG_MAPS]) for (let n = FFA.min; n <= FFA.max; n += 1) {
    const at = ffaSpawns(n, obstaclesOf(map));
    for (const [i, p] of at.entries()) {
      assert.ok(p.x === clampArena(p.x, halfOf(obstaclesOf(map))) && p.z === clampArena(p.z, halfOf(obstaclesOf(map))) && !inPillar(p.x, p.z, BODY_RADIUS, obstaclesOf(map)), `${map} ${n}`);
      for (const q of at.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 5, `${map} ${n} ชิดกันไป`);
    }
  }
});
test('ล้มแล้วตกรอบ คนล้มได้เลือดกับเกจ · เหลือคนเดียวจบ อันดับครบไม่ซ้ำ', () => {
  const r = room(4);
  assert.equal(publicMatch(r.match, r.now).teams, false);
  r.match.fighters.a.hp = 40;
  const ev = knock(r, 'a', 'b');
  assert.deepEqual(ev.filter((e) => e.type === 'ko').map(({ id, by, place, left }) => [id, by, place, left]), [['b', 'a', 4, 3]]);
  assert.equal(r.match.fighters.a.hp, 40 + FFA.heal);
  assert.equal(r.match.phase, 'fight');
  assert.equal(attack(r.match, 'b', 0, r.now + 2000), null, 'ตกรอบแล้วต้องตีไม่ได้');
  knock(r, 'c', 'a');
  const last = knock(r, 'c', 'd');
  const end = last.find((e) => e.type === 'end');
  assert.deepEqual([end.winnerId, end.winners, end.reason], ['c', ['c'], 'ko']);
  assert.deepEqual(r.ids.map((id) => r.match.fighters[id].place), [3, 4, 1, 2]);
  assert.equal(r.match.fighters.c.kills, 2);
  assert.equal(r.arena.wins.get('C'), 1);
});
test('ออกกลางคัน = ตกรอบ · คนที่ตกรอบแล้วกดออก แมตช์เดินต่อและอันดับไม่เพี้ยน', () => {
  const r = room(4);
  knock(r, 'a', 'b');
  assert.deepEqual(forfeit(r.arena, 'b', r.now).map((e) => e.type), ['left']);
  assert.equal(matchOf(r.arena, 'b'), null);
  assert.equal(r.match.phase, 'fight');
  forfeit(r.arena, 'c', r.now);
  assert.equal(r.match.fighters.c.place, 3);
  const end = forfeit(r.arena, 'd', r.now).find((e) => e.type === 'end');
  assert.equal(end.winnerId, 'a');
});
test('ช่วงเดือด: ไม่มีใครสู้กันก็จบเองและมีผู้ชนะคนเดียวเสมอ แม้เลือดเท่ากัน', () => {
  const r = room(5);
  const kinds = [];
  for (let t = r.now; t < r.now + FFA.heatAt + 80_000 && r.match.phase === 'fight'; t += 250) kinds.push(...stepDuel(r.arena, t));
  assert.equal(kinds.filter((e) => e.type === 'heat').length, 1);
  assert.equal(kinds.filter((e) => e.type === 'end').length, 1);
  assert.deepEqual(r.ids.map((id) => r.match.fighters[id].place).sort(), [1, 2, 3, 4, 5]);
});
test('เล่นคนเดียวกับ NPC ได้: บอททุกตัวสู้กันเอง จนเหลือคนสุดท้าย ไม่ค้าง ไม่นับสถิติ', () => {
  for (const seed of [3, 11]) {
    let s = seed;
    const rand = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const arena = createArena();
    joinFfa(arena, { id: 'me', name: 'ME', cls: 'hammer' });
    const { match } = startFfaMatch(arena, 'me', 5, 0, () => ({}), rand);
    assert.equal(match.order.length, 6);
    let t = 0;
    const all = [];
    for (; t < 200_000 && match.phase !== 'over'; t += TICK) all.push(...tickBot(arena, t, TICK / 1000), ...stepDuel(arena, t));
    assert.equal(match.phase, 'over', 'ต้องจบเอง');
    assert.equal(all.filter((e) => e.type === 'ko').length, 5);
    assert.ok(all.some((e) => e.type === 'hit' && e.by.startsWith('npc:') && e.target.startsWith('npc:')), 'บอทต้องตีกันเอง ไม่รุมคนเดียว');
    assert.equal(arena.wins.size, 0);
  }
});
test('อาชีพเดียวกันหกคน ใส่ชุดคนละสีทุกคน', () => {
  const six = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, cls: 'bow' }));
  for (const id of [1, 7, 42, 99]) assert.equal(new Set(arenaTints(id, six).values()).size, 6);
});

const bigRoom = (map, ids = 'abc') => {
  const arena = createArena({ map });
  for (const id of ids) joinFfa(arena, { id, name: id.toUpperCase(), cls: 'bow' });
  const { match } = startFfa(arena, ids[0], 0);
  stepDuel(arena, COUNTDOWN_MS);
  return { arena, match };
};
test('ลานใหญ่: โหมดนี้ได้ลานใหญ่เสมอ ส่วน 1v1 กับ 2v2 ไม่มีวันได้', () => {
  for (let i = 0; i < 30; i += 1) {
    const arena = createArena();
    for (const id of 'abc') joinFfa(arena, { id, name: id, cls: 'bow' });
    assert.ok(isBigMap(startFfa(arena, 'a', 0).match.map));
    joinQueue(arena, 'x', 'x', 0);
    assert.equal(isBigMap(joinQueue(arena, 'y', 'y', 0).match.map), false);
  }
});
test('ลานใหญ่: ของวางสมมาตรสี่ทิศ ลูกแก้วโผล่ที่ว่าง เดินได้ถึงขอบใหม่ แต่ไม่เลย', () => {
  for (const map of BIG_MAPS) {
    const obstacles = obstaclesOf(map);
    const half = halfOf(obstacles);
    for (const p of obstacles) assert.ok(obstacles.some((q) => Math.abs(q.x + p.z) < 1e-9 && Math.abs(q.z - p.x) < 1e-9 && q.sx === p.sz), `${map} ไม่สมมาตร`);
    for (let n = 0; n < 4; n += 1) { const o = orbSpot(map, n); assert.ok(!inPillar(o.x, o.z, 0.9, obstacles), `${map} ลูกแก้วทับของ`); }
    const { match } = bigRoom(map);
    assert.equal(setPose(match, 'a', { x: 13, y: 0, z: 4, ry: 0 }).x, 13);
    assert.equal(setPose(match, 'a', { x: 99, y: 0, z: 4, ry: 0 }).x, half - BODY_RADIUS);
    // กำแพงของผู้เล่นเพิ่มเข้ามา ขนาดลานต้องไม่หดกลับ
    assert.equal(halfOf(withWalls(obstacles, [{ x: 0, z: 0, sx: 1, sz: 1 }])), half);
  }
});
test('ลูกยิงบินเลยขอบลานเดิมได้ในลานใหญ่', () => {
  const { arena, match } = bigRoom('shrine');
  setPose(match, 'a', { x: 3.5, y: 0, z: 5, ry: 0 });
  setPose(match, 'b', { x: 3.5, y: 0, z: 13, ry: 0 });
  setPose(match, 'c', { x: -12, y: 0, z: -12, ry: 0 });
  attack(match, 'a', 0, COUNTDOWN_MS + 50);
  const all = [];
  for (let t = COUNTDOWN_MS + 50; t < COUNTDOWN_MS + 1500; t += TICK) all.push(...stepDuel(arena, t));
  assert.ok(all.some((e) => e.type === 'hit' && e.target === 'b'));
});
test('วงพายุ: เริ่มนอกมุมลาน บีบจนเหลือกลางลาน คนนอกวงเสียเลือด คนในวงไม่เสีย และมีผู้ชนะเสมอ', () => {
  for (const map of BIG_MAPS) {
    const half = halfOf(obstaclesOf(map));
    assert.ok(stormRadius(half, STORM.at) > (half - BODY_RADIUS) * Math.SQRT2);
    assert.equal(stormRadius(half, STORM.until + 9999), STORM.to);
  }
  const { arena, match } = bigRoom('shrine');
  setPose(match, 'a', { x: 0, y: 0, z: 0, ry: 0 });
  const out = [];
  for (let t = COUNTDOWN_MS; t < COUNTDOWN_MS + FFA.heatAt - 1000 && match.phase === 'fight'; t += 250) out.push(...stepDuel(arena, t));
  const hurt = new Set(out.filter((e) => e.type === 'dot').map((e) => e.target));
  assert.deepEqual([...hurt].sort(), ['b', 'c']);
  assert.equal(out.filter((e) => e.type === 'storm').length, 1);
  assert.equal(out.find((e) => e.type === 'end').winnerId, 'a');
  assert.deepEqual('abc'.split('').map((id) => match.fighters[id].place).sort(), [1, 2, 3]);
});
