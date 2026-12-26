// ชั้นเสริมของท่าเดิม (นักดาบ นักฆ่า คนเถื่อน): วาดทับภาพเดิม ท่าละหนึ่งรูปทรงเด่นที่ท่าอื่นไม่มี
// แยกจาก arts-*.js เพื่อให้ปรับหรือถอดทีละท่าได้โดยไม่แตะจังหวะเดิมที่ลงตัวแล้ว
import { around, down, EMBER, inn, out, pop, TAU, TINT } from './arts-base.js';

const ms = (x) => x / 1000;
const show = (n) => (k) => Math.min(1, k * 8) * Math.min(1, (1 - k) * n);
const V = TINT.void;
const D = TINT.dawn;
const B = TINT.blood;
const M = TINT.magma;
const Z = TINT.volt;
const ROCK = [0.24, 0.16, 0.12];
const SLATE = [0.17, 0.17, 0.26];

export function boostOne({ core, stage, kit, own, spot, world, boom, slit, cut, smoke, star, flames }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });

  return {
    // ---------- นักดาบ ----------
    // ดาบแสงสี่เล่มลอยขนาบแล้วพุ่งตามคลื่นไป
    riftwave(e, s, ry) {
      const g = own(e, ry);
      const first = ms(s.windup);
      for (const [i, x] of [-1.25, -0.7, 0.7, 1.25].entries()) {
        const y = 1.7 - Math.abs(x) * 0.45;
        core.after(i * 0.03, () => g.line('sword', (k) => { const z = -0.6 + 7 * inn(0.35, 1, k) ** 1.6; return [[x, y, z], [x * 0.92, y - 0.12, z + 1.25]]; }, null, { ...V, w: 0.24, life: first + 0.45, a: show(5), order: 21 }));
      }
      core.after(first, () => { for (let i = 0; i < 3; i += 1) core.after(i * 0.06, () => g.put('ring', { ...V, at: [0, 1, 1 + i * 1.3], face: 'quad', size: (k) => (0.7 + i * 0.25) * (0.5 + out(k)), life: 0.34, a: down })); });
    },
    // รอยแยกโยงกันด้วยสายฟ้า แล้วแต่ละรอยเปิดเป็นหลุมมืดใหญ่ขึ้นตามลำดับ (ตรงกับดาเมจที่เพิ่ม)
    riftburst(e, s, ry, { spots = [] }) {
      const w = world();
      spots.forEach((p, i) => {
        const at = ms(s.windup + i * (s.every ?? 0));
        const prev = spots[i - 1] ?? e.pos;
        const big = 1 + i * 0.32;
        core.after(Math.max(0, at - 0.12), () => w.zap([prev.x, 1.05, prev.z], [p.x, 1.05, p.z], { ...V, w: 0.2, life: 0.3 }));
        core.after(at, () => {
          const g = spot(p);
          g.put('hole', { ...V, at: [0, 1.1, 0], size: (k) => 0.75 * big * pop(inn(0, 0.3, k)) * (1 - inn(0.7, 1, k)), life: 0.55, a: 1, order: 20 });
          g.put('pillar', { ...V, at: [0, 0, 0], size: (k) => [0.5 * big + k * 0.5, 2 + big * 1.4, 0.5 * big + k * 0.5], life: 0.5, face: 'tube', a: 0.8 });
          g.rock(5 + i * 3, { at: [0, 0, 0], r: 0.7, speed: 3, up: 5 + i });
        });
      });
    },
    // โดมกระจกรอบตัวระหว่างตั้งรับ เข็มนาฬิกาบอกว่าเหลืออีกเท่าไหร่
    parry(e, s, ry) {
      const g = own(e, ry);
      const life = ms(s.window);
      for (const a of [-0.75, 0, 0.75]) g.put('mirror', { ...V, at: [Math.sin(a) * 0.95, 1.05, Math.cos(a) * 0.95], face: 'quad', rot: [0, a, 0], size: (k) => [0.52 * pop(inn(0, 0.25, k)), 0.78 * pop(inn(0, 0.25, k))], life, p: (k) => k * 0.5, a: show(6), order: 20 });
      g.put('rune', { ...V, at: [0, 0.05, 0], face: 'flat', size: (k) => 1.5 - k * 0.7, life, a: show(5) });
    },
    // ประตูมิติบานที่เข้าและบานที่ออก
    riftstep(e, s, ry, { to }) {
      const from = { x: e.pos.x, z: e.pos.z };
      const end = to ?? from;
      const first = ms(s.windup);
      for (const [p, wait] of [[from, 0], [end, first]]) core.after(wait, () => {
        const g = spot(p, ry);
        g.put('mirror', { ...V, at: [0, 1.15, 0], face: 'quad', size: (k) => [0.85 * out(inn(0, 0.25, k)), 1.25], life: 0.75, p: (k) => k, a: show(4), order: 18 });
        g.burst(26, { ...V, at: [0, 1.1, 0], speed: [1, 5] });
      });
      core.after(first + 0.05, () => {
        const w = world();
        for (let i = 1; i <= 4; i += 1) core.after(i * 0.03, () => slit(w, V, [from.x + (end.x - from.x) * (i / 5), 1.05, from.z + (end.z - from.z) * (i / 5)], i % 2 ? 0.8 : -0.8, 1.9, 0.4, 0.3));
      });
    },
    // พื้นตามแนวฟันยกตัวเป็นก้อนลอย ค้างกลางอากาศ แล้วร่วงตอนรอยปิด
    riftcut(e, s, ry) {
      const g = own(e, ry);
      const first = ms(s.windup);
      const L = s.length;
      core.after(first, () => {
        for (let i = 0; i < 6; i += 1) {
          const z = 1.2 + (i / 5) * (L - 1.6);
          const x = (i % 2 ? 1 : -1) * (0.7 + (i % 3) * 0.25);
          model(g, ry, 'boulder', { c: V, body: SLATE, life: 1.5, seed: i * 2.3, size: 0.26 + (i % 3) * 0.1, turn: (k) => k * 2 + i, tip: (k) => [k * 1.4, 0, k], heat: 0.22, at: (k) => [x, -0.3 + 2 * out(inn(0, 0.35, k)) - 2.6 * inn(0.65, 1, k) ** 2, z] });
        }
        g.put('rift', { ...V, at: [0, 2.2, L + 0.4], roll: Math.PI / 2, size: (k) => [2.6 * out(inn(0, 0.2, k)), 0.75 * (1 - k * 0.7)], life: 1.1, a: show(3), p: 0.35, order: 14 });
      });
    },
    // ดวงอาทิตย์ขึ้นหลังดาบ แล้วแสงโปรยลงมาตลอดที่วงแสงยังอยู่
    daybreak(e, s, ry, { at }) {
      if (!at) return;
      const g = spot(at, ry);
      const end = ms(s.windup + (s.hits?.at(-1).at ?? 0));
      const life = end + 1;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * TAU;
        core.after(end, () => g.line('beam', [Math.sin(a) * 0.6, 0.12, Math.cos(a) * 0.6], (k) => [Math.sin(a) * (0.6 + out(k) * 5), 0.12, Math.cos(a) * (0.6 + out(k) * 5)], { ...D, w: 0.34, life: 0.5, a: down }));
      }
    },

    // ---------- นักฆ่า ----------
    // สลับที่แล้วเงาที่ทิ้งไว้พองจนแตก
    shadow(e, s, ry, { from, swap, bomb }) {
      if (!swap || !from || !bomb) return;
      const g = spot(from, ry);
      const life = ms(bomb);
      const R = s.bomb.radius;
      g.put('echo', { ...B, at: [0, 0.95, 0], size: (k) => 1 + 0.35 * k ** 3, life, a: (k) => Math.min(1, k * 8), order: 18 });
      g.put('omenShade', { c1: [1.15, 0.08, 0.62], c2: [1.7, 0.9, 1.4], at: [0, 0.035, 0], face: 'flat', size: R, life, a: 1, order: 7 });
      core.after(life, () => {
        smoke(g, [0, 0, 0], 9, 1.4);
        boom(g, B, R, { power: 0.8, rocks: 6, sparks: 70 });
        for (let i = 0; i < 6; i += 1) g.line('rift', [0, 1, 0], [...around(R * 1.2, (i / 6) * TAU, 0.3)], { ...B, w: 0.22, life: 0.3, a: down });
      });
    },
    // ทีสุดท้ายเลือดแข็งเป็นผลึกแทงขึ้นใต้เท้าคู่
    bloodrush(e, s, ry) {
      s.combo.forEach((_, i) => core.after(ms(s.windup + i * s.every), () => {
        const g = own(e, ry);
        cut(g, B, [0, 0.7 + (i % 3) * 0.3, 0.5], i % 2 ? 0.9 : -0.9, 1.9 + i * 0.14, 0.26);
        g.burst(12, { ...B, at: [0, 1, 1.1], dir: [i % 2 ? 1 : -1, 0.5, 0.5], cone: 0.6, speed: [2, 7] });
        if (i < s.combo.length - 1) return;
        const [x, , z] = g.map([0, 0, 1.35]);
        kit.crown('crystal', x, z, { n: 11, r: 0.75, h: 1.7, w: 0.2, leanOut: 0.5, body: kit.pal.dagger.deep, hot: kit.pal.dagger.accent, glow: 0.5, life: 0.9, step: 0.012 });
      }));
    },
    // เส้นใยห้อยลงมาจากฟ้ามัดเป็นรังไหม
    bloodweb(e, s, ry, { at }) {
      if (!at) return;
      const g = spot(at, ry);
      const first = ms(s.windup);
      const end = first + ms(s.hits.at(-1).at);
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * TAU;
        core.after(first * 0.5 + i * 0.015, () => g.line('thread', (k) => { const r = s.radius * (1 - 0.72 * inn(0.55, 0.95, k)); return [[Math.sin(a) * r * 0.25, 5.4, Math.cos(a) * r * 0.25], around(r, a, 0.05)]; }, null, { ...B, w: 0.09, life: end - first * 0.5 + 0.12, p: (k) => inn(0, 0.2, k), a: show(8), order: 19 }));
      }
      core.after(end, () => {
        g.put('hole', { ...B, at: [0, 1.1, 0], size: (k) => 1.5 * (1 - k), life: 0.3, a: 1, order: 21 });
        for (let i = 0; i < 4; i += 1) slit(g, B, [0, 1.1, 0], i * 0.8, 2.6, 0.4, 0.34);
      });
    },
    // ฝนเลือดเทลงทั้งวงระหว่างหายตัว
    redmoon(e, s, ry, { at }) {
      if (!at) return;
      const g = spot(at, ry);
      const end = ms(s.windup + s.hits.at(-1).at);
      core.every(end - 0.25, 0.05, () => {
        const p = around(s.radius * Math.sqrt(g.rnd(0, 1)), g.rnd(0, TAU));
        g.line('comet', (k) => { const y = 6 * (1 - k); return [[p[0], y, p[2]], [p[0] - 0.25, y + 1.3, p[2]]]; }, null, { ...B, w: 0.12, life: 0.36, a: 0.8, order: 17 });
        core.after(0.34, () => g.put('ring', { ...B, at: [p[0], 0.05, p[2]], face: 'flat', size: (k) => 0.1 + k * 0.4, life: 0.3, a: down }));
      });
      core.after(end, () => g.put('wave', { ...B, at: [0, 0.07, 0], size: s.radius * 1.7, life: 0.8, face: 'flat', a: 0.8 }));
    },
    // ทางมืดเปิดใต้แนวพุ่ง แล้วม่านเงาลุกขึ้นสองข้าง
    nightline(e, s, ry, { at, to }) {
      const from = at ?? { x: e.pos.x, z: e.pos.z };
      const end = to ?? from;
      const L = Math.max(1, Math.hypot(end.x - from.x, end.z - from.z));
      const g = spot({ x: (from.x + end.x) / 2, z: (from.z + end.z) / 2 }, ry);
      const first = ms(s.windup);
      const last = first + ms(s.hits?.at(-1).at ?? 0);
      g.put('dark', { ...B, at: [0, 0.03, 0], size: [s.radius * 1.5, 1, L * 0.62], face: 'flat', life: last + 0.4, a: show(4), order: 5 });
      core.after(first, () => { for (const x of [-1, 1]) g.put('inkwall', { ...B, at: [x * s.radius, 0.95, 0], face: 'quad', size: [L * 0.52, 0.95, 1], rot: () => [0, Math.PI / 2, 0], life: last - first + 0.35, a: show(4), order: 15 }); });
    },
    // ปีกโลหิต: หุบอยู่กลางหลัง กางออกตอนง้าง กวาดไปหน้าพร้อมมีด แล้วร่วงเป็นขน (Man ติว่าของเดิมเป็นแผ่นเหลี่ยม)
    bloodfan(e, s, ry) {
      const g = own(e, ry);
      const first = ms(s.windup);
      const life = first + 0.85;
      const when = (k) => k * life;
      const at = () => { const w = own(e, ry).map([0, e.viewY + 0.98, -0.2]); return w; };
      stage.models.spawn('wings', {
        c: { c1: [0.95, 0.04, 0.07], c2: [1.5, 0.45, 0.35] }, body: [0.13, 0.010, 0.016], ry, life, at, size: (k) => 0.55 + 0.45 * out(inn(0, first * 0.8, when(k))),
        open: (k) => pop(inn(0.02, first, when(k))), sweep: (k) => -0.35 * inn(first * 0.5, first, when(k)) + 1.0 * out(inn(first, first + 0.16, when(k))) - 0.5 * inn(first + 0.2, first + 0.6, when(k)),
        heat: (k) => 0.25 + 0.9 * inn(first - 0.05, first + 0.05, when(k)) * (1 - inn(first + 0.1, first + 0.4, when(k))), melt: (k) => inn(first + 0.35, life, when(k)),
      });
      core.after(first * 0.9, () => model(own(e, ry), ry, 'feathers', { c: { c1: [0.9, 0.04, 0.07], c2: [1.4, 0.4, 0.3] }, body: [0.13, 0.010, 0.016], life: 1.5, n: 34, fly: ([a, b, c, d, f], k, t) => {
        const side = a < 0.5 ? -1 : 1;
        const spread = 0.35 + b * 1.35;
        return [side * (spread + t * (0.5 + c)) + 0.14 * Math.sin(t * 5 + d * 9), 0.9 + c * 0.9 + 0.25 * t - (0.5 + f * 0.5) * t * t, -0.25 + t * (1.2 * f - 0.2), 0.75 * Math.min(1, k * 10) * Math.min(1, (1 - k) * 4)];
      } }));
      core.after(first, () => { for (let i = 0; i < 5; i += 1) { const a = (i - 2) * (s.spread ?? 0.16); g.line('beam', [Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5], [Math.sin(a) * 3.4, 1, Math.cos(a) * 3.4], { ...B, w: 0.16, life: 0.25, a: down }); } });
    },

    // ---------- คนเถื่อน ----------
    // สายฟ้าฟาดจากฟ้าลงค้อนก่อนขว้าง แล้วไล่ฟาดตามแนวที่ค้อนผ่าน
    thrown(e, s, ry, { reach = s.reach }) {
      const g = own(e, ry);
      const first = ms(s.windup);
      core.after(first * 0.55, () => { for (let i = 0; i < 2; i += 1) g.zap([g.rnd(-0.8, 0.8), 6.5, g.rnd(-0.6, 0.6)], [0.3, 1.9, 0.1], { ...Z, w: 0.26, life: 0.26 }); star(g, Z, [0.3, 1.9, 0.1], 1.3); });
      const n = 5;
      for (let i = 1; i <= n; i += 1) core.after(first + ms(s.out) * (i / n), () => {
        const z = reach * (i / n);
        g.zap([g.rnd(-1, 1), 5.5, z + g.rnd(-0.6, 0.6)], [0, 0.05, z], { ...Z, w: 0.16, life: 0.24 });
        g.put('scorch', { ...Z, at: [0, 0.03, z], size: 0.8, life: 0.7, face: 'flat', p: 4, a: down, order: 8 });
      });
    },
    // เสาไฟหมุนรอบตัว ยิ่งโดนนานยิ่งแผ่กว้าง (ตรงกับความร้อนสะสม)
    firewheel(e, s) {
      const first = ms(s.windup);
      const run = ms(s.ticks * s.every);
      core.after(first, () => {
        const w = world();
        const foot = () => [e.pos.x, e.viewY, e.pos.z];
        w.put('tornado', { ...M, real: true, move: foot, face: 'funnel', size: (k) => [s.radius * (0.55 + 0.5 * k), 2.2 + k * 2, s.radius * (0.55 + 0.5 * k)], life: run + 0.2, a: (k) => 0.55 * show(6)(k), order: 16 });
        core.every(run, ms(s.every), (k) => w.put('ring', { ...M, move: () => [e.pos.x, e.viewY + 0.08, e.pos.z], face: 'flat', size: (q) => s.radius * (0.6 + 0.55 * out(q)), life: 0.4, a: (q) => (0.5 + k * 0.6) * (1 - q) }));
      });
    },
  };
}
