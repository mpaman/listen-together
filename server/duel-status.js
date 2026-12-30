// สถานะในลานประลอง: มึน ลอย ตรึง ช้า พิษ เลือดไหล · กติกา/ตัวเลขอยู่ใน arena-rules.js
// เก็บเป็นเวลาหมด (…Until) บนตัวคนสู้ · pure ไม่แตะ socket/เวลาเครื่อง เหมือน duel.js
import { CC_IMMUNE_MS, DOT, STATUS_KINDS } from '../public/arena-rules.js';

const HARD = ['stun', 'launch', 'root']; // สามอย่างนี้ใช้ภูมิกันซ้ำร่วมกัน
const DOTS = ['poison', 'bleed', 'burn'];

export const newStatuses = () => ({ ...Object.fromEntries(STATUS_KINDS.map((k) => [`${k}Until`, 0])), ccFreeAt: 0, rootAt: null, dotAt: 0 });

// ทำอะไรไม่ได้เลย (มึน/ลอย) · ขยับตัวไม่ได้ (รวมตรึง)
export const disabled = (f, now) => now < f.stunUntil || now < f.launchUntil;
export const held = (f, now) => disabled(f, now) || now < f.rootUntil;
export const immune = (f, now) => now < f.ccFreeAt;

// ติดสถานะจากท่า · คืนเฉพาะที่ติดจริง { stun: ms, … } ไว้ส่งไปกับ event โดน
// บล็อกได้ = ไม่ติดอะไรนอกจากช้า (น้ำแข็ง/มีดเฉี่ยวก็ยังช้า)
// force = ไม่สนภูมิกันซ้ำ (สวนกลับ/ปัดพอดี: คนโดนเป็นฝ่ายบุกเข้ามาเอง ล็อกต่อเนื่องไม่ได้อยู่แล้ว)
export function applyStatuses(f, spec, blocked, now, force = false) {
  const got = {};
  if (!blocked && (force || !immune(f, now))) {
    for (const kind of HARD) {
      if (!spec[kind]) continue;
      f[`${kind}Until`] = Math.max(f[`${kind}Until`], now + spec[kind]);
      f.ccFreeAt = Math.max(f.ccFreeAt, now + spec[kind] + CC_IMMUNE_MS);
      if (kind === 'root') f.rootAt = { x: f.pose.x, z: f.pose.z };
      else f.blocking = false;
      got[kind] = spec[kind];
    }
  }
  if (spec.slow) {
    f.slowUntil = Math.max(f.slowUntil, now + spec.slow);
    got.slow = spec.slow;
  }
  if (spec.mire && !blocked) {
    f.mireUntil = Math.max(f.mireUntil, now + spec.mire);
    got.mire = spec.mire;
  }
  for (const kind of DOTS) {
    if (blocked || !spec[kind]) continue;
    if (DOTS.every((k) => now >= f[`${k}Until`])) f.dotAt = now + DOT.every;
    f[`${kind}Until`] = Math.max(f[`${kind}Until`], now + spec[kind]);
    got[kind] = spec[kind];
  }
  return got;
}

export function clearStatuses(f) {
  Object.assign(f, newStatuses());
}

// พิษ/เลือดไหล: ทุก DOT.every · ไม่ฆ่า (เหลือ 1)
export function stepDots(match, now, events, defer = (f, by, dmg) => dmg) {
  for (const f of Object.values(match.fighters)) {
    if (!f.dotAt || now < f.dotAt) continue;
    const at = f.dotAt; // เช็คกับเวลาที่ควรตก ไม่ใช่เวลา tick → ครบ 4 ครั้งพอดีแม้ tick มาช้ากว่าเล็กน้อย
    const kinds = DOTS.filter((k) => at <= f[`${k}Until`]);
    f.dotAt = DOTS.some((k) => at + DOT.every <= f[`${k}Until`]) ? at + DOT.every : 0;
    const dmg = Math.min(kinds.reduce((sum, k) => sum + DOT[k], 0), f.hp - 1);
    if (f.hp <= 0 || dmg <= 0) continue;
    const due = defer(f, null, dmg, now);
    f.hp -= due;
    events.push({ type: 'dot', target: f.id, kinds, dmg: due, hp: f.hp });
  }
}

// เวลาที่เหลือของแต่ละสถานะ (ms) · เฉพาะที่ยังติดอยู่
export function statusLeft(f, now) {
  return Object.fromEntries(STATUS_KINDS.map((k) => [k, f[`${k}Until`] - now]).filter(([, ms]) => ms > 0));
}

// บอกหน้าเว็บเมื่อสถานะของใครเปลี่ยน (ติดใหม่/ต่อเวลา/ถูกล้าง) · หมดเวลาเองหน้าเว็บนับเองได้
export function pushStatusChanges(match, now, events) {
  for (const f of Object.values(match.fighters)) {
    const sig = STATUS_KINDS.map((k) => (f[`${k}Until`] > now ? f[`${k}Until`] : 0));
    const prev = f.statusSent ?? STATUS_KINDS.map(() => 0);
    const changed = sig.some((until, i) => until !== prev[i] && !(until === 0 && prev[i] <= now));
    f.statusSent = sig;
    if (changed) events.push({ type: 'status', id: f.id, status: statusLeft(f, now) });
  }
}
