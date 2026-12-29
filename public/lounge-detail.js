import { withSurface } from './lounge-surface.js';
import { createFalls } from './lounge-falls.js';
import { flowerBeds, pebbles } from './lounge-decor.js';
import { createWater, swellAt } from './lounge-water.js';
import { buildSeabed } from './lounge-seabed.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FAN, RUG, NOOKS, HAMMOCK, WINGWRIGHT, PLATFORM, EX, EZ, NX, NZ, HR, H, HALF_X, HALF_Z, WATER_Y, PEAK, PIER, BRIDGES, STREAM,
  PATHS, FOREST, GIANT, MILL, VIEW, RUINS, CAMP, PLAZA, GROVE, POOL, PILLARS, LEVEL,
  rng, noise, hash, fbm, lerp, ss, terrainY, slope, pathK, stageDist, oceanK, polyDist, nearLawn,
} from './lounge-terrain.js';

const col = h => new THREE.Color(h);
const TIMES = {
  morning: { dir: [0.74, 0.3, 0.6], sun: 0xffc890, si: 3.4, sky: 0xb7cbe6, gnd: 0x6d6a4c, hi: 0.85, top: 0x2f6db5, mid: 0x8fb9dc, low: 0xf3cfae, glow: 0xff9d55, cl: 0xffe3c6, cd: 0x8f93ad, fire: 14, bulb: 0xffcf86, w1: 0x4f8f88, w2: 0x123f55, exp: 0.95, cover: 0.5, env: 0.4 },
  day: { dir: [0.42, 0.78, 0.46], sun: 0xfff1da, si: 4.0, sky: 0xc6d3e2, gnd: 0x85795a, hi: 1.15, top: 0x1250a4, mid: 0x4b95dc, low: 0xbcd9ee, glow: 0xfff0d0, cl: 0xffffff, cd: 0x8fa3bd, fire: 5, bulb: 0xe9dcc0, w1: 0x3f9d98, w2: 0x0b4564, exp: 0.9, cover: 0.48, env: 0.34 },
  dusk: { dir: [-0.9, 0.31, 0.3], sun: 0xff9148, si: 3.6, sky: 0xb9a3bd, gnd: 0x7c5a44, hi: 1.05, top: 0x27407f, mid: 0x9d83a8, low: 0xf6a468, glow: 0xff6a2a, cl: 0xffb784, cd: 0x5c4b6e, fire: 60, bulb: 0xffb85c, w1: 0x6b7f86, w2: 0x1d2f4f, exp: 0.95, cover: 0.46, env: 0.4 },
  night: { dir: [0.3, 0.45, -0.84], sun: 0x9fb8ee, si: 1.9, sky: 0x5671ad, gnd: 0x232c3e, hi: 0.9, top: 0x030817, mid: 0x0a1836, low: 0x1c3157, glow: 0x3a5488, cl: 0x7f96c4, cd: 0x101a33, fire: 190, bulb: 0xffb85c, w1: 0x16394a, w2: 0x04101f, exp: 1.15, cover: 0.43, env: 0.55 },
};
const GROUND = {
  green: { a: 0x4d6b24, b: 0x7c8f38, c: 0x2f4f1f, tip: 0xb2c25e },
  spring: { a: 0x57802c, b: 0x92ab4a, c: 0x3a6428, tip: 0xcbd97c },
  autumn: { a: 0x8a7434, b: 0xb3934a, c: 0x66602c, tip: 0xd9bd74 },
  snow: { a: 0x8f9a86, b: 0xb5bba8, c: 0x78866f, tip: 0xe6ecf0 },
};

