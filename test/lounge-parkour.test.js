import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SKY_ROUTE, WINGWRIGHT, groundAt, PATHS, polyDist } from '../public/lounge-terrain.js';
import { aim, beatOf, climbs, climbStep, fans, islands, islandAt, ladderAt, minStepMs, posOf, SAVES, setClock, skyLand } from '../public/sky-land.js';
import { ARM, armAngle, forces, gustOf, jumpSpeed, obstacleHint, PENDULUM, pendulums, PRESS, pressOf, shutters, gateOf, springs, trapHit } from '../public/sky-trials.js';
import { earliest, finished, startRun, stepRun } from '../server/parkour.js';
import { G, openGame, playThrough, standing, windows } from './sky-bot.js';

import { CHAIN, nextReel, tether } from '../public/sky-chain.js';

const FINISH = islands.length - 1;
const LAST_JUMP_MS = 200;

test('หอสูงเกิน 70 เมตร วนเกินสี่รอบและลงยอดตรงกลาง ต้องดีดตัวสองจังหวะหลายครั้ง', () => {
  let angle = 0;
  for (const [i,p] of islands.entries()) {
    assert.ok(Math.hypot(p.x,p.z) + p.r < 14);
    if (!i) continue;
    const a = islands[i-1];
    assert.ok(p.y >= a.y);
    angle += Math.atan2(a.z*p.x-a.x*p.z,a.x*p.x+a.z*p.z);
  }
  assert.ok(angle > 8*Math.PI);
  assert.ok(islands[FINISH].y > 70);
  assert.equal(Math.hypot(islands[FINISH].x,islands[FINISH].z),0);
  assert.ok(islands.filter(p => p.star === 'rise').length >= 8);
});

test('แท่นซ้อนกันคนละชั้นรับเท้าตามความสูง และบันไดไม่ขวางคนที่อยู่ชั้นอื่น', () => {
  const low = islands[0], high = islands[12];
  assert.ok(Math.hypot(high.x-low.x, high.z-low.z) < high.r+low.r);
  const x = (high.x*low.r + low.x*high.r)/(low.r+high.r);
  const z = (high.z*low.r + low.z*high.r)/(low.r+high.r);
  for (const p of [low,high]) {
    assert.equal(skyLand.supportAt(x,z,p.y),p.y);
    assert.ok(!skyLand.blockedAt(x,z,p.y,.05));
  }
  const c = climbs[0];
  assert.equal(ladderAt(c.x,(c.start+c.end)/2,low.y),undefined);
});

test('หลังช่วยกันสาวโซ่ ไม่ค้างความยาวเกินเส้นและไม่ตัดแรงกระโดดรอบต่อไป', () => {
  const remaining = nextReel(4,{ mateDown:true, otherReel:3 },{},1/60);
  assert.ok(remaining + 3 < CHAIN.length - CHAIN.min);
  const p = standing(3,0), mate = standing(3,0);
  p.grounded=false;
  p.vy=G.JUMP_SPEED;
  p.pos.y+=.04;
  const force = tether(p,mate,CHAIN.min,1/60);
  assert.equal(force.dvy,0);
  assert.equal(force.hanging,false);
});

function begin(opened) {
  const { x, z } = WINGWRIGHT.gate;
  opened.p.pos.set(x, groundAt(x, z), z);
  opened.game.tick(opened.p, false, performance.now());
  assert.ok(opened.game.enter());
}

test('ทุกช่วงผ่านได้จริง: ยืนนิ่งกลางแท่นแล้วออกตัว มีจังหวะที่รอดยาวพอให้คนกดทัน ทั้ง 60 และ 30 เฟรม', () => {
  for (let i = 0; i < FINISH; i += 1) {
    const limit = islands[i].fall ? islands[i].fall - LAST_JUMP_MS : 6000;
    for (const dt of [1 / 60, 1 / 30]) {
      // แท่นจังหวะที่ยืนอยู่อาจหายก่อน จึงดูว่าอย่างน้อยหนึ่งในสามจังหวะเริ่มมีช่องกว้างพอ
      const widest = Math.max(...[0, 1700, 4300].map(t => Math.max(0, ...windows(i, standing(i, t), t, 0, { dt, limit, step: 100 }).map(([a, b]) => b - a))));
      assert.ok(widest >= 300, `แท่น ${i + 1} → ${i + 2} มีจังหวะแค่ ${widest} ms`);
    }
  }
});

