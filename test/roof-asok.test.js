import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  ASOK, CARS, DISTRICT_YAW, HALF_TRAIN, LANDMARKS, PERIOD, RAIL, SOIS, STATION,
  STREET, SUKHUMVIT, asokX, soiX, trainCenter,
} from '../public/roof-district.js';
import { createRoofKit } from '../public/roof-kit.js';
import { DECK, ROOF, roofLand } from '../public/roof-land.js';
import { buildRoofFloor } from '../public/roof-world.js';
import { landmarks } from '../public/roof-landmarks.js';
import { mapFlight } from '../public/roof-view.js';

test('ไทมส์สแควร์อยู่ระหว่างซอย 12 กับ 14 ตรงข้าม Westin และอยู่อีกฝั่งของรางจาก Terminal 21', () => {
  const { times, sheraton, westin, terminal, exchange, interchange } = LANDMARKS;
  const soi = (id) => soiX(SOIS.find((s) => s.id === id), times.z);
  assert.ok(soi(12) < times.x && times.x < soi(14));
  assert.equal(STREET + times.h, 0);
  assert.ok(sheraton.x > times.x && sheraton.z > SUKHUMVIT);
  assert.ok(westin.z < SUKHUMVIT && westin.x < terminal.x);
  assert.ok(terminal.z < SUKHUMVIT && terminal.h > times.h);
  assert.equal(terminal.h, 177.4);
  assert.equal(asokX(SUKHUMVIT), ASOK);
  assert.ok(exchange.x > asokX(exchange.z) && interchange.x > asokX(interchange.z));
  assert.ok(terminal.x < STATION && STATION + HALF_TRAIN < ASOK);
  assert.equal(RAIL.z, SUKHUMVIT);
  assert.ok(RAIL.y > STREET && RAIL.y < 0);
});

test('รถไฟสี่ตู้เบรกก่อนถึงอโศก จอดกลางชานชาลา และเร่งออกทั้งสองทิศ', () => {
  assert.equal(CARS, 4);
  assert.ok(HALF_TRAIN < 53);
  for (const dir of [-1,1]) {
    const position = (t) => (trainCenter(t+PERIOD,dir)-STATION)*dir;
    assert.ok(position(-8)<position(-1) && position(-1)<0);
    assert.ok(position(-1)-position(-2)>-position(-1));
    for (const t of [0,4,9,12]) assert.equal(trainCenter(t,dir),STATION);
    assert.ok(position(14)>0 && position(15)>position(14)*2);
    assert.ok(Math.abs(position(19)-position(19+PERIOD))<1e-8);
  }
});

test('โมเดลอาคารทุกชิ้นมีขนาดจริงและไม่มีป้าย Times Square ทั้งสองจุด', () => {
  const panels = [];
  const { boards, solids, poles, lights, crowns } = landmarks((...args) => panels.push(args));
  assert.ok(panels.length>0);
  for (const [a,b,base,h1,h2] of panels) {
    assert.ok(a.concat(b).every(Number.isFinite));
    assert.notDeepEqual(a,b);
    assert.ok(base<h1 && base<h2);
  }
  for (const part of [...solids,...lights,...poles,...crowns]) {
    assert.ok([part.x,part.y,part.z].every(Number.isFinite));
    assert.ok(part.w>0 && part.d>0 && part.h>0);
  }
  assert.ok(boards.every(b => b.title !== 'TIMES SQUARE'));
  assert.ok(boards.some(b => b.title==='TERMINAL 21'));
  assert.ok(boards.some(b => b.title.includes('อโศก')));
});

test('กล้องบินหมุนได้รอบ ขึ้นลงตามปุ่ม ซูมไปตามสายตา แล้วปล่อยปุ่มได้โดยไม่เปลี่ยน FOV', () => {
  const camera = new THREE.PerspectiveCamera(53,16/9,.1,600);
  const view = mapFlight(camera);
  view.enter(true);
  view.key('KeyW',true);
  view.update(.5);
  assert.ok(camera.position.z < -10);
  view.turn(Math.PI,0);
  view.update(.5);
  assert.ok(camera.position.length() < .001);
  view.release();
  view.hold(1,'up');
  view.hold(2,'left');
  view.update(.5);
  assert.ok(camera.position.y > 0 && camera.position.x > 0);
  view.hold(1,null);
  view.hold(2,null);
  const before = camera.position.clone();
  view.update(.5);
  assert.ok(camera.position.equals(before));
  view.turn(0,Math.PI/4);
  view.zoom(.8);
  assert.ok(camera.position.y < before.y && camera.position.z > before.z);
  view.exit();
  assert.equal(view.active(),false);
  assert.equal(camera.fov,53);
});

