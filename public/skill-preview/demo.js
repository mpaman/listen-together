// บทสาธิตของทุกสกิล: ใครยืนตรงไหน ออกท่าเมื่อไหร่ โดนตอนไหน · ระยะและเวลาอ่านจาก arena-rules.js ทั้งหมด
// เดินเวลาเองด้วย tick(dt) จึงหยุด ย้อน และถ่ายภาพทีละจังหวะได้ · ลำดับการเรียกเอฟเฟกต์เหมือนที่ lounge-duel.js ทำ
import { aheadOf, attackSpec, BODY_RADIUS, crossOf, drakeStep, graspAt, linePoints, SHOT_HEIGHT, SKILLS, starDrops, throwPoint } from '../arena-rules.js';
import { skillOmens } from '../duel-omens.js';
import { carryAt } from '../lounge-duelwonders.js';

import { sixDemo } from './set6.js';
const START = 250; // ให้เห็นท่ายืนก่อนแวบหนึ่ง
const TAIL = 900; // ค้างดูควันหลงก่อนเริ่มรอบใหม่
// ระยะยืนของคู่ (เมตร) ให้เห็นท่าเต็มระยะ · ไม่ระบุ = 3.2
const GAP = { bloodtrail: 1.5, seesaw: 5, stillair: 5, windstag: 4.5, timeloop: 2, riftwave: 4, parry: 1.6, riftcut: 4, bloodrush: 1.7, shadow: 4.3, nightline: 4, riftstep: 2.6, bloodfan: 3.4, eruption: 3.8, galepush: 2.2, sandglass: 3.6, thrown: 4.2, leap: 4.2, faultline: 3.4, firewheel: 3, cyclone: 4.4, trap: 4, volley: 4.4, skybeam: 5, stormbird: 4.6, orbit: 3, rewind: 4,
  inkline: 2.6, sakura: 2.4, shadowchain: 4.6, nightbeast: 4, rockwall: 5.2, titanhand: 3.6, huntmark: 4.2, winddragon: 5, starjelly: 4, starchess: 4,
  voltleap: 4.4, thundergod: 4, windstep: 1.6, starfall: 5,
  inkworld: 4.6, inkring: 3.6, bloodmoon: 1.7, deathmark: 4, stormpillar: 3.4, galeheart: 5, hawk: 4.6, winddrake: 4.4, timestop: 3.6 };
const BIG = { yaw: 0.45, pitch: 0.34, dist: 10.4, y: 1.5, z: 2.7 };
const view = (yaw, pitch, dist, y, z) => ({ yaw, pitch, dist, y, z });
const HOME = { yaw: 0.62, pitch: 0.36, dist: 8.2, y: 1.15, z: 1.7 };
const CAM = { gravity: { ...BIG, y: 2.1, dist: 11.4 }, daybreak: { ...BIG, y: 2.2, dist: 11.2 }, redmoon: { ...BIG, pitch: 0.2, y: 1.9 }, timestop: { ...BIG, y: 1.8 }, nightline: { ...BIG, yaw: 0.9, z: 3.8 }, riftstep: { ...HOME, yaw: 0.9, z: 2.4 }, galepush: { ...HOME, yaw: 0.95, z: 2.8, dist: 9.4 }, sandglass: { ...HOME, y: 1.6, dist: 9.2, z: 2.6 }, eruption: { ...HOME, z: 2.6, dist: 9 }, riftcut: { ...BIG, yaw: 0.75, z: 3.4 }, skybeam: { ...BIG, yaw: 0.85, z: 3.6 }, stormbird: { ...BIG, z: 4 }, loom: { ...BIG, pitch: 0.46 }, faultline: { ...HOME, yaw: 0.85, z: 2.6 }, thrown: { ...HOME, z: 2.4 },
  inkline: view(0.7, 0.5, 10.2, 1, 2.2), sakura: view(0.3, 0.26, 12.6, 1.8, 1.6), shadowchain: view(1, 0.3, 8.6, 1.1, 2.2), nightbeast: view(0.36, 0.2, 11, 2.3, 3.4), rockwall: view(0.72, 0.4, 10.6, 1.2, 3),
  titanhand: view(0.95, 0.22, 13.4, 2.7, 4.4), huntmark: view(0.68, 0.34, 9.4, 1.3, 2.8), winddragon: view(0.72, 0.28, 12.8, 2.3, 3.6), starjelly: view(0.66, 0.24, 9.8, 1.7, 2.4), starchess: view(0.5, 0.52, 14, 1, 3.4),
  voltleap: view(0.72, 0.34, 9.4, 1.3, 2.6), thundergod: view(0.95, 0.2, 14, 2.7, 3), windstep: view(1, 0.32, 9.4, 1.2, 0.4), starfall: view(0.6, 0.24, 14.5, 2.9, 3.6),
  inkworld: view(0.55, 0.3, 11.6, 1.6, 2.6), inkring: view(0.7, 0.5, 10.4, 0.9, 3), bloodmoon: view(0.35, 0.16, 10.5, 2.3, 1.8), deathmark: view(0.6, 0.3, 9.4, 1.3, 3), stormpillar: view(0.95, 0.28, 12.6, 2, 3), galeheart: view(0.75, 0.3, 8.4, 1.2, 1.6), hawk: view(0.7, 0.24, 11, 2, 2.4), winddrake: view(0.7, 0.42, 13.4, 1.2, 2.6), loom: view(0.45, 0.6, 12.5, 0.8, 3) };
