// ตัวคุมด่าน "โรงช่างปีกเหนือเมฆ": เข้า/ออก จับเวลา จุดเซฟ และรายงานเซิร์ฟเวอร์เพื่อรับสิทธิ์ปีก
// ผังอยู่ใน sky-land.js · กลไกอยู่ใน sky-trials.js · ภาพอยู่ใน sky-islands.js · NPC อยู่ใน lounge-wingwright.js
import * as THREE from 'three';
import { actionOf } from './keybinds.js';
import { aim, islandAt, islands, ladderAt, posOf, SAVES, setClock, skyLand } from './sky-land.js';
import { forces, jumpSpeed, obstacleHint, trapHit } from './sky-trials.js';
import { WINGWRIGHT, groundAt } from './lounge-terrain.js';
import { WINGS_FOR_ALL } from './wing-options.js';

const FINISH = islands.length - 1;
const BEST_KEY = 'chok.parkour.wingwright.v1';
export const PASS_KEY = 'chok.parkour.pass.v1';
const TALK_RANGE = 1.5;
const FALL_LIMIT = 3;
const ACK_MS = 5000;

const lastSave = i => SAVES.findLast(point => point <= i);
const gate = new THREE.Vector3(WINGWRIGHT.gate.x, groundAt(WINGWRIGHT.gate.x, WINGWRIGHT.gate.z), WINGWRIGHT.gate.z);
const seconds = ms => (ms / 1000).toFixed(2) + ' วิ';
const vec = ({ x, y, z }) => new THREE.Vector3(x, y, z);

function recall(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function keep(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* ปิดพื้นที่เก็บข้อมูล: ยังใช้ค่าในหน้านี้ได้ */ }
}

