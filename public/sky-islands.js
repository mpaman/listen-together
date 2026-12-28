// ฉากด่าน "โรงช่างปีกเหนือเมฆ": เกาะหินมีสวนเป็นจุดพัก แท่นไม้ลอยด้วยใบพัด และโต๊ะช่างกับโครงปีกค้างงานอยู่ตามทาง
// ของที่วางบนแท่นอยู่ริมขอบด้านข้างหรือด้านหลังเท่านั้น แนวกระโดดกลางแท่นต้องโล่ง
import * as T from 'three';
import { bridges, climbs, CORE_RADIUS, fans, islands, SAVES, skyLand } from './sky-land.js';
import { PENDULUM, pendulums, PRESS, shutters } from './sky-trials.js';
import { cascade, cascadeMaterial, cloudSea, eveningEnv, flowerMaterial, glow, sunset } from './sky-atmosphere.js';
import { createKit, HUE, shapes, TAU } from './sky-kit.js';
import { workshop } from './sky-props.js';
import { createSpectacle, finishCamera } from './sky-spectacle.js';
import { buildMachines } from './sky-machines.js';

const FLAT = [Math.PI / 2, 0, 0];
const summit = islands.at(-1);

function lights(scene) {
  const sun = new T.DirectionalLight(0xffd9a0, 3);
  // ฉากนิ่งจึงวาดเงาใหม่เฉพาะตอนเข้าช่วงใหม่ของด่าน ไม่ต้องวาดทุกเฟรม
  sun.castShadow = true;
  sun.shadow.autoUpdate = false;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, bottom: -20, top: 20, near: 1, far: 80 });
  scene.add(sun, sun.target, new T.HemisphereLight(0xfff1f6, 0xa79fd8, 1.75));
  let section = -1;
  return function follow(index) {
    const n = SAVES.findLastIndex(s => s <= index);
    if (n === section) return;
    section = n;
    const a = islands[SAVES[n]], b = islands[SAVES[n + 1] ?? islands.length - 1];
    sun.target.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    sun.position.copy(sun.target.position).add(new T.Vector3(-22, 27, 14));
    sun.target.updateMatrixWorld();
    sun.shadow.needsUpdate = true;
  };
}

