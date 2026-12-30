// จังหวะภาพของสกิลทั้ง 44 ท่า · พิกัดเป็นแกนของคนออกท่า ยืนที่ 0 หันไป +z · ท่าของแต่ละอาชีพแยกไฟล์ arts-*.js
// เวลาเป็นวินาทีนับจากกดปุ่ม · จุดโดนยึดตัวเลขใน arena-rules.js เสมอ ภาพจึงตรงกับที่ server ตัดสิน
import { down, DUST, EMBER, inn, out, STONE, TINT } from './arts-base.js';
import { boostOne } from './arts-boost-1.js';
import { boostTwo } from './arts-boost-2.js';
import { bowArts } from './arts-bow.js';
import { daggerArts } from './arts-dagger.js';
import { earthArts } from './arts-earth.js';
import { forgeOne } from './arts-forge-1.js';
import { forgeTwo } from './arts-forge-2.js';
import { inkArts } from './arts-ink.js';
import { hammerArts } from './arts-hammer.js';
import { staffArts } from './arts-staff.js';
import { swordArts } from './arts-sword.js';
import { wondersOne } from './arts-wonders-1.js';
import { wondersTwo } from './arts-wonders-2.js';
import { encoreArts } from './arts-encore.js';
import { Color } from 'three';
import { EARTH } from './palette.js';

// สัญญาณเตือนตามอาชีพ: ลายไม่ซ้ำกัน เห็นลายก็รู้ว่าใครออกท่า · ไม่ใช้แดงและเหลือง (Man ขอเอาออก)
const OMEN = {
  sword: { f: 'omenInk', c1: [0.6, 0.35, 1.4], c2: [1.7, 1.55, 2.0] },
  dagger: { f: 'omenShade', c1: [1.15, 0.08, 0.62], c2: [1.7, 0.9, 1.4] },
  hammer: { f: 'omenRock', c1: [1.5, 0.3, 0.03], c2: [1.6, 0.8, 0.3] },
  bow: { f: 'omenWind', c1: [0.06, 0.85, 0.6], c2: [1.1, 1.6, 1.3] },
  staff: { f: 'omenStar', c1: [0.2, 0.3, 1.25], c2: [1.25, 1.45, 2.0] },
};
const LAVA = new Color(0xff6a14);
// โดนตีด้วยท่าไหน แผลสีอะไร
const WOUND = {
  blooddoll: 'blood', bloodtrail: 'blood', seesaw: 'stone', stillair: 'gale', windstag: 'gale', timedebt: 'gold', timeloop: 'gold',
  riftwave: 'void', riftburst: 'void', riftcut: 'void', riftstep: 'void', daybreak: 'dawn', shadow: 'blood', bloodrush: 'blood', bloodweb: 'blood', redmoon: 'blood', nightline: 'blood', bloodfan: 'blood',
  thrown: 'volt', leap: 'stone', faultline: 'stone', gravity: 'magma', firewheel: 'magma', eruption: 'magma', galepush: 'gale', cyclone: 'gale', volley: 'gale', skybeam: 'gale', stormbird: 'gale',
  blackhole: 'gold', orbit: 'gold', timestop: 'gold', loom: 'gold', sandglass: 'gold',
  inkline: 'ink', sakura: 'pink', shadowchain: 'blood', nightbeast: 'blood', rockwall: 'stone', titanhand: 'stone', huntmark: 'gale', winddragon: 'gale', starjelly: 'volt', starchess: 'gold',
  voltleap: 'volt', thundergod: 'volt', stormpillar: 'volt', bloodmoon: 'blood', deathmark: 'blood', inkring: 'ink', inkworld: 'ink', hawk: 'gale', winddrake: 'gale', windstep: 'gale', starfall: 'dawn',
};

