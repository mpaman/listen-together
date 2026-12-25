// ของใต้น้ำ: ซากหินจม แผ่นเสียงยักษ์กับปากแตรที่จมอยู่ก้นอ่าว สาหร่าย ปะการัง และฝูงปลา
// ทุกอย่างเป็น InstancedMesh และอยู่เฉพาะเขตน้ำลึก กล้องที่มองลานจึงตัดทิ้งทั้งชุดได้
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF_X, HALF_Z, PIER, POOL, rng, terrainY, WATER_Y } from './lounge-terrain.js';

export const RELIC = { x: 34.5, z: 25.6 }; // กลางแอ่งอ่าว จุดที่ลึกที่สุดใกล้สะพานปลา
const depthAt = (x, z) => WATER_Y - terrainY(x, z);

function place(scene, geometry, material, items, { cast = false, tiny = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const o = new THREE.Object3D();
  const color = new THREE.Color();
  items.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z);
    o.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0);
    o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    if (t.color !== undefined) mesh.setColorAt(i, color.setHex(t.color));
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  if (tiny) mesh.userData.tiny = true; // ระดับคุณภาพต่ำวาดบางส่วน (ดู quality ใน lounge-detail.js)
  scene.add(mesh);
  return mesh;
}

// สุ่มจุดใต้น้ำที่ลึกพอ เว้นรอบของชิ้นใหญ่กับเสาสะพาน
function spots(rand, count, min, max, pad = 0) {
  const list = [];
  for (let tries = 0; list.length < count && tries < count * 60; tries += 1) {
    const x = 22 + rand() * (HALF_X + 4 - 22), z = 11 + rand() * (HALF_Z + 4 - 11), depth = depthAt(x, z);
    if (depth < min || depth > max || Math.hypot(x - RELIC.x, z - RELIC.z) < 2.4 + pad) continue;
    if (x < PIER.x1 + 0.5 && Math.abs(z - PIER.z) < 1.4) continue;
    list.push({ x, z, y: terrainY(x, z), depth });
  }
  return list;
}

// ของที่ชิดเลนส์จางเป็นจุด ไม่บังตัวคนดำ
const NEAR_FADE = '\nif (length(vViewPosition) < 1.6 + 2.2 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;';
// ใบสาหร่าย: แถบบางบิดเล็กน้อย โคนอยู่กับที่ ปลายไหวตามกระแสน้ำ
function kelpGeometry() {
  const blades = [0, 1, 2].map((k) => {
    const g = new THREE.PlaneGeometry(0.1, 1, 1, 7).translate(0, 0.5, 0);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i += 1) {
      const y = P.getY(i);
      P.setX(i, P.getX(i) * (1 - y * 0.75) + Math.sin(y * 5 + k) * 0.05);
      P.setZ(i, Math.cos(y * 4 + k * 2) * 0.04);
    }
    return g.rotateY(k * 2.1).translate(Math.cos(k * 2.1) * 0.07, 0, Math.sin(k * 2.1) * 0.07);
  });
  const geometry = mergeGeometries(blades);
  geometry.computeVertexNormals();
  return geometry;
}
function swayMaterial(clock) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uClock = clock;
    s.vertexShader = `uniform float uClock; varying float vTop;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTop = position.y; vec2 root = instanceMatrix[3].xz; float bend = position.y * position.y;
      transformed.x += sin(uClock * 1.1 + root.x * 1.7 + position.y * 2.2) * 0.2 * bend;
      transformed.z += cos(uClock * 0.9 + root.y * 1.9 + position.y * 1.8) * 0.16 * bend;`)}`;
    s.fragmentShader = `varying float vTop;\n${s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= mix(0.45, 1.35, vTop);${NEAR_FADE}`)}`;
  };
  return m;
}
function buildKelp(scene, rand, clock) {
  const groves = spots(rand, 14, 1.5, 4.4, 1.2);
  const items = groves.flatMap((g) => Array.from({ length: 8 }, () => {
    const x = g.x + (rand() - 0.5) * 1.5, z = g.z + (rand() - 0.5) * 1.5, depth = depthAt(x, z);
    return { x, z, y: terrainY(x, z) - 0.05, depth, ry: rand() * 6, sx: 0.9 + rand() * 0.7, sz: 0.9 + rand() * 0.7, sy: Math.min(2.6, depth * (0.25 + rand() * 0.35)), color: [0x3f7a3c, 0x5b8a35, 0x2f6b4a][Math.floor(rand() * 3)] };
  })).filter((t) => t.depth > 1.3);
  const pond = Array.from({ length: 12 }, (_, i) => {
    const a = i * 0.9, r = 0.9 + rand() * 0.8, x = POOL.x + Math.cos(a) * r, z = POOL.z + Math.sin(a) * r;
    return { x, z, y: terrainY(x, z) - 0.05, ry: a, sy: 0.5 + rand() * 0.4, color: 0x4f7f46 };
  });
  place(scene, kelpGeometry(), swayMaterial(clock), [...items, ...pond], { tiny: true });
}

