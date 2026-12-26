// บทของแต่ละท่าในแล็บ: เวลา ระยะ และท่าทาง ใช้ค่าจาก arena-rules.js ตรง ๆ ไม่ตั้งเอง
import { attackSpec, BLOCK_ARC, CHARGES, CHARGE, CLASS_CHARGE, skillAt, PLUNGES, plungeWindup, SKILLS, ROLL_MS, ROLL_DIST, SHOT_HEIGHT, BODY_RADIUS } from '/arena-rules.js';
import { skillOmens } from '/duel-omens.js';
import { pushSize } from '/camera-push.js';

export const BLOCK_DEG = BLOCK_ARC;
export const CLASSES = [
  { id: 'sword', name: 'นักดาบ' },
  { id: 'dagger', name: 'นักฆ่า' },
  { id: 'hammer', name: 'คนเถื่อน' },
  { id: 'bow', name: 'นักธนู' },
  { id: 'staff', name: 'จอมเวท' },
];
const FINISH = { sec: 1.5, hitAt: 0.62 };
const HIT_REACH = BODY_RADIUS + 0.1;

export const MOVES = [
  { id: 'combo', name: 'ตีปกติ', tip: (c) => (c === 'bow' || c === 'staff' ? 'ยิงธรรมดา 2 ครั้ง' : 'คอมโบครบชุด') },
  { id: 'charge', name: 'ชาร์จ', tip: (c) => CHARGES[CLASS_CHARGE[c]].name },
  { id: 'q', name: 'สกิล Q', tip: (c) => SKILLS[skillAt(c, 'q')].name },
  { id: 'r', name: 'สกิล R', tip: (c) => SKILLS[skillAt(c, 'r')].name },
  { id: 'v', name: 'ไม้ตาย V', tip: (c) => SKILLS[skillAt(c, 'v')].name },
  { id: 'guard', name: 'กัน', tip: () => 'ยกการ์ด รับ 1 ครั้ง แล้วปัดจังหวะพอดี' },
  { id: 'plunge', name: 'ฟันดิ่ง', tip: (c) => PLUNGES[c]?.name ?? '', only: ['sword', 'hammer'] },
  { id: 'roll', name: 'กลิ้ง', tip: () => 'กลิ้งหลบ' },
  { id: 'ko', name: 'น็อก', tip: () => 'ท่าปิดเกม' },
  { id: 'duo', name: 'สองคนพร้อมกัน', tip: () => 'ท่าชาร์จพร้อมกัน ใช้วัดความหนัก' },
];

const front = (e, ry, d) => ({ x: e.pos.x + Math.sin(ry) * d, z: e.pos.z + Math.cos(ry) * d });
const evOf = (spec, ry, extra) => ({ weapon: spec.key, dmg: spec.dmg, kx: Math.sin(ry), kz: Math.cos(ry), ...extra });

