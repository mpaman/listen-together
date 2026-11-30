import test from 'node:test';
import assert from 'node:assert/strict';
import {
  act, attack, createArena, forfeit, isFighter, joinQueue, joinTeam, leaveTeam, lobbyView, matchOf, publicMatch,
  queueNames, setPose, stepDuel, useSkill, audienceOf, acceptChallenge, sendChallenge,
} from '../server/duel.js';
import {
  ARENA_MAPS, COUNTDOWN_MS, FIGHT_MS, HP_MAX, inPillar, MAP_KINDS, REVIVE, TEAM_FIGHT_MS, TEAM_SPAWNS,
} from '../public/arena-rules.js';

const PLAYERS = [['a', 'เอ', 0], ['b', 'บี', 0], ['c', 'ซี', 1], ['d', 'ดี', 1]];
const arena = () => createArena({ map: 'stone' });
const join = (room, [id, name, team], now = 0, cls = 'sword') => joinTeam(room, { id, name, cls }, team, now);

// เริ่มแมตช์ a+b ปะทะ c+d แล้วข้ามนับถอยหลัง · แยกทุกคนออกห่างกันก่อน
function fighting() {
  const room = arena();
  for (const p of PLAYERS) join(room, p);
  stepDuel(room, COUNTDOWN_MS);
  const { match } = room;
  const place = (id, x, z, ry = 0) => setPose(match, id, { x, y: 0, z, ry });
  place('a', -8, 8);
  place('b', 8, 8);
  place('c', -8, -8);
  place('d', 8, -8);
  return { room, match, place, t: COUNTDOWN_MS };
}
// ให้ by ฟันจนโดนจริง · คืนเหตุการณ์ของ tick ที่โดน
function strike(room, match, by, t, ry = 0) {
  match.fighters[by].readyAt = 0;
  const swing = attack(match, by, ry, t);
  assert.ok(swing, `${by} ตีไม่ได้`);
  return stepDuel(room, t + swing.windup);
}
function down(room, match, place, by, target, t) {
  place(by, 0, 0, 0);
  place(target, 0, 1.2, Math.PI);
  match.fighters[target].hp = 1;
  const events = strike(room, match, by, t);
  place(by, -8, -8);
  return events;
}

test('เลือกฝั่งได้ ครบ 4 คนจึงเริ่ม และแต่ละคนอยู่ทีมที่เลือก', () => {
  const room = arena();
  for (const p of PLAYERS.slice(0, 3)) assert.equal(join(room, p).joined, true);
  assert.equal(room.matches.size, 0);
  const { match } = join(room, PLAYERS[3]);
  assert.equal(match.teams, true);
  assert.deepEqual(match.order.map((id) => match.fighters[id].team), [0, 0, 1, 1]);
  assert.deepEqual(lobbyView(room), [[], []]);
});

test('ฝั่งเต็มแล้วเข้าไม่ได้ ย้ายฝั่งได้ และออกจากห้องรอได้', () => {
  const room = arena();
  join(room, ['a', 'เอ', 0]);
  join(room, ['b', 'บี', 0]);
  assert.ok(join(room, ['c', 'ซี', 0]).error);
  join(room, ['a', 'เอ', 1]);
  assert.deepEqual(lobbyView(room).map((team) => team.map((p) => p.id)), [['b'], ['a']]);
  assert.equal(leaveTeam(room, 'a'), true);
  assert.equal(leaveTeam(room, 'a'), false);
});

test('ทีมที่ไม่ใช่ 0/1 เข้าไม่ได้', () => {
  assert.ok(joinTeam(arena(), { id: 'a', name: 'เอ' }, 2, 0).error);
});

test('อยู่ได้ที่เดียว: เข้าห้องรอ 2v2 = ออกจากคิว 1v1 และกลับกัน', () => {
  const room = arena();
  joinQueue(room, 'a', 'เอ', 0);
  join(room, ['a', 'เอ', 0]);
  assert.deepEqual(queueNames(room), []);
  joinQueue(room, 'a', 'เอ', 0);
  assert.deepEqual(lobbyView(room), [[], []]);
});

test('ลงสนามทางอื่นแล้ว ชื่อหายจากห้องรอ', () => {
  const room = arena();
  join(room, ['a', 'เอ', 0]);
  join(room, ['b', 'บี', 0]);
  sendChallenge(room, { id: 'x', name: 'x' }, 'b', 0);
  assert.ok(acceptChallenge(room, { id: 'b', name: 'บี' }, 'x', 1).match);
  assert.deepEqual(lobbyView(room).map((team) => team.map((p) => p.id)), [['a'], []]);
});

test('จุดเกิดทีมว่างทุกแผนที่', () => {
  for (const kind of MAP_KINDS) {
    for (const s of TEAM_SPAWNS) assert.ok(!inPillar(s.x, s.z, 0.6, ARENA_MAPS[kind].obstacles), `${kind} จุดเกิดชน`);
  }
});

