import { actionOf } from './keybinds.js';
import * as THREE from 'three';
import { withSurface } from './lounge-surface.js';
import { islands, islandAt, skyLand, climbs, ladderAt } from './sky-land.js';
import { jumpSpeed, landingLocked, obstacleHint, trapHit } from './sky-trials.js';
import { groundAt, RUINS } from './lounge-terrain.js';

const route = islands.map(({ x, y, z }) => new THREE.Vector3(x, y, z));
const checkpoints = [0,4,9,15];
const lastSave = i => checkpoints.findLast(point => point <= i);
const gate = new THREE.Vector3(RUINS.x, groundAt(RUINS.x, RUINS.z), RUINS.z);

function addGuide(scene) {
  const owl = new THREE.Group();
  owl.name = 'Sky Guide';
  owl.position.copy(gate);
  owl.rotation.y = -.46;
  const sphere = new THREE.SphereGeometry(1, 16, 12);
  const cone = new THREE.ConeGeometry(1, 1, 8);
  const mats = new Map();
  function part(shape, color, x, y, z, w, h, d, tilt = 0) {
    if (!mats.has(color)) mats.set(color, withSurface(new THREE.MeshLambertMaterial({ color }), 'feather', { local: true }));
    const mesh = new THREE.Mesh(shape, mats.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.z = tilt;
    mesh.castShadow = true;
    owl.add(mesh);
    return mesh;
  }
  const blue = 0x5b4632, cream = 0xe2d0ab, amber = 0xd99a3a; // นกฮูกสีน้ำตาลแบบนกป่าจริง
  part(sphere, blue, 0,.72,0,.53,.65,.43);
  part(sphere, cream, 0,.67,.23,.4,.48,.26);
  part(sphere, blue, 0,1.46,0,.68,.58,.52);
  for (const s of [-1,1]) {
    part(cone,blue,s*.48,1.9,0,.21,.62,.19,-s*.3);
    part(sphere,blue,s*.5,.78,.03,.19,.44,.26,s*.23);
    part(sphere,amber,s*.23,.13,.15,.19,.125,.25);
    part(sphere,cream,s*.26,1.46,.35,.33,.35,.18);
    part(sphere,amber,s*.26,1.49,.49,.216,.22,.08);
    part(sphere,0x161429,s*.26,1.49,.53,.16,.17,.077);
    part(sphere,0xffffff,s*.26-.042,1.55,.602,.047,.047,.02);
  }
  part(cone,amber,0,1.31,.54,.125,.23,.12,Math.PI);
  part(sphere,0xef5235,0,1.04,0,.57,.125,.49);
  part(sphere,0xef5235,.31,.84,.43,.125,.32,.068,.34);
  part(sphere,amber,0,.99,.49,.112,.112,.04);
  part(sphere,0x43efdc,0,.99,.525,.066,.066,.03);
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7a5433';
  ctx.fillRect(0,0,512,112);
  for (let i = 0; i < 26; i += 1) { // เสี้ยนไม้บนแผ่นป้าย
    ctx.fillStyle = i % 2 ? 'rgba(50,28,12,.28)' : 'rgba(210,160,105,.16)';
    ctx.fillRect(0,i*4.4,512,1.6);
  }
  ctx.fillStyle = '#f6e3bb';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKY ISLANDS',256,79);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  // ป้ายไม้ปักดินหลังนกฮูก แทนป้ายลอยที่หันตามกล้อง
  const wood = () => withSurface(new THREE.MeshLambertMaterial({ color: 0x8a5a2b }), 'wood');
  for (const x of [-1.15,1.15]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.07,.09,3.2,10), wood());
    post.position.set(x,1.4,-.75);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.1,10,8), wood());
    cap.position.set(x,3.02,-.75);
    post.castShadow = cap.castShadow = true;
    owl.add(post,cap);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.5,.62,.09), wood());
  board.position.set(0,2.55,-.72);
  board.castShadow = true;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(2.36,.516), new THREE.MeshLambertMaterial({map}));
  face.position.set(0,2.55,-.67);
  owl.add(board,face);
  scene.add(owl);
  return owl;
}
const finish = route.length - 1;
const key = 'chok.parkour.islands.trials.v2';
const seconds = ms => (ms / 1000).toFixed(2) + ' วิ';