export function createDirector({ world, clock, feel }) {
  const { actors, system } = world;
  const [A, B] = actors;
  let shots = [];
  const at = clock.after;
  // สัญญาณเตือนชุดใหม่อยู่ในระบบเอฟเฟกต์ · ชุดเก่าไม่มี ใช้วงของแล็บ
  const warn = (cls, x, z, radius, ms, extra) => (system.omen ? system.omen({ x, z, radius, ms, cls, ...extra }) : world.ring(x, z, radius, ms));

  function dash(e, to, ms, extra) {
    e.motion = { from: { x: e.pos.x, z: e.pos.z }, to, start: clock.now(), ms, ...extra };
  }
  function hit(target, ev, heavy) {
    if (system.whiteFlash) target.av.flash();
    if (!target.busy) target.av.play('flinch');
    system.hit(target, ev, heavy);
    feel.stop(heavy ? 0.13 : 0.05 + 0.06 * Math.min(1, ev.dmg / 32));
    feel.push(ev.kx, ev.kz, pushSize({ heavy, ultimate: SKILLS[ev.weapon]?.gauge }));
  }
  const inReach = (from, to, r) => Math.hypot(to.pos.x - from.x, to.pos.z - from.z) <= r + HIT_REACH;

  function attack(e, kind, step, ry, foe, onHit) {
    const spec = attackSpec(kind, step);
    const { windup } = spec;
    e.av.play(spec.anim, { sec: windup / 1000 + (spec.heavy ? 0.45 : 0.35), hitAt: windup / 1000 });
    if (spec.type === 'slam') {
      const c = front(e, ry, spec.range);
      warn(kind, c.x, c.z, spec.radius + BODY_RADIUS, windup);
      system.attack(e, kind, spec, ry);
      at(windup, () => {
        feel.shake(spec.heavy ? 0.2 : 0.12);
        if (inReach(c, foe, spec.radius)) (onHit ?? hit)(foe, evOf(spec, ry), spec.heavy);
      });
    } else if (spec.type === 'melee') {
      system.attack(e, kind, spec, ry);
      at(windup, () => inReach(e.pos, foe, spec.range) && (onHit ?? hit)(foe, evOf(spec, ry), spec.heavy));
    } else {
      system.attack(e, kind, spec, ry);
      at(windup, () => shoot(e, foe, { ...spec, look: kind }, ry, false, onHit));
    }
    return spec;
  }
  function shoot(e, foe, spec, ry, heavy, onHit) {
    const p = front(e, ry, 0.6);
    const s = { kind: spec.look, venom: Boolean(spec.poison), size: spec.size ?? 1, pos: e.pos.clone().set(p.x, e.viewY + SHOT_HEIGHT, p.z), vx: Math.sin(ry) * spec.speed, vz: Math.cos(ry) * spec.speed, radius: spec.radius, foe, until: clock.now() + spec.life * 1000, done: () => (onHit ?? hit)(foe, evOf(spec, ry, { slow: spec.slow, poison: spec.poison }), heavy) };
    shots.push(s);
    system.shot(s);
  }
  function charge(e, kind, foe, ry, skipHold) {
    const key = CLASS_CHARGE[kind];
    const c = { ...CHARGES[key], key };
    const hold = skipHold ? 0 : CHARGE.full;
    if (hold) {
      e.charging = { kind, from: clock.now() };
      system.chargeStart(e, kind);
      at(hold, () => system.chargeFull(e, kind));
    }
    const go = hold ? hold + 250 : 0;
    at(go, () => {
      e.charging = null;
      e.av.play(c.anim, { sec: c.windup / 1000 + 0.45, hitAt: c.windup / 1000 });
      if (c.lunge) dash(e, front(e, ry, c.lunge), c.windup);
      if (c.type === 'around') warn(kind, e.pos.x, e.pos.z, c.radius + BODY_RADIUS, c.windup);
      system.charge(e, key, c, ry);
      at(c.windup, () => {
        if (c.type === 'shot') shoot(e, foe, c, ry, true);
        else if (inReach(e.pos, foe, c.range ?? c.radius)) hit(foe, evOf(c, ry), true);
      });
    });
    return go + c.windup;
  }
  // สกิลชุดที่ 3: จุดโดนอยู่ที่ตัวเป้า/ข้างหน้า แค่พอดูภาพ (กติกาจริงอยู่ที่ server)
  function art(e, key, foe, ry) {
    const s = { ...SKILLS[key], key };
    const last = s.hits?.at(-1).at ?? 0;
    const ms = { shadow: s.life, path: s.windup + s.out + s.ret }[s.type] ?? s.windup + last;
    const ex = { ms, reach: s.reach, at: { strip: { ...e.pos }, path: { ...e.pos }, shadow: front(e, ry, s.reach), rewind: front(e, ry, -2.5) }[s.type] ?? { x: foe.pos.x, z: foe.pos.z }, spots: [front(foe, ry, 0), front(foe, ry + 2, 1), front(foe, ry - 2, 1)] };
    for (const o of skillOmens(s, e.pos, { windup: s.windup, ry, ...ex })) warn(s.cls, o.x, o.z, o.radius, o.ms, o);
    e.av.play(s.anim, { sec: s.windup / 1000 + 0.35, hitAt: s.windup / 1000 });
    system.skill(e, key, s, ry, ex);
    if (s.type === 'shot') at(s.windup, () => shoot(e, foe, s, ry, false));
    else if (s.dmg) at(s.windup + last, () => hit(foe, evOf(s, ry), true));
    return ms;
  }
  const ART_TYPES = ['burst', 'strip', 'shadow', 'flurry', 'area', 'path', 'rewind', 'loom'];
  function skill(e, key, foe, ry) {
    if (ART_TYPES.includes(SKILLS[key]?.type) || SKILLS[key]?.look === 'riftwave' || SKILLS[key]?.pull) return art(e, key, foe, ry);
    const s = { ...SKILLS[key], key };
    const ms = s.type === 'parry' ? s.window : s.windup + (s.ticks ? s.ticks * s.every : 0);
    const ex = { ms };
    if (s.type === 'parry') {
      e.av.setGuard(true);
      e.parry = true;
      system.skill(e, key, s, ry, ex);
      const swing = attackSpec('sword', 0);
      at(180, () => foe.av.play(swing.anim, { sec: 0.51, hitAt: 0.16 }));
      at(340, () => {
        e.av.setGuard(false);
        e.parry = false;
        e.av.play('slash', { sec: s.delay / 1000 + 0.4, hitAt: s.delay / 1000 });
        feel.stop(0.14);
        system.parried(e, ry, s.delay);
        at(s.delay, () => hit(foe, { ...evOf(swing, ry), dmg: s.counter }, true));
      });
      return 340 + s.delay;
    }
    e.av.play(s.anim, { sec: (s.ticks ? ms : s.windup) / 1000 + 0.35, hitAt: s.windup / 1000 });
    if (s.type === 'leap') {
      ex.at = front(e, ry, Math.min(s.reach, Math.hypot(foe.pos.x - e.pos.x, foe.pos.z - e.pos.z) - 0.5));
      dash(e, ex.at, s.windup, { y: (k) => Math.sin(k * Math.PI) * 1.5 });
      warn(s.cls, ex.at.x, ex.at.z, s.radius + BODY_RADIUS, s.windup);
    }
    if (s.type === 'around') warn(s.cls, e.pos.x, e.pos.z, s.radius + BODY_RADIUS, s.windup);
    system.skill(e, key, s, ry, ex);
    if (s.type === 'shot') {
      at(s.windup, () => {
        const n = s.count ?? 1;
        for (let i = 0; i < n; i += 1) shoot(e, foe, s, ry + (i - (n - 1) / 2) * (s.spread ?? 0), false);
      });
    }
    if (s.type === 'leap' || s.type === 'around') {
      for (let i = 0; i < (s.ticks ?? 1); i += 1) {
        at(s.windup + i * (s.every ?? 0), () => {
          if (s.type === 'leap') feel.shake(0.35);
          if (inReach(e.pos, foe, s.radius)) hit(foe, evOf(s, ry, { launch: s.launch, root: s.root, slow: s.slow }), s.type === 'leap');
        });
      }
    }
    if (s.type === 'trap') at(s.windup, () => world.trap(e.pos.x, e.pos.z, s.arm));
    return ms;
  }

  const RUN = {
    combo(c) {
      const shot = c === 'bow' || c === 'staff';
      world.home(shot ? 5.4 : c === 'hammer' ? 1.9 : 1.5);
      let t = 200;
      for (const step of shot ? [0, 0] : c === 'hammer' ? [0, 1] : [0, 1, 2]) {
        at(t, () => attack(A, c, step, 0, B));
        t += attackSpec(c, step).cooldown;
      }
      return (t + 700) / 1000;
    },
    charge(c) {
      world.home({ sword: 4, dagger: 2.9, hammer: 2.3, bow: 5.6, staff: 5.4 }[c]);
      at(100, () => charge(A, c, B, 0));
      return c === 'staff' ? 3.6 : 2.9;
    },
    q(c) {
      const key = skillAt(c, 'q');
      world.home({ sword: 1.7, dagger: 4.6, hammer: 5, bow: 3, staff: 2 }[c]);
      at(200, () => skill(A, key, B, 0));
      return 2.6;
    },
    r(c) {
      world.home({ sword: 2.1, dagger: 4.6, hammer: 1.9, bow: 5.2, staff: 2 }[c]);
      at(200, () => skill(A, skillAt(c, 'r'), B, 0));
      return 3.4;
    },
    v(c) {
      world.home(3);
      at(200, () => skill(A, skillAt(c, 'v'), B, 0));
      return 4.4;
    },
    guard(c) {
      world.home(1.5);
      const foeKind = B.kind;
      const block = (e, ev) => {
        e.av.brace(0.5);
        system.block(e, ev);
        feel.stop(0.06);
      };
      const perfect = (e, ev) => {
        e.av.brace(1);
        system.perfect(e, ev, B);
        feel.stop(0.14);
      };
      at(150, () => raise(true));
      at(650, () => attack(B, foeKind, 0, Math.PI, A, block));
      at(1500, () => raise(false));
      at(1750, () => raise(true));
      at(1800, () => attack(B, foeKind, 0, Math.PI, A, perfect));
      at(2500, () => raise(false));
      function raise(on) {
        A.guard = on;
        A.av.setGuard(on);
      }
      return 3.1;
    },
    plunge(c) {
      world.home(2.3);
      const p = PLUNGES[c];
      const windup = plungeWindup();
      A.motion = { from: { x: 0, z: 0 }, to: { x: 0, z: 0 }, start: clock.now() + 100, ms: 330, y: (k) => Math.sin((k * Math.PI) / 2) * 1.35 };
      at(430, () => {
        const land = front(A, 0, p.reach);
        A.av.play(p.anim, { sec: windup / 1000 + 0.45, hitAt: windup / 1000 });
        warn(c, land.x, land.z, p.radius + BODY_RADIUS, windup);
        system.plunge(A, c, p, 0, land, windup);
        dash(A, land, windup, { ease: (k) => Math.max(0, (k - 0.43) / 0.57), y: (k) => (k < 0.43 ? 1.35 : 1.35 * (1 - ((k - 0.43) / 0.57) ** 2)) });
        at(windup, () => {
          feel.shake(0.3);
          A.av.land(0.7);
          if (inReach(land, B, p.radius)) hit(B, { weapon: c, dmg: p.dmg, kx: 0, kz: 1 }, true);
        });
      });
      return 2;
    },
    roll() {
      world.home(3.2);
      for (const [t, ry] of [[250, Math.PI / 2], [1150, -Math.PI / 2]]) {
        at(t, () => {
          A.ry = ry;
          A.av.play('roll', { sec: ROLL_MS / 1000 });
          dash(A, front(A, ry, ROLL_DIST * 0.75), ROLL_MS, { ease: (k) => 1 - (1 - k) ** 2 });
          system.roll(A, ry, ROLL_MS);
        });
      }
      return 2.2;
    },
    ko(c) {
      world.home(1.5);
      at(250, () => A.av.play('finisher', { sec: FINISH.sec, hitAt: FINISH.sec * FINISH.hitAt }));
      at(250 + FINISH.sec * FINISH.hitAt * 1000, () => {
        if (system.whiteFlash) B.av.flash();
        B.av.play('ko', { hold: true });
        system.ko(B, { weapon: c, kx: 0, kz: 1 });
        feel.shake(0.45);
        feel.stop(0.22);
      });
      return 3.4;
    },
    duo(c) {
      world.home({ sword: 4, dagger: 3, hammer: 2.6, bow: 6, staff: 6 }[c]);
      B.busy = true;
      at(100, () => charge(A, c, B, 0));
      at(100, () => charge(B, B.kind, A, Math.PI));
      return 3.6;
    },
  };

  return {
    play(move, cls) {
      shots = [];
      for (const a of actors) Object.assign(a, { charging: null, parry: false, busy: false });
      return RUN[move](cls);
    },
    tick(dt, now) {
      for (const a of actors) if (a.charging) system.charging(a, a.charging.kind, Math.min(1, (now - a.charging.from) / CHARGE.full));
      for (const s of [...shots]) {
        s.pos.x += s.vx * dt;
        s.pos.z += s.vz * dt;
        const near = Math.hypot(s.foe.pos.x - s.pos.x, s.foe.pos.z - s.pos.z) < BODY_RADIUS + Math.min(0.45, s.radius);
        system.shotMove(s, dt, now);
        if (!near && now < s.until) continue;
        shots.splice(shots.indexOf(s), 1);
        system.shotEnd(s, near);
        if (near) s.done();
      }
    },
  };
}
