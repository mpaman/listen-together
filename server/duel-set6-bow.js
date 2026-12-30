import { BODY_RADIUS, halfOf, SKILLS } from '../public/arena-rules.js';
import { ahead, deal, end, foes, gap, shift, spot, start, stun, tell, toward, trace, turn } from './duel-set6-core.js';

const still = SKILLS.stillair;
const stag = SKILLS.windstag;
export function makeArrows(ctx, f, { ry, goal }) {
  const from = spot(f.pose);
  const arrows = Array.from({ length: still.count }, (_, i) => {
    const dir = ry + (i - (still.count - 1) / 2) * 0.54;
    const to = trace(ctx.match, from, dir, 2.1, 0.1).to;
    return { ...to, from, ry: dir, at: ctx.now };
  });
  start(f, 'stillair', ctx.now, { arrows, goal });
}
export function stepAir(ctx, f, state) {
  if (!state.release) {
    if (ctx.now < state.born + still.readyMs) return;
    state.release = ctx.now;
  }
  for (const [i, arrow] of state.arrows.entries()) {
    arrow.fire ??= state.release + still.warn + i * still.gap;
    if (ctx.now < arrow.fire || arrow.gone) continue;
    const ry = toward(arrow, state.goal);
    const dist = Math.min(gap(arrow, state.goal) + 0.15, (ctx.now - arrow.fire) * still.speed / 1000);
    const from = ahead(arrow, ry, arrow.distance ?? 0);
    const path = trace(ctx.match, from, ry, Math.max(0, dist - (arrow.distance ?? 0)), 0.12);
    arrow.distance = dist;
    const targets = foes(ctx.match, f).filter(g => g.pose.y < 1.22);
    for (let d = 0; d <= gap(from, path.to) + 0.001; d += 0.14) {
      const p = ahead(from, ry, d);
      const enemy = targets.find(g => gap(p, g.pose) <= still.radius + BODY_RADIUS);
      if (!enemy) continue;
      deal(ctx, f, enemy, state.key, still.dmg, arrow, { type: 'shot' });
      arrow.gone = true;
      break;
    }
    if (path.wall || dist >= gap(arrow, state.goal)) arrow.gone = true;
  }
}

export function mount(ctx, f, ry) {
  start(f, 'windstag', ctx.now, {
    at: spot(f.pose), ry, aim: ry, run: 0, breaks: 0, contacts: new Map(), tick: ctx.now, path: [],
  });
  f.blocking = false;
}
function dismount(f, state, now) {
  f.riderUntil = 0;
  state.dash = now;
  state.until = now + stag.dashMs + 50;
  state.tick = now;
  state.distance = 0;
}
export function onStag(f) {
  const ride = f.six?.windstag;
  return ride && !ride.dash ? ride : null;
}
export function crackHorn(ctx, f, from) {
  const ride = onStag(f);
  if (!ride || Math.cos(turn(ride.ry, toward(f.pose, from))) > 0.5) return;
  ride.breaks++;
  tell(ctx, f, ride.key, 'horn', { breaks: ride.breaks });
  if (ride.breaks >= stag.branches) fall(ctx, f, ride);
}
function fall(ctx, f, ride) {
  stun(ctx, f, ride.key);
  shift(ctx, f, ride.key, ride.at);
  end(ctx, f, ride.key, 'fall');
}
function guide(m, ride, dt) {
  const edge = halfOf(m.obstacles) - BODY_RADIUS;
  const aheadBy = stag.speed / stag.turn + 0.35;
  const projected = ahead(ride.at, ride.ry, aheadBy);
  let goal = ride.aim;
  if (Math.max(Math.abs(projected.x), Math.abs(projected.z)) >= edge) {
    const inward = toward(ride.at, { x: 0, z: 0 });
    goal = inward - Math.sign(turn(ride.ry, inward)) * 0.62;
  }
  const limit = dt * stag.turn;
  ride.ry += Math.max(-limit, Math.min(limit, turn(ride.ry, goal)));
}
function gore(ctx, f, state, from) {
  for (const enemy of foes(ctx.match, f)) {
    if (gap(enemy.pose, state.at) > stag.radius || enemy.pose.y > 1.25) continue;
    const last = state.contacts.get(enemy.id) ?? { count: 0, at: 0 };
    if (state.dash) {
      if (last.dashed) continue;
      last.dashed = true;
    } else {
      if (state.run - last.at < stag.run || last.count >= 1) continue;
      last.count++;
      last.at = state.run;
    }
    state.contacts.set(enemy.id, last);
    deal(ctx, f, enemy, state.key, state.dash ? stag.rushDamage : stag.dmg, from, { knock: stag.knock });
    tell(ctx, f, state.key, 'gore', { at: state.at });
  }
}
export function stepStag(ctx, f, state) {
  if (!state.dash && ctx.now >= state.born + stag.rideMs) dismount(f, state, ctx.now);
  const dt = Math.max(0, (ctx.now - state.tick) / 1000);
  state.tick = ctx.now;
  if (!state.dash) guide(ctx.match, state, dt);
  const speed = state.dash ? stag.reach * 1000 / stag.dashMs : stag.speed;
  const travel = state.dash ? Math.min(speed * dt, stag.reach - state.distance) : speed * dt;
  const from = state.at;
  const { to, wall } = trace(ctx.match, from, state.ry, travel);
  state.at = to;
  state.path.push(to);
  if (state.path.length > 11) state.path.shift();
  if (state.dash) state.distance += travel;
  else {
    state.run += gap(from, to);
    shift(ctx, f, state.key, to, 0, true);
  }
  if (wall === 'pillar' && !state.dash) return fall(ctx, f, state);
  gore(ctx, f, state, from);
  if (state.dash && (wall || state.distance >= stag.reach - 0.001)) end(ctx, f, state.key, 'burst');
}
