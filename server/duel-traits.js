// ลูกเล่นประจำท่าของสกิลชุดแรก (Man ขอ 2026-12-26 ให้ทุกท่ามีความสามารถของตัวเอง ไม่ซ้ำกัน)
// ท่าไหนมีลูกเล่นอะไรดูจากฟิลด์ใน SKILLS (arena-rules.js) ที่นี่แค่ทำตาม · pure เหมือน duel.js
import { BODY_RADIUS, clampArena, halfOf, hpMaxOf, inPillar, PASSIVES, SKILLS, slotOf } from '../public/arena-rules.js';
import { skyfire } from './duel-encore.js';
import { forgeHit } from './duel-forge.js';
import { applyStatuses } from './duel-status.js';
import { markHit } from './duel-wonders.js';

const cm = (v) => Math.round(v * 100) / 100;
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const LOW_Y = 0.5;
const REFUND_GAP = 1000; // โดนสองคนในท่าเดียว ได้คืนครั้งเดียว

export const newTraitKit = () => ({ petals: null, exposed: null, heat: null, pins: null, drained: 0, refundAt: 0 });
const tell = (events, by, skill, step, more = {}) => events.push({ type: 'art', by, skill, step, ...more });

// ---------- ก่อนคิดดาเมจ ----------
// ปรับดาเมจ/สถานะของครั้งนี้ตามสถานการณ์ (ไกลแค่ไหน เลือดเหลือเท่าไร โดนมาแล้วกี่ที)
export function sharpen(match, by, target, spec, from, now) {
  const over = {};
  let { dmg } = spec;
  if (spec.execute && spec.heavy && target.hp / hpMaxOf(target.cls) < spec.execute.below) {
    dmg = Math.round(dmg * spec.execute.mult);
    over.executed = true;
  }
  if (spec.far) dmg = Math.round(dmg * (1 + (spec.far.mult - 1) * clamp01((gap(from, target.pose) - spec.far.from) / (spec.far.to - spec.far.from))));
  if (spec.eat?.n) dmg += Math.min(spec.swallow.max, spec.eat.n) * spec.swallow.dmg;
  if (spec.first?.has(target.id) && spec.shock) over.stun = Math.max(spec.stun ?? 0, spec.shock.stun);
  if (spec.heat && !spec.heavy) dmg += Math.min(spec.heat.max, spec.warm?.get(target.id) ?? 0) * spec.heat.add;
  if (spec.petal && spec.heavy && target.petals?.by === by) dmg += target.petals.n * spec.petal;
  if (spec.type === 'shot' && target.exposed?.by === by && now < target.exposed.until) {
    dmg += SKILLS.trap.expose.dmg;
    over.exposed = true;
  }
  return { ...spec, ...over, dmg };
}

