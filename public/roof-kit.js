// เครื่องมือปั้นฉากดาดฟ้า: ใช้ลายผิวนูนชุดเดียวกับลาน และรวมรูปทรงที่ใช้วัสดุเดียวกันเป็นก้อนเดียว
// ฉากมีของเป็นร้อยชิ้นแต่วาดแค่ไม่กี่สิบครั้ง เครื่องที่ไม่แรงจึงยังไหว
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const vec = (p) => new THREE.Vector3(...p);

// ของที่ชิดกล้องโปร่งเป็นจุด กล้องหมุนรอบตัวแล้วผ้าหรือใบไม้ไม่บังทั้งจอ
export const NEAR_FADE = 'if (length(vViewPosition) < 1.05 + 0.45 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;';

export function paint(w, h, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  draw(canvas.getContext('2d'));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// กล่องลบมุมที่ลายผิวมีขนาดเท่ากันทุกกล่อง (ใช้กับวัสดุที่มีภาพของตัวเอง เช่นผ้าพิมพ์ลาย)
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

// ลายผิวต่อชนิดวัสดุ: ชื่อผิวใน lounge-detail.js ขนาดหนึ่งผืน (ม.) ความนูน และตัวคูณสี (ผิวอบไว้เข้ม จึงคูณให้สว่างขึ้นก่อนย้อม)
const SKIN = {
  wood: { tex: 'plank', size: 1.1, bump: 0.012, rough: 0.72, lift: 2.5, grain: true },
  plaster: { tex: 'plaster', size: 2.4, bump: 0.014, rough: 0.92, lift: 1.25 },
  concrete: { tex: 'concrete', size: 2.6, bump: 0.012, rough: 0.9, lift: 1.5 },
  cloth: { tex: 'weave', size: 0.42, bump: 0.006, rough: 1, lift: 1.75 },
  clay: { tex: 'concrete', size: 0.7, bump: 0.003, rough: 0.85, lift: 1.55 },
  metal: { tex: 'plaster', size: 1.3, bump: 0.002, rough: 0.5, lift: 1.35, metal: 0.35 },
  soil: { tex: 'dirt', size: 0.8, bump: 0.05, rough: 1, lift: 2.2 },
  brick: { tex: 'brick', size: 1.5, bump: 0.03, rough: 0.9, lift: 1.7 },
};

export function createRoofKit(root, { landscape }) {
  const batches = new Map(); // วัสดุ → รูปทรงที่รอรวม
  const mats = new Map();
  const glows = [];
  const lamps = [];
  const sway = { value: 0 };
  let piece = 0;
  const stack = [new THREE.Matrix4()];
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);

  function keep(key, make) {
    if (!mats.has(key)) mats.set(key, make());
    return mats.get(key);
  }
  // kind = ชนิดผิว ไม่ใส่ = สีเรียบแบบพ่นหรือพลาสติก · ไม้คืนสามแนวเสี้ยน add() เลือกแนวตามด้านยาวของชิ้นเอง
  const mat = (color, kind = '', extra = {}) => keep([color, kind, JSON.stringify(extra)].join(), () => {
    if (!kind) {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
      m.userData.tint = true;
      landscape.shine(m);
      return m;
    }
    const { tex, lift, grain, ...skin } = SKIN[kind], tint = new THREE.Color(color).multiplyScalar(lift);
    const make = (axis) => landscape.surface(tex, { ...skin, ...extra, axis, tint, snow: 0, pieces: true, fade: tex === 'plank' || skin.metal ? 1.5 : 0 });
    return grain ? { axes: [make(0), make(1), make(2)] } : make(1);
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
    let skin = material;
    if (material.axes) {
      g.computeBoundingBox();
      const { x: w, y: h, z: d } = g.boundingBox.getSize(new THREE.Vector3());
      skin = material.axes[h >= w && h >= d ? 1 : w >= d ? 0 : 2];
    }
    if (!batches.has(skin)) batches.set(skin, []);
    piece = (piece * 1.618034 + 0.137) % 1;
    if (skin.defines?.PIECES !== undefined) g.setAttribute('aPiece', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(piece), 1));
    batches.get(skin).push(g);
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
  function finish() {
    for (const [material, list] of batches) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
      for (const g of list) g.dispose();
    }
    batches.clear();
  }

  return {
    mat, glow, add, box, cyl, tube, at, lamp, string, finish, sway,
    // night 0..1 = ไฟติดแค่ไหน (มาจากฟ้าชุดเดียวกับลานเดิม)
    light(night, time) {
      for (const [m, day, dark] of glows) m.emissiveIntensity = day + (dark - day) * night;
      for (const [l, power] of lamps) l.intensity = power * night;
      sway.value = time;
    },
    quality({ lamps: on }) {
      for (const [l] of lamps) l.visible = on;
    },
  };
}
