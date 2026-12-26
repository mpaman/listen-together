// คนเถื่อน: พลังดิน · หินคือหินล้วน (ไม่เรืองแสง) ลาวาคือลาวา (เปลือกดำ ข้างในร้อน ทำให้ติดไฟ)
// Man ติ 2026-12-26: ของเดิมเหมือนเอาลูกกลมมาแปะ พื้นเหลือง ไม่รุนแรง → หินทุกก้อนเป็นโมเดลเหลี่ยมจริง มีน้ำหนักและทิศที่มา
import { around, ASH, EMBER, inn, out, pop, STONE, TAU, TINT } from './arts-base.js';
import { EARTH } from './palette.js';

const ms = (x) => x / 1000;
const MAGMA = TINT.magma;

export function earthArts({ core, stage, kit, own, spot, world, boom, flames, dust, LAVA }) {
  const model = (g, ry, kind, o) => stage.models.spawn(kind, { map: g.map, ry, ...o });
  const place = (g, p) => { const [x, , z] = g.map(p); return { x, z }; };
  // แท่งหินแทงขึ้น · hot = ร้อนในร่องแค่ไหน
  const spire = (g, p, { h, w = 0.4, lean = 0.3, a = 0, life = 1, hot = 0, d = w }) => {
    const [x, , z] = g.map(p);
    core.solid('rock', { mode: 'rise', x, y: -0.08, z, a, lean, spin: g.rnd(0, 6), w, d, h, life, body: g.rnd() < 0.5 ? EARTH.rock : EARTH.rockDark, core: LAVA, glow: hot, cool: life });
  };
  // ก้อนลาวาเหลวกระเด็นเป็นวิถีโค้ง ตกแล้วเย็นเป็นหิน
  const spit = (g, p, n, { speed = 3, up = 8, size = 0.13 } = {}) => {
    const [x, y, z] = g.map(p);
    kit.debris(x, z, { n, y, r: 0.15, speed, up, size, body: EARTH.rockDark, hot: LAVA, glow: 1.6, life: 1.3 });
  };

  // ---------- กระโจนถล่ม: ถีบพื้นแตก หินลอยตามตัว ลงแล้วพื้นยุบ คลื่นหินผุดไล่ออกนอกวง ----------
  function leap(e, s, ry, { at }) {
    if (!at) return;
    const land = ms(s.windup);
    const g = own(e, ry);
    stage.dim(0.72, land + 0.1);
    boom(g, STONE, 0.95, { power: 0.45, crack: 0.8, sparks: 10 });
    // หินที่หลุดจากพื้นถูกแรงกระโดดหอบขึ้นไปด้วย
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      const w = g.rnd(0.13, 0.26);
      const rock = core.solid('rock', { mode: 'held', x: e.pos.x, y: 0, z: e.pos.z, pitch: g.rnd(0, 3), spin: g.rnd(2, 6), w, h: w * 1.3, life: land, body: EARTH.rock, core: LAVA, glow: 0 });
      core.follow(land, (t) => { const k = t / land; rock.move(e.pos.x + Math.cos(a + k * 3) * (0.9 - k * 0.3), e.viewY + 0.2 + k * 0.7 + (i % 3) * 0.25, e.pos.z + Math.sin(a + k * 3) * (0.9 - k * 0.3)); });
    }
    core.every(land * 0.8, 0.06, () => dust(world(), [e.pos.x, e.viewY, e.pos.z], 1, { r: 0.2, size: 0.42, out: 0.2, life: 0.5 }));
    core.after(land, () => {
      const p = spot(at, ry);
      boom(p, STONE, s.radius + 0.25, { power: 1.35, crack: ms(s.crack), sparks: 60 });
      for (let i = 0; i < 5; i += 1) spire(p, around(s.radius * 0.8, i * 1.257 + 0.4), { h: p.rnd(0.9, 1.5), w: p.rnd(0.35, 0.5), lean: 0.55, a: ry + Math.PI / 2 - (i * 1.257 + 0.4), life: 1.3 });
    });
    if (!s.quake) return;
    const { wait, inner, outer } = s.quake;
    // คลื่นลูกที่สอง: แผ่นหินผุดไล่จากวงในออกวงนอก เห็นว่าแรงวิ่งไปทางไหน
    core.after(land + ms(wait) - 0.12, () => {
      const p = spot(at, ry);
      for (const [n, r, late] of [[9, inner + 0.35, 0], [13, (inner + outer) / 2, 0.06], [16, outer, 0.13]]) core.after(late, () => {
        for (let i = 0; i < n; i += 1) {
          const a = (i / n) * TAU + r;
          spire(p, around(r, a), { h: p.rnd(0.45, 0.8), w: p.rnd(0.32, 0.55), d: 0.26, lean: 0.75, a: ry + Math.PI / 2 - a, life: p.rnd(0.55, 0.85) });
        }
        dust(p, [0, 0, 0], 7, { r, size: 0.5, out: 0.6, life: 0.6 });
      });
      stage.hit(0.5, STONE.lit);
    });
  }

  // ---------- แผ่นดินผุด: สันหินวิ่งใต้ดินแล้วแทงขึ้นทีละแท่ง แท่งสุดท้ายสูงท่วมหัว ----------
  function faultline(e, s, ry, { points = [] }) {
    const first = ms(s.windup);
    const g = own(e, ry);
    stage.dim(0.74, first + ms(points.length * s.every) + 0.2);
    core.after(first - 0.04, () => boom(spot(place(g, [0, 0, 0.7])), STONE, 0.75, { power: 0.5, crack: 0.8, sparks: 14 }));
    points.forEach((p, i) => core.after(first + ms(i * s.every), () => {
      const q = spot(p, ry);
      const last = i === points.length - 1;
      const tall = (last ? 2.5 : 1.25 + i * 0.25);
      spire(q, [0, 0, -0.1], { h: tall, w: last ? 0.95 : 0.6, d: last ? 0.7 : 0.45, lean: 0.34, a: ry, life: last ? 1.5 : 1.15 });
      for (let n = 0; n < (last ? 7 : 4); n += 1) {
        const a = q.rnd(0, TAU);
        spire(q, around(s.radius * q.rnd(0.45, 0.8), a), { h: tall * q.rnd(0.35, 0.62), w: q.rnd(0.26, 0.42), lean: 0.5, a: ry + Math.PI / 2 - a, life: q.rnd(0.8, 1.15) });
      }
      boom(q, STONE, s.radius * 0.9, { power: last ? 1.1 : 0.55, crack: 1.2, sparks: 18 });
    }));
  }

  // ---------- ภูเขาไฟปะทุ: พื้นปูดขึ้น ร่องเริ่มแดง ควันรั่ว แล้วลาวาระเบิดออกมาสามระลอก ----------
  function eruption(e, s, ry, { at }) {
    if (!at) return;
    const first = ms(s.windup);
    const g = spot(at, ry);
    const last = s.hits.length - 1;
    const end = first + ms(s.hits[last].at);
    stage.dim(0.5, end + 0.2, 5);
    boom(spot(place(own(e, ry), [0, 0, 0.8])), STONE, 0.7, { power: 0.4, crack: 0.7, sparks: 10 });
    // เนินปูด: แผ่นหินรอบปากหลุมค่อย ๆ อ้าออก ในร่องแดงขึ้นเรื่อย ๆ
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU + 0.2;
      core.after(first * (0.1 + (i % 4) * 0.12), () => spire(g, around(s.radius * 0.72, a), { h: g.rnd(0.55, 1.05), w: g.rnd(0.42, 0.62), d: 0.34, lean: 0.62, a: ry + Math.PI / 2 - a, life: end + 0.9, hot: 1 }));
    }
    g.put('lavapool', { ...MAGMA, at: [0, 0.05, 0], face: 'flat', size: s.radius * 0.95, life: end + 0.35, p: (k) => 0.15 + 0.6 * inn(0, first / end, k), a: (k) => Math.min(1, k * 6), order: 9 });
    core.every(first, 0.07, (k) => {
      dust(g, [0, 0, 0], 1, { r: s.radius * 0.4, size: 0.35 + k * 0.4, up: 1.6, out: 0.3, life: 0.9, c: ASH });
      g.burst(3 + k * 8, { ...EMBER, at: [0, 0.1, 0], speed: [0.6, 2 + k * 4], up: [0.8, 1.8], spread: s.radius * 0.4, g: 2 });
    });
    s.hits.forEach((h, i) => core.after(first + ms(h.at), () => {
      const big = i === last;
      const tall = big ? 5.2 : 2.6 + i * 0.7;
      const off = big ? [0, 0, 0] : around(0.5, i * 2.1);
      boom(g, MAGMA, s.radius * (big ? 1.05 : 0.65), { power: big ? 1.2 : 0.55, crack: big ? 1.6 : 0.6, sparks: big ? 110 : 45, impact: false });
      for (let n = 0; n < (big ? 3 : 1); n += 1) g.line('geyser', [off[0] + (n - 1) * 0.12 * n, 0, off[2]], (k) => [off[0] + g.rnd(-0.02, 0.02) + (n - 1) * 0.5 * n, tall * (1 - n * 0.22) * out(inn(0, 0.3, k)), off[2]], { ...MAGMA, w: (big ? 0.95 : 0.55) - n * 0.15, life: big ? 0.85 : 0.5, a: 1, order: 20 });
      spit(g, [off[0], 0.6, off[2]], big ? 20 : 9, { speed: big ? 3.6 : 2.4, up: big ? 9.5 : 7, size: big ? 0.17 : 0.12 });
      flames(g, MAGMA, off, big ? 10 : 4, { r: s.radius * 0.6, size: big ? 1.1 : 0.7, life: 0.6 });
      dust(g, [0, big ? 1.6 : 0.8, 0], big ? 12 : 5, { r: 0.6, size: big ? 1.1 : 0.7, up: big ? 3.4 : 1.8, out: 0.9, life: big ? 1.6 : 1, c: ASH });
    }));
  }
  // แอ่งลาวาที่ค้างบนพื้น (server เผาคนที่ยืนแช่)
  function lava({ at, radius, ms: until }) {
    const g = spot(at);
    const life = ms(until);
    g.put('lavapool', { ...MAGMA, real: true, at: [0, 0.045, 0], face: 'flat', size: radius * 1.2, life, p: (k) => 0.86 * pop(inn(0, 0.12, k)) - 0.3 * inn(0.85, 1, k), a: (k) => Math.min(1, (1 - k) * 9), order: 9 });
    for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU + g.rnd(0, 0.4); spire(g, around(radius * 1.02, a), { h: g.rnd(0.18, 0.36), w: g.rnd(0.2, 0.34), lean: 0.7, a: Math.PI / 2 - a, life: life * g.rnd(0.9, 1), hot: 0.9 }); }
    core.every(life - 0.4, 0.16, () => {
      const p = around(radius * 0.8 * Math.sqrt(g.rnd(0, 1)), g.rnd(0, TAU), 0.05);
      flames(g, MAGMA, p, 1, { r: 0.15, size: 0.6 });
      if (g.rnd() < 0.35) spit(g, p, 2, { speed: 0.6, up: 3.2, size: 0.07 });
      g.burst(3, { ...EMBER, at: p, speed: [0.3, 1.4], up: [0.8, 1.8], g: -0.5, life: [0.5, 1.1] });
    });
    core.every(life - 0.5, 0.3, () => dust(g, [0, 0.2, 0], 1, { r: radius * 0.5, size: 0.5, up: 1.5, out: 0.2, life: 1.1, c: ASH }));
  }

  // ---------- ภูผาถล่ม: หินทั้งลานหลุดลอยไปต่อกันเป็นภูเขา ร่องร้อนขึ้นตามแรงอัด แล้วทุ่มลงมาทั้งลูก ----------
  function gravity(e, s, ry, { at }) {
    if (!at) return;
    const lift = ms(s.windup);
    const land = lift + ms(s.hits.at(-1).at);
    const R = s.hits.at(-1).radius;
    const DROP = 0.26;
    const TOP = 5.3;
    const g = spot(at, ry);
    stage.dim(0.34, land, 4);
    boom(own(e, ry), STONE, 1.1, { power: 0.5, crack: 1, sparks: 12 });
    // พื้นรอบวงหลุดเป็นก้อนลอยขึ้นไปเกาะกัน
    const n = core.amount(30);
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.4;
      const far = g.rnd(2, 4.6);
      const life = g.rnd(0.7, 1.05);
      const w = g.rnd(0.2, 0.52);
      core.after(0.04 + (i / n) * (land - DROP - 1.15), () => {
        const [x, y, z] = g.map(around(far, a, 0.1));
        const rock = core.solid('rock', { mode: 'held', x, y, z, pitch: g.rnd(0, 3), spin: g.rnd(1, 4), w, h: w * 1.3, life, body: i % 2 ? EARTH.rock : EARTH.rockDark, core: LAVA, glow: 0.15, cool: 9 });
        if (i % 2) dust(g, around(far, a), 1, { r: 0.1, size: 0.4, out: 0.3, life: 0.6 });
        core.follow(life, (t) => {
          const k = Math.min(1, t / life);
          rock.move(...g.map(around(far + (1.1 - far) * k ** 2, a + k * k * 2.2, 0.1 + k ** 1.7 * (TOP - 0.3))));
        });
      });
    }
    g.put('spiral', { ...ASH, c1: [0.4, 0.36, 0.33], c2: [0.7, 0.62, 0.55], at: [0, 0.06, 0], size: s.pull.radius, life: land, face: 'flat', p: 2.6, a: (k) => 0.3 * Math.min(1, k * 4) * Math.min(1, (1 - k) * 8) });
    const born = lift * 0.3;
    const total = land - born;
    const stay = 1.15; // ภูเขาปักค้างให้เห็นก่อนแตก
    const life = total + stay;
    const t2 = (k) => k * life;
    const fall = (t) => inn(total - DROP, total, t) ** 2.2;
    core.after(born, () => {
      model(g, ry, 'crag', { c: MAGMA, life, seed: 2, turn: (k) => 1.1 * (1 - inn(0, total - DROP, t2(k))) * 1.6, tip: (k) => [0.25 * Math.sin(t2(k) * 2) * (1 - fall(t2(k))), 0, 0.18],
        at: (k) => { const t = t2(k); return [Math.sin(t * 47) * 0.03 * inn(total - 0.6, total - DROP, t) * (1 - fall(t)), TOP + 0.35 * inn(total - 0.6, total - DROP, t) - fall(t) * (TOP - 0.55), 0]; },
        size: (k) => { const q = 0.25 + 1.75 * out(inn(0, total * 0.72, t2(k))); return [q * 1.12, q, q]; }, heat: (k) => 0.05 + 0.26 * inn(total * 0.35, total, t2(k)) + 0.1 * inn(total, total + 0.12, t2(k)), melt: (k) => inn(total + stay * 0.55, life, t2(k)) });
    });
    core.every(land - born - DROP, 0.09, () => { const p = around(g.rnd(0.6, 1.9), g.rnd(0, TAU), TOP - 1.2); kit.debris(...((q) => [q[0], q[2]])(g.map(p)), { n: 2, y: p[1], r: 0.1, speed: 0.4, up: 0.2, size: 0.07, body: EARTH.rockDark, life: 0.9 }); });
    core.after(land - DROP, () => {
      stage.dim(0.2, DROP, 18);
      core.every(DROP, 0.02, () => dust(g, [0, TOP - 0.5, 0], 2, { r: 1.5, size: 0.8, up: 1.4, out: 0.4, life: 0.6, c: ASH }));
    });
    core.after(land, () => {
      boom(g, MAGMA, R, { power: 2, impact: true, sparks: 170, crack: 2.8 });
      for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU; spire(g, around(R * 0.78, a), { h: g.rnd(1.3, 2.4), w: g.rnd(0.5, 0.8), lean: 0.72, a: ry + Math.PI / 2 - a, life: 1.6, hot: 0.8 }); }
      dust(g, [0, 0, 0], 16, { r: R, size: 1.2, up: 1.4, out: 2.2, life: 1.4 });
      spit(g, [0, 1, 0], 22, { speed: 5, up: 8.5, size: 0.16 });
      flames(g, MAGMA, [0, 0, 0], 10, { r: R * 0.6, size: 1, life: 0.7 });
    });
    core.after(land + stay * 0.55, () => { boom(g, MAGMA, R * 0.6, { power: 0.7, crack: 0.8, sparks: 40 }); });
  }

  return { skill: { leap, faultline, eruption, gravity }, steps: { lava } };
}
