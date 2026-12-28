// ตัวคุมด่าน "โรงช่างปีกเหนือเมฆ": เข้า/ออก จับเวลา จุดเซฟ และรายงานเซิร์ฟเวอร์เพื่อรับสิทธิ์ปีก
// ผังอยู่ใน sky-land.js · กลไกอยู่ใน sky-trials.js · ภาพอยู่ใน sky-islands.js · NPC อยู่ใน lounge-wingwright.js
import * as THREE from 'three';
import { actionOf } from './keybinds.js';
import { aim, islandAt, islands, ladderAt, posOf, SAVES, setClock, skyLand } from './sky-land.js';
import { forces, jumpSpeed, obstacleHint, trapHit } from './sky-trials.js';
import { WINGWRIGHT, groundAt } from './lounge-terrain.js';
import { createSkyHud } from './sky-hud.js';
import { CHAIN } from './sky-chain.js';

const FINISH = islands.length - 1;
const BEST_KEY = 'chok.parkour.tower.v1';
const DUO_KEY = 'chok.parkour.tower.duo.v1';
export const PASS_KEY = 'chok.parkour.pass.v1';
const TALK_RANGE = 1.5;
const FALL_LIMIT = 3;
const ACK_MS = 5000;
// โหมดผูกโซ่: โดนกับดักแล้วกระเด็น เพื่อนมีโอกาสดึงกลับ ไม่ใช่กลับจุดเซฟทันที
const KNOCK = { out: 5.5, up: 5, rest: 1100, loose: 480 };
const SIDE = 0.65; // ยืนคนละฝั่งตอนเริ่มกับกลับจุดเซฟ ไม่ซ้อนกัน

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

