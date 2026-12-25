// เอฟเฟกต์กลางที่ทุกอาชีพใช้: โดนตี กลิ้ง น็อก
import { STYLE } from './bands.js';
import { ahead, chestY } from './kit.js';
import { classOf, EARTH, PAL, paletteKey } from './palette.js';
import { SHAPE } from './quads.js';

export function createShared(core, kit, classes, artImpact = () => false) {
  const { rand } = core;
  const dirOf = (ev) => ({ x: ev.kx ?? 0, z: ev.kz ?? 0 });

  // โดนตี: รูปรอยแผลบอกว่าโดนอาวุธอะไร ขนาดบอกว่าหนักแค่ไหน
  function impact(e, ev, heavy) {
    const dir = dirOf(ev);
    const ry = Math.atan2(dir.x, dir.z);
    const y = chestY(e);
    // ขยับจุดปะทะมาฝั่งคนตี ไม่จมในตัว
    const x = e.pos.x - dir.x * 0.32;
    const z = e.pos.z - dir.z * 0.32;
    const key = paletteKey(ev.weapon);
    if (artImpact(ev.weapon, x, y, z, { ry, heavy })) return;
    if (key === 'venom') classes.dagger.venomHit(x, y, z, ev);
    else if (key === 'ice') classes.staff.iceHit(x, y, z, ev);
    else classes[classOf(ev.weapon)].impact(x, y, z, { ry, heavy, dir });
    if (heavy) {
      kit.dust(e.pos.x, e.pos.z, { n: 6, ring: 0.3, speed: 1.8, size: 0.24, life: 0.45, dir, push: 2 });
      kit.hoop(x, y, z, { pal: PAL[key], ry, r: 0.95, style: STYLE.shock, width: 0.18, life: 0.26 });
    }
    if (ev.launch) kit.dust(e.pos.x, e.pos.z, { n: 8, ring: 0.3, speed: 1.6, up: 2, size: 0.28 });
  }

  // กลิ้ง: ฝุ่นตอนถีบ ริ้วลมต่ำตามทาง ฝุ่นเล็กตอนลุก · จางและเตี้ย ไม่แย่งสายตาจากท่าตี
  function roll(e, ry, ms) {
    const sec = ms / 1000;
    const pal = PAL[classOf(e.av.held())] ?? PAL.steel;
    const { x, z } = e.pos;
    kit.dust(x, z, { n: 7, arc: 1.8, from: ry + Math.PI - 0.9, ring: 0.2, speed: 2.4, size: 0.24, life: 0.42 });
    kit.lance(x, 0.42, z, { pal, ry, len: 2.4, width: 0.55, life: sec * 0.9, sweep: sec * 0.6, style: STYLE.wind, alpha: 0.75 });
    core.follow(sec * 0.75, () => kit.paced(e, 'roll', 0.07, () => kit.dust(e.pos.x, e.pos.z, { n: 1, ring: 0.15, speed: 0.6, size: 0.17, life: 0.34 })));
    core.after(sec * 0.85, () => kit.dust(e.pos.x, e.pos.z, { n: 4, ring: 0.2, speed: 1.3, size: 0.17, life: 0.32 }));
  }

  // น็อก: แผลใหญ่สุดของอาชีพผู้ชนะ → ดาวทองเด้งออก → ฝุ่นลง · ดาวทองใช้ที่นี่กับตอนปัดเท่านั้น
  function ko(e, ev) {
    const key = paletteKey(ev.weapon);
    const pal = PAL[key];
    const dir = dirOf(ev);
    const ry = Math.atan2(dir.x, dir.z);
    const { x, z } = e.pos;
    const y = chestY(e);
    impact(e, ev, true);
    kit.burst(x - dir.x * 0.3, y, z - dir.z * 0.3, { pal, size: 1.25, life: 0.28 });
    kit.shock(x, z, { pal, r: 2.6, width: 0.5, life: 0.5 });
    kit.shock(x, z, { pal, r: 1.8, width: 0.25, life: 0.42, wait: 0.1, tint: PAL.steel.accent });
    kit.dust(x, z, { n: 14, ring: 0.5, speed: 3.6, size: 0.38, life: 0.8, body: EARTH.dust });
    const back = ahead(e, ry, 0.4);
    kit.lance(back.x, y, back.z, { pal, ry, len: 2, width: 0.7, life: 0.36, sweep: 0.05 });
    const n = core.amount(14);
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      core.quad({ shape: SHAPE.star, x, y, z, vx: Math.sin(a) * rand(1.4, 3) + dir.x * 1.2, vy: rand(2.6, 4.6), vz: Math.cos(a) * rand(1.4, 3) + dir.z * 1.2, size: [rand(0.14, 0.26), 0.05], spin: rand(-4, 4), g: 7.5, drag: 0.6, life: rand(0.8, 1.3), body: i % 3 ? PAL.steel.accent : pal.body, core: PAL.steel.core });
    }
  }
  return { impact, roll, ko };
}
