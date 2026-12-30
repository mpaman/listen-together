// วาดไอคอนสกิลจากรูปทรงเดียวกับเอฟเฟกต์ในเกม เห็นไอคอนแล้วเดาท่าได้ · icons.html?size=192 ได้แผ่นรวมเรียงตาม data-calls
// ตัดเป็นไฟล์ละท่าไว้ที่ public/img/skills/<ชื่อสกิล>.webp
import * as THREE from 'three';
import { F, HEAD, TAIL } from '/vfx/art-shaders.js';
import { TINT } from '/vfx/arts-base.js';
import '/vfx/shapes.js';
import '/vfx/shapes-ground.js';
import '/vfx/shapes-ink.js';
import { createModels } from '/vfx/models.js';
import { ICON_NEW, emblem } from './icons-new.js';

const S = Number(new URLSearchParams(location.search).get('size')) || 192;
const COLS = 5;
const TAU = Math.PI * 2;
const BACK = { void: ['#1a0b33', '#07030f'], dawn: ['#3a1f08', '#0e0602'], blood: ['#360710', '#0d0204'], magma: ['#3a1508', '#0d0402'], gale: ['#06301f', '#020d08'], gold: ['#38200a', '#0e0702'], volt: ['#0b2347', '#03060f'], stone: ['#8a6f55', '#241a13'], pink: ['#4a1230', '#12040c'], star: ['#121a4a', '#04051a'], silver: ['#3a3d47', '#0c0d11'], ink: ['#f1ead9', '#c9bea3'] };
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * TAU, i));
// ชิ้นภาพ: [รูปทรง, x, y, กว้าง, สูง, หมุน, { k เวลาในท่า, p ตัวแปรรูปทรง, a ความแรง, t นาฬิกา, s เลขสุ่ม }]
const ICON = {
  parry: ['void', [['mirror', 0, 0, 0.98, 1.05, 0, { p: 0.35 }], ['arc', -0.15, -0.35, 1.2, 1.2, -0.7, { k: 0.22, a: 0.8 }], ['star', 0.3, 0.34, 0.6, 0.6, 0, { k: 0.2 }]]],
  riftstep: ['void', [['echo', -0.5, -0.3, 0.55, 0.68, 0, { a: 0.5, s: 5 }], ['rift', 0, 0.02, 1.4, 0.4, 0.62, { p: 0.06 }], ['arc', 0.12, 0.05, 1.05, 1.05, -0.7, { k: 0.2 }], ['echo', 0.42, 0.3, 0.5, 0.62, 0, { s: 9 }], ['star', 0.68, 0.62, 0.5, 0.5, 0, { k: 0.2 }]]],
  daybreak: ['dawn', [['wave', 0, -0.7, 1.05, 0.3, 0, { k: 0.35 }], ['sword', 0, 0.12, 0.6, 0.95, Math.PI, { a: 0.75 }], ['flare', 0, -0.7, 0.8, 0.4, 0, { a: 0.8 }]]],
  bloodweb: ['blood', [['glow', 0, 0, 0.8, 0.8, 0, { a: 0.5 }], ['web', 0, 0, 1.12, 1.12, 0.2, { p: 1, a: 1.4 }], ['rift', 0, 0, 1.2, 0.3, 0.8, { p: 0 }]]],
  bloodfan: ['blood', [['arc', 0, -0.62, 0.95, 0.95, 0, { k: 0.2, a: 0.7 }], ...[-0.72, -0.36, 0, 0.36, 0.72].map((r, i) => ['comet', Math.sin(r) * 0.72, -0.72 + Math.cos(r) * 0.95, 0.17, 1.25, Math.PI - r, { s: i * 3 }]), ['star', 0, -0.72, 0.5, 0.5, 0, {}]]],
  nightline: ['blood', [['echo', -0.52, -0.12, 0.55, 0.7, 0, { a: 0.55, s: 5 }], ['echo', 0.52, 0.14, 0.55, 0.7, 0, { a: 0.8, s: 9 }], ['echo', 0, 0, 0.62, 0.78, 0, {}], ['rift', 0, 0, 1.45, 0.42, 0.5, { p: 0 }]]],
  leap: ['magma', [['crack', 0, -0.58, 1.1, 0.4, 0, { k: 0.12, p: 4 }], ['wave', 0, -0.58, 1.05, 0.34, 0, { k: 0.35 }], ['flame', 0.3, 0.42, 0.42, 0.75, -0.45, { a: 1.2 }], ['spike', -0.62, -0.3, 0.2, 0.34, 0.35, {}], ['spike', 0.62, -0.32, 0.2, 0.32, -0.35, { s: 5 }], ['orb', 0.02, -0.1, 0.62, 0.62, 0, { a: 0.7 }], ['flare', 0, -0.45, 0.6, 0.5, 0, { a: 0.6 }]]],
  faultline: ['magma', [['crack', 0, -0.7, 1.2, 0.3, 0, { k: 0.12, p: 4 }], ['glow', 0.1, -0.6, 0.9, 0.5, 0, { a: 0.7 }], ['spike', 0.6, 0, 0.36, 0.86, -0.2, { s: 2 }], ['spike', 0.08, -0.18, 0.31, 0.66, -0.2, { s: 5 }], ['spike', -0.38, -0.36, 0.26, 0.46, -0.2, { s: 8 }], ['spike', -0.75, -0.54, 0.2, 0.28, -0.2, { s: 11 }]]],
  eruption: ['magma', [['crack', 0, -0.66, 1.15, 0.36, 0, { k: 0.12, p: 4 }], ['magma', 0, -0.62, 0.62, 0.24, 0, { p: 1, s: 4 }], ['flame', -0.34, -0.05, 0.36, 0.62, 0.35, { s: 7 }], ['flame', 0.34, -0.05, 0.36, 0.62, -0.35, { s: 11 }], ['flame', 0, 0.2, 0.52, 0.98, 0, {}], ['spike', -0.7, -0.4, 0.17, 0.28, 0.4, { s: 3 }], ['spike', 0.7, -0.4, 0.17, 0.28, -0.4, { s: 6 }], ['flare', 0, -0.55, 0.6, 0.35, 0, { a: 0.8 }]]],
  gravity: ['magma', [['wave', 0, -0.78, 1, 0.22, 0, { k: 0.3 }], ['magma', 0, 0.12, 1.02, 1.02, 0, { p: 0.75, s: 4 }], ['spike', -0.72, -0.6, 0.17, 0.26, 0.4, { s: 3 }], ['spike', 0.72, -0.6, 0.17, 0.26, -0.4, { s: 6 }]]],
  firewheel: ['magma', [['spiral', 0, 0, 1.15, 1.15, 0, { p: 1.5, a: 0.8 }], ...ring(5, (a, i) => ['flame', Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.26, 0.42, a + 0.5, { s: i * 3 }]), ...ring(3, (a, i) => ['arc', 0, 0, 0.88, 0.88, a, { k: 0.2, s: i * 5, a: 0.85 }]), ['flare', 0, 0, 0.5, 0.5, 0, { a: 0.8 }]]],
  trap: ['gale', [['rune', 0, 0, 1, 1, 0, { a: 0.9 }], ...ring(7, (a, i) => ['spike', Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.15, 0.32, a + Math.PI / 2, { s: i * 3 }]), ['orb', 0, 0, 0.34, 0.34, 0, { a: 0.8 }]]],
  volley: ['gale', [['ring', -0.4, -0.4, 0.5, 0.5, 0, { a: 0.7 }], ...[-0.42, 0, 0.42].map((r, i) => ['comet', 0.16 + Math.sin(-r) * 0.15, 0.16 + r * 0.5, 0.24, 1.6, 2.36 + r * 0.75, { s: i * 3 }]), ['star', -0.45, -0.45, 0.45, 0.45, 0, {}]]],
  galepush: ['gale', [['spiral', -0.62, -0.62, 0.55, 0.55, 0, { p: 2, a: 0.9 }], ...[0.62, 0.92, 1.24].map((n, i) => ['arc', -0.55 + i * 0.13, -0.55 + i * 0.13, n, n, -0.785, { k: 0.22, s: i * 5, a: 1 - i * 0.12 }])]],
  skybeam: ['gale', [['laser', 0, 0, 0.42, 1.55, -0.785, { p: 6, a: 0.75 }], ['rune', -0.36, -0.36, 0.78, 0.3, 0.785, {}], ['rune', 0.06, 0.06, 0.6, 0.22, 0.785, { a: 0.9 }], ['rune', 0.42, 0.42, 0.42, 0.15, 0.785, { a: 0.8 }]]],
  stormbird: ['gale', [['spiral', 0, -0.5, 1, 0.4, 0, { p: 2.2, a: 0.7 }], ['wing', 0.5, 0.12, 0.52, 0.72, 0.3, { a: 1.1 }], ['wing', -0.5, 0.12, -0.52, 0.72, -0.3, { a: 1.1 }], ['comet', 0, 0.02, 0.24, 0.95, Math.PI, {}]]],
  orbit: ['gold', [['clock', 0, 0, 0.6, 0.6, 0, { p: 1.05, a: 0.75 }], ...ring(4, (a, i) => ['arc', 0, 0, 0.86, 0.86, a + 0.3, { k: 0.24, s: i * 4, a: 0.55 }]), ...ring(4, (a) => ['star', Math.cos(a + 0.5) * 0.7, Math.sin(a + 0.5) * 0.7, 0.42, 0.42, 0, {}])]],
  sandglass: ['gold', [['clock', 0, 0, 1, 1, 0, { p: 1.05, a: 0.4 }], ['glass', 0, 0, 0.62, 0.84, 0.16, {}], ['star', 0, 0, 0.4, 0.4, 0, { a: 0.8 }]]],
  loom: ['gold', [['rune', 0, 0, 1.05, 1.05, 0, { a: 0.45 }], ...ring(5, (a, i) => ['thread', Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.14, 2.6, a / 2 + 0.2, { p: 1, s: i * 0.37 }]), ['star', 0.02, 0.02, 0.7, 0.7, 0.4, {}]]],
};
Object.assign(ICON, ICON_NEW); // ชุดที่ออกแบบใหม่ 2026-12-26 ทับของเดิม
// รูปทรงเฉพาะไอคอน: ในเกมหินเป็นโมเดลสามมิติ ที่นี่วาดแบน
const FLAT = {
  glass: `vec4 fx(vec2 p,float r,float a){float y=abs(p.y);float w=.1+.72*smoothstep(.02,.85,y);float x=abs(p.x);float body=step(y,.88);float edge=smoothstep(.07,.0,abs(x-w))*body;
    float cap=smoothstep(.1,.07,abs(y-.92))*step(x,.95);float level=p.y>0.?step(p.y,.5):step(p.y,-.42-(.16*(1.-x)));float sand=step(x,w-.09)*level*body*(.75+.35*vn(p*22.));float fall=smoothstep(.045,.0,x)*step(p.y,.05)*body;
    vec3 c=uC2*(edge+cap)+uC1*sand*1.15+uC2*fall;return vec4(c,clamp(edge+cap+sand*.95+fall,0.,1.));}`,
  spike: `vec4 fx(vec2 p,float r,float a){float y=vUv.y;float w=(1.-y)*.85;float in_=smoothstep(w,w-.08,abs(p.x));float hot=smoothstep(.62,.05,y+(fbm(p*2.6+uS)-.5)*.6);
    vec3 rock=mix(vec3(.36,.27,.26),vec3(.14,.1,.11),smoothstep(-.04,.04,p.x+(y-.5)*.25));float e=smoothstep(w-.2,w-.02,abs(p.x))*in_;return vec4((mix(rock,uC1*1.1,hot)+uC2*(hot*hot*.45+e*.2)),1.)*in_;}`,
};
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const LINES = new Set(['comet', 'sword', 'thread', 'laser']); // รูปทรงแบบเส้น: สูง 1 หน่วยแทน 2

