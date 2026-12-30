import { SKILLS, castPoint } from '../public/arena-rules.js';
import { end, foes, shift, tell, spot } from './duel-set6-core.js';
import { hammerAir, makeBoard, stab, stepBoard, stepDoll, stepFlight, stepTrail } from './duel-set6-close.js';
import { crackHorn, makeArrows, mount, onStag, stepAir, stepStag } from './duel-set6-bow.js';
import { clockStart, stepDebt, stepLoop, strikePast } from './duel-set6-time.js';
export { onStag } from './duel-set6-bow.js';
export { deferDamage, recordShot } from './duel-set6-time.js';

const steps = { bloodtrail: stepTrail, blooddoll: stepDoll, seesaw: stepBoard, stillair: stepAir,
  windstag: stepStag, timedebt: stepDebt, timeloop: stepLoop };
export const isSix = key => Object.hasOwn(steps, key);
export const driven = f => Boolean(f.flight6 || onStag(f) || f.six?.bloodtrail?.go);
export function bookSix(match, f, key, ry, now, spec) {
  if (f.six[key] || match.pending.some(p => p.by === f.id && p.six === key)) return null;
  const { windup } = SKILLS[key];
  const placed = key === 'seesaw' || key === 'stillair';
  const goal = placed ? castPoint(f.pose, ry, spec, foes(match, f).map(enemy => enemy.pose), match.obstacles) : null;
  match.pending.push({ by: f.id, at: now + windup, ry, six: key, skill: key, goal });
  return { skill: key, ry, windup, ms: windup, ...goal };
}
export function beginSix(ctx, f, p) {
  const key = p.six;
  if (key === 'bloodtrail' || key === 'blooddoll') stab(ctx, f, p);
  if (key === 'seesaw') makeBoard(ctx, f, p);
  if (key === 'windstag') mount(ctx, f, p.ry);
  if (key === 'stillair') makeArrows(ctx, f, p);
  if (key === 'timedebt' || key === 'timeloop') clockStart(ctx, f, key, p.ry);
}
function attackProps(ctx, f, owner, touches) {
  if (owner.team === f.team) return false;
  const air = owner.six.stillair;
  if (air && !air.release) {
    const i = air.arrows.findIndex(a => ctx.now >= a.at + 225 && touches(a));
    if (i >= 0) {
      air.arrows.splice(i, 1);
      tell(ctx, owner, air.key, 'drop');
      return true;
    }
  }
  const loop = owner.six.timeloop;
  const i = loop?.past.findIndex(touches) ?? -1;
  if (i < 0) return false;
  strikePast(ctx, owner, loop, i);
  return true;
}
export function propShot(ctx, shot, touches) {
  const f = ctx.match.fighters[shot.by];
  return Object.values(ctx.match.fighters).some(g => attackProps(ctx, f, g, touches));
}
export function propSwing(ctx, f, p, touches) {
  for (const g of Object.values(ctx.match.fighters)) {
    attackProps(ctx, f, g, touches);
    if (!g.flight6 || g.team === f.team || !p.kind || !touches(g.pose)) continue;
    hammerAir(ctx, f, g);
  }
}
export function landedSix(ctx, f, target, spec, from) {
  if (!f || spec.payment || spec.indirect) return;
  if (target.six.windstag) crackHorn(ctx, target, from);
}
export function clearSix(match, id, events) {
  for (const f of Object.values(match.fighters)) {
    for (const state of Object.values(f.six)) {
      if (f.id === id || state.target === id || id == null) end({ events }, f, state.key, 'clear');
      else if (state.key === 'timedebt') state.loans = state.loans.filter(l => l.id !== id);
    }
    const trip = f.flight6;
    if (trip && (id == null || [f.id, trip.by, trip.owner].includes(id))) {
      f.flight6 = null;
      f.launchUntil = 0;
      f.pose.y = 0;
      tell({ events }, f, 'seesaw', 'move', { ...spot(f.pose), y: 0, moving: false });
    }
  }
}

// ส่งเฉพาะข้อมูลวาดและเวลาสัมพัทธ์ เก็บประวัติการเดินกับเพดานดาเมจไว้ฝั่งตัดสิน
function snapshot(state, now) {
  const { key, born, until, target, at, path, go, kicks, ends, flip, arrows, goal, release, ry, breaks, dash,
    owed, sent, paid, origin, lap, past, hits } = state;
  return { age: now - born, left: until - now, target, at, path, go, kicks, ends, flip, arrows, goal,
    release, ry, breaks, dash, owed, sent, paid, origin, lap, past, hits,
    since: born, more: null, key };
}
export function viewSix(f, now) {
  return Object.values(f.six).map(state => {
    const snap = snapshot(state, now);
    const again = f.more[state.key];
    if (again) snap.more = { wait: Math.max(0, again.from - now), ms: again.until - now };
    return { type: 'six', step: 'state', by: f.id, skill: state.key, ...snap };
  });
}
export function stepSix(ctx, dt) {
  for (const f of Object.values(ctx.match.fighters)) {
    if (!f.hp || ctx.match.phase !== 'fight') continue;
    if (f.flight6) stepFlight(ctx, f);
    for (const state of Object.values(f.six)) {
      const { key, until } = state;
      if (ctx.match.phase !== 'fight' || !f.six[key]) break;
      if (ctx.now >= until && key !== 'timeloop' && key !== 'timedebt') {
        if (key === 'windstag' && !state.dash) shift(ctx, f, key, f.pose);
        end(ctx, f, key);
      } else steps[key](ctx, f, state, dt);
    }
  }
}
export function sendSix(match, now, events) {
  for (const f of Object.values(match.fighters)) {
    if (!Object.keys(f.six).length || now < (f.nextSix ?? 0)) continue;
    f.nextSix = now + 100;
    events.push(...viewSix(f, now));
  }
}