function scenery(kit, rand, env) {
  const { add, beam } = kit;
  const { lantern, wings, bench, crate } = workshop(kit);
  const ringOf = (n, r, fn, start = 0) => {
    for (let i = 0; i < n; i += 1) {
      const a = start + i * TAU / n;
      fn(Math.sin(a) * r, Math.cos(a) * r, a, i);
    }
  };

  function rockIsland({ x, y, z, r }) {
    add('cone', 'rock', HUE.rockDark, [x, y - r * 1.15 - 0.1, z], [r * 0.92, r * 2.1, r * 0.92], [Math.PI]);
    ringOf(13, r * 0.7, (dx, dz, a, i) => {
      const k = 0.3 + rand() * 0.25;
      add('rock', 'rock', [HUE.rock, HUE.rockWarm, HUE.rockDark][i % 3], [x + dx, y - 0.24 - r * k, z + dz], [r * 0.33, r * k, r * 0.31], [0, a]);
      if (i % 2) add('shard', 'rock', HUE.rockDark, [x + dx * 0.72, y - r * 1.15, z + dz * 0.72], [r * 0.22, r * 1.1, r * 0.2], [Math.PI, a]);
    });
    add('disc', 'rock', HUE.rockWarm, [x, y - 0.16, z], [r, 0.28, r]);
    add('disc', 'grass', HUE.grass, [x, y - 0.035, z], [r * 0.985, 0.07, r * 0.985]);
    ringOf(Math.round(r * 9), r * 0.99, (dx, dz, a, i) => {
      add('rock', 'rock', i % 2 ? HUE.rock : HUE.rockWarm, [x + dx, y - 0.07, z + dz], [0.17, 0.1 + (i % 3) * 0.012, 0.13], [0, a]);
      if (i % 3 === 0) for (let j = 0; j < 3 + i % 4; j += 1) add('ball', 'leaf', j % 2 ? HUE.moss : 0x5e9c4c, [x + dx * 1.03, y - 0.16 - j * 0.17, z + dz * 1.03], [0.13 - j * 0.015, 0.14, 0.1]);
    });
  }

  // หญ้าและดอกไม้ล้อมขอบ เว้นช่องหน้า-หลังให้เห็นทางมาและทางไป
  function meadow({ x, y, z, r }) {
    for (let i = 0; i < r * 34; i += 1) {
      const a = rand() * TAU, k = r * (0.62 + rand() * 0.3);
      if (Math.abs(Math.sin(a)) < 0.55) continue;
      const px = x + Math.sin(a) * k, pz = z + Math.cos(a) * k, h = 0.1 + rand() * 0.14;
      for (const t of [-0.35, 0.1, 0.45]) add('shard', 'leaf', i % 3 ? 0x6ea544 : 0x9cc25a, [px + t * 0.12, y + h * 0.45, pz], [0.022, h, 0.022], [t * 0.5, a, t]);
      if (i % 5 === 0) add('flowers', 'petal', [0xffffff, 0xffe2a8, 0xffc3b0][i % 3], [px, y + h + 0.04, pz], [0.24, 0.2, 1]);
    }
  }

  function ringPath({ x, y, z, r }) {
    ringOf(8, r * 0.4, (dx, dz, a, i) => add('disc', 'rock', i % 2 ? 0xcdbfae : 0xb9aa9c, [x + dx, y + 0.002, z + dz], [r * 0.15, 0.03, r * 0.12], [0, a]));
    add('disc', 'rock', 0xd9cbb6, [x, y + 0.004, z], [r * 0.2, 0.03, r * 0.2]);
  }

  function deck({ x, y, z, r }) {
    add('disc', 'wood', HUE.oak, [x, y - 0.06, z], [r * 0.97, 0.12, r * 0.97]);
    for (let k = -3; k <= 3; k += 1) { // ร่องไม้กระดาน
      const w = Math.sqrt(1 - (k / 4) ** 2) * r * 1.86;
      add('box', 'wood', k % 2 ? 0xa87443 : 0xc8935c, [x, y - 0.008, z + k * r * 0.245], [w, 0.02, r * 0.225]);
    }
    add('hoop', 'metal', HUE.brass, [x, y - 0.06, z], [r, r, 1.5], FLAT);
    ringOf(8, r, (dx, dz) => add('ball', 'metal', HUE.brass, [x + dx, y - 0.02, z + dz], [0.05]));
    ringOf(6, r * 0.9, (dx, dz) => beam([x + dx, y - 0.12, z + dz], [x + dx * 0.16, y - 1.15, z + dz * 0.16], 0.045, HUE.walnut));
    add('disc', 'metal', HUE.copper, [x, y - 1.12, z], [r * 0.24, 0.3, r * 0.24]);
    add('rod', 'metal', HUE.brass, [x, y - 1.42, z], [0.05, 0.4, 0.05]);
  }

  // โครงใต้แท่นเหล็กของโรงประกอบ: ขอบหมุด คานกากบาท และเฟืองขับ
  function chassis({ x, y, z, r }) {
    add('disc', 'metal', HUE.iron, [x, y - 0.17, z], [r * 0.985, 0.2, r * 0.985]);
    add('hoop', 'metal', HUE.brass, [x, y - 0.05, z], [r, r, 1.7], FLAT);
    ringOf(12, r, (dx, dz) => add('ball', 'metal', HUE.copper, [x + dx, y - 0.15, z + dz], [0.055]));
    for (const a of [0.785, -0.785]) add('box', 'metal', HUE.iron, [x, y - 0.36, z], [r * 1.7, 0.16, 0.16], [0, a]);
    gear(x, y - 0.62, z, r * 0.52, FLAT, HUE.copper);
    add('cone', 'metal', HUE.brass, [x, y - 1.1, z], [r * 0.3, 0.75, r * 0.3], [Math.PI]);
  }
  function gear(x, y, z, r, turn, color) {
    const q = new T.Quaternion().setFromEuler(new T.Euler(...turn, 'YXZ')), spin = new T.Quaternion();
    add('hoop', 'metal', color, [x, y, z], [r, r, 2.4], turn);
    add('hoop', 'metal', color, [x, y, z], [r * 0.32, r * 0.32, 2.4], turn);
    for (let i = 0; i < 12; i += 1) {
      const a = i * TAU / 12, v = new T.Vector3(Math.cos(a) * r * 1.07, Math.sin(a) * r * 1.07, 0).applyQuaternion(q);
      add('box', 'metal', color, [x + v.x, y + v.y, z + v.z], [r * 0.2, r * 0.22, r * 0.16]).quaternion.copy(q).multiply(spin.setFromAxisAngle(new T.Vector3(0, 0, 1), a));
      if (i % 3) continue;
      const m = v.multiplyScalar(0.6);
      add('box', 'metal', color, [x + m.x, y + m.y, z + m.z], [r * 0.72, r * 0.1, r * 0.1]).quaternion.copy(q).multiply(spin);
    }
  }
  // เสาคู่กับคานบนของเครื่องตอก อยู่นอกแนวเดิน
  function pressFrame({ x, y, z, r }) {
    const top = y + PRESS.up + 1.25;
    add('disc', 'metal', 0x6b7080, [x, y - 0.012, z], [r * 0.97, 0.03, r * 0.97]);
    ringOf(16, r * 0.82, (dx, dz, a, i) => add('box', 'metal', i % 2 ? 0xe3b04b : HUE.night, [x + dx, y + 0.002, z + dz], [0.26, 0.02, r * 0.26], [0, a]));
    for (const s of [-1, 1]) {
      beam([x + s * (r + 0.12), y - 0.3, z], [x + s * (r + 0.12), top, z], 0.1, HUE.iron, 'metal');
      add('disc', 'metal', HUE.brass, [x + s * (r + 0.12), y + 0.05, z], [0.17, 0.12, 0.17]);
      beam([x + s * (r + 0.1), top - 0.75, z], [x + s * r * 0.45, top, z], 0.05, HUE.copper, 'metal');
      add('ball', 'metal', HUE.brass, [x + s * (r + 0.12), top + 0.1, z], [0.15]);
    }
    add('box', 'metal', HUE.iron, [x, top, z], [r * 2 + 0.5, 0.3, 0.36]);
    add('keg', 'metal', HUE.copper, [x, top + 0.42, z], [0.36, 0.6, 0.36]);
    gear(x, top + 0.36, z + 0.42, 0.34, [0, 0, 0], HUE.brass);
  }

  function drum({ x, y, z, r }) {
    add('keg', 'wood', HUE.rust, [x, y - 0.5, z], [r * 0.97, 0.94, r * 0.97]);
    add('disc', 'cloth', 0xf3e4c4, [x, y - 0.03, z], [r * 0.95, 0.06, r * 0.95]);
    for (const dy of [-0.05, -0.93]) add('hoop', 'metal', HUE.brass, [x, y + dy, z], [r * (dy < -0.5 ? 0.86 : 1), r * (dy < -0.5 ? 0.86 : 1), 1.5], FLAT);
    ringOf(14, r * 0.985, (dx, dz, a, i) => {
      const b = a + (i % 2 ? 1 : -1) * TAU / 28;
      beam([x + dx, y - 0.08, z + dz], [x + Math.sin(b) * r * 0.87, y - 0.92, z + Math.cos(b) * r * 0.87], 0.018, HUE.rope, 'cloth');
    });
    add('rod', 'metal', HUE.brass, [x, y - 1.25, z], [0.05, 0.6, 0.05]);
  }

  function bridge(b) {
    const { a, len, half, ux, uz } = b, yaw = Math.atan2(ux, uz);
    const from = a.r - 0.12, to = len - b.b.r + 0.12, y = a.y;
    const at = (s, side, h = 0) => [a.x + ux * s + uz * side, y + h, a.z + uz * s - ux * side];
    const n = Math.round((to - from) / 0.3);
    for (let i = 0; i < n; i += 1) add('box', 'wood', i % 3 ? HUE.oak : 0xa56f3f, at(from + (i + 0.5) * (to - from) / n, 0, -0.055), [half * 2, 0.09, 0.27], [0, yaw + (rand() - 0.5) * 0.03]);
    for (const s of [-1, 1]) beam(at(from, s * half * 0.8, -0.16), at(to, s * half * 0.8, -0.16), 0.055, HUE.walnut);
    if (!b.wind) return pendulumFrames(at, half, y);
    // เสาถุงลมกับตัวค้ำใต้คาน
    for (let i = 0; i < 4; i += 1) {
      const s = a.r + 0.8 + i * (len - a.r - b.b.r - 1.6) / 3, side = i % 2 ? -1 : 1;
      beam(at(s, 0, -0.2), at(s, side * 0.95, 0), 0.04, HUE.walnut);
      beam(at(s, side * 0.95, -0.1), at(s, side * 0.95, 1.85), 0.032, HUE.brass, 'metal');
    }
    return undefined;
  }

  // ธงราวข้างเกาะพัก: เสาสองต้นกับธงสามเหลี่ยมสลับสี ขนานทางเดิน ไม่ขวาง
  function bunting() {
    for (const p of islands) {
      if (p.kind !== 'garden' || p === summit) continue;
      const yaw = Math.atan2(p.x,p.z);
      const point = t => {
        const a = yaw + (t-.5)*.84;
        return [p.x+Math.sin(a)*p.r, p.y+1.5, p.z+Math.cos(a)*p.r];
      };
      const a = point(0), b = point(1);
      for (const q of [a, b]) beam([q[0], p.y - 0.05, q[2]], q, 0.03, HUE.walnut);
      const n = 7, spot = t => {
        const q = point(t);
        q[1] -= Math.sin(t * Math.PI) * .26;
        return q;
      };
      for (let i = 0; i < n; i += 1) {
        beam(spot(i / n), spot((i + 1) / n), 0.009, HUE.rope, 'cloth');
        const [fx, fy, fz] = spot((i + 0.5) / n);
        add('sail', 'cloth', [HUE.rust, HUE.sail, HUE.teal][i % 3], [fx, fy, fz], [0.26, 0.2, 0.6], [0, yaw, -Math.PI / 2]);
      }
    }
  }

  function pendulumFrames(at, half) {
    for (const p of pendulums) {
      const top = PENDULUM.length + 0.62;
      for (const s of [-1, 1]) {
        beam(at(p.along - 0.35, s * 2.7, -0.7), at(p.along, s * 0.9, top + 0.1), 0.07, HUE.walnut);
        beam(at(p.along + 0.35, s * 2.7, -0.7), at(p.along, s * 0.9, top + 0.1), 0.07, HUE.walnut);
        beam(at(p.along - 0.35, s * 2.7, -0.7), at(p.along, s * half, -0.16), 0.05, HUE.walnut);
        beam(at(p.along + 0.35, s * 2.7, -0.7), at(p.along, s * half, -0.16), 0.05, HUE.walnut);
      }
      beam(at(p.along, -1.1, top + 0.1), at(p.along, 1.1, top + 0.1), 0.09, HUE.oak);
      add('ball', 'metal', HUE.brass, at(p.along, 0, top), [0.13]);
    }
  }

  function tower(c) {
    const h = c.top - c.bottom, top = islands[c.index], z = top.z - 0.1;
    const wide = top.r * 0.86, rows = Math.ceil(h / 0.42);
    add('disc', 'rock', HUE.rockDark, [c.x, c.bottom + h / 2 - 0.5, z], [wide, h + 0.7, wide]);
    for (let j = 0; j < rows; j += 1) {
      const count = 13;
      for (let i = 0; i < count; i += 1) {
        const a = (i + (j % 2) * 0.5) * TAU / count;
        if (Math.cos(a) > 0.86) continue; // เว้นหน้าบันได
        add('box', 'rock', [HUE.rockWarm, HUE.rock, 0x978a92][(i * 3 + j) % 3], [c.x + Math.sin(a) * wide, c.bottom + (j + 0.4) * h / rows, z + Math.cos(a) * wide], [0.52, 0.38, 0.2], [0, a]);
      }
    }
    for (const s of [-1, 1]) {
      const x = c.x + s * (c.width / 2 + 0.03);
      beam([x, c.bottom, c.start], [x, c.top + 0.05, c.end], 0.05, HUE.walnut);
    }
    const count = Math.round(h / c.gap);
    for (let j = 0; j <= count; j += 1) {
      const t = j / count;
      add('box', 'metal', HUE.brass, [c.x, c.bottom + t * h - 0.042, c.start + t * (c.end - c.start)], [c.width + 0.1, 0.075, 0.13]);
    }
    for (const g of shutters) for (const s of [-1, 1]) {
      add('box', 'wood', HUE.walnut, [c.x + s * 0.72, g.y + 0.2, g.z + 0.1], [0.1, 1.2, 0.12]);
      add('ball', 'metal', HUE.brass, [c.x + s * 0.72, g.y + 0.86, g.z + 0.1], [0.09]);
    }
    // ระฆังแขวนข้างหอ
    beam([c.x + 1, c.top - 1.2, z + 0.4], [c.x + 2.1, c.top - 0.9, z + 0.4], 0.06, HUE.walnut);
    add('cone', 'metal', HUE.brass, [c.x + 1.95, c.top - 1.35, z + 0.4], [0.32, 0.55, 0.32]);
    add('ball', 'metal', HUE.copper, [c.x + 1.95, c.top - 1.65, z + 0.4], [0.08]);
  }

  // โครงปล่องลม: วงทองเหลืองกับแขนยึดใต้ใบพัด
  function fanFrame(f) {
    for (const dy of [-0.2, 0.2]) add('hoop', 'metal', HUE.brass, [f.x, f.bottom + dy, f.z], [f.r + 0.08, f.r + 0.08, 2.2], FLAT);
    ringOf(6, f.r + 0.08, (dx, dz) => {
      beam([f.x + dx, f.bottom + 0.2, f.z + dz], [f.x + dx, f.bottom - 0.5, f.z + dz], 0.04, HUE.walnut);
      beam([f.x + dx, f.bottom - 0.5, f.z + dz], [f.x, f.bottom - 1, f.z], 0.045, HUE.walnut);
    });
    add('disc', 'metal', HUE.copper, [f.x, f.bottom - 0.75, f.z], [0.3, 0.6, 0.3]);
  }

  // ต้นแปะก๊วยใบทอง ลำต้นเอนออกนอกเกาะ พุ่มจึงอยู่เหนือขอบไม่บังทางโดด
  function tree(x, y, z, s, lean) {
    const pt = (a, b, c) => [x + a * lean * s, y + b * s, z + c * s];
    const trunk = [[0, -0.05, 0], [0.12, 0.6, 0.05], [0.38, 1.15, 0], [0.62, 1.7, -0.06], [0.7, 2.25, 0]];
    for (let i = 1; i < trunk.length; i += 1) {
      const r = (0.24 - i * 0.036) * s;
      beam(pt(...trunk[i - 1]), pt(...trunk[i]), r, HUE.walnut);
      add('ball', 'wood', HUE.walnut, pt(...trunk[i]), [r * 1.02]);
    }
    for (let i = 0; i < 6; i += 1) beam(pt(0, 0.22, 0), pt(Math.cos(i) * 0.5, -0.06, Math.sin(i) * 0.5), 0.09 * s, HUE.walnut);
    for (let i = 0; i < 9; i += 1) {
      const a = i * 2.4, r = 0.35 + (i % 3) * 0.42, end = pt(0.75 + Math.cos(a) * r, 2.45 + 0.3 * ((i * 0.37) % 1) + (r < 0.5 ? 0.45 : 0), Math.sin(a) * r);
      beam(pt(0.66, 2.05, 0), end, 0.045 * s, HUE.walnut);
      for (let j = 0; j < 20; j += 1) {
        const b = rand() * TAU, q = Math.sqrt(rand()) * 0.62 * s, k = (0.34 + rand() * 0.3) * s;
        add('flowers', 'petal', [0xe09a2e, 0xf0b545, 0xf6ce6d, 0xffe9ae][Math.min(3, Math.floor(j / 5))], [end[0] + Math.cos(b) * q, end[1] + (rand() - 0.35) * 0.5 * s + j * 0.012, end[2] + Math.sin(b) * q], [k, k * 0.8, 1]);
      }
    }
  }

  function windmill(x, y, z, s, turn = 0.4) {
    add('cone', 'rock', 0xd6c6b2, [x, y + 1.3 * s, z], [0.7 * s, 3.4 * s, 0.7 * s]);
    add('cone', 'cloth', HUE.rust, [x, y + 2.7 * s, z], [0.55 * s, 0.7 * s, 0.55 * s]);
    for (let i = 0; i < 4; i += 1) {
      const a = turn + i * TAU / 4;
      add('sail', 'cloth', HUE.sail, [x, y + 2.25 * s, z + 0.62 * s], [1.7 * s, 0.5 * s, s], [0, 0, a]);
    }
    add('ball', 'metal', HUE.brass, [x, y + 2.25 * s, z + 0.64 * s], [0.13 * s]);
  }

  const props = {
    0(p) {
      tree(p.x - 1.7, p.y, p.z - 0.5, 1.15, -1);
      bench(p.x + 1.5, p.y, p.z + 0.65, -1.2);
      crate(p.x + 1.75, p.y, p.z - 0.55, 0.42, 0.3);
      lantern(p.x - 1.3, p.y, p.z - 1.55);
    },
    4(p) {
      crate(p.x + 1.45, p.y, p.z + 0.5, 0.46, 0.4);
      crate(p.x + 1.5, p.y + 0.46, p.z + 0.5, 0.32, 0.9);
      lantern(p.x - 1.4, p.y, p.z + 0.4);
      cascade(env.scene, env.water, p.x + 1.55, p.y, p.z + 1.1, 0.8);
    },
    9(p) {
      wings(p.x - 1.35, p.y + 0.75, p.z + 0.35, 0.5, 0.9, [HUE.sail, HUE.teal]);
      beam([p.x - 1.35, p.y, p.z + 0.35], [p.x - 1.35, p.y + 0.85, p.z + 0.35], 0.04, HUE.walnut);
      lantern(p.x + 1.3, p.y, p.z + 0.55);
    },
    14(p) {
      bench(p.x + 1.3, p.y, p.z + 0.5, -1.35);
      lantern(p.x - 1.35, p.y, p.z + 0.3);
      cascade(env.scene, env.water, p.x - 1.6, p.y, p.z + 1, 0.7);
    },
    29(p) {
      bench(p.x - 1.3, p.y, p.z + 0.5, 1.35);
      lantern(p.x - 1.2, p.y, p.z - 0.7);
      gear(p.x + 1.35, p.y + 0.35, p.z - 0.75, 0.34, [0.3, -0.7, 0], HUE.brass);
    },
    18(p) {
      crate(p.x - 1.35, p.y, p.z + 0.45, 0.44, 0.2);
      lantern(p.x + 1.35, p.y, p.z + 0.35);
    },
    24(p) {
      wings(p.x + 1.3, p.y + 0.8, p.z + 0.4, 0.5, -0.9, [0xffe9ae, HUE.rust]);
      beam([p.x + 1.3, p.y, p.z + 0.4], [p.x + 1.3, p.y + 0.9, p.z + 0.4], 0.04, HUE.walnut);
      lantern(p.x - 1.3, p.y, p.z + 0.5);
      tree(p.x - 1.25, p.y, p.z - 0.7, 0.55, -1);
    },
    // ยอด: แท่นรับปีกอยู่ท้ายเกาะ มีปีกทองใหญ่กางรอ คนที่ขึ้นมาถึงหันหน้าเข้าหาพอดี
    [islands.length - 1](p) {
      const z = p.z - 1.75;
      for (const [r, h] of [[1.05, 0.14], [0.78, 0.28], [0.5, 0.62]]) add('disc', 'rock', 0xe4d8c4, [p.x, p.y + h / 2, z], [r, h, r]);
      for (const h of [0.14, 0.28, 0.62]) add('hoop', 'metal', HUE.brass, [p.x, p.y + h, z], [h > 0.5 ? 0.5 : h > 0.2 ? 0.78 : 1.05, h > 0.5 ? 0.5 : h > 0.2 ? 0.78 : 1.05, 0.4], FLAT);
      beam([p.x, p.y + 0.6, z], [p.x, p.y + 1.9, z], 0.05, HUE.brass, 'metal');
      wings(p.x, p.y + 1.45, z, 1.25, 0, [0xfff3cf, 0xf3c768, 0xffe2a0]);
      for (const r of [1.5, 1.72]) add('hoop', 'metal', HUE.brass, [p.x, p.y + 1.95, z - 0.35], [r, r, 0.7]);
      ringOf(16, 1.9, (dx, dy, a) => add('shard', 'metal', HUE.brass, [p.x + dx, p.y + 1.95 + dy, z - 0.35], [0.07, 0.34, 0.07], [0, 0, -a]));
      for (const s of [-1, 1]) {
        tree(p.x + s * 2.3, p.y, p.z + 0.1, 0.62, s);
        lantern(p.x + s * 1.75, p.y, p.z + 1.2);
      }
    },
  };

  // แกนหออยู่ใต้ลานยอดสุด ขอบโลหะมีรัศมีเดียวกับแนวชนและมีแถบสีบอกช่วงความสูง
  function clockTower() {
    const r = CORE_RADIUS, h = summit.y - .55;
    add('disc', 'rock', 0x364055, [0, h/2 - 6, 0], [r-.26, h+12, r-.26]);
    ringOf(12, r-.2, (x,z,a,i) => {
      add('box','metal', HUE.copper, [x,h/2-6,z], [.18,h+12,.2], [0,a]);
      if (i%2) return;
      add('box','metal', HUE.brass,[x,h/2-6,z], [.07,h+12,.32], [0,a]);
    });
    for (let i=0; i<SAVES.length; i++) {
      const bottom = islands[SAVES[i]].y - 1;
      const top = i+1 < SAVES.length ? islands[SAVES[i+1]].y - 1 : h;
      const accent = [HUE.teal, HUE.rust, 0x385169, 0x804455][Math.floor(i/3)];
      add('disc','metal',accent,[0,bottom,0],[r,.6,r]);
      for (const y of [bottom-.32,bottom+.32]) {
        add('disc','metal',HUE.brass,[0,y,0],[r+.02,.08,r+.02]);
      }
      ringOf(12,r-.21,(x,z,a,n) => {
        const mid = (top+bottom)/2;
        const ht = Math.min(3.5, (top-bottom)*.62);
        const pane = (n+i)%3 ? 0x28455d : 0xffce88;
        add('box','metal',accent,[x,mid,z],[.85,ht,.11],[0,a]);
        add('box',pane===0xffce88?'glow':'metal',pane,[x,mid,z],[.63,ht-.26,.14],[0,a]);
        add('box','metal',HUE.iron,[x,mid,z],[.055,ht,.18],[0,a]);
        for (const dy of [-.21,.21]) add('box','metal',HUE.brass,[x,mid+ht*dy,z],[.72,.055,.18],[0,a]);
      },TAU/24);
    }
    for (const level of [9,24,40,50]) {
      const y = islands[level].y + 1.4;
      ringOf(4,r,(x,z,a) => {
        const at = (u,v,d) => [x+Math.cos(a)*u+Math.sin(a)*d,y+v,z-Math.sin(a)*u+Math.cos(a)*d];
        add('disc','metal',HUE.night,at(0,0,0),[1.4,.22,1.4],[Math.PI/2,a]);
        add('hoop','metal',HUE.brass,at(0,0,.13),[1.39,1.39,1.3],[0,a]);
        ringOf(12,1.14,(u,v,b,n) => {
          add('box','glow',0xffde9a,at(u,v,.125),[n%3?.042:.09,n%3?.14:.27,.04],[0,a,-b]);
        });
        for (const [u,v] of [[-.61,.39],[.46,.86]]) beam(at(0,0,.17),at(u,v,.17),.045,HUE.brass,'metal');
        add('ball','glow',HUE.glow,at(0,0,.2),[.1]);
      });
    }
  }

  function waymark(p, next) {
    const a = Math.atan2(next.x-p.x,next.z-p.z);
    for (const k of [.47,.7]) {
      const x = p.x + Math.sin(a)*p.r*k, z = p.z + Math.cos(a)*p.r*k;
      for (const side of [-1,1]) {
        const b = a + Math.PI + side*.98;
        const color = next.star === 'dash' ? 0xffa137 : next.star === 'rise' ? HUE.mint : 0xffefb8;
        beam([x,p.y+.055,z],[x+.32*Math.sin(b),p.y+.055,z+.32*Math.cos(b)],.034,color,'glow');
      }
    }
  }

  function starGate(p, i) {
    const {x,y,z,r} = p;
    const ice = p.star === 'dash' ? 0xffaf52 : 0x60ebed;
    const a = Math.atan2(islands[i+1].x-islands[i-1].x, islands[i+1].z-islands[i-1].z);
    for (const side of [-1,1]) {
      for (let n = 0; n < 3; n++) {
        const h = [.64,1.35,.92][n], d = side*(r + .25 + .24*n);
        const dx = x + d*Math.cos(a), dz = z - d*Math.sin(a);
        add('shard','metal',HUE.brass,[dx,y-.49,dz],[.21,.85,.21],[0,0,Math.PI]);
        add('shard','glow',ice,[dx,y+h/2-.18,dz],[.16,h,.16],[0,a,-side*(.08+.12*n)]);
      }
    }
    add('hoop', 'glow', ice, [x,y+.035,z], [r*.89,r*.89,.38], FLAT);
  }

  clockTower();
  islands.forEach((p, i) => {
    if (p.kind === 'garden') {
      rockIsland(p);
      meadow(p);
      ringPath(p);
    } else if (p.kind === 'deck') deck(p);
    else if (p.kind === 'drum') drum(p);
    else if (p.kind === 'belt') chassis(p);
    else if (p.kind === 'press') { chassis(p); pressFrame(p); }
    if (p.star) starGate(p,i);
    if (p !== summit && ['garden','deck'].includes(p.kind)) waymark(p,islands[i+1]);
    props[i]?.(p);
  });
  bridges.forEach(bridge);
  climbs.forEach(tower);
  fans.forEach(fanFrame);

  // เศษหินลอยรอบเกาะกับเฟืองยักษ์ข้างโรงประกอบ ให้มีของใกล้กลางไกล ไม่ใช่แท่นลอยในฟ้าโล่ง
  for (const p of islands) {
    if (p.kind !== 'garden') continue;
    for (let n = 0; n < 9; n += 1) {
      const a = rand() * TAU, d = p.r + 0.7 + rand() * 2.6, k = 0.07 + rand() * 0.22;
      add('rock', 'rock', n % 2 ? HUE.rock : HUE.rockWarm, [p.x + Math.sin(a) * d, p.y - 1.2 - rand() * 3.2, p.z + Math.cos(a) * d], [k, k * (0.8 + rand() * 0.8), k], [rand() * 3, a]);
    }
  }
  for (const [i, s, r, dy] of [[25, -1, 3.4, -1], [26, 1, 4.6, 0.5], [28, -1, 5.2, 1.6], [29, 1, 3, -2]]) {
    const p = islands[i];
    const angle = i*2.4 + s*.4;
    gear(Math.cos(angle)*23, p.y + dy, Math.sin(angle)*23, r, [0, -angle + Math.PI/2, 0.2], s > 0 ? 0x9a7a4a : 0x8c5a3c);
  }
  bunting();

  // เกาะฉากหลังล้อมรอบทางวนทุกระดับ โดยเว้นวงด้านในไว้สำหรับทางกระโดดและกล้อง
  for (let i = 0; i < 36; i += 1) {
    const side = i % 2 ? 1 : -1, angle = i*2.4, radius = 28 + rand()*17;
    const x = Math.cos(angle)*radius, z = Math.sin(angle)*radius;
    const y = i/36*summit.y - 6 + rand()*7, r = 1.6 + rand()*2.6;
    rockIsland({ x, y, z, r });
    if (i % 4 === 1) windmill(x, y, z, 0.8 + rand() * 0.5, rand());
    else if (i % 4 === 3) tree(x, y, z, 1 + rand() * 0.5, side);
    else if (i % 4 === 0) cascade(env.scene, env.water, x + r * 0.6, y, z + r * 0.74, 0.9);
  }
}

