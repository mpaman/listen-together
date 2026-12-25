import { createLandscape } from './lounge-detail.js';
import { createSanta } from './lounge-santa.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { withSurface } from './lounge-surface.js';
import { buildChill } from './lounge-chill.js';
import { createContacts } from './lounge-contact.js';
import { buildStage } from './lounge-stage.js';
import { PARK_SEATS } from './lounge-maps.js';
import { BODY_RADIUS, groundAt, rng } from './lounge-terrain.js';

export { HALF_X, HALF_Z } from './lounge-terrain.js';

// จานสี ENDESGA 32 (ชุดเดียวกับหน้าเว็บ)
const C = {
  linen: 0xd8c8a4,
  moss: 0x66774a,
  clay: 0xa8583c,
  dark: 0x262b44,
};

// ผิวเรียบ (ไม่ flatShading) → ทรงโค้งดูนุ่ม · หินใช้ flat ให้เห็นเหลี่ยมหินตามธรรมชาติ
const soft = (color) => new THREE.MeshLambertMaterial({ color });
const cloth = (color) => withSurface(soft(color), 'fabric');

// กล่องลบมุม: รัศมีมุมตามด้านที่บางที่สุด (RoundedBox ต้องมีรัศมีไม่เกินครึ่งของด้านที่สั้นสุด)
function block(parent, w, h, d, color, x, y, z, { shadow = true, round = 0.08 } = {}) {
  const r = Math.min(round, Math.min(w, h, d) * 0.45);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), typeof color === 'number' ? soft(color) : color);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function mesh(parent, geo, color, x, y, z, { shadow = true } = {}) {
  const m = new THREE.Mesh(geo, typeof color === 'number' ? soft(color) : color);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ของหน้าตาเดียวกันหลายชิ้น สี/ขนาด/การหมุนต่างกันได้ → InstancedMesh เดียว (วาดครั้งเดียว)
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
function instanced(scene, geometry, items, { shadow = true, receive = true, flat = false, surface = null, decor = false } = {}) {
  const mat = new THREE.MeshLambertMaterial({ flatShading: flat });
  const inst = new THREE.InstancedMesh(geometry, surface ? withSurface(mat, surface) : mat, items.length);
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  items.forEach((it, i) => {
    _q.setFromEuler(_e.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0));
    m.compose(_p.set(it.x, it.y, it.z), _q, _s.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1));
    inst.setMatrixAt(i, m);
    inst.setColorAt(i, color.setHex(it.color));
  });
  inst.castShadow = shadow;
  inst.receiveShadow = receive;
  if (decor) inst.userData.decor = items.length; // ของตกแต่งล้วนๆ (ไม่ชน) คุณภาพต่ำวาดแค่บางส่วน
  scene.add(inst);
  return inst;
}

const SNOW_FIGURE = { x: 7.9, z: -4.4 }; // ซานต้าฝั่งซ้าย ตุ๊กตาหิมะฝั่งขวา
function buildWinterFigures(decor) {
  const contacts = createContacts(decor);
  for (const side of [-1, 1]) contacts.still(side * SNOW_FIGURE.x, 0.019, SNOW_FIGURE.z, 1.7, 1.5, true);
  const white = 0xf9f8ef;
  const coal = 0x242b35;
  const red = 0xa82f35;
  const paints = new Map();
  const paint = (color) => {
    if (!paints.has(color)) paints.set(color, color === red ? cloth(color) : soft(color));
    return paints.get(color);
  };
  const sphere = new THREE.SphereGeometry(1, 16, 10);
  const ball = (group, color, x, y, z, sx, sy = sx, sz = sx) => {
    mesh(group, sphere, paint(color), x, y, z).scale.set(sx, sy, sz);
  };

  const snowman = new THREE.Group();
  snowman.position.set(SNOW_FIGURE.x, 0, SNOW_FIGURE.z);
  ball(snowman, white, 0, 0.43, 0, 0.51, 0.43, 0.51);
  ball(snowman, white, 0, 0.98, 0, 0.36);
  ball(snowman, white, 0, 1.44, 0, 0.29);
  ball(snowman, red, 0, 1.22, 0, 0.33, 0.085, 0.33);
  block(snowman, 0.13, 0.32, 0.07, red, 0.18, 1.06, 0.3);
  for (const x of [-0.11, 0.11]) ball(snowman, coal, x, 1.5, 0.26, 0.04);
  for (const y of [0.73, 0.9, 1.04]) ball(snowman, coal, 0, y, 0.345, 0.047);
  mesh(snowman, new THREE.ConeGeometry(0.065, 0.27, 10), 0xed873e, 0, 1.4, 0.39).rotation.x = Math.PI / 2;
  mesh(snowman, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16), coal, 0, 1.67, 0);
  mesh(snowman, new THREE.CylinderGeometry(0.2, 0.23, 0.29, 16), coal, 0, 1.83, 0);
  decor.add(snowman);
}