// ---------- หลังโดน ----------
export function reward(match, by, target, spec, { dmg, blocked }, now, events) {
  const f = match.fighters[by];
  if (!f) return;
  if (blocked) {
    forgeHit(match, by, target, spec, { dmg, blocked }, now, events);
    if (spec.shatter) {
      target.blocking = false;
      target.guardOffUntil = now + spec.shatter;
      tell(events, by, spec.key, 'shatter', { target: target.id, ms: spec.shatter });
    }
    return;
  }
  if (by === target.id) return;
  TRAITS[spec.key]?.(match, f, target, spec, dmg, now, events);
  if (spec.exposed) {
    target.exposed = null;
    target.exposeUntil = 0;
  }
  skyfire(match, f, target, spec, now, events);
  markHit(match, by, target, spec, now, events);
  forgeHit(match, by, target, spec, { dmg, blocked }, now, events);
}
const pushCd = (events, by, skill, target, ms, slot = null) => tell(events, by, skill, 'cd', { target, ms, slot });
const TRAITS = {
  riftstep(match, f, target, spec, dmg, now, events) {
    const slot = slotOf(f, 'riftstep');
    if (now - f.refundAt < REFUND_GAP || !slot) return;
    f.refundAt = now;
    f[slot === 'r' ? 'rReadyAt' : 'skillReadyAt'] -= spec.refund;
    pushCd(events, f.id, 'riftstep', f.id, -spec.refund, slot);
  },
  sakura(match, f, target, spec) {
    target.petals = spec.heavy ? null : { by: f.id, n: (target.petals?.by === f.id ? target.petals.n : 0) + 1 };
  },
  bloodrush(match, f, target, spec, dmg) {
    f.drained += dmg * spec.drain; // จ่ายคืนทีเดียวตอนจบชุด (stepTraits) เลขจะได้ไม่เด้งรัว
  },
  redmoon(match, f, target, spec, dmg, now) {
    if (!spec.heavy) return;
    f.stack = PASSIVES.dagger.max;
    f.stackUntil = now + PASSIVES.dagger.ttl;
  },
  bloodfan(match, f, target, spec, dmg, now, events) {
    const n = target.pins?.born === spec.born ? target.pins.n + 1 : 1;
    target.pins = { born: spec.born, n };
    if (n !== spec.pin.count) return;
    applyStatuses(target, { bleed: spec.pin.bleed }, false, now);
    tell(events, f.id, 'bloodfan', 'pin', { target: target.id });
  },
  nightbeast(match, f, target, spec, dmg, now, events) {
    if (!spec.side) return;
    target.blindUntil = now + spec.blind;
    tell(events, f.id, 'nightbeast', 'blind', { target: target.id, ms: spec.blind });
  },
  thrown(match, f, target, spec, dmg, now, events) {
    if (spec.first?.has(target.id)) tell(events, f.id, 'thrown', 'shock', { target: target.id });
  },
  firewheel(match, f, target, spec) {
    spec.warm?.set(target.id, (spec.warm.get(target.id) ?? 0) + 1);
  },
  voltleap(match, f, target, spec) {
    if (spec.bolt) f.stack = Math.min(PASSIVES.hammer.max, f.stack + spec.chase.charge);
  },
  galepush(match, f, target, spec, dmg, now, events) {
    const at = crashSpot(match, f.pose, target.pose, spec.knock);
    if (!at) return;
    tell(events, f.id, 'galepush', 'crash', { target: target.id, x: cm(at.x), z: cm(at.z) });
    match.pending.push({ by: f.id, skill: 'galepush', on: target.id, at: now + 160, over: { type: 'melee', dmg: spec.crash.dmg, stun: spec.crash.stun, knock: 0, heavy: true, unblockable: true, crash: null } });
  },
  trap(match, f, target, spec, dmg, now, events) {
    target.exposed = { by: f.id, until: now + SKILLS.trap.expose.ms };
    target.exposeUntil = target.exposed.until;
    tell(events, f.id, 'trap', 'expose', { target: target.id, ms: SKILLS.trap.expose.ms });
  },
  sandglass(match, f, target, spec, dmg, now, events) {
    if (!spec.heavy) return;
    for (const ready of ['skillReadyAt', 'rReadyAt']) target[ready] = Math.max(target[ready], now) + spec.steal;
    pushCd(events, f.id, 'sandglass', target.id, spec.steal);
  },
};
// กระเด็นไปแล้วชนเสาหรือขอบลานไหม
function crashSpot(match, from, at, knock) {
  if (!knock) return null;
  const d = gap(from, at) || 1;
  const [ux, uz] = [(at.x - from.x) / d, (at.z - from.z) / d];
  for (let k = 0.3; k <= knock; k += 0.3) {
    const p = { x: at.x + ux * k, z: at.z + uz * k };
    if (clampArena(p.x, halfOf(match.obstacles)) !== p.x || clampArena(p.z, halfOf(match.obstacles)) !== p.z || inPillar(p.x, p.z, BODY_RADIUS, match.obstacles)) return p;
  }
  return null;
}

