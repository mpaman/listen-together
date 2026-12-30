import { attackSpec, SHOT_HEIGHT, SKILLS } from '../public/arena-rules.js';
import { active, ahead, deal, end, foes, gap, spot, start, stun, tell } from './duel-set6-core.js';

const debt = SKILLS.timedebt;
const loop = SKILLS.timeloop;

export function clockStart(ctx, f, key, ry) {
  if (key === 'timedebt') {
    start(f, key, ctx.now, { owed: 0, sent: 0, paid: 0, loans: [], next: ctx.now + debt.deferMs + 500 });
    return;
  }
  start(f, key, ctx.now, { origin: spot(f.pose), ry, path: [], shots: [],
    lap: 0, past: [], hits: 0, spent: new Map() });
}

// หนี้ไม่อยู่ในสถานะที่ย้อนเวลาล้างได้ และเงินผ่อนต้องไม่กลับไปเป็นหนี้ก้อนใหม่
export function deferDamage(f, by, dmg, now) {
  const clock = active(f, 'timedebt', now);
  if (!clock || now >= clock.born + debt.deferMs || dmg <= 0) return dmg;
  const stored = Math.min(dmg, debt.max - clock.owed - clock.sent);
  clock.owed += stored;
  if (stored) clock.by = by;
  return dmg - stored;
}
function transfer(ctx, f, enemy) {
  const clock = active(f, 'timedebt', ctx.now);
  if (!clock || !enemy?.hp || enemy.team === f.team) return;
  const amount = Math.min(Math.ceil(debt.share * clock.owed), debt.cap);
  if (!amount) return;
  clock.owed -= amount;
  clock.sent += amount;
  clock.loans.push({ id: enemy.id, amount, next: clock.born + debt.deferMs + 500 });
  tell(ctx, f, clock.key, 'transfer', { target: enemy.id, amount });
}
function installment(owed, next, until) {
  const parts = Math.max(1, 1 + Math.floor((until - next) / 500));
  return Math.ceil(owed / parts);
}
export function stepDebt(ctx, f, state) {
  const until = state.born + debt.life;
  if (!state.settled && ctx.now >= state.born + debt.deferMs) {
    state.settled = true;
    transfer(ctx, f, ctx.match.fighters[state.by]);
  }
  for (const loan of state.loans) {
    const enemy = ctx.match.fighters[loan.id];
    if (ctx.now < loan.next || !loan.amount || !enemy?.hp) continue;
    const value = installment(loan.amount, loan.next, until);
    loan.amount -= value;
    loan.next += 500;
    deal(ctx, f, enemy, state.key, value, f.pose, { payment: true, nonLethal: true });
  }
  while (state.owed && ctx.now >= state.next && f.hp && ctx.match.phase === 'fight') {
    const value = installment(state.owed, state.next, until);
    state.owed -= value;
    state.paid += value;
    state.next += 500;
    const source = ctx.match.fighters[state.by] ?? f;
    deal(ctx, source, f, state.key, value, source.pose, { payment: true });
  }
  if (ctx.now >= until && !state.loans.some(l => l.amount && ctx.match.fighters[l.id]?.hp)) end(ctx, f, state.key);
}

export function recordShot(f, p, spec, ry, at, now) {
  const state = active(f, 'timeloop', now);
  if (!state || now >= state.born + loop.lap || state.shots.length >= 6 || p.skill || p.mimic || (!p.kind && !p.charge)) return;
  const { speed, radius, life, look, size, dmg } = spec;
  state.shots.push({ t: now - state.born, at: { ...at, ry },
    over: { speed, radius, life, size, type: 'shot', look: look ?? f.weapon, dmg: Math.round(dmg * loop.share), knock: 0, fixedSix: true } });
}
export function strikePast(ctx, f, state, index) {
  if (!state.past[index]) return;
  state.hits++;
  tell(ctx, f, state.key, 'crack', { index });
  if (state.hits >= 2) {
    stun(ctx, f, state.key);
    end(ctx, f, state.key, 'break');
  }
}
function startEcho(ctx, f, state) {
  state.lap = 1;
  if (!state.shots.length) {
    const { speed, radius, life, look = 'staff', size } = attackSpec('staff');
    const at = { ...ahead(state.origin, state.ry, .5), y: SHOT_HEIGHT, ry: state.ry };
    state.shots.push({ t: loop.warn, at, over: { speed, radius, life, look, size, type: 'shot', dmg: loop.echo, knock: 0, fixedSix: true } });
  }
  tell(ctx, f, state.key, 'lap', { lap: 1 });
}
function echo(ctx, f, state, offset) {
  const past = state.past[0] ?? { index: 0, shot: 0 };
  const { path, shots } = state;
  while (path[past.index + 1]?.t <= offset) past.index++;
  Object.assign(past, path[past.index] ?? state.origin);
  while (shots[past.shot]?.t <= offset) {
    const shot = shots[past.shot++];
    ctx.shoot({ by: f.id, skill: state.key, born: ctx.now, over: shot.over, echo6: state.born }, shot.at);
    tell(ctx, f, state.key, 'echo', { index: 0 });
  }
  state.past[0] = past;
}
export function stepLoop(ctx, f, state) {
  const elapsed = ctx.now - state.born;
  if (elapsed >= loop.life) {
    for (const enemy of foes(ctx.match, f)) {
      if (gap(enemy.pose, state.origin) <= loop.radius) deal(ctx, f, enemy, state.key, loop.dmg, state.origin, { knock: loop.knock });
    }
    return end(ctx, f, state.key, 'burst');
  }
  if (elapsed < loop.lap) {
    state.path.push({ t: elapsed, ...spot(f.pose), ry: f.pose.ry, y: f.pose.y });
    return;
  }
  if (!state.lap) startEcho(ctx, f, state);
  echo(ctx, f, state, elapsed - loop.lap);
}