// ปะการังสามทรง: กิ่งก้าน โดมสมอง และท่อ
function branchCoral() {
  const parts = [];
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.4, lean = 0.25 + (i % 3) * 0.17, h = 0.5 + (i % 4) * 0.1;
    parts.push(new THREE.CylinderGeometry(0.03, 0.06, h, 6).translate(0, h / 2, 0).rotateZ(lean).rotateY(a));
    const tip = new THREE.Vector3(-Math.sin(lean) * h, Math.cos(lean) * h, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    parts.push(new THREE.SphereGeometry(0.05, 7, 5).translate(tip.x, tip.y, tip.z));
  }
  return mergeGeometries(parts);
}
function domeCoral() {
  const g = new THREE.SphereGeometry(0.42, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.72);
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + Math.sin(x * 26 + Math.sin(z * 17) * 1.6) * 0.045;
    P.setXYZ(i, x * k, y * k * 0.95 + 0.12, z * k);
  }
  g.computeVertexNormals();
  return g;
}
function tubeCoral() {
  return mergeGeometries([[0, 0, 0.62], [0.17, 0.05, 0.46], [-0.13, 0.13, 0.52], [0.03, -0.17, 0.36], [-0.16, -0.08, 0.3]].flatMap(([x, z, h]) => [
    new THREE.CylinderGeometry(0.085, 0.065, h, 10, 1, true).translate(x, h / 2, z),
    new THREE.TorusGeometry(0.08, 0.02, 6, 12).rotateX(Math.PI / 2).translate(x, h, z),
    new THREE.CircleGeometry(0.075, 10).rotateX(-Math.PI / 2).translate(x, h - 0.05, z),
  ]).map((g) => g.toNonIndexed()));
}
function buildReef(scene, rand, rock) {
  const heads = spots(rand, 15, 1.4, 4.3, 0.6);
  const stones = [], corals = [[], [], []];
  const palette = [[0xf0716b, 0xf4a259, 0xd86fa3], [0xa9789f, 0xc79a4a, 0x6fa38f], [0x5fb7d4, 0xf08a5d, 0xb57edc]];
  for (const h of heads) {
    for (let i = 0; i < 4; i += 1) {
      const x = h.x + (rand() - 0.5) * 1.7, z = h.z + (rand() - 0.5) * 1.7, s = 0.28 + rand() * 0.5;
      stones.push({ x, z, y: terrainY(x, z) + s * 0.12, sx: s * 1.3, sy: s * 0.8, sz: s, rx: rand() * 3, ry: rand() * 6 });
    }
    for (let i = 0; i < 6; i += 1) {
      const kind = Math.floor(rand() * 3), x = h.x + (rand() - 0.5) * 2, z = h.z + (rand() - 0.5) * 2;
      corals[kind].push({ x, z, y: terrainY(x, z) - 0.03, s: 0.7 + rand() * 0.75, ry: rand() * 6, color: palette[kind][Math.floor(rand() * 3)] });
    }
  }
  place(scene, new THREE.DodecahedronGeometry(1, 1), rock, stones);
  const skin = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  [branchCoral(), domeCoral(), tubeCoral()].forEach((g, i) => place(scene, g, skin, corals[i]));
}