test('ตีโดนเพื่อนร่วมทีมไม่ได้', () => {
  const { room, match, place, t } = fighting();
  place('a', 0, 0, 0);
  place('b', 0, 1.2);
  const events = strike(room, match, 'a', t);
  assert.equal(events.filter((e) => e.type === 'hit').length, 0);
  assert.equal(match.fighters.b.hp, HP_MAX);
});

test('ฟันครั้งเดียวโดนศัตรูทั้งสองคนที่อยู่ในวง', () => {
  const { room, match, place, t } = fighting();
  place('a', 0, 0, 0);
  place('c', -0.3, 1.2);
  place('d', 0.3, 1.2);
  const events = strike(room, match, 'a', t);
  assert.deepEqual(events.filter((e) => e.type === 'hit').map((e) => e.target), ['c', 'd']);
});

test('ลูกยิงทะลุตัวเพื่อน ไปโดนศัตรูข้างหลัง', () => {
  const { room, match, place, t } = fighting();
  match.fighters.a.cls = match.fighters.a.weapon = 'bow';
  place('a', 0, -3, 0);
  place('b', 0, -1);
  place('c', 0, 1);
  const events = strike(room, match, 'a', t);
  for (let i = 1; i < 40; i += 1) events.push(...stepDuel(room, t + 1000 + i * 50));
  assert.deepEqual(events.filter((e) => e.type === 'hit').map((e) => e.target), ['c']);
});

test('เลือดหมดคนเดียว = ล้ม เกมยังไม่จบ และคนล้มทำอะไรไม่ได้', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  assert.equal(match.fighters.c.hp, 0);
  assert.equal(match.phase, 'fight');
  assert.equal(attack(match, 'c', 0, t + 2000), null);
  assert.equal(useSkill(match, 'c', 0, t + 2000), null);
  assert.equal(act(match, 'c', 'roll', t + 2000), null);
  assert.equal(act(match, 'c', 'heal', t + 2000), null);
  assert.equal(setPose(match, 'c', { x: 1, y: 0, z: 1, ry: 0 }), null);
});

test('ล้มกลางอากาศ (กำลังกระเด็น) = ร่างลงพื้น ไม่ค้างลอย', () => {
  const { room, match, place, t } = fighting();
  place('a', 0, 0, 0);
  setPose(match, 'c', { x: 0, y: 1, z: 1.2, ry: 0 });
  match.fighters.c.hp = 1;
  strike(room, match, 'a', t);
  assert.equal(match.fighters.c.hp, 0);
  assert.equal(match.fighters.c.pose.y, 0);
});

test('คนล้มไม่โดนตีซ้ำ', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  place('a', 0, 0, 0);
  const events = strike(room, match, 'a', t + 3000);
  assert.equal(events.filter((e) => e.type === 'hit').length, 0);
});

test('เพื่อนยืนข้างๆ ครบเวลา = ลุกขึ้นมาพร้อมเลือดตามกติกา', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  place('d', 0, 2.4);
  const start = stepDuel(room, t + 3000);
  assert.ok(start.some((e) => e.type === 'revive' && e.id === 'c' && e.by === 'd'));
  stepDuel(room, t + 3000 + REVIVE.ms - 1);
  assert.equal(match.fighters.c.hp, 0);
  const done = stepDuel(room, t + 3000 + REVIVE.ms);
  assert.ok(done.some((e) => e.type === 'revived' && e.id === 'c' && e.hp === REVIVE.hp));
  assert.equal(match.fighters.c.hp, REVIVE.hp);
});

test('เพื่อนเดินออกนอกระยะ = หยุดชุบ แล้วกลับมาต้องนับใหม่', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  place('d', 0, 2.4);
  stepDuel(room, t + 3000);
  place('d', 8, -8);
  const stop = stepDuel(room, t + 4000);
  assert.ok(stop.some((e) => e.type === 'revive' && e.id === 'c' && e.by === null));
  place('d', 0, 2.4);
  stepDuel(room, t + 5000);
  stepDuel(room, t + 3000 + REVIVE.ms);
  assert.equal(match.fighters.c.hp, 0);
});

test('คนชุบโดนตี = นับใหม่', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  place('d', 0, 2.4, Math.PI);
  stepDuel(room, t + 3000);
  place('b', 0, 3.5, Math.PI);
  strike(room, match, 'b', t + 4000, Math.PI);
  assert.ok(match.fighters.d.hp < HP_MAX);
  place('b', 8, 8);
  stepDuel(room, t + 3000 + REVIVE.ms);
  assert.equal(match.fighters.c.hp, 0);
});

test('คนชุบออกท่าตี = ชุบไม่เดินระหว่างนั้น', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  place('d', 0, 2.4);
  stepDuel(room, t + 3000);
  match.fighters.d.readyAt = 0;
  attack(match, 'd', 0, t + 4000);
  stepDuel(room, t + 4050);
  stepDuel(room, t + 3000 + REVIVE.ms);
  assert.equal(match.fighters.c.hp, 0);
});