export function createLandscape(scene, { renderer, camera, softwareGpu, sun, blocks }) {
const floor = [];
const reflective = new Set();
const SX = EX * 4, SZ = EZ * 4;
const splat = new Uint8Array(SX * SZ * 4);
const inner = (x, z) => Math.abs(x) < HALF_X + 6 && Math.abs(z) < HALF_Z + 6;
for (let j = 0; j < SZ; j += 1) {
  for (let i = 0; i < SX; i += 1) {
    const x = (i + 0.5) / 2 - EX, z = (j + 0.5) / 2 - EZ, y = terrainY(x, z);
    const path = inner(x, z) ? pathK(x, z) : 0;
    // ลานราบในเกมอยู่ระดับ 0 ทรายริมน้ำจึงต้องจบต่ำกว่านั้น
    const sand = Math.max(1 - ss(-0.4, -0.12, y), ss(-5, -1, oceanK(x, z)) * (1 - ss(0.6, 1.5, y)));
    const rock = ss(0.8, 1.2, slope(x, z) + (fbm(x * 0.5, z * 0.5) - 0.5) * 0.5);
    const clump = ss(0.25, 0.55, fbm(x * 0.16 + 50, z * 0.16));
    const k = (j * SX + i) * 4;
    splat[k] = path * 255;
    splat[k + 1] = Math.max(0, (0.45 + clump * 0.55) * (1 - path * 1.3) * (1 - sand * 1.4) * (1 - rock) * (1 - ss(7.6, 9.4, y))) * 255;
    splat[k + 2] = sand * 255;
    splat[k + 3] = rock * 255;
  }
}
const tSplat = new THREE.DataTexture(splat, SX, SZ, THREE.RGBAFormat);
const half = new Uint16Array(NX * NZ * 4);
for (let i = 0; i < H.length; i += 1) half[i * 4] = THREE.DataUtils.toHalfFloat(H[i]);
const tHeight = new THREE.DataTexture(half, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
const aoData = new Uint8Array(SX * SZ * 4); // ช่องแรก = เงาโคน · ช่องสอง = แสงโคมที่ตกพื้น
for (let i = 0; i < aoData.length; i += 4) aoData[i] = 255;
const tAO = new THREE.DataTexture(aoData, SX, SZ, THREE.RGBAFormat);
for (const t of [tSplat, tHeight, tAO]) { t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
// เงานุ่มใต้โคนต้นไม้และของวาง ทำให้ของดูวางอยู่บนพื้นจริง
function stampAO(x, z, r, k) {
  const i0 = Math.floor((x - r + EX) * 2), i1 = Math.ceil((x + r + EX) * 2), j0 = Math.floor((z - r + EZ) * 2), j1 = Math.ceil((z + r + EZ) * 2);
  for (let j = Math.max(0, j0); j <= Math.min(SZ - 1, j1); j += 1) for (let i = Math.max(0, i0); i <= Math.min(SX - 1, i1); i += 1) {
    const d = Math.hypot((i + 0.5) / 2 - EX - x, (j + 0.5) / 2 - EZ - z) / r;
    if (d < 1) { const q = (j * SX + i) * 4; aoData[q] = Math.max(70, aoData[q] * (1 - k * (1 - d) ** 1.5)); }
  }
  tAO.needsUpdate = true;
}

function stampLight(x, z, r) {
  for (let j = Math.floor((z - r + EZ) * 2); j <= (z + r + EZ) * 2; j += 1) for (let i = Math.floor((x - r + EX) * 2); i <= (x + r + EX) * 2; i += 1) {
    const d = Math.hypot((i + 0.5) / 2 - EX - x, (j + 0.5) / 2 - EZ - z) / r, q = (j * SX + i) * 4 + 1;
    if (d < 1) aoData[q] = Math.min(255, aoData[q] + 255 * (1 - d * d) ** 3);
  }
}

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = (x = 0) => x?.isPattern ? x : ({ value: x });
const C = () => ({ value: new THREE.Color() });

// ==================== อบลายผิว: สร้างจากสูตรตอนเปิดหน้า ไม่มีไฟล์รูป ====================
// rgb = รากที่สองของสี (กันสีมืดเป็นขั้น) · a = ความนูน ใช้ทำผิวขรุขระรับแสงจริง
const KIND = { grass: 0, dirt: 1, sand: 2, rock: 3, bark: 4, plank: 5, deck: 6, brick: 7, plaster: 8, shingle: 9, noise: 10, snow: 11, tile: 12, weave: 13, concrete: 14 };

const queue = [];
let size = 0;
const TX = (() => {
  const out = {};
  for (const name of Object.keys(KIND)) {
    const color = col(({ grass: 0xbac398, dirt: 0xa88863, sand: 0xdec292, rock: 0x898379, bark: 0x664633, snow: 0xf2f6ff, noise: 0x777777, tile: 0xcfcac2, weave: 0xd8d8d8, concrete: 0xc9c6c0 })[name] ?? 0xb88e65);
    const bytes = new Uint8Array([...color.toArray().map(v => Math.sqrt(v) * 255), 128]);
    const flat = new THREE.DataTexture(bytes, 1, 1);
    flat.needsUpdate = true;
    out[name] = { isPattern: true, value: flat, flat };
  }
  return out;
})();

function schedule(next, reset = false) {
  if (softwareGpu || (!reset && next === size)) return;
  size = next;
  queue.length = 0;
  queue.push('noise', 'snow', ...Object.keys(KIND).filter(k => k !== 'noise' && k !== 'snow'));
  if (reset) for (const slot of Object.values(TX)) {
    slot.rt?.dispose();
    slot.rt = null;
    slot.value = slot.flat;
  }
}
const bakeOne = (() => {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uKind: V(0) }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec2 vUv; uniform int uKind;
    float h1(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
    vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 37.7)); }
    float pn(vec2 p, vec2 per){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); vec2 a = mod(i, per), b = mod(i + 1.0, per);
      return mix(mix(h1(a), h1(vec2(b.x, a.y)), f.x), mix(h1(vec2(a.x, b.y)), h1(b), f.x), f.y); }
    float pf(vec2 uv, vec2 per, int oct){ float s = 0.0, w = 0.5, t = 0.0; for (int i = 0; i < 8; i++){ if (i >= oct) break; s += w * pn(uv * per + float(i) * 17.0 * 0.0, per); t += w; per *= 2.0; w *= 0.55; } return s / t; }
    // ระยะถึงเซลล์ใกล้สุดสองอันดับ + เลขประจำเซลล์ ใช้ทำกรวดและรอยแตก
    vec4 wor(vec2 uv, vec2 per){ vec2 p = uv * per, i = floor(p), f = fract(p); float a = 9.0, b = 9.0; vec2 id = vec2(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(x, y), c = mod(i + g, per), o = g + h2(c) - f; float d = dot(o, o); if (d < a){ b = a; a = d; id = c; } else if (d < b) b = d; }
      return vec4(sqrt(a), sqrt(b), h1(id + 3.1), h1(id + 9.7)); }
    // ใบหญ้าแห้งและเศษใบเป็นเส้นทับกันหลายชั้น
    vec3 strands(vec2 uv, float n, float w){ vec2 p = uv * n, i = floor(p), f = fract(p); vec3 r = vec3(0.0);
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) for (int k = 0; k < 2; k++){ vec2 g = vec2(x, y), c = mod(i + g, n) + float(k) * 51.0; vec2 o = g + h2(c) - f; float an = h1(c + 5.0) * 6.283; vec2 d = vec2(cos(an), sin(an)) * 0.62;
        float t = clamp(dot(-o, d) / dot(d, d), -1.0, 1.0); float di = length(o + d * t) / (w * (1.0 - abs(t) * 0.8)); float ht = (1.0 - di * di) * (0.4 + h1(c + 8.0) * 0.6); if (di < 1.0 && ht > r.x) r = vec3(ht, h1(c + 2.0), t); }
      return r; }
    vec3 wood(vec2 uv, float seed, out float h){ // เสี้ยนวิ่งตามแกน v พร้อมตาไม้
      float warp = pf(uv + seed, vec2(3.0, 2.0), 4); vec2 q = uv; float knot = 0.0;
      vec4 w = wor(uv + vec2(0.0, 0.0), vec2(2.0, 2.0)); if (w.z > 0.55) knot = exp(-w.x * w.x * 46.0);
      float rings = sin((q.x * 12.0 + warp * 3.2 + knot * 1.6) * 6.283) * 0.5 + 0.5;
      float fib = pn(vec2(uv.x * 160.0, uv.y * 6.0), vec2(160.0, 6.0)) * 0.6 + pn(vec2(uv.x * 320.0, uv.y * 14.0), vec2(320.0, 14.0)) * 0.4;
      float crack = smoothstep(0.80, 0.90, pn(vec2(uv.x * 46.0, uv.y * 2.0), vec2(46.0, 2.0))) * smoothstep(0.4, 0.7, pn(uv * vec2(6.0, 4.0), vec2(6.0, 4.0)));
      h = 0.62 + rings * 0.1 + fib * 0.22 - crack * 0.55 - knot * 0.18;
      vec3 c = mix(vec3(0.20, 0.115, 0.062), vec3(0.43, 0.285, 0.165), rings * 0.45 + fib * 0.55); c = mix(c, vec3(0.085, 0.045, 0.025), clamp(crack + knot * 0.8, 0.0, 1.0));
      return c * (0.82 + pf(uv, vec2(4.0, 3.0), 4) * 0.36); }
    void main(){
      vec2 uv = vUv; vec3 c = vec3(0.5); float h = 0.5;
      if (uKind == 0){ // พื้นใต้หญ้า: เป็นตัวคูณสี ฤดูเปลี่ยนสีได้
        vec3 a = strands(uv, 18.0, 0.085), b = strands(uv + 0.37, 34.0, 0.11); float soil = pf(uv, vec2(12.0), 5);
        h = max(a.x * 0.9 + 0.1, b.x * 0.62); c = vec3(0.30, 0.27, 0.21) * (0.6 + soil * 0.5);
        if (b.x > 0.03) c = mix(vec3(0.40, 0.43, 0.30), vec3(0.62, 0.60, 0.40), b.y) * (0.55 + b.x * 0.6);
        if (a.x > 0.03 && a.x * 0.9 + 0.1 > b.x * 0.62) c = mix(vec3(0.46, 0.52, 0.34), vec3(0.80, 0.74, 0.50), a.y * a.y) * (0.6 + a.x * 0.55);
      } else if (uKind == 1){ // ดินทางเดิน: ดินแน่น กรวดฝัง รอยแตกละเอียด
        float f = pf(uv, vec2(6.0), 7), g = pf(uv, vec2(64.0), 3); vec4 s = wor(uv, vec2(26.0)), t = wor(uv + 0.5, vec2(60.0)), k = wor(uv, vec2(9.0));
        c = mix(vec3(0.235, 0.155, 0.095), vec3(0.45, 0.335, 0.225), f * 0.8 + g * 0.3); h = 0.3 + f * 0.25 + g * 0.12;
        float cr = (1.0 - smoothstep(0.0, 0.05, k.y - k.x)) * smoothstep(0.56, 0.72, f) * 0.5; c *= 1.0 - cr * 0.35; h -= cr * 0.1;
        float p1 = smoothstep(0.36, 0.18, s.x) * step(0.72, s.z), p2 = smoothstep(0.42, 0.2, t.x) * step(0.7, t.z);
        c = mix(c, mix(vec3(0.30, 0.27, 0.24), vec3(0.58, 0.53, 0.46), t.w), p2); h += p2 * 0.16;
        c = mix(c, mix(vec3(0.27, 0.25, 0.235), vec3(0.60, 0.56, 0.50), s.w) * (0.8 + g * 0.4), p1); h += p1 * 0.34;
      } else if (uKind == 2){ // ทราย: ริ้วลม เม็ดทราย เปลือกหอยเล็ก
        float f = pf(uv, vec2(3.0), 5), g = pn(uv * 400.0, vec2(400.0)); float r = sin((uv.y * 11.0 + f * 2.6) * 6.283) * 0.5 + 0.5; r = pow(r, 1.4);
        vec4 s = wor(uv, vec2(24.0)); float sh = smoothstep(0.17, 0.08, s.x) * step(0.93, s.z);
        c = mix(vec3(0.50, 0.385, 0.25), vec3(0.74, 0.62, 0.45), r * 0.4 + f * 0.4 + g * 0.2); c = mix(c, vec3(0.82, 0.76, 0.68), sh); h = 0.3 + r * 0.35 + g * 0.08 + sh * 0.3;
      } else if (uKind == 3){ // หน้าผา: ชั้นหินเอียง สันคม รอยแยกไม่สม่ำเสมอ
        vec2 q = uv + (vec2(pf(uv, vec2(3.0), 5), pf(uv + 0.31, vec2(3.0), 5)) - 0.5) * 0.22;
        float f = pf(uv, vec2(5.0), 8), g = pf(uv, vec2(64.0), 3); vec4 a = wor(q, vec2(5.0, 7.0));
        float r1 = 1.0 - abs(pf(q, vec2(3.0, 5.0), 5) * 2.0 - 1.0), r2 = 1.0 - abs(pf(q + 0.4, vec2(8.0, 13.0), 4) * 2.0 - 1.0);
        float st = sin((q.y * 9.0 + pf(uv, vec2(2.0, 2.0), 4) * 3.0) * 6.283) * 0.5 + 0.5;
        float c1 = smoothstep(0.955, 0.995, r1) * smoothstep(0.35, 0.6, f), c2 = smoothstep(0.95, 1.0, r2) * 0.6;
        h = 0.12 + f * 0.42 + a.z * 0.13 + st * 0.12 + g * 0.12 + (1.0 - r1) * 0.2 - c1 * 0.34 - c2 * 0.14;
        c = mix(vec3(0.13, 0.125, 0.12), vec3(0.40, 0.375, 0.34), clamp(f * 0.75 + g * 0.3 + st * 0.12 - 0.05, 0.0, 1.0)); c = mix(c, vec3(0.34, 0.25, 0.17), smoothstep(0.50, 0.70, pf(uv + 0.6, vec2(3.0, 5.0), 5)) * 0.45); c *= (1.0 - c1 * 0.6 - c2 * 0.3) * (0.86 + a.z * 0.22);
        c = mix(c, vec3(0.42, 0.43, 0.31), smoothstep(0.60, 0.70, pf(uv + 0.2, vec2(16.0), 4)) * 0.4);
      } else if (uKind == 4){ // เปลือกไม้: ร่องลึกแนวตั้ง แผ่นแตก
        vec2 q = uv; q.x += (pf(uv, vec2(4.0, 3.0), 4) - 0.5) * 0.13; vec4 a = wor(q, vec2(11.0, 3.0)), b = wor(q, vec2(24.0, 9.0)); float fib = pf(vec2(q.x, uv.y), vec2(80.0, 10.0), 3), f = pf(uv, vec2(8.0), 5);
        float plate = smoothstep(0.02, 0.36, a.y - a.x), chip = smoothstep(0.0, 0.2, b.y - b.x); h = plate * 0.55 + chip * 0.18 + fib * 0.22;
        c = mix(vec3(0.052, 0.034, 0.024), vec3(0.30, 0.205, 0.14), clamp(h * 1.05, 0.0, 1.0)) * (0.75 + f * 0.5); c = mix(c, vec3(0.34, 0.33, 0.27), smoothstep(0.60, 0.74, pf(uv + 0.4, vec2(7.0), 5)) * plate * 0.45);
      } else if (uKind == 5){ c = wood(uv, 0.0, h);
      } else if (uKind == 6){ // พื้นเวที: แผ่นไม้ 8 แผ่นต่อผืน มีร่องและหัวตะปู
        float n = 8.0, id = floor(uv.x * n), x = fract(uv.x * n); float sh = floor(h1(vec2(id, 4.0)) * 4.0) / 4.0; float y = fract(uv.y + sh);
        c = wood(vec2(fract(uv.x * 2.0 + h1(vec2(id, 1.0))), uv.y), 0.0, h); c *= 0.78 + h1(vec2(id, 7.0)) * 0.42;
        float gap = max(smoothstep(0.035, 0.0, min(x, 1.0 - x)), smoothstep(0.004, 0.0, min(y, 1.0 - y))); vec2 nl = vec2(min(abs(x - 0.2), abs(x - 0.8)) / n, min(y, 1.0 - y) - 0.014); float nail = smoothstep(0.0034, 0.002, length(nl));
        h = mix(h, 0.0, gap); c *= 1.0 - gap * 0.9; c = mix(c, vec3(0.12, 0.115, 0.11), nail);
      } else if (uKind == 7){ // หินก่อ: ก้อนไม่เท่ากัน ปูนยาแนว
        vec2 n = vec2(4.0, 8.0); float row = floor(uv.y * n.y); vec2 p = vec2(uv.x * n.x + mod(row, 2.0) * 0.5, uv.y * n.y); vec2 id = vec2(mod(floor(p.x), n.x), row), f = fract(p); f += (vec2(pn(uv * 24.0, vec2(24.0)), pn(uv * 24.0 + 9.0, vec2(24.0))) - 0.5) * 0.07;
        vec2 e = min(f, 1.0 - f) * vec2(2.0, 1.0); float m = smoothstep(0.05, 0.15, min(e.x, e.y)); float g = pf(uv, vec2(20.0), 6), r = h1(id + 1.3);
        h = mix(0.15 + g * 0.1, 0.55 + r * 0.16 + g * 0.28, m); c = mix(vec3(0.33, 0.31, 0.275) * (0.7 + g * 0.5), mix(vec3(0.27, 0.262, 0.25), vec3(0.50, 0.465, 0.405), r) * (0.62 + g * 0.72), m);
        c = mix(c, vec3(0.17, 0.21, 0.09), smoothstep(0.56, 0.72, pf(uv + 0.7, vec2(5.0), 5)) * 0.55);
      } else if (uKind == 8){ // ผนังฉาบเก่า มีคราบน้ำและรอยร้าว
        float f = pf(uv, vec2(4.0), 7), g = pf(uv, vec2(60.0), 3); vec4 k = wor(uv + (f - 0.5) * 0.1, vec2(4.0)); float cr = (1.0 - smoothstep(0.0, 0.018, k.y - k.x)) * step(0.5, k.z); float st = pf(uv, vec2(26.0, 2.0), 4);
        h = 0.55 + f * 0.2 + g * 0.14 - cr * 0.4; c = mix(vec3(0.56, 0.50, 0.41), vec3(0.78, 0.73, 0.64), f * 0.6 + g * 0.3) * (0.82 + smoothstep(0.3, 0.6, st) * 0.18); c *= 1.0 - cr * 0.5;
      } else if (uKind == 9){ // กระเบื้องไม้ซ้อน
        vec2 n = vec2(8.0, 8.0); float row = floor(uv.y * n.y); vec2 p = vec2(uv.x * n.x + mod(row, 2.0) * 0.5, uv.y * n.y); vec2 id = vec2(mod(floor(p.x), n.x), row), f = fract(p); float r = h1(id), hh; vec3 w = wood(vec2(fract(uv.x * 1.0 + r), uv.y), 0.0, hh);
        float e = smoothstep(0.0, 0.07, min(f.x, 1.0 - f.x)); h = (1.0 - f.y) * 0.55 * e + hh * 0.25 + r * 0.12; c = w * (0.62 + r * 0.8) * (0.45 + 0.55 * e) * (0.55 + 0.45 * smoothstep(1.0, 0.72, f.y)) * 1.3;
      } else if (uKind == 11){ // หิมะ: ผิวนุ่มกับเกล็ด
        float f = pf(uv, vec2(4.0), 6), g = pn(uv * 300.0, vec2(300.0)); h = f * 0.7 + g * 0.1; c = mix(vec3(0.72, 0.79, 0.88), vec3(0.95, 0.97, 1.0), f * 0.8 + g * 0.25);
      }
      else if (uKind == 12){ // กระเบื้องปูนบนดาดฟ้า 4 แผ่นต่อผืน: สีไม่เท่ากันทุกแผ่น มุมบิ่น คราบน้ำขัง ร่องมีตะไคร่
        vec2 p = uv * 4.0, id = mod(floor(p), 4.0), f = fract(p); float g = pf(uv, vec2(48.0), 4), b = pf(uv + 0.3, vec2(5.0), 6); vec2 e = min(f, 1.0 - f); float wob = (pn(uv * 90.0, vec2(90.0)) - 0.5) * 0.012;
        float chip = smoothstep(0.10, 0.02, e.x + e.y) * step(0.55, h1(id + step(0.5, f) * 5.0)), m = smoothstep(0.012, 0.028, min(e.x, e.y) + wob) * (1.0 - chip * 0.8); vec4 s = wor(uv, vec2(70.0));
        float speck = smoothstep(0.34, 0.2, s.x) * step(0.6, s.z); c = vec3(0.52, 0.505, 0.475) * (0.80 + h1(id + 2.0) * 0.30) * (0.72 + g * 0.5); c = mix(c, vec3(0.30, 0.29, 0.27) + s.w * 0.4, speck * 0.45);
        c *= mix(0.68, 1.05, smoothstep(0.34, 0.56, b)); c = mix(mix(vec3(0.16, 0.155, 0.14), vec3(0.17, 0.20, 0.10), smoothstep(0.45, 0.6, b)), c, m); h = mix(0.12, 0.62 + h1(id + 9.0) * 0.08 + g * 0.16 - speck * 0.04, m);
      } else if (uKind == 13){ // ผ้าทอ: เส้นยืนสลับเส้นพุ่ง เส้นด้ายหนาบางไม่เท่ากัน สีกลางเกือบขาวเพื่อให้ย้อมได้ทุกสี
        vec2 p = uv * 32.0, id = mod(floor(p), 32.0), f = fract(p) - 0.5; float over = mod(id.x + id.y, 2.0); float a = over > 0.5 ? f.x : f.y, l = over > 0.5 ? f.y : f.x;
        float rnd = h1(vec2(over > 0.5 ? id.x : id.y + 40.0, 3.0)), wd = 0.40 + rnd * 0.08, body = sqrt(max(0.0, 1.0 - a * a / (wd * wd))) * (0.55 + 0.45 * cos(l * 2.8)), fib = pn(uv * vec2(256.0), vec2(256.0));
        h = body * 0.85 + fib * 0.12; c = vec3(0.72) * (0.55 + body * 0.42) * (0.88 + rnd * 0.2) * (0.9 + fib * 0.2) * (0.9 + pf(uv, vec2(3.0), 4) * 0.2);
      } else if (uKind == 14){ // คอนกรีตหล่อ: รอยแบบไม้ ฟองอากาศ คราบน้ำไหลลง
        float f = pf(uv, vec2(4.0), 7), g = pf(uv, vec2(80.0), 3), st = pf(uv, vec2(30.0, 2.0), 4), line = smoothstep(0.012, 0.0, abs(fract(uv.y * 3.0) - 0.5) / 3.0); vec4 s = wor(uv, vec2(38.0)); float hole = smoothstep(0.2, 0.08, s.x) * step(0.86, s.z);
        h = 0.55 + f * 0.14 + g * 0.16 - hole * 0.45 - line * 0.2; c = vec3(0.60, 0.59, 0.565) * (0.68 + f * 0.42 + g * 0.16) * (0.78 + smoothstep(0.28, 0.6, st) * 0.22) * (1.0 - hole * 0.5 - line * 0.25);
      }
      if (uKind == 10){ vec4 w = wor(uv, vec2(8.0)), w2 = wor(uv, vec2(20.0)); gl_FragColor = vec4(pf(uv, vec2(4.0), 7), pf(uv + 0.5, vec2(12.0), 5), 1.0 - clamp(w.x * 0.65 + w2.x * 0.35, 0.0, 1.0), pf(uv + 0.23, vec2(32.0), 3)); }
      else gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), clamp(h, 0.0, 1.0));
    }` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), s = new THREE.Scene().add(quad), cam = new THREE.Camera();
  quad.frustumCulled = false;
  return () => {
    if (!queue.length) return;
    const name = queue.shift(), slot = TX[name];
    const previous = renderer.getRenderTarget();
    const rt = new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, depthBuffer: false });
    mat.uniforms.uKind.value = KIND[name];
    renderer.setRenderTarget(rt);
    renderer.render(s, cam);
    renderer.setRenderTarget(previous);
    slot.rt?.dispose();
    slot.rt = rt;
    slot.value = rt.texture;
  };
})();
// uniform ชุดเดียวทั้งโลก: เปลี่ยนฤดู/เวลา = เปลี่ยนค่า ไม่สร้างของใหม่
const U = { uT: V(), uWind: V(still ? 0.35 : 1), uSun: V(new THREE.Vector3(0, 1, 0)), uSunC: C(), uPlayer: V(new THREE.Vector3()), tSplat: V(tSplat), tHeight: V(tHeight), tAO: V(tAO), tNoise: V(TX.noise), tSnow: V(TX.snow), gA: C(), gB: C(), gC: C(), gTip: C(), uSnow: V(), uShade: V(0.3), uLamp: C(), uBump: V(1) };
const GLSL_NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
const GLSL_BUMP = `
  vec3 bumpN(vec3 P, vec3 N, float hx, float hy){ vec3 X = dFdx(P), Y = dFdy(P), a = cross(Y, N), b = cross(N, X); float d = dot(X, a); return normalize(abs(d) * N - sign(d) * (hx * a + hy * b)); }`;
const GLSL_GROUND = `
  uniform sampler2D tSplat, tAO, tNoise; uniform vec3 gA, gB, gC; uniform float uT, uSnow, uShade;
  ${GLSL_NOISE}
  vec2 worldUv(vec2 p){ return (p + vec2(${EX}.0, ${EZ}.0)) / vec2(${EX * 2}.0, ${EZ * 2}.0); }
  vec2 heightUv(vec2 p){ return ((p + vec2(${EX}.0, ${EZ}.0)) * ${HR}.0 + 0.5) / vec2(${NX}.0, ${NZ}.0); }
  // สีหญ้าคิดจากสูตรเดียวกันทั้งผิวดินและใบหญ้า → กลืนกันพอดี
  vec3 grassCol(vec2 p){
    vec4 n = texture2D(tNoise, p * 0.012), m = texture2D(tNoise, p * 0.05 + 0.3);
    vec3 c = mix(gA, gB, smoothstep(0.36, 0.64, n.r * 0.6 + m.r * 0.4));
    return mix(c, gC, smoothstep(0.50, 0.68, m.g) * 0.6);
  }
  float cloudShade(vec2 p){ return 1.0 - uShade * smoothstep(0.50, 0.62, texture2D(tNoise, p * 0.0065 + vec2(uT * 0.0016, uT * 0.0007)).r); }`;

// วัสดุมีลายแบบฉายสามด้าน: ใช้กับไม้ หิน ผนัง ทุกชิ้นโดยไม่ต้องกาง UV · axis = แนวเสี้ยน (0 x, 1 y, 2 z)
function surf(tex, { size = 1, axis = 1, tint = 0xffffff, bump = 0.02, rough = 0.85, moss = 0, snow = 1, vertexColors = false, flat = false, fade = 0, side = THREE.FrontSide, pieces = false, metal = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: rough, metalness: metal, vertexColors, flatShading: flat, side });
  if (pieces) m.defines.PIECES = ''; // ของที่รวมก้อนแล้ว: แต่ละชิ้นต้องหยิบลายคนละช่วง ไม่งั้นไม้ทุกแผ่นลายต่อกันเป็นผืนเดียว
  m.userData.tint = !vertexColors;
  m.userData.look = [tex.uuid, size, axis, bump, moss, snow, fade, pieces].join();
  m.userData.ownSpace = true; // ลายผูกกับพิกัดของชิ้น ก้อนรวม (lounge-batch.js) จึงต้องพกพิกัดเดิมมาใน aLp
  reflective.add(m);
  const own = { tMap: V(tex), uSize: V(1 / size), uAxis: V(axis), uBumpM: V(bump), uMoss: V(moss), uFade: V(fade), uSnowK: V(snow) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = `varying vec3 vLp, vLn, vSeed; varying float vPiece;\n#ifdef PIECES\n attribute float aPiece;\n#endif\n attribute vec4 aLp; attribute vec3 aLn, aSeed;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc = vec3(1.0); vSeed = fract(modelMatrix[3].xyz * 0.37) * 7.0;
      #ifdef USE_INSTANCING
        sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vSeed = fract(instanceMatrix[3].xyz * 0.37) * 7.0;
      #endif
      vPiece = 0.5;
      #ifdef PIECES
        vSeed += aPiece * vec3(31.0, 53.0, 17.0); vPiece = aPiece;
      #endif
      vLp = position * sc; vLn = normal / sc;
      if (aLp.w < 0.5) { vLp = aLp.xyz; vLn = aLn; vSeed = aSeed; } // ชิ้นที่ไม่ได้รวมไม่มี aLp ค่าเริ่มต้นของ WebGL คือ w = 1`)}`;
    s.fragmentShader = `varying vec3 vLp, vLn, vSeed; varying float vPiece; uniform sampler2D tMap, tNoise, tSnow; uniform float uSnowK, uFade, uSize, uBumpM, uMoss, uSnow, uBump; uniform int uAxis; ${GLSL_BUMP}
      vec3 sw(vec3 p){ return uAxis == 0 ? p.yxz : uAxis == 2 ? p.xzy : p; }
      // อ่านเฉพาะด้านที่มีน้ำหนัก: ผิวส่วนใหญ่ตรงแกนเดียว ลดจาก 9 ครั้งต่อพิกเซลเหลือ 3 · ระยะเกลี่ยลายต้องส่งเข้ามาเอง เพราะในเงื่อนไขการ์ดจอคิดให้ไม่ได้
      vec4 tri(vec3 p, vec3 w, vec3 dx, vec3 dy){ vec4 c = vec4(0.0);
        if (w.x > 0.01) c += textureGrad(tMap, p.zy, dx.zy, dy.zy) * w.x;
        if (w.z > 0.01) c += textureGrad(tMap, p.xy, dx.xy, dy.xy) * w.z;
        if (w.y > 0.01) c += textureGrad(tMap, p.xz, dx.xz, dy.xz) * w.y;
        return c; }\n${s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        // ของที่คั่นระหว่างกล้องกับผู้เล่นโปร่งเป็นจุด
        if (length(vViewPosition) < uFade * (0.5 + 0.5 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453))) discard;
        vec3 tw = pow(abs(sw(normalize(vLn))), vec3(5.0)); tw /= tw.x + tw.y + tw.z; vec3 tp = sw(vLp) * uSize + vSeed;
        vec3 gx = dFdx(tp), gy = dFdy(tp); vec4 tx = tri(tp, tw, gx, gy); diffuseColor.rgb *= tx.rgb * tx.rgb * mix(0.55, 1.12, smoothstep(0.1, 0.7, tx.a)) * (0.86 + 0.28 * vPiece);
        float capK = 0.0;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness + (0.5 - tx.a) * 0.25, 0.3, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        float bx = tri(tp + gx, tw, gx, gy).a - tx.a, by = tri(tp + gy, tw, gx, gy).a - tx.a;
        normal = bumpN(-vViewPosition, normal, bx * uBumpM * uBump, by * uBumpM * uBump);
        float upK = (vec4(nonPerturbedNormal, 0.0) * viewMatrix).y;
        float mk = uMoss * smoothstep(0.35, 0.85, upK + (texture2D(tNoise, tp.xz * 0.4).g - 0.5) * 1.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.125, 0.03) * (0.6 + tx.a), mk);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.94), uSnow * uSnowK * smoothstep(0.45, 0.8, upK + (tx.a - 0.5) * 0.4));`)}`;
  };
  return m;
}
// ---------- พื้น: หญ้า ดิน ทราย หิน หิมะ ผสมกันตามความนูนจริง ----------
{
  const g = new THREE.PlaneGeometry(EX * 2, EZ * 2, NX - 1, NZ - 1).rotateX(-Math.PI / 2);
  for (let i = 0; i < H.length; i += 1) g.attributes.position.setY(i, H[i]);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const own = { tG: V(TX.grass), tD: V(TX.dirt), tS: V(TX.sand), tR: V(TX.rock), tSnow: V(TX.snow), uBump: U.uBump };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = `varying vec3 vW, vNw;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vNw = normal;')}`;
    s.fragmentShader = `varying vec3 vW, vNw; uniform sampler2D tG, tD, tS, tR, tSnow; uniform float uBump; uniform vec3 uLamp; ${GLSL_GROUND} ${GLSL_BUMP}
      vec4 rockT(vec3 w, vec3 n){ return texture2D(tR, w.zy * vec2(0.19, 0.22)) * n.x + texture2D(tR, w.xy * vec2(0.19, 0.22)) * n.z + texture2D(tR, w.xz * 0.2) * n.y; }
      // น้ำหนักของพื้นแต่ละชนิด: รอยต่อขาดเป็นธรรมชาติ เพราะส่วนที่นูนกว่าโผล่ก่อน
      vec4 wts(vec4 sp, float d, float s, float r){ float kp = smoothstep(0.38, 0.62, sp.r + (d - 0.45) * 0.5), ks = smoothstep(0.38, 0.62, sp.b + (s - 0.45) * 0.4), kr = smoothstep(0.36, 0.62, sp.a + (r - 0.5) * 0.6); return vec4(kp, ks, kr, 0.0); }
      float gh(vec3 w, vec3 n, vec4 sp){ float a = texture2D(tG, w.xz * 0.42).a, d = texture2D(tD, w.xz * 0.36).a, s = texture2D(tS, w.xz * 0.4).a, r = rockT(w, n).a; vec4 k = wts(sp, d, s, r); return mix(mix(mix(a * 0.075, s * 0.035, k.y), d * 0.07, k.x), r * 0.4, k.z); }
      \n${s.fragmentShader
      .replace('#include <color_fragment>', `
      vec2 p = vW.xz; vec4 sp = texture2D(tSplat, worldUv(p)); vec3 nw = normalize(vNw), an = pow(abs(nw), vec3(4.0)); an /= an.x + an.y + an.z;
      vec4 g1 = texture2D(tG, p * 0.42), d1 = texture2D(tD, p * 0.36), s1 = texture2D(tS, p * 0.4), r1 = rockT(vW, an); vec4 mac = texture2D(tNoise, p * 0.021), mic = texture2D(tNoise, p * 0.13);
      vec4 k = wts(sp, d1.a, s1.a, r1.a);
      vec3 c = grassCol(p) * g1.rgb * g1.rgb * 2.3 * mix(0.6, 1.15, g1.a);
      float bare = smoothstep(0.57, 0.66, mac.g + (g1.a - 0.4) * 0.12) * (1.0 - sp.g * 0.4); c = mix(c, d1.rgb * d1.rgb * 0.85, bare * 0.6);
      float wet = smoothstep(0.22, -0.30, vW.y);
      c = mix(c, s1.rgb * s1.rgb * mix(1.0, 0.42, wet) * (0.85 + mac.r * 0.3), k.y);
      c = mix(c, d1.rgb * d1.rgb * (0.72 + mic.r * 0.62), k.x);
      float redge = mix(0.72, 1.28, mac.r); vec3 rc = r1.rgb * r1.rgb * redge; rc = mix(rc, vec3(0.09, 0.12, 0.035) * (0.6 + r1.a), smoothstep(0.50, 0.64, mic.g) * smoothstep(0.25, 0.75, nw.y) * 0.8); rc *= mix(1.0, 0.5, wet);
      c = mix(c, rc, k.z);
      float cap = max(uSnow * (1.0 - smoothstep(0.35, 0.75, sp.r) * 0.55), smoothstep(7.2, 9.0, vW.y + mic.r * 2.4) * smoothstep(24.0, 18.0, length(p - vec2(${PEAK.x}.0, ${PEAK.z.toFixed(1)}))));
      float snowK = cap * smoothstep(0.42, 0.72, nw.y + (r1.a - 0.5) * 0.35 * k.z) * step(-0.35, vW.y); vec4 w1 = texture2D(tSnow, p * 0.3);
      c = mix(c, w1.rgb * w1.rgb, snowK);
      // แสงหักเหเป็นตาข่ายใต้น้ำตื้น
      float ca = 1.0 - abs(texture2D(tNoise, p * 0.17 + uT * 0.011).r - texture2D(tNoise, p * 0.2 - uT * 0.012).g) * 9.0; ca = max(ca, 0.0) * max(ca, 0.0); float dp = ${WATER_Y} - vW.y; c = mix(c, vec3(0.055, 0.12, 0.05) * (0.6 + g1.a), smoothstep(0.54, 0.64, mac.g + (mic.r - 0.5) * 0.2) * smoothstep(0.7, 1.5, dp) * 0.75);
      c *= 1.0 + max(ca, 0.0) * mix(0.9, 1.25, smoothstep(0.4, 2.0, dp)) * step(0.0, dp); c *= mix(vec3(1.0), vec3(0.5, 0.86, 0.9), smoothstep(0.0, 3.5, dp));
      float occ = texture2D(tAO, worldUv(p)).r;
      diffuseColor.rgb = c * cloudShade(p) * occ;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += c * uLamp * texture2D(tAO, worldUv(p)).g;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.5, wet * k.y); roughnessFactor = mix(roughnessFactor, 0.78, k.z); roughnessFactor = mix(roughnessFactor, 0.6, snowK);')
      .replace('#include <normal_fragment_maps>', `float h0 = gh(vW, an, sp), hx = gh(vW + dFdx(vW), an, sp) - h0, hy = gh(vW + dFdy(vW), an, sp) - h0; float bs = uBump * (1.0 - snowK * 0.94); float sn = w1.a; hx += (texture2D(tSnow, (p + dFdx(p)) * 0.3).a - sn) * 0.16 * snowK / max(bs, 0.05); hy += (texture2D(tSnow, (p + dFdy(p)) * 0.3).a - sn) * 0.16 * snowK / max(bs, 0.05);
        normal = bumpN(-vViewPosition, normal, hx * bs, hy * bs);`)}`;
  };
  const ground = new THREE.Mesh(g, m);
  reflective.add(m);
  ground.receiveShadow = true;
  ground.castShadow = true;
  scene.add(ground); floor.push(ground);
}

// ---------- หญ้า: กอชุดเดียววนตามผู้เล่น ราคาคงที่ไม่ว่าแมพใหญ่แค่ไหน ----------
const GRASS_R = 27, GRASS_MAX = 44000;
let grass;
{
  const r = rng(31);
  const pos = [], tip = [], rnd = [], idx = [];
  for (let i = 0; i < 6; i += 1) {
    const a = r() * 6.283, d = r() * 0.2, h = 0.2 + r() * 0.3, w = 0.008 + r() * 0.007, b = 0.05 + r() * 0.17, k = r(), n = pos.length / 3;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, dx = -Math.sin(a) * w, dz = Math.cos(a) * w;
    for (const [t, ww] of [[0, 1], [0.55, 0.85]]) { const bx = x + Math.cos(a) * b * t * t, bz = z + Math.sin(a) * b * t * t; pos.push(bx - dx * ww, h * t, bz - dz * ww, bx + dx * ww, h * t, bz + dz * ww); tip.push(t, t); }
    pos.push(x + Math.cos(a) * b, h * 0.96, z + Math.sin(a) * b); tip.push(1);
    for (let q = 0; q < 5; q += 1) rnd.push(k);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  g.setAttribute('aRnd', new THREE.Float32BufferAttribute(rnd, 1));
  g.setIndex(idx);
  const off = new Float32Array(GRASS_MAX * 4);
  for (let i = 0; i < GRASS_MAX; i += 1) off.set([r() * GRASS_R * 2, r() * GRASS_R * 2, r() * 6.283, r()], i * 4);
  g.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  g.instanceCount = GRASS_MAX;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `attribute vec4 aOff; attribute float aTip, aRnd; varying float vTip, vRnd, vDry; varying vec2 vP;
      uniform sampler2D tHeight; uniform float uWind; uniform vec3 uPlayer; ${GLSL_GROUND}
      float ground(vec2 q){ return texture2D(tHeight, heightUv(q)).r; }\n${s.vertexShader
      .replace('#include <beginnormal_vertex>', `
      float span = ${GRASS_R * 2}.0;
      vec2 base = uPlayer.xz + mod(aOff.xy - uPlayer.xz, span) - span * 0.5;
      float hgt = ground(base);
      vec3 gn = normalize(vec3(hgt - ground(base + vec2(0.5, 0.0)), 0.5, hgt - ground(base + vec2(0.0, 0.5))));
      vec3 objectNormal = normalize(gn + vec3(cos(aOff.z + aRnd * 6.0), 0.0, sin(aOff.z + aRnd * 6.0)) * 0.35);`)
      .replace('#include <begin_vertex>', `
      vec4 sp = texture2D(tSplat, worldUv(base));
      float dist = length(base - uPlayer.xz);
      float keep = step(aOff.w * 0.95 + 0.03, sp.g) * (1.0 - smoothstep(span * 0.34, span * 0.5, dist));
      keep *= smoothstep(${(GROVE.rug.r - 0.02).toFixed(2)}, ${(GROVE.rug.r + 0.3).toFixed(2)}, length(base - vec2(${GROVE.rug.x.toFixed(2)}, ${GROVE.rug.z.toFixed(2)}))); // หญ้าไม่แทงทะลุผ้าปู และเตี้ยลงใต้เปล
      keep *= mix(0.4, 1.0, smoothstep(1.2, 2.4, length(base - vec2(${HAMMOCK.mid.x.toFixed(2)}, ${HAMMOCK.mid.z.toFixed(2)}))));
      keep *= smoothstep(1.7, 2.1, length(base - vec2(${WINGWRIGHT.x.toFixed(2)}, ${WINGWRIGHT.z.toFixed(2)})));
      float patchH = texture2D(tNoise, base * 0.045).r;
      float sc = keep * (0.6 + sp.g * 0.45) * mix(0.65, 1.5, smoothstep(0.38, 0.62, patchH)) * (0.8 + fract(aOff.w * 17.0) * 0.45) * (1.0 - uSnow * 0.5) * smoothstep(0.5, 1.6, length(base - cameraPosition.xz));
      float ca = cos(aOff.z), sa = sin(aOff.z);
      vec3 q = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * sc; q.xz *= 1.0 + dist * 0.035;
      // คลื่นลมวิ่งผ่านทุ่ง + หญ้าแหวกตามตัวผู้เล่น
      float gust = ns(base * 0.12 - vec2(uT * 1.0, uT * 0.4)), bend = aTip * aTip;
      q.xz += bend * uWind * sc * (vec2(0.30, 0.12) * (gust - 0.2) + 0.03 * sin(uT * 3.0 + base.yx * 1.7 + aRnd * 6.0));
      vec2 away = base - uPlayer.xz; float near = 1.0 - smoothstep(0.2, 0.95, length(away));
      near *= 1.0 - smoothstep(0.4, 1.2, abs(uPlayer.y - hgt));
      q.xz += bend * near * normalize(away + 0.001) * 0.34; q.y *= 1.0 - near * 0.6;
      vec3 transformed = vec3(base.x + q.x, hgt + q.y - 0.01, base.y + q.z);
      vTip = aTip; vP = base; vRnd = aRnd; vDry = patchH;`)}`;
    s.fragmentShader = `varying float vTip, vRnd, vDry; varying vec2 vP; uniform vec3 gTip, uSun, uSunC, uLamp; ${GLSL_GROUND}\n${s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <color_fragment>', `vec3 gc = grassCol(vP); gc = mix(gc, vec3(0.78, 0.84, 0.92), uSnow * 0.55);
        vec3 bl = mix(gc * 0.42, mix(gc * 1.15, gTip, 0.25 + vRnd * 0.45), pow(max(vTip, 0.0), 0.8)); bl = mix(bl, vec3(0.50, 0.40, 0.19), step(0.86, vRnd) * (0.35 + vTip * 0.5) * (1.0 - uSnow));
        diffuseColor.rgb = bl * (0.75 + vRnd * 0.5) * cloudShade(vP) * mix(texture2D(tAO, worldUv(vP)).r, 1.0, 0.25);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uLamp * texture2D(tAO, worldUv(vP)).g;')
      // แสงลอดใบตอนมองย้อนแดด
      .replace('#include <opaque_fragment>', `vec3 vd = normalize(-vViewPosition), sv = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); outgoingLight += diffuseColor.rgb * uSunC * pow(max(dot(vd, sv), 0.0), 4.0) * vTip * 0.16;
        #include <opaque_fragment>`)}`;
  };
  grass = new THREE.Mesh(g, m);
  grass.frustumCulled = false;
  grass.receiveShadow = true;
  scene.add(grass);
}

const skyU = { uT: U.uT, tNoise: U.tNoise, uSunD: V(new THREE.Vector3()), uPhase: V(), uVisibility: V(), uMoon: V(), uFlash: V(), uTop: C(), uMid: C(), uLow: C(), uGlow: C(), uDisc: C(), uCl: C(), uCd: C(), uCover: V(0.5), uNight: V(0), uSteps: V(18), uEnv: V(0) };
const GLSL_SKY = `
  uniform sampler2D tNoise; uniform vec3 uSunD, uTop, uMid, uLow, uGlow, uDisc, uCl, uCd; uniform float uT, uCover, uNight; uniform int uSteps;
  vec3 skyBase(vec3 d){
    float y = max(d.y, 0.0); vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.26, y)); c = mix(c, uTop, smoothstep(0.1, 0.8, y));
    float mu = max(dot(d, uSunD), 0.0); c += uGlow * (pow(mu, 5.0) * 0.28 * pow(1.0 - y, 3.0) + pow(mu, 48.0) * 0.28 + pow(mu, 420.0) * 0.5);
    return c;
  }
  const float CT = 0.19; // ความหนาของชั้นเมฆ เทียบกับความสูง 1
  // q = 0 ตอนหาแสงในเมฆ ใช้แค่รูปทรงหยาบ ประหยัดครึ่งหนึ่ง
  float cloudD(vec3 p, float q){
    float h = (p.y - 1.0) / CT; vec2 w = p.xz + vec2(uT * 0.006, uT * 0.002);
    vec2 a = w * 0.085, b = vec2(w.x * 0.8 - w.y * 0.6, w.x * 0.6 + w.y * 0.8) * 0.21;
    float cov = textureLod(tNoise, a, 1.0).r * 0.62 + textureLod(tNoise, b, 1.0).r * 0.38 + (textureLod(tNoise, b * 1.7, 1.0).b - 0.55) * 0.22;
    float base = cov - (1.00 - uCover) - h * h * 0.13 - (1.0 - smoothstep(0.0, 0.14, h)) * 0.06;
    if (base < -0.09) return 0.0; // ฟ้าโล่ง ไม่ต้องอ่านลายละเอียดต่อ
    if (q < 0.5) return clamp(base * 13.0, 0.0, 1.0);
    float det = textureLod(tNoise, w * 0.55 + p.y * vec2(0.10, 0.16), 0.0).g * 0.6 + textureLod(tNoise, w * 1.3 - p.y * vec2(0.28, 0.17), 0.0).a * 0.4;
    float e = base - (det - 0.5) * 0.17;
    return clamp(e * 13.0, 0.0, 1.0);
  }
  vec4 clouds(vec3 d, float dith){
    float fade = smoothstep(0.02, 0.16, d.y); if (fade <= 0.0) return vec4(0.0);
    float mu = dot(d, uSunD), silver = pow(max(mu, 0.0), 10.0) * 0.9 + 0.12 * pow(max(mu, 0.0), 2.0);
    if (uSteps < 2){ float a = cloudD(d * (1.08 / d.y), 1.0) * fade; return vec4(mix(uCd, uCl, 0.75) * a, a); }
    float t0 = 1.0 / d.y, t1 = (1.0 + CT) / d.y, dt = (t1 - t0) / float(uSteps), t = t0 + dt * dith, T = 1.0; vec3 acc = vec3(0.0);
    for (int i = 0; i < 24; i++){
      if (i >= uSteps || T < 0.03) break; vec3 p = d * t; float n = cloudD(p, 1.0);
      if (n > 0.01){
        float tau = 0.0; for (int j = 1; j <= 2; j++){ vec3 q = p + uSunD * 0.055 * float(j); tau += q.y < 1.0 + CT ? cloudD(q, 0.0) : 0.0; }
        float h = (p.y - 1.0) / CT, lit = exp(-tau * 1.2) * (0.65 + 0.35 * h); vec3 c = mix(uCd, uCl, lit) * (0.82 + 0.25 * h) + uGlow * silver * exp(-tau * 1.7) * (1.0 - n * 0.4);
        float a = 1.0 - exp(-n * dt * 21.0 * min(1.0, d.y * 2.5 + 0.2)); acc += c * a * T; T *= 1.0 - a;
      }
      t += dt;
    }
    return vec4(acc, 1.0 - T) * fade;
  }`;
const skyMat = new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; uniform float uEnv, uPhase, uVisibility, uMoon, uFlash; ${GLSL_SKY} ${GLSL_NOISE}
    void main(){
      vec3 d = normalize(vP), c = skyBase(d); float mu = dot(d, uSunD); vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), uSunD)), up = cross(uSunD, rt);
      vec2 q = vec2(dot(d, rt), dot(d, up)); float front = step(0.0, mu), body = 0.0;
      if (uNight > 0.0 && d.y > 0.0){
        vec3 ax = normalize(vec3(0.55, 0.42, 0.72)); float bd = dot(d, ax), band = exp(-bd * bd * 14.0); vec2 st = d.xz / (1.0 + d.y);
        float dust = texture2D(tNoise, st * 0.9).r * 0.6 + texture2D(tNoise, st * 2.3 + 0.4).g * 0.4; c += uNight * band * smoothstep(0.38, 0.72, dust) * vec3(0.10, 0.12, 0.19);
        for (int i = 0; i < 2; i++){ float sc = i == 0 ? 60.0 : 130.0; vec2 g = st * sc, id = floor(g); float r = h21(id + float(i) * 19.0), k = step(i == 0 ? 0.962 : 0.94 - band * 0.12, r); vec2 o = vec2(h21(id + 3.0), h21(id + 7.0)) * 0.6 + 0.2; float s = smoothstep(i == 0 ? 0.13 : 0.16, 0.0, length(fract(g) - o));
          float tw = 0.7 + 0.3 * sin(uT * (1.5 + r * 4.0) + r * 90.0); c += uNight * k * s * s * tw * (i == 0 ? 2.6 : 0.8) * mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.86, 0.68), h21(id + 11.0)) * smoothstep(0.02, 0.25, d.y); }
        // ดวงจันทร์เป็นลูกกลม มีทะเลจันทร์ หลุม และข้างขึ้น
        vec2 m = q / 0.052; float l = length(m);
        if (front > 0.5 && l < 1.0){
          vec3 n = vec3(m, sqrt(1.0 - l * l)); vec2 mu2 = n.xy / (1.0 + n.z) * 0.5; float mare = smoothstep(0.42, 0.56, texture2D(tNoise, mu2 * 0.75 + 0.17).r), rough = texture2D(tNoise, mu2 * 1.6).g;
          float cr = 0.0; vec2 gd = vec2(0.0); for (int i = 0; i < 3; i++){ float sc = 3.0 + float(i) * 4.5; vec2 g = mu2 * sc * 2.0 + float(i) * 5.0, id = floor(g), o = vec2(h21(id), h21(id + 4.0)) * 0.5 + 0.25, e = fract(g) - o; float R = 0.13 + h21(id + 9.0) * 0.15, x = length(e) / R; if (h21(id + 2.0) > 0.74){ float rim = exp(-pow((x - 1.0) * 5.0, 2.0)), bowl = smoothstep(1.0, 0.5, x); cr += rim * 0.28 - bowl * 0.16; gd += normalize(e + 0.0001) * (bowl - rim * 0.4) * 0.45; } }
          vec3 nn = normalize(n + vec3(-gd + (rough - 0.5) * 0.35, 0.0)); float li = smoothstep(-0.05, 0.85, dot(nn, normalize(vec3(sin(uPhase), 0.08, -cos(uPhase))))); vec3 alb = mix(vec3(1.0, 0.97, 0.89), vec3(0.46, 0.48, 0.53), mare) * (0.78 + rough * 0.35 + cr);
          body = smoothstep(1.0, 0.97, l) * uVisibility * uMoon; c = mix(c, alb * alb * (li * 0.82 + 0.02) + uTop * 0.5, body);
        }
        c += uGlow * exp(-max(l - 1.0, 0.0) * 1.1) * 0.55 * (1.0 - body) * front * uVisibility * uMoon;
      }
      if (uMoon < 0.5 && uEnv < 0.5){ float l = length(q) / 0.026, disc = smoothstep(1.0, 0.93, l) * front * uVisibility; c = mix(c, uDisc * 9.0 * (0.62 + 0.38 * sqrt(max(0.0, 1.0 - l * l))), disc); c += uDisc * front * (exp(-max(l - 1.0, 0.0) * 1.3) * 1.5 + exp(-l * 0.28) * 0.35); }
      vec4 cl = clouds(d, fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584))))); c = c * (1.0 - cl.a) + cl.rgb;
      if (uEnv > 0.5) c = mix(c, uLow * vec3(0.28, 0.30, 0.18), smoothstep(0.02, -0.12, d.y));
      gl_FragColor = vec4(c + uFlash * 0.55, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 48, 32), skyMat);
sky.renderOrder = 5; // วาดหลังของทึบ ประหยัดตรงที่ถูกบัง
if (!softwareGpu) scene.add(sky);
// แสงสะท้อนรอบทิศมาจากฟ้าจริง ไม้กับหินจึงเปลี่ยนสีตามเวลา
let pmrem;
const envScene = new THREE.Scene().add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyMat));
let envRT = null;
function bakeEnv() {
  const keep = skyU.uSteps.value;
  skyU.uSteps.value = Math.min(keep, 8); skyU.uEnv.value = 1;
  pmrem ??= new THREE.PMREMGenerator(renderer);
  const next = pmrem.fromScene(envScene, 0, 0.1, 100);
  skyU.uSteps.value = keep; skyU.uEnv.value = 0;
  envRT?.dispose(); envRT = next; for (const m of reflective) {
    m.envMap = next.texture;
    m.envMapIntensity = m.userData.env ?? 0.4; // กระจกกับโลหะต้องเห็นฟ้าชัดกว่าไม้
    m.needsUpdate = true;
  }
}

// ---------- ภูเขาไกล: ผิวจริงรับแสง จางลงด้วยหมอก ----------
{
  const NA = 400, NR = 44, g = new THREE.PlaneGeometry(1, 1, NA, NR), P = g.attributes.position, color = new Float32Array(P.count * 3), c = new THREE.Color();
  const hy = (a, t) => { const x = Math.cos(a) * (2.2 + t * 2.4), z = Math.sin(a) * (2.2 + t * 2.4), sea = 1 - ss(0.5, 0.95, Math.abs(a - 0.64)); const rd = 1 - Math.abs(noise(x * 2.3 + 20, z * 2.3 + 20) * 2 - 1), rd2 = 1 - Math.abs(noise(x * 5.6 + 40, z * 5.6 + 40) * 2 - 1); return lerp(2 + ss(0.18, 0.75, t) * (14 + 44 * ss(0.25, 0.75, fbm(x * 0.9 + 4, z * 0.9 + 4))) * (0.55 + rd * 0.3 + rd2 * 0.16) - ss(0.82, 1, t) * 12, -5, sea); };
  for (let j = 0; j <= NR; j += 1) for (let i = 0; i <= NA; i += 1) {
    const k = j * (NA + 1) + i, a = i / NA * Math.PI * 2 - Math.PI, t = j / NR, R = 66 + t * 175, y = hy(a, t);
    P.setXYZ(k, Math.cos(a) * R, y, Math.sin(a) * R);
    const n = fbm(Math.cos(a) * 14 + t * 9, Math.sin(a) * 14 + t * 5);
    c.set(0x3c5230).lerp(col(0x6d6a60), ss(16, 30, y + n * 14)).lerp(col(0xe6eef5), ss(44, 56, y + n * 12)).multiplyScalar(0.8 + n * 0.4);
    color.set([c.r, c.g, c.b], k * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.computeVertexNormals();
  const m = surf(TX.rock, { size: 16, bump: 1.4, rough: 1, vertexColors: true, side: THREE.DoubleSide, tint: 0xffffff });
  m.color.setScalar(3.2);
  scene.add(new THREE.Mesh(g, m));
}


let lastBake = -Infinity;
const previousLight = new THREE.Color(-1, -1, -1), tempColor = new THREE.Color();
function updateDome(now, state) {
  const twilight = state.east > 0 ? TIMES.morning : TIMES.dusk;
  const day = ss(3, 35, state.alt), dark = ss(3, -12, state.alt);
  const blend = (slot, key) => slot.value.set(twilight[key]).lerp(tempColor.set(TIMES.day[key]), day).lerp(tempColor.set(TIMES.night[key]), dark);
  blend(skyU.uTop, 'top'); blend(skyU.uMid, 'mid'); blend(skyU.uLow, 'low');
  blend(skyU.uGlow, 'glow'); blend(skyU.uCl, 'cl'); blend(skyU.uCd, 'cd');
  blend(waterU.uW1, 'w1'); blend(waterU.uW2, 'w2');
  const visibility = state.discI * ss(0, 5, Math.abs(state.alt + 3));
  skyU.uMoon.value = Number(state.moon);
  skyU.uNight.value = state.star;
  skyU.uPhase.value = state.phase;
  skyU.uFlash.value = state.flash;
  skyU.uVisibility.value = visibility;
  skyU.uSunD.value.fromArray(state.disc).normalize();
  skyU.uDisc.value.multiplyScalar(visibility);
  skyU.uGlow.value.multiplyScalar(visibility);
  skyU.uCover.value = 0.43 + state.cloud * 0.32;
  skyU.uCl.value.multiplyScalar((1.15 - dark * 0.65) * (1 - state.rain * 0.55));
  for (const slot of [skyU.uLow, skyU.uMid, skyU.uTop]) slot.value.lerp(waterU.uFogC.value, 1 - state.discI);
  sky.position.copy(camera.position);
  const light = skyU.uMid.value;
  const change = Math.abs(light.r - previousLight.r) + Math.abs(light.g - previousLight.g) + Math.abs(light.b - previousLight.b);
  if (!softwareGpu && !queue.length && now - lastBake >= 20000 && change > 0.06) {
    bakeEnv();
    previousLight.copy(light);
    lastBake = now;
  }
}
// ---------- น้ำ: shader อยู่ใน lounge-water.js ใช้ฟ้าและหมอกชุดเดียวกับฉาก ----------
const waterU = { ...U, ...skyU, uW1: C(), uW2: C(), uFogR: V(new THREE.Vector2(40, 190)), uFogC: C() };
createWater({ scene, uniforms: waterU, glslSky: GLSL_SKY, cheap: softwareGpu });

// ---------- ของประกอบฉาก ----------
const bulbMat = new THREE.MeshBasicMaterial();
const lam = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...extra });
const WOOD = surf(TX.plank, { size: 0.9, axis: 1, bump: 0.02, fade: 4 }), WOODX = surf(TX.plank, { size: 0.9, axis: 0, bump: 0.02 }), PLANKZ = surf(TX.plank, { size: 0.8, axis: 2, bump: 0.025, tint: 0xffe8cc, fade: 2.2 });
const LOG = surf(TX.bark, { size: 0.9, axis: 1, bump: 0.05 }), LOGX = surf(TX.bark, { size: 0.9, axis: 0, bump: 0.05 });
const DECKM = surf(TX.deck, { size: 2.6, axis: 2, bump: 0.02, rough: 0.7, snow: 0.3, tint: 0xfff0dc });
const ROCKM = surf(TX.rock, { size: 2.4, bump: 0.2, moss: 0.85, rough: 0.9 }), BRICK = surf(TX.brick, { size: 2.2, bump: 0.08, moss: 0.5 }), PLASTER = surf(TX.plaster, { size: 2.6, bump: 0.02, rough: 0.9 }), SHINGLE = surf(TX.shingle, { size: 1.7, bump: 0.09, tint: 0xd98a6c });
const REDW = surf(TX.plank, { size: 0.9, axis: 1, bump: 0.015, rough: 0.6, tint: 0xff5a3c }), REDX = surf(TX.plank, { size: 0.9, axis: 0, bump: 0.015, rough: 0.6, tint: 0xff5a3c });
REDW.color.setRGB(2.3, 0.42, 0.26); REDX.color.setRGB(2.3, 0.42, 0.26);
const METAL = new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.38, metalness: 0.85 });
createFalls({ scene, uniforms: waterU, rock: ROCKM });
// ดอกไม้กับกกที่ชิดกล้องหายไป ไม่บังจอตอนเงยดูฟ้า
const nearHide = (m) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float keep = smoothstep(1.0, 2.6, length(vViewPosition));
      float grain = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453);
      if (keep <= grain) discard;`);
  };
  return m;
};
function put(geo, mat, x, y, z, { ry = 0, rx = 0, rz = 0, cast = true, parent = scene } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function inst(geo, mat, items, cast = true) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), o = new THREE.Object3D();
  items.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.rx ?? 0, t.ry ?? 0, t.rz ?? 0); o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (t.color !== undefined) m.setColorAt(i, col(t.color)); });
  m.castShadow = cast; m.receiveShadow = true;
  scene.add(m);
  return m;
}
// จัดชิ้นส่วนซ้ำในกลุ่มที่หมุนไปด้วยกันให้ใช้คำสั่งวาดเดียว
function batchParts(parent) {
  const sets = new Map();
  for (const mesh of parent.children) {
    if (!mesh.isMesh) continue;
    const key = mesh.material.uuid + mesh.geometry.type + JSON.stringify(mesh.geometry.parameters);
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(mesh);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    const first = list[0], mesh = new THREE.InstancedMesh(first.geometry, first.material, list.length);
    list.forEach((part, i) => {
      part.updateMatrix();
      mesh.setMatrixAt(i, part.matrix);
      parent.remove(part);
    });
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
}
const DECK = 0.5;
for (const b of BRIDGES) {
  const g = new THREE.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = -b.ry;
  for (let i = 0; i < 26; i += 1) { const u = (i + 0.5) / 26 - 0.5; put(new THREE.BoxGeometry(b.len / 26 * 0.93, 0.08, b.w + (hash(i, 3) - 0.5) * 0.09), PLANKZ, u * b.len, DECK + 0.6 * Math.cos(u * Math.PI) - 0.04, 0, { rz: -0.23 * Math.sin(u * Math.PI), parent: g }); }
  for (const s of [-1, 1]) {
    const line = (o, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const u = i / 12 - 0.5; return new THREE.Vector3(u * b.len, DECK + 0.6 * Math.cos(u * Math.PI) + o, s * b.w / 2); })), 40, r, 10);
    put(line(0.92, 0.06), REDX, 0, 0, 0, { parent: g }); put(line(0.5, 0.035), REDX, 0, 0, 0, { parent: g }); put(line(-0.16, 0.1), WOODX, 0, 0, 0, { parent: g });
    for (let i = 0; i <= 6; i += 1) { const u = i / 6 - 0.5; put(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 12), REDW, u * b.len, DECK + 0.6 * Math.cos(u * Math.PI) + 0.32, s * b.w / 2, { parent: g }); put(new THREE.SphereGeometry(0.075, 12, 8), METAL, u * b.len, DECK + 0.6 * Math.cos(u * Math.PI) + 1.02, s * b.w / 2, { parent: g }); }
  }
  batchParts(g); scene.add(g); floor.push(...g.children.filter(m => m.material === PLANKZ));
}
{
  const len = PIER.x1 - PIER.x0, n = Math.round(len / 0.24);
  floor.push(inst(new THREE.BoxGeometry(0.22, 0.07, PIER.w), PLANKZ, Array.from({ length: n }, (_, i) => ({ x: PIER.x0 + (i + 0.5) / n * len, y: 0.235 + hash(i, 2) * 0.012, z: PIER.z + (hash(i, 8) - 0.5) * 0.08, ry: (hash(i, 4) - 0.5) * 0.02 }))));
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(len, 0.16, 0.12), WOODX, PIER.x0 + len / 2, 0.12, PIER.z + s * 0.75);
  inst(new THREE.CylinderGeometry(0.1, 0.12, 6, 12), LOG, Array.from({ length: 10 }, (_, i) => ({ x: PIER.x0 + 0.7 + Math.floor(i / 2) * 2.3, y: -2.3, z: PIER.z + (i % 2 ? 1 : -1) * (PIER.w / 2 + 0.04) })));
}


