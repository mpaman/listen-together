import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { SKY_ROUTE, groundAt } from '../public/lounge-terrain.js';
import { islands, islandAt, skyLand, climbs, climbStep, ladderAt } from '../public/sky-land.js';
import { bridgeZ, gatePhase, heatLimits, jumpSpeed, landingLocked, pulses, shutters, springs, trapHit } from '../public/sky-trials.js';
import { createParkour } from '../public/lounge-parkour.js';

test('พื้นเกาะตรงกับภาพ สะพานเดินได้ ข้างสะพานตก และช่องกระโดดเผื่อระยะที่ 30 FPS', () => {
  for (const [i, p] of islands.entries()) {
    assert.equal(islandAt(p.x, p.z), i);
    assert.equal(skyLand.supportAt(p.x, p.z), p.y);
    if (!i || i === 4 || climbs.some(c => c.index === i)) continue;
    const prev = islands[i - 1];
    const gap = Math.hypot(p.x - prev.x, p.z - prev.z) - prev.r - p.r;
    let y = prev.y, v = jumpSpeed(i-1,7.6), distance = 0;
    do {
      v -= 22 / 30;
      y += v / 30;
      distance += 5.2 / 30;
    } while (v > 0 || y > p.y);
    assert.ok(gap > 0 && gap + .4 < distance);
  }
  assert.equal(skyLand.supportAt(.15, -14), islands[3].y);
  assert.ok(skyLand.supportAt(1.2, -14) < -2);
});

test('หลังเซฟมีทางซิกแซกสามช่วงที่ต้องวิ่งกระโดดและมีพื้นที่ลงเท้า', () => {
  for (const i of [6, 7, 8]) {
    const a = islands[i - 1], b = islands[i];
    const gap = Math.hypot(b.x - a.x, b.z - a.z) - a.r - b.r;
    assert.ok(gap > 2.2 && gap < 2.6);
    assert.ok(b.r >= .75);
    if (i > 6) assert.ok((a.x - islands[i - 2].x) * (b.x - a.x) < 0);
  }
});

test('ปีนแนวซี่ทองได้ที่ 10 และ 60 FPS ก้าวออกข้างแล้วตก', () => {
  assert.equal(climbs.length, 3);
  for (const c of climbs) {
    for (const dt of [.1,1/60]) {
      const p = {x:c.x,y:c.bottom,z:c.start+.03};
      for (let frame=0;frame<5/dt && p.z>c.end;frame++) {
        const [,dz] = climbStep(p,0,-5.2,dt);
        p.z += dz;
        assert.ok(!skyLand.blockedAt(p.x,p.z,p.y,.55));
        p.y = skyLand.supportAt(p.x,p.z);
      }
      assert.equal(p.y,c.top);
    }
    const mid=(c.start+c.end)/2;
    assert.equal(ladderAt(c.x,mid),c);
    assert.ok(skyLand.supportAt(c.x+.6,mid)<0);
  }
});

test('คานเลื่อนชนเฉพาะความสูงที่ขวาง และแท่นร้อนให้กระโดดหนีได้', () => {
  const pos = {x:.15, y:1.3, z:bridgeZ(675)};
  assert.ok(trapHit(3,pos,675,0));
  assert.equal(trapHit(3,pos,2025,0),'');
  assert.equal(trapHit(3,{...pos,y:2.25},675,0),'');
  for (const [i,limit] of heatLimits) {
    assert.equal(trapHit(i,islands[i],0,limit-1),'');
    assert.ok(trapHit(i,islands[i],0,limit));
    assert.equal(trapHit(i,{...islands[i],y:islands[i].y+1},0,limit),'');
  }
});

test('ประตูปีนตรวจชนตามสถานะที่เห็นและเปิดซ้ำทุกรอบ', () => {
  for(const gate of shutters) {
    const t=gate.period-gate.open;
    assert.ok(trapHit(gate.index,gate,0,t-1));
    assert.equal(trapHit(gate.index,gate,0,t),'');
    assert.equal(gatePhase(gate,t+gate.period).left,gate.open);
    assert.ok(trapHit(gate.index,gate,0,gate.period));
  }
});

test('ต้องใช้สปริงเพื่อขึ้นเกาะสูงและไม่ส่งแรงไปถึงเกาะถัดไป', () => {
  for(const i of springs) {
    const h=islands[i+1].y-islands[i].y;
    assert.ok(7.6**2/44 < h && jumpSpeed(i,7.6)**2/44 > h);
    assert.equal(jumpSpeed(i+1,7.6),7.6);
  }
});

