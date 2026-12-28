// บอทวิ่งด่านจริง: ใช้ createParkour ตัวจริง + ฟิสิกส์ชุดเดียวกับ updateMe/updateVertical ใน lounge.js
// ค่าคงที่อ่านจากไฟล์เกมตรง ๆ → ใครปรับแรงกระโดดหรือความเร็วแล้วด่านผ่านไม่ได้ เทสต์จะตกทันที
import { readFileSync } from 'node:fs';
import { Scene, Vector3 } from 'three';
import { aim, climbStep, islandAt, islands, ladderAt, posOf, setClock, skyLand } from '../public/sky-land.js';
import { forces, jumpSpeed, trapHit } from '../public/sky-trials.js';
import { AIR_STEP, STEP_UP } from '../public/lounge-terrain.js';
import { createStride, DASH_SPEED } from '../public/sky-stride.js';
import { createParkour } from '../public/lounge-parkour.js';

const source = readFileSync(new URL('../public/lounge.js', import.meta.url), 'utf8');
const read = name => Number(source.match(new RegExp(`${name} = ([\\d.]+)`))[1]);
export const G = Object.fromEntries(['GRAVITY', 'JUMP_SPEED', 'RUN_SPEED', 'COYOTE_MS', 'SNAP_DOWN'].map(n => [n, read(n)]));
const LOOSE = read('LOOSE_GRIP');

export function openGame(socket = null, link = null) {
  const panel = { children: [{ textContent: '' }, {}, { hidden: true }] };
  globalThis.document ??= {};
  globalThis.document.createElement = () => panel;
  const p = { pos: new Vector3(), vel: { x: 0, z: 0 }, vy: 0, grounded: true, groundedAt: 0 };
  const log = [];
  const game = createParkour(new Scene(), { append() {}, focus() {} }, point => {
    p.pos.copy(point);
    p.vel.x = p.vel.z = p.vy = 0;
    p.grounded = true;
    log.push(point.clone());
  }, { socket, link });
  return { game, p, panel, moves: log };
}

// หนึ่งเฟรมของเกม: ลำดับเดียวกับ step() → parkour.tick → updateMe → updateVertical
export function frame({ game, p }, now, dt, { run, jump, at, dash = false, twice = false }) {
  game.tick(p, false, now);
  const stride = game.stride ??= createStride();
  if ((jump || twice) && !ladderAt(p.pos.x, p.pos.z, p.pos.y)) {
    const vy = stride.leap(game.jump(G.JUMP_SPEED), now - p.groundedAt <= G.COYOTE_MS);
    if (vy) {
      p.vy = vy;
      p.groundedAt = -Infinity;
    }
  }
  const fast = stride.step(dt, dash, run, p.grounded && !p.vy);
  const to = at ?? (run ? game.next() : null);
  const dx = to ? to.x - p.pos.x : 0, dz = to ? to.z - p.pos.z : 0, len = Math.hypot(dx, dz);
  const want = Math.min(fast ? DASH_SPEED : G.RUN_SPEED, len * 6);
  const k = 1 - Math.exp(-dt * (game.loose?.() ? LOOSE : len > 0 ? 10 : 7));
  p.vel.x += ((len > 0 ? dx / len * want : 0) - p.vel.x) * k;
  p.vel.z += ((len > 0 ? dz / len * want : 0) - p.vel.z) * k;
  const [mx, mz] = climbStep(p.pos, p.vel.x, p.vel.z, dt);
  slide(p, p.pos.x + mx, p.pos.z + mz);
  const floorY = skyLand.supportAt(p.pos.x, p.pos.z, p.pos.y, p.grounded ? STEP_UP : AIR_STEP), was = p.grounded;
  p.vy -= G.GRAVITY * dt;
  p.pos.y += p.vy * dt;
  p.grounded = p.pos.y <= floorY || (was && p.vy <= 0 && p.pos.y - floorY < G.SNAP_DOWN);
  if (p.grounded) {
    p.pos.y = floorY;
    p.vy = 0;
    p.groundedAt = now;
  }
}

export function slide(p, nx, nz) {
  const step = p.grounded ? STEP_UP : AIR_STEP, free = (x, z) => !skyLand.blockedAt(x, z, p.pos.y, step);
  if (free(nx, nz)) [p.pos.x, p.pos.z] = [nx, nz];
  else if (free(nx, p.pos.z)) p.pos.x = nx;
  else if (free(p.pos.x, nz)) p.pos.z = nz;
}

// ---------- สมองบอท: กดได้แค่ "วิ่ง" (ปุ่มเดียวกับมือถือ) กับ "กระโดด" ----------
const EDGE_JUMP = 0.4;
const SEE_MS = 170; // เห็นก้านเข็มล่วงหน้าเท่านี้แล้วโดดหลบ (ใกล้เวลาตอบสนองของคน)