const polyDistMin = (x, z) => Math.min(...PATHS.map(p => polyDist(p, x, z)));
function reserved(x, z, pad) {
  return nearLawn(x, z, pad)
    || Math.hypot(x - GROVE.x, z - GROVE.z) < 5 + pad || Math.hypot(x - CAMP.x, z - CAMP.z) < 4.7 + pad
    || Math.hypot(x - MILL.x, z - MILL.z) < 2 + pad || Math.hypot(x - VIEW.x, z - VIEW.z) < 3 + pad
    || (x >= 5 - pad && x <= 14 + pad && z > 20 - pad)
    || (x >= 22 - pad && x < PIER.x1 + pad && Math.abs(z - PIER.z) < 1.6 + pad);
}
// ---------- ใบไม้ ----------
// ใบจริงมีเส้นกลางใบ เส้นแขนง และสีไม่เท่ากันทุกใบ
function leafTexture(pointed, seed) {
  const S = 512, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), g = c.getContext('2d'), r = rng(seed);
  g.fillStyle = 'rgba(150,150,150,0.004)'; g.fillRect(0, 0, S, S); // กันขอบใบเป็นเส้นดำ
  const n = pointed ? 95 : 120;
  for (let i = 0; i < n; i += 1) {
    const k = 1 - i / n, a = r() * 6.283, d = Math.sqrt(k) * S * 0.36;
    const len = S * (pointed ? 0.105 + r() * 0.05 : 0.075 + r() * 0.03), wid = len * (pointed ? 0.34 : 0.62);
    g.save(); g.translate(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d); g.rotate(a + (r() - 0.5) * 1.6);
    const v = lerp(222, 120, k * 0.6 + r() * 0.4), w = (r() - 0.5) * 22, rgb = (m) => `rgb(${Math.round((v + w) * m)},${Math.round(v * m)},${Math.round((v - w) * m)})`;
    g.beginPath(); g.moveTo(-len * 0.45, 0); g.quadraticCurveTo(0, -wid, len * 0.6, 0); g.quadraticCurveTo(0, wid, -len * 0.45, 0); g.fillStyle = rgb(1); g.fill();
    g.save(); g.clip(); g.fillStyle = rgb(0.8); g.fillRect(-len, 0, len * 2, wid); g.strokeStyle = rgb(1.18); g.lineWidth = 1; for (let q = -2; q <= 2; q += 1) { g.beginPath(); g.moveTo(q * len * 0.16 - len * 0.05, 0); g.lineTo(q * len * 0.16 + len * 0.13, -wid * 0.7); g.moveTo(q * len * 0.16 - len * 0.05, 0); g.lineTo(q * len * 0.16 + len * 0.13, wid * 0.7); g.stroke(); } g.lineWidth = 1.8; g.beginPath(); g.moveTo(-len * 0.45, 0); g.lineTo(len * 0.6, 0); g.stroke(); g.restore();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const TEX = { pointed: leafTexture(true, 5), round: leafTexture(false, 9) };
function leafMaterial(map, extra) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide });
  const own = { lD: C(), lM: C(), lL: C(), ...extra };
  m.userData.pal = own;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = `uniform float uT, uWind; attribute float aSway, aTone; varying float vTone, vVar;\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTone = aTone; vec3 wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vVar = fract(instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 1.9);
      float gust = sin(uT * 0.9 + wp.x * 0.25 + wp.z * 0.18) * 0.6 + 0.4;
      transformed.x += (gust * 0.10 + sin(uT * 2.7 + wp.x * 2.1 + wp.y * 1.7) * 0.03) * aSway * uWind;
      transformed.z += sin(uT * 2.1 + wp.z * 1.9 + wp.y) * 0.035 * aSway * uWind;`)}`;
    s.fragmentShader = `uniform vec3 uSun, uSunC, lD, lM, lL; uniform float uSnow; varying float vTone, vVar;\n${s.fragmentShader
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <color_fragment>', `
        // ใบที่ชิดกล้องโปร่งเป็นจุด ไม่บังตัวละคร
        if (length(vViewPosition) < 1.4 + 2.6 * fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;
        vec3 lc = vTone < 0.5 ? mix(lD, lM, vTone * 2.0) : mix(lM, lL, vTone * 2.0 - 1.0); lc *= 0.82 + vVar * 0.36;
        lc = mix(lc, vec3(1.5, 1.6, 1.75), uSnow * smoothstep(0.45, 0.8, vTone + (diffuseColor.r - 0.3) * 0.5));
        diffuseColor.rgb *= lc * 2.15 * mix(0.6, 1.0, smoothstep(0.0, 0.55, vTone));`)
      .replace('#include <opaque_fragment>', `vec3 sv = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); float bk = pow(max(dot(normalize(-vViewPosition), sv), 0.0), 3.0) * 0.14 + max(-dot(normal, sv), 0.0) * 0.05; outgoingLight += diffuseColor.rgb * uSunC * bk * vec3(1.1, 1.15, 0.6);
        #include <opaque_fragment>`)}`;
  };
  return m;
}
const LEAF = {
  green: [[0x1c3312, 0x3d5e20, 0x7c9440], [0x1f3814, 0x486827, 0x8a9d49], [0x26381a, 0x556c2c, 0x98a352]],
  autumn: [[0x5c210f, 0xa54a1a, 0xd98a34], [0x6b3a10, 0xb9772a, 0xe0b04e], [0x51190f, 0x93331d, 0xc86636]],
  snow: [[0x1f3226, 0x3f5a42, 0x7c9078], [0x213528, 0x456047, 0x84977f], [0x1f3024, 0x3c5640, 0x788c74]],
  spring: [[0x3f6a22, 0x7fa83c, 0xc3dc78], [0x8f5268, 0xd493a9, 0xf6d3dc], [0x9a5d72, 0xdda3b5, 0xfbe2e7]],
  sakura: [[0x8f5268, 0xd493a9, 0xf6d3dc], [0x9a5d72, 0xdda3b5, 0xfbe2e7], [0x874a62, 0xcb849d, 0xf1c5d2]],
  pine: [[0x12261c, 0x27452f, 0x567048], [0x14291e, 0x2b4a32, 0x5d764c], [0x10241a, 0x24402c, 0x506a44]],
};
function foliage(puffs, r, center, lod) {
  const quad = [[-1, -1], [1, -1], [1, 1], [-1, 1]], cards = [];
  const q = new THREE.Quaternion(), roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), face = new THREE.Vector3(), v = new THREE.Vector3(), nn = new THREE.Vector3();
  const reducedDensity = softwareGpu ? 0.3 : 0.48;
  const density = lod ? reducedDensity : 1;
  const cardScale = 1 / Math.sqrt(density);
  for (const p of puffs) {
    const tone = (r() - 0.5) * 0.14, n = Math.max(5, Math.round(p.n * density));
    for (let i = 0; i < n; i += 1) {
      const y = 1 - ((i + 0.5) / n) * (p.flat ? 1.55 : 1.8), a = i * 2.39996 + r() * 0.5, s = Math.sqrt(Math.max(0, 1 - y * y));
      dir.set(Math.cos(a) * s, y, Math.sin(a) * s);
      const deep = 0.72 + r() * 0.3, cx = p.x + dir.x * p.rx * deep, cy = p.y + dir.y * p.ry * deep, cz = p.z + dir.z * p.rz * deep;
      face.copy(dir).add(v.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(p.flat ? 1.5 : 1)).normalize();
      q.setFromUnitVectors(Z, face).multiply(roll.setFromAxisAngle(Z, r() * 6.283));
      const size = p.size * (0.8 + r() * 0.45) * cardScale;
      cards.push(quad.map(([qx, qy]) => {
        v.set(qx * size, qy * size * 0.92, 0).applyQuaternion(q);
        const X = cx + v.x, Y = cy + v.y, W = cz + v.z;
        nn.set((X - p.x) / p.rx, (Y - p.y) / p.ry + 0.15, (W - p.z) / p.rz).normalize();
        nn.addScaledVector(v.set(X - center.x, Y - center.y, W - center.z).normalize(), 0.45).normalize();
        return [X, Y, W, nn.x, nn.y, nn.z, qx * 0.5 + 0.5, qy * 0.5 + 0.5, Math.min(1, Math.max(0, (Y - p.y) / p.ry * 0.5 + 0.5 + tone)), Math.max(0, Y) * 0.28 + Math.hypot(X, W) * 0.2];
      }));
    }
  }
  const at = cards.flat(), g = new THREE.BufferGeometry(), pick = (a, b) => new THREE.Float32BufferAttribute(at.flatMap((k) => k.slice(a, b)), b - a);
  g.setAttribute('position', pick(0, 3)); g.setAttribute('normal', pick(3, 6)); g.setAttribute('uv', pick(6, 8)); g.setAttribute('aTone', pick(8, 9)); g.setAttribute('aSway', pick(9, 10));
  g.setIndex(cards.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)));
  return g;
}
function limb(points, r0, r1, pal, flare = 0, segs = 8, sides = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(curve, segs, 1, sides), P = g.attributes.position, color = new Float32Array(P.count * 3), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < P.count; i += 1) {
    const t = Math.floor(i / (sides + 1)) / segs, a = (i % (sides + 1)) / sides * 6.283, o = curve.getPointAt(t);
    v.fromBufferAttribute(P, i).sub(o).multiplyScalar(lerp(r0, r1, t) * (1 + flare * Math.max(0, 1 - t * 5) ** 2 * (0.7 + 0.5 * Math.cos(a * 3)))).add(o);
    P.setXYZ(i, v.x, v.y, v.z);
    c.copy(pal[0]).lerp(pal[1], Math.min(1, t * 0.8 + hash(Math.round(a * 9), 3) * 0.35));
    color.set([c.r, c.g, c.b], i * 3);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}
