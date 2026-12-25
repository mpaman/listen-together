// จังหวะภาพของสกิลทั้ง 30 ท่า · พิกัดเป็นแกนของคนออกท่า ยืนที่ 0 หันไป +z · ท่าของแต่ละอาชีพแยกไฟล์ arts-*.js
// เวลาเป็นวินาทีนับจากกดปุ่ม · จุดโดนยึดตัวเลขใน arena-rules.js เสมอ ภาพจึงตรงกับที่ server ตัดสิน
import { down, EMBER, inn, out, TINT } from './arts-base.js';
import { bowArts } from './arts-bow.js';
import { daggerArts } from './arts-dagger.js';
import { hammerArts } from './arts-hammer.js';
import { staffArts } from './arts-staff.js';
import { swordArts } from './arts-sword.js';
import { Color } from 'three';
import { EARTH } from './palette.js';

// สีสัญญาณเตือนตามอาชีพ · นักฆ่าใช้ชมพูม่วง ไม่ใช้แดง (Man ขอเอาวงแดงออก)
const OMEN = {
  sword: { c1: [0.6, 0.2, 1.5], c2: [1.6, 1.3, 2.0] }, dagger: { c1: [1.3, 0.12, 0.75], c2: [2.0, 1.0, 1.5] },
  hammer: { c1: [1.35, 1.0, 0.08], c2: [2.0, 1.75, 0.7] }, // เหลืองอำพัน · ฟ้าจมไปกับพื้นลาน ส้มบนหิมะออกแดงจนเหมือนวงเดิม
  bow: { c1: [0.1, 1.0, 0.5], c2: [1.5, 1.7, 0.9] },
  staff: { c1: [1.4, 0.62, 0.1], c2: [2.0, 1.6, 0.9] },
};
const LAVA = new Color(0xff6a14);
// โดนตีด้วยท่าไหน แผลสีอะไร
const WOUND = {
  riftwave: 'void', riftburst: 'void', riftcut: 'void', riftstep: 'void', daybreak: 'dawn', shadow: 'blood', bloodrush: 'blood', bloodweb: 'blood', redmoon: 'blood', nightline: 'blood', bloodfan: 'blood',
  thrown: 'volt', leap: 'magma', faultline: 'magma', gravity: 'magma', firewheel: 'magma', eruption: 'magma', galepush: 'gale', cyclone: 'gale', volley: 'gale', skybeam: 'gale', stormbird: 'gale',
  blackhole: 'gold', orbit: 'gold', timestop: 'gold', loom: 'gold', sandglass: 'gold',
};

