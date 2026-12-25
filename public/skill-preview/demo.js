// บทสาธิตของทุกสกิล: ใครยืนตรงไหน ออกท่าเมื่อไหร่ โดนตอนไหน · ระยะและเวลาอ่านจาก arena-rules.js ทั้งหมด
// เดินเวลาเองด้วย tick(dt) จึงหยุด ย้อน และถ่ายภาพทีละจังหวะได้ · ลำดับการเรียกเอฟเฟกต์เหมือนที่ lounge-duel.js ทำ
import { attackSpec, BODY_RADIUS, linePoints, SHOT_HEIGHT, SKILLS, throwPoint } from '../arena-rules.js';
import { skillOmens } from '../duel-omens.js';

const START = 250; // ให้เห็นท่ายืนก่อนแวบหนึ่ง
const TAIL = 900; // ค้างดูควันหลงก่อนเริ่มรอบใหม่
// ระยะยืนของคู่ (เมตร) ให้เห็นท่าเต็มระยะ · ไม่ระบุ = 3.2
const GAP = { riftwave: 4, parry: 1.6, riftcut: 4, bloodrush: 1.7, shadow: 4.3, nightline: 4, riftstep: 2.6, bloodfan: 3.4, eruption: 3.8, galepush: 2.2, sandglass: 3.6, thrown: 4.2, leap: 4.2, faultline: 3.4, firewheel: 3, cyclone: 4.4, trap: 4, volley: 4.4, skybeam: 5, stormbird: 4.6, orbit: 3, rewind: 4 };
const BIG = { yaw: 0.45, pitch: 0.34, dist: 10.4, y: 1.5, z: 2.7 };
const HOME = { yaw: 0.62, pitch: 0.36, dist: 8.2, y: 1.15, z: 1.7 };
const CAM = { gravity: { ...BIG, y: 2.1, dist: 11.4 }, daybreak: { ...BIG, y: 2.2, dist: 11.2 }, redmoon: { ...BIG, pitch: 0.2, y: 1.9 }, timestop: { ...BIG, y: 1.8 }, nightline: { ...BIG, yaw: 0.9, z: 3.8 }, riftstep: { ...HOME, yaw: 0.9, z: 2.4 }, galepush: { ...HOME, yaw: 0.95, z: 2.8, dist: 9.4 }, sandglass: { ...HOME, y: 1.6, dist: 9.2, z: 2.6 }, eruption: { ...HOME, z: 2.6, dist: 9 }, riftcut: { ...BIG, yaw: 0.75, z: 3.4 }, skybeam: { ...BIG, yaw: 0.85, z: 3.6 }, stormbird: { ...BIG, z: 4 }, loom: { ...BIG, pitch: 0.46 }, faultline: { ...HOME, yaw: 0.85, z: 2.6 }, thrown: { ...HOME, z: 2.4 } };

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
  function hits(key, s, from) {
    const list = s.hits ?? [{ at: 0, dmg: s.dmg }];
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
          const p = ahead(A, ry, 0.5);
          const shot = { kind: s.look, size: s.size ?? 1, pos: A.pos.clone().set(p.x, SHOT_HEIGHT, p.z), vx: Math.sin(ry) * s.speed, vz: Math.cos(ry) * s.speed, until: now + s.life * 1000, r: s.radius };
          shot.done = () => {
            hurt(key, s, { ry });
            if (!s.pull) return;
            vfx.storm({ ...foe(), radius: s.pull.radius, ms: s.pull.ms });
            B.av.play('flinch', { sec: s.pull.ms / 1000 });
            walk(B, foe(), s.pull.ms, (k) => Math.sin(k * Math.PI) * 0.5);
          };
          shot.view = vfx.shot(shot);
          shot.view.move(0);
          shots.push(shot);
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
      cast({ at: foe() });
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
      for (let i = 0; i < s.strands; i += 1) at(s.windup + i * s.every, () => hurt(key, s, { heavy: i === s.strands - 1, last: i === s.strands - 1, ry: i * 2.2 }));
      return s.windup + s.strands * s.every + 300;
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
      if (s.free) at(s.windup + 1100, () => pose(A, 'cast', 180));
      return ms;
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
      at(s.windup, () => hurt(key, s, { heavy: true, hop: 1 }));
      return s.windup + 900;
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
      if (s.free) at(s.windup + 500, () => pose(A, 'shoot', 200));
      return s.windup + total + 200;
    },
    shadow(key, s, cast) {
      const spot = { x: 0.9, z: B.pos.z + 1.3 };
      cast({ at: spot, ms: s.life });
      at(1250, () => {
        const from = foe0();
        const ry = Math.atan2(B.pos.x - spot.x, B.pos.z - spot.z);
        place(A, spot, ry);
        pose(A, s.anim, s.strike);
        vfx.skill(A, key, s, ry, { at: spot, from, swap: true, ms: s.strike });
        at(s.strike, () => hurt(key, s, { heavy: true, ry }));
      });
      return 1250 + s.strike + 500;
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
      at(START, () => { ms = PLAY[s.type](key, s, cast); });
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
        e.pos.x = lerp(m.from.x, m.to.x, k);
        e.pos.z = lerp(m.from.z, m.to.z, k);
        e.viewY = m.y ? m.y(k) : 0;
        if (k >= 1) e.motion = null;
      }
      for (const s of [...shots]) {
        s.pos.x += s.vx * dt;
        s.pos.z += s.vz * dt;
        s.view.move(dt);
        const near = Math.hypot(B.pos.x - s.pos.x, B.pos.z - s.pos.z) < BODY_RADIUS + s.r;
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