test('บอทที่วิ่ง แดช และกระโดดสองจังหวะเล่นด่านจริงจนถึงยอด และเซิร์ฟเวอร์ยอมรับผลรอบนั้น', () => {
  for (const dt of [1 / 60, 1 / 30]) {
    let run = startRun(0), clock = 0;
    const socket = {
      connected: false, on() {}, timeout() { return this; },
      emit(type, step) { if (type === 'parkour:step') run = stepRun(run, step, clock); },
    };
    const opened = openGame(socket);
    begin(opened);
    const tick = opened.game.tick;
    opened.game.tick = (...args) => { clock = opened.game.trial.elapsed; tick(...args); };
    const played = playThrough(opened, { dt });
    assert.equal(opened.game.active(), false, JSON.stringify(played));
    assert.ok(played.falls <= 3, `ตก ${played.falls} ครั้ง`); // บอทตอบสนองแบบคน พลาดได้บ้างแต่ต้องกลับมาจบได้
    assert.match(opened.panel.children[0].textContent, new RegExp(`${islands.length}/${islands.length}`));
    assert.ok(finished(run), 'เซิร์ฟเวอร์ต้องไม่ตัดสิทธิ์คนที่เล่นจริง');
    assert.ok(played.time > earliest[FINISH] * 1.3, 'เกณฑ์เวลาขั้นต่ำต้องต่ำกว่าคนเก่งพอสมควร');
  }
});

test('กระโดดปกติขึ้นช่องลม กลอง และหน้าผาไม่ได้ ต้องใช้กลไกของช่วงนั้น', () => {
  const reach = G.JUMP_SPEED ** 2 / (2 * G.GRAVITY);
  for (const i of springs) {
    const h = islands[i + 1].y - islands[i].y;
    assert.ok(h > reach && jumpSpeed(i, G.JUMP_SPEED) ** 2 / (2 * G.GRAVITY) > h);
    assert.equal(jumpSpeed(i + 1, G.JUMP_SPEED), G.JUMP_SPEED);
  }
  const flight = 2 * G.JUMP_SPEED / G.GRAVITY * G.RUN_SPEED;
  for (const f of fans) {
    const a = islands[f.index - 1], b = islands[f.index];
    const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
    assert.ok(b.y - a.y > reach || gap > flight);
  }
});

test('แท่นเว้นห่างกันพอไม่ให้ลัดข้าม และจุดเซฟไม่ห่างกันเกินหกแท่น', () => {
  for (let i = 0; i < FINISH - 1; i += 1) {
    const a = islands[i], b = islands[i + 2];
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r > 4, `ข้ามแท่น ${i + 2} ได้`);
  }
  for (const [n, s] of SAVES.entries()) assert.ok((SAVES[n + 1] ?? FINISH) - s <= 6);
  for (const s of SAVES) assert.ok(['garden', 'deck'].includes(islands[s].kind) && !islands[s].sway); // จุดพักต้องนิ่งและไม่มีกับดัก
});

test('แท่นที่เห็นคือแท่นที่เหยียบ: กระเช้าขยับพาคนไป แผ่นเสียงหมุนพาคนเลื่อน แท่นหายแล้วเหยียบไม่ได้', () => {
  const g = islands.findIndex(p => p.sway?.[0]);
  setClock(1000, g, 0);
  const p = standing(g, 1000);
  const f = forces(p, 1000, 1100);
  assert.ok(Math.abs(f.dx - (posOf(g, 1100).x - posOf(g, 1000).x)) < 1e-9 && f.dx !== 0);
  const r = islands.findIndex(q => q.spin);
  setClock(0, r, 0);
  const rider = { ...standing(r, 0), pos: new Vector3(islands[r].x + 1, islands[r].y, islands[r].z) };
  assert.ok(Math.abs(forces(rider, 0, 100).dz) > 0.01);
  const b = islands.findIndex(q => q.kind === 'beat');
  for (const t of [0, 1000, 2000, 2399]) {
    setClock(t, b - 1, 0);
    assert.equal(islandAt(islands[b].x, islands[b].z, islands[b].y) === b, beatOf(b, t).on);
  }
  const w = islands.findIndex(q => q.fall);
  setClock(0, w, islands[w].fall - 1);
  assert.equal(islandAt(islands[w].x, islands[w].z), w);
  setClock(0, w, islands[w].fall);
  assert.equal(islandAt(islands[w].x, islands[w].z), -1);
});

