import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, attack, charge, createArena, createMatch, forfeit, setPose, stepDuel, useSkill } from '../server/duel.js';
import { COUNTDOWN_MS, GAUGE, SKILLS } from '../public/arena-rules.js';

const gaps = { bloodtrail: 1.6, blooddoll: 4, seesaw: 4.5, stillair: 6, windstag: 4, timedebt: 3, timeloop: 1.8 };
function duel(key, mode = 'solo') {
  const arena = createArena({ map: 'stone' });
  const s = SKILLS[key], slot = s.gauge ? 'v' : 'q';
  const ids = mode === 'solo' ? ['a', 'b'] : ['a', 'b', 'c', 'd'];
  const players = ids.map((id, i) => ({ id, name: id, cls: s.cls, skills: { [slot]: key }, team: i % 2 }));
  const m = createMatch(arena, players, 0, { teams: mode !== 'solo', ffa: mode === 'ffa' });
  let now = COUNTDOWN_MS;
  stepDuel(arena, now);
  const { a, b } = m.fighters;
  for (const [i, id] of ids.entries()) {
    const f = m.fighters[id];
    f.gauge = GAUGE.max;
    f.pose = { x: i >= 2 ? 7 : 0, z: i % 2 ? gaps[key] - 2 : -2, y: 0, ry: i % 2 ? Math.PI : 0 };
  }
  const events = [];
  const tick = ms => {
    const until = now + ms;
    while (now < until) {
      now = Math.min(now + 50, until);
      events.push(...stepDuel(arena, now));
    }
  };
  const cast = (id = 'a', ry = id === 'a' ? 0 : Math.PI, put) => useSkill(m, id, ry, now, slot, { own: true, put });
  const swing = (id = 'a', ry = id === 'a' ? 0 : Math.PI) => attack(m, id, ry, now);
  const start = () => {
    assert.equal(cast()?.skill, key);
    tick(s.windup + 50);
    assert.ok(a.six[key], key);
  };
  const hits = (target = 'b') => events.filter(e => e.type === 'hit' && e.target === target && e.weapon === key);
  const sum = (target = 'b') => hits(target).reduce((n, e) => n + e.dmg, 0);
  return { a, b, m, arena, s, events, tick, cast, swing, start, hits, sum, get now() { return now; } };
}
function guard(d) {
  d.b.blocking = true;
  d.b.pose.ry = Math.PI;
  d.b.perfectUntil = 0;
}

