// แล็บตัวละคร: ใช้ตัวควบคุมจริงของเว็บ ถ่ายหลายท่าหลายมุมในภาพเดียว
// s=[{look, cls, tint, held, play, at, dur, hit, state, sec, guard, yaw, view, x, lift, base}] · at = วินาทีในท่า · sec = เดินเวลาก่อนถ่าย
import * as T from 'three';
import { createAvatar } from '/lounge-model.js';

const q = new URLSearchParams(location.search);
const shots = JSON.parse(q.get('s') ?? '[{}]');
const cols = Number(q.get('cols') ?? Math.min(6, shots.length)), w = Number(q.get('w') ?? 260), h = Number(q.get('h') ?? 420);
const rows = Math.ceil(shots.length / cols), canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(cols * w, rows * h);
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(24, w / h, .1, 50);
const VIEW = { full: [.80, 4.7, 24], head: [1.18, 2.4, 24], hand: [.7, 1.7, 22], legs: [.32, 2.4, 22], wide: [.85, 6.6, 26], torso: [.75, 2.3, 24] };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function shoot(s, n) {
  const scene = new T.Scene();
  scene.background = new T.Color(0xcfd8e6);
  scene.add(new T.HemisphereLight(0xc7d6ff, 0x6a6a5a, 1.7));
  const sun = new T.DirectionalLight(0xffe2b0, 2.2);
  sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -2 });
  const floor = new T.Mesh(new T.CircleGeometry(3, 48).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: 0xb9c4d6 }));
  floor.receiveShadow = true;
  const { sex = 0, hair = sex * 4, ...rest } = s.look ?? {};
  const av = createAvatar({ v: 2, sex, hair, hairColor: 0, skin: 0, mood: 0, glasses: 0, fit: 0, ...rest });
  scene.add(sun, floor, av.root);
  if (s.fit) await av.debugPerson.dress({ v: 2, sex, hair, ...rest }, { costume: s.fit });
  if (s.cls) av.setArenaClass(s.cls, s.tint ?? 0);
  for (let i = 0; i < 200 && !av.debugModel(); i++) await wait(10);
  if (!av.debugModel()) throw Error('โหลดตัวละครไม่ได้: ' + JSON.stringify(s));
  if (s.fit) await av.debugPerson.dress({ v: 2, sex, hair, hairColor: 0, skin: 0, mood: 0, glasses: 0, fit: 0, ...rest }, { costume: s.fit });
  if (s.cls) await wait(120);
  if (s.held ?? s.cls) av.setHeld(s.held ?? s.cls);
  await wait(s.held ?? s.cls ? 150 : 30);
  av.setGuard(Boolean(s.guard));
  av.root.rotation.y = (s.yaw ?? 0) * Math.PI / 180;
  const state = s.state ?? {}, step = 1 / 60;
  const run = (sec) => { for (let t = 0; t < sec; t += step) av.update(step, state); };
  run(s.sec ?? 1.2);
  if (s.play) { av.play(s.play, { sec: s.dur, hitAt: s.hit, hold: s.hold }); run(s.at ?? .2); }
  if (s.base) av.root.position.y = s.base;
  scene.updateMatrixWorld(true);
  const [ty, dist, fov] = VIEW[s.view ?? q.get('view') ?? 'full'];
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(s.x ?? 0, ty + (s.lift ?? .18), dist); camera.lookAt(s.x ?? 0, ty, 0);
  const x = n % cols, y = rows - 1 - Math.floor(n / cols);
  renderer.setViewport(x * w, y * h, w, h); renderer.setScissor(x * w, y * h, w, h);
  renderer.render(scene, camera);
  av.dispose();
}
try {
  for (const [n, s] of shots.entries()) await shoot(s, n);
  document.body.dataset.shot = canvas.toDataURL('image/jpeg', .9);
} catch (error) { document.body.dataset.error = error.stack; }
