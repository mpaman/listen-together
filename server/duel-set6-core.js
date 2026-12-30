import { BODY_RADIUS, clampArena, halfOf, inPillar, SKILLS } from '../public/arena-rules.js';
import { applyStatuses } from './duel-status.js';

export const gap = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export const toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const spot = ({ x, z }) => ({ x, z });
export const ahead = (p, ry, d) => ({ x: p.x + Math.sin(ry) * d, z: p.z + Math.cos(ry) * d });
export const foes = (m, f) => Object.values(m.fighters).filter(g => g.team !== f.team && g.hp > 0 && !g.left);
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const active = (f, key, now) => f.six?.[key]?.until > now ? f.six[key] : null;

// เดินตรวจตลอดแนว ป้องกันการลากทะลุเสาแม้ปลายทางว่าง
export function trace(m, p, ry, distance, pad = BODY_RADIUS) {
  const half = halfOf(m.obstacles);
  let to = spot(p);
  const steps = Math.ceil(distance / 0.09);
  for (let i = 1; i <= steps; i++) {
    const next = ahead(p, ry, distance * i / steps);
    if (clampArena(next.x, half) !== next.x || clampArena(next.z, half) !== next.z) return { to, wall: 'edge' };
    if (inPillar(next.x, next.z, pad, m.obstacles)) return { to, wall: 'pillar' };
    to = next;
  }
  return { to, wall: null };
}

const status = { timedebt: 'debtUntil', timeloop: 'loopUntil', stillair: 'quiverUntil', windstag: 'riderUntil' };
export function start(f, key, now, fields) {
  const until = now + SKILLS[key].life;
  const state = { key, born: now, until, ...fields };
  f.six[key] = state;
  if (status[key]) f[status[key]] = until;
  return state;
}

export function tell(ctx, f, key, step, data = {}) {
  ctx.events.push({ type: 'six', by: f.id, skill: key, step, ...data });
}
export function end(ctx, f, key, reason = 'end') {
  if (!f.six[key]) return;
  if (status[key]) f[status[key]] = 0;
  delete f.more[key];
  delete f.six[key];
  tell(ctx, f, key, 'end', { reason });
}
export function shift(ctx, f, key, to, y = 0, moving = false) {
  f.pose = { ...f.pose, ...spot(to), y };
  f.trail = [];
  if (!moving && !String(f.id).startsWith('npc:')) f.warp = { ...spot(to), until: ctx.now + 320 };
  tell(ctx, f, key, 'move', { ...spot(to), y, moving });
}
export function stun(ctx, f, key) {
  const ms = SKILLS[key].selfStun;
  applyStatuses(f, { stun: ms }, false, ctx.now, true);
  f.chargeFrom = 0;
  f.blocking = false;
}
export function deal(ctx, f, target, key, dmg, from, extras = {}) {
  if (!target?.hp || ctx.match.phase !== 'fight' || dmg < 1) return 'skip';
  return ctx.hit(f.id, target, { type: 'area', key, dmg, knock: 0, fixedSix: true, ...extras }, from);
}