export function createParkour(scene, container, move) {
  const panel = document.createElement('div');
  panel.className = 'parkour';
  panel.innerHTML = '<span></span><button type="button">Parkour</button><button type="button" hidden>ออก</button>';
  panel.hidden = true;
  const guide = addGuide(scene);
  let available = false;
  container.append(panel);
  const [label, start, exit] = panel.children;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 32),
    new THREE.MeshBasicMaterial({ color: 0xffdc52, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  const trial = { index: 0, elapsed: 0, age: 0 };
  let landedAt = 0;
  let notice = '';
  function reset(now, reason = 'ตกจากทาง') {
    notice = reason;
    landedAt = now;
    index = lastSave(index);
    trial.index = index;
    trial.age = 0;
    move(route[index], route[index + 1]);
    paint(now,reason);
    target();
  }
  let best = 0;
  try { best = Number(localStorage.getItem(key)) || 0; } catch { /* ใช้สถิติในหน้านี้เมื่อปิดพื้นที่เก็บข้อมูล */ }
  let started = null;
  let index = 0;
  let player;
  let lastPaint = -Infinity;

  function target() {
    ring.position.copy(route[index + 1]);
    ring.position.y += 0.03;
  }

  function close() {
    started = null;
    ring.visible = false;
    exit.hidden = true;
    panel.hidden = true;
    label.textContent = '';
  }

  function paint(now, message) {
    const climb = climbs.some(c => c.index === index+1);
    const hint = climb ? 'ตรงซี่ทอง · กดเดินค้างปีน' : index < 4 ? 'เซฟที่ 5' : 'เซฟ '+(lastSave(index)+1);
    const age = Math.max(0,now-landedAt);
    const warning = age < 1100 && notice;
    const progress = message || warning || obstacleHint(index,age,player.pos) || hint;
    label.textContent = progress + ' · ' + (index + 1) + '/' + route.length + ' · ' + seconds(now - started)
      + (best ? ' · ดีสุด ' + seconds(best) : '');
    lastPaint = now;
  }

  function nearGate() {
    return player?.grounded && player.pos.distanceTo(gate) <= 1.6;
  }

  function begin() {
    if (!player || !available) return;
    panel.hidden = false;
    index = 0;
    move(route[0], route[1]);
    started = performance.now();
    landedAt = started;
    notice = '';
    trial.index = trial.elapsed = trial.age = 0;
    target();
    ring.visible = true;
    exit.hidden = false;
    start.textContent = 'ลองใหม่';
    paint(started);
    container.focus({ preventScroll: true });
  }
  start.onclick = () => {
    if (!exit.hidden || nearGate()) begin();
  };
  exit.onclick = () => {
    if (player && !exit.hidden) move(new THREE.Vector3(gate.x, groundAt(gate.x, gate.z + 1.3), gate.z + 1.3), gate, true);
    close();
    container.focus({ preventScroll: true });
  };

  function complete(now) {
    const elapsed = now - started;
    const record = !best || elapsed < best;
    if (record) {
      best = elapsed;
      try { localStorage.setItem(key, String(best)); } catch { /* ยังเทียบสถิติระหว่างรอบได้ */ }
    }
    paint(now, record ? 'สถิติใหม่!' : 'ถึงยอดแล้ว');
    started = null;
    ring.visible = false;
  }

  function tick(entry, blocked, now) {
    if (player !== entry || blocked || !entry) close();
    player = entry;
    available = Boolean(entry && !blocked);
    if (blocked || !entry) return;
    if (exit.hidden) {
      panel.hidden = !nearGate();
      if (!panel.hidden && !label.textContent) {
        label.textContent = 'ยอดฟ้า · โหมดยาก · '+route.length+' จุด';
        const action = actionOf('KeyF');
        start.textContent = !action || action === 'attack' ? 'F · เข้า Parkour' : 'เข้า Parkour';
      }
      return;
    }
    if (entry.pos.y < route[index].y - 3) {
      if (started !== null) reset(now);
      else move(route[finish], gate);
    }
    if (started === null) return;
    trial.index = index;
    trial.elapsed = now-started;
    trial.age = Math.max(0,now-landedAt);
    const hit = trapHit(index,entry.pos,trial.elapsed,trial.age);
    if (hit) return reset(now,hit);
    if (now - lastPaint >= 50) paint(now);
    if (!entry.grounded) return;
    // ตรวจระดับเท้าด้วย เพราะยืนชิดเสาจากพื้นด้านล่างได้
    const { x, y, z } = entry.pos;
    if (ladderAt(x,z)) return;
    const landed = islandAt(x, z);
    if (landed < 0 && skyLand.supportAt(x, z) === y && y > 0) return;
    if (landed >= 0 && Math.abs(route[landed].y - y) > .05) return reset(now);
    if (landed === index) return;
    if (landed === index + 1) {
      if (landingLocked(landed,trial.age)) return reset(now,'ลงตอนแท่นปิด');
      index = landed;
      landedAt = now;
      notice = '';
      if (index === finish) return complete(now);
    } else {
      return reset(now);
    }
    target();
    paint(now);
  }
  function enter() {
    if (panel.hidden || !exit.hidden || !nearGate()) return false;
    start.onclick();
    return true;
  }
  function pick(raycaster) {
    if (!available || !exit.hidden || !raycaster.intersectObject(guide,true).length) return false;
    begin();
    return true;
  }
  return { enter, pick, tick, ring, trial, jump: normal => jumpSpeed(index,normal), next: () => route[index + 1], inside: () => !exit.hidden, active: () => started !== null };
}