// เสาหินกลุ่มเดียวกับซากบนบก ล้มจมอยู่ก้นอ่าว
function buildRuins(scene, brick, rock, blocks) {
  const items = [[37.6, 23.2, 1.4, 0.4, 2.6], [38.6, 26.8, 1.45, 2.2, 2.2], [31.4, 27.6, 1.38, 1.1, 1.9]];
  place(scene, new THREE.CylinderGeometry(0.42, 0.46, 1, 18), brick, items.map(([x, z, lean, turn, len]) => ({ x, z, y: terrainY(x, z) + 0.3, rz: lean, ry: turn, sy: len })));
  const stumps = [[37.1, 28.4, 1.2], [32.2, 23.1, 0.9], [39.4, 24.4, 1.6]];
  place(scene, new THREE.CylinderGeometry(0.42, 0.48, 1, 18), brick, stumps.map(([x, z, h]) => ({ x, z, y: terrainY(x, z) + h / 2 - 0.1, sy: h })));
  place(scene, new THREE.CylinderGeometry(0.58, 0.52, 0.18, 16), rock, stumps.map(([x, z, h]) => ({ x, z, y: terrainY(x, z) + h - 0.05 })));
  for (const [x, z, h] of stumps) blocks.push({ x, z, r: 0.45, y0: -9, y1: terrainY(x, z) + h });
}

// จุดหมายของการดำน้ำ: แผ่นเสียงยักษ์พิงปากแตรที่ก้นอ่าว
function buildRelic(scene, metal, blocks) {
  const g = new THREE.Group();
  g.name = 'sunken-gramophone';
  g.position.set(RELIC.x, terrainY(RELIC.x, RELIC.z), RELIC.z);
  g.rotation.y = -0.7;
  const part = (geometry, material, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.42, metalness: 0.7, side: THREE.DoubleSide });
  const wood = new THREE.MeshLambertMaterial({ color: 0x6b4a34 });
  const vinyl = new THREE.MeshStandardMaterial({ color: 0x17141f, roughness: 0.35, metalness: 0.3 });
  part(new THREE.BoxGeometry(1.5, 0.75, 1.5), wood, 0, 0.27, 0, 0.1, -0.12);
  part(new THREE.BoxGeometry(1.64, 0.1, 1.64), metal, 0.05, 0.66, 0.03, 0.1, -0.12);
  const horn = [[0.07, 0], [0.09, 0.45], [0.16, 0.85], [0.36, 1.2], [0.72, 1.45], [0.95, 1.52]].map(([r, y]) => new THREE.Vector2(r, y));
  part(new THREE.LatheGeometry(horn, 28), brass, 0.25, 0.7, -0.35, 0.95, -0.35);
  const disc = part(new THREE.CylinderGeometry(1.15, 1.15, 0.05, 48), vinyl, -1.35, 0.75, 0.55, 0.35, 1.12);
  for (const r of [0.55, 0.75, 0.95]) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 4, 48).rotateX(Math.PI / 2), metal);
    groove.position.y = 0.027;
    disc.add(groove);
  }
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 28), new THREE.MeshLambertMaterial({ color: 0xe07a5f, emissive: 0x4a1d12 }));
  disc.add(label);
  scene.add(g);
  blocks.push({ x: RELIC.x, z: RELIC.z, r: 1, y0: -9, y1: g.position.y + 1.1 });
}