const BARK = { warm: [new THREE.Color(0.75, 0.72, 0.7), new THREE.Color(1.35, 1.25, 1.12)], dark: [new THREE.Color(0.55, 0.53, 0.52), new THREE.Color(1.05, 0.98, 0.92)] };
const woodOf = (list, lod) => mergeGeometries(lod ? list.slice(0, 1) : list);
const MAKE = {
  layer(seed, lod) {
    const r = rng(seed), top = 4.3 + r() * 0.8, bend = (r() - 0.5) * 0.7, puffs = [], wood = [], segs = lod ? 4 : 12, sides = lod ? 5 : 12;
    const at = (y) => { const t = y / top; return [Math.sin(t * 2.4) * bend, y, Math.sin(t * 1.7 + 1) * bend * 0.5 - bend * 0.42]; };
    wood.push(limb([[0, -0.4, 0], at(top * 0.25), at(top * 0.55), at(top * 0.9)], 0.2, 0.05, BARK.warm, 1.1, segs, sides));
    for (let i = 0; i < 7; i += 1) {
      const t = i / 6, y = lerp(top * 0.45, top * 0.9, t), a = i * 2.4 + r() * 0.6, reach = lerp(1.3, 0.35, t) * (0.85 + r() * 0.3), s = at(y - 0.55), e = at(y), x = e[0] + Math.cos(a) * reach, z = e[2] + Math.sin(a) * reach;
      wood.push(limb([s, [lerp(s[0], x, 0.5), y - 0.28, lerp(s[2], z, 0.5)], [x, y, z]], 0.085, 0.025, BARK.warm, 0, 6, 8));
      const w = lerp(1, 0.62, t) * (0.9 + r() * 0.25);
      puffs.push({ x, y: y + 0.12, z, rx: w, ry: w * 0.42, rz: w, n: 50, size: 0.34, flat: true });
    }
    const e = at(top);
    puffs.push({ x: e[0], y: top + 0.1, z: e[2], rx: 0.6, ry: 0.42, rz: 0.6, n: 34, size: 0.32, flat: true });
    return { leaf: foliage(puffs, r, { x: 0, y: top * 0.65, z: 0 }, lod), wood: woodOf(wood, lod), tex: 'pointed' };
  },
  fluffy(seed, lod, big = 1) {
    const r = rng(seed), y0 = 2.2 + r() * 0.5, lean = (r() - 0.5) * 0.5, wood = [limb([[0, -0.4, 0], [lean * 0.1, y0 * 0.45, 0.06], [lean, y0, lean * 0.4]], 0.25, 0.14, BARK.dark, 1, lod ? 4 : 12, lod ? 5 : 14)];
    const puffs = [{ x: lean, y: y0 + 1.2, z: lean * 0.4, rx: 1.2, ry: 1.05, rz: 1.2, n: 100 * big, size: 0.36 / Math.sqrt(big) }];
    const arms = big > 1 ? 9 : 6;
    for (let i = 0; i < arms; i += 1) {
      const a = (i / arms) * 6.283 + r() * 0.5, d = (big > 1 ? 1.35 : 1) + r() * 0.3, y = y0 + 0.55 + r() * 0.75 - (big > 1 ? 0.2 : 0), x = lean + Math.cos(a) * d, z = lean * 0.4 + Math.sin(a) * d, s = 0.72 + r() * 0.25;
      puffs.push({ x, y, z, rx: s, ry: s * 0.82, rz: s, n: 52 * big, size: 0.32 / Math.sqrt(big) });
      if (i % 2 === 0 || big > 1) wood.push(limb([[lean * 0.6, y0 * 0.72, 0.03], [lerp(lean, x, 0.5), y0 + 0.1, lerp(0, z, 0.5)], [x, y, z]], 0.1, 0.03, BARK.dark, 0, 6, 8));
    }
    return { leaf: foliage(puffs, r, { x: lean, y: y0 + 0.7, z: 0 }, lod), wood: woodOf(wood, lod), tex: 'round' };
  },
  pine(seed, lod) {
    const r = rng(seed), top = 5.6 + r() * 1.2, puffs = [];
    for (let i = 0; i < 11; i += 1) {
      const t = i / 10, w = lerp(1.45, 0.16, t ** 0.9);
      puffs.push({ x: (r() - 0.5) * 0.12, y: lerp(1.25, top, t), z: (r() - 0.5) * 0.12, rx: w, ry: 0.5, rz: w, n: Math.round(lerp(60, 14, t)), size: lerp(0.42, 0.26, t), flat: true });
    }
    return { leaf: foliage(puffs, r, { x: 0, y: top * 0.4, z: 0 }, lod), wood: limb([[0, -0.4, 0], [0.04, top * 0.4, 0], [0, top, 0]], 0.2, 0.03, BARK.dark, 0.9, lod ? 3 : 12, lod ? 5 : 11), tex: 'pointed' };
  },
  bush(seed, lod) {
    const r = rng(seed), puffs = [];
    for (let i = 0; i < 4; i += 1) puffs.push({ x: (r() - 0.5) * 1.1, y: 0.32 + r() * 0.2, z: (r() - 0.5) * 1.1, rx: 0.55, ry: 0.45, rz: 0.55, n: 34, size: 0.24 });
    return { leaf: foliage(puffs, r, { x: 0, y: 0.2, z: 0 }, lod), wood: null, tex: 'round' };
  },
  giant: (seed, lod) => MAKE.fluffy(seed, lod, 2.6),
};

