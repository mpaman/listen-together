// ชั้นเสริมของท่าเดิม (นักธนู จอมเวท) + ภาพของลูกเล่นที่ server ตัดสิน (การ์ดแตก มึน ตรึง ลาวา ฯลฯ)
import { Color } from 'three';
import { around, ASH, down, inn, out, pop, TAU, TINT } from './arts-base.js';
import { EARTH } from './palette.js';

const ms = (x) => x / 1000;
const show = (n) => (k) => Math.min(1, k * 8) * Math.min(1, (1 - k) * n);
const G = TINT.gale;
const C = TINT.gold;
const LEAF = { c1: [0.3, 1.1, 0.35], c2: [1.5, 1.7, 0.7], lit: G.lit };
const STEEL = { c1: [0.35, 0.7, 1.4], c2: [1.8, 1.9, 2.0], lit: [0.6, 0.8, 1] };

export function boostTwo({ core, stage, kit, own, spot, world, boom, slit, smoke, hit, star, dust }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  const chest = (foe, y = 1.05) => [foe.pos.x, foe.viewY + y, foe.pos.z];

  const skill = {
    // ---------- นักธนู ----------
    // ใบไม้หมุนรอบลูกศรตอนง้าง (ตัวพายุเติมใบไม้ใน storm)
    cyclone(e, s, ry) {
      const g = own(e, ry);
      const first = ms(s.windup);
      model(g, ry, 'petals', { c: LEAF, life: first + 0.35, n: 70, fly: ([a, b, c], k) => {
        const spin = a * TAU + k * 9;
        const r = (1.5 - 1.2 * inn(0, 0.7, k)) * (0.4 + b * 0.6);
        return g.map([Math.cos(spin) * r, 1.1 + Math.sin(spin) * r, 0.5 + c * 0.5 + 7 * inn(0.7, 1, k) ** 2]).concat(0.7 * show(4)(k));
      } });
      for (let i = 0; i < 3; i += 1) core.after(first * 0.3 * i, () => g.put('ring', { ...G, at: [0, 1.1, 0.7 + i * 0.35], face: 'quad', size: (k) => 0.9 - k * 0.5, life: first * 0.5, a: (k) => 0.8 * Math.min(1, k * 4) }));
    },
    // ดอกหนามบานบนพื้นตอนกับดักพร้อม
    trap(e, s, ry) {
      const p = { x: e.pos.x, z: e.pos.z };
      core.after(ms(s.windup), () => {
        const g = spot(p, ry);
        g.put('flower', { ...LEAF, at: [0, 0.06, 0], face: 'flat', size: s.radius + 0.45, life: ms(s.arm) + 0.3, p: (k) => 0.1 + 0.9 * (1 - inn(0.6, 1, k)), a: (k) => 0.35 * show(5)(k), order: 9, seed: 7 });
        model(g, ry, 'petals', { c: LEAF, life: 0.9, n: 50, fly: ([a, b, c, d], k) => around(0.4 + out(k) * (0.8 + b), a * TAU + k * 2, 0.1 + d * 1.4 * Math.sin(k * Math.PI)).map((v, i) => v + [p.x, 0, p.z][i]).concat(0.6 * (1 - k)) });
      });
    },
    // วงเวทซ้อนสามวงหน้าคันธนู ศรแต่ละดอกทะลุคนละวง
    volley(e, s, ry) {
      const g = own(e, ry);
      const first = ms(s.windup);
      const n = s.count ?? 3;
      for (let i = 0; i < n; i += 1) {
        const a = (i - (n - 1) / 2) * (s.spread ?? 0.2);
        const p = [Math.sin(a) * 1.5, 1.15, Math.cos(a) * 1.5];
        core.after(i * 0.04, () => g.put('rune', { ...G, at: p, face: 'quad', rot: [0, a, 0], size: (k) => 0.62 * pop(inn(0, 0.4, k)) * (1 + 0.8 * inn(0.75, 1, k)), life: first + 0.25, a: show(4), order: 19 }));
        core.after(first, () => g.line('comet', (k) => { const z = 1 + k * 4.5; return [[Math.sin(a) * z, 1.15, Math.cos(a) * z], [Math.sin(a) * (z - 1.8), 1.15, Math.cos(a) * (z - 1.8)]]; }, null, { ...G, w: 0.34, life: 0.26, a: down }));
      }
    },
    // กำแพงลมเป็นวงแหวนซ้อนไล่กันไปสุดแนว หอบเศษหินไปด้วย
    galepush(e, s, ry, { at }) {
      const g = spot(at ?? e.pos, ry);
      core.after(ms(s.windup), () => {
        for (let i = 0; i < 6; i += 1) core.after(i * 0.045, () => {
          const z = 0.7 + (i / 5) * (s.length - 1);
          g.put('ring', { ...G, at: [0, 1.15, z], face: 'quad', size: (k) => (0.6 + i * 0.16) * (0.6 + 0.8 * out(k)), life: 0.42, a: down, order: 21 });
          g.rock(3, { at: [0, 0, z], r: 0.8, speed: 4, up: 2.5 });
        });
        g.put('tornado', { ...G, move: (k) => [0, 0, 1 + (s.length - 1) * out(k)], face: 'funnel', size: (k) => [0.7 + k * 0.7, 2.6, 0.7 + k * 0.7], life: 0.6, a: (k) => 0.7 * (1 - k) });
      });
    },
    // ฟ้าหลังคนยิงเปิดเป็นค่ายกลใหญ่ ลำแสงทะลุวงสี่ชั้น
    skybeam(e, s, ry, { at }) {
      const g = spot(at ?? e.pos, ry);
      const first = ms(s.windup);
      const life = first + ms(s.hits?.at(-1).at ?? 0) + 0.25;
      g.put('sigil', { ...G, real: true, at: [0, 2.6, -1.8], face: 'quad', size: (k) => 2.9 * pop(inn(0, 0.3, k)), life, p: 3, a: (k) => 0.55 * show(6)(k), order: 13, seed: 1 });
      for (let i = 0; i < 4; i += 1) core.after(first * (0.25 + i * 0.16), () => g.put('rune', { ...G, real: true, at: [0, 1.15, 1.3 + i * 1.5], face: 'quad', size: (k) => (0.75 + i * 0.28) * pop(inn(0, 0.16, k)), life: life - first * (0.25 + i * 0.16), a: show(7), order: 18 }));
      core.after(first, () => boomEnd(g, s));
    },
    // ขนนกแสงร่วงตามทางบิน และสายฟ้าฟาดลงใต้ปีก
    stormbird(e, s, ry, { at, reach = s.reach }) {
      const g = spot(at ?? e.pos, ry);
      const first = ms(s.windup);
      core.after(first, () => {
        model(g, ry, 'petals', { c: { c1: G.c1, c2: G.c2 }, life: 1.8, n: 90, fly: ([a, b, c, d], k, t) => {
          const born = a * 0.55;
          const age = Math.max(0, t - born);
          return g.map([(b - 0.5) * 2.4 + Math.sin(t * 3 + c * 9) * 0.25, 1.9 + d * 0.6 - age * 1.1, a * reach]).concat(age > 0 ? 0.9 * Math.min(1, (1.8 - t) * 2) : 0);
        } });
        core.every(ms(s.out), 0.11, (k) => g.zap([0, 1.9, k * reach], [g.rnd(-0.9, 0.9), 0.05, k * reach + g.rnd(-0.4, 0.4)], { ...G, w: 0.1, life: 0.2 }));
      });
    },

    // ---------- จอมเวท ----------
    // หน้าปัดยักษ์ตั้งหลังตัว เข็มหมุนย้อน
    rewind(e, s, ry, { at }) {
      const g = own(e, ry);
      const life = ms(s.windup) + 0.35;
      g.put('clock', { ...C, at: [0, 1.7, -0.7], face: 'quad', size: (k) => 1.75 * pop(inn(0, 0.3, k)), life, p: (k) => 30 - k * 26, a: show(5), order: 15 });
      if (!at) return;
      const p = spot(at);
      p.put('clock', { ...C, at: [0, 0.06, 0], face: 'flat', size: 1.3, life: life + 0.4, p: (k) => 30 - k * 26, a: show(4) });
      world().line('thread', [e.pos.x, 0.9, e.pos.z], [at.x, 0.9, at.z], { ...C, w: 0.1, life, p: (k) => inn(0, 0.5, k), a: show(5) });
    },
    // กลุ่มดาวเหนือหัว โยงเส้นลงมาทุกครั้งที่วงกระแทก
    orbit(e, s, ry, { ms: total, again }) {
      if (again) return;
      const first = ms(s.windup);
      const life = Math.max(0.4, ms(total) - first);
      core.after(first, () => {
        const w = world();
        const pts = Array.from({ length: 6 }, (_, i) => around(1 + (i % 2) * 0.55, (i / 6) * TAU, 2.9 + (i % 3) * 0.22));
        const at = (i) => { const p = pts[i % 6]; return [e.pos.x + p[0], e.viewY + p[1], e.pos.z + p[2]]; };
        pts.forEach((_, i) => {
          w.put('star', { ...C, real: true, move: () => at(i), size: 0.42, life, hold: 0.2, a: show(6), order: 20 });
          w.put('thread', { ...C, real: true, face: 'line', ends: () => [at(i), at(i + 1)], w: 0.06, life, hold: 0.2, p: 1, a: (k) => 0.7 * show(6)(k), order: 19 });
        });
      });
    },
    // ทะเลทรายหมุนใต้เท้า กับม่านทรายไหลลง
    sandglass(e, s, ry, { at }) {
      if (!at) return;
      const g = spot(at, ry);
      const life = ms(s.windup + s.hits.at(-1).at);
      const sand = { c1: [1.1, 0.72, 0.3], c2: [1.7, 1.3, 0.7] };
      g.put('tornado', { ...sand, at: [0, 0, 0], face: 'tube', size: [s.radius, 1.1, s.radius], life, a: (k) => 0.4 * show(5)(k), order: 15 });
      core.after(life, () => { for (let i = 0; i < 7; i += 1) g.put('smoke', { c1: [0.9, 0.6, 0.25], c2: [0.7, 0.45, 0.2], at: around(s.radius * 0.6, (i / 7) * TAU, 0.6), size: (k) => 0.7 + k * 0.9, life: 0.8, a: 0.6, order: 16 }); });
    },
    // ปมด้ายกลางอากาศ เส้นสุดท้ายพาดแล้วปมกระตุกขาด (จังหวะ snap ของ server)
    loom(e, s, ry, { at }) {
      if (!at) return;
      const g = spot(at, ry);
      const last = ms(s.windup + (s.strands - 1) * s.every);
      const cut = last + ms(s.snap.wait);
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * TAU;
        core.after(ms(s.windup) * 0.4 + i * 0.02, () => g.line('thread', (k) => { const r = s.radius * (1.05 - 0.75 * inn(0.82, 1, k)); return [[0, 5.2, 0], around(r, a + k * 0.5, 0.05)]; }, null, { ...C, w: 0.055, life: cut - ms(s.windup) * 0.4, p: (k) => inn(0, 0.15, k), a: (k) => 0.75 * show(12)(k), order: 17 }));
      }
      core.after(cut, () => {
        stage.hit(0.9, C.lit);
        for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; g.line('thread', [0, 1.2, 0], (k) => around(0.4 + 4 * out(k), a, 1.2 - k * 1.1), { ...C, w: 0.08, life: 0.55, p: 1, a: down, order: 21 }); }
        g.put('pillar', { ...C, at: [0, 0, 0], size: (k) => [0.8 + k, 5, 0.8 + k], life: 0.5, face: 'tube', a: 0.8 });
        for (let i = 0; i < 3; i += 1) slit(g, C, [0, 1.2, 0], i * 1.05, 3, 0.4, 0.3);
      });
    },
  };
  function boomEnd(g, s) {
    const far = [0, 1.15, s.length];
    star(g, G, far, 2.4);
    g.put('ring', { ...G, at: far, face: 'quad', size: (k) => 0.6 + 2.2 * out(k), life: 0.6, a: down });
    g.burst(50, { ...G, at: far, speed: [2, 7] });
  }

  // ---------- ลูกเล่นที่ server ตัดสินแล้วส่งมา ----------
  const steps = {
    // การ์ดแตก: แผ่นกระจกร้าวหน้าอกแล้วกระจาย
    shatter({ foe, ry = 0 }) {
      const g = spot(foe.pos, ry);
      g.put('mirror', { ...STEEL, at: [0, 1.1, -0.5], size: (k) => 0.8 + k * 0.5, life: 0.3, p: 1, a: down, order: 24 });
      g.burst(44, { ...STEEL, at: [0, 1.1, -0.4], speed: [2, 7], life: [0.4, 0.9] });
      g.rock(6, { at: [0, 0.9, -0.3], r: 0.3, speed: 3, up: 3 });
    },
    // มีดปักครบ: หมุดเลือดตรึงเท้าไว้กับพื้น
    pin({ foe }) {
      const g = spot(foe.pos);
      for (let i = 0; i < 4; i += 1) g.line('thread', around(0.75, i * 1.57 + 0.4, 0.03), [0, 0.95, 0], { ...TINT.blood, w: 0.1, life: 1.1, p: (k) => inn(0, 0.12, k), a: show(4), order: 20 });
      g.put('web', { ...TINT.blood, at: [0, 0.05, 0], face: 'flat', size: 1.15, life: 1.3, p: (k) => out(inn(0, 0.2, k)), a: show(4), order: 9 });
    },
    shock({ foe }) {
      const w = world();
      core.every(0.55, 0.07, () => { const [x, y, z] = chest(foe); w.zap([x + w.rnd(-0.5, 0.5), y + w.rnd(-0.9, 0.7), z + w.rnd(-0.5, 0.5)], [x + w.rnd(-0.5, 0.5), y + w.rnd(-0.9, 0.7), z + w.rnd(-0.5, 0.5)], { ...TINT.volt, w: 0.09, life: 0.14 }); });
      star(w, TINT.volt, chest(foe), 1.6);
    },
    // โดนลมอัดติดขอบ
    crash({ foe }) {
      const g = spot(foe.pos);
      boom(g, G, 1.3, { power: 0.8, rocks: 16, sparks: 40 });
      g.put('gust', { ...G, at: [0, 1.1, 0], size: 1.2, life: 0.6, p: 4, a: down, order: 14 });
    },
    // เหยียบกับดัก: ดอกหนามเกาะตัว บอกว่าช่วงนี้โดนแรงขึ้น
    expose({ foe, ms: until }) {
      const life = ms(until);
      const w = world();
      for (let i = 0; i < 5; i += 1) { const a = (i / 5) * TAU; w.line('thread', () => [[foe.pos.x + Math.cos(a) * 0.95, 0.03, foe.pos.z + Math.sin(a) * 0.95], [foe.pos.x + Math.cos(a + 1.4) * 0.22, 0.75 + (i % 3) * 0.16, foe.pos.z + Math.sin(a + 1.4) * 0.22]], null, { ...LEAF, real: true, w: 0.13, life: Math.min(life, 1.4), p: (k) => inn(0, 0.12, k), a: show(6), order: 19 }); }
      w.put('timer', { ...LEAF, real: true, move: () => [foe.pos.x, foe.viewY + 0.06, foe.pos.z], face: 'flat', size: 1.05, life, a: 0.9, order: 9 });
      w.put('flower', { ...LEAF, real: true, move: () => [foe.pos.x, foe.viewY + 0.07, foe.pos.z], face: 'flat', size: 0.95, life, p: (k) => pop(inn(0, 0.06, k)), a: (k) => 0.3 * show(10)(k), order: 9, seed: 7 });
      w.put('ring', { ...LEAF, real: true, move: () => chest(foe, 2.25), size: 0.24, life, a: show(10), order: 22 });
    },
    // วงแสงหลังอรุณพิฆาต ยืนในวงแล้วเลือดฟื้น
    glow({ at, radius, ms: until }) {
      const g = spot(at);
      const life = ms(until);
      g.put('rune', { ...TINT.dawn, real: true, at: [0, 0.05, 0], face: 'flat', size: radius, life, a: (k) => 0.75 * show(8)(k) });
      g.put('pillar', { ...TINT.dawn, real: true, at: [0, 0, 0], face: 'tube', size: [radius, 1.3, radius], life, a: (k) => 0.35 * show(6)(k) });
      core.every(life - 0.3, 0.12, () => g.burst(3, { ...TINT.dawn, at: around(radius * Math.sqrt(g.rnd(0, 1)), g.rnd(0, TAU), 0.1), speed: [0.1, 0.4], up: [0.6, 1.4], g: -0.6, life: [0.7, 1.3] }));
    },
    // คูลดาวน์ถูกยืด (ทรายดูดเวลา / เวลาหยุด): หน้าปัดเล็กเหนือหัว · ได้คืน = ไม่ต้องมีภาพ
    cd({ foe, ms: more }) {
      if (more <= 0) return;
      const w = world();
      w.put('clock', { ...C, real: true, move: () => chest(foe, 2.35), size: (k) => 0.42 * pop(inn(0, 0.2, k)), life: 1.1, p: (k) => k * 8, a: show(4), order: 23 });
      w.burst(14, { ...C, at: chest(foe, 1.2), speed: [0.5, 2], to: chest(foe, 2.3), pull: 8, life: [0.4, 0.8] });
    },
    // เงาฟันจบคนเลือดน้อย (เส้นราตรี)
    execute({ foe, ry = 0 }) {
      const g = spot(foe.pos, ry);
      hit(g, TINT.blood, [0, 1.1, 0], 2.4, 80, 1);
      for (const roll of [0.8, -0.8]) slit(g, TINT.blood, [0, 1.1, 0], roll, 4.2, 0.7, 0.42);
      smoke(g, [0, 0, 0], 8, 1.2);
    },
  };

  // ---------- ลูกยิงแบบใหม่ ----------
  // เศษหินจากก้อนยักษ์ / ดาวที่เหวี่ยงออกจากวง
  const streak = (c, head, w, size) => (s) => {
    const g = world();
    const v = Math.hypot(s.vx, s.vz) || 1;
    const at = (back) => [s.pos.x - (s.vx / v) * back, s.pos.y, s.pos.z - (s.vz / v) * back];
    const parts = [
      g.put('comet', { ...c, face: 'line', ends: () => [at(-0.15), at(1.5)], w, life: 3, hold: 0.2, a: 1, order: 20 }),
      g.put(head, { ...c, move: () => at(0), size, life: 3, hold: 0.2, a: 1, p: 1, order: 21 }),
    ];
    return {
      move: () => g.burst(2, { ...c, at: at(0.1), speed: [0.2, 1.5], life: [0.2, 0.5] }),
      end() {
        for (const p of parts) p.end(0.05);
        hit(g, c, at(0), 0.7, 16, 0.2);
      },
    };
  };
  // เศษภูเขา: หินร้อนก้อนจริงหมุนตกโค้ง ทิ้งควัน
  function shard(s) {
    const g = world();
    const at = () => [s.pos.x, s.pos.y, s.pos.z];
    const rock = core.solid('rock', { mode: 'held', x: s.pos.x, y: s.pos.y, z: s.pos.z, pitch: core.rand(0, 3), spin: 11, w: 0.42, h: 0.5, life: 3, body: EARTH.rockDark, core: new Color(0xff6a14), glow: 1.1, cool: 9 });
    const tail = g.put('comet', { ...TINT.magma, face: 'line', ends: () => { const v = Math.hypot(s.vx, s.vz) || 1; const p = at(); return [p, [p[0] - (s.vx / v) * 1.1, p[1] + 0.1, p[2] - (s.vz / v) * 1.1]]; }, w: 0.2, life: 3, hold: 0.2, a: 0.7, order: 20 });
    return {
      move() { rock.move(...at()); dust(g, at(), 1, { r: 0.05, size: 0.3, up: 0.3, out: 0.1, life: 0.45, c: ASH }); },
      end() {
        rock.end(0.02);
        tail.end(0.05);
        kit.debris(s.pos.x, s.pos.z, { n: 5, y: s.pos.y, r: 0.1, speed: 2.4, up: 2.6, size: 0.12, body: EARTH.rockDark, hot: new Color(0xff6a14), glow: 0.8 });
      },
    };
  }
  return { skill, steps, shot: { shard, star: streak(C, 'star', 0.22, 0.42) } };
}
