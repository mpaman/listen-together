// ตรวจผม หน้า และแว่นระยะใกล้ หลายแบบในภาพเดียว
// ?cells=[{sex,hair,hc,skin,mood,glasses,fit,npc,face,pose,yaw,up,view,shut}, ...]&w=300&cols=6&base={ค่าที่ใช้ทุกช่อง}
// face = สีหน้าชั่วคราว (fight, joy, ...) · shut = หลับตา · up = กล้องสูงเท่าไร (3 = เกือบมองลงจากบน)
import * as T from 'three';
import { createAvatar } from '/lounge-model.js';
import { faceTexture } from '/people-face.js';
import { arenaCostume } from '/arena-outfit.js';
import { HAIR_COLORS, HAIRS, SEXES } from '/people-catalog.js';

const q = new URLSearchParams(location.search);
const base = JSON.parse(q.get('base') ?? '{}'), cells = JSON.parse(q.get('cells')).map((c) => ({ ...base, ...c }));
const w = Number(q.get('w') ?? 300), h = Number(q.get('h') ?? w), cols = Number(q.get('cols') ?? 6), rows = Math.ceil(cells.length / cols);
const POSES = {
  stand: { sec: 1.2 }, walk: { state: { speed: .75 }, sec: 1.66 }, run0: { state: { speed: 1.6 }, sec: 1.5 }, run2: { state: { speed: 1.6 }, sec: 1.68 }, run4: { state: { speed: 1.6 }, sec: 1.86 },
  up: { state: { air: .9 }, sec: .5 }, down: { state: { air: -.9 }, sec: .5 }, chair: { state: { seated: true, seat: 'chair' }, sec: 1.6 }, lie: { state: { rest: 'lie' }, sec: 2 },
  hello: { state: { rest: 'hello' }, sec: 1.4 }, swim: { state: { swim: 0, speed: 1 }, sec: 1.7 }, fly: { state: { fly: true, speed: 1.6, air: .1 }, sec: 1.6 },
  laugh: { play: 'laugh', at: .7 }, laugh2: { play: 'laugh', at: 1.1 }, dance: { play: 'dance', at: 1.1 }, cry: { play: 'cry', at: .8 }, hit: { play: 'hit', at: .15 }, ko: { play: 'ko', at: 1.2, hold: true },
};
const VIEW = { head: [.30, 2.35], face: [.27, 1.45], eye: [.30, .8], bust: [.10, 3.1], full: [-.45, 5.2], game: [-.4, 11] };
const canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(cols * w, rows * h); renderer.setScissorTest(true); renderer.shadowMap.enabled = true;
const scene = new T.Scene();
scene.background = new T.Color(0xcfd8e6);
scene.add(new T.HemisphereLight(0xdfe6ff, 0x8a8a7a, 2.1));
const sun = new T.DirectionalLight(0xffefd8, 1.9);
sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.6 });
scene.add(sun);
const camera = new T.PerspectiveCamera(24, w / h, .1, 50);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const people = new Map();

