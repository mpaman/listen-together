// ต้นไม้และดอกไม้บนดาดฟ้า: ใบมีเส้นกลางใบ ก้านโค้งลงตามน้ำหนัก ดอกมีกลีบซ้อนจริง
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './lounge-terrain.js';
import { NEAR_FADE } from './roof-kit.js';

const TAU = Math.PI * 2;
const color = new THREE.Color();
const PALETTE = {
  green: [0x24401a, 0x567a30, 0x9db45a], deep: [0x17321c, 0x3a6233, 0x7a9c58], olive: [0x33421d, 0x71833c, 0xb4b768], lime: [0x3a5a1c, 0x86a63e, 0xc8d676],
};

// ใบหนึ่งใบ: กว้างกลาง ปลายแหลม พับตามเส้นกลางใบ และงอลงตาม droop · สีไล่จากโคนไปปลาย
function leaf({ len, wide, droop = 0.5, fold = 0.25, stem = 0, tip = 0.5, segs = 6 }, dark, light) {
  const pos = [], col = [], idx = [], a = new THREE.Color(dark), b = new THREE.Color(light);
  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs, body = Math.max(0, (t - stem) / (1 - stem)), w = body <= 0 ? 0.012 : wide * Math.sin(Math.PI * Math.min(1, body ** tip * 0.97 + 0.03)) + 0.004;
    const bend = droop * t * t, y = len * t * Math.cos(bend), out = len * t * Math.sin(bend) + len * 0.08 * t;
    for (const s of [-1, 0, 1]) {
      pos.push(s * w, y - (s ? 0 : fold * w * Math.sin(bend)), out - (s ? 0 : fold * w * Math.cos(bend)));
      color.copy(a).lerp(b, t * 0.55 + (s ? 0.12 : 0.42));
      col.push(color.r, color.g, color.b);
    }
    if (i < segs) for (const s of [0, 1]) { const q = i * 3 + s; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const SPECIES = {
  // ใบใหญ่ก้านยาวแบบมอนสเตอรา
  broad: (r, [d, , l]) => Array.from({ length: 13 }, (_, i) => {
    const k = i / 13, len = 0.75 + r() * 0.45;
    return leaf({ len, wide: 0.17 + r() * 0.06, droop: 0.7 + (1 - k) * 0.8 + r() * 0.3, stem: 0.42, tip: 0.72, segs: 9 }, d, l).rotateY(i * 2.4 + r() * 0.4);
  }),
  // ลิ้นมังกร ตั้งตรง ขอบเหลือง
  blade: (r) => Array.from({ length: 11 }, (_, i) => leaf({ len: 0.55 + r() * 0.5, wide: 0.05 + r() * 0.015, droop: 0.12 + r() * 0.2, fold: 0.6, tip: 0.6 }, 0x2c4a2c, 0xb9bd6a).translate(0, 0, 0.03 + r() * 0.06).rotateY(i * 2.4)),
  // เถาห้อย: หลายสายยาวไม่เท่ากัน ใบสลับซ้ายขวา โคนใบใหญ่กว่าปลายสาย
  vine: (r, [d, , l]) => Array.from({ length: 9 }, (_, i) => {
    const parts = [], len = 0.9 + r() * 1.3, a = i * 2.4, ox = Math.cos(a) * 0.13, oz = Math.sin(a) * 0.1, curl = (r() - 0.5) * 0.5, n = Math.round(len / 0.075);
    for (let q = 0; q < n; q += 1) {
      const t = q / n, y = -t * len, x = ox + curl * t * t + 0.03 * Math.sin(t * 9 + i), z = oz + 0.03 * Math.cos(t * 7 + i), size = 0.15 - t * 0.075;
      parts.push(leaf({ len: size, wide: size * 0.36, droop: 0.6 + r() * 0.6, stem: 0.15, tip: 0.6, segs: 3 }, d, l).rotateX(1.5 + r() * 0.8).rotateY(q * 2.6 + r()).translate(x, y, z));
    }
    return mergeGeometries(parts);
  }),
  // ปาล์ม: ทางใบโค้ง มีใบย่อยเรียงสองข้าง
  palm: (r, [d, , l]) => Array.from({ length: 10 }, (_, i) => {
    const parts = [], len = 0.95 + r() * 0.4, bend = 0.9 + r() * 0.7;
    for (let n = 2; n < 15; n += 1) for (const s of [-1, 1]) {
      const t = n / 15, y = len * t * Math.cos(bend * t * t), z = len * t * Math.sin(bend * t * t) + len * 0.08 * t;
      parts.push(leaf({ len: 0.34 * Math.sin(Math.PI * (0.15 + t * 0.75)), wide: 0.014, droop: 0.7, segs: 3 }, d, l).rotateX(0.6 + bend * t).rotateZ(-s * 1.05).translate(0, y, z));
    }
    parts.push(leaf({ len, wide: 0.012, droop: bend, segs: 8 }, d, l));
    return mergeGeometries(parts).rotateY(i * 2.4 + r() * 0.3);
  }),
};

// กลีบ = ใบสั้นที่หงาย · open 0 ตูม 1 บาน
const petal = (len, wide, open, y = 0) => leaf({ len, wide, droop: 0.5, fold: -0.35, tip: 1.25, segs: 3 }, 0xd8d8d8, 0xffffff).rotateX(open).translate(0, y, 0);
const ring = (n, make, turn = 0) => Array.from({ length: n }, (_, i) => make(i).rotateY((i / n) * TAU + turn));
const BLOOMS = {
  daisy: { petals: () => [...ring(13, () => petal(0.075, 0.014, 1.15)), ...ring(11, () => petal(0.062, 0.013, 0.95, 0.004), 0.2)], heart: 0.021, core: 0xe2a11e },
  rose: { petals: () => [0.15, 0.4, 0.68, 0.95].flatMap((open, k) => ring(4 + k, () => petal(0.045 + k * 0.009, 0.026 + k * 0.005, open, 0.012 - k * 0.004), k * 0.7)), heart: 0.009, core: 0xc9852a },
  paper: { petals: () => ring(3, () => petal(0.07, 0.034, 0.85)), heart: 0.009, core: 0xf4ecd0 }, // เฟื่องฟ้า
  spike: { petals: () => Array.from({ length: 9 }, (_, i) => ring(4, () => petal(0.022, 0.01, 1, i * 0.019 - 0.02), i)).flat(), heart: 0.006, core: 0x7d6aa8 }, // ลาเวนเดอร์
};

export function createPlants(root, landscape, sway) {
  const leaves = [], flowers = {}, stems = [], cards = new Map(), fading = [];
  const o = new THREE.Object3D(), rand = rng(77);

  // กระถางหรือแปลงหนึ่งจุด: kind ชนิดต้น size ความสูง
  function plant(kind, x, y, z, size, tone = 'green', seed = 1) {
    const r = rng(seed * 31 + 7);
    for (const g of SPECIES[kind](r, PALETTE[tone])) {
      g.scale(size, size, size).translate(x, y, z);
      g.setAttribute('pivot', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, (_, i) => Math.abs(g.attributes.position.getY(i) - y)), 1));
      leaves.push(g);
    }
  }
  // พุ่มใบเล็กแน่น ๆ ใช้ใบชุดเดียวกับป่าในลาน · blobs = [x,y,z,รัศมี,ความแบน]
  function bush(x, y, z, scale, tone = 'green', shape = 0, turn = 0) {
    const key = `${tone},${shape}`;
    if (!cards.has(key)) cards.set(key, []);
    cards.get(key).push({ x, y, z, scale, turn });
  }
  function flower(kind, x, y, z, hue, size = 1, face = null, stem = 0) {
    (flowers[kind] ??= []).push({ x, y, z, hue, size, face });
    if (stem) stems.push({ x, y, z, h: stem });
  }
  // ดอกกระจายบนผิวพุ่ม หันออกจากกลางพุ่ม
  function flowerCloud(kind, x, y, z, r, count, hues, size = 1, flat = 0.8) {
    for (let i = 0; i < count; i += 1) {
      const u = 0.05 + rand() * 0.95, a = rand() * TAU, k = Math.sqrt(1 - u * u), dir = new THREE.Vector3(k * Math.cos(a), u, k * Math.sin(a));
      flower(kind, x + dir.x * r, y + dir.y * r * flat, z + dir.z * r, hues[Math.floor(rand() * hues.length)], size * (0.8 + rand() * 0.45), dir);
    }
  }

  // กล้องอยู่ในกระถาง: ดอกจางหายเหมือนใบ ไม่ลอยเป็นก้อนใหญ่บังตัวเรา
  function fadeNear(material) {
    material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${NEAR_FADE}`); };
    material.customProgramCacheKey = () => 'roof-flower-fade';
    return material;
  }

  function finish() {
    const green = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5 });
    landscape.shine(green);
    green.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { sway, uSun: landscape.shared.uSun, uSunC: landscape.shared.uSunC });
      s.vertexShader = `attribute float pivot; uniform float sway;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float bend = pivot * pivot; transformed.x += bend * (0.05 * sin(sway * 1.1 + position.z * 1.3) + 0.018 * sin(sway * 3.1 + position.x * 6.0)); transformed.z += bend * 0.03 * sin(sway * 1.4 + position.x * 1.7);`)}`;
      // แดดส่องผ่านใบบาง ใบที่หันหลังให้แดดจึงเขียวสว่าง ไม่ดำ
      s.fragmentShader = `uniform vec3 uSun, uSunC;\n${s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${NEAR_FADE}`).replace('#include <opaque_fragment>', `vec3 sv = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); outgoingLight += diffuseColor.rgb * uSunC * max(-dot(normal, sv), 0.0) * vec3(0.13, 0.16, 0.05);\n#include <opaque_fragment>`)}`;
    };
    const mesh = new THREE.Mesh(mergeGeometries(leaves), green);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);

    const SHAPES = [
      [[0, 0.5, 0, 0.5], [0.3, 0.42, 0.12, 0.34], [-0.28, 0.4, -0.16, 0.36], [0.02, 0.38, -0.32, 0.32], [-0.06, 0.42, 0.32, 0.32]], // พุ่มกลม
      [[0, 0.15, 0, 0.3], [0.45, 0.1, 0.05, 0.28], [-0.42, 0.12, 0, 0.28], [0.2, -0.1, 0.1, 0.24], [-0.2, -0.16, 0.08, 0.24]], // เลื้อยแนวนอน
    ];
    for (const [key, items] of cards) {
      const [tone, shape] = key.split(',');
      const puffs = SHAPES[shape].map(([x, y, z, r]) => ({ x, y, z, rx: r, ry: r * 0.85, rz: r, n: 42, size: 0.15 }));
      const clump = new THREE.InstancedMesh(landscape.leaves(puffs, 40 + Number(shape), { x: 0, y: 0.3, z: 0 }, false), landscape.leafCards(shape === '0' ? 'round' : 'pointed', PALETTE[tone]), items.length);
      items.forEach((t, i) => {
        o.position.set(t.x, t.y, t.z); o.rotation.set(0, t.turn, 0); o.scale.setScalar(t.scale); o.updateMatrix();
        clump.setMatrixAt(i, o.matrix);
      });
      clump.castShadow = true;
      clump.frustumCulled = false;
      root.add(clump);
    }

    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    for (const [kind, items] of Object.entries(flowers)) {
      const { petals, heart, core } = BLOOMS[kind];
      const silk = fadeNear(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75 })), centre = fadeNear(new THREE.MeshStandardMaterial({ color: core, roughness: 0.9 }));
      const blooms = new THREE.InstancedMesh(mergeGeometries(petals()), silk, items.length), hearts = new THREE.InstancedMesh(new THREE.SphereGeometry(heart, 7, 4).scale(1, 0.6, 1).translate(0, 0.006, 0), centre, items.length);
      items.map((t) => [rand(), t]).sort((a, b) => a[0] - b[0]).forEach(([, t], i) => {
        dir.copy(t.face ?? up).addScaledVector(up, 0.35).normalize();
        o.position.set(t.x, t.y, t.z); o.quaternion.setFromUnitVectors(up, dir); o.rotateY(rand() * TAU); o.scale.setScalar(t.size * 0.88); o.updateMatrix();
        blooms.setMatrixAt(i, o.matrix); blooms.setColorAt(i, color.set(t.hue).offsetHSL((rand() - 0.5) * 0.025, 0, (rand() - 0.5) * 0.08));
      });
      hearts.instanceMatrix = blooms.instanceMatrix;
      blooms.castShadow = true;
      for (const m of [blooms, hearts]) { m.frustumCulled = false; root.add(m); }
      fading.push(blooms, hearts);
    }
    if (stems.length) {
      const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.006, 1, 5).translate(0, -0.5, 0), fadeNear(new THREE.MeshStandardMaterial({ color: 0x4d6b2e })), stems.length);
      stems.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(0, 0, 0); o.scale.set(1, t.h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
      m.frustumCulled = false;
      root.add(m);
    }
  }
  return {
    plant, bush, flower, flowerCloud, finish,
    // เครื่องช้า: ดอกบางลงแต่ยังเหลือทุกพุ่ม เพราะสลับลำดับไว้แล้ว
    quality(decor) { for (const m of fading) m.count = Math.ceil(m.instanceMatrix.count * Math.max(0.35, decor)); },
  };
}