// ฝูงปลา: ทุกตัวอยู่ในการวาดครั้งเดียว ลำตัวส่ายใน shader ฝั่ง CPU ขยับแค่ตำแหน่ง
function fishGeometry() {
  const body = new THREE.SphereGeometry(0.16, 12, 8).scale(1.55, 0.72, 0.42);
  const tail = new THREE.ConeGeometry(0.1, 0.17, 4).rotateZ(-Math.PI / 2).scale(1, 1.1, 0.22).translate(-0.3, 0, 0);
  const fin = new THREE.ConeGeometry(0.06, 0.11, 4).scale(1.3, 1, 0.2).translate(-0.02, 0.13, 0);
  return mergeGeometries([body, tail, fin]);
}
function buildFish(scene, clock) {
  const schools = [{ x: 36, z: 24, y: -2.2, r: 3.1, n: 14, color: [0xf5a742, 0xffd27a] }, { x: 38.2, z: 28.4, y: -2.9, r: 2.3, n: 12, color: [0x57b7e8, 0x9be0ff] }, { x: 32.6, z: 26.4, y: -1.8, r: 1.9, n: 10, color: [0xf27a8a, 0xffc0b8] }];
  const list = schools.flatMap((s, k) => Array.from({ length: s.n }, (_, i) => ({ s, dir: k % 2 ? -1 : 1, phase: i / s.n * 2.1 + k, lane: 0.72 + (i * 37 % 10) / 18, lift: ((i * 53) % 10) / 10 - 0.5, size: 0.42 + (i * 29 % 10) / 30 })));
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (s) => {
    s.uniforms.uClock = clock;
    s.vertexShader = `uniform float uClock;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(uClock * 9.0 + position.x * 9.0 + instanceMatrix[3].y * 20.0) * 0.045 * smoothstep(0.15, -0.35, position.x);')}`;
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>${NEAR_FADE}`);
  };
  const mesh = new THREE.InstancedMesh(fishGeometry(), material, list.length);
  const color = new THREE.Color();
  list.forEach((fish, i) => mesh.setColorAt(i, color.setHex(fish.s.color[i % 2])));
  mesh.frustumCulled = false;
  scene.add(mesh);
  const o = new THREE.Object3D();
  return (t) => {
    list.forEach((fish, i) => {
      const { s, dir } = fish, a = fish.phase + dir * t * 0.32, r = s.r * fish.lane;
      const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r * 0.8;
      // ไม่ให้ปลาว่ายทะลุก้นหรือโผล่พ้นน้ำตอนวนผ่านที่ตื้น
      const y = Math.min(WATER_Y - 0.35, Math.max(terrainY(x, z) + 0.35, s.y + fish.lift * 0.7 + Math.sin(t * 0.6 + i) * 0.12));
      o.position.set(x, y, z);
      o.rotation.set(0, Math.atan2(-Math.cos(a) * 0.8 * dir, -Math.sin(a) * dir), 0);
      o.scale.setScalar(depthAt(x, z) > 0.9 ? fish.size : 0.001);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

const SEEN_FROM = [{ x: 35, z: 25, r: 22 }, { x: POOL.x, z: POOL.z, r: 12 }];
export function buildSeabed(scene, { rock, brick, metal, blocks }) {
  const rand = rng(1224);
  const clock = { value: 0 };
  const root = new THREE.Group();
  root.name = 'seabed';
  root.userData.live = true; // ซ่อนทั้งกลุ่มเมื่อมองไม่เห็นก้นน้ำ
  scene.add(root);
  buildReef(root, rand, rock);
  buildKelp(root, rand, clock);
  buildRuins(root, brick, rock, blocks);
  buildRelic(root, metal, blocks);
  const swim = buildFish(root, clock);
  return {
    update(t, eye) {
      // มองเฉียงจากไกลผิวน้ำสะท้อนจนไม่เห็นก้น จึงไม่ต้องวาด · ยิ่งบินสูงยิ่งมองทะลุน้ำได้ไกล
      root.visible = SEEN_FROM.some((c) => Math.hypot(eye.x - c.x, eye.z - c.z) < c.r + Math.max(0, eye.y));
      if (!root.visible) return;
      clock.value = t;
      swim(t);
    },
  };
}