export function createArts(fx, core, stage, kit) {
  const own = (e, ry) => fx.frame(e.pos.x, e.pos.z, ry, e.viewY);
  const spot = (p, ry = 0) => fx.frame(p.x, p.z, ry);
  const world = () => fx.frame(0, 0);

  // ---------- ชิ้นที่ใช้ร่วมกัน ----------
  // ชุดปะทะของท่าหนัก: แฉก คลื่นพื้น รอยแตก เสาแสง เศษหิน ประกาย
  function boom(g, c, r, { power = 1, crack = 2, cells = 5, rocks = 14, sparks = 90, impact = false } = {}) {
    stage.hit(power, c.lit, impact);
    g.light([0, 1.6, 0], c.lit, 26 * power, 0.6);
    g.put('flare', { ...c, at: [0, 0.8, 0], size: (k) => (0.9 + r * 0.32) * (0.7 + out(k) * 0.7), life: 0.26, a: down, roll: g.rnd(0, 3), order: 25 });
    g.put('wave', { ...c, at: [0, 0.05, 0], size: r * 1.45, life: 0.6, face: 'flat', a: 1 });
    g.put('crack', { ...c, at: [0, 0.03, 0], size: r * 1.1, life: crack, face: 'flat', p: cells, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
    g.put('pillar', { ...c, at: [0, 0, 0], size: (k) => [r * (0.55 + k * 0.35), 1.5 + r * 0.5, r * (0.55 + k * 0.35)], life: 0.5, face: 'tube', a: 0.8 });
    if (rocks) g.rock(rocks, { at: [0, 0, 0], r: r * 0.6, speed: 3 + r, up: 5.5 });
    g.burst(sparks, { ...c, at: [0, 0.3, 0], speed: [2, 5 + r * 2], up: [0.1, 1.6], life: [0.3, 1], spread: r * 0.3 });
  }
  const gather = (g, c, at, sec, n = 12) => core.every(sec, 0.07, () => g.burst(n, { ...c, at, ring: [1.2, 2.2], tall: 1.2, speed: [0, 0.6], g: 0, drag: 0.6, to: at, pull: 14, orbit: 8, life: [0.25, 0.5], size: [0.014, 0.034] }));
  const slit = (g, c, at, roll, w, h = 0.5, life = 0.3) => g.put('rift', { ...c, at, roll, size: (k) => [w * (0.5 + out(inn(0, 0.3, k)) * 0.5), h * (1 - k * 0.8)], life, a: (k) => (1 - k) * 1.4, p: 0, order: 22 });
  const cut = (g, c, at, tilt, size, life = 0.32, turn = 0) => g.put('slash', { ...c, at, face: 'arc', size, life, a: 1.1, rot: [0, turn, tilt] });
  const smoke = (g, at, n = 5, s = 0.9) => {
    for (let i = 0; i < core.amount(n); i += 1) g.put('smoke', { c1: TINT.blood.c1, c2: [0.8, 0.1, 0.2], at: [at[0] + g.rnd(-0.35, 0.35), 0.4 + g.rnd(0, 1.1), at[2] + g.rnd(-0.35, 0.35)], size: (k) => s * (0.5 + k * 0.7), life: 0.55 + g.rnd(0, 0.35), a: 0.9, order: 16 });
  };
  const hit = (g, c, at, size = 1.4, n = 40, power = 0.4) => {
    stage.hit(power, c.lit);
    g.light(at, c.lit, 14 + size * 10, 0.35);
    g.put('flare', { ...c, at, size, life: 0.22, a: down, order: 25 });
    g.burst(n, { ...c, at, speed: [1, 6] });
  };
  const star = (g, c, at, size = 1) => g.put('star', { ...c, at, size, life: 0.32, a: down, order: 25 });
  // เปลวไฟหลายลิ้นรอบจุด
  const flames = (g, c, at, n, { r = 0.4, size = 0.5, life = 0.45, up = 0.5 } = {}) => {
    for (let i = 0; i < core.amount(n); i += 1) {
      const p = [at[0] + g.rnd(-r, r), at[1], at[2] + g.rnd(-r, r)];
      const s = size * g.rnd(0.6, 1.2);
      g.put('flame', { ...c, move: (k) => [p[0], p[1] + s * 0.7 + k * up, p[2]], size: (k) => [s * 0.62 * (1 - k * 0.5), s], life: life * g.rnd(0.7, 1.2), a: (k) => Math.min(1, k * 9) * (1 - k), order: 19 });
    }
  };
  // หินแหลมแทงขึ้นจากพื้น (โมเดลจริง ไม่ใช่แผ่น)
  const spikes = (p, { n = 5, r = 0.4, h = 1, w = 0.24, lean = 0.4, life = 1, glow = 1 } = {}) => kit.crown('rock', p.x, p.z, { n, r, h, w, leanOut: lean, life, body: EARTH.rockDark, hot: LAVA, glow, step: 0.012 });
  const tools = { fx, core, stage, kit, own, spot, world, boom, gather, slit, cut, smoke, hit, star, flames, spikes, LAVA };

  // ---------- สัญญาณเตือน (แทนวงแดง) ----------
  // พื้นร้าวเรืองแสงลามจากขอบเข้ากลาง: เขตคล้ำ = จะโดนตรงไหน · รอยลามเต็ม = จะโดนเมื่อไหร่
  function omen({ x, z, radius, ms, cls, wait = 0, strip }) {
    const c = OMEN[cls] ?? OMEN.hammer;
    let piece = null;
    let gone = false;
    core.after(wait / 1000, () => {
      if (gone) return;
      const g = fx.frame(x, z, strip?.ry ?? 0);
      const life = Math.max(0.12, (ms - wait) / 1000);
      const o = { ...c, life, real: true, a: (k) => Math.min(1, k * life * 14), order: 7, face: 'flat' };
      piece = strip
        ? g.put('omen', { ...o, at: [0, 0.035, strip.length / 2], size: [radius, 1, strip.length / 2], p: strip.length / 2 / radius })
        : g.put('omen', { ...o, at: [0, 0.035, 0], size: radius });
    });
    return {
      end() {
        gone = true;
        piece?.end(0.12);
      },
    };
  }

  const sword = swordArts(tools);
  const dagger = daggerArts(tools);
  const hammer = hammerArts(tools);
  const bow = bowArts(tools);
  const staff = staffArts(tools);

  // ย้ายที่ทันที (ย้อนเวลา / โผล่จากเงา) · from, to พิกัดในฉาก
  function warp(e, key, from, to) {
    if (key === 'rewind') staff.arrive(from, to);
    else if (key !== 'riftstep') smoke(spot(to), [0, 0, 0], 6, 1.1);
  }
  // โดนตีด้วยท่าชุดนี้: แผลสีของท่า
  function impact(key, x, y, z, { ry, heavy }) {
    const c = TINT[WOUND[key]];
    if (!c) return false;
    const g = fx.frame(x, z, ry, y);
    hit(g, c, [0, 0, 0], heavy ? 1.6 : 1, heavy ? 54 : 26, heavy ? 0.7 : 0.35);
    slit(g, c, [0, 0, 0], g.rnd(0, 3), heavy ? 2.4 : 1.5, 0.45, 0.26);
    if (heavy) slit(g, c, [0, 0, 0], g.rnd(0, 3), 1.7, 0.35, 0.22);
    if (key === 'thrown') hammer.zapWound(g, y);
    if (c === TINT.magma) g.burst(26, { ...EMBER, at: [0, 0, 0], dir: [0, 0.4, 1], cone: 0.7, speed: [2, 7] });
    return true;
  }
  return {
    skill: { ...sword.skill, ...dagger.skill, ...hammer.skill, ...bow.skill, ...staff.skill },
    omen, warp, impact, rift: sword.rift, parried: sword.parried, storm: bow.storm,
    shot: { riftwave: sword.waveShot, galeshot: bow.galeShot, bloodknife: dagger.bloodKnife },
  };
}