function buildSnowfall(decor) {
  const rand = rng(20261208);
  const positions = new THREE.BufferAttribute(new Float32Array(150 * 3), 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < positions.count; i += 1) {
    positions.setXYZ(i, (rand() - 0.5) * 30, rand() * 10, (rand() - 0.5) * 24);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positions);
  const flakes = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xf1f8ff, size: 0.075, transparent: true, opacity: 0.83, depthWrite: false,
  }));
  flakes.frustumCulled = false;
  decor.add(flakes);
  return (dt, calm) => {
    flakes.visible = !calm;
    if (calm) return;
    for (let i = 0; i < positions.count; i += 1) {
      const y = positions.getY(i) - dt * (0.85 + (i % 5) * 0.13);
      positions.setY(i, y < 0 ? y + 10 : y);
    }
    positions.needsUpdate = true;
  };
}

function buildChristmasStage(scene, { setSeason, fir }, blocks) {
  const decor = new THREE.Group();
  decor.userData.live = true;
  const gold = new THREE.MeshBasicMaterial({ color: 0xffcf6b });
  const red = new THREE.MeshBasicMaterial({ color: 0xe84d55 });
  const bulb = new THREE.SphereGeometry(0.075, 8, 6);
  const trunks = [];

  // ขนาบนอกหอลำโพง เห็นของประดับครบโดยไม่บังจอและไม่ทะลุซุ้มเวที
  for (const x of [-7.5, 7.5]) {
    const z = -7.7, tree = fir(decor, x, z, 0.78);
    const balls = Array.from({ length: 34 }, (_, i) => {
      const k = 0.03 + i / 34 * 0.88, { y, r } = tree.at(k), a = i * 2.4;
      return { x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, color: [0xb3282d, 0xd9a441, 0xe9e3d2][i % 3], sx: 1.15, sy: 1.15, sz: 1.15 };
    });
    instanced(decor, new THREE.SphereGeometry(0.075, 12, 8), balls);
    for (const [mat, shift] of [[gold, 0], [red, 1]]) {
      const lights = new THREE.InstancedMesh(bulb, mat, 22), m = new THREE.Matrix4();
      for (let i = 0; i < 22; i += 1) {
        const k = 0.02 + (i + shift * 0.5) / 22 * 0.92, { y, r } = tree.at(k), a = k * 30;
        lights.setMatrixAt(i, m.makeScale(0.5, 0.5, 0.5).setPosition(x + Math.cos(a) * r * 1.02, y - 0.08, z + Math.sin(a) * r * 1.02));
      }
      decor.add(lights);
    }
    mesh(decor, new THREE.OctahedronGeometry(0.2).scale(1, 1.25, 0.5), gold, x, tree.top + 0.12, z, { shadow: false });
    [[0.75, 1.0, 0.44, C.clay], [-0.55, 1.1, 0.34, C.moss], [0.2, 1.3, 0.28, C.linen]].forEach(([dx, dz, size, color]) => {
      const y = groundAt(x + dx, z + dz);
      block(decor, size, size * 0.8, size, cloth(color), x + dx, y + size * 0.4, z + dz, { round: 0.03 });
      block(decor, size * 0.18, size * 0.83, size * 1.03, soft(0xd9a441), x + dx, y + size * 0.4, z + dz, { round: 0.01 });
    });
    const trunk = { x, z, r: 0.35, y0: 0, y1: 0 };
    trunks.push(trunk);
    blocks.push(trunk);
  }
  for (let i = 0; i < 15; i += 1) {
    const x = (i - 7) * 0.4;
    mesh(decor, bulb, i % 2 ? red : gold, x, 3.26 + x * x * 0.035, -6.24, { shadow: false });
  }
  buildWinterFigures(decor);
  const snowfall = buildSnowfall(decor);
  scene.add(decor);
  const standing = { x: -SNOW_FIGURE.x, z: SNOW_FIGURE.z, r: 0.5, y0: 0, y1: 0, top: 2 };
  const snowman = { x: SNOW_FIGURE.x, z: SNOW_FIGURE.z, r: 0.5, y0: 0, y1: 0, top: 2 };
  trunks.push(standing, snowman);
  blocks.push(standing, snowman);
  let santa = null; // โหลดร่างเมื่อถึงฤดูหิมะครั้งแรก
  let current;
  return (season, dt, calm) => {
    const snow = season === 'snow';
    if (season !== current) {
      current = season;
      decor.visible = snow;
      for (const t of trunks) t.y1 = snow ? t.top ?? 5 : -10; // ไม่มีต้นให้เห็นก็ต้องไม่ชน
      setSeason(season);
    }
    if (!snow) return;
    santa ??= createSanta(decor, -SNOW_FIGURE.x, SNOW_FIGURE.z, 0.35);
    santa.update(dt, calm);
    snowfall(dt, calm);
  };
}

