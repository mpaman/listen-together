// คนเถื่อน: ค้อนสายฟ้ากับพลังใต้พิภพ
import { throwPoint } from '../arena-rules.js';
import { around, down, EMBER, inn, out, TAU, TINT } from './arts-base.js';
import { EARTH } from './palette.js';

export function hammerArts({ fx, core, stage, own, spot, world, boom, gather, slit, hit, star, flames, spikes, LAVA }) {
  const M = () => TINT.magma;
  const groundZaps = (g, r, n, w = 0.06) => {
    for (let i = 0; i < n; i += 1) g.zap([0, 0.12, 0], around(r, (i / n) * TAU + g.rnd(0, 0.5), 0.1), { ...TINT.volt, w, life: 0.35 });
  };

  // ---------- ขว้างค้อน ----------
  function thrown(e, s, ry, { at, reach = s.reach }) {
    const wait = s.windup / 1000;
    const sec = (s.out + s.ret) / 1000;
    const from = at ?? e.pos;
    const path = (k, y = 1) => {
      const p = throwPoint(from, ry, { ...s, reach }, k);
      return [p.x, y, p.z];
    };
    // โดนเป้าแล้วภาพค้างแวบหนึ่ง แต่ค้อนจริงบินต่อ · แสงจึงต้องเดินตามเวลาจริง ไม่งั้นตามหลังค้อนเป็นเมตร
    const start = core.clock() + wait;
    const flown = () => Math.min(1, Math.max(0, (core.clock() - start) / sec));
    const follow = () => path(flown());
    const w = world();
    own(e, ry).put('spiral', { ...TINT.volt, at: [0, 0.9, 0.2], size: 1.2, life: 0.4, face: 'flat', p: 2, a: 0.8 });
    core.after(wait, () => {
      w.put('spiral', { ...TINT.volt, move: follow, real: true, size: s.radius + 0.15, life: sec, face: 'flat', p: 1.6, a: 1.2, order: 19 });
      // ตัวค้อนเป็นโมเดลจริง lounge-duel.js เป็นคนหมุนไปตามเส้นเดียวกัน (throwPoint) · ที่นี่วาดแค่แสงรอบ ๆ
      w.put('orb', { ...TINT.volt, move: follow, real: true, size: 0.62, life: sec, a: 0.4, order: 18 });
      core.every(sec, 0.05, (step) => {
        const k = flown();
        if (k >= 1) return; // ค้อนกลับถึงมือแล้ว
        const p = path(k);
        w.burst(7, { ...TINT.volt, at: p, speed: [0.5, 3], life: [0.2, 0.5] });
        if (Math.round(step * 20) % 2) w.zap(p, [p[0] + w.rnd(-0.9, 0.9), 0.05, p[2] + w.rnd(-0.7, 0.7)], { ...TINT.volt, w: 0.05, life: 0.16 });
        if (k > 0) w.line('beam', path(Math.max(0, k - 0.05)), p, { ...TINT.volt, w: 0.2, life: 0.3, a: 0.7 });
      });
    });
    core.after(wait + sec, () => star(own(e, ry), TINT.volt, [0, 1, 0.5], 0.9));
  }
  // แผลของค้อนที่ขว้าง: ไฟลั่นลงพื้นรอบตัวเป้า · y = ความสูงของแผล
  function zapWound(g, y) {
    for (let i = 0; i < 5; i += 1) {
      const p = around(1.4, (i / 5) * TAU + g.rnd(0, 1));
      g.zap([0, 0, 0], [p[0], -y + 0.08, p[2]], { ...TINT.volt, w: 0.06, life: 0.36 });
    }
    g.burst(30, { ...EMBER, at: [0, 0, 0], dir: [0, 0.4, 1], cone: 0.7, speed: [2, 7] });
  }

  // ---------- กระโจนถล่ม: ลุกเป็นอุกกาบาต แล้วหินผุดล้อมจุดลง ----------
  function leap(e, s, ry, { at }) {
    const land = s.windup / 1000;
    const g = own(e, ry);
    stage.dim(0.62, land + 0.1);
    g.put('wave', { ...M(), at: [0, 0.05, 0], size: 1.6, life: 0.5, face: 'flat', a: 0.9 });
    g.put('crack', { ...M(), at: [0, 0.03, 0], size: 0.9, life: 0.9, face: 'flat', p: 3.4, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
    g.rock(7, { at: [0, 0, 0], r: 0.4, speed: 2.4, up: 4 });
    const w = world();
    const body = (y = 1.3) => [e.pos.x, e.viewY + y, e.pos.z];
    w.put('orb', { ...M(), move: () => body(1.5), size: (k) => 0.4 + k * 0.5, life: land, a: (k) => 0.75 * Math.min(1, k * 4), order: 20 });
    core.every(land, 0.045, () => {
      flames(w, M(), body(1.1), 1, { r: 0.22, size: 0.6, life: 0.4, up: -0.1 });
      w.burst(6, { ...EMBER, at: body(1.3), speed: [0.3, 2], life: [0.25, 0.6] });
    });
    core.after(land, () => {
      const p = spot(at, ry);
      boom(p, M(), s.radius + 0.2, { power: 0.95, rocks: 22, sparks: 80, crack: s.crack / 1000, cells: 5 });
      spikes(at, { n: 9, r: s.radius * 0.85, h: 0.95, w: 0.26, lean: 0.5, life: 0.95 });
      flames(p, M(), [0, 0, 0], 9, { r: s.radius * 0.7, size: 0.75, life: 0.55 });
      p.burst(50, { ...EMBER, at: [0, 0.2, 0], speed: [2, 8], up: [0.3, 1.6] });
    });
  }

  // ---------- แผ่นดินผุด: หินแหลมวิ่งเป็นแนว สูงขึ้นเรื่อย ๆ ----------
  function faultline(e, s, ry, { points = [] }) {
    const first = s.windup / 1000;
    const g = own(e, ry);
    stage.dim(0.7, first + (points.length * s.every) / 1000 + 0.2);
    gather(g, M(), [0, 1.4, 0.2], first * 0.7, 8);
    core.after(first - 0.04, () => {
      g.put('wave', { ...M(), at: [0, 0.05, 0.6], size: 1.3, life: 0.4, face: 'flat', a: 1 });
      g.rock(6, { at: [0, 0, 0.6], r: 0.3, speed: 2.4, up: 4 });
    });
    points.forEach((p, i) => core.after(first + (i * s.every) / 1000, () => {
      const q = spot(p, ry);
      const tall = 0.95 + i * 0.22;
      const tip = q.map([0, 0, -0.15]);
      // แท่งกลางใหญ่เอนไปข้างหน้า ล้อมด้วยแท่งเล็ก
      core.solid('rock', { mode: 'rise', x: tip[0], y: -0.05, z: tip[2], a: ry, lean: 0.38, spin: q.rnd(0, 6), w: 0.42 + i * 0.05, h: tall * 1.35, life: 1.05, body: EARTH.rockDark, core: LAVA, glow: 1.1, cool: 0.8 });
      spikes(p, { n: 5, r: s.radius * 0.62, h: tall * 0.75, w: 0.26, lean: 0.45, life: 0.95 });
      q.put('crack', { ...M(), at: [0, 0.03, 0], size: s.radius * 1.2, life: 1.5, face: 'flat', p: 3.6, a: (k) => Math.min(1, (1 - k) * 2.5), order: 8 });
      q.put('pillar', { ...M(), at: [0, 0, 0], size: (k) => [s.radius * (0.5 + k * 0.3), 1.5, s.radius * (0.5 + k * 0.3)], life: 0.4, face: 'tube', a: 0.8 });
      q.put('flare', { ...M(), at: [0, 0.4, 0], size: 1.1, life: 0.2, a: down, order: 25 });
      flames(q, M(), [0, 0, 0], 3, { r: 0.5, size: 0.6 });
      q.burst(26, { ...EMBER, at: [0, 0.2, 0], speed: [1.5, 6], up: [0.6, 2] });
      q.rock(5, { at: [0, 0, 0], r: 0.4, speed: 2.4, up: 5 });
      stage.hit(0.35, M().lit);
      q.light([0, 0.8, 0], M().lit, 22, 0.3);
    }));
  }

  // ---------- ภูผาถล่ม: หินทั้งลานลอยไปรวมเป็นก้อนหลอมกลางฟ้า แล้วทุ่มลง ----------
  function gravity(e, s, ry, { at }) {
    const c = M();
    const lift = s.windup / 1000;
    const land = lift + s.hits.at(-1).at / 1000;
    const R = s.hits.at(-1).radius;
    const DROP = 0.24;
    const TOP = 4.7;
    const g = spot(at, ry);
    stage.dim(0.28, land, 4);
    gather(own(e, ry), c, [0, 1.8, 0.1], lift * 0.7, 9);
    g.put('spiral', { ...c, at: [0, 0.05, 0], size: s.pull.radius, life: land, face: 'flat', p: 2.6, a: (k) => 0.6 * Math.min(1, k * 4) * Math.min(1, (1 - k) * 8) });
    // หินผุดจากพื้นรอบวง ลอยวนเข้าหาก้อนกลาง · ถึงผิวก้อนแล้วหายไปเลย ไม่ค้างทับลายลาวา
    const n = core.amount(26);
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.4;
      const far = g.rnd(2.2, 4.4);
      const life = g.rnd(0.7, 1.05);
      const wait = 0.05 + (i / n) * (land - DROP - 1.1);
      const w = g.rnd(0.2, 0.46);
      core.after(wait, () => {
        const begin = g.map(around(far, a, 0.1));
        const rock = core.solid('rock', { mode: 'held', x: begin[0], y: begin[1], z: begin[2], pitch: g.rnd(0, 3), spin: g.rnd(1, 4), w, h: w * 1.4, life, body: EARTH.rockDark, core: LAVA, glow: 0.5, cool: 9 });
        g.burst(5, { ...c, at: around(far, a, 0.1), speed: [0.5, 2] });
        core.follow(life, (t) => {
          const k = Math.min(1, t / life);
          rock.move(...g.map(around(far + (1.15 - far) * k ** 2, a + k * k * 2.6, 0.1 + k ** 1.7 * (TOP - 0.5))));
        });
      });
    }
    // ก้อนหลอมโตขึ้นตามหินที่เข้ามา แล้วตกลงเร่งความเร็ว
    const total = land - lift * 0.35;
    core.after(lift * 0.35, () => {
      const fall = (k) => Math.max(0, (k * total - (total - DROP)) / DROP) ** 2;
      g.put('magma', { ...c, real: true, move: (k) => [0, TOP - fall(k) * (TOP - 0.7), 0], size: (k) => 0.3 + 1.75 * out(inn(0, 0.85, k)), life: total, p: (k) => 0.15 + 0.85 * k, a: (k) => Math.min(1, k * 8), order: 20 });
      g.put('ring', { ...c, at: [0, TOP, 0], size: (k) => 2.9 - k * 0.6, life: total - DROP, face: 'flat', a: (k) => 0.7 * Math.min(1, k * 5) });
      core.every(total - DROP, 0.05, () => g.burst(8, { ...c, at: [0, TOP, 0], ring: [1.8, 3], tall: 0.8, speed: [0, 0.8], g: 0, drag: 0.7, to: [0, TOP, 0], pull: 11, orbit: 16, life: [0.35, 0.7] }));
    });
    core.after(lift, () => {
      g.put('wave', { ...c, at: [0, 0.05, 0], size: s.radius * 1.2, life: 0.5, face: 'flat', a: 0.9 });
      g.light([0, 3, 0], c.lit, 26, land - lift);
    });
    core.after(land - DROP, () => {
      g.line('beam', [0, TOP + 2.5, 0], [0, 0.4, 0], { ...c, w: 1.3, life: 0.35, a: 0.8 });
      stage.dim(0.16, DROP, 18);
    });
    core.after(land, () => {
      boom(g, c, R, { power: 1.4, impact: true, rocks: 34, sparks: 150, crack: 2.6, cells: 6 });
      spikes(at, { n: 13, r: R * 0.8, h: 1.7, w: 0.42, lean: 0.62, life: 1.35, glow: 1.2 });
      spikes(at, { n: 7, r: R * 0.36, h: 1.1, w: 0.36, lean: 0.3, life: 1.1, glow: 1.2 });
      flames(g, c, [0, 0, 0], 16, { r: R * 0.7, size: 1.25, life: 0.75 });
      g.burst(110, { ...EMBER, at: [0, 0.3, 0], speed: [3, 11], up: [0.3, 1.8], life: [0.5, 1.4] });
      star(g, c, [0, 1.4, 0], 3.4);
    });
    core.after(land + 0.2, () => core.every(0.9, 0.13, () => flames(g, c, around(g.rnd(0.4, R * 0.8), g.rnd(0, TAU)), 2, { size: 0.7 })));
  }

  // ---------- วงล้อเพลิง: ค้อนติดไฟหมุนไล่คน แล้วปิดด้วยคลื่นไฟ ----------
  function firewheel(e, s, ry) {
    const c = M();
    const first = s.windup / 1000;
    const spin = ((s.ticks - 1) * s.every) / 1000;
    const end = first + spin;
    const w = world();
    const body = (y) => () => [e.pos.x, e.viewY + y, e.pos.z];
    const show = (k) => Math.min(1, k * 7) * Math.min(1, (1 - k) * 7);
    stage.dim(0.42, end + 0.1);
    // จุดไฟ: เปลวไต่ขึ้นรอบตัว ลมหมุนหดเข้ามา
    w.put('spiral', { ...c, move: body(0.06), size: (k) => 2.6 - k * 0.6, life: first, face: 'flat', p: 2.4, a: (k) => 0.8 * Math.min(1, k * 3) });
    core.every(first, 0.06, (k) => {
      const p = around(1.3 - k * 0.5, k * 11);
      flames(w, c, [e.pos.x + p[0], e.viewY, e.pos.z + p[2]], 1, { r: 0.12, size: 0.5 + k * 0.5 });
    });
    core.after(first, () => {
      w.put('spiral', { ...c, move: body(0.75), size: s.radius + 0.2, life: spin + 0.1, face: 'flat', p: 1.5, a: (k) => 1.15 * show(k), order: 19 });
      w.put('spiral', { ...EMBER, move: body(0.06), size: s.radius * 1.15, life: spin + 0.1, face: 'flat', p: 2.8, a: (k) => 0.8 * show(k) });
      w.put('ring', { ...c, move: body(0.07), size: s.radius + 0.3, life: spin + 0.1, face: 'flat', a: show });
      const TURN = 14;
      core.every(spin, 0.11, (k) => {
        const a = k * spin * TURN;
        w.put('slash', { ...c, move: body(0.85), face: 'arc', size: s.radius + 0.25, life: 0.3, a: 1.15, rot: [0, -a, k * 60 % 2 > 1 ? 0.12 : -0.12], order: 21 });
        stage.hit(0.12, c.lit);
      });
      core.every(spin, 0.035, (k) => {
        const a = k * spin * TURN;
        const p = around(s.radius * 0.95, a);
        flames(w, c, [e.pos.x + p[0], e.viewY + 0.35, e.pos.z + p[2]], 1, { r: 0.1, size: 0.75, life: 0.4 });
        w.burst(4, { ...EMBER, at: [e.pos.x + p[0], e.viewY + 0.8, e.pos.z + p[2]], dir: [-Math.sin(a), 0.4, Math.cos(a)], cone: 0.4, speed: [2, 6] });
      });
      core.every(spin, 0.3, () => w.light([e.pos.x, e.viewY + 1, e.pos.z], c.lit, 26, 0.35));
    });
    core.after(end, () => {
      const g = own(e, ry);
      const R = s.finish.radius;
      boom(g, c, R, { power: 1.2, impact: true, rocks: 20, sparks: 120, crack: 1.9 });
      for (let i = 0; i < 12; i += 1) flames(g, c, around(R * 0.75, (i / 12) * TAU), 1, { r: 0.1, size: 1.25, life: 0.7 });
      slit(g, c, [0, 1, 0], 0.3, 4.4, 0.8, 0.4);
    });
  }
  // ---------- ภูเขาไฟปะทุ: พื้นบวมแดง แล้วลาวาพุ่งสามระลอก ----------
  function eruption(e, s, ry, { at }) {
    if (!at) return;
    const c = M();
    const first = s.windup / 1000;
    const g = spot(at, ry);
    const last = s.hits.length - 1;
    stage.dim(0.55, first + s.hits[last].at / 1000, 5);
    const foot = own(e, ry);
    foot.put('wave', { ...c, at: [0, 0.05, 0.7], size: 1.3, life: 0.45, face: 'flat', a: 0.8 });
    foot.rock(5, { at: [0, 0, 0.7], r: 0.3, speed: 2, up: 3 });
    // หม้อลาวาค่อย ๆ นูนขึ้นตรงที่จะระเบิด
    g.put('magma', { ...c, at: [0, 0.08, 0], face: 'flat', size: (k) => s.radius * (0.25 + 0.6 * out(k)), life: first + 0.1, p: (k) => 0.3 + 0.7 * k, a: (k) => Math.min(1, k * 5), order: 11 });
    core.every(first, 0.08, (k) => {
      flames(g, c, [0, 0, 0], 1, { r: s.radius * 0.5, size: 0.25 + k * 0.4, life: 0.4 });
      g.burst(5, { ...EMBER, at: [0, 0.1, 0], speed: [0.5, 2 + k * 3], up: [0.5, 1.4], spread: s.radius * 0.5 });
    });
    s.hits.forEach((h, i) => core.after(first + h.at / 1000, () => {
      const big = i === last;
      const tall = big ? 3.4 : 1.7 + i * 0.4;
      const a = i * 2.1;
      const x = big ? 0 : Math.cos(a) * 0.55;
      const z = big ? 0 : Math.sin(a) * 0.55;
      boom(g, c, s.radius * (big ? 1 : 0.7), { power: big ? 0.9 : 0.5, rocks: big ? 20 : 9, sparks: big ? 80 : 36, crack: big ? 1.6 : 0.7, cells: 4 });
      g.put('tornado', { ...c, at: [x, 0, z], face: 'funnel', size: (k) => [0.55 + k * 0.5, tall * out(inn(0, 0.3, k)), 0.55 + k * 0.5], life: big ? 0.6 : 0.42, a: (k) => 1.1 * (1 - k), order: 19 });
      for (let n = 0; n < (big ? 5 : 3); n += 1) g.put('flame', { ...c, move: (k) => [x + g.rnd(-0.03, 0.03), 0.5 + n * 0.55 + k * 0.5, z], size: (k) => [(0.75 - n * 0.09) * (1 - k * 0.6), 0.9], life: 0.4 + n * 0.05, a: (k) => Math.min(1, k * 10) * (1 - k), order: 20 });
      g.burst(big ? 70 : 30, { ...EMBER, at: [x, 0.3, z], dir: [0, 1, 0], cone: 0.45, speed: [4, big ? 11 : 8], life: [0.5, 1.1] });
      if (big) spikes(at, { n: 8, r: s.radius * 0.9, h: 0.75, w: 0.24, lean: 0.55, life: 0.9 });
    }));
  }
  return { skill: { thrown, leap, faultline, eruption, gravity, firewheel }, zapWound, groundZaps, hit };
}