test('เพิ่งลุกกันดาเมจได้ช่วงสั้นๆ', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  place('d', 0, 2.4);
  stepDuel(room, t + 3000);
  const up = t + 3000 + REVIVE.ms;
  stepDuel(room, up);
  place('d', 8, -8);
  place('a', 0, 0, 0);
  match.fighters.a.readyAt = 0;
  const swing = attack(match, 'a', 0, up);
  assert.ok(swing.windup < REVIVE.safeMs);
  stepDuel(room, up + swing.windup);
  assert.equal(match.fighters.c.hp, REVIVE.hp);
});

test('ทีมล้มครบสองคน = อีกทีมชนะ ได้แต้มทั้งคู่ ฝั่งแพ้แต้มหาย', () => {
  const { room, match, place, t } = fighting();
  room.wins.set('ซี', 3);
  down(room, match, place, 'a', 'c', t);
  const events = down(room, match, place, 'a', 'd', t + 3000);
  const end = events.find((e) => e.type === 'end');
  assert.equal(end.winnerTeam, 0);
  assert.deepEqual(end.winners, ['a', 'b']);
  assert.equal(match.phase, 'over');
  assert.equal(room.wins.get('เอ'), 1);
  assert.equal(room.wins.get('บี'), 1);
  assert.equal(room.wins.has('ซี'), false);
});

test('เวลา 2v2 ยาวกว่า 1v1', () => {
  assert.ok(TEAM_FIGHT_MS > FIGHT_MS);
  const { room, match, t } = fighting();
  assert.equal(publicMatch(match, t).msLeft, TEAM_FIGHT_MS);
  stepDuel(room, t + FIGHT_MS);
  assert.equal(match.phase, 'fight');
});

test('หมดเวลา: คนยืนมากกว่าชนะ แม้เลือดรวมน้อยกว่า', () => {
  const { room, match, place, t } = fighting();
  down(room, match, place, 'a', 'c', t);
  match.fighters.a.hp = 5;
  match.fighters.b.hp = 5;
  const end = stepDuel(room, t + TEAM_FIGHT_MS).find((e) => e.type === 'end');
  assert.equal(end.winnerTeam, 0);
  assert.equal(end.reason, 'time');
});

test('หมดเวลา: คนยืนเท่ากันดูเลือดรวม · เท่ากันอีก = เสมอ', () => {
  const one = fighting();
  one.match.fighters.c.hp = 50;
  assert.equal(stepDuel(one.room, one.t + TEAM_FIGHT_MS).find((e) => e.type === 'end').winnerTeam, 0);
  const two = fighting();
  const draw = stepDuel(two.room, two.t + TEAM_FIGHT_MS).find((e) => e.type === 'end');
  assert.equal(draw.winnerTeam, null);
  assert.equal(draw.winner, null);
});

test('คนหนึ่งออกกลางคัน = เพื่อนสู้ต่อ คนออกว่างไปเล่นอย่างอื่นได้ และไม่ได้รับเหตุการณ์ในลานอีก', () => {
  const { room, match, t } = fighting();
  const events = forfeit(room, 'c', t + 10);
  assert.ok(events.some((e) => e.type === 'left' && e.id === 'c'));
  assert.equal(match.phase, 'fight');
  assert.equal(isFighter(room, 'c'), false);
  assert.equal(matchOf(room, 'd'), match);
  assert.equal(audienceOf('r', match).includes('c'), false);
});

test('คนที่ออกแล้ว เพื่อนชุบไม่ได้ และทีมที่ไม่เหลือคนยืน = แพ้', () => {
  const { room, match, place, t } = fighting();
  forfeit(room, 'c', t + 10);
  const events = down(room, match, place, 'a', 'd', t + 100);
  assert.equal(events.find((e) => e.type === 'end').winnerTeam, 0);
});

test('ออกทั้งทีม = อีกทีมชนะเพราะออก', () => {
  const { room, t } = fighting();
  forfeit(room, 'c', t + 10);
  const end = forfeit(room, 'd', t + 20).find((e) => e.type === 'end');
  assert.equal(end.winnerTeam, 0);
  assert.equal(end.reason, 'left');
});

test('ลานเต็ม ห้องรอครบแล้วยังรอ พอมีที่ว่างก็เริ่มเอง', () => {
  const room = arena();
  for (let i = 0; i < 8; i += 1) {
    joinQueue(room, `x${i}`, `x${i}`, 0);
    joinQueue(room, `y${i}`, `y${i}`, 0);
  }
  for (const p of PLAYERS) assert.equal(join(room, p).joined, true);
  forfeit(room, 'x0', 1);
  room.matches.delete(1);
  const started = stepDuel(room, 2).find((e) => e.type === 'start');
  assert.equal(started.match.teams, true);
});
