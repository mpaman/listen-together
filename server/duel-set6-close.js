import { SKILLS } from '../public/arena-rules.js';
import { ahead, deal, end, foes, gap, shift, spot, start, stun, tell, toward, trace, turn } from './duel-set6-core.js';

const trail = SKILLS.bloodtrail;
const doll = SKILLS.blooddoll;
const board = SKILLS.seesaw;

export function stab(ctx, f, { skill, ry }) {
  const needle = skill === 'blooddoll';
  const reach = needle ? doll.reach : trail.range;
  const center = trace(ctx.match, f.pose, ry, reach, 0.05);
  // ตัดระยะตรงเสาให้ตรงกับแถบเล็งที่ผู้เล่นเห็น
  const length = center.wall ? gap(f.pose, center.to) : reach;
  const enemy = foes(ctx.match, f).filter(({ pose }) => {
    const d = gap(f.pose, pose);
    const angle = Math.abs(turn(ry, toward(f.pose, pose)));
    if (d > length || pose.y > 1.3 || trace(ctx.match, f.pose, toward(f.pose, pose), d, 0.05).wall) return false;
    return needle ? angle < Math.PI / 2 && d * Math.sin(angle) <= doll.radius + 0.35 : angle <= trail.arc * Math.PI / 360;
  }).sort((a, b) => gap(f.pose, a.pose) - gap(f.pose, b.pose))[0];
  if (!enemy || deal(ctx, f, enemy, skill, SKILLS[skill].dmg, f.pose, { type: needle ? 'shot' : 'melee' }) !== 'hit' || !enemy.hp || ctx.match.phase !== 'fight') {
    tell(ctx, f, skill, 'end', { reason: 'miss' });
    return;
  }
  const fields = needle
    ? { at: trace(ctx.match, f.pose, ry, 1.1).to, ry: toward(f.pose, enemy.pose), kicks: 0 }
    : { path: [spot(enemy.pose)], last: spot(enemy.pose), left: trail.spacing };
  start(f, skill, ctx.now, { target: enemy.id, ...fields });
}

function footprints(state, p, airborne) {
  const from = state.last;
  const length = gap(from, p);
  state.last = spot(p);
  if (airborne || state.air || length > 2.8) {
    state.air = airborne;
    state.left = trail.spacing;
    return;
  }
  let d = state.left;
  while (d <= length + 1e-7 && state.path.length <= trail.prints) {
    state.path.push(ahead(from, toward(from, p), d));
    d += trail.spacing;
  }
  state.left = d - length;
}
function chase(state, now) {
  state.go = now + trail.warn;
  state.index = 0;
  state.tick = state.go;
}
function runTrail(ctx, f, state) {
  let budget = (ctx.now - state.tick) * trail.speed / 1000;
  state.tick = ctx.now;
  let p = f.pose;
  while (budget > 0 && state.index < state.path.length) {
    const goal = state.path[state.index];
    const dist = gap(p, goal);
    const step = trace(ctx.match, p, toward(p, goal), Math.min(dist, budget));
    p = step.to;
    if (step.wall) {
      shift(ctx, f, state.key, p);
      end(ctx, f, state.key, 'wall');
      return;
    }
    if (dist <= budget) state.index++;
    budget -= dist;
  }
  shift(ctx, f, state.key, p, 0, true);
  if (state.index >= state.path.length) state.finish = ctx.now + trail.pauseMs;
}
export function stepTrail(ctx, f, state) {
  const enemy = ctx.match.fighters[state.target];
  if (!state.go) {
    footprints(state, enemy.pose, enemy.pose.y > 0.08 || enemy.leapUntil > ctx.now);
    if (ctx.now >= state.born + trail.gatherMs) chase(state, ctx.now);
    return;
  }
  if (ctx.now <= state.go) return;
  if (f.rootUntil > ctx.now || f.stunUntil > ctx.now) {
    shift(ctx, f, state.key, f.pose);
    return end(ctx, f, state.key, 'stop');
  }
  if (!state.finish) return runTrail(ctx, f, state);
  if (ctx.now < state.finish) return;
  const from = state.path.at(-2) ?? state.path[0];
  shift(ctx, f, state.key, f.pose);
  if (gap(f.pose, enemy.pose) <= trail.range && enemy.pose.y < 1.3) {
    deal(ctx, f, enemy, state.key, trail.finish + state.path.length - 1, from, { type: 'melee' });
  }
  end(ctx, f, state.key, 'stab');
}