export function createParkour(scene, container, move, { socket = null, guide = null, onNotice = () => {} } = {}) {
  const panel = document.createElement('div');
  panel.className = 'parkour';
  panel.innerHTML = '<span></span><button type="button">Parkour</button><button type="button" hidden>ออก</button>';
  panel.hidden = true;
  container.append(panel);
  const [label, start, exit] = panel.children;
  if (guide) scene.add(guide.root);

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.48, 32),
    new THREE.MeshBasicMaterial({ color: 0xffdc52, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;

  const trial = { index: 0, elapsed: 0, age: 0 };
  let best = Number(recall(BEST_KEY)) || 0;
  let available = false;
  let started = null;
  let landedAt = 0;
  let index = 0;
  let notice = '';
  let player;
  let lastPaint = -Infinity;
  let hasPass = false;

  // ใบผ่านด่านจากครั้งก่อน: ยื่นทุกครั้งที่ต่อเซิร์ฟเวอร์ใหม่ (เซิร์ฟเวอร์ตรวจลายเซ็นเอง)
  function claim() {
    const pass = recall(PASS_KEY);
    if (pass) socket.emit('parkour:claim', pass, res => { hasPass = res?.ok === true; });
  }
  if (socket) {
    socket.on('connect', claim);
    if (socket.connected) claim();
  }

  function report(step) {
    if (!socket) return;
    if (step < FINISH) return socket.emit('parkour:step', step);
    socket.timeout(ACK_MS).emit('parkour:step', step, (err, res) => {
      if (err || !res?.ok) return onNotice('ถึงยอดแล้ว แต่เซิร์ฟเวอร์ยืนยันรอบนี้ไม่ได้ ลองใหม่อีกรอบ');
      if (res.pass) keep(PASS_KEY, res.pass);
      onNotice(hasPass ? 'ผ่านด่านอีกครั้ง' : WINGS_FOR_ALL ? 'ผ่านด่านบนเมฆแล้ว' : 'ได้สิทธิ์สวมปีกแล้ว เลือกปีกได้ในหน้าแต่งตัว');
      hasPass = true;
    });
  }

  function syncClock(now) {
    trial.index = index;
    trial.elapsed = now - started;
    trial.age = Math.max(0, now - landedAt);
    setClock(trial.elapsed, index, trial.age);
  }

  function spot(i) {
    return vec(posOf(i, trial.elapsed));
  }

  function reset(now, reason = 'ตกจากทาง') {
    notice = reason;
    landedAt = now;
    index = lastSave(index);
    syncClock(now);
    move(spot(index), spot(index + 1));
    paint(now, reason);
  }

  function close() {
    started = null;
    ring.visible = false;
    exit.hidden = true;
    panel.hidden = true;
    label.textContent = '';
  }

  function paint(now, message) {
    const warning = trial.age < 1300 && notice;
    const hint = obstacleHint(index, trial.elapsed, trial.age, player.pos)
      || 'จุดเซฟถัดไป ' + ((SAVES.find(s => s > index) ?? FINISH) + 1);
    label.textContent = (message || warning || hint) + ' · ' + (index + 1) + '/' + islands.length + ' · ' + seconds(now - started)
      + (best ? ' · ดีสุด ' + seconds(best) : '');
    lastPaint = now;
  }

  const nearGate = () => Boolean(player?.grounded && player.pos.distanceTo(gate) <= TALK_RANGE);

  function begin() {
    if (!player || !available) return;
    panel.hidden = false;
    index = 0;
    started = performance.now();
    landedAt = started;
    notice = '';
    syncClock(started);
    move(spot(0), spot(1));
    socket?.emit('parkour:start');
    ring.visible = true;
    exit.hidden = false;
    start.textContent = 'เริ่มใหม่';
    paint(started);
    container.focus({ preventScroll: true });
  }
  start.onclick = () => {
    if (!exit.hidden || nearGate()) begin();
  };
  exit.onclick = () => {
    if (player && !exit.hidden) move(gate.clone(), vec(WINGWRIGHT), true);
    close();
    container.focus({ preventScroll: true });
  };

  function complete(now) {
    const elapsed = now - started;
    const record = !best || elapsed < best;
    if (record) {
      best = elapsed;
      keep(BEST_KEY, best);
    }
    paint(now, record ? 'สถิติใหม่!' : 'ถึงยอดแล้ว');
    started = null;
    ring.visible = false;
  }

  function invite(entry) {
    panel.hidden = !nearGate();
    guide?.greet(!panel.hidden);
    if (panel.hidden || label.textContent) return;
    label.textContent = hasPass ? 'โรงช่างปีก · ผ่านด่านแล้ว วิ่งทำเวลาได้อีก' : WINGS_FOR_ALL ? 'โรงช่างปีก · ปีกหยิบไปสวมได้เลย หรือขึ้นไปลองด่านบนเมฆ' : 'โรงช่างปีก · ผ่านด่านบนเมฆแล้วรับปีกไปสวม';
    const action = actionOf('KeyF');
    start.textContent = !action || action === 'attack' ? 'F · ขึ้นไปลอง' : 'ขึ้นไปลอง';
  }

  // แท่นพาไป ลมพัด ใบพัดยก · เรียกก่อนเกมคิดการเดินของเฟรมนี้
  function carry(entry, before, now) {
    const f = forces(entry, before, now);
    entry.pos.x += f.dx;
    entry.pos.y += f.dy;
    entry.pos.z += f.dz;
    entry.vy = f.vy;
    if (f.lifted && f.vy > 0) entry.grounded = false;
  }

  function tick(entry, blocked, now) {
    if (player !== entry || blocked || !entry) close();
    player = entry;
    available = Boolean(entry && !blocked);
    if (blocked || !entry) return;
    if (exit.hidden) return invite(entry);
    if (started === null) {
      if (entry.pos.y < islands[FINISH].y - FALL_LIMIT) move(vec(islands[FINISH]), gate);
      return;
    }
    const before = trial.elapsed;
    syncClock(now);
    if (trial.elapsed > before) carry(entry, before, trial.elapsed);
    const next = posOf(index + 1);
    ring.position.set(next.x, next.y + 0.03, next.z);
    if (entry.pos.y < Math.min(posOf(index).y, islands[index].y) - FALL_LIMIT) return reset(now);
    const hit = trapHit(index, entry.pos, trial.elapsed);
    if (hit) return reset(now, hit);
    if (now - lastPaint >= 100) paint(now);
    if (entry.grounded) land(entry, now);
  }

  function land(entry, now) {
    // ตรวจระดับเท้าด้วย เพราะยืนชิดหน้าผาจากพื้นด้านล่างได้
    const { x, y, z } = entry.pos;
    if (ladderAt(x, z)) return;
    const landed = islandAt(x, z);
    if (landed < 0 || landed === index) return;
    if (Math.abs(posOf(landed).y - y) > 0.2) return;
    if (landed !== index + 1) return reset(now, 'ข้ามแท่นไม่ได้');
    index = landed;
    landedAt = now;
    notice = '';
    report(index);
    if (index === FINISH) return complete(now);
    syncClock(now);
    paint(now);
  }

  function enter() {
    if (panel.hidden || !exit.hidden || !nearGate()) return false;
    start.onclick();
    return true;
  }
  function pick(raycaster) {
    if (!available || !guide || !exit.hidden || !guide.hit(raycaster)) return false;
    begin();
    return true;
  }
  return {
    enter, pick, tick, ring, trial,
    jump: normal => jumpSpeed(index, normal),
    next: () => (index < FINISH ? aim(index, player.pos) : islands[FINISH]),
    inside: () => !exit.hidden,
    active: () => started !== null,
    debugAt(i) {
      index = i;
      landedAt = performance.now();
      syncClock(landedAt);
      move(spot(i), spot(Math.min(FINISH, i + 1)));
    },
    guide,
  };
}