// ---------- ของที่ท่าทิ้งไว้บนพื้น: ลาวา (เผาคู่) วงแสง (ฟื้นฝ่ายเรา) ----------
export function layPatch(match, by, skill, kind, at, now, events) {
  const s = SKILLS[skill][kind];
  match.field.patches.push({ kind, by, skill, x: at.x, z: at.z, radius: s.radius, amount: s.dmg ?? s.heal, burn: s.burn ?? 0, every: s.every, next: now + s.every, until: now + s.ms });
  tell(events, by, skill, kind, { x: cm(at.x), z: cm(at.z), radius: s.radius, ms: s.ms });
}
export const publicPatch = (p, now) => ({ kind: p.kind, by: p.by, skill: p.skill, x: cm(p.x), z: cm(p.z), radius: p.radius, ms: p.until - now });
export function heal(f, n, events) {
  const gain = Math.min(Math.round(n), hpMaxOf(f.cls) - f.hp);
  if (gain <= 0 || f.hp <= 0) return;
  f.hp += gain;
  events.push({ type: 'healed', id: f.id, hp: f.hp, gain, art: true });
}
function stepPatches(match, now, events) {
  const { field } = match;
  for (const p of field.patches) {
    if (now < p.next) continue;
    p.next += p.every;
    const { team } = match.fighters[p.by];
    for (const f of Object.values(match.fighters)) {
      if (f.hp <= 0 || f.pose.y > LOW_Y || gap(f.pose, p) > p.radius + BODY_RADIUS * 0.5) continue;
      if (p.kind === 'glow' && f.team === team) heal(f, p.amount, events);
      if (p.kind === 'lava' && f.team !== team && now >= f.rollUntil && now >= f.safeUntil) {
        burn(f, p.amount, events);
        applyStatuses(f, { burn: p.burn }, false, now);
      }
    }
  }
  field.patches = field.patches.filter((p) => now < p.until);
}
// ลาวาเผาแบบพิษ: ไม่ขัดท่า ไม่ฆ่า (คนยืนแช่ยังเดินออกได้)
function burn(f, amount, events) {
  const dmg = Math.min(amount, f.hp - 1);
  if (dmg <= 0) return;
  f.hp -= dmg;
  events.push({ type: 'dot', target: f.id, kinds: ['lava'], dmg, hp: f.hp });
}

export function stepTraits(match, now, events) {
  stepPatches(match, now, events);
  for (const f of Object.values(match.fighters)) {
    if (f.exposed && now >= f.exposed.until) f.exposed = null;
    if (!f.drained || now < f.spinUntil + 100) continue;
    heal(f, f.drained, events);
    f.drained = 0;
  }
}

// ---------- ลูกยิง ----------
// หลุมดำของอีกฝ่ายกลืนลูกยิงที่บินผ่าน
export function swallowed(match, shot, now) {
  const { team } = match.fighters[shot.by];
  const hole = match.field.pulls.find((z) => z.eat && now < z.until && match.fighters[z.by].team !== team && gap(z, shot) <= z.radius * 0.7);
  if (hole) hole.eat.n += 1;
  return Boolean(hole);
}
// ลูกยิงหมดทาง: คลื่นมิติแตกเป็นสอง ธนูเด้งเสา · คืนลูกใหม่ที่ต้องปล่อย [{ x, z, ry, over }]
export function afterShot(shot, spec, why, obstacles) {
  const ry = Math.atan2(shot.vx, shot.vz);
  if (spec.split && why === 'away') {
    const { turn, ...small } = spec.split;
    return [-turn, turn].map((a) => ({ x: shot.x, z: shot.z, ry: ry + a, over: { ...small, radius: 0.35, size: 0.6, knock: 0.2, split: null } }));
  }
  if (spec.bounce && (why === 'pillar' || why === 'edge')) return [{ ...bounceOff(shot, why, obstacles), over: { life: spec.bounce, count: 1, bounce: null } }];
  return [];
}
function bounceOff(shot, why, obstacles) {
  const half = halfOf(obstacles);
  const back = { x: shot.x - shot.vx * 0.02, z: shot.z - shot.vz * 0.02 };
  // ลองขยับทีละแกน แกนไหนพาไปชน = พลิกแกนนั้น
  const hitX = why === 'edge' ? clampArena(shot.x, half) !== shot.x : inPillar(shot.x, back.z, 0.2, obstacles);
  const hitZ = why === 'edge' ? clampArena(shot.z, half) !== shot.z : inPillar(back.x, shot.z, 0.2, obstacles);
  const both = !hitX && !hitZ;
  return { x: clampArena(back.x, half), z: clampArena(back.z, half), ry: Math.atan2(hitX || both ? -shot.vx : shot.vx, hitZ || both ? -shot.vz : shot.vz) };
}
// หินแปดก้อนที่กระเด็นจากภูเขาถล่ม
export function shardsOf(center, s) {
  const { count, ...one } = s.shards;
  return Array.from({ length: count }, (_, i) => {
    const ry = (i / count) * Math.PI * 2;
    return { x: center.x + Math.sin(ry) * 1.6, z: center.z + Math.cos(ry) * 1.6, ry, over: { ...one, type: 'shot', radius: 0.3, look: 'shard', knock: 0.3, launch: 0, stun: 0, pull: null, shards: null, heavy: false } };
  });
}