function balloons(kit) {
  const { add, beam } = kit;
  for (let i = 0; i < 9; i++) {
    const x = 24*Math.sin(i*2.4), z = 24*Math.cos(i*2.4), y = 4+i*9;
    const c = [HUE.rust,HUE.teal,0xe6b04c][i%3], s = 1.26 + (i%4)*.15;
    add('ball', 'cloth', c, [x, y, z], [1.5 * s, 1.75 * s, 1.5 * s]);
    for (const k of [-0.45, 0, 0.45]) add('hoop', 'cloth', HUE.sail, [x, y + k * 1.75 * s, z], [Math.sqrt(1 - k * k) * 1.5 * s, Math.sqrt(1 - k * k) * 1.5 * s, 1.3], FLAT);
    add('keg', 'wood', HUE.oak, [x, y - 2.9 * s, z], [0.42 * s, 0.5 * s, 0.42 * s]);
    for (let i = 0; i < 4; i += 1) {
      const a = i * TAU / 4 + 0.4;
      beam([x + Math.sin(a) * 1.1 * s, y - 1.15 * s, z + Math.cos(a) * 1.1 * s], [x + Math.sin(a) * 0.38 * s, y - 2.68 * s, z + Math.cos(a) * 0.38 * s], 0.02 * s, HUE.rope, 'cloth');
    }
  }
}