test('แท่นจังหวะเปิดตามเวลาจริงและปิดทันทีที่หมดช่วงปลอดภัย', () => {
  for(const [i,pulse] of pulses) {
    const start=pulse.period-pulse.open;
    assert.ok(landingLocked(i,start-1));
    assert.equal(landingLocked(i,start),false);
    assert.equal(landingLocked(i,pulse.period-1),false);
    assert.ok(landingLocked(i,pulse.period));
  }
});

function point(i) {
  const [x, z] = SKY_ROUTE[i];
  return new Vector3(x + 0.5, groundAt(x + 0.5, z + 0.5), z + 0.5);
}

test('ระยะกระโดดอยู่ในช่วงวิ่งข้ามได้และความสูงตรงพื้นจริง', () => {
  for (let i = 1; i < SKY_ROUTE.length; i++) {
    const delta = point(i).sub(point(i - 1));
    assert.equal(delta.y, 0.5);
    assert.ok(Math.hypot(delta.x, delta.z) < 5.2 * 0.59);
  }
});

test('คุยกับนกฮูก ตกกลับจุดเซฟ จบแล้วออกข้าง NPC', t => {
  const point = i => new Vector3(islands[i].x, islands[i].y, islands[i].z);
  const panel = { children: [{}, {}, { hidden: true }] };
  globalThis.document = { createElement: tag => tag === 'canvas'
    ? { getContext: () => ({ fillRect() {}, fillText() {} }) } : panel };
  t.after(() => { delete globalThis.document; });
  const player = { pos: new Vector3(), grounded: true };
  const game = createParkour(new Scene(), { append() {}, focus() {} }, p => player.pos.copy(p));
  let now = performance.now() + 1000;
  function tick(blocked = false) {
    now += 500;
    game.tick(player, blocked, now);
  }
  tick();
  assert.ok(panel.hidden);
  assert.equal(game.enter(), false);
  player.pos.set(7, 0, 24.5);
  tick(true);
  assert.equal(game.enter(), false);
  tick();
  assert.equal(panel.hidden, false);
  assert.equal(game.active(), false);
  player.pos.set(0, 0, 0);
  tick();
  assert.ok(panel.hidden);
  player.pos.set(7, 0, 24.5);
  tick();
  assert.ok(game.enter());
  assert.deepEqual(player.pos, point(0));
  player.pos.copy(point(3));
  tick();
  assert.deepEqual(player.pos, point(0));
  for (let i = 1; i < islands.length; i++) {
    if (pulses.has(i)) now += 2000;
    player.pos.copy(point(i));
    tick();
    if (i === 3) {
      player.pos.set(.15, 1.3, -12.9);
      tick();
      assert.equal(player.pos.z, -12.9);
    }
    if ([3,7,13,17,20].includes(i)) {
      const checkpoint = i<4 ? 0 : i<9 ? 4 : i<15 ? 9 : 15;
      if (i===3) player.pos.set(.15,1.3,bridgeZ(game.trial.elapsed+500));
      else if (i===7) now += heatLimits.get(i);
      else if (i===20) player.pos.copy(point(21));
      else player.pos.copy(shutters.find(g=>g.index===i));
      tick();
      assert.deepEqual(player.pos,point(checkpoint));
      assert.equal(game.trial.index,checkpoint);
      assert.equal(game.trial.age,0);
      if (i===20) {
        tick();
        assert.match(panel.children[0].textContent,/ลงตอนแท่นปิด/);
        assert.equal(game.trial.age,500);
      }
      for(let j=checkpoint+1;j<=i;j++){
        player.pos.copy(point(j));
        tick();
      }
    }
    if (i === 9 || i === 15) {
      player.pos.y -= 4;
      tick();
      assert.deepEqual(player.pos, point(i));
    }
    if (i === 6) {
      player.grounded = false;
      player.pos.set(2, -3, -25);
      tick();
      player.grounded = true;
      tick();
      assert.deepEqual(player.pos, point(4));
      player.pos.copy(point(5));
      tick();
      player.pos.copy(point(6));
      tick();
    }
  }
  assert.equal(game.active(), false);
  assert.match(panel.children[0].textContent, /26\/26/);
  panel.children[2].onclick();
  assert.equal(player.pos.x, 7);
  assert.equal(player.pos.z, 25.8);
});