test('กับดักโดนเฉพาะตอนที่ภาพโดน: ลูกตุ้ม ก้านเข็ม บานเกล็ด', () => {
  const [ball] = pendulums;
  const pos = { x: ball.x, y: ball.bridge.a.y, z: ball.z };
  assert.ok(trapHit(ball.index, pos, 0), 'ลูกตุ้มอยู่กลางสะพาน');
  assert.equal(trapHit(ball.index, pos, PENDULUM.period / 4), '', 'แกว่งสุดข้างแล้วเดินผ่านได้');
  const r = islands.findIndex(p => p.kind === 'record');
  const at = a => ({ x: islands[r].x + Math.cos(a) * 1.4, y: islands[r].y, z: islands[r].z + Math.sin(a) * 1.4 });
  const a = armAngle(islands[r], 500);
  assert.ok(trapHit(r, at(a), 500));
  assert.equal(trapHit(r, at(a + 1), 500), '');
  assert.equal(trapHit(r, { ...at(a), y: islands[r].y + ARM.height + 0.01 }, 500), '', 'โดดข้ามได้');
  for (const s of shutters) {
    const times = Array.from({ length: 34 }, (_, k) => k * 100);
    for (const t of times) assert.equal(Boolean(trapHit(s.index, s, t)), gateOf(s, t).locked);
    assert.ok(times.some(t => gateOf(s, t).locked) && times.some(t => !gateOf(s, t).locked));
  }
});

test('เครื่องตอก: มีเตือนก่อนทุบ โดนเฉพาะตอนหัวค้อนลงกลางแท่น และขอบแท่นยืนได้ตลอด', () => {
  for (const [i, p] of islands.entries()) {
    if (p.kind !== 'press') continue;
    let hits = 0, warned = false;
    for (let t = 0; t < p.period; t += 20) {
      const s = pressOf(p, t);
      warned ||= s.warn;
      const hit = trapHit(i, p, t) === 'โดนเครื่องตอก';
      assert.equal(hit, s.height < 1.1, `t ${t}`);
      hits += hit;
      assert.equal(trapHit(i, { x: p.x + p.r * PRESS.reach + 0.15, y: p.y, z: p.z }, t), '');
    }
    assert.ok(warned && hits > 0 && hits * 20 < p.period * 0.45);
  }
});

test('สายพานพาคนยืนเฉย ๆ เลื่อนไป แต่วิ่งต้านได้', () => {
  for (const [i, p] of islands.entries()) {
    if (p.kind !== 'belt') continue;
    setClock(0, i, 0);
    const f = forces(standing(i, 0), 0, 100);
    assert.ok(Math.hypot(f.dx, f.dz) > 0.1 && Math.hypot(...p.belt) < G.RUN_SPEED * 0.45);
  }
});

test('ลมขวางสลับทิศ มีช่วงลมนิ่ง และเดินต้านได้', () => {
  const sides = [100, 3300].map(t => gustOf(t + 300));
  assert.notEqual(sides[0].side, sides[1].side);
  assert.equal(gustOf(2500).force, 0);
  assert.ok(gustOf(600).force > 0.9);
});