export function createParkour(scene, container, move, { socket = null, link = null, guide = null, stride = null, atWorkshop = () => true, onNotice = () => {} } = {}) {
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

  const trial = { index: 0, elapsed: 0, age: 0, victory: -1 };
  const hud = stride ? createSkyHud(container) : null;
  const shortcut = container.querySelector?.('#sky-go');
  const soundButton = container.querySelector?.('#sky-sound');
  let round = 0, preview = false;
  const cleared = () => document.documentElement?.classList.contains('sky-winner') ?? false;
  if (shortcut) shortcut.onclick = () => {
    if (!available || !exit.hidden) return;
    container.querySelector('#map-panel .panel-close').click();
    begin();
  };
  let best = Number(recall(BEST_KEY)) || 0;
  let duoBest = Number(recall(DUO_KEY)) || 0;
  let sent = 0;
  let knockedAt = -Infinity;
  let clockNow = 0; // เวลาของเฟรมล่าสุด ใช้ตอนมีข้อความจากเซิร์ฟเวอร์เข้ามาระหว่างเฟรม
  let available = false;
  let started = null;
  let landedAt = 0;
  let index = 0;
  let notice = '';
  let player;
  let lastPaint = -Infinity;
  const duo = () => Boolean(link?.active());
  // โดนโซ่เหวี่ยงข้ามแท่นได้ในโหมดคู่ เซิร์ฟเวอร์นับทีละแท่น จึงรายงานแท่นที่ข้ามให้ครบ
  function reportUpTo(step) {
    for (let i = sent + 1; i < step; i += 1) report(i);
    report(step);
    sent = Math.max(sent, step);
  }

  function report(step) {
    if (!socket || preview) return;
    if (step < FINISH) return socket.emit('parkour:step', step);
    const id = round, previously = cleared();
    socket.timeout(ACK_MS).emit('parkour:step', step, (err, res) => {
      if (res?.ok && res.pass) keep(PASS_KEY, res.pass);
      // ผลยืนยันรอบเก่าห้ามไปทับหน้าจอของคนที่กดเริ่มใหม่ทันที
      if (round !== id) return;
      if (err || !res?.ok) {
        hud?.reward('failed');
        return onNotice('ถึงยอดแล้ว แต่เซิร์ฟเวอร์ยืนยันรอบนี้ไม่ได้ ลองใหม่อีกรอบ');
      }
      hud?.reward(previously ? 'repeat' : 'unlocked');
    });
  }

  function syncClock(now) {
    trial.index = index;
    trial.elapsed = duo() ? link.elapsed() : now - started; // สองเครื่องต้องเห็นกลไกจังหวะเดียวกัน
    trial.age = Math.max(0, now - landedAt);
    setClock(trial.elapsed, index, trial.age);
  }

  function spot(i) {
    const p = vec(posOf(i, trial.elapsed));
    if (duo()) p.x += (link.mate().side ? 1 : -1) * Math.min(SIDE, islands[i].r * 0.5);
    return p;
  }

  function reset(now, reason = 'ตกจากทาง') {
    if (duo()) return link.fall(index); // เซิร์ฟเวอร์เลือกจุดเซฟที่ถึงแล้วทั้งคู่ แล้วสั่งกลับพร้อมกัน
    notice = reason;
    landedAt = now;
    index = lastSave(index);
    syncClock(now);
    move(spot(index), spot(index + 1));
    paint(now, reason);
  }

  function close() {
    if (!exit.hidden) {
      round++;
      hud?.reset();
      trial.victory = -1;
    }
    started = null;
    ring.visible = false;
    exit.hidden = true;
    panel.hidden = true;
    label.textContent = '';
  }

  function paint(now, message) {
    const warning = trial.age < 1300 && notice;
    const hint = (duo() && chainHint()) || obstacleHint(index, trial.elapsed, trial.age, player.pos)
      || 'จุดเซฟถัดไป ' + ((SAVES.find(s => s > index) ?? FINISH) + 1);
    label.textContent = (message || warning || hint) + ' · ' + (index + 1) + '/' + islands.length + ' · ' + seconds(trial.elapsed)
      + (record() ? ' · ดีสุด ' + seconds(record()) : '');
    hud?.paint(trial, stride, message || warning || hint, record());
    lastPaint = now;
  }
  const record = () => (duo() ? duoBest : best);
  function chainHint() {
    const { hanging, holding, taut } = link.state(), mate = link.mate();
    if (hanging) return 'ห้อยโซ่อยู่ กดกระโดดค้างเพื่อปีนกลับ';
    if (holding) return mate.name + ' ห้อยอยู่ เดินต้านไว้ แล้วกด E หรือปุ่มดึงโซ่ค้าง';
    if (index === FINISH) return 'รอ ' + mate.name + ' ขึ้นมาด้วย';
    return taut ? 'โซ่ตึงแล้ว รอ ' + mate.name : '';
  }

  const nearGate = () => Boolean(atWorkshop() && player?.grounded && player.pos.distanceTo(gate) <= TALK_RANGE);

  function begin() {
    if (!player || !available) return;
    sent = 0;
    preview = false;
    round++;
    trial.victory = -1;
    hud?.reset();
    panel.hidden = false;
    index = 0;
    started = performance.now();
    landedAt = started;
    notice = 'กระโดดซ้ำกลางอากาศได้อีก 1 ครั้ง';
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
    if (duo()) link.again();
    else if (!exit.hidden || nearGate()) begin();
  };
  exit.onclick = () => {
    if (player && !exit.hidden) move(gate.clone(), vec(WINGWRIGHT), true);
    link?.leave();
    close();
    container.focus({ preventScroll: true });
  };

  function complete(now) {
    const elapsed = duo() ? trial.elapsed : now - started;
    const fastest = !preview && (!record() || elapsed < record());
    if (fastest && duo()) keep(DUO_KEY, duoBest = elapsed);
    else if (fastest) keep(BEST_KEY, best = elapsed);
    syncClock(now);
    trial.victory = 0;
    hud?.finish(elapsed, fastest);
    paint(now, fastest ? 'สถิติใหม่!' : 'ถึงยอดแล้ว');
    started = null;
    ring.visible = false;
  }

  function invite(entry) {
    panel.hidden = !nearGate();
    guide?.greet(!panel.hidden);
    if (panel.hidden || label.textContent) return;
    label.textContent = cleared() ? 'โรงช่างปีก · ลองทำลายสถิติของคุณ' : 'โรงช่างปีก · พิชิตยอดเพื่อรับกรอบปีกดาวเหนือ';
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

  // กระเด็นออกจากกลางแท่น แล้วปล่อยให้โซ่กับเพื่อนตัดสินว่ารอดไหม
  function knock(entry, now, reason) {
    if (now - knockedAt < KNOCK.rest) return;
    knockedAt = now;
    landedAt = Math.min(landedAt, now);
    const c = posOf(index), x = entry.pos.x - c.x, z = entry.pos.z - c.z || 0.01, d = Math.hypot(x, z);
    entry.vel.x = x / d * KNOCK.out;
    entry.vel.z = z / d * KNOCK.out;
    entry.vy = KNOCK.up;
    entry.grounded = false;
    paint(now, reason);
  }
  // ตกแล้วจริงไหม: ห้อยโซ่อยู่ลึกได้เท่าความยาวโซ่ แต่ถ้าร่วงทั้งคู่ไม่ต้องรอ
  function fallen(entry) {
    const low = Math.min(posOf(index).y, islands[index].y);
    if (!duo()) return entry.pos.y < low - FALL_LIMIT;
    const mate = link.mate(), floor = Math.min(low, posOf(mate.index).y);
    return entry.pos.y < floor - FALL_LIMIT && (!mate.grounded || entry.pos.y < floor - CHAIN.length - 2.5);
  }

  function tick(entry, blocked, now) {
    if (player !== entry || blocked || !entry) {
      link?.leave();
      close();
    }
    player = entry;
    clockNow = now;
    available = Boolean(entry && !blocked);
    if (shortcut && shortcut.hidden === available) {
      shortcut.hidden = !available;
      soundButton.hidden = !available;
    }
    if (blocked || !entry) return;
    if (exit.hidden) return invite(entry);
    if (started === null) {
      if (duo()) link.step(entry, index, 1 / 60, now); // เพื่อนต้องได้รับข่าวว่าเราถึงยอดแล้ว
      if (entry.pos.y < islands[FINISH].y - FALL_LIMIT) move(vec(islands[FINISH]), gate);
      return;
    }
    const before = trial.elapsed;
    syncClock(now);
    if (trial.elapsed > before) carry(entry, before, trial.elapsed);
    const next = posOf(Math.min(FINISH, index + 1));
    ring.position.set(next.x, next.y + 0.03, next.z);
    if (duo()) link.step(entry, index, Math.min(0.1, Math.max(0, trial.elapsed - before) / 1000), now);
    if (fallen(entry)) return reset(now);
    const hit = trapHit(index, entry.pos, trial.elapsed);
    if (hit && !duo()) return reset(now, hit);
    if (hit) knock(entry, now, hit);
    if (index === FINISH && entry.grounded && (!duo() || link.mate().index === FINISH)) return summit(now);
    if (now - lastPaint >= 100) paint(now);
    if (entry.grounded) land(entry, now);
  }

  function summit(now) {
    complete(now);
    if (preview) hud?.reward('preview');
    else reportUpTo(FINISH);
  }
  function land(entry, now) {
    // ตรวจระดับเท้าด้วย เพราะยืนชิดหน้าผาจากพื้นด้านล่างได้
    const { x, y, z } = entry.pos;
    if (ladderAt(x, z, y)) return;
    const landed = islandAt(x, z, y);
    if (landed < 0 || landed === index) return;
    if (Math.abs(posOf(landed).y - y) > 0.2) return;
    if (landed !== index + 1 && !duo()) return reset(now, 'ข้ามแท่นไม่ได้');
    index = landed;
    landedAt = now;
    notice = SAVES.includes(index) ? 'บันทึกจุดพักแล้ว' : '';
    if (index < FINISH) reportUpTo(index);
    else if (!duo()) return summit(now);
    syncClock(now);
    paint(now);
  }

  if (link) {
    link.on.start = () => {
      if (player && available) return begin();
      return link.leave();
    };
    link.on.reset = (save, byMate) => {
      if (started === null) return;
      const now = clockNow;
      index = save;
      landedAt = now;
      notice = byMate ? link.mate().name + ' ตก ดึงเราลงไปด้วย' : 'ตกแล้ว กลับมาเริ่มพร้อมกัน';
      syncClock(now);
      move(spot(index), spot(Math.min(FINISH, index + 1)));
      paint(now, notice);
    };
    // เพื่อนไปแล้ว: วิ่งต่อคนเดียวจากตรงนี้ได้เลย เวลานับต่อจากเดิม
    link.on.end = ({ name, reason }) => {
      if (started !== null) started = clockNow - trial.elapsed;
      onNotice(reason === 'lost' ? 'ติดต่อ ' + name + ' ไม่ได้ ปลดโซ่แล้ว ไปต่อคนเดียวได้' : name + ' ออกจากด่านแล้ว ไปต่อคนเดียวได้');
    };
  }

  function enter() {
    if (panel.hidden || !exit.hidden || !nearGate()) return false;
    start.onclick();
    return true;
  }
  function pick(raycaster) {
    if (!available || !atWorkshop() || !guide || !exit.hidden || !guide.hit(raycaster)) return false;
    begin();
    return true;
  }
  return {
    enter, pick, tick, ring, trial,
    jump: normal => jumpSpeed(index, normal),
    next: () => (index < FINISH ? aim(index, player.pos) : islands[FINISH]),
    inside: () => !exit.hidden,
    canJoin: () => available && exit.hidden,
    // เท้าไม่ได้ยันพื้น: ห้อยโซ่หรือเพิ่งโดนกระแทก เกมต้องไม่เบรกความเร็วแนวราบ ไม่งั้นแกว่งไม่ได้
    loose: () => duo() && (link.state().hanging || clockNow - knockedAt < KNOCK.loose),
    hanging: () => duo() && link.state().hanging,
    panel, link,
    active: () => started !== null,
    animate(dt) {
      if (trial.victory >= 0) trial.victory = Math.min(6, trial.victory + dt);
    },
    debugAt(i) {
      preview = true;
      index = i;
      landedAt = performance.now();
      syncClock(landedAt);
      move(spot(i), spot(Math.min(FINISH, i + 1)));
    },
    guide,
  };
}
