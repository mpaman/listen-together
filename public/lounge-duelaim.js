// กดค้าง = เห็นระยะและเล็งได้ (สกิล และท่าชาร์จ) · ปล่อย = ออกท่า
// แตะเร็ว = ล็อกคู่ให้เองแล้วออกตอนปล่อยเหมือนกัน (ช้ากว่าเดิมเท่าเวลาที่นิ้วแตะปุ่ม)
// ยกเลิกได้ด้วยบล็อกหรือสไลด์ · ท่าที่ต้องไวที่สุด (ท่ารับ กดซ้ำ) ออกทันทีตอนกด ผู้เรียกบอกผ่าน instant
import { createSteer } from './duel-steer.js';

export const CHARGE_KEY = 'charge';
const SHOW_MS = 140; // แตะเร็วกว่านี้ = ไม่ต้องวาดเขต ไม่งั้นจอวาบทุกครั้งที่ใช้ท่า

// use(slot, aim) ออกท่า · instant(slot) ออกตั้งแต่กดไหม · alive(what) ยังค้างต่อได้ไหม · view = vfx/reach.js
// reachOf(what) เลือกจุดลงได้ไกลสุดกี่เมตร (0 = เลือกได้แค่ทิศ) · lock() → { ry, d } ทิศไปหาคู่ที่ล็อก
// look(what, now, aim) → { plan, ... } สิ่งที่จะวาด
export function createDuelAim({ view, use, instant, alive, reachOf, lock, look }) {
  const steer = createSteer();
  let held = null; // { what, at, tickAt }
  let info = null;
  function begin(what, now) {
    held = { what, at: now, tickAt: now };
    info = null;
    steer.begin(reachOf(what));
  }
  function cancel(what) {
    if (!held || (what && held.what !== what)) return false;
    held = info = null;
    view.hide();
    return true;
  }
  const showing = (now) => held && now - held.at >= SHOW_MS;
  return {
    press(slot, now) {
      if (held?.what !== CHARGE_KEY) cancel(); // เปลี่ยนใจไปกดอีกท่า = ท่าแรกไม่ออก
      if (instant(slot)) return use(slot);
      begin(slot, now);
    },
    release(slot) {
      if (held?.what !== slot) return;
      const aim = steer.aim(lock());
      cancel();
      use(slot, aim);
    },
    charge: (now) => begin(CHARGE_KEY, now),
    // ปล่อยท่าชาร์จ → ทิศที่เล็งไว้ (null = ไม่ได้เล็งอยู่)
    chargeEnd() {
      if (held?.what !== CHARGE_KEY) return null;
      const aim = steer.aim(lock());
      cancel();
      return aim;
    },
    cancel,
    // กล้องเพิ่งหมุนตามเมาส์: ทิศเล็งตามไปด้วย
    push(dx, dy, camYaw, sens) {
      if (showing(performance.now())) steer.push(dx, dy, camYaw, sens);
    },
    point(...at) {
      if (showing(performance.now())) steer.point(...at);
    },
    // กลับไปล็อกคู่ · คืน true = กำลังเล็งอยู่จริง
    relock() {
      if (!held) return false;
      steer.auto();
      return true;
    },
    // คืนข้อมูลของท่าที่กำลังเล็ง (null = ไม่ได้ค้างอยู่)
    tick(now) {
      if (!held) return null;
      if (!alive(held.what)) return cancel() && null;
      const dt = Math.min(0.1, (now - held.tickAt) / 1000);
      held.tickAt = now;
      const shown = steer.tick(lock(), dt);
      if (!showing(now)) return null;
      const manual = steer.manual();
      info = look(held.what, now, { ry: shown.ry, manual, ...(manual && reachOf(held.what) ? { put: shown.d } : {}) });
      if (info?.plan) view.show(info.plan, { ...info, now });
      return info;
    },
    holding: () => held?.what ?? null,
    slot: () => (info ? held.what : null),
  };
}
