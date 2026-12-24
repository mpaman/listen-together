import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAIN, chainLength, nextReel, tether } from '../public/sky-chain.js';
import { islands, posOf } from '../public/sky-land.js';
import { openPair, duoKeys } from './duo-bot.js';

const DT = 1 / 60, open = () => false;
const body = (x, y, z, more = {}) => ({ pos: { x, y, z }, vel: { x: 0, z: 0 }, vy: 0, grounded: true, ...more });

test('โซ่หย่อนไม่มีแรง โซ่ตึงรั้งเฉพาะคนที่ลอยเมื่ออีกคนยืนพื้น', () => {
  const near = tether(body(0, 0, 0), body(2, 0, 0), CHAIN.length, DT, open);
  assert.deepEqual([near.dx, near.dy, near.taut], [0, 0, false]);
  const air = body(0, -7, 0, { grounded: false, vy: -9 }), anchor = body(0, 0, 0);
  const pull = tether(air, anchor, CHAIN.length, DT, open);
  assert.ok(pull.dy > 0 && pull.hanging);
  assert.ok(Math.abs(air.vy + pull.dvy) < 1e-9, 'สมอหยุดการตกได้หมด');
  const both = tether(air, body(0, 0, 0, { grounded: false }), CHAIN.length, DT, open);
  assert.ok(Math.abs(both.dvy - 4.5) < 1e-9, 'ลอยทั้งคู่ รับแรงคนละครึ่ง');
  assert.equal(both.hanging, false);
});

test('เพื่อนห้อยอยู่ลากเราไปขอบช้ากว่าเดิน และตกแรงกระตุกแรงกว่าแต่มีเพดาน', () => {
  const me = body(0, 0, 0), hang = (vy) => tether(me, body(1.5, -5.9, 0, { grounded: false, vy }), CHAIN.length, DT, open);
  assert.ok(hang(0).holding && hang(0).dx > 0);
  assert.ok(hang(0).dx / DT < 2, 'เดินต้านไหว');
  assert.equal(hang(0).dvx, 0);
  assert.ok(hang(-200).dvx <= CHAIN.jerkMax);
});

test('ขอบแท่นขวาง: ยกขึ้นตรง ๆ ไม่ดันทะลุแท่น', () => {
  const wall = (x, z, y) => x > 0.9 && y < -0.35;
  const me = body(0.85, -3, 0, { grounded: false });
  const up = tether(me, body(2, 0, 0), 2, DT, wall);
  assert.deepEqual([up.dx, up.dz], [0, 0]);
  assert.ok(up.dy > 0);
});

test('ปีนและสาวโซ่ช่วยกันได้ เก็บโซ่ไม่เกินที่มี และคลายเมื่อยืนพื้นทั้งคู่', () => {
  let reel = 0;
  for (let i = 0; i < 600; i += 1) reel = nextReel(reel, { hanging: true }, { climb: true }, DT);
  assert.ok(Math.abs(chainLength(reel, 0) - CHAIN.min) < 1e-9);
  assert.equal(chainLength(reel, 3), CHAIN.min);
  assert.ok(nextReel(0, { holding: true }, { haul: true }, DT) > 0);
  assert.equal(nextReel(2, { hanging: true }, {}, DT), 2, 'ปล่อยปุ่มแล้วไม่ไหลลง');
  assert.ok(nextReel(2, { mateDown: true }, {}, DT) < 2);
});

const still = { run: false, jump: false };
function atPlatform(i) {
  const g = openPair();
  // ย้ายตัวแบบไม่ผ่านเซิร์ฟเวอร์: ตรึงไว้จนตำแหน่งเก่าที่ค้างในเน็ตหมด ไม่งั้นโซ่ดึงเข้าหาจุดเดิม
  for (let n = 0; n < 40; n += 1) {
    for (const one of g.players) one.game.debugAt(i);
    g.step(() => still);
  }
  return g;
}

test('คนหนึ่งเดินตกแล้วห้อยโซ่ อีกคนต้านไว้ คนตกปีนกลับขึ้นมายืนได้', () => {
  const g = atPlatform(3), [a, b] = g.players;
  const c = posOf(3), edge = { x: c.x + 9, z: c.z };
  let lowest = 0, hung = false;
  for (let n = 0; n < 60 * 1.6; n += 1) {
    g.step((one) => (one === a ? { ...still, at: edge } : { ...still, at: c }));
    lowest = Math.min(lowest, a.p.pos.y - islands[3].y);
    hung ||= a.link.state().hanging;
  }
  assert.ok(hung && lowest < -3 && lowest > -CHAIN.length - 1.5, `ห้อยลึก ${lowest.toFixed(2)}`);
  assert.ok(b.p.grounded, 'อีกคนยังยืนอยู่');
  g.run(5, duoKeys);
  assert.ok(a.p.grounded && a.game.trial.index >= 3, `กลับขึ้นมาไม่ได้ y=${(a.p.pos.y - islands[3].y).toFixed(2)}`);
  assert.equal(a.socket.heard.filter(([type]) => type === 'chain:reset').length, 0);
});

test('ไม่ต้านเลยก็ถูกดึงลงไปด้วย แล้วทั้งคู่กลับจุดเซฟเดียวกันครั้งเดียว', () => {
  const g = atPlatform(7), [a, b] = g.players, c = posOf(7);
  g.run(9, (one) => (one === a && one.socket.heard.every(([type]) => type !== 'chain:reset') ? { ...still, at: { x: c.x + 9, z: c.z } } : still));
  for (const one of [a, b]) {
    assert.equal(one.socket.heard.filter(([type]) => type === 'chain:reset').length, 1);
    assert.equal(one.game.trial.index, 4);
    assert.ok(one.p.grounded);
  }
});

test('เพื่อนออกจากห้องกลางทาง อีกคนวิ่งต่อคนเดียวได้จากที่เดิม', () => {
  const g = atPlatform(9), [a, b] = g.players;
  b.socket.leaveRoom();
  g.run(0.5);
  assert.equal(a.link.active(), false);
  assert.ok(a.game.active());
  assert.equal(a.game.trial.index, 9);
});

test('สองคนผูกโซ่เล่นจบด่านได้จริงแม้เน็ตหน่วง และได้รับยอดทั้งคู่', () => {
  const g = openPair({ lag: 70 }), [a, b] = g.players;
  for (let n = 0; n < 60 * 240 && (a.game.active() || b.game.active()); n += 1) g.step(duoKeys);
  assert.ok(!a.game.active() && !b.game.active(), `ค้างที่ ${a.game.trial.index}/${b.game.trial.index}`);
});