export function createArts(fx, core, stage, kit) {
  const own = (e, ry) => fx.frame(e.pos.x, e.pos.z, ry, e.viewY);
  const spot = (p, ry = 0) => fx.frame(p.x, p.z, ry);
  const world = () => fx.frame(0, 0);

  // ---------- ชิ้นที่ใช้ร่วมกัน ----------
  // ชุดปะทะของท่าหนัก: แฉก คลื่นพื้น รอยแตก เสาแสง เศษหิน ประกาย
  function boom(g, c, r, { power = 1, crack = 2, cells = 5, rocks = 14, sparks = 90, impact = false } = {}) {
    stage.hit(power, c.lit, impact);
    if (c.earth) return quake(g, c, r, { power, life: crack, sparks });
    g.light([0, 1.6, 0], c.lit, 26 * power, 0.6);
    g.put('flare', { ...c, at: [0, 0.8, 0], size: (k) => (0.9 + r * 0.32) * (0.7 + out(k) * 0.7), life: 0.26, a: down, roll: g.rnd(0, 3), order: 25 });
    g.put('wave', { ...c, at: [0, 0.05, 0], size: r * 1.45, life: 0.6, face: 'flat', a: 1 });
    g.put(c.mark ?? 'crack', { ...c, at: [0, 0.03, 0], size: r * 1.25, life: crack, face: 'flat', p: cells, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
    g.put('pillar', { ...c, at: [0, 0, 0], size: (k) => [r * (0.55 + k * 0.35), 1.5 + r * 0.5, r * (0.55 + k * 0.35)], life: 0.5, face: 'tube', a: 0.8 });
    if (rocks) g.rock(rocks, { at: [0, 0, 0], r: r * 0.6, speed: 3 + r, up: 5.5 });
    g.burst(sparks, { ...c, at: [0, 0.3, 0], speed: [2, 5 + r * 2], up: [0.1, 1.6], life: [0.3, 1], spread: r * 0.3 });
  }
  // แบบของคนเถื่อน: พื้นยุบเป็นหลุม แผ่นหินงัดขึ้น เศษหินปลิว ฝุ่นฟุ้ง · ไม่มีวงแสงกับเสาแสง
  function quake(g, c, r, { power, life, sparks }) {
    const [x, , z] = g.map([0, 0, 0]);
    g.light([0, 1.2, 0], c.lit, 16 * power, 0.45);
    g.put('flare', { ...c, at: [0, 0.5, 0], size: 0.5 + r * 0.22, life: 0.14, a: (k) => (0.4 + c.earth * 0.6) * (1 - k), roll: g.rnd(0, 3), order: 25 });
    g.put('crack', { ...c, at: [0, 0.03, 0], size: r * 1.35, life: life + 0.6, face: 'flat', p: 5.5, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
    kit.crater(x, z, { r, power, hot: c.earth, life: 0.8 + life * 0.35, flat: false });
    dust(g, [0, 0, 0], 5 + power * 5, { r: r * 0.7, size: 0.5 + r * 0.16 });
    g.burst(sparks * (0.25 + c.earth * 0.6), { ...EMBER, at: [0, 0.2, 0], speed: [2, 5 + r * 1.6], up: [0.3, 1.7], life: [0.3, 1], spread: r * 0.3 });
  }
  // ฝุ่นนุ่มไหลออกจากจุดกระแทก · c = DUST หรือ ASH (ควันภูเขาไฟ)
  function dust(g, at, n, { r = 1, size = 0.8, up = 0.5, out: far = 1.1, life = 0.9, c = DUST } = {}) {
    for (let i = 0; i < core.amount(n); i += 1) {
      const a = g.rnd(0, 6.28);
      const from = r * g.rnd(0.4, 1);
      const [fx1, high, big] = [g.rnd(0.5, 1) * far, g.rnd(0.4, 1) * up, size * g.rnd(0.7, 1.25)];
      g.put('dust', { ...c, move: (k) => { const d = from + fx1 * out(k); return [at[0] + Math.cos(a) * d, at[1] + 0.25 + high * out(k), at[2] + Math.sin(a) * d]; }, size: (k) => big * (0.55 + 0.75 * out(k)), life: life * g.rnd(0.75, 1.2), a: (k) => 0.85 * Math.min(1, k * 14), order: 16, roll: g.rnd(0, 6) });
    }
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
  const tools = { fx, core, stage, kit, own, spot, world, boom, gather, slit, cut, smoke, hit, star, flames, spikes, dust, omen, LAVA };

  // ---------- สัญญาณเตือน (แทนวงแดง) ----------
  // เขตที่คลุม = จะโดนตรงไหน · ลายลามจากขอบถึงกลาง (นักดาบ = พู่กันลากครบรอบ) = จะโดนเมื่อไหร่
  function omen({ x, z, radius, ms, cls, wait = 0, strip, stone }) {
    const { f, ...c } = stone ? { f: 'omenRock', c1: [0.18, 0.2, 0.23], c2: [0.78, 0.8, 0.86] } : OMEN[cls] ?? OMEN.hammer;
    let piece = null;
    let gone = false;
    core.after(wait / 1000, () => {
      if (gone) return;
      const g = fx.frame(x, z, strip?.ry ?? 0);
      const life = Math.max(0.12, (ms - wait) / 1000);
      const o = { ...c, life, real: true, a: (k) => Math.min(1, k * life * 14), order: 7, face: 'flat' };
      piece = strip
        ? g.put(f, { ...o, at: [0, 0.035, strip.length / 2], size: [radius, 1, strip.length / 2], p: strip.length / 2 / radius })
        : g.put(f, { ...o, at: [0, 0.035, 0], size: radius });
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
  const earth = earthArts(tools);
  const forge = [forgeOne(tools), forgeTwo(tools)];
  tools.nova = forge[1].nova;
  const wonders = [wondersOne(tools), wondersTwo(tools), encoreArts(tools), inkArts(tools), ...forge];
  const tricks = boostTwo(tools);
  const boost = { ...boostOne(tools), ...tricks.skill };
  const steps = { ...tricks.steps, ...earth.steps, ...Object.assign({}, ...wonders.map((x) => x.steps)) };
  // ท่าเดิม = ภาพเดิม + ชั้นเสริมของท่านั้น
  const skill = Object.assign({}, ...[sword, dagger, hammer, earth, bow, staff, ...wonders].map((x) => x.skill));
  for (const key of ['bloodtrail', 'blooddoll', 'seesaw', 'stillair', 'windstag', 'timedebt', 'timeloop']) {
    const c = key === 'seesaw' ? STONE : TINT[WOUND[key]];
    skill[key] = (e, s, ry, ex = {}) => {
      const g = own(e, ry);
      const at = [0, 1, .55];
      star(g, c, at, .86);
      if (!ex.again) gather(g, c, at, Math.max(.16, s.windup/1000));
    };
  }
  for (const [key, more] of Object.entries(boost)) {
    const base = skill[key];
    skill[key] = (e, s, ry, ex = {}) => {
      base(e, s, ry, ex);
      more(e, s, ry, ex);
    };
  }
  // ช่วงของท่าที่ server เพิ่งตัดสิน (คว้าติด กำแพงขึ้น การ์ดแตก ฯลฯ) · ของเฉพาะท่ามาก่อนของที่ใช้ร่วมกัน
  const art = (key, step, ctx) => (steps[`${key}.${step}`] ?? steps[step])?.(ctx);

  // ย้ายที่ทันที (ย้อนเวลา / โผล่จากเงา) · from, to พิกัดในฉาก
  function warp(e, key, from, to) {
    if (key === 'rewind') staff.arrive(from, to);
    else if (key !== 'riftstep') smoke(spot(to), [0, 0, 0], 6, 1.1);
  }
  // โดนตีด้วยท่าชุดนี้: แผลสีของท่า
  function impact(key, x, y, z, { ry, heavy }) {
    const c = key && WOUND[key] === 'stone' ? STONE : TINT[WOUND[key]];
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
    skill, art,
    clear: () => wonders.forEach((x) => x.clear()),
    omen, warp, impact, rift: sword.rift, parried: sword.parried, storm: bow.storm,
    // เงาตีตามเจ้าของ o = { at, ry, anim, windup วินาที, range, heavy }
    mimic(e, o) {
      dagger.shadowAct(e, o.anim, { sec: o.windup + 0.35, hitAt: o.windup, ry: o.ry });
      forge[0].mimic(o);
    },
    shot: { riftwave: sword.waveShot, galeshot: bow.galeShot, bloodknife: dagger.bloodKnife, ...wonders[0].shot, ...wonders[1].shot, ...wonders[3].shot, ...tricks.shot },
  };
}