test('บินสำรวจได้ตั้งแต่ถนนอโศกถึงเหนือยอดตึก และความเร็วไม่เปลี่ยนตาม FPS', () => {
  for (const fps of [30,60]) {
    const camera = new THREE.PerspectiveCamera();
    const view = mapFlight(camera);
    view.enter(true);
    view.key('KeyQ',true);
    view.key('ShiftLeft',true);
    for (let i=0;i<3*fps;i++) view.update(1/fps);
    assert.ok(camera.position.y > STREET && camera.position.y < STREET+2);
    view.release();
    view.key('KeyE',true);
    view.key('KeyD',true);
    view.key('ShiftLeft',true);
    for (let i=0;i<8*fps;i++) view.update(1/fps);
    assert.ok(camera.position.x > ASOK && camera.position.y > 180);
    assert.ok(Math.abs(camera.position.x - 8*66/Math.SQRT2) < .001);
    view.exit();
    view.enter(false);
    view.update(.1);
    assert.ok(camera.position.x < 65 && camera.position.y < 60);
  }
});

test('ส่วนประกอบหน้าห้างไม่ยื่นบังพื้นที่แสดงภาพของป้ายด้านข้าง', () => {
  const {boards,solids} = landmarks(() => {});
  const screens = boards.filter(b => b.ry===-Math.PI/2 && b.x>100 && b.x<110);
  assert.equal(screens.length,2);
  for (const screen of screens) {
    const blockers = solids.filter(p => p.x>100 && p.x-p.w/2<screen.x &&
      Math.abs(p.z-screen.z)<(screen.w+p.d)/2-.5 &&
      Math.abs(p.y-screen.y)<(screen.h+p.h)/2-.5);
    assert.equal(blockers.length,0,screen.title);
  }
});

test('ครีบแนวราบของ Ashton อยู่ในขอบอาคารเมื่อหมุนกลับตามแกนของตึก', () => {
  const {solids} = landmarks(() => {});
  const {x,z} = LANDMARKS.ashton;
  const fins = solids.filter(p=>Math.abs(p.x-x)<17 && Math.abs(p.z-z)<15 && p.w>40 && p.h<.5);
  assert.ok(fins.length>0);
  for (const fin of fins) {
    const c = Math.cos(fin.ry), s = Math.sin(fin.ry);
    const offset = (fin.x-x)*s+(fin.z-z)*c;
    assert.ok(Math.abs(offset)+fin.d/2<=12,'ระยะจากแกนกลาง '+(Math.abs(offset)+fin.d/2));
  }
});

test('กระเบื้องรอบชานไม้ไม่ซ้อนกับฐานปูน และคลิกเดินได้ตรงระดับเท้า', () => {
  const root = new THREE.Group();
  const landscape = { surface: () => new THREE.MeshBasicMaterial(), shine() {} };
  const kit = createRoofKit(root, { landscape });
  const floor = buildRoofFloor(kit, root, landscape);
  kit.finish();
  root.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  const structure = root.children.filter(mesh => !floor.includes(mesh));
  const points = [[DECK.x0-1,0], [DECK.x1+1,0], [0,DECK.z0-1], [0,DECK.z1+1], [0,0]];
  for (const [x,z] of points) {
    ray.set(new THREE.Vector3(x,2,z), new THREE.Vector3(0,-1,0));
    const [walk] = ray.intersectObjects(floor);
    const [base] = ray.intersectObjects(structure);
    assert.ok(Math.abs(walk.point.y-roofLand.groundAt(x,z))<1e-6);
    const gap = walk.point.y-base.point.y;
    assert.ok(gap>=.02, `พื้น (${x},${z}) ห่างจากฐานเพียง ${gap} ม.`);
  }
});

test('ตัวตึกใต้ดาดฟ้ากว้างเท่าลานและหันตรงกันตั้งแต่เหนือห้างถึงยอด ไม่มีมุมลานยื่น', () => {
  const corners = [];
  landmarks((a,b,base,h1) => {
    if (base>=18 && [a,b].every(([x,z]) => Math.hypot(x,z)<30)) corners.push({ p:a, base, h1 });
  });
  assert.equal(corners.length,4,'ต้องเป็นแท่งเดียว ไม่ซ้อนชั้น');
  const c = Math.cos(DISTRICT_YAW), s = Math.sin(DISTRICT_YAW);
  for (const { p:[x,z], base, h1 } of corners) {
    const wx = x*c+z*s, wz = z*c-x*s; // ผังเมืองหมุนทั้งก้อน แปลงกลับมาเป็นพิกัดลาน
    const gap = (v,lo,hi) => Math.min(Math.abs(v-lo),Math.abs(v-hi));
    assert.ok(gap(wx,ROOF.x0-.3,ROOF.x1+.3)<.01, `x ${wx}`);
    assert.ok(gap(wz,ROOF.z0-.3,ROOF.z1+.3)<.01, `z ${wz}`);
    assert.equal(base,18);
    assert.ok(STREET+h1<0 && STREET+h1>-.5);
  }
});