// ตัวละครขยับตลอด จึงไม่ให้เข้าไปอยู่ในเงานิ่ง ไม่งั้นเงาค้างอยู่ที่จุดเซฟ
function keepShadowStatic(scene) {
  const moving = [];
  scene.onBeforeRender = () => {
    for (const group of scene.children) {
      if (group.userData.kit || group.isLight) continue;
      group.traverse(o => {
        if (!o.castShadow || o.isLight) return;
        moving.push(o);
        o.castShadow = false;
      });
    }
  };
  scene.onAfterRender = () => {
    for (const o of moving) o.castShadow = true;
    moving.length = 0;
  };
}

function drift(scene) {
  const mesh = new T.InstancedMesh(shapes.feather, new T.MeshBasicMaterial({ color: 0xfff6e0, side: T.DoubleSide }), 46);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const o = new T.Object3D();
  return (feet, time) => {
    for (let i = 0; i < mesh.count; i += 1) { // ขนนกปลิวรอบตัวคนเล่นตลอดทาง
      const fall = (time * 0.35 + i * 0.71) % 9;
      o.position.set(feet.x + Math.sin(i * 23) * 9 + Math.sin(time * 0.8 + i) * 0.7, feet.y + 6 - fall, feet.z - 3 + Math.cos(i * 15) * 11);
      o.rotation.set(Math.sin(time * 1.4 + i) * 0.7, i + time * 0.4, Math.cos(time + i) * 0.6);
      o.scale.set(0.3, 0.3, 0.16);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

export function buildIslands({ landscape = null } = {}) {
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xc3b2dc, 0.015);
  let seed = 74;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dome = sunset(scene);
  const follow = lights(scene);
  const water = cascadeMaterial();
  shapes.flowers ??= new T.PlaneGeometry();
  const petals = flowerMaterial(rand);
  const look = { landscape, env: landscape && eveningEnv() }; // เครื่องที่วาดด้วย CPU ไม่ส่ง landscape มา ใช้ผิวแบบเบา
  const kit = createKit(scene, (mesh, skin) => { if (skin === 'petal') mesh.material = petals; }, look);
  const clouds = landscape ? cloudSea(scene, islands, rand) : null;
  scenery(kit, rand, { scene, water });
  balloons(kit);
  kit.finish();
  glow(scene, 0xffc866, summit.x, summit.y + 1.95, summit.z - 2.3, 6);
  const runMachines = buildMachines(scene, look);
  const fly = drift(scene);
  const spectacle = createSpectacle(scene,!landscape);
  keepShadowStatic(scene);
  const shade = new T.Mesh(new T.CircleGeometry(0.38, 24), new T.MeshBasicMaterial({ color: 0x341742, transparent: true, opacity: 0.36, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  scene.add(shade);
  function update(camera, feet, trial, time, stride, yaw) {
    const calm = time === 0;
    if (stride) spectacle.move(feet, yaw, stride, calm || trial.victory >= 0);
    spectacle.show(feet, trial.victory ?? -1, calm);
    if (trial.victory >= 0) finishCamera(camera, feet, trial.victory, calm);
    follow(trial.index);
    runMachines(trial, time);
    fly(feet, time);
    water.uniforms.clock.value = time;
    if (clouds) clouds.value = time;
    // เงาใต้เท้าใช้กะจุดลงกลางอากาศ
    const ground = skyLand.supportAt(feet.x, feet.z, feet.y);
    shade.visible = ground > feet.y - 12;
    shade.position.set(feet.x, ground + 0.026, feet.z);
    dome.position.copy(camera.position);
  }
  return { scene, update, env: look.env };
}