function arcGeo() {
  const [pos, uv, idx, n] = [[], [], [], 64];
  for (let i = 0; i <= n; i += 1) {
    const a = (i / n - 0.5) * 3.5;
    for (const [r, y] of [[0.3, 0], [1, 1]]) {
      pos.push(Math.sin(a) * r, Math.cos(a) * r, 0);
      uv.push(i / n, y);
    }
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const [QUAD, LINE, ARC] = [new THREE.PlaneGeometry(2, 2), new THREE.PlaneGeometry(2, 1), arcGeo()];
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
renderer.setSize(S, S, false);
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -2, 2);

const COLORS = { ...TINT, stone: { c1: [0.75, 0.5, 0.3], c2: [1.4, 1.1, 0.8] }, star: { c1: [0.35, 0.5, 1.6], c2: [1.4, 1.5, 2] }, silver: { c1: [0.75, 0.8, 0.95], c2: [1.5, 1.55, 1.7] }, ink: { c1: [0.02, 0.02, 0.02], c2: [0.05, 0.05, 0.05] } };
const eye = new THREE.PerspectiveCamera(22.6, 1, 0.1, 40); // ระยะ 5 เห็นสูง 2 หน่วยพอดี พิกัดจึงใช้ร่วมกับแผ่นรูปทรงได้
eye.position.set(0, 0, 5);
const LEAF = new Set(['ink']); // แผ่นที่วาดตามแนวตั้งของรูปทรงเอง

function flat(list, tint) {
  const { c1, c2 } = COLORS[tint];
  const scene = new THREE.Scene();
  list.forEach(([f, x, y, w, h, turn, o], i) => {
    const values = { uT: o.t ?? 1.3, uK: o.k ?? 0.3, uA: o.a ?? 1, uS: o.s ?? 3, uP: o.p ?? 0, uInk: 0.6 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value }])), uC1: { value: new THREE.Color(...(o.c1 ?? c1)) }, uC2: { value: new THREE.Color(...(o.c2 ?? c2)) } },
      vertexShader: VERT, fragmentShader: HEAD + (FLAT[f] ?? F[f === 'arc' ? 'slash' : f]) + TAIL,
      transparent: true, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    const mesh = new THREE.Mesh(f === 'arc' || f === 'brush' ? ARC : LINES.has(f) && !LEAF.has(f) ? LINE : QUAD, mat);
    mesh.position.set(x, y, 0);
    mesh.scale.set(w, f === 'sword' ? h * 2 : h, 1);
    mesh.rotation.z = turn;
    mesh.renderOrder = i;
    scene.add(mesh);
  });
  renderer.render(scene, cam);
}
// โมเดลสามมิติชุดเดียวกับในเกม: { kind, k จังหวะของท่า 0..1, light แสงสาดพื้นหลัง, ...ค่าเดียวกับ models.spawn }
function solid(list, tint) {
  const scene = new THREE.Scene();
  let clock = 0;
  const models = createModels(scene, { clock: () => clock, rand: (a = 0, b = 1) => (a + b) / 2, amount: (n) => n }, () => ({ dim: 1 }));
  for (let i = 0; i < 4; i += 1) models.update(); // ผ่านช่วงเตรียมวัสดุก่อน ไม่งั้นโมเดลที่ไม่ใช้โผล่มาด้วย
  for (const { kind, k = 0.5, ...o } of list) models.spawn(kind, { c: COLORS[tint], life: 1, ...o, ...Object.fromEntries(['open', 'sweep', 'heat', 'melt', 'grip', 'shut', 'flap', 'tuck', 'rise', 'tilt', 'jaw'].filter((n) => o[n] !== undefined).map((n) => [n, () => o[n]])) }) && (clock = Math.max(clock, k * 0.999));
  models.update();
  renderer.clearDepth();
  renderer.render(scene, eye);
  models.dispose();
}
function draw(id) {
  const [tint, parts] = ICON[id];
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  renderer.clear();
  // เรียงตามที่เขียน: แผ่นติดกันวาดรวดเดียว เจอโมเดลก็สลับชั้น
  for (let i = 0; i < parts.length;) {
    const is3d = !Array.isArray(parts[i]);
    let n = i;
    while (n < parts.length && !Array.isArray(parts[n]) === is3d) n += 1;
    (is3d ? solid : flat)(parts.slice(i, n), tint);
    i = n;
  }
  // พื้นมืดไล่เฉดสีของท่า + เงาฟุ้งของตัวเอง 1 ชั้น
  const cv = Object.assign(document.createElement('canvas'), { width: S, height: S });
  const pen = cv.getContext('2d');
  const g = pen.createRadialGradient(S / 2, S * 0.45, 0, S / 2, S / 2, S * 0.72);
  BACK[tint].forEach((hex, i) => g.addColorStop(i, hex));
  pen.fillStyle = g;
  pen.fillRect(0, 0, S, S);
  pen.globalCompositeOperation = tint === 'ink' ? 'source-over' : 'lighter'; // หมึกบนกระดาษ: เงาฟุ้งเป็นหมึกซึม ไม่ใช่แสง
  pen.filter = `blur(${S / 22}px)`;
  pen.globalAlpha = tint === 'ink' ? 0.25 : 0.55;
  pen.drawImage(renderer.domElement, 0, 0);
  pen.filter = 'none';
  pen.globalAlpha = 1;
  pen.globalCompositeOperation = 'source-over';
  pen.drawImage(renderer.domElement, 0, 0);
  emblem(pen, id, S);
  return cv;
}
window.drawSkillIcon = draw;
try {
  const only = new URLSearchParams(location.search).get('only');
  const ids = only === 'new' ? Object.keys(ICON_NEW) : Object.keys(ICON);
  const sheet = Object.assign(document.createElement('canvas'), { width: COLS * S, height: Math.ceil(ids.length / COLS) * S });
  const pen = sheet.getContext('2d');
  ids.forEach((id, i) => pen.drawImage(draw(id), (i % COLS) * S, Math.floor(i / COLS) * S));
  document.body.append(sheet);
  document.body.dataset.calls = ids.join(',');
  document.body.dataset.shot = sheet.toDataURL('image/jpeg', 0.97);
} catch (err) {
  document.body.dataset.error = err.stack ?? String(err);
}