// ---------- วางต้นไม้ ----------
const trees = [];
{
  const r = rng(77);
  trees.push({ k: 'giant', v: 0, x: GIANT.x, z: GIANT.z, s: 2.5, ry: 1 });
  blocks.push({ x: GIANT.x, z: GIANT.z, r: 0.95, h: 10 });
  // ต้นที่ผูกเปลในป่าซากุระ ตัวชนอยู่ใน lounge-chill.js
  trees.push({ k: 'fluffy', pink: true, v: 0, x: GROVE.tree.x, z: GROVE.tree.z, s: 1.75, ry: 2 });
  const away = (p, r, x, z) => Math.hypot(x - p.x, z - p.z) > r;
  const clear = (x, z) => !reserved(x, z, 2) && stageDist(x, z) > 5 && Math.min(...PATHS.map((p) => polyDist(p, x, z))) > 2.1 && polyDist(STREAM, x, z) > 3 && away(GIANT, 8.5, x, z) && away(MILL, 6.5, x, z) && away(CAMP, 5, x, z) && away(RUINS, 6.8, x, z) && away(GROVE, 5.5, x, z) && away(VIEW, 5, x, z) && away(POOL, 5, x, z) && away({ x: -25.5, z: -21.2 }, 2.8, x, z) && away({ x: 21, z: 18.5 }, 5, x, z) && polyDist([[-14, 15], [-25, 8]], x, z) > 2.6 && polyDist([[POOL.x, POOL.z], [-11, -7]], x, z) > 3.6; // เปิดช่องมองน้ำตก
  for (let i = 0; i < 9000 && trees.length < 235; i += 1) {
    const x = (r() * 2 - 1) * (HALF_X + 12), z = (r() * 2 - 1) * (HALF_Z + 12), y = terrainY(x, z);
    const edge = Math.max(Math.abs(x) - HALF_X + 4, Math.abs(z) - HALF_Z + 4) > 0;
    let want = edge ? 0.9 : 0.012; // กลางทุ่งมีต้นเดี่ยวประปราย ขอบแมพเป็นแนวป่า
    for (const [cx, cz, rx, rz, k] of FOREST) want = Math.max(want, k * (1 - ss(0.75, 1.1, Math.hypot((x - cx) / rx, (z - cz) / rz))));
    const gap = 3.1 + r() * 1.4;
    if (r() > want || y < 0.2 || y > 8 || oceanK(x, z) > -3.5 || slope(x, z) > 0.85 || !clear(x, z) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < gap)) continue;
    const pink = Math.hypot((x - GROVE.x) / 9.5, (z - GROVE.z + 1) / 8) < 1;
    const north = y > 3.4 || z < -16;
    const k = pink ? (r() < 0.75 ? 'fluffy' : 'layer') : north && r() < 0.72 ? 'pine' : r() < 0.5 ? 'layer' : 'fluffy';
    trees.push({ k, pink, v: Math.floor(r() * 3), x, z, s: 0.9 + r() * 0.5, ry: r() * 6.283 });
    blocks.push({ x, z, r: 0.42, h: 5 * trees.at(-1).s });
  }
  const n = trees.length;
  for (let i = 0; i < 4000 && trees.length < n + 110; i += 1) {
    const t = trees[Math.floor(r() * n)], a = r() * 6.283, d = 1.5 + r() * 3.5, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d;
    if (terrainY(x, z) > 0.2 && pathK(x, z) < 0.05 && clear(x, z) && slope(x, z) < 0.8) trees.push({ k: 'bush', pink: false, v: i % 3, x, z, s: 0.7 + r() * 0.8, ry: r() * 6 });
  }
  trees.forEach((t) => { t.y = terrainY(t.x, t.z) - 0.05; });
}
const barkMat = surf(TX.bark, { size: 1.5, axis: 1, bump: 0.07, moss: 0.25, fade: 5, vertexColors: true });
// ต้นพันธุ์เดียวกันวาดครั้งเดียวทั้งแมพ: ทั้งป่ามีราวแสนสามเหลี่ยม ซอยเป็นช่องแล้วคำสั่งวาด 200 กว่าครั้งแพงกว่าของที่คัดออกได้
const treeVariants = new Map();
for (const t of trees) {
  const key = `${t.k}|${t.v}|${Boolean(t.pink)}`;
  if (!treeVariants.has(key)) treeVariants.set(key, []);
  treeVariants.get(key).push(t);
  stampAO(t.x, t.z, (t.k === 'bush' ? 1.1 : 2.2) * t.s, t.k === 'bush' ? 0.5 : 0.55);
}
const leafMats = [];
for (const list of treeVariants.values()) {
  const { k, v, pink } = list[0];
  const simplified = softwareGpu || (k !== 'giant' && !pink);
  const model = MAKE[k](100 + v * 17 + k.length, simplified);
  const leaf = leafMaterial(TEX[model.tex]);
  leaf.userData.kind = pink ? 'sakura' : k === 'pine' ? 'pine' : null;
  leaf.userData.v = v;
  leafMats.push(leaf);
  const canopy = inst(model.leaf, leaf, list, k !== 'bush');
  canopy.receiveShadow = false;
  canopy.computeBoundingSphere();
  canopy.boundingSphere.radius += 1; // ใบเปลี่ยนตำแหน่งใน shader ตามลม
  if (model.wood) inst(model.wood, barkMat, list);
}


