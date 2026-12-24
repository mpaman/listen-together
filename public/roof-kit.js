// เครื่องมือปั้นฉากดาดฟ้า: ลายผิววาดบน canvas และรวมรูปทรงที่ใช้วัสดุเดียวกันเป็นก้อนเดียว
// ฉากมีของเป็นร้อยชิ้นแต่วาดแค่ไม่กี่สิบครั้ง เครื่องที่ไม่แรงจึงยังไหว
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './lounge-terrain.js';

const TAU = Math.PI * 2;
const vec = (p) => new THREE.Vector3(...p);

function paint(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

function speckle(g, count, rand, alpha) {
  for (let i = 0; i < count; i += 1) {
    g.fillStyle = rand() > 0.5 ? `rgba(255,250,240,${alpha * rand()})` : `rgba(40,25,15,${alpha * rand()})`;
    const s = 1 + rand() * 3;
    g.fillRect(rand() * 512, rand() * 512, s, s);
  }
}

const DRAW = {
  wood: () => paint(512, 512, (g) => {
    const rand = rng(190);
    for (let row = 0; row < 8; row += 1) {
      const y0 = row * 64, light = 68 + rand() * 9;
      g.fillStyle = `hsl(${26 + rand() * 5} 26% ${light}%)`;
      g.fillRect(0, y0, 512, 64);
      for (let k = 0; k < 18; k += 1) {
        const y = y0 + rand() * 64;
        g.strokeStyle = `hsla(20 38% ${light - 14}% / ${0.06 + rand() * 0.16})`;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(170, y + rand() * 8 - 4, 340, y + rand() * 8 - 4, 512, y);
        g.stroke();
      }
      g.fillStyle = `hsl(22 30% ${light - 22}%)`;
      g.fillRect(0, y0, 512, 2.5);
      g.fillRect(rand() * 512, y0, 2, 64);
    }
  }),
  pave: () => paint(512, 512, (g) => {
    const rand = rng(45);
    g.fillStyle = 'hsl(34 9% 41%)';
    g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y += 1) for (let x = -1; x < 6; x += 1) {
      g.fillStyle = `hsl(${30 + rand() * 8} 11% ${54 + rand() * 9}%)`;
      g.beginPath();
      g.roundRect(x * 96 + (y % 2) * 48 + 3, y * 64 + 3, 90, 58, 10);
      g.fill();
    }
    speckle(g, 2600, rand, 0.09);
  }),
  plaster: () => paint(512, 512, (g) => {
    const rand = rng(91);
    g.fillStyle = '#f4f1ec';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i += 1) {
      const x = rand() * 512, y = rand() * 512, r = 30 + rand() * 90, stain = g.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, `rgba(120,95,70,${0.05 + rand() * 0.07})`);
      stain.addColorStop(1, 'rgba(120,95,70,0)');
      g.fillStyle = stain;
      g.fillRect(0, 0, 512, 512);
    }
    speckle(g, 3000, rand, 0.06);
  }),
};

// ตึกในเมือง: กลางวันเห็นบานกระจก กลางคืนเปิดไฟบางห้อง สองภาพใช้ผังหน้าต่างเดียวกัน
export function cityMaps() {
  const rand = rng(33), lit = [];
  const day = paint(256, 512, (g) => {
    g.fillStyle = '#e9e6e1';
    g.fillRect(0, 0, 256, 512);
    for (let y = 0; y < 16; y += 1) for (let x = 0; x < 6; x += 1) {
      g.fillStyle = `hsl(210 14% ${34 + rand() * 22}%)`;
      g.fillRect(x * 42 + 9, y * 32 + 8, 26, 17);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(x * 42 + 7, y * 32 + 25, 30, 2.5);
      if (rand() > 0.7) lit.push([x, y, rand()]);
    }
  });
  const night = paint(256, 512, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 256, 512);
    for (const [x, y, k] of lit) {
      g.fillStyle = `hsl(${34 + k * 12} ${60 + k * 20}% ${44 + k * 26}%)`;
      g.fillRect(x * 42 + 9, y * 32 + 8, 26, 17);
    }
  });
  return { day, night };
}

// กล่องลบมุมที่ลายผิวมีขนาดเท่ากันทุกกล่อง (ลายยืดตามขนาดกล่องจะดูเป็นของคนละวัสดุ)
function roundedBox(w, h, d, round) {
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(round, Math.min(w, h, d) * 0.45));
  const { position: p, normal: n, uv } = geo.attributes;
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i));
    if (b > a && b > c) uv.setXY(i, p.getX(i), p.getZ(i));
    else if (a > c) uv.setXY(i, p.getZ(i), p.getY(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  return geo;
}

function leafGeometry() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 0.28, 0, 0.06, 0, 0.5, 0, 0, -0.5, 0, 0, 0.5, 0, -0.28, 0, 0.06], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 0, 1]).flat(), 3));
  return geo;
}