const CHESS_DEMO = [{ x: 0, z: -1 }, { x: 2, z: 0 }, { x: -1, z: 1 }]; // ช่องที่หมากตก ให้เห็นทั้งโดนและหลบ

const ahead = (e, ry, d) => ({ x: e.pos.x + Math.sin(ry) * d, z: e.pos.z + Math.cos(ry) * d });
const lerp = (a, b, k) => a + (b - a) * k;

// actors = [คนออกท่า, คู่] · feel = { stop(sec), shake(sec) } · throwWeapon(kind) = อาวุธจริงที่ขว้างออกไป
export function createSkillDemo({ actors, vfx, feel, throwWeapon }) {
  const [A, B] = actors;
  let now = 0;
  let jobs = [];
  let shots = [];
  let held = null; // ค้อนที่กำลังบิน
  let gone = new Map(); // คนที่หายตัวอยู่ → โผล่ตอนไหน

  const at = (ms, fn) => jobs.push({ at: now + Math.max(0, ms), fn });
  const pose = (e, anim, windup, tail = 350) => e.av.play(anim ?? 'slash', { sec: (windup + tail) / 1000, hitAt: windup / 1000 });
  function walk(e, to, ms, y) {
    e.motion = { from: { x: e.pos.x, z: e.pos.z }, to, start: now, ms, y };
  }
  function place(e, p, ry = e.ry) {
    e.motion = null;
    e.pos.x = p.x;
    e.pos.z = p.z;
    e.ry = ry;
  }
  // โดนตี: แผล + ชะงัก + ภาพค้าง · ry = ทิศที่แรงมา
  function hurt(key, s, { heavy = false, dmg = 9, ry = 0, last = false, hop = 0 } = {}) {
    vfx.impact(B, { weapon: key, dmg, kx: Math.sin(ry), kz: Math.cos(ry) }, heavy);
    feel.stop(heavy ? 0.13 : 0.06);
    feel.shake(heavy ? 0.32 : 0.1);
    if (last) B.av.play('ko', { hold: true });
    else B.av.play('flinch', { sec: 0.4 });
    if (hop) walk(B, ahead(B, ry, 0.35), 700, (k) => Math.sin(k * Math.PI) * hop);
  }
  const foe = () => ({ x: B.pos.x, z: B.pos.z });
  const art = (key, step, ctx) => vfx.art(key, step, { e: A, foe: B, ...ctx });
  // ยิงหนึ่งลูก · done = โดนแล้วเกิดอะไร
  function fire(kind, s, { ry = 0, from = ahead(A, ry, 0.5), until = s.life * 1000 }, done) {
    const shot = { kind, e: A, size: s.size ?? 1, pos: A.pos.clone().set(from.x, SHOT_HEIGHT, from.z), vx: Math.sin(ry) * s.speed, vz: Math.cos(ry) * s.speed, until: now + until, r: s.radius ?? 0.3, done };
    shot.view = vfx.shot(shot);
    shot.view.move(0);
    shots.push(shot);
  }
  // ถูกพาไป (โซ่ลาก มือยก) ด้วยสูตรเดียวกับในลาน
  function carry(c) {
    B.motion = { start: now, ms: c.wait + c.ms, path: (t) => carryAt(c, t) };
  }
  // ลูกเล่นหลังทีปิดของท่า ให้เห็นในตัวอย่างด้วย
  const AFTER = {
    riftcut: (s) => art('riftcut', 'shatter', { ry: 0, ms: s.shatter }),
    daybreak: (s) => art('daybreak', 'glow', { at: foe(), ...s.glow }),
    eruption: (s) => art('eruption', 'lava', { at: foe(), ...s.lava }),
    thrown: () => art('thrown', 'shock', {}),
    bloodfan: () => art('bloodfan', 'pin', {}),
    trap: (s) => art('trap', 'expose', { ms: 1200 }),
    sandglass: (s) => art('sandglass', 'cd', { ms: s.steal }),
    nightline: () => art('nightline', 'execute', { ry: 0 }),
    galepush: () => at(420, () => { art('galepush', 'crash', {}); feel.shake(0.2); }),
    gravity: (s) => { for (let i = 0; i < s.shards.count; i += 1) fire('shard', s.shards, { ry: (i / s.shards.count) * Math.PI * 2 + 0.2, from: foe(), until: 420 }); },
    orbit: (s) => { for (let i = 0; i < s.fling.count; i += 1) fire('star', s.fling, { ry: (i - 1.5) * s.fling.spread }, () => hurt('orbit', s)); },
  };
  const hurtLater = (key, s, ms) => at(ms, () => { hurt(key, s); B.av.play('flinch', { sec: 1.1 }); });
  function hits(key, s, from) {
    const list = s.hits ?? [{ at: 0, dmg: s.dmg }];
    at(from + list.at(-1).at + 20, () => AFTER[key]?.(s));
    list.forEach((h, i) => at(from + h.at, () => {
      hurt(key, s, { heavy: h.heavy, dmg: h.dmg, last: s.gauge && i === list.length - 1, hop: h.launch ? 0.9 : 0 });
      if (s.knock > 2) walk(B, ahead(B, 0, s.knock * 0.6), 420); // ท่าผลัก: เห็นว่ากระเด็น
    }));
    return list.at(-1).at;
  }

  // แต่ละแบบคืนเวลาทั้งท่า (ms) นับจากกดปุ่ม
  const PLAY = {
    shot(key, s, cast) {
      cast();
      at(s.windup, () => {
        const n = s.count ?? 1;
        for (let i = 0; i < n; i += 1) {
          const ry = (i - (n - 1) / 2) * (s.spread ?? 0);
          fire(s.look, s, { ry }, () => {
            hurt(key, s, { ry });
            if (i === Math.floor(n / 2)) AFTER[key]?.(s); // ดอกกลางตรงตัวคู่
            if (s.split) for (const turn of [-s.split.turn, s.split.turn]) fire(s.look, { ...s, ...s.split, size: 0.6 }, { ry: ry + turn, from: ahead(B, ry + turn, 0.7), until: s.split.life * 1000 });
            if (!s.pull) return;
            vfx.storm({ ...foe(), radius: s.pull.radius, ms: s.pull.ms, vz: s.pull.drift });
            B.av.play('flinch', { sec: s.pull.ms / 1000 });
            walk(B, ahead(B, 0, s.pull.drift * s.pull.ms / 1000), s.pull.ms, (k) => Math.sin(k * Math.PI) * 0.5);
          });
        }
      });
      return s.windup + 500 + (s.pull?.ms ?? 0);
    },
    burst(key, s, cast) {
      const spots = [{ x: -1.25, z: 2.6 }, foe(), { x: 1.35, z: 2.7 }];
      for (const p of spots) vfx.rift({ ...p, ms: 350 + s.windup });
      at(350, () => cast({ spots }));
      spots.forEach((_, i) => at(350 + s.windup + i * s.every, () => hurt(key, s)));
      return 350 + s.windup + spots.length * s.every + 300;
    },
    strip(key, s, cast) {
      const to = s.dash ? ahead(A, 0, s.length - 1) : null;
      cast({ at: foe0(), ...(to ? { to } : {}) });
      if (to) {
        at(s.windup, () => {
          const from = foe0();
          place(A, to);
          vfx.warp(A, key, from, to);
          pose(A, key === 'nightline' ? 'dslice' : s.anim, 60, 400);
        });
      }
      return s.windup + hits(key, s, s.windup);
    },
    area(key, s, cast) {
      cast({ at: s.self ? foe0() : foe() });
      if (s.self) for (let i = 1; i < s.hits.length - 1; i += 1) at(s.windup + s.hits[i].at - 60, () => pose(A, i % 2 ? 'dslice' : 'slash', 60, 130));
      if (s.blind) at(s.windup + 60, () => art(key, 'blind', { ms: s.blind }));
      if (s.undo) {
        // คู่เพิ่งเดินมาจากอีกฝั่ง: โดนแล้วถูกลากกลับไปจุดนั้น แล้วระเบิด
        const then = { x: 2.3, z: B.pos.z + 1.6 };
        const hitAt = s.windup;
        at(hitAt + 10, () => { const from = foe(); art(key, 'undo', { at: then, from, ...s.undo }); carry({ from, to: then, wait: s.undo.wait, ms: s.undo.ms }); });
        at(hitAt + s.undo.boom, () => { hurt(key, s, { heavy: true, last: true }); });
        hurtLater(key, s, hitAt);
        return hitAt + s.undo.boom + 700;
      }
      if (s.vanish) {
        gone.set(A, { from: now + 140, until: now + s.windup + s.hits.at(-1).at - 260 });
        at(s.windup + s.hits.at(-1).at - 260, () => {
          const to = { x: 0, z: B.pos.z - 1.5 };
          place(A, to);
          vfx.warp(A, key, foe0(), to);
          pose(A, 'dchop', 260, 440);
        });
      }
      return s.windup + hits(key, s, s.windup);
    },
    loom(key, s, cast) {
      cast({ at: foe() });
      for (let i = 0; i < 2; i += 1) at(s.windup + i * s.every, () => hurt(key, s, { ry: i * 2.2 }));
      // ก้าวข้ามเส้นตอนกรงยังค้าง = โดนอีก แล้วทุกเส้นขาดพร้อมกัน
      const snap = s.windup + (s.strands - 1) * s.every + s.snap.wait;
      at(snap - 1300, () => walk(B, { x: 1.4, z: B.pos.z + 0.4 }, 500));
      at(snap - 1000, () => hurt(key, s));
      at(snap, () => hurt(key, s, { heavy: true, last: true }));
      return snap + 600;
    },
    around(key, s, cast) {
      const ms = s.windup + s.ticks * s.every;
      cast({ ms });
      const near = { x: 0, z: B.pos.z - s.radius * 0.8 };
      at(s.windup + 100, () => walk(A, near, 650));
      for (let i = 0; i < s.ticks; i += 1) at(s.windup + i * s.every, () => {
        if (Math.hypot(B.pos.x - A.pos.x, B.pos.z - A.pos.z) > s.radius + BODY_RADIUS) return;
        const last = i === s.ticks - 1;
        hurt(key, s, { heavy: last && Boolean(s.finish), last: last && Boolean(s.finish) });
      });
      if (s.nova) {
        // กดซ้ำเหวี่ยงวงดาวออกไปหาคู่ที่ถอยหนี
        const go = s.windup + 3 * s.every + 60;
        at(go - 500, () => walk(B, { x: 0, z: B.pos.z + 1.4 }, 420));
        at(go, () => { pose(A, 'cast', 80, 400); vfx.skill(A, key, s, 0, { again: true, at: foe0(), ms: s.nova.run }); });
        at(go + 300, () => hurt(key, s, { heavy: true, dmg: s.nova.dmg }));
        return go + s.nova.run + 700;
      }
      if (s.free) at(s.windup + 1100, () => pose(A, 'cast', 180));
      at(ms, () => AFTER[key]?.(s));
      return ms + (s.fling ? 500 : 0);
    },
    line(key, s, cast) {
      const points = linePoints(A.pos, 0, s);
      cast({ points });
      const i = points.findIndex((p) => Math.abs(p.z - B.pos.z) <= s.radius + BODY_RADIUS);
      at(s.windup + i * s.every, () => hurt(key, s, { heavy: true, hop: 1 }));
      return s.windup + points.length * s.every + 500;
    },
    leap(key, s, cast) {
      const to = { x: 0, z: B.pos.z - 0.6 };
      cast({ at: to });
      walk(A, to, s.windup, (k) => Math.sin(k * Math.PI) * 1.7);
      at(s.windup, () => hurt(key, s, { heavy: true, hop: s.launch ? 1 : 0 }));
      if (s.chase) {
        at(s.windup + 20, () => { const p = foe(); walk(B, ahead(B, 0, 0.5), 260); art(key, 'chase', { at: { x: p.x, z: p.z + 0.5 }, ms: s.chase.wait }); });
        at(s.windup + 20 + s.chase.wait, () => hurt(key, s, { heavy: true }));
      }
      return s.windup + 900;
    },
    hop(key, s, cast) {
      cast();
      at(120, () => { hurt(key, s, { dmg: s.blast.dmg }); walk(B, ahead(B, 0, s.blast.push * 0.7), 380); });
      walk(A, ahead(A, 0, -s.back), s.windup, (k) => Math.sin(k * Math.PI) * 1.2);
      at(s.windup - 160, () => pose(A, 'shoot', 160, 300));
      at(s.windup, () => { for (let i = 0; i < s.count; i += 1) fire(s.look, s, { ry: (i - (s.count - 1) / 2) * s.spread }, () => hurt(key, s)); });
      return s.windup + 900;
    },
    stars(key, s, cast) {
      const mid = foe();
      const drops = starDrops(mid, s, 1.4);
      const last = s.windup + (s.count - 1) * s.every;
      cast({ at: mid, drops, ms: last + s.finale.wait });
      drops.forEach((p, i) => at(s.windup + i * s.every, () => { if (Math.hypot(p.x - B.pos.x, p.z - B.pos.z) <= s.star + BODY_RADIUS) hurt(key, s); }));
      // ยิงต่อระหว่างฟ้าเปิด: ธนูโดนแล้วเรียกดาวเพิ่ม
      at(s.windup + 500, () => { pose(A, 'shoot', 200); at(200, () => fire('bow', { speed: 22, life: 1 }, {}, () => { hurt('bow', s); art(key, 'skyfire', { at: foe(), ms: s.skyfire.wait }); at(s.skyfire.wait, () => hurt(key, s)); })); });
      at(last + s.finale.wait, () => hurt(key, s, { heavy: true, last: true }));
      return last + s.finale.wait + 700;
    },
    path(key, s, cast) {
      cast({ at: foe0(), reach: s.reach });
      const total = s.out + s.ret;
      if (!s.free) {
        held = { item: throwWeapon(s.cls), from: now + s.windup, until: now + s.windup + total, at: foe0(), s };
      }
      const near = (from, to) => {
        for (let t = from; t <= to; t += 20) {
          const p = throwPoint({ x: 0, z: 0 }, 0, s, t / total);
          if (Math.hypot(p.x - B.pos.x, p.z - B.pos.z) <= s.radius + BODY_RADIUS) return t;
        }
        return null;
      };
      for (const [t, ry] of [[near(0, s.out), 0], [near(s.out, total), Math.PI]]) if (t !== null) at(s.windup + t, () => hurt(key, s, { ry, heavy: Boolean(s.gauge) }));
      if (AFTER[key]) at(s.windup + near(s.out, total), () => AFTER[key](s));
      if (s.free) at(s.windup + 500, () => pose(A, 'shoot', 200));
      return s.windup + total + 200;
    },
    shadow(key, s, cast) {
      const spot = { x: 1.55, z: B.pos.z + 0.5 };
      cast({ at: spot, ms: s.life });
      // เจ้าของฟันสองที เงาฟันตามจากอีกฝั่ง
      for (const [n, t] of [[0, 620], [1, 1060]]) at(t, () => {
        const anim = n ? 'dslice' : 'jab';
        const ry = Math.atan2(B.pos.x - spot.x, B.pos.z - spot.z);
        pose(A, anim, 110);
        vfx.mimic(A, { at: spot, ry, anim, windup: 0.11, range: 1.8 });
        at(110, () => hurt(key, s, { ry }));
      });
      at(2000, () => {
        const from = foe0();
        const ry = Math.atan2(B.pos.x - spot.x, B.pos.z - spot.z);
        place(A, spot, ry);
        pose(A, s.anim, s.strike);
        vfx.skill(A, key, s, ry, { at: spot, from, swap: true, ms: s.strike, bomb: s.bomb.wait });
        at(s.strike, () => hurt(key, s, { heavy: true, ry }));
      });
      return 2000 + s.strike + 500;
    },
    flurry(key, s, cast) {
      cast({ ms: s.windup + s.combo.length * s.every });
      s.combo.forEach((dmg, i) => {
        const last = i === s.combo.length - 1;
        at(s.windup + i * s.every - 30, () => A.av.play(last ? 'dchop' : 'dslice', { sec: s.every / 1000 + (last ? 0.3 : 0.08), hitAt: 0.03 }));
        at(s.windup + i * s.every, () => hurt(key, s, { dmg, heavy: last }));
      });
      return s.windup + s.combo.length * s.every + 400;
    },
    rewind(key, s, cast) {
      const past = foe0();
      walk(A, { x: 1.9, z: 1.3 }, 650);
      at(700, () => {
        cast({ at: past });
        at(s.windup, () => {
          const from = foe0();
          place(A, past);
          vfx.warp(A, key, from, past);
        });
      });
      return 700 + s.windup + 700;
    },
    trap(key, s, cast) {
      cast();
      at(400, () => walk(A, { x: 0, z: -1.6 }, 500));
      at(s.windup + s.arm + 100, () => walk(B, { x: 0, z: 0.1 }, 900));
      at(s.windup + s.arm + 950, () => {
        hurt(key, s);
        vfx.skill(B, key, { ...s, windup: 0, arm: 500 }, 0, {});
        AFTER[key](s);
      });
      return s.windup + s.arm + 1500;
    },
    parry(key, s, cast) {
      cast();
      A.av.setGuard(true);
      const swing = attackSpec('sword', 0);
      at(120, () => pose(B, swing.anim, swing.windup));
      at(120 + swing.windup, () => {
        A.av.setGuard(false);
        pose(A, 'slash', s.delay, 400);
        feel.stop(0.14);
        vfx.parried(A, 0, s.delay);
        at(s.delay, () => hurt(key, s, { heavy: true, dmg: s.counter }));
      });
      return 120 + swing.windup + s.delay + 700;
    },
  };
  // ท่าที่มีหลายช่วง: บทของตัวเอง
  const SPECIAL = {
    ...sixDemo({ A, B, at, pose, art, hurt, walk, place }),
    shadowchain(key, s, cast) {
      cast();
      const { bind, ms, to, after } = s.drag;
      at(s.windup, () => fire(s.look, s, {}, () => {
        hurt(key, s);
        art(key, 'hook', { at: foe(), ry: 0, ms: bind + ms });
        B.av.play('flinch', { sec: (bind + ms + after) / 1000 });
        carry({ from: foe(), to: { x: 0, z: to }, wait: bind, ms });
        at(bind + ms + after - 170, () => pose(A, 'dslice', 170, 400));
        at(bind + ms + after, () => { hurt(key, s, { heavy: true }); walk(B, { x: 0, z: to + 0.8 }, 260); });
      }));
      return s.windup + 1500;
    },
    huntmark(key, s, cast) {
      cast();
      const again = 520;
      for (let i = 0; i < s.mark.need; i += 1) {
        if (i) at(s.windup + i * again - 200, () => pose(A, 'shoot', 200, 180));
        at(s.windup + i * again, () => fire(i ? 'bow' : s.look, { ...s, size: 1 }, {}, () => {
          const n = i + 1;
          hurt(key, s);
          art(key, n < s.mark.need ? 'mark' : 'full', { n, ms: n < s.mark.need ? s.mark.ms : s.mark.wait });
          if (n === s.mark.need) at(s.mark.wait, () => hurt(key, s, { heavy: true, last: true }));
        }));
      }
      return s.windup + (s.mark.need - 1) * again + s.mark.wait + 700;
    },
    inkline(key, s, cast) {
      const one = { a: foe0(), b: { x: 0, z: s.dash } };
      const two = { a: { x: 2.3, z: 4.1 }, b: { x: -2.5, z: 0.9 } };
      const second = s.windup + 420;
      const burst = second + s.windup + s.burst;
      const dash = (line, wait) => at(wait, () => walk(A, line.b, 110));
      cast({ lines: [one], cross: foe(), ms: burst });
      dash(one, s.windup - 40);
      at(second - 190, () => walk(A, two.a, 110));
      at(second, () => {
        const ry = Math.atan2(two.b.x - two.a.x, two.b.z - two.a.z);
        A.ry = ry;
        pose(A, 'dchop', s.windup, 380);
        vfx.skill(A, key, s, ry, { lines: [one, two], again: true, ms: burst - second });
        dash(two, s.windup - 40);
      });
      at(burst - 240, () => { A.ry = Math.atan2(B.pos.x - A.pos.x, B.pos.z - A.pos.z); pose(A, 'cast', 220, 500); });
      at(burst, () => { art(key, 'burst', { lines: [one, two], cross: crossOf([one, two]) }); hurt(key, s, { heavy: true, last: true }); });
      return burst + 900;
    },
  };
  Object.assign(PLAY, {
    inkring(key, s, cast) {
      const c = foe();
      cast({ at: c });
      at(s.windup, () => art(key, 'ring', { id: 1, at: c, radius: s.radius, ms: s.life }));
      const cross = s.windup + 900;
      at(cross - 420, () => walk(B, { x: s.radius + 0.7, z: c.z + 0.2 }, 620));
      at(cross, () => { art(key, 'cut', { id: 1, at: foe() }); hurt(key, s, { heavy: true }); });
      at(s.windup + s.life, () => art(key, 'ringEnd', { id: 1, at: c, radius: s.radius }));
      return s.windup + s.life + 700;
    },
    scroll(key, s, cast) {
      cast();
      at(s.windup, () => art(key, 'open', { ms: 3300 }));
      for (let i = 0; i < 4; i += 1) at(s.windup + 300 + i * 480, () => { pose(A, ['hslice', 'dslice', 'dchop'][i % 3], 150, 250); at(150, () => fire('inkstroke', s.stroke, {}, () => hurt(key, s))); });
      const call = s.windup + 2400;
      at(call, () => { pose(A, 'cast', 300, 500); vfx.skill(A, key, s, 0, { again: true, at: foe(), ms: s.seal.wait }); });
      at(call + s.seal.wait, () => hurt(key, s, { heavy: true, last: true }));
      return call + s.seal.wait + 1700;
    },
    buff(key, s, cast) {
      cast();
      const run = Math.min(s.life, 3300);
      at(s.windup, () => art(key, 'buff', { foe: A, ms: run }));
      if (key === 'bloodmoon') {
        for (let i = 0; i < 6; i += 1) at(s.windup + 300 + i * 330, () => { pose(A, ['jab', 'dslice', 'dchop'][i % 3], 100, 200); at(100, () => hurt(key, s)); });
        at(s.windup + run, () => art(key, 'harvest', { ms: 350 }));
        at(s.windup + run + 350, () => hurt(key, s, { heavy: true, last: true }));
        return s.windup + run + 1000;
      }
      at(s.windup + 200, () => walk(A, { x: -1.8, z: 0.4 }, 500));
      at(s.windup + 1500, () => walk(A, { x: 1.4, z: 0.2 }, 800));
      for (let i = 0; i < 5; i += 1) at(s.windup + 300 + i * 520, () => { const ry = Math.atan2(B.pos.x - A.pos.x, B.pos.z - A.pos.z); A.ry = ry; pose(A, 'shoot', 170, 160); at(180, () => fire('bow', { speed: 22, life: 1 }, { ry }, () => hurt('bow', s, { ry }))); });
      return s.windup + run + 200;
    },
    doom(key, s, cast) {
      cast({ at: foe() });
      gone.set(A, { from: now + 160, until: now + s.windup });
      const back = { x: 0, z: B.pos.z + 1.1 };
      at(s.windup, () => { const from = foe0(); place(A, back, Math.PI); vfx.warp(A, key, from, back); pose(A, 'dslice', 40, 300); hurt(key, s, { ry: Math.PI }); art(key, 'mark', { ms: 1900 }); });
      for (let i = 0; i < 3; i += 1) at(s.windup + 500 + i * 380, () => { pose(A, ['jab', 'dslice', 'dchop'][i], 100, 200); at(100, () => hurt(key, s, { ry: Math.PI })); });
      at(s.windup + 1900, () => art(key, 'pop', { ms: 300 }));
      at(s.windup + 2200, () => hurt(key, s, { heavy: true, last: true }));
      return s.windup + 3000;
    },
    pillar(key, s, cast) {
      const c = { x: 0, z: B.pos.z };
      cast({ at: c });
      at(s.windup, () => { hurt(key, s, { heavy: true }); walk(B, { x: 1.2, z: c.z - 1.6 }, 420); art(key, 'pillar', { id: 1, at: c, ms: 2600 }); });
      at(s.windup + 500, () => walk(A, { x: 2.6, z: 0.2 }, 900));
      for (let i = 1; i < 5; i += 1) at(s.windup + i * s.tether.every, () => { const on = i > 1; art(key, 'shock', { id: 1, linked: true, foes: on ? [B] : [] }); if (on) hurt(key, s); });
      const call = s.windup + 2300;
      at(call, () => { const to = foe0(); pose(A, 'cast', s.recall.windup, 500); vfx.skill(A, key, s, 0, { again: true, at: c, to, ms: s.recall.windup + s.recall.run }); });
      at(call + s.recall.windup, () => art(key, 'pillarEnd', { id: 1, at: c, why: 'recall' }));
      at(call + s.recall.windup + s.recall.run * 0.45, () => hurt(key, s, { heavy: true, last: true }));
      return call + s.recall.windup + s.recall.run + 700;
    },
    hawk(key, s, cast) {
      cast();
      at(s.windup, () => art(key, 'hawk', { id: 1, ms: 3400 }));
      for (let i = 0; i < 3; i += 1) at(s.windup + 700 + i * 950, () => { pose(A, 'shoot', 180, 200); at(190, () => fire('bow', { speed: 22, life: 1 }, {}, () => { hurt('bow', s); art(key, 'dive', { id: 1, at: foe(), ms: s.wait }); at(s.wait, () => hurt(key, s, { heavy: true })); })); });
      at(s.windup + 3500, () => art(key, 'hawkEnd', { id: 1 }));
      return s.windup + 4200;
    },
    drake(key, s, cast) {
      cast({ at: foe() });
      const d = { x: 0, z: 0.8, ry: 0.5, goal: foe() };
      at(s.windup, () => art(key, 'drake', { id: 1, at: { x: d.x, z: d.z }, ry: d.ry, goal: d.goal, ms: s.life }));
      let last = -9999;
      for (let t = 0; t < s.life; t += 50) at(s.windup + t, () => {
        Object.assign(d, drakeStep(d, s, 0.05));
        if (Math.hypot(d.x - B.pos.x, d.z - B.pos.z) < s.radius + BODY_RADIUS && t - last > s.every) { last = t; hurt(key, s, { heavy: true, ry: d.ry }); }
        if (t % 150 === 0) art(key, 'drakeAt', { id: 1, at: { x: d.x, z: d.z }, ry: d.ry, goal: d.goal });
      });
      for (const t of [1100, 2300]) at(s.windup + t, () => { d.goal = foe(); pose(A, 'cast', 60, 300); vfx.skill(A, key, s, 0, { again: true, at: d.goal, ms: 0 }); });
      at(s.windup + 1500, () => walk(B, { x: 1.4, z: B.pos.z - 0.6 }, 700));
      at(s.windup + s.life, () => art(key, 'drakeEnd', { id: 1 }));
      return s.windup + s.life + 700;
    },
    wall(key, s, cast) {
      const wall = { id: 1, at: ahead(A, 0, s.ahead), ry: 0 };
      const push = s.windup + 1250;
      cast();
      at(s.windup, () => { art(key, 'wall', { ...wall, ms: s.again }); feel.shake(0.18); });
      // คู่ยิงใส่ให้เห็นว่ากำแพงกันได้
      at(s.windup + 420, () => {
        pose(B, 'slash', 60, 300);
        fire('bow', { speed: 16, size: 1.2 }, { ry: Math.PI, from: { x: 0, z: B.pos.z - 0.6 }, until: ((B.pos.z - 0.6 - s.ahead - s.thick) / 16) * 1000 });
        // ลูกธนูเด้งกลับไปหาคนยิง
        at(((B.pos.z - 0.6 - s.ahead - s.thick) / 16) * 1000 + 10, () => { art(key, 'wallHit', { id: 1, at: ahead(A, 0, s.ahead + s.thick), ry: 0, back: true }); fire('bow', { speed: 18, size: 1.2, life: 1 }, { ry: 0, from: ahead(A, 0, s.ahead + s.thick + 0.3) }, () => hurt(key, s)); });
      });
      at(push - 100, () => walk(A, { x: 0, z: s.ahead - 0.95 }, 200));
      at(push, () => { pose(A, 'slam', s.next, 450); vfx.skill(A, key, { ...s, windup: s.next }, 0, { again: true, wall: 1, reach: s.reach }); });
      at(push + s.next, () => { art(key, 'wallEnd', { ...wall, why: 'push' }); feel.stop(0.08); feel.shake(0.25); });
      at(push + s.next + s.run * 0.4, () => { hurt(key, s, { heavy: true }); walk(B, { x: 0, z: B.pos.z + 1.5 }, 380); });
      return push + s.next + s.run + 600;
    },
    grab(key, s, cast) {
      const c = foe();
      cast({ at: c, dir: 0 });
      const left = s.slamAt - s.windup;
      at(s.windup, () => {
        hurt(key, s, { heavy: true });
        art(key, 'grab', { at: c, ry: 0 });
        B.av.play('flinch', { sec: left / 1000 });
        carry({ from: c, to: aheadOf(c, 0, graspAt(s, s.slamAt).out), wait: 0, ms: left, hold: { ...c, ry: 0, at: s.windup } });
      });
      at(s.crushAt, () => { hurt(key, s, { heavy: true }); pose(A, 'slam', s.slamAt - s.crushAt, 500); });
      at(s.slamAt, () => hurt(key, s, { heavy: true, last: true }));
      return s.slamAt + 700;
    },
    jelly(key, s, cast) {
      const j = { x: 0, z: 1.2 };
      cast({ at: { ...j }, jelly: 1 });
      at(700, () => walk(B, { x: 0.9, z: B.pos.z - 0.6 }, 900));
      at(1750, () => walk(B, { x: -0.6, z: B.pos.z - 0.5 }, 1100));
      for (let t = s.windup; t < s.life; t += 200) at(t, () => {
        const d = Math.hypot(B.pos.x - j.x, B.pos.z - j.z) || 1;
        const k = d > 0.6 ? (s.speed * 0.2) / d : 0;
        j.x += (B.pos.x - j.x) * k;
        j.z += (B.pos.z - j.z) * k;
        art(key, 'jellyAt', { id: 1, at: { ...j } });
      });
      for (const t of s.zaps) at(t, () => {
        const near = Math.hypot(B.pos.x - j.x, B.pos.z - j.z) <= s.radius + BODY_RADIUS;
        art(key, 'jellyZap', { id: 1, foes: near ? [B] : [] });
        if (near) hurt(key, s);
      });
      at(s.life, () => art(key, 'jellyEnd', { id: 1, why: 'time' }));
      return s.life + 300;
    },
    chess(key, s, cast) {
      const mid = foe();
      cast({ at: mid });
      s.falls.forEach((t, i) => at(t - s.warn, () => art(key, 'piece', { at: mid, ry: 0, kind: s.pieces[i], cell: CHESS_DEMO[i], size: s.cell, ms: s.warn, last: i === s.pieces.length - 1 })));
      at(s.falls[0], () => hurt(key, s, { heavy: true }));
      // ช่องที่เรืองรอบม้าไม่มีช่องนี้ คู่ขยับไปยืนแล้วรอด ให้เห็นว่าหลบได้จริง
      at(s.falls[1] - 620, () => walk(B, { x: mid.x - s.cell, z: mid.z - s.cell }, 420));
      at(s.falls[2] - 500, () => walk(B, { x: mid.x - s.cell, z: mid.z }, 300));
      at(s.falls[2] + 40, () => hurt(key, s, { heavy: true, last: true }));
      return s.falls.at(-1) + 900;
    },
  });
  const foe0 = () => ({ x: A.pos.x, z: A.pos.z });

  return {
    cam: (key) => CAM[key] ?? (SKILLS[key].gauge ? BIG : HOME),
    gap: (key) => GAP[key] ?? 3.2,
    // เริ่มบทใหม่ · คืนความยาวเป็นวินาที · ผู้เรียกจัดคนกลับจุดเริ่ม (gap) และล้างเอฟเฟกต์ก่อน
    play(key) {
      const s = SKILLS[key];
      now = 0;
      jobs = [];
      shots = [];
      held?.item.remove();
      held = null;
      gone = new Map();
      A.av.stow(false);
      let ms = 0;
      const cast = (ex = {}) => {
        const windup = s.windup ?? 0;
        if (s.type !== 'parry' && s.type !== 'flurry') pose(A, s.anim, windup, s.ticks ? s.ticks * s.every + 350 : 350);
        for (const o of skillOmens(s, A.pos, { windup, ry: 0, ...ex })) vfx.omen(o);
        vfx.skill(A, key, s, 0, { ms: windup + (s.hits?.at(-1).at ?? s.window ?? 0), ...ex });
      };
      at(START, () => { ms = (SPECIAL[key] ?? PLAY[s.type])(key, s, cast); });
      this.tick(START / 1000);
      return (START + ms + TAIL) / 1000;
    },
    hidden: (e) => {
      const v = gone.get(e);
      return Boolean(v) && now >= v.from && now < v.until;
    },
    tick(dt) {
      const end = now + dt * 1000;
      for (;;) {
        const due = jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        jobs.splice(jobs.indexOf(due), 1);
        now = Math.max(now, due.at);
        due.fn();
      }
      now = end;
      for (const e of actors) {
        const m = e.motion;
        if (!m) continue;
        const k = Math.min(1, Math.max(0, (now - m.start) / m.ms));
        const p = m.path ? m.path(now - m.start) : { x: lerp(m.from.x, m.to.x, k), y: m.y ? m.y(k) : 0, z: lerp(m.from.z, m.to.z, k) };
        e.pos.x = p.x;
        e.pos.z = p.z;
        e.viewY = p.y;
        if (m.path) m.y = true; // ถูกพาไป ไม่ใช่เดิน
        if (k >= 1) e.motion = null;
      }
      for (const s of [...shots]) {
        s.pos.x += s.vx * dt;
        s.pos.z += s.vz * dt;
        s.view.move(dt);
        const near = Boolean(s.done) && Math.hypot(B.pos.x - s.pos.x, B.pos.z - s.pos.z) < BODY_RADIUS + s.r;
        if (!near && now < s.until) continue;
        shots.splice(shots.indexOf(s), 1);
        s.view.end();
        if (near) s.done();
      }
      if (!held || now < held.from) return;
      if (now >= held.until) {
        held.item.remove();
        held = null;
        A.av.stow(false);
        return;
      }
      A.av.stow(true);
      const p = throwPoint(held.at, 0, held.s, (now - held.from) / (held.until - held.from));
      held.item.place(p.x, p.z, now / 1000);
    },
  };
}