async function person(c) {
  const sex = c.sex ?? 0, look = { v: 2, sex, hair: c.hair ?? sex * 4, hairColor: c.hc ?? 0, skin: c.skin ?? 0, mood: c.mood ?? 0, glasses: c.glasses ?? 0, fit: 0, ...(c.npc ? { npc: c.npc } : {}) };
  const key = JSON.stringify([look, c.fit, c.tint]);
  if (people.has(key)) return people.get(key);
  // nomask=1: ร่างใหม่แต่ชุดยังเป็นรุ่นเก่า ลำดับสามเหลี่ยมไม่ตรง หน้ากากซ่อนผิวจึงเจาะรูที่คอและหู ปิดไว้ก่อน
  if (q.has('nomask')) (await (await import('/people-pack.js')).loadPack(`/models/people/${c.fit ?? 'jersey'}-${SEXES[sex].id}.bin`)).head.cover = '';
  const av = createAvatar(look);
  scene.add(av.root);
  for (let i = 0; i < 300 && !av.debugModel(); i++) await wait(10);
  await av.debugPerson.dress(look, arenaCostume(c.fit ?? 'jersey', c.tint)) /* tint = เลขสีแยกฝั่งในลานประลอง */;
  // centroid=1: ลองให้ค่าสีสุ่มในเนื้อสามเหลี่ยม ช่อผมเล็กกว่าพิกเซลจะไม่ถูกคาดค่าเลยขอบจนติดลบเป็นจุดดำ (บรรทัดที่เสนอให้ people-material.js)
  if (q.has('centroid')) av.root.traverse(({ material }) => {
    if (material?.customProgramCacheKey?.() !== 'person') return;
    const old = material.onBeforeCompile, fix = (code) => code.replace('varying vec3 vTone; varying vec4 vFinish; varying float vHollow; varying float vWarm;', 'centroid varying vec3 vTone; centroid varying vec4 vFinish; centroid varying float vHollow; centroid varying float vWarm;').replace('#include <normal_pars_vertex>', 'centroid varying vec3 vNormal;').replace('#include <normal_pars_fragment>', 'centroid varying vec3 vNormal;');
    material.onBeforeCompile = (shader) => { old(shader); shader.vertexShader = fix(shader.vertexShader); shader.fragmentShader = fix(shader.fragmentShader); };
    material.customProgramCacheKey = () => 'person-centroid'; material.needsUpdate = true;
  });
  people.set(key, av);
  return av;
}
// เฉดผมที่คิดจากสีที่เลือก (ค่าเดียวกับที่เสนอให้ใส่ใน people.js)
const TINT = { shade: .68, mid: .88, light: 1.25 };
const uniformsOf = (mesh) => { const got = { uniforms: {}, vertexShader: '', fragmentShader: '' }; mesh.material.onBeforeCompile(got); return got.uniforms; }; // ยืม uniform ตัวจริงของวัสดุ
let packs = {};
async function tonesOf(id) { return (packs[id] ??= import('/people-pack.js').then((m) => m.loadPack(`/models/people/hair-${id}.bin`)).then((p) => p.head.tones)); }
async function shadeHair(av, hc) {
  const mesh = av.root.getObjectByName('hair-hair'); if (!mesh) return;
  const { tones } = uniformsOf(mesh);
  (await tonesOf(mesh.userData.id)).forEach(([, , , key], i) => { if (TINT[key]) tones.value[i].set(HAIR_COLORS[hc].hex).multiplyScalar(TINT[key]); });
}
const at = new T.Vector3();
async function draw(c, n) {
  const av = await person(c);
  for (const p of people.values()) p.root.visible = p === av;
  const s = POSES[c.pose ?? 'stand'], go = (sec, st) => { for (let t = 0; t < sec; t += 1 / 60) av.update(1 / 60, st); };
  av.stop?.(); go(1.3, {}); go(s.sec ?? .3, s.state ?? {});
  if (s.play) { av.play(s.play, { hold: s.hold }); go(s.at, s.state ?? {}); }
  // วาดหน้าทับหลังวางท่า เพื่อคุมสีหน้าและไม่ให้กะพริบเองตอนถ่าย
  const tint = `#${new T.Color(HAIR_COLORS[c.hc ?? 0].hex).multiplyScalar(.62).getHexString()}`;
  const mood = c.face ?? (s.play === 'laugh' ? 'joy' : c.mood ?? 0);
  uniformsOf(av.root.getObjectByName('skin-body')).faceMap.value = faceTexture({ mood, sex: SEXES[c.sex ?? 0].id, brow: tint, blink: Boolean(c.shut) });
  { const mesh = av.root.getObjectByName('hair-hair'); if (mesh) mesh.userData.id = c.npc ?? HAIRS[c.hair ?? (c.sex ?? 0) * 4].id; }
  await shadeHair(av, c.hc ?? 0);
  av.root.position.set(0, 0, 0); av.root.rotation.y = 0; scene.updateMatrixWorld(true);
  const [dy, dist] = VIEW[c.view ?? 'head'], a = (c.yaw ?? 0) * Math.PI / 180, up = c.up ?? .06;
  av.root.getObjectByName('head').getWorldPosition(at);
  if (c.pose === 'lie' || c.pose === 'swim' || c.pose === 'ko') { at.set(0, dy, 0).applyMatrix4(av.root.getObjectByName('head').matrixWorld); } else at.y += dy * .72;
  const flat = 1 / Math.hypot(1, up);
  camera.position.set(at.x + Math.sin(a) * dist * flat, at.y + dist * up * flat, at.z + Math.cos(a) * dist * flat);
  camera.lookAt(at);
  const x = (n % cols) * w, y = (rows - 1 - Math.floor(n / cols)) * h;
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
  if (q.has('paint')) av.root.traverse((o) => { if (o.name.startsWith('fit-')) o.visible = false; });
  renderer.autoClear = true; renderer.render(scene, camera);
  if (!q.has('paint')) return; // paint=1: ผิวด้านในที่มองทะลุเห็น (รูขาด) ระบายชมพูจัด · ซ่อนชุดไว้ ดูเฉพาะหัว
  const back = scene.background; scene.background = null; renderer.autoClear = false; scene.overrideMaterial = HOLES;
  renderer.render(scene, camera); scene.background = back; scene.overrideMaterial = null;
}
const HOLES = new T.MeshBasicMaterial({ color: 0xff00ff, side: T.BackSide, toneMapped: false });
try {
  for (const [n, c] of cells.entries()) await draw(c, n);
  document.body.dataset.shot = canvas.toDataURL('image/jpeg', .86);
} catch (error) { document.body.dataset.error = error.stack; }
