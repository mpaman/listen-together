// รอยตามอาวุธ: เก็บตำแหน่งโคนและปลายอาวุธจริงทุกเฟรม รอยจึงตรงกับท่าเสมอ ไม่ต้องวางมุมเอง
import * as THREE from 'three';
import { BLEND, COMPOSE } from './slots.js';

const TRAILS = 6; // สองคนถือสองมือ + เหลือสำรอง
const POINTS = 40;
const SUB = 3; // เติมจุดระหว่างเฟรม ท่าฟันเร็วมาก เฟรมต่อเฟรมจะเห็นเป็นเหลี่ยม
const VERT = /* glsl */ `
attribute vec4 aBody; attribute vec4 aCore; attribute vec2 aRun;
varying vec4 vBody; varying vec4 vCore; varying vec2 vRun;
void main() { vBody = aBody; vCore = aCore; vRun = aRun; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }
`;
const FRAG = /* glsl */ `
varying vec4 vBody; varying vec4 vCore; varying vec2 vRun;
${COMPOSE}
float cut(float d) { float w = max(fwidth(d), 1e-4); return 1. - smoothstep(-w, w, d); }
void main() {
  float old = vRun.x, v = vRun.y;
  float a = cut(old * 1.05 - v) * vBody.a;
  float c = cut(mix(.86, 1., old) - v) * vBody.a * min(vCore.a, 1.) * (1. - old);
  if (a + c < .004) discard;
  gl_FragColor = compose(vBody.rgb * (v > .55 ? 1. : .5), a * (1. - old * .5), vCore.rgb * max(1., vCore.a), c);
}
`;

const box = new THREE.Box3();
const inv = new THREE.Matrix4();
const rel = new THREE.Matrix4();
const local = new THREE.Box3();
// โคนกับปลายของอาวุธในพิกัดตัวมันเอง · วัดครั้งเดียวต่อชิ้น (ด้ามอยู่ที่ 0 ใบชี้ขึ้น +y ทุกชิ้น)
const spans = new WeakMap();
function spanOf(node) {
  if (spans.has(node)) return spans.get(node);
  node.updateWorldMatrix(true, true);
  inv.copy(node.matrixWorld).invert();
  box.makeEmpty();
  node.traverse((o) => {
    if (!o.geometry) return;
    o.geometry.computeBoundingBox();
    box.union(local.copy(o.geometry.boundingBox).applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld)));
  });
  if (box.isEmpty()) return null; // โมเดลยังโหลดไม่เสร็จ รอบหน้าค่อยวัดใหม่
  const span = { root: new THREE.Vector3(0, box.max.y * 0.35, 0), tip: new THREE.Vector3(0, box.max.y, 0) };
  spans.set(node, span);
  return span;
}
export function weaponNode(entry, side = 'r') {
  return entry.av?.weapon?.(side) ?? null;
}
export function weaponTip(entry, out, side = 'r', part = 'tip') {
  const node = weaponNode(entry, side);
  const span = node && spanOf(node);
  if (!span) return false;
  node.updateWorldMatrix(true, false);
  out.copy(span[part]).applyMatrix4(node.matrixWorld);
  return true;
}

const hermite = (a, b, c, d, t, k) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3);
};

export function createTrails(scene, { order }) {
  const verts = TRAILS * POINTS * SUB * 2;
  const geo = new THREE.BufferGeometry();
  const attr = (name, n) => {
    const a = new THREE.BufferAttribute(new Float32Array(verts * n), n);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  };
  const pos = attr('position', 3);
  const body = attr('aBody', 4);
  const core = attr('aCore', 4);
  const run = attr('aRun', 2);
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(TRAILS * POINTS * SUB * 6), 1));
  const mat = new THREE.ShaderMaterial({ ...BLEND, vertexShader: VERT, fragmentShader: FRAG });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  mesh.visible = false;
  scene.add(mesh);
  let list = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  function write(trail, now, at) {
    const { pts } = trail;
    let { v, i } = at;
    const first = v;
    for (let n = 0; n < pts.length - 1; n += 1) {
      const [p0, p1, p2, p3] = [pts[Math.max(0, n - 1)], pts[n], pts[n + 1], pts[Math.min(pts.length - 1, n + 2)]];
      const steps = n === pts.length - 2 ? SUB + 1 : SUB;
      for (let k = 0; k < steps && v < verts - 1; k += 1) {
        const t = k / SUB;
        const old = Math.min(1, (now - (p1.t + (p2.t - p1.t) * t)) / trail.keep);
        pos.setXYZ(v, hermite(p0.a, p1.a, p2.a, p3.a, t, 'x'), hermite(p0.a, p1.a, p2.a, p3.a, t, 'y'), hermite(p0.a, p1.a, p2.a, p3.a, t, 'z'));
        pos.setXYZ(v + 1, hermite(p0.b, p1.b, p2.b, p3.b, t, 'x'), hermite(p0.b, p1.b, p2.b, p3.b, t, 'y'), hermite(p0.b, p1.b, p2.b, p3.b, t, 'z'));
        for (const o of [0, 1]) {
          body.setXYZW(v + o, trail.body.r, trail.body.g, trail.body.b, trail.alpha);
          core.setXYZW(v + o, trail.core.r, trail.core.g, trail.core.b, trail.glow);
          run.setXY(v + o, old, o);
        }
        if (v > first) for (const x of [v - 2, v - 1, v, v - 1, v + 1, v]) geo.index.array[i++] = x;
        v += 2;
      }
    }
    return { v, i };
  }
  return {
    mesh,
    // ตามอาวุธของ entry ตั้งแต่ from ถึง to (วินาที) · keep = จุดหนึ่งค้างนานเท่าไร
    start(o) {
      if (list.length >= TRAILS) list.shift();
      list.push({ keep: 0.13, alpha: 0.85, glow: 1, side: 'r', ...o, pts: [] });
    },
    update(now) {
      let at = { v: 0, i: 0 };
      for (const trail of list) {
        if (now >= trail.from && now <= trail.to && weaponTip(trail.entry, a, trail.side, 'root') && weaponTip(trail.entry, b, trail.side)) trail.pts.push({ t: now, a: a.clone(), b: b.clone() });
        trail.pts = trail.pts.filter((p) => now - p.t < trail.keep).slice(-POINTS + 2);
        if (trail.pts.length > 1) at = write(trail, now, at);
      }
      list = list.filter((x) => now <= x.to || x.pts.length > 1);
      geo.setDrawRange(0, at.i);
      mesh.visible = at.i > 0;
      if (!at.i) return;
      for (const x of [pos, body, core, run, geo.index]) x.needsUpdate = true;
    },
    clear() {
      list = [];
      mesh.visible = false;
    },
    dispose() {
      scene.remove(mesh);
      geo.dispose();
      mat.dispose();
    },
  };
}