test('ปีนแนวซี่ทองได้ที่ 10 และ 60 FPS ก้าวออกข้างแล้วตก', () => {
  for (const c of climbs) {
    for (const dt of [0.1, 1 / 60]) {
      const p = { x: c.x, y: c.bottom, z: c.start + 0.03 };
      for (let n = 0; n < 5 / dt && p.z > c.end; n += 1) {
        p.z += climbStep(p, 0, -5.2, dt)[1];
        assert.ok(!skyLand.blockedAt(p.x, p.z, p.y, 0.55));
        p.y = skyLand.supportAt(p.x, p.z, p.y);
      }
      assert.equal(p.y, c.top);
    }
    const mid = (c.start + c.end) / 2;
    assert.equal(ladderAt(c.x, mid, (c.bottom+c.top)/2), c);
    assert.ok(skyLand.supportAt(c.x + 0.6, mid, (c.bottom + c.top)/2) < 0);
  }
});

test('ทุกแท่นบอกใบ้ได้โดยไม่พัง และจุดนำทางชี้ไปข้างหน้าเสมอ', () => {
  for (let i = 0; i < FINISH; i += 1) {
    assert.equal(typeof obstacleHint(i, 1234, 500, islands[i]), 'string');
    const p = islands[i], target = aim(i,p), next = posOf(i+1);
    assert.ok((target.x-p.x)*(next.x-p.x) + (target.z-p.z)*(next.z-p.z) > 0);
    assert.ok(minStepMs(i + 1) >= 0);
  }
});

const pillar = i => {
  const [x, z] = SKY_ROUTE[i];
  return new Vector3(x + 0.5, groundAt(x + 0.5, z + 0.5), z + 0.5);
};
test('ทางกระโดดในลานยังข้ามได้ และช่างทำปีกไม่บังทั้งทางเดินและเสาแรก', () => {
  for (let i = 1; i < SKY_ROUTE.length; i++) {
    const delta = pillar(i).sub(pillar(i - 1));
    assert.equal(delta.y, 0.5);
    assert.ok(Math.hypot(delta.x, delta.z) < 5.2 * 0.59);
  }
  const first = pillar(0);
  assert.ok(Math.hypot(first.x - WINGWRIGHT.x, first.z - WINGWRIGHT.z) - WINGWRIGHT.r > 2);
  assert.ok(Math.min(...PATHS.map(p => polyDist(p, WINGWRIGHT.x, WINGWRIGHT.z))) > 1.6);
});

test('คุยกับช่างทำปีก ตกแล้วกลับจุดเซฟ ออกแล้วยืนหน้าโต๊ะช่าง', () => {
  const opened = openGame();
  const { game, p, panel } = opened;
  let now = performance.now() + 1000;
  const tick = (blocked = false) => game.tick(p, blocked, now += 200);
  tick();
  assert.ok(panel.hidden);
  assert.equal(game.enter(), false);
  p.pos.set(WINGWRIGHT.gate.x, groundAt(WINGWRIGHT.gate.x, WINGWRIGHT.gate.z), WINGWRIGHT.gate.z);
  tick(true);
  assert.equal(game.enter(), false);
  tick();
  assert.ok(game.enter());
  assert.deepEqual({ ...p.pos }, { ...new Vector3().copy(islands[0]) });
  for (let i = 1; i <= 7; i += 1) {
    p.pos.copy(posOf(i));
    p.grounded = true;
    now = Math.max(now, performance.now());
    game.tick(p, false, now += 20);
    if (i === 3) {
      p.pos.y -= 4;
      tick();
      assert.equal(game.trial.index, 0, 'ยังไม่ถึงจุดเซฟแรก กลับจุดเริ่ม');
      for (let j = 1; j <= 3; j += 1) { p.pos.copy(posOf(j)); game.tick(p, false, now += 20); }
    }
  }
  assert.equal(game.trial.index, 7);
  p.pos.y -= 4;
  tick();
  assert.equal(game.trial.index, 4);
  assert.deepEqual({ ...p.pos }, { ...new Vector3().copy(islands[4]) });
  p.pos.copy(posOf(6));
  p.grounded = true;
  tick();
  assert.equal(game.trial.index, 4, 'ข้ามแท่นไม่นับ');
  panel.children[2].onclick();
  assert.equal(p.pos.x, WINGWRIGHT.gate.x);
  assert.equal(game.inside(), false);
});