// หินมน รูปทรงไม่ซ้ำ ผิวแตกและมีมอส
{
  const r = rng(19), sets = [[], [], []];
  const shape = (seed) => {
    const g = new THREE.SphereGeometry(1, 14, 10), P = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 1) { v.fromBufferAttribute(P, i); const n = noise(v.x * 1.5 + seed, v.y * 1.7 + v.z * 1.9 + seed) * 0.45 + noise(v.x * 3.6 + seed, v.z * 3.4 - v.y * 2.8) * 0.2; v.multiplyScalar(0.7 + n); v.y = Math.min(v.y, 0.74 + v.x * 0.16); P.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals();
    return g;
  };
  const push = (t) => sets[Math.floor(r() * 3)].push(t);
  const add = (x, z, s) => { if (reserved(x, z, s * 1.5) || polyDistMin(x, z) < s + 0.7) return; push({ x, y: terrainY(x, z) + s * 0.12, z, sx: s * 1.25, sy: s * 0.9, sz: s, ry: r() * 6 }); stampAO(x, z, s * 1.9, 0.6); if (s > 0.42) blocks.push({ x, z, r: s * 0.95, h: Math.max(1.5, s) }); };
  let n = 0;
  for (let i = 0; i < 900 && n < 34; i += 1) {
    const x = (r() * 2 - 1) * HALF_X, z = (r() * 2 - 1) * HALF_Z;
    if (pathK(x, z) > 0.02 || stageDist(x, z) < 4 || terrainY(x, z) < 0 || slope(x, z) > 0.9 || Math.hypot(x - CAMP.x, z - CAMP.z) < 5 || Math.hypot(x - GROVE.x, z - GROVE.z) < 4) continue;
    const s = 0.4 + r() ** 2 * 0.95; n += 1;
    add(x, z, s);
    for (let k = 0; k < 4; k += 1) { const a = r() * 6.283, d = s * (1.2 + r() * 0.8); add(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.08 + r() * 0.2); }
  }
  STREAM.forEach(([x, z], i) => { if (i % 2 === 0 && oceanK(x, z) < -5 && BRIDGES.every((b) => Math.hypot(b.x - x, b.z - z) > 3)) { const a = r() * 6.283; add(x + Math.cos(a) * 2.2, z + Math.sin(a) * 2.2, 0.16 + r() * 0.34); } });
  for (let i = 0; i < 13; i += 1) { const a = i / 13 * 6.283; push({ x: POOL.x + Math.cos(a) * 3.5, y: -0.4, z: POOL.z + Math.sin(a) * 3.5, s: 0.4 + r() * 0.5, ry: r() * 6 }); }
  sets.forEach((list, i) => inst(shape(i * 7.3 + 2), ROCKM, list));
  // กรวดข้างทางและริมน้ำ
  const peb = pebbles(r, reserved);
  inst(new THREE.IcosahedronGeometry(1, 0), surf(TX.rock, { size: 0.5, bump: 0, tint: 0xfff4e4 }), peb, false).userData.tiny = true;
}
// ดอกไม้: กลีบ เกสร ก้าน เป็นแปลงตามทุ่ง
const flowers = new THREE.Group();
flowers.userData.live = true; // ซ่อนทั้งกลุ่มตอนหิมะ
{
  const r = rng(63), petals = [], stem = [], eye = [];
  for (let i = 0; i < 7; i += 1) petals.push(new THREE.CircleGeometry(0.05, 7).scale(1, 0.48, 1).translate(0.05, 0, 0).rotateX(-1.25).rotateZ(0.22).rotateY(i * 0.8976));
  stem.push(new THREE.CylinderGeometry(0.005, 0.007, 0.5, 4).translate(0, -0.25, 0)); eye.push(new THREE.SphereGeometry(0.02, 7, 5).scale(1, 0.6, 1));
  const items = flowerBeds(r, reserved);
  const plain = items.map(({ color, ...t }) => t);
  for (const m of [inst(mergeGeometries(petals), nearHide(lam(0xffffff, { side: THREE.DoubleSide })), items, false), inst(stem[0], nearHide(lam(0x3f5a22)), plain, false), inst(eye[0], nearHide(lam(0xc98a1c)), plain, false)]) { m.userData.tiny = m.geometry !== undefined; flowers.add(m); }
  scene.add(flowers);
  // กกริมน้ำ
  const blades = []; for (let i = 0; i < 9; i += 1) { const a = r() * 6.283, h = 0.8 + r() * 0.8; blades.push(new THREE.ConeGeometry(0.014, h, 4).translate(0, h / 2, 0).rotateX((r() - 0.5) * 0.4).rotateZ((r() - 0.5) * 0.4).translate(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16)); }
  const tops = []; for (let i = 0; i < 3; i += 1) tops.push(new THREE.CapsuleGeometry(0.028, 0.16, 3, 7).translate((i - 1) * 0.12, 1.15 + i * 0.14, (i % 2) * 0.1), new THREE.CylinderGeometry(0.007, 0.007, 1.2 + i * 0.14, 4).translate((i - 1) * 0.12, 0.6 + i * 0.07, (i % 2) * 0.1));
  const reeds = [];
  for (let i = 0; i < 2600 && reeds.length < 150; i += 1) { const p = STREAM[Math.floor(r() * STREAM.length)], a = r() * 6.283, x = p[0] + Math.cos(a) * (1.8 + r()), z = p[1] + Math.sin(a) * (1.8 + r()), y = terrainY(x, z); if (!reserved(x, z, 0.3) && y > -0.75 && y < -0.15 && fbm(x * 0.3, z * 0.3) > 0.46 && BRIDGES.every((b) => Math.hypot(b.x - x, b.z - z) > 2.6)) reeds.push({ x, y: y - 0.05, z, ry: r() * 6, s: 0.7 + r() * 0.5 }); }
  inst(mergeGeometries(blades), nearHide(lam(0x5b6e2c, { side: THREE.DoubleSide })), reeds, false).userData.tiny = true; inst(mergeGeometries(tops), nearHide(lam(0x4a2c17)), reeds, false).userData.tiny = true;
  // ใบไม้ร่วงใต้ต้น และเห็ด
  const leaf = new THREE.CircleGeometry(0.05, 6).scale(1, 0.55, 1).rotateX(-Math.PI / 2), fallen = [], caps = [];
  for (const t of trees) { if (t.k === 'bush' || t.k === 'pine') continue; for (let i = 0; i < 9; i += 1) { const a = r() * 6.283, d = 0.4 + r() * 2.4, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (reserved(x, z, 0.1)) continue; fallen.push({ x, y: terrainY(x, z) + 0.035, z, rx: (r() - 0.5) * 0.5, ry: r() * 6, s: 0.8 + r() * 0.8, color: t.pink ? [0xf0b5c4, 0xe29bb0][i % 2] : [0x9c6a2a, 0x7d4a1f, 0x8a8034][i % 3] }); } if (r() < 0.25) for (let i = 0; i < 4; i += 1) { const a = r() * 6.283, x = t.x + Math.cos(a) * 0.6, z = t.z + Math.sin(a) * 0.6; if (reserved(x, z, 0.2)) continue; caps.push({ x, y: terrainY(x, z), z, s: 0.6 + r() * 0.7, ry: r() * 6 }); } }
  inst(leaf, lam(0xffffff, { side: THREE.DoubleSide }), fallen, false).userData.tiny = true;
  inst(new THREE.SphereGeometry(0.075, 12, 7, 0, 6.283, 0, 1.6).scale(1, 0.8, 1).translate(0, 0.1, 0), lam(0x8d3a20, { roughness: 0.45 }), caps); inst(new THREE.CylinderGeometry(0.02, 0.028, 0.12, 8).translate(0, 0.06, 0), lam(0xd9cbb0), caps);
}