export function press(index, p, elapsed) {
  const next = islands[index + 1];
  if (next.climb || next.bridge) return { run: true, jump: false };
  const here = posOf(index, elapsed), to = aim(index, p.pos);
  if (next.star === 'rise' && !p.grounded && p.vy < .75) return { run:true, twice:true };
  const x = p.pos.x - here.x, z = p.pos.z - here.z;
  if (Math.hypot(x, z) > here.r + 0.2) return { run: true, dash: next.star === 'dash', jump: false }; // เฟรมที่เพิ่งแตะแท่นใหม่ ยังไม่กดกระโดดซ้ำ
  const leaving = (to.x - p.pos.x) * x + (to.z - p.pos.z) * z > -0.05;
  const seen = { x: p.pos.x + p.vel.x * SEE_MS / 1000, y: p.pos.y, z: p.pos.z + p.vel.z * SEE_MS / 1000 };
  const danger = here.y !== undefined && islands[index].kind === 'record' && trapHit(index, seen, elapsed + SEE_MS);
  return { run: true, dash: next.star === 'dash', jump: p.grounded && (Boolean(danger) || (leaving && here.r - Math.hypot(x, z) < EDGE_JUMP)) };
}

export const standing = (i, elapsed) => ({
  pos: new Vector3().copy(posOf(i, elapsed)), vel: { x: 0, z: 0 }, vy: 0, grounded: true, groundedAt: 0,
});
const clone = p => ({ ...p, pos: p.pos.clone(), vel: { ...p.vel } });

// ลองช่วง index → index+1 หนึ่งครั้ง: รอ wait ms แล้วค่อยออกตัว · คืน null ถ้าตกหรือโดนกับดัก
export function attempt(index, from, elapsed, age, wait, dt = 1 / 60) {
  const p = clone(from);
  let before = elapsed;
  const game = {
    tick(entry, _blocked, now) {
      setClock(now, index, age + now - elapsed);
      const f = forces(entry, before, now);
      entry.pos.x += f.dx; entry.pos.y += f.dy; entry.pos.z += f.dz;
      entry.vy = f.vy;
      if (f.lifted && f.vy > 0) entry.grounded = false;
      before = now;
    },
    jump: normal => jumpSpeed(index, normal),
    next: () => aim(index, p.pos),
  };
  p.groundedAt = elapsed;
  for (let t = dt * 1000; t < wait + 5000; t += dt * 1000) {
    const now = elapsed + t;
    const keys = t < wait ? { run: false, jump: dodge(index, p, now), at: rim(index, p) } : press(index, p, now);
    frame({ game, p }, now, dt, keys);
    if (trapHit(index, p.pos, now)) return null;
    if (p.pos.y < islands[index].y - 3) return null;
    if (!p.grounded || ladderAt(p.pos.x, p.pos.z, p.pos.y)) continue;
    if (islandAt(p.pos.x, p.pos.z, p.pos.y) === index + 1) return { p, took: t };
  }
  return null;
}
// รอบนแท่นเครื่องตอก = ถอยไปยืนขอบแบบที่คนทำ ไม่ยืนใต้หัวค้อน
function rim(index, p) {
  const c = islands[index];
  if (c.kind !== 'press') return null;
  const x = p.pos.x - c.x, z = p.pos.z - c.z || 0.01, k = c.r * 0.86 / Math.hypot(x, z);
  return { x: c.x + x * k, z: c.z + z * k };
}
export const dodge = (index, p, now) => p.grounded && islands[index].kind === 'record' && Boolean(trapHit(index, p.pos, now + SEE_MS));

// ช่วงเวลาออกตัวที่รอด [เริ่ม, จบ] ทั้งหมดใน limit ms
export function windows(index, from, elapsed, age, { limit = 6000, step = 50, dt } = {}) {
  const found = [];
  for (let wait = 0; wait <= limit; wait += step) {
    if (!attempt(index, from, elapsed, age, wait, dt)) continue;
    const last = found.at(-1);
    if (last && wait - last[1] === step) last[1] = wait;
    else found.push([wait, wait]);
  }
  return found;
}

// เล่นด่านจริงตั้งแต่กดเริ่มจนถึงยอด · คืนเวลาที่ใช้และแท่นที่ผ่าน (บอทวางแผนจากสถานะจริงทุกแท่น)
export function playThrough(opened, { dt = 1 / 60, startAt = performance.now() } = {}) {
  const { game, p } = opened;
  let now = startAt;
  let index = -1, goAt = 0, falls = 0;
  const reached = [];
  for (let n = 0; n < 240 / dt && game.active() && falls < 12; n += 1) {
    now += dt * 1000;
    if (game.trial.index !== index) {
      if (game.trial.index < index) falls += 1;
      index = game.trial.index;
      reached.push(index);
      const limit = islands[index].fall ? islands[index].fall - 200 : 6000;
      const open = windows(index, p, game.trial.elapsed, game.trial.age, { limit, dt });
      // คนไม่เสี่ยงกับช่องแคบถ้ารออีกนิดแล้วได้ช่องกว้าง
      const best = open.find(([a, b]) => b - a >= 250) ?? open.toSorted((a, b) => b[1] - b[0] - a[1] + a[0])[0] ?? [0, 0];
      goAt = now + Math.min((best[0] + best[1]) / 2, best[0] + 150);
    }
    const keys = now < goAt ? { run: false, jump: dodge(index, p, game.trial.elapsed), at: rim(index, p) } : press(index, p, game.trial.elapsed);
    frame(opened, now, dt, keys);
  }
  return { reached, falls, time: now - startAt };
}