export function buildWorld(scene, options) {
  const blocks = [];
  const landscape = createLandscape(scene, { ...options, blocks });
  const { floor } = landscape;
  const { speakers, seatHits, lamps } = buildStage(scene, { blocks, seats: PARK_SEATS, mats: landscape.materials, shrub: landscape.shrub, floor });
  const chill = buildChill(scene, { blocks, instanced });
  const updateSeason = buildChristmasStage(scene, landscape, blocks);
  // ทุกชิ้นมียอด คนบินหรือร่อนอยู่สูงกว่าจึงผ่านได้ · ค่าเริ่มต้นสูงเกินกระโดด
  for (const b of blocks) b.y1 ??= groundAt(b.x, b.z) + (b.h ?? 2.8);
  return { landscape, updateSeason, floor, speakers, seatHits, blocks, lamps: [...lamps, ...chill.lamps], chill };
}

// ผลักวงกลมของตัวละคร (x, z) ออกจากสิ่งกีดขวาง · คืนตำแหน่งใหม่
// y = ระดับเท้า: ของที่มีช่วงความสูง (y0..y1) จะชนเฉพาะตอนตัวซ้อนกับช่วงนั้น → กระโดดข้ามก้อนหินได้
const BODY_HEIGHT = 1.6;
// skip = ชิ้นที่ตัวอยู่สูงพอจะเหยียบได้แล้ว (climb-core.js)
export function pushOutOfBlocks(blocks, x, z, y = 0, skip = null) {
  let nx = x;
  let nz = z;
  for (const b of blocks) {
    if (b.y1 !== undefined && (y >= b.y1 || y + BODY_HEIGHT <= b.y0)) continue;
    if (skip?.(b, nx, nz)) continue;
    if (b.box) {
      const cx = Math.max(b.x - b.hx, Math.min(b.x + b.hx, nx));
      const cz = Math.max(b.z - b.hz, Math.min(b.z + b.hz, nz));
      const dx = nx - cx;
      const dz = nz - cz;
      const d = Math.hypot(dx, dz);
      if (d >= BODY_RADIUS) continue;
      if (d < 1e-4) { // จุดศูนย์กลางอยู่ในกล่อง → ดันออกทางด้านที่ใกล้สุด
        const toX = b.hx - Math.abs(nx - b.x);
        const toZ = b.hz - Math.abs(nz - b.z);
        if (toX < toZ) nx = b.x + (Math.sign(nx - b.x) || 1) * (b.hx + BODY_RADIUS);
        else nz = b.z + (Math.sign(nz - b.z) || 1) * (b.hz + BODY_RADIUS);
        continue;
      }
      nx = cx + (dx / d) * BODY_RADIUS;
      nz = cz + (dz / d) * BODY_RADIUS;
    } else {
      const dx = nx - b.x;
      const dz = nz - b.z;
      const d = Math.hypot(dx, dz);
      const min = b.r + BODY_RADIUS;
      if (d >= min) continue;
      const ux = d < 1e-4 ? 1 : dx / d;
      const uz = d < 1e-4 ? 0 : dz / d;
      nx = b.x + ux * min;
      nz = b.z + uz * min;
    }
  }
  return [nx, nz];
}