function palette(season) {
  for (const m of leafMats) {
    const p = LEAF[m.userData.kind ?? season][m.userData.v];
    m.userData.pal.lD.value.set(p[0]); m.userData.pal.lM.value.set(p[1]); m.userData.pal.lL.value.set(p[2]);
  }
}
// กังหันลม: ฐานหินก่อ ตัวฉาบปูน หลังคากระเบื้องไม้ ใบผ้า
const blades = new THREE.Group();
blades.userData.live = true;
{
  const { x, z } = MILL, y = terrainY(x, z) - 0.3;
  put(new THREE.CylinderGeometry(1.05, 1.62, 4.6, 36, 8), PLASTER, x, y + 4, z);
  put(new THREE.CylinderGeometry(1.64, 1.86, 1.9, 36, 4), BRICK, x, y + 0.95, z);
  put(new THREE.ConeGeometry(1.5, 1.6, 36, 8), SHINGLE, x, y + 7, z);
  for (const [yy, rr] of [[1.94, 1.7], [6.2, 1.12]]) put(new THREE.TorusGeometry(rr, 0.07, 8, 40).rotateX(Math.PI / 2), WOODX, x, y + yy, z);
  put(new THREE.BoxGeometry(0.95, 1.75, 0.16), WOOD, x, y + 1.15, z - 1.78, { rx: 0.1 });
  for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.12, 1.95, 0.24), WOOD, x + s * 0.54, y + 1.15, z - 1.78, { rx: 0.1 });
  put(new THREE.BoxGeometry(1.3, 0.14, 0.28), WOODX, x, y + 2.12, z - 1.7);
  for (const [a, h, rr] of [[2.5, 3.6, 1.44], [3.8, 4.6, 1.3]]) { const px = x + Math.sin(a) * rr, pz = z + Math.cos(a) * rr; put(new THREE.BoxGeometry(0.46, 0.6, 0.12), WOOD, px, y + h, pz, { ry: a }); put(new THREE.PlaneGeometry(0.34, 0.48), bulbMat, px + Math.sin(a) * 0.07, y + h, pz + Math.cos(a) * 0.07, { ry: a, cast: false }); }
  blades.position.set(x, y + 5.7, z - 1.75);
  const sail = surf(TX.plaster, { size: 1.4, bump: 0.01, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i += 1) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2;
    put(new THREE.BoxGeometry(0.11, 3.6, 0.11), WOOD, 0, 1.8, 0, { parent: arm });
    for (let k = 0; k < 8; k += 1) put(new THREE.BoxGeometry(0.86, 0.045, 0.045), WOODX, 0.42, 0.95 + k * 0.36, 0, { parent: arm });
    put(new THREE.BoxGeometry(0.045, 2.6, 0.045), WOOD, 0.82, 2.2, 0, { parent: arm });
    put(new THREE.PlaneGeometry(0.78, 2.5), sail, 0.42, 2.2, -0.035, { parent: arm });
    batchParts(arm); blades.add(arm);
  }
  put(new THREE.CylinderGeometry(0.2, 0.24, 0.5, 16).rotateX(Math.PI / 2), METAL, 0, 0, 0.1, { parent: blades });
  scene.add(blades);
  blocks.push({ x, z, r: 2.1, h: 8 }); stampAO(x, z, 3.2, 0.55);
}
{
  // เสาหินใช้ช่องชนและระดับเดียวกับเส้นกระโดดจริง
  const items = PILLARS.map(([ix, iz, level]) => {
    const x = ix + 0.5, z = iz + 0.5, h = level * LEVEL;
    stampAO(x, z, 1.3, 0.55);
    return { x, z, y: (h - 0.2) / 2, sy: h - 0.2 };
  });
  inst(new THREE.CylinderGeometry(0.46, 0.52, 1, 20), BRICK, items);
  floor.push(inst(new THREE.CylinderGeometry(0.61, 0.55, 0.2, 16), ROCKM,
    items.map(t => ({ ...t, y: t.sy + 0.1, sy: 1 }))));
  const vz = VIEW.z - 1, y = terrainY(VIEW.x, vz);
  for (const s of [-1, 1]) { const x = VIEW.x + s * 2.3, yy = terrainY(x, vz); put(new THREE.CylinderGeometry(0.17, 0.2, 4.2, 20), REDW, x, yy + 1.9, vz); put(new THREE.CylinderGeometry(0.3, 0.34, 0.4, 20), ROCKM, x, yy + 0.1, vz); blocks.push({ x, z: vz, r: 0.35, h: 4.2 }); stampAO(x, vz, 1.2, 0.5); }
  const beam = new THREE.BoxGeometry(6.8, 0.26, 0.42, 20, 1, 1), P = beam.attributes.position; for (let i = 0; i < P.count; i += 1) P.setY(i, P.getY(i) + (P.getX(i) / 3.4) ** 4 * 0.24); beam.computeVertexNormals();
  put(beam, REDX, VIEW.x, y + 3.95, vz); put(beam.clone().scale(1.04, 0.6, 1.2), surf(TX.shingle, { size: 1.2, bump: 0.04, tint: 0x6b6460 }), VIEW.x, y + 4.16, vz); put(new THREE.BoxGeometry(5.6, 0.2, 0.2), REDX, VIEW.x, y + 3.2, vz); put(new THREE.BoxGeometry(0.3, 0.55, 0.12), REDW, VIEW.x, y + 3.55, vz);
}
const boat = new THREE.Group();
boat.userData.live = true;
{
  const g = new THREE.SphereGeometry(1, 30, 14, 0, 6.283, Math.PI / 2, Math.PI / 2).scale(1.8, 0.55, 0.7);
  put(g, surf(TX.plank, { size: 0.9, axis: 0, bump: 0.02, rough: 0.6, side: THREE.DoubleSide }), 0, 0.28, 0, { parent: boat });
  put(new THREE.TorusGeometry(1, 0.045, 8, 48).rotateX(Math.PI / 2).scale(1.8, 1, 0.7), REDX, 0, 0.29, 0, { parent: boat });
  for (const x of [-0.7, 0.4]) put(new THREE.BoxGeometry(0.28, 0.05, 1.22), PLANKZ, x, 0.14, 0, { parent: boat });
  for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.022, 0.022, 2, 8).rotateZ(1.35), WOODX, 0.1, 0.36, s * 0.34, { parent: boat }); put(new THREE.BoxGeometry(0.46, 0.025, 0.13), WOODX, 1.2, 0.6, s * 0.34, { rz: 0.22, parent: boat }); }
  put(new THREE.CylinderGeometry(1, 0.94, 0.05, 30).scale(1.5, 1, 0.55), PLANKZ, 0, 0.1, 0, { parent: boat, cast: false }); // พื้นเรือกันน้ำทะเลโผล่กลางลำ
  boat.position.set(32.5, WATER_Y, 21); boat.rotation.y = 0.4;
  scene.add(boat);
}
const seabed = buildSeabed(scene, { rock: ROCKM, brick: BRICK, metal: METAL, blocks });
// โคมตามทาง: เสาไม้ แขนยื่น โคมกระจก
const bulbs = [];
{
  const posts = [], arms = [];
  for (const p of PATHS) for (let i = 5; i < p.length - 2; i += 11) {
    const [x, z] = p[i], [nx, nz] = p[i + 1], l = Math.hypot(nx - x, nz - z) || 1, X = x - (nz - z) / l * 1.7, Z = z + (nx - x) / l * 1.7, y = terrainY(X, Z), ry = Math.atan2(-(x - X), -(z - Z)) + Math.PI;
    if (reserved(X, Z, 0.7) || polyDistMin(X, Z) < 0.9 || y < 0.1 || y > 8 || (Math.abs(X) < 4 && Z > 6 && Z < 21) || (Math.abs(X - 22) < 3 && Math.abs(Z - 18) < 3) || stageDist(X, Z) < 1 || posts.some((q) => Math.hypot(q.x - X, q.z - Z) < 5)) continue;
    posts.push({ x: X, y: y + 1, z: Z }); arms.push({ x: X + Math.sin(ry) * 0.2, y: y + 1.92, z: Z + Math.cos(ry) * 0.2, ry }); bulbs.push({ x: X + Math.sin(ry) * 0.42, y: y + 1.68, z: Z + Math.cos(ry) * 0.42, s: 1 }); stampAO(X, Z, 0.8, 0.6); stampLight(X + Math.sin(ry) * 0.42, Z + Math.cos(ry) * 0.42, 3.6);
  }
  inst(new THREE.CylinderGeometry(0.05, 0.075, 2.2, 10), WOOD, posts);
  inst(new THREE.BoxGeometry(0.06, 0.07, 0.6), PLANKZ, arms);
  const frame = [new THREE.ConeGeometry(0.17, 0.11, 6).translate(0, 0.17, 0), new THREE.CylinderGeometry(0.11, 0.09, 0.03, 6).translate(0, -0.14, 0), new THREE.TorusGeometry(0.025, 0.007, 6, 12).translate(0, 0.235, 0)];
  for (let i = 0; i < 6; i += 1) frame.push(new THREE.CylinderGeometry(0.007, 0.007, 0.28, 4).translate(Math.cos(i * 1.047) * 0.1, 0, Math.sin(i * 1.047) * 0.1));
  inst(mergeGeometries(frame.map((g) => g.toNonIndexed())), METAL, bulbs);
}
inst(new THREE.CylinderGeometry(0.075, 0.065, 0.2, 12), bulbMat, bulbs, false);