for (const key of Object.keys(gaps)) {
  test(key + ' · กดครั้งเดียวแล้วออกผลหลัก ไม่เปิดคำสั่งกดซ้ำ', () => {
    const d = duel(key);
    d.start();
    if (key === 'timedebt') assert.ok(d.swing('b'));
    assert.equal(d.a.more[key], undefined);
    d.tick(d.s.life + 1000);
    assert.ok(d.sum() > 0, key);
  });
  test(key + ' · สองคนใช้พร้อมกัน สถานะแยกกัน', () => {
    const d = duel(key);
    assert.ok(d.cast());
    assert.ok(d.cast('b'));
    d.tick(d.s.windup + 50);
    assert.ok(d.a.six[key] && d.b.six[key]);
    assert.notEqual(d.a.six[key], d.b.six[key]);
    const ids = d.events.filter(e => e.type === 'six' && e.step === 'state').map(e => e.by);
    assert.deepEqual(new Set(ids), new Set(['a', 'b']));
  });
  for (const mode of ['solo', 'teams', 'ffa']) test(key + ' · ออกกลางท่าใน ' + mode, () => {
    const d = duel(key, mode);
    d.start();
    const before = d.sum();
    const events = forfeit(d.arena, 'a', d.now);
    assert.ok(events.some(e => e.type === 'six' && e.step === 'end' && e.by === 'a'));
    assert.equal(d.a.six[key], undefined);
    assert.equal(d.a.more[key], undefined);
    assert.equal(d.m.phase, mode === 'solo' ? 'over' : 'fight');
    d.tick(d.s.life + 500);
    assert.equal(d.b.flight6 ?? null, null);
    assert.equal(d.sum(), before);
  });
  test(key + ' · หลังจบทั้งสองฝ่ายขยับได้ ไม่มีปุ่มกดซ้ำค้าง', () => {
    const d = duel(key);
    d.start();
    d.tick(d.s.life + 1000);
    for (const f of [d.a, d.b]) {
      assert.deepEqual(f.six, {});
      assert.equal(f.more[key], undefined);
      assert.ok(setPose(d.m, f.id, { x: .55, y: 0, z: 0, ry: 0 }, d.now));
      assert.equal(f.pose.x, .55);
      assert.ok(f.launchUntil <= d.now && f.stunUntil <= d.now);
    }
  });
  if (key !== 'timedebt') test(key + ' · บล็อกจากทิศที่โดนลดความเสียหาย', () => {
    const d = duel(key);
    guard(d);
    assert.ok(d.cast());
    d.tick(d.s.windup + d.s.life);
    assert.ok(d.hits().some(e => e.blocked && e.dmg < e.raw), key);
    if (key.startsWith('blood')) assert.equal(d.a.six[key], undefined);
    if (key === 'seesaw') assert.ok(!d.b.flight6);
  });
}
test('bloodtrail · คู่เดินทิ้งรอย แล้วพุ่งตามอัตโนมัติไม่เกินเพดาน', () => {
  const d = duel('bloodtrail'); d.start();
  for (let i = 0; i < 9; i++) { d.b.pose.z += .5; d.tick(50); }
  assert.ok(d.a.six.bloodtrail.path.length > 1);
  d.tick(d.s.gatherMs - 450);
  assert.equal(d.a.pose.z, -2);
  d.tick(850);
  assert.ok(d.a.pose.z > 0);
  assert.ok(d.sum() > d.s.dmg && d.sum() <= 20);
});
test('bloodtrail · เป้าสไลด์ตอนรอยเรือง หลบแทงทิ้งท้ายได้', () => {
  const d = duel('bloodtrail'); d.start(); d.tick(d.s.gatherMs);
  assert.ok(d.a.six.bloodtrail.go);
  d.tick(300);
  assert.ok(act(d.m, 'b', 'roll', d.now));
  d.tick(400);
  assert.equal(d.sum(), d.s.dmg);
});
test('blooddoll · หุ่นลากเองหนึ่งครั้งและเล่นต่อได้', () => {
  const d = duel('blooddoll'); d.start();
  const z = d.b.pose.z;
  d.tick(d.s.tugMs + 100);
  assert.equal(d.sum(), d.s.dmg + d.s.tugDamage);
  assert.ok(Math.abs(d.b.pose.z - z - d.s.drag) < .01);
  assert.equal(d.events.filter(e => e.step === 'kick').length, 1);
});
test('blooddoll · ชิงหุ่นก่อนลากได้', () => {
  const d = duel('blooddoll'); d.start();
  Object.assign(d.b.pose, d.a.six.blooddoll.at);
  d.tick(950);
  assert.ok(d.events.some(e => e.reason === 'claim'));
  assert.equal(d.a.six.blooddoll, undefined);
});
test('blooddoll · สไลด์ตอนหุ่นตึงจึงไม่โดนลาก', () => {
  const d = duel('blooddoll'); d.start(); d.tick(d.s.tugMs - 150);
  const z = d.b.pose.z;
  assert.ok(act(d.m, 'b', 'roll', d.now)); d.tick(180);
  assert.equal(d.b.pose.z, z);
  assert.equal(d.sum(), d.s.dmg);
});
test('seesaw · ดีดเอง แล้วยังต่อด้วยตีปกติกลางอากาศได้', () => {
  const d = duel('seesaw'); d.start();
  d.tick(d.s.warn + 25);
  assert.equal(d.sum(), d.s.dmg);
  assert.ok(d.b.flight6);
  assert.ok(d.swing()); d.tick(850);
  assert.equal(d.sum(), d.s.dmg + d.s.extra);
  assert.equal(d.b.pose.y, 0);
});
test('seesaw · กระโดดหลบปลายกระดานที่เตือนไว้ได้', () => {
  const d = duel('seesaw'); d.start();
  d.b.pose.y = 1; d.tick(d.s.warn + 450);
  assert.equal(d.sum(), 0);
});
test('seesaw · ออกกลางอากาศแล้วเป้ากลับลงพื้น', () => {
  const d = duel('seesaw', 'teams'); d.start(); d.tick(d.s.warn + 140);
  assert.ok(d.b.pose.y > 0); forfeit(d.arena, 'a', d.now);
  assert.equal(d.b.flight6, null);
  assert.equal(d.b.pose.y, 0);
  assert.ok(setPose(d.m, 'b', { x: .4, y: 0, z: 1, ry: 0 }, d.now));
});
test('stillair · ศรครบเอง และล็อกจุดเดิมให้หลบได้ก่อนปล่อย', () => {
  const d = duel('stillair'); d.start();
  const s = d.a.six.stillair;
  assert.equal(s.arrows.length, d.s.count);
  assert.ok(!s.release);
  d.b.pose.x += 2;
  d.tick(d.s.life + 100);
  assert.equal(d.sum(), 0);
});
test('stillair · กดตีปกติระหว่างมีศรค้างยังยิงธนูตามเดิม', () => {
  const d = duel('stillair'); d.start(); d.tick(325);
  assert.ok(d.swing());
  d.tick(1200);
  assert.ok(d.events.some(e => e.type === 'shot' && e.by === 'a'));
  assert.ok(d.sum() > 0 && d.sum() <= d.s.count * d.s.dmg);
});
test('stillair · ยิงศรที่ยังค้างให้ร่วงได้', () => {
  const d = duel('stillair'); d.start();
  const arrow = d.a.six.stillair.arrows[1];
  d.b.pose.x = arrow.x;
  d.b.pose.z = arrow.z + 1;
  assert.ok(d.swing('b'));
  d.tick(d.s.readyMs);
  assert.ok(d.events.some(e => e.step === 'drop'));
});
test('windstag · ลงจากหลังแล้วปล่อยกวางพุ่งเอง', () => {
  const d = duel('windstag'); d.start(); d.tick(700);
  assert.ok(d.sum() > 0);
  assert.equal(act(d.m, 'a', 'roll', d.now), null);
  d.tick(d.s.rideMs - 650);
  assert.ok(d.a.six.windstag.dash);
  d.tick(950);
  assert.ok(!d.a.six.windstag);
});
test('windstag · ตีจากด้านหลังจนเขาหักและตกจากหลัง', () => {
  const d = duel('windstag', 'ffa'); d.start();
  for (const id of ['b', 'c', 'd']) {
    Object.assign(d.m.fighters[id].pose, { x: 0, z: -3.5 });
    assert.ok(d.swing(id, 0));
  }
  d.tick(800);
  assert.ok(d.events.some(e => e.reason === 'fall'));
  assert.equal(d.events.filter(e => e.step === 'horn').length, d.s.branches);
});
test('windstag · ใช้ตำแหน่งเซิร์ฟเวอร์และเลี้ยวในอัตราที่กำหนด', () => {
  const d = duel('windstag'); d.start();
  assert.equal(setPose(d.m, 'a', { x: 7, y: 2, z: 7, ry: Math.PI, steer: Math.PI / 2 }, d.now), null);
  assert.equal(act(d.m, 'a', 'block', d.now), null);
  d.tick(150);
  assert.ok(d.a.pose.x > 0 && d.a.pose.x < .65);
  assert.ok(d.a.six.windstag.ry <= .15 * d.s.turn + .001);
});
test('timedebt · พักแผลแล้วคืนบางส่วนเอง ไม่ต้องยิงตอบ', () => {
  const d = duel('timedebt'); d.start();
  const hp = d.a.hp;
  assert.ok(d.swing('b')); d.tick(850);
  const owed = d.a.six.timedebt.owed;
  assert.ok(owed > 0);
  assert.equal(d.a.hp, hp);
  d.tick(d.s.life);
  const sent = Math.min(d.s.cap, Math.ceil(owed * d.s.share));
  assert.equal(d.sum(), sent);
  assert.equal(hp - d.a.hp, owed - sent);
  assert.equal(d.a.six.timedebt, undefined);
});
test('timedebt · รอจนหมดเวลาพักแล้วตีเข้าเต็ม', () => {
  const d = duel('timedebt'); d.start(); d.tick(d.s.deferMs);
  const hp = d.a.hp;
  assert.ok(d.swing('b')); d.tick(800);
  assert.equal(d.a.six.timedebt.owed, 0);
  assert.ok(d.a.hp < hp);
});
test('timedebt · แผลที่คืนไม่ฆ่าคู่ แต่ส่วนที่ต้องจ่ายเองยังถึงตายได้', () => {
  const d = duel('timedebt'); d.start();
  assert.ok(d.swing('b')); d.tick(800);
  d.b.hp = 2; d.a.hp = 1;
  d.tick(d.s.life);
  assert.equal(d.b.hp, 1);
  assert.equal(d.a.hp, 0);
  assert.equal(d.m.phase, 'over');
});
test('timedebt · ย้อนเวลาไม่ล้างยอดค้าง', () => {
  const d = duel('timedebt'); d.start(); d.a.skills.r = 'rewind';
  assert.ok(d.swing('b')); d.tick(800);
  const before = d.a.six.timedebt.owed;
  assert.ok(before > 0); assert.ok(useSkill(d.m, 'a', 0, d.now, 'r')); d.tick(650);
  assert.equal(d.a.six.timedebt.owed, before);
  assert.equal(d.a.six.timedebt.sent, 0);
});
test('timeloop · ร่างหนึ่งร่างยิงเองและไม่ดึงผู้เล่นกลับ', () => {
  const d = duel('timeloop'); d.start();
  d.a.pose.x = 2; d.tick(d.s.lap + 100);
  assert.equal(d.a.pose.x, 2);
  assert.equal(d.a.six.timeloop.past.length, 1);
  d.tick(d.s.lap + 300);
  assert.equal(d.events.filter(e => e.step === 'echo').length, 1);
  assert.equal(d.sum(), d.s.echo + d.s.dmg);
  assert.ok(d.events.some(e => e.type === 'shot' && e.by === 'a' && e.kind === 'staff'));
});
test('timeloop · ถ้ายิงเอง ร่างยิงจากทิศเดิมแทนลูกอัตโนมัติ', () => {
  const d = duel('timeloop'); d.start(); d.tick(200);
  assert.ok(d.swing('a', .18)); d.tick(750);
  const state = d.a.six.timeloop;
  assert.equal(state.shots.length, 1);
  const first = d.events.find(e => e.type === 'shot' && e.by === 'a');
  assert.ok(first);
  d.a.pose.ry = Math.PI; d.tick(d.s.life);
  assert.equal(d.events.filter(e => e.step === 'echo').length, 1);
  const echo = d.events.find(e => e.type === 'shot' && e.by === 'a' && e.id !== first.id);
  assert.ok(echo);
  assert.equal(echo.vx, first.vx);
  assert.equal(echo.vz, first.vz);
  assert.ok(d.sum() <= d.s.max + d.s.dmg);
});
test('timeloop · ตีร่างสองครั้งแล้วตัดระเบิด', () => {
  const d = duel('timeloop', 'ffa'); d.start();
  d.tick(d.s.lap);
  d.a.pose.x = 3; d.b.pose.z = -1;
  Object.assign(d.m.fighters.c.pose, { x: -1.6, z: -2 });
  assert.ok(d.swing('b'));
  assert.ok(d.swing('c', Math.PI / 2));
  d.tick(1000);
  assert.ok(d.events.some(e => e.reason === 'break'));
  d.tick(d.s.life);
  assert.ok(!d.hits().some(e => e.dmg === d.s.dmg));
});
test('สิ่งกีดขวาง · ฝืนแทงผ่านอนุสาวรีย์กลางโคลอสเซียมไม่ได้', () => {
  const arena = createArena({ map: 'colosseum' });
  const players = ['a', 'b', 'c'].map(id => ({ id, name: id, cls: 'dagger', skills: { v: 'blooddoll' } }));
  const m = createMatch(arena, players, 0, { ffa: true, teams: true });
  stepDuel(arena, COUNTDOWN_MS);
  const { a, b, c } = m.fighters;
  a.gauge = GAUGE.max;
  a.pose = { x: 0, y: 0, z: -2, ry: 0 };
  b.pose = { x: 0, y: 0, z: 2, ry: Math.PI };
  c.pose = { x: 8, y: 0, z: 7, ry: 0 };
  const hp = b.hp;
  assert.ok(useSkill(m, 'a', 0, COUNTDOWN_MS, 'v'));
  const result = stepDuel(arena, COUNTDOWN_MS + SKILLS.blooddoll.windup + 50);
  assert.ok(result.some(e => e.type === 'six' && e.reason === 'miss'));
  assert.equal(b.hp, hp);
  assert.equal(a.six.blooddoll, undefined);
});
