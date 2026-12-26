// ท่าชุดที่ 4 ของนักธนูและจอมเวท · โครงเดียวกับ arts-wonders-1.js (skill ตอนกดปุ่ม, steps ตามที่ server ตัดสิน)
import { CHESS_HALF, chessHits, SKILLS } from '../arena-rules.js';
import { around, down, inn, out, pop, TAU, TINT } from './arts-base.js';
import * as THREE from 'three';

const JADE = { c1: [0.06, 1.1, 0.62], c2: [1.6, 1.75, 1.0], lit: [0.35, 1, 0.65], mark: 'gust' };
const ASTRAL = { c1: [0.16, 0.62, 1.5], c2: [1.9, 1.45, 0.85], lit: [0.4, 0.7, 1], mark: 'astral' };
const GOLD = TINT.gold;
const ms = (x) => x / 1000;
const quick = (k) => Math.min(1, k * 10);
const ARROWS = 8;
const PIECE = { rook: 1, knight: 2, queen: 3 }; // เลขที่รูปทรง moves ใช้เลือกลายช่อง

export function wondersTwo({ core, stage, own, spot, world, boom, gather, slit, hit, star }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  const marks = new Map(); // คนโดนตรา → { n, until, ends }
  const jellies = new Map(); // เลขแมงกะพรุน → { pos, goal, ends, flash }

  // ---------- ตราล่าเหยื่อ ----------
  const chestOf = (foe, y = 1.1) => [foe.pos.x, foe.viewY + y, foe.pos.z];
  function huntmark(e, s, ry) {
    const g = own(e, ry);
    gather(g, JADE, [0, 1.15, 0.6], ms(s.windup) * 0.85, 10);
    g.put('sigil', { ...JADE, at: [0, 1.2, 0.8], face: 'quad', size: (k) => 0.75 * pop(inn(0, 0.5, k)), life: ms(s.windup) + 0.2, p: 1, a: (k) => Math.min(1, (1 - k) * 4), order: 20, seed: 1 });
    core.after(ms(s.windup), () => star(own(e, ry), JADE, [0, 1.15, 0.7], 1.1));
  }
  function huntShot(s) {
    const w = world();
    const v = Math.hypot(s.vx, s.vz) || 1;
    const at = (back) => [s.pos.x - (s.vx / v) * back, s.pos.y, s.pos.z - (s.vz / v) * back];
    const parts = [
      w.put('arrow', { ...JADE, real: true, face: 'line', ends: () => [at(1.5), at(-0.3)], w: 0.26, life: 3, hold: 0.3, a: 1, order: 21 }),
      w.put('comet', { ...JADE, face: 'line', ends: () => [at(-0.2), at(2.4)], w: 0.3, life: 3, hold: 0.2, a: 1, order: 20 }),
    ];
    return {
      move: () => w.burst(3, { ...JADE, at: at(0.2), speed: [0.2, 1.4], g: 1, life: [0.2, 0.5] }),
      end() {
        for (const p of parts) p.end(0.05);
        hit(w, JADE, at(0), 0.9, 20, 0.25);
      },
    };
  }
  function dropMark(foe, tail = 0.15) {
    for (const p of marks.get(foe)?.ends ?? []) p.end(tail);
    marks.delete(foe);
  }
  function mark({ foe, n, ms: until }) {
    dropMark(foe);
    const w = world();
    const life = ms(until);
    const m = { ends: [] };
    marks.set(foe, m);
    m.ends.push(
      w.put('sigil', { ...JADE, real: true, move: () => chestOf(foe, 1.15), size: (k) => 1.35 * pop(inn(0, 0.08, k)), life, p: (k) => n - 1 + inn(0, 0.05, k), a: (k) => quick(k) * Math.min(1, (1 - k) * 8), order: 22, seed: 1 }),
      w.put('timer', { ...JADE, real: true, move: () => [foe.pos.x, 0.05, foe.pos.z], size: 1.35, life, face: 'flat', a: 1, order: 9 }),
      w.put('rune', { ...JADE, real: true, move: () => [foe.pos.x, 0.05, foe.pos.z], size: 1.05, life, face: 'flat', a: (k) => 0.4 * Math.min(1, (1 - k) * 8) }),
    );
    w.put('ring', { ...JADE, at: chestOf(foe), size: (k) => 0.4 + out(k) * 1.5, life: 0.35, a: down, order: 21 });
  }
  // ตราเต็ม: ศรวิญญาณแปดดอกเล็งเข้าหาเป้า ค้างแวบ แล้วแทงพร้อมกัน
  function markFull({ foe, ms: wait }) {
    dropMark(foe, 0.4);
    const w = world();
    const life = ms(wait);
    stage.dim(0.42, life + 0.15, 5);
    w.put('sigil', { ...JADE, real: true, move: () => chestOf(foe, 1.15), size: (k) => 1.7 - 0.9 * inn(0.7, 1, k), life, p: 3, a: 1, order: 22, seed: 1 });
    for (let i = 0; i < ARROWS; i += 1) {
      const a = (i / ARROWS) * TAU + 0.2;
      const lift = i % 2 ? 1.2 : 0;
      const late = i * 0.02;
      core.after(late, () => {
        const span = life - late + 0.1;
        const tip = (k) => 2.9 + 0.35 * inn(0.4, 0.75, k) - 3.1 * inn(1 - 0.16 / span, 1, k) ** 1.5;
        const at = (r) => { const [x, y, z] = chestOf(foe); return [x + Math.cos(a) * r, y + lift * (r / 2.9), z + Math.sin(a) * r]; };
        w.line('arrow', (k) => [at(tip(k) + 1.7), at(Math.max(0, tip(k)))], null, { ...JADE, real: true, w: 0.24, life: span, a: quick, order: 21 });
        w.put('star', { ...JADE, at: at(2.9), size: 0.7, life: 0.28, a: down, order: 25 });
      });
    }
    core.after(life, () => {
      const g = spot(foe.pos);
      boom(g, JADE, 1.7, { power: 1, rocks: 10, sparks: 90, impact: true, crack: 1.4 });
      for (let i = 0; i < 4; i += 1) slit(g, JADE, [0, 1.1, 0], (i / 4) * Math.PI + 0.2, 2.6, 0.42, 0.34);
      g.put('tornado', { ...JADE, at: [0, 0, 0], size: (k) => [0.7 + k, 3, 0.7 + k], life: 0.7, face: 'funnel', a: (k) => 0.9 * (1 - k) });
    });
  }

  // ---------- มังกรวายุ ----------
  function winddragon(e, s, ry, { at }) {
    if (!at) return;
    const c = JADE;
    const g = own(e, ry);
    const w = world();
    const gap = Math.max(1, Math.hypot(at.x - e.pos.x, at.z - e.pos.z));
    const t = spot(at, Math.atan2(at.x - e.pos.x, at.z - e.pos.z));
    const [start, pass, dive] = [ms(s.windup), ms(s.windup + s.hits[0].at), ms(s.windup + s.hits[1].at)];
    stage.dim(0.34, dive + 0.2, 4);
    gather(g, c, [0, 1.2, 0.6], start * 0.8, 12);
    g.put('spiral', { ...c, at: [0, 1.2, 0.7], size: 0.9, life: start, p: 2.4, a: (k) => k * 1.1, order: 19 });
    // เส้นทาง: เลื้อยผ่านเป้า → วนรอบสองวงไต่สูงขึ้น → ทะยาน → ดิ่ง (พิกัดยึดเป้าเป็นศูนย์)
    const pts = [[0, 1.2, -gap + 0.6], [0.9, 1.5, -gap * 0.66], [-0.8, 1.1, -gap * 0.3], [0.45, 1.15, 0.3], [0.5, 1.2, 1.7]];
    for (let i = 1; i <= 12; i += 1) pts.push([Math.sin((i / 6) * TAU + 0.3) * 2.15, 1.15 + i * 0.17, Math.cos((i / 6) * TAU + 0.3) * 2.15]);
    pts.push([1.0, 4.6, 1.6], [0.35, 5.6, 0.4], [0.02, 4.4, 0], [0, 2.2, 0], [0, 0, 0]);
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...t.map(p))), false, 'centripetal');
    curve.arcLengthDivisions = 400;
    const L = curve.getLength();
    const LONG = 10.5;
    const reach = dive - start;
    const life = reach + 0.42;
    // ผ่านตัวเป้าตรงเวลา pass · หลังจากนั้นคุมให้ถึงพื้นตรงเวลา dive
    const passU = (gap - 0.4) * 1.12 / L;
    const passT = (pass - start) / reach;
    const headAt = (k) => { const x = Math.min(1.2, (k * life) / reach); return x < passT ? passU * (x / passT) : passU + (1 - passU) * ((x - passT) / (1 - passT)) ** 1.12; };
    const v = new THREE.Vector3();
    const point = (u) => curve.getPointAt(Math.max(0, Math.min(1, u)), v).toArray();
    const body = (k) => (q) => {
      const u = headAt(k) - (q * LONG) / L;
      return [...point(u), Math.min(1, Math.max(0, (u * L) / 0.8)) * Math.min(1, Math.max(0, ((1 - u) * L) / 0.5 + 0.02))];
    };
    core.after(start, () => {
      model(w, 0, 'dragon', { c, body: [0.02, 0.16, 0.12], life, thick: 0.29, path: body, heat: 0.35, jaw: (k) => 0.35 + 0.65 * inn(0.72, 0.9, k) });
      star(g, c, [0, 1.2, 0.9], 2);
      stage.hit(0.6, c.lit);
      g.put('ring', { ...c, at: [0, 1.2, 0.8], size: (k) => 0.4 + out(k) * 2, life: 0.4, a: down });
      core.every(reach, 0.035, (x) => {
        const u = headAt((x * reach) / life);
        w.burst(7, { ...c, at: point(u), speed: [0.3, 2.4], g: 0.6, life: [0.35, 0.9], spread: 0.4 });
        if (w.rnd() < 0.5) w.put('smoke', { c1: [0.2, 0.9, 0.6], c2: [0.1, 0.5, 0.35], at: point(u - 0.12), size: (k) => 0.35 + k * 0.5, life: 0.6, a: 0.35, order: 16 });
      });
    });
    core.after(pass, () => {
      hit(t, c, [0, 1.1, 0], 1.7, 50, 0.7);
      t.put('spiral', { ...c, at: [0, 0.05, 0], size: s.radius, life: dive - pass, face: 'flat', p: 2.4, a: (k) => 0.7 * Math.min(1, k * 5) });
      t.put('tornado', { ...c, at: [0, 0, 0], size: [s.radius * 0.95, 3.4, s.radius * 0.95], life: dive - pass, face: 'tube', a: (k) => 0.17 * Math.min(1, k * 4) * Math.min(1, (1 - k) * 6) });
    });
    core.after(dive, () => {
      boom(t, c, s.radius + 0.5, { power: 1.4, rocks: 24, sparks: 120, impact: true, crack: 2.2 });
      t.put('tornado', { ...c, at: [0, 0, 0], size: (k) => [1.1 + out(k) * 1.6, 5.2, 1.1 + out(k) * 1.6], life: 1.1, face: 'funnel', a: (k) => 1.1 * (1 - k) });
      t.put('beam', { ...c, face: 'line', ends: () => [[0, 0, 0], [0, 7, 0]], w: 1.1, life: 0.45 });
    });
  }

  // ---------- แมงกะพรุนดารา ----------
  const Y = 2.55;
  const R = SKILLS.starjelly.radius;
  function starjelly(e, s, ry, { at, jelly }) {
    const g = own(e, ry);
    const start = ms(s.windup);
    stage.dim(0.55, start + 0.6, 4);
    gather(g, ASTRAL, [0, 2, 1.1], start * 0.8, 9);
    if (!at) return;
    core.after(start, () => spawnJelly({ id: jelly, at, ms: s.life - s.windup }));
  }
  function spawnJelly({ id, at, ms: until }) {
    if (jellies.has(id)) return;
    const c = ASTRAL;
    const w = world();
    const life = ms(until) + 0.4; // เผื่อสัญญาณจบมาช้า · ปกติ jellyEnd เป็นคนเก็บ
    const j = { pos: { ...at }, goal: { ...at }, flash: -9, ends: [], on: true };
    jellies.set(id, j);
    core.follow(life, (_, dt) => {
      const k = 1 - Math.exp(-7 * dt);
      j.pos.x += (j.goal.x - j.pos.x) * k;
      j.pos.z += (j.goal.z - j.pos.z) * k;
    });
    const show = (k) => quick(k) * Math.min(1, (1 - k) * 6);
    j.ends.push(
      model(w, 0, 'jelly', { c, life, seed: 3, at: () => [j.pos.x, Y + Math.sin(core.clock() * 2.2) * 0.12, j.pos.z], size: (k) => 1.18 * pop(inn(0, 0.12, k)), a: show, heat: () => 0.35 + 0.9 * Math.max(0, 1 - (core.clock() - j.flash) * 3) }),
      w.put('glow', { ...c, real: true, move: () => [j.pos.x, Y + 0.3, j.pos.z], size: 2.5, life, a: (k) => 0.2 * show(k), order: 14 }),
      w.put('rune', { ...c, real: true, move: () => [j.pos.x, 0.05, j.pos.z], size: R, life, face: 'flat', a: (k) => 0.5 * show(k) }),
    );
    star(w, c, [at.x, Y, at.z], 2);
    core.every(life, 0.09, () => j.on && w.burst(4, { ...c, at: [j.pos.x, Y + 0.2, j.pos.z], spread: 1.1, speed: [0.1, 0.5], g: 0.25, life: [0.6, 1.3], size: [0.012, 0.035] }));
  }
  function jellyAt({ id, at }) {
    const j = jellies.get(id);
    if (j) j.goal = { ...at };
  }
  // เวทของเจ้าของโดนคู่: แมงกะพรุนวาร์ปไปหาทันที ทิ้งสายดาวไว้ให้เห็นว่ามาจากไหน
  function jellyHop({ id, at }) {
    const j = jellies.get(id);
    if (!j || !at) return;
    const w = world();
    w.line('beam', [j.pos.x, Y, j.pos.z], [at.x, Y, at.z], { ...ASTRAL, w: 0.55, life: 0.35, a: 1 });
    star(w, ASTRAL, [j.pos.x, Y, j.pos.z], 1.4);
    Object.assign(j.pos, at);
    j.goal = { ...at };
    j.flash = core.clock();
    star(w, ASTRAL, [at.x, Y, at.z], 2);
    w.put('ring', { ...ASTRAL, at: [at.x, Y, at.z], size: (k) => 0.4 + out(k) * 1.8, life: 0.4, a: down });
  }
  function jellyZap({ id, foes = [] }) {
    const j = jellies.get(id);
    if (!j) return;
    const c = ASTRAL;
    const w = world();
    const { x, z } = j.pos;
    j.flash = core.clock();
    for (const foe of foes) {
      for (let i = 0; i < 3; i += 1) w.zap([x + w.rnd(-0.6, 0.6), Y - 0.6, z + w.rnd(-0.6, 0.6)], [foe.pos.x, foe.viewY + 1.05, foe.pos.z], { ...c, w: 0.12, life: 0.34 });
      hit(spot(foe.pos), c, [0, 1.05, 0], 1.3, 30, 0.4);
    }
    for (let i = 0; i < 4; i += 1) { const q = around(R * 0.8, i * 1.57 + w.rnd(0, 1)); w.zap([x, Y - 0.4, z], [x + q[0], 0.05, z + q[2]], { ...c, w: 0.05, life: 0.26 }); }
    w.put('wave', { ...c, at: [x, 0.06, z], size: R * 1.1, life: 0.5, face: 'flat', a: 0.9 });
  }
  function jellyHit({ id }) {
    const j = jellies.get(id);
    if (!j) return;
    j.flash = core.clock();
    world().burst(24, { ...ASTRAL, at: [j.pos.x, Y, j.pos.z], speed: [1, 4] });
  }
  function jellyEnd({ id, why }) {
    const j = jellies.get(id);
    if (!j) return;
    jellies.delete(id);
    j.on = false;
    for (const p of j.ends) p.end(why === 'pop' ? 0.08 : 0.3);
    const g = spot(j.pos);
    hit(g, ASTRAL, [0, Y, 0], why === 'pop' ? 2.2 : 1.4, 60, 0.3);
    g.put('ring', { ...ASTRAL, at: [0, Y, 0], size: (k) => 0.6 + out(k) * 1.8, life: 0.5, a: down });
  }

  // ---------- หมากสวรรค์ ----------
  function starchess(e, s, ry, { at }) {
    if (!at) return;
    const c = GOLD;
    const g = spot(at, ry);
    const base = own(e, ry);
    const last = ms(s.falls.at(-1));
    const total = last + 1.1;
    stage.dim(0.34, last + 0.3, 3);
    gather(base, c, [0, 1.7, 0.2], ms(s.windup) * 0.8, 10);
    g.put('board', { c1: c.c1, c2: c.c2, at: [0, 0.03, 0], face: 'flat', size: s.cell * 4.5, life: total, p: (k) => out(inn(0.03, 0.03 + ms(s.windup) / total, k)), a: (k) => Math.min(1, (1 - k) * 7), order: 5, seed: 6 });
    base.put('clock', { ...c, at: [0, 2.6, 0.4], size: 0.9, life: ms(s.windup) + 0.4, p: (k) => k * 9, a: (k) => 0.7 * Math.min(1, (1 - k) * 4), order: 18 });
  }
  function cellsOf(kind, cell) {
    const list = [];
    for (let x = -CHESS_HALF; x <= CHESS_HALF; x += 1) for (let z = -CHESS_HALF; z <= CHESS_HALF; z += 1) {
      const [dx, dz] = [x - cell.x, z - cell.z];
      if ((dx || dz) && chessHits(kind, dx, dz)) list.push({ x, z, far: Math.max(Math.abs(dx), Math.abs(dz)) });
    }
    return list;
  }
  // หมากหนึ่งตัว: ช่องที่จะโดนสว่าง → หมากตก → แสงพุ่งจากทุกช่องที่โดน
  function piece({ at, ry, kind, cell, size, ms: until, last }) {
    const c = GOLD;
    const g = spot(at, ry);
    const land = ms(until);
    const big = kind === 'queen' ? 1.75 : 1.45;
    const home = [cell.x * size, 0, cell.z * size];
    g.put('moves', { ...c, real: true, at: [0, 0.055, 0], face: 'flat', size: size * 4.5, life: land, p: PIECE[kind] * 10000 + (cell.x + 50) * 100 + (cell.z + 50), a: (k) => Math.min(1, k * 8), order: 9 });
    core.after(land - 0.3, () => {
      const life = last ? 1.4 : 2.3;
      const drop = 0.3 / life;
      model(g, ry, kind, { c, body: [0.62, 0.6, 0.66], life, seed: PIECE[kind] * 4 + 1, turn: Math.PI, at: (k) => [home[0], 8.5 * (1 - inn(0, drop, k) ** 2), home[2]], size: (k) => { const q = inn(drop, drop + 0.12 / life, k); const sq = Math.sin(q * Math.PI) * 0.16; return [big * (1 + sq), big * (1 - sq), big * (1 + sq)]; }, heat: (k) => 0.35 + 1.1 * Math.max(0, 1 - Math.abs(k - drop) * life * 3), melt: (k) => inn(1 - 0.5 / life, 1, k) });
      g.line('comet', (k) => { const y = 8.5 * (1 - k * k); return [[home[0], y, home[2]], [home[0], y + 3.4, home[2]]]; }, null, { ...c, w: 0.8, life: 0.3, a: 0.9 });
    });
    core.after(land, () => {
      const [x, , z] = g.map(home);
      boom(spot({ x, z }, ry), c, last ? 2 : 1.3, { power: last ? 1.4 : 0.8, rocks: 10, sparks: 50, crack: 1.1, impact: last });
      for (const one of cellsOf(kind, cell)) {
        const o = [one.x * size, 0, one.z * size];
        core.after(kind === 'knight' ? 0.05 : one.far * 0.035, () => {
          g.put('pillar', { ...c, at: o, size: (k) => [size * 0.46, 1.5 + out(k) * 1.3, size * 0.46], life: 0.5, face: 'tube', a: 0.75 });
          g.burst(4, { ...c, at: [o[0], 0.1, o[2]], speed: [1, 4], up: [1, 2.4] });
        });
        if (kind === 'knight') g.line('beam', [home[0], 0.5, home[2]], [o[0], 0.1, o[2]], { ...c, w: 0.2, life: 0.35, a: 0.9 });
      }
    });
  }

  return {
    skill: { huntmark, winddragon, starjelly, starchess },
    steps: { 'huntmark.mark': mark, 'huntmark.full': markFull, 'starjelly.jellyAt': jellyAt, 'starjelly.jellyHop': jellyHop, 'starjelly.jellyZap': jellyZap, 'starjelly.jellyHit': jellyHit, 'starjelly.jellyEnd': jellyEnd, 'starjelly.jelly': spawnJelly, 'starchess.piece': piece },
    shot: { huntshot: huntShot },
    clear() {
      marks.clear();
      jellies.clear();
    },
  };
}