export function stepDoll(ctx, f, state) {
  const enemy = ctx.match.fighters[state.target];
  if (state.kicks || ctx.now < state.born + 400) return;
  if (gap(enemy.pose, state.at) > 0.72 || enemy.pose.y > 0.6) state.claim = null;
  else state.claim ??= ctx.now;
  if (state.claim != null && ctx.now - state.claim >= doll.claim) {
    stun(ctx, f, state.key);
    return end(ctx, f, state.key, 'claim');
  }
  if (ctx.now < state.born + doll.tugMs) return;
  const { ry } = state;
  state.kicks = 1;
  const from = state.at;
  state.at = trace(ctx.match, from, ry, doll.drag).to;
  tell(ctx, f, state.key, 'kick', { at: state.at, ry });
  const slide = trace(ctx.match, enemy.pose, ry, doll.drag);
  const dmg = doll.tugDamage + (slide.wall ? doll.wallDamage : 0);
  if (deal(ctx, f, enemy, state.key, dmg, from, { indirect: true }) === 'hit' && enemy.hp) {
    shift(ctx, enemy, state.key, slide.to);
  }
}

export function makeBoard(ctx, f, { goal, ry }) {
  const angle = gap(f.pose, goal) < 0.2 ? ry : toward(f.pose, goal);
  const far = trace(ctx.match, f.pose, angle, Math.min(board.reach, Math.max(1.3, gap(f.pose, goal))));
  if (gap(f.pose, far.to) < 0.6) return tell(ctx, f, 'seesaw', 'end', { reason: 'wall' });
  const flip = { by: f.id, side: 0, at: ctx.now + board.warn };
  start(f, 'seesaw', ctx.now, { ends: [spot(f.pose), far.to], ry: angle, flip, paid: new Map() });
}

function boardHit(ctx, actor, target, state, from, value, extras) {
  const paid = state.paid.get(target.id) ?? 0;
  const dmg = Math.min(value, board.max - paid);
  const result = deal(ctx, actor, target, 'seesaw', dmg, from, extras);
  if (result === 'hit' || result === 'blocked') state.paid.set(target.id, paid + dmg);
  return result === 'hit';
}
export function stepBoard(ctx, f, state) {
  const { flip, ends } = state;
  if (!flip || ctx.now < flip.at) return;
  const actor = ctx.match.fighters[flip.by];
  state.flip = null;
  if (!actor.hp) return;
  const near = ends[flip.side], far = ends[1 - flip.side];
  const flying = [];
  for (const enemy of foes(ctx.match, actor)) {
    if (gap(enemy.pose, far) > board.radius || enemy.pose.y > 0.45 || enemy.leapUntil > ctx.now) continue;
    if (!boardHit(ctx, actor, enemy, state, near, board.dmg, { launch: board.launch })) continue;
    if (enemy.launchUntil !== ctx.now + board.launch || !enemy.hp) continue;
    const to = trace(ctx.match, enemy.pose, toward(enemy.pose, near), Math.max(0, gap(enemy.pose, near) - 0.8)).to;
    flying.push(enemy.id);
    if (actor.weapon === 'hammer') actor.readyAt = Math.min(actor.readyAt, ctx.now);
    enemy.flight6 = { from: spot(enemy.pose), to, start: ctx.now, by: actor.id, state, owner: f.id };
  }
  tell(ctx, f, state.key, 'flip', { side: flip.side, actor: actor.id, flying });
}
export function stepFlight(ctx, f) {
  const { start: at, from, to } = f.flight6;
  const k = Math.min(1, (ctx.now - at) / board.launch);
  const p = trace(ctx.match, from, toward(from, to), gap(from, to) * k).to;
  shift(ctx, f, 'seesaw', p, k < 1 ? 1.6 * Math.sin(k * Math.PI) : 0, k < 1);
  if (k >= 1) f.flight6 = null;
}
export function hammerAir(ctx, f, enemy) {
  const ride = enemy.flight6;
  if (!ride || ride.by !== f.id || f.weapon !== 'hammer' || ride.bonus) return;
  ride.bonus = true;
  boardHit(ctx, f, enemy, ride.state, f.pose, board.extra, { type: 'melee' });
}
