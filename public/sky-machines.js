// ส่วนที่ขยับของด่าน: ทุกชิ้นอ่านตำแหน่งจากสูตรเดียวกับฟิสิกส์ (sky-land.js, sky-trials.js) จึงโดนเมื่อเห็นว่าโดนเท่านั้น
import { BEAT, beatOf, bridges, fanOf, fans, islands, posOf, SAVES } from './sky-land.js';
import { ARM, armAngle, gateOf, gustOf, PRESS, pressOf, PENDULUM, pendulums, shutters, springs, swingOf } from './sky-trials.js';
import { createPool, HUE, TAU } from './sky-kit.js';

const SEEN = 8; // มองข้ามแกนหอไปเห็นแท่นอีกด้านได้
const windy = bridges.find(b => b.wind);
const byKind = kind => islands.flatMap((p, i) => (p.kind === kind ? [i] : []));
const KIND = Object.fromEntries(['glider', 'record', 'feather', 'beat', 'belt', 'press'].map(k => [k, byKind(k)]));

export function buildMachines(scene, look) {
  const pool = createPool(scene, {
    'disc|wood': 60, 'disc|metal': 80, 'disc|glow': 40, 'hoop|metal': 60, 'hoop|glow': 60, 'rod|wood': 60, 'rod|metal': 60,
    'box|wood': 120, 'box|metal': 40, 'box|glow': 200, 'ball|metal': 30, 'ball|glow': 12, 'feather|feather': 240, 'sail|cloth': 108, 'cone|metal': 30,
  }, look);
  const { put } = pool;

  function glider(i, t, time) {
    const p = posOf(i, t), { r } = p;
    put('disc', 'wood', HUE.oak, [p.x, p.y - 0.07, p.z], [r, 0.14, r]);
    put('hoop', 'metal', HUE.brass, [p.x, p.y - 0.07, p.z], [r, r, 1.6], [Math.PI / 2]);
    put('disc', 'metal', HUE.copper, [p.x, p.y - 0.3, p.z], [r * 0.6, 0.34, r * 0.6]);
    put('cone', 'metal', HUE.brass, [p.x, p.y - 0.72, p.z], [r * 0.5, 0.5, r * 0.5], [Math.PI]);
    const flap = Math.sin(time * 2.6 + i) * 0.32;
    for (const s of [-1, 1]) {
      // ปีกผ้าใบอยู่ต่ำกว่าพื้นเสมอ ไม่บังจุดลง
      for (const [k, len] of [[-0.5, 1.7], [0.02, 2], [0.5, 1.6]]) {
        put('sail', 'cloth', k ? HUE.sail : HUE.teal, [p.x + s * r * 0.5, p.y - 0.3, p.z + k * r], [len, 0.95, 1],
          [Math.PI / 2, s < 0 ? Math.PI : 0, -0.22 - flap * 0.6 - 0.1]);
      }
    }
    const [sx, sy, sz] = islands[i].sway; // ลูกศรบอกแนวที่จะเลื่อน
    if (!sy) for (const s of [-1, 1]) put('box', 'glow', HUE.glow, [p.x + (sx ? s * r * 0.7 : 0), p.y + 0.012, p.z + (sz ? s * r * 0.7 : 0)], sx ? [0.07, 0.02, 0.5] : [0.5, 0.02, 0.07]);
    else for (const a of [0, 1, 2, 3]) put('disc', 'glow', HUE.glow, [p.x + Math.sin(a * TAU / 4) * r * 0.8, p.y + 0.012, p.z + Math.cos(a * TAU / 4) * r * 0.8], [0.07, 0.02, 0.07]);
  }

  function record(i, t, near) {
    const p = islands[i], turn = -p.spin * t / 1000;
    put('disc', 'metal', HUE.night, [p.x, p.y - 0.06, p.z], [p.r, 0.12, p.r]);
    for (const k of [0.93, 0.8, 0.67, 0.54]) put('hoop', 'metal', 0x4a4d5c, [p.x, p.y - 0.012, p.z], [p.r * k, p.r * k, 0.4], [Math.PI / 2]);
    put('disc', 'wood', HUE.rust, [p.x, p.y + 0.003, p.z], [p.r * 0.4, 0.012, p.r * 0.4]);
    put('hoop', 'metal', HUE.brass, [p.x, p.y + 0.008, p.z], [p.r * 0.4, p.r * 0.4, 0.4], [Math.PI / 2]);
    // ขีดสะท้อนแสงบนแผ่นหมุนตามจริง คนจึงรู้ว่าพื้นกำลังพาไปทางไหน
    for (const a of [0, 2.1, 4.2]) put('box', 'metal', 0x777b8c, [p.x + Math.cos(turn + a) * p.r * 0.72, p.y + 0.002, p.z - Math.sin(turn + a) * p.r * 0.72], [p.r * 0.36, 0.008, 0.05], [0, turn + a]);
    put('disc', 'metal', HUE.brass, [p.x, p.y + 0.24, p.z], [0.2, 0.48, 0.2]);
    put('ball', 'metal', HUE.copper, [p.x, p.y + 0.5, p.z], [0.23, 0.16, 0.23]);
    for (let n = 0; n < p.arms; n += 1) {
      const a = armAngle(p, t) + n * TAU / p.arms, len = p.r - 0.1;
      const at = k => [p.x + Math.cos(a) * k, p.y + ARM.height / 2 + 0.03, p.z + Math.sin(a) * k];
      put('box', 'metal', near ? HUE.red : HUE.copper, at(len / 2), [len, ARM.height * 0.62, ARM.half * 2], [0, -a]);
      put('box', 'glow', HUE.glow, [at(len / 2)[0], p.y + ARM.height * 0.9, at(len / 2)[2]], [len * 0.96, 0.03, 0.05], [0, -a]);
      put('cone', 'metal', HUE.brass, at(len - 0.05), [0.14, 0.26, 0.14], [Math.PI]);
    }
  }

  function feather(i, trial, time) {
    const p = islands[i], here = trial.index === i, k = here ? Math.min(1, trial.age / p.fall) : 0;
    const gone = trial.index > i || k >= 1;
    if (gone && !(here && trial.age < p.fall + 1200)) return;
    const drop = k >= 1 ? (trial.age - p.fall) / 1000 : 0;
    const shake = k > 0.55 ? (k - 0.55) * 0.09 : 0;
    const count = 12;
    for (let n = 0; n < count; n += 1) {
      const a = n * TAU / count, loose = Math.sin(time * 47 + n * 9) * shake;
      const fall = drop ? drop * drop * (3 + n % 4) : 0;
      put('feather', 'feather', n % 2 ? 0xfff4dc : k > 0.6 ? 0xe9785a : 0x8fd3cd,
        [p.x + Math.sin(a) * 0.05, p.y - 0.045 - fall + loose - (n % 2) * 0.014, p.z + Math.cos(a) * 0.05],
        [1.5, 1, p.r * 1.03], [drop * (1 + n % 3), a + drop * 2, loose * 4]);
    }
    if (drop) return;
    put('disc', 'metal', HUE.brass, [p.x, p.y - 0.12, p.z], [0.24, 0.2, 0.24]);
    // วงไฟหดเข้ากลางเท่าเวลาที่เหลือ
    const ring = p.r * (0.86 - 0.7 * k);
    put('hoop', 'glow', k > 0.6 ? HUE.red : HUE.glow, [p.x, p.y + 0.02, p.z], [ring, ring, 0.35], [Math.PI / 2]);
  }

  function beat(i, t) {
    const p = islands[i], s = beatOf(i, t);
    const blink = s.on && s.left < 480 && Math.floor(s.left / 120) % 2 === 0;
    const color = blink ? HUE.red : p.phase ? HUE.teal : HUE.rust;
    // ตอนหายยังเห็นวงโครง บอกว่าแท่นจะกลับมาตรงไหน และวงแคบลงเมื่อใกล้มา
    put('hoop', 'glow', s.on ? HUE.glow : 0xb9a9d8, [p.x, p.y - 0.02, p.z], [p.r, p.r, s.on ? 0.8 : 0.3], [Math.PI / 2]);
    if (s.on) {
      put('disc', 'wood', color, [p.x, p.y - 0.08, p.z], [p.r * 0.97, 0.16, p.r * 0.97]);
      put('disc', 'metal', HUE.brass, [p.x, p.y - 0.2, p.z], [p.r * 0.7, 0.1, p.r * 0.7]);
      for (const k of [0.62, 0.34]) put('hoop', 'glow', HUE.glow, [p.x, p.y + 0.005, p.z], [p.r * k, p.r * k, 0.25], [Math.PI / 2]);
    } else {
      const k = 1 - s.left / (BEAT.period - BEAT.on);
      put('hoop', 'glow', p.phase ? HUE.teal : HUE.rust, [p.x, p.y - 0.02, p.z], [p.r * k, p.r * k, 0.4], [Math.PI / 2]);
    }
  }

  // สายพาน: แผ่นไม้ไหลจริงด้วยความเร็วเดียวกับที่พาคนไป มีลูกศรสว่างบอกทาง
  function belt(i, t) {
    const p = islands[i], [vx, vz] = p.belt, v = Math.hypot(vx, vz), ux = vx / v, uz = vz / v, yaw = Math.atan2(ux, uz);
    const gap = 0.24, n = Math.floor(p.r * 2 / gap), slide = (t / 1000 * v) % (gap * 2);
    for (let k = -2; k < n; k += 1) {
      const u = -p.r + 0.1 + k * gap + slide;
      if (Math.abs(u) > p.r - 0.08) continue;
      const w = Math.sqrt(p.r * p.r - u * u) * 1.94;
      put('box', 'wood', k % 2 ? HUE.walnut : 0x9a6a42, [p.x + ux * u, p.y - 0.03, p.z + uz * u], [w, 0.06, gap * 0.86], [0, yaw]);
    }
    for (let k = 0; k < 3; k += 1) {
      const u = ((t / 1000 * v + k * 0.8) % 2.4) - 1.2;
      if (Math.abs(u) > p.r - 0.35) continue;
      for (const s of [-1, 1]) put('box', 'glow', HUE.glow, [p.x + ux * u + uz * s * 0.13, p.y + 0.012, p.z + uz * u - ux * s * 0.13], [0.36, 0.02, 0.07], [0, yaw + s * 0.7]);
    }
    for (const s of [-1, 1]) for (const k of [-0.5, 0, 0.5]) put('disc', 'metal', HUE.brass, [p.x + ux * k * p.r + uz * s * p.r * 0.7, p.y - 0.32, p.z + uz * k * p.r - ux * s * p.r * 0.7], [0.17, 0.12, 0.17], [0, yaw + t / 1000 * v * 3, Math.PI / 2]);
  }

  // เครื่องตอก: วงแดงบนพื้น = เขตที่โดนทุบ ขยายเต็มเมื่อใกล้ทุบ
  function press(i, t) {
    const p = islands[i], s = pressOf(p, t), shake = s.warn ? Math.sin(t * 0.09) * 0.025 : 0, y = p.y + s.height, r = p.r * PRESS.reach;
    put('disc', 'metal', HUE.iron, [p.x + shake, y + 0.2, p.z], [r, 0.4, r]);
    put('hoop', 'metal', HUE.brass, [p.x + shake, y + 0.06, p.z], [r, r, 1.6], [Math.PI / 2]);
    put('disc', 'metal', HUE.copper, [p.x + shake, y + 0.52, p.z], [r * 0.6, 0.26, r * 0.6]);
    const top = p.y + PRESS.up + 1.15;
    put('rod', 'metal', HUE.brass, [p.x + shake, (y + 0.6 + top) / 2, p.z], [0.11, Math.max(0.1, top - y - 0.6), 0.11]);
    const danger = s.warn || s.height < PRESS.up, k = danger ? 1 : Math.max(0.12, 1 - s.left / (p.period * 0.6));
    put('hoop', 'glow', danger ? HUE.red : HUE.glow, [p.x, p.y + 0.016, p.z], [r, r, danger ? 0.9 : 0.4], [Math.PI / 2]);
    put('hoop', 'glow', danger ? HUE.red : HUE.rust, [p.x, p.y + 0.014, p.z], [r * k, r * k, 0.5], [Math.PI / 2]);
    if (s.height > 0.02 || s.left) return;
    for (let n = 0; n < 10; n += 1) put('box', 'glow', 0xffe2a8, [p.x + Math.sin(n * 0.63) * r * 1.12, p.y + 0.06, p.z + Math.cos(n * 0.63) * r * 1.12], [0.05, 0.05, 0.26], [0, n * 0.63]);
  }

  // ธงจุดเซฟ: ชักขึ้นและติดไฟเมื่อไปถึง จะได้รู้ว่าตกแล้วกลับมาตรงไหน
  function saves(index, time) {
    for (const i of SAVES) {
      if (i < index - 6 || i > index + SEEN) continue;
      const p = islands[i], on = index >= i, up = on ? 1.5 : .55;
      const a = Math.atan2(p.x,p.z) + .62;
      const x = p.x + Math.sin(a)*p.r*.92, z = p.z + Math.cos(a)*p.r*.92;
      put('rod', 'metal', HUE.brass, [x, p.y + 0.95, z], [0.028, 1.9, 0.028]);
      put('ball', on ? 'glow' : 'metal', on ? HUE.mint : HUE.iron, [x, p.y + 1.95, z], [0.08]);
      put('sail', 'cloth', on ? HUE.teal : 0x8b8494, [x, p.y + up, z], [0.66, 0.44, 1.6], [0, Math.sin(time * 2.4 + i) * 0.3 - 0.4, 0]);
    }
  }

  function swing(t) {
    for (const p of pendulums) {
      const a = swingOf(p, t), { ux, uz } = p.bridge, yaw = Math.atan2(ux, uz);
      const at = k => [p.x + Math.sin(a) * uz * k, p.pivot - Math.cos(a) * k, p.z - Math.sin(a) * ux * k];
      put('rod', 'metal', HUE.brass, at((PENDULUM.length - 0.2) / 2), [0.045, PENDULUM.length - 0.2, 0.045], [0, yaw, a]);
      put('ball', 'metal', HUE.copper, at(PENDULUM.length), [PENDULUM.ball]);
      put('hoop', 'metal', HUE.brass, at(PENDULUM.length), [PENDULUM.ball * 1.02, PENDULUM.ball * 1.02, 1.4], [Math.PI / 2, yaw, a]);
      put('cone', 'metal', HUE.brass, at(PENDULUM.length + PENDULUM.ball), [0.12, 0.2, 0.12], [Math.PI, yaw, 0]);
    }
  }

  function blow(f, t, time) {
    const s = fanOf(f, t), y = f.bottom;
    const speed = s.on ? 9 : 1.2, soon = !s.on && s.left < 700;
    for (let n = 0; n < 5; n += 1) put('sail', 'cloth', n % 2 ? HUE.sail : HUE.rust, [f.x, y, f.z], [f.r * 0.92, f.r * 0.62, 1], [Math.PI / 2 - 0.35, time * speed + n * TAU / 5, 0]);
    put('ball', 'metal', HUE.brass, [f.x, y, f.z], [0.26]);
    put('hoop', 'glow', s.on ? HUE.mint : soon ? HUE.glow : 0x8a7fae, [f.x, y + 0.24, f.z], [f.r, f.r, 0.8], [Math.PI / 2]);
    if (!s.on) return;
    const h = f.top - y;
    for (let n = 0; n < 16; n += 1) {
      const u = (time * 0.75 + n * 0.381) % 1, a = n * 2.4 + u * 1.2, r = f.r * (0.45 + 0.5 * ((n * 0.37) % 1));
      put('box', 'glow', 0xe9fffb, [f.x + Math.sin(a) * r, y + 0.3 + u * (h - 0.3), f.z + Math.cos(a) * r], [0.022, 0.7 * Math.sin(u * Math.PI) + 0.02, 0.022]);
    }
    for (let n = 0; n < 3; n += 1) { // ขนนกปลิวขึ้น บอกทิศและเพดานลม
      const u = (time * 0.4 + n / 3) % 1, a = n * 2 + time;
      put('feather', 'feather', 0xffffff, [f.x + Math.sin(a) * f.r * 0.5, y + 0.4 + u * (h - 0.6), f.z + Math.cos(a) * f.r * 0.5], [0.9, 0.9, 0.42], [Math.sin(time * 3 + n), a, 0.4]);
    }
  }

  function gust(t, time) {
    const g = gustOf(t), { a, ux, uz, len } = windy;
    const right = [-uz, ux], blowing = g.side * g.force;
    for (let n = 0; n < 4; n += 1) {
      const s = a.r + 0.8 + n * (len - a.r - windy.b.r - 1.6) / 3;
      const side = n % 2 ? 1 : -1, x = a.x + ux * s + right[0] * side * 0.95, z = a.z + uz * s + right[1] * side * 0.95;
      // ถุงลม: ห้อยเมื่อลมนิ่ง ยกขึ้นตามแรงและทิศจริง เริ่มกระตุกก่อนลมมา
      const lift = Math.min(1, g.force + (g.left < 500 && !g.force ? 0.25 : 0));
      const yaw = Math.atan2(-right[1] * g.side, right[0] * g.side);
      put('sail', 'cloth', n % 2 ? HUE.rust : HUE.teal, [x, a.y + 1.72, z], [0.95, 0.42, 1.6], [0, yaw, -1.45 + lift * 1.4 + Math.sin(time * 9 + n) * 0.09]);
    }
    if (!g.force) return;
    for (let n = 0; n < 14; n += 1) {
      const u = (time * 1.5 + n * 0.271) % 1, s = a.r + ((n * 0.618) % 1) * (len - a.r - windy.b.r), k = (u - 0.5) * 6 * Math.sign(blowing);
      put('box', 'glow', 0xf3fbff, [a.x + ux * s + right[0] * k, a.y + 0.25 + (n % 5) * 0.3, a.z + uz * s + right[1] * k], [0.9 * Math.sin(u * Math.PI) + 0.02, 0.02, 0.02], [0, Math.atan2(-right[1], right[0])]);
    }
  }

  function gates(t) {
    for (const g of shutters) {
      const s = gateOf(g, t), open = s.locked ? 0.33 : 0.98, soon = !s.locked && s.left < 500;
      for (const side of [-1, 1]) {
        for (const k of [-1, 0, 1]) put('box', 'wood', s.locked ? HUE.rust : HUE.teal, [g.x + side * open, g.y + 0.2 + k * 0.17, g.z + 0.16], [0.64, 0.13, 0.07], [0.35]);
        put('box', 'glow', s.locked || soon ? HUE.red : HUE.mint, [g.x + side * 0.76, g.y + 0.2, g.z + 0.25], [0.07, 1.1 * s.left / (s.locked ? g.period - g.open : g.open) + 0.02, 0.05]);
      }
    }
  }

  function drums(trial, time) {
    for (const i of springs) {
      const p = islands[i], bounce = trial.index === i ? Math.sin(time * 10) * 0.012 : 0;
      for (const [k, c] of [[0.86, HUE.glow], [0.52, HUE.mint]]) put('hoop', 'glow', c, [p.x, p.y + 0.02 + bounce, p.z], [p.r * k, p.r * k, 0.3], [Math.PI / 2]);
      const next = islands[i+1], a = Math.atan2(next.x-p.x,next.z-p.z);
      const x = p.x + Math.sin(a)*(p.r+.25), z = p.z + Math.cos(a)*(p.r+.25);
      for (const n of [0, 1, 2]) put('box', 'glow', HUE.mint, [x, p.y + .3 + n*.28 + (time*.5 % .28), z], [.5-n*.1,.05,.05],[0,a]);
    }
  }

  // ใบพัดเล็กใต้แท่นไม้ เป็นเหตุผลที่แท่นลอยอยู่ได้
  function rotors(from, to, time) {
    for (let i = from; i <= to; i += 1) {
      const p = islands[i];
      if (p.kind !== 'deck' && p.kind !== 'drum') continue;
      for (let n = 0; n < 3; n += 1) put('sail', 'cloth', HUE.sail, [p.x, p.y - 1.5, p.z], [p.r * 0.85, 0.34, 1], [Math.PI / 2 - 0.3, time * 7 + n * TAU / 3 + i, 0]);
    }
  }

  return function update(trial, time) {
    const { index, elapsed: t } = trial;
    const near = i => Math.abs(i - index) <= SEEN;
    pool.begin();
    KIND.glider.filter(near).forEach(i => glider(i, t, time));
    KIND.record.filter(near).forEach(i => record(i, t, i === index || i === index + 1));
    KIND.feather.filter(near).forEach(i => feather(i, trial, time));
    KIND.beat.filter(near).forEach(i => beat(i, t));
    KIND.belt.filter(near).forEach(i => belt(i, t));
    KIND.press.filter(near).forEach(i => press(i, t));
    saves(index, time);
    if (near(pendulums[0].index)) swing(t);
    fans.filter(f => near(f.index)).forEach(f => blow(f, t, time));
    if (near(windy.index)) gust(t, time);
    if (near(shutters[0].index)) gates(t);
    if (springs.some(near)) drums(trial, time);
    rotors(Math.max(0, index - SEEN), Math.min(islands.length - 1, index + SEEN), time);
    pool.end();
  };
}