export function createRoofKit(root) {
  const batches = new Map(); // วัสดุ → รูปทรงที่รอรวม
  const mats = new Map();
  const maps = {};
  const glows = [];
  const lamps = [];
  const plants = [];
  const leaves = [];
  const sway = { value: 0 };
  const stack = [new THREE.Matrix4()];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);

  function keep(key, make) {
    if (!mats.has(key)) mats.set(key, make());
    return mats.get(key);
  }
  // kind = ลายผิว · repeat = ลายซ้ำกี่ครั้งต่อเมตร
  const mat = (color, kind = '', repeat = 1, extra = {}) => keep([color, kind, repeat, JSON.stringify(extra)].join(), () => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.88, ...extra });
    if (kind) {
      maps[kind] ??= DRAW[kind]();
      m.map = maps[kind].clone();
      m.map.repeat.set(repeat, repeat);
    }
    return m;
  });
  // ของที่สว่างขึ้นตอนค่ำ: day/night = ความสว่างสองช่วง
  const glow = (color, day, night, base = color) => keep(`glow${color},${day},${night},${base}`, () => {
    const m = new THREE.MeshStandardMaterial({ color: base, emissive: color, roughness: 0.6 });
    glows.push([m, day, night]);
    return m;
  });

  function add(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), one).premultiply(stack.at(-1)));
    if (!batches.has(material)) batches.set(material, []);
    batches.get(material).push(g);
  }
  const box = (w, h, d, material, x, y, z, { ry = 0, rx = 0, rz = 0, round = 0.03 } = {}) => add(roundedBox(w, h, d, round), material, x, y, z, rx, ry, rz);
  const cyl = (top, bottom, h, material, x, y, z, sides = 18, rx = 0) => add(new THREE.CylinderGeometry(top, bottom, h, sides), material, x, y, z, rx);
  const tube = (points, r, material, steps = 20) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vec)), steps, r, 6), material);
  function at(x, y, z, ry, run, scale = 1) {
    stack.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), one.clone().multiplyScalar(scale)).premultiply(stack.at(-1)));
    run();
    stack.pop();
  }

  function lamp(x, y, z, power, reach) {
    const light = new THREE.PointLight(0xffb46b, 0, reach, 1.7);
    light.position.set(x, y, z).applyMatrix4(stack.at(-1));
    root.add(light);
    lamps.push([light, power]);
  }
  // สายไฟราว: เส้นหย่อนกลางพร้อมหลอด
  function string(a, b, sag, count) {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2];
    const curve = new THREE.QuadraticBezierCurve3(vec(a), vec(mid), vec(b)), wire = mat(0x2f2927), bulb = glow(0xffc070, 0.25, 2.4, 0xffe9c8);
    add(new THREE.TubeGeometry(curve, 20, 0.014, 5), wire);
    for (let i = 1; i < count; i += 1) {
      const p = curve.getPoint(i / count);
      cyl(0.022, 0.026, 0.06, wire, p.x, p.y - 0.04, p.z, 8);
      add(new THREE.SphereGeometry(0.062, 10, 8), bulb, p.x, p.y - 0.115, p.z);
    }
  }
  // พุ่มไม้ = ใบแผ่นเล็กกระจายบนผิวก้อน ใบหันออกตามก้อน เงาจึงไล่นุ่มเหมือนพุ่มจริง
  function foliage(color, size, blobs, density, seed) {
    const rand = rng(seed), o = new THREE.Object3D(), base = new THREE.Color(color);
    const low = Math.min(...blobs.map((b) => b[1] - b[3])), high = Math.max(...blobs.map((b) => b[1] + b[3]));
    for (const [x, y, z, r, flat = 0.85] of blobs) {
      const count = Math.round(density * r * r / size / size * 0.42);
      for (let i = 0; i < count; i += 1) {
        const u = rand() * 2 - 1, a = rand() * TAU, k = Math.sqrt(1 - u * u), w = r * (0.78 + rand() * 0.28);
        const dir = new THREE.Vector3(k * Math.cos(a), u, k * Math.sin(a));
        const p = new THREE.Vector3(x + dir.x * w, y + dir.y * w * flat, z + dir.z * w).applyMatrix4(stack.at(-1));
        o.position.copy(p);
        o.up.set(rand() - 0.5, 1, rand() - 0.5).normalize();
        o.lookAt(p.add(dir).add(new THREE.Vector3(rand() - 0.5, rand() * 0.5, rand() - 0.5).multiplyScalar(1.1)));
        o.scale.setScalar(size * (0.7 + rand() * 0.7));
        o.updateMatrix();
        const shade = (rand() - 0.5) * 0.07 + ((y + dir.y * r) - low) / (high - low) * 0.1 - 0.06;
        leaves.push([o.matrix.clone(), base.clone().offsetHSL((rand() - 0.5) * 0.035, 0, shade)]);
      }
    }
  }

  function finish() {
    for (const [material, list] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      for (const g of list) g.dispose();
    }
    batches.clear();
    const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.95 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.sway = sway;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float sway;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 leafAt = instanceMatrix[3].xyz; transformed.x += 0.12 * sin(sway * 1.3 + leafAt.x * 1.7 + leafAt.z);');
    };
    // สลับลำดับก่อน เวลาลดคุณภาพแล้ววาดน้อยลง ใบจะบางเท่ากันทุกพุ่ม ไม่หายไปทั้งต้น
    const rand = rng(7);
    const mixed = leaves.map((leaf) => [rand(), leaf]).sort((a, b) => a[0] - b[0]).map(([, leaf]) => leaf);
    const mesh = new THREE.InstancedMesh(leafGeometry(), material, mixed.length);
    mixed.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
    plants.push(mesh);
    leaves.length = 0;
  }

  return {
    mat, glow, add, box, cyl, tube, at, lamp, string, foliage, finish,
    // night 0..1 = ไฟติดแค่ไหน (มาจากฟ้าชุดเดียวกับลานเดิม)
    light(night, time) {
      for (const [m, day, dark] of glows) m.emissiveIntensity = day + (dark - day) * night;
      for (const [l, power] of lamps) l.intensity = power * night;
      sway.value = time;
    },
    quality({ decor, lamps: on }) {
      for (const mesh of plants) mesh.count = Math.ceil(mesh.instanceMatrix.count * Math.max(0.5, decor));
      for (const [l] of lamps) l.visible = on;
    },
  };
}
