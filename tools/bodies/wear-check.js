// ตรวจชุดทุกท่าทุกมุม: จุดที่มองทะลุเข้าไปเห็นด้านในของผ้าหรือร่าง (รูขาด) ระบายชมพูจัดและนับเป็นพิกเซล
// ?fit=hoodie&sex=0&mode=count|sheet · sheet ใช้ cells=[[ท่า, มุม, กรอบ], ...]
import * as T from 'three';
import { createAvatar } from '/lounge-model.js';

const q = new URLSearchParams(location.search);
const CLASS = ['sword', 'dagger', 'hammer', 'bow', 'staff'];
const run = (n) => ({ state: { speed: 1.6 }, sec: 1.5 + n * .09 });
const walk = (n) => ({ state: { speed: .75 }, sec: 1.5 + n * .16 });
export const POSES = {
  stand: { sec: 1.2 }, walk0: walk(0), walk1: walk(1), walk2: walk(2), walk3: walk(3),
  run0: run(0), run1: run(1), run2: run(2), run3: run(3), run4: run(4), run5: run(5),
  up: { state: { air: .9 }, sec: .5 }, down: { state: { air: -.9 }, sec: .5 },
  chair: { state: { seated: true, seat: 'chair' }, sec: 1.6 }, floor: { state: { seated: true, rest: 'sit' }, sec: 1.6 },
  lie: { state: { rest: 'lie' }, sec: 2 }, sneak: { state: { rest: 'sneak', speed: .4 }, sec: 1.6 }, hello: { state: { rest: 'hello' }, sec: 1.4 },
  fly: { state: { fly: true, speed: 1.6, air: .1 }, sec: 1.6 }, swim: { state: { swim: 0, speed: 1 }, sec: 1.7 }, glide: { state: { glide: true, air: -.2 }, sec: 1.4 },
  dance: { play: 'dance', at: 1.1 }, dance2: { play: 'dance', at: 1.7 }, party: { play: 'party', at: .7 }, love: { play: 'love', at: .8 }, laugh: { play: 'laugh', at: .7 },
  punch: { play: 'punch', at: .22 }, kick: { play: 'kick', at: .3 }, hit: { play: 'hit', at: .15 }, ko: { play: 'ko', at: 1.2, hold: true },
  guard: { guard: true, sec: .8 }, slash: { play: 'slash', at: .25 }, slam: { play: 'slam', at: .35 }, stab: { play: 'stab', at: .25 },
};
const VIEW = { full: [0, 5.0], torso: [.34, 2.7], legs: [-.42, 2.7], neck: [.62, 1.9], hip: [.0, 2.1], feet: [-.62, 1.9] };
const fit = q.get('fit') ?? 'hoodie', sex = Number(q.get('sex') ?? 0), mode = q.get('mode') ?? 'count';
const cls = CLASS.indexOf(fit);
const names = (q.get('poses') ?? Object.keys(POSES).filter((n) => cls >= 0 || !['guard', 'slash', 'slam', 'stab'].includes(n)).join()).split(',');
const cells = mode === 'sheet' ? JSON.parse(q.get('cells')) : names.flatMap((n) => [0, 45, 90, 135, 180, 225, 270, 315].map((yaw) => [n, yaw, 'full']));
const w = Number(q.get('w') ?? (mode === 'sheet' ? 400 : 420)), h = Number(q.get('h') ?? w), cols = Number(q.get('cols') ?? 4);
const canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: mode === 'sheet', preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(mode === 'sheet' ? cols * w : w, mode === 'sheet' ? Math.ceil(cells.length / cols) * h : h);
renderer.setScissorTest(true);
renderer.shadowMap.enabled = mode === 'sheet';
const camera = new T.PerspectiveCamera(24, w / h, .1, 50);
const holes = new T.MeshBasicMaterial({ color: 0xff00ff, side: T.BackSide, toneMapped: false });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const scene = new T.Scene();
scene.background = new T.Color(0xcfd8e6);
scene.add(new T.HemisphereLight(0xdfe6ff, 0x8a8a7a, 2.1));
const sun = new T.DirectionalLight(0xffefd8, 1.9);
sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.6 });
scene.add(sun);

async function person() {
  const look = { v: 2, sex, hair: q.get('hair') ? Number(q.get('hair')) : sex * 4, hairColor: 0, skin: 0, mood: 0, glasses: 0, fit: 0 };
  const av = createAvatar(look);
  scene.add(av.root);
  for (let i = 0; i < 300 && !av.debugModel(); i++) await wait(10);
  await av.debugPerson.dress(look, { costume: fit });
  if (cls >= 0) { av.setArenaClass(cls, 0); await wait(200); await av.debugPerson.dress(look, { costume: fit }); if (!q.has('bare')) av.setHeld(fit); await wait(200); }
  return av;
}
let av;
function pose(name) {
  const s = POSES[name], step = 1 / 60, state = s.state ?? {};
  av.stop?.(); av.setGuard(false);
  const go = (sec, st) => { for (let t = 0; t < sec; t += step) av.update(step, st); };
  go(1.3, {}); // กลับมายืนก่อนทุกท่า ผลจะไม่ขึ้นกับลำดับที่ตรวจ
  if (s.guard) av.setGuard(true);
  go(s.sec ?? .3, state);
  if (s.play) { av.play(s.play, { hold: s.hold }); go(s.at, state); }
  av.root.position.set(0, 0, 0); av.root.rotation.y = 0;
  scene.updateMatrixWorld(true);
}
const centre = new T.Vector3();
function look(yaw, view, up = .12) {
  const [dy, dist] = VIEW[view], a = yaw * Math.PI / 180;
  av.root.getObjectByName(view === 'neck' || view === 'torso' ? 'chest' : 'hips').getWorldPosition(centre);
  if (view === 'torso') centre.y += .02; else if (view === 'neck') centre.y += .12; else if (view !== 'full') centre.y += dy * .6; else centre.y += .12;
  camera.position.set(centre.x + Math.sin(a) * dist, centre.y + dist * up, centre.z + Math.cos(a) * dist);
  camera.lookAt(centre); camera.updateMatrixWorld();
}
function draw(x, y, paint) {
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
  renderer.autoClear = true; scene.overrideMaterial = null;
  renderer.render(scene, camera);
  if (!paint) return;
  renderer.autoClear = false; scene.overrideMaterial = holes;
  const bg = scene.background; scene.background = null; renderer.shadowMap.autoUpdate = false;
  renderer.render(scene, camera);
  scene.background = bg; scene.overrideMaterial = null; renderer.shadowMap.autoUpdate = true;
}
function count() {
  const gl = renderer.getContext(), px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 250 && px[i + 1] < 5 && px[i + 2] > 250) n++;
  return n;
}
try {
  av = await person();
  let last = null; const found = {};
  for (const [i, [name, yaw, view, up]] of cells.entries()) {
    if (name !== last) { pose(name); last = name; }
    look(yaw, view, up);
    if (mode === 'sheet') draw((i % cols) * w, (Math.ceil(cells.length / cols) - 1 - Math.floor(i / cols)) * h, q.get('paint') !== '0');
    else { draw(0, 0, true); const n = count(); if (n) (found[name] ??= {})[yaw] = n; }
  }
  if (mode === 'sheet') document.body.dataset.shot = canvas.toDataURL('image/jpeg', .92);
  else document.body.dataset.found = JSON.stringify({ fit, sex, found });
} catch (error) { document.body.dataset.error = error.stack; }