// กลีบ/ใบ/หิมะปลิวรอบผู้เล่น
const drift = (() => {
  const n = 260, g = new THREE.BufferGeometry(), r = rng(4), p = new Float32Array(n * 3).map(() => r());
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const u = { ...U, uC: C(), uFall: V(0.5), uAmt: V(1) };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `uniform float uT, uFall; uniform vec3 uPlayer; varying float vR; void main(){ vec3 s = vec3(44.0, 14.0, 44.0); vec3 q = position * s; q.x += uT * 1.3 + sin(uT + position.z * 40.0) * 0.6; q.y -= uT * uFall; q.z += uT * 0.4;
      q = uPlayer + mod(q - uPlayer, s) - s * vec3(0.5, 0.15, 0.5); vR = position.x; vec4 mv = viewMatrix * vec4(q, 1.0); gl_PointSize = clamp(90.0 / -mv.z, 1.0, 9.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uC; uniform float uAmt, uT; varying float vR; void main(){ if (fract(vR * 57.0) > uAmt) discard; vec2 p = gl_PointCoord - 0.5; float a = vR * 40.0 + uT * 2.0; p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p; if (length(p * vec2(1.0, 1.9)) > 0.45) discard; gl_FragColor = vec4(uC, 0.9);\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false;
  scene.add(m);
  return u;
})();



stampLight(CAMP.x, CAMP.z, 4.8);
for (const side of [-1, 1]) stampLight(side * 2.55, 7, 4);
stampLight(GROVE.tree.x, GROVE.tree.z, 3.5);
stampLight(MILL.x, MILL.z - 2, 3);
tAO.needsUpdate = true;
let seasonName, baseMap;
function splatAt(x, z, ch) { // อ่านแบบเกลี่ยสี่ช่อง ขอบบนแผนที่จะได้ไม่เป็นบันได
  const u = Math.min(SX - 1.01, Math.max(0, (x + EX) * 2 - 0.5)), v = Math.min(SZ - 1.01, Math.max(0, (z + EZ) * 2 - 0.5)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, s = (a, b) => splat[((j + b) * SX + i + a) * 4 + ch];
  return lerp(lerp(s(0, 0), s(1, 0), f), lerp(s(0, 1), s(1, 1), f), g);
}
function paintBase() {
  const W = 672, Hh = 528, cv = Object.assign(document.createElement('canvas'), { width: W, height: Hh }), g = cv.getContext('2d'), im = g.createImageData(W, Hh), p = GROUND[seasonName], c = new THREE.Color(), A = col(p.a).multiplyScalar(1.5), B = col(p.b).multiplyScalar(1.5), P = col(0xc9a878), S = col(0xf0dcae), R1 = col(0x8f9aa8), W1 = col(0x6fd8d0), W2 = col(0x2f88bd), white = col(0xf4f9ff);
  for (let j = 0; j < Hh; j += 1) for (let i = 0; i < W; i += 1) {
    const x = i / W * HALF_X * 2 - HALF_X, z = j / Hh * HALF_Z * 2 - HALF_Z, y = terrainY(x, z);
    if (y < WATER_Y) c.copy(W1).lerp(W2, ss(0.1, 2.2, WATER_Y - y));
    else {
      c.copy(A).lerp(B, ss(0.35, 0.65, fbm(x * 0.055, z * 0.055))).lerp(S, ss(90, 170, splatAt(x, z, 2))).lerp(R1, ss(90, 170, splatAt(x, z, 3))).lerp(P, ss(80, 170, splatAt(x, z, 0))).lerp(white, ss(7.4, 9, y) * (x < -16 ? 1 : 0));
      c.multiplyScalar(Math.min(1.35, Math.max(0.6, 1 + (terrainY(x - 0.8, z - 0.8) - terrainY(x + 0.8, z + 0.8)) * -0.22)));
    }
    const q = (j * W + i) * 4;
    c.convertLinearToSRGB();
    im.data.set([c.r * 255, c.g * 255, c.b * 255, 255], q);
  }
  g.putImageData(im, 0, 0);
  const sx = (x) => (x + HALF_X) / (HALF_X * 2) * W, sz = (z) => (z + HALF_Z) / (HALF_Z * 2) * Hh;
  for (const t of trees) {
    if (t.k === 'bush') continue;
    const pal = LEAF[t.pink ? 'sakura' : t.k === 'pine' ? 'pine' : seasonName][t.v], rr = (t.k === 'giant' ? 38 : 13) * Math.min(1.2, t.s);
    g.fillStyle = `#${col(pal[0]).getHexString()}`; g.beginPath(); g.arc(sx(t.x) + 2, sz(t.z) + 2, rr, 0, 7); g.fill();
    g.fillStyle = `#${col(pal[1]).getHexString()}`; g.beginPath(); g.arc(sx(t.x), sz(t.z), rr, 0, 7); g.fill();
  }
  { // เวที: ลานหินรูปพัด ฟลอร์ไม้ แถวม้านั่ง
    const cx = sx(FAN.x), cy = sz(FAN.z), px = (sx(10) - sx(0)) / 10;
    g.fillStyle = '#cbb592'; g.beginPath(); g.moveTo(sx(-8), sz(-7)); g.lineTo(sx(-8.2), sz(2)); g.arc(cx, cy, FAN.edge * px, Math.PI * 0.75, Math.PI * 0.25, true); g.lineTo(sx(8), sz(-7)); g.fill();
    for (const [spot, r, color] of [[RUG, RUG.r, '#a8583c'], ...NOOKS.map((n) => [n, 1.75, '#66774a'])]) { g.fillStyle = color; g.beginPath(); g.arc(sx(spot.x), sz(spot.z), r * px, 0, 7); g.fill(); }
    g.fillStyle = '#8f5a38'; g.fillRect(sx(-PLATFORM.hx), sz(PLATFORM.z0), sx(PLATFORM.hx) - sx(-PLATFORM.hx), sz(-3.4) - sz(PLATFORM.z0)); g.fillStyle = '#d92b3a'; g.fillRect(sx(-4.2), sz(-7), sx(4.2) - sx(-4.2), 8);
  }
  g.fillStyle = '#8a5a3c'; g.fillRect(sx(PIER.x0), sz(PIER.z - 1), sx(PIER.x1) - sx(PIER.x0), 16);
  for (const b of BRIDGES) { g.save(); g.translate(sx(b.x), sz(b.z)); g.rotate(b.ry); g.fillRect(-b.len * 4, -10, b.len * 8, 20); g.restore(); }
  return cv;
}
function setSeason(season) {
  seasonName = season;
  baseMap = null;
  const g = GROUND[season];
  U.gA.value.set(g.a); U.gB.value.set(g.b); U.gC.value.set(g.c); U.gTip.value.set(g.tip);
  U.uSnow.value = Number(season === 'snow');
  flowers.visible = !U.uSnow.value;
  palette(season);
  drift.uC.value.set({ green: 0xf4e3e6, spring: 0xf7bfd0, autumn: 0xc8792c, snow: 0xffffff }[season]);
  drift.uFall.value = U.uSnow.value ? 1.2 : 0.25;
  drift.uAmt.value = { snow: 1, spring: 0.7, autumn: 0.5 }[season] ?? 0.1;
}
setSeason('green');
waterU.uW1.value.set(0x3f9d98); waterU.uW2.value.set(0x0b4564);
skyU.uTop.value.set(0x1250a4); skyU.uMid.value.set(0x4b95dc);
renderer.domElement.addEventListener('webglcontextrestored', () => {
  schedule(size, true);
  previousLight.setRGB(-1, -1, -1);
  lastBake = -Infinity; // ไม่งั้นโลหะกับกระจกไม่มีแสงสะท้อนจนกว่าจะครบรอบ 20 วินาที
  envRT?.dispose();
  envRT = null;
  pmrem?.dispose();
  pmrem = null;
  for (const m of reflective) { m.envMap = null; m.needsUpdate = true; }
});
return {
  floor,
  materials: { WOOD, WOODX, PLANKZ, ROCKM, BRICK, METAL, DECKM, PAVE: surf(TX.brick, { size: 3.4, bump: 0.035, moss: 0.12, snow: 0.35, tint: 0xf2dfc4 }), CURB: surf(TX.rock, { size: 2, bump: 0.08, moss: 0.25, tint: 0xd9cdb8 }), TILE: surf(TX.deck, { size: 2.2, bump: 0.02, rough: 0.6, snow: 0.2, tint: 0xffe2bd }) },
  // พุ่มพันธุ์เดียวกับในป่า ใช้ปลูกในกระถางและแปลงรอบเวที · วาดครั้งเดียวทุกพุ่ม
  shrub(items) {
    const t = MAKE.bush(31, true), leaf = leafMaterial(TEX[t.tex]);
    leaf.userData.v = 1;
    leafMats.push(leaf);
    return inst(t.leaf, leaf, items);
  },
  chart: () => baseMap ??= paintBase(),
  road: (x, z) => splatAt(x, z, 0) > 155,
  // ของที่ปั้นด้วยวัสดุชุดเก่า: เปลี่ยนเป็นวัสดุที่รับแสงฟ้าเหมือนพื้นและต้นไม้ ไม่งั้นสีจะแบนและดูแปะอยู่บนฉาก
  adopt(root) {
    const made = new Map();
    root.traverse((mesh) => {
      const old = mesh.material;
      if (!mesh.isMesh || Array.isArray(old) || reflective.has(old)) return;
      const kind = old.userData.surfaceKind;
      const custom = Object.hasOwn(old, 'onBeforeCompile') && !kind;
      if (custom || !(old.isMeshLambertMaterial || old.isMeshPhongMaterial || old.isMeshStandardMaterial)) return;
      if (['wood', 'stone', 'bark'].includes(kind)) {
        mesh.geometry.computeBoundingBox();
        const { x, y, z } = mesh.geometry.boundingBox.getSize(new THREE.Vector3());
        const axis = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
        if (kind === 'stone') mesh.material = ROCKM;
        else if (kind === 'bark') mesh.material = axis === 0 ? LOGX : LOG;
        else mesh.material = [WOODX, WOOD, PLANKZ][axis];
        mesh.receiveShadow = true;
        return;
      }
      if (!made.has(old)) {
        const next = old.isMeshStandardMaterial ? old : new THREE.MeshStandardMaterial({
          color: old.color, map: old.map, side: old.side, flatShading: old.flatShading, vertexColors: old.vertexColors,
          transparent: old.transparent, opacity: old.opacity, alphaTest: old.alphaTest, depthWrite: old.depthWrite,
          roughness: old.isMeshPhongMaterial ? 0.35 : 0.88, metalness: old.isMeshPhongMaterial ? 0.45 : 0,
        });
        if (next !== old && kind) withSurface(next, kind);
        next.userData.tint = next !== old; // วัสดุใหม่ไม่มีใครถือไว้เปลี่ยนสีทีหลัง
        if (envRT) Object.assign(next, { envMap: envRT.texture, envMapIntensity: 0.4 });
        reflective.add(next);
        made.set(old, next);
      }
      mesh.material = made.get(old);
      mesh.receiveShadow = true;
    });
  },
  // ต้นสนพันธุ์เดียวกับป่า ใช้ทำต้นคริสต์มาส · คืนความสูงกับรัศมีพุ่มไว้วางของประดับ
  fir(parent, x, z, scale) {
    const seed = 104, t = MAKE.pine(seed, false), leaf = leafMaterial(TEX[t.tex]);
    Object.assign(leaf.userData, { kind: 'pine', v: 0 });
    leafMats.push(leaf);
    const y = terrainY(x, z) - 0.05, m = new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(x, y, z);
    for (const [geo, mat] of [[t.leaf, leaf], [t.wood, barkMat]]) {
      const tree = new THREE.InstancedMesh(geo, mat, 1);
      tree.setMatrixAt(0, m);
      tree.castShadow = tree.receiveShadow = true;
      parent.add(tree);
    }
    stampAO(x, z, 2, 0.5);
    const top = 5.6 + rng(seed)() * 1.2;
    return { y, top: y + top * scale, at: (k) => ({ y: y + lerp(1.15, top, k) * scale, r: lerp(1.5, 0.2, k ** 0.9) * scale }) };
  },
  setSeason,
  quality(q) {
    schedule(q.shadow ? 1024 : 512);
    U.uBump.value = softwareGpu ? 0 : q.bump;
    skyU.uSteps.value = softwareGpu ? 1 : q.steps;
    grass.geometry.instanceCount = softwareGpu ? 0 : q.grass;
    grass.visible = grass.geometry.instanceCount > 0;
    scene.traverse(m => {
      if (m.userData.tiny) m.count = Math.ceil(m.instanceMatrix.count * q.decor);
    });
  },
  // ท้องฟ้า แสงสะท้อน และลายผิว ใช้ร่วมกับดาดฟ้า จึงเดินแยกจากของที่มีเฉพาะในลาน
  sky,
  surface: (name, options) => surf(TX[name], options),
  shared: U,
  // พุ่มใบสำหรับของที่ปลูกนอกลาน: ไม่รับหิมะ เพราะดาดฟ้าไม่มีฤดู
  leaves: (puffs, seed, center = { x: 0, y: 0, z: 0 }, lod = true) => foliage(puffs, rng(seed), center, lod),
  leafCards(kind, [dark, middle, light]) {
    const m = leafMaterial(TEX[kind], { uSnow: V(0) }), { lD, lM, lL } = m.userData.pal;
    lD.value.set(dark); lM.value.set(middle); lL.value.set(light);
    return m;
  },
  shine: (material) => reflective.add(material),
  tickSky(now, fog, state) {
    if (renderer.getContext().isContextLost()) return false;
    bakeOne();
    U.uT.value = now / 1000;
    U.uSun.value.subVectors(sun.position, sun.target.position).normalize();
    U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity);
    waterU.uFogC.value.copy(fog.color);
    waterU.uFogR.value.set(fog.near, fog.far);
    skyU.uLow.value.copy(fog.color);
    skyU.uDisc.value.copy(sun.color);
    U.uShade.value = 0.35 - 0.2 * state.star;
    updateDome(now, state);
    return true;
  },
  tick(now, focus, fog, state) {
    if (!this.tickSky(now, fog, state)) return;
    U.uPlayer.value.copy(focus);
    blades.rotation.z = now * 0.0005 * U.uWind.value;
    // เรือลอยตามคลื่นที่เห็น: เอียงตามผิวน้ำหัวเรือกับท้ายเรือ
    const time = now / 1000, bow = swellAt(boat.position.x + 1.2, boat.position.z - 0.5, time), stern = swellAt(boat.position.x - 1.2, boat.position.z + 0.5, time);
    boat.position.y = WATER_Y + 0.05 + (bow + stern) / 2;
    boat.rotation.z = (bow - stern) * 0.4;
    seabed.update(time, focus);
    U.uLamp.value.set(0xffa04a).multiplyScalar(2.2 * state.lamp ** 2);
    bulbMat.color.set(0xe9dcc0).lerp(tempColor.set(0xffb85c), state.lamp).multiplyScalar(0.8 + 2.2 * state.lamp);
  },
};
}
