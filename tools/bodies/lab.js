// ถ่ายแผ่นภาพตัวละครหลายท่าหลายมุม: /lab/lab.html?s=[{"sex":"m","yaw":0,"pose":"stand"}...]&cols=6&w=260&h=420
import * as T from 'three';
import { createRig, loadPack, skinPart } from '/people-pack.js';
import { createPersonMaterial } from '/people-material.js';
import { faceTexture } from '/people-face.js';
import { createPoser, FLOOR, poseOf } from '/lounge-motion-pose.js';
import { idlePose, gaitPose, gaitShape } from '/lounge-motion-gait.js';
import { seatPose, lyingPose } from '/lounge-motion-rest.js';

const q = new URLSearchParams(location.search);
const shots = JSON.parse(q.get('s') ?? '[{"sex":"m"},{"sex":"f"}]');
const cols = Number(q.get('cols') ?? Math.min(6, shots.length)), w = Number(q.get('w') ?? 260), h = Number(q.get('h') ?? 420);
const rows = Math.ceil(shots.length / cols), canvas = document.getElementById('c');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(cols * w, rows * h);
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;

const POSES = {
  stand: () => idlePose(0), tee: null,
  up: () => poseOf({ Rx: -.42, Ry: 1.62, Rz: .05, Lx: .42, Ly: 1.62, Lz: .05 }),
  front: () => poseOf({ Rx: -.2, Ry: 1.1, Rz: .6, Lx: .2, Ly: 1.1, Lz: .6 }),
  squat: () => poseOf({ py: -.30, pz: -.12, ppitch: .3, knee: .5 }),
  split: () => poseOf({ py: -.05, lz: .42, rz: -.42, rpitch: .7 }),
  chair: () => seatPose('chair', 0), floor: () => seatPose(q.get('seat') ?? 'floor', 0), lie: () => lyingPose(0),
};
for (let i = 0; i < 8; i++) {
  POSES['walk' + i] = () => { const out = poseOf({}); gaitPose(i / 8, gaitShape(1), { x: 0, z: 1 }, out); return out; };
  POSES['run' + i] = () => { const out = poseOf({}); gaitPose(i / 8, gaitShape(3.4), { x: 0, z: 1 }, out); return out; };
}
const camera = new T.PerspectiveCamera(24, w / h, .1, 50);
async function shoot(s, n) {
  const scene = new T.Scene();
  scene.background = new T.Color(0xcfd8e6);
  scene.add(new T.HemisphereLight(0xc7d6ff, 0x6a6a5a, 1.7));
  const sun = new T.DirectionalLight(0xffe2b0, 2.2);
  sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .02;
  Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -2 });
  scene.add(sun);
  const floor = new T.Mesh(new T.CircleGeometry(3, 48).rotateX(-Math.PI / 2).translate(0, FLOOR, 0), new T.MeshStandardMaterial({ color: 0xb9c4d6 }));
  floor.receiveShadow = true; scene.add(floor);
  const sex = s.sex ?? 'm';
  const wear = s.wear === '' ? null : await loadPack(`/models/people/${s.wear ?? 'base'}-${sex}.bin`);
  const hair = s.hair ? await loadPack(`/models/people/hair-${s.hair}.bin`) : null;
  const body = await loadPack(`/models/people/body-${sex}.bin`);
  const rig = createRig(), skin = createPersonMaterial();
  skin.paint(0, s.skin ?? 0xf8c8a2, 'skin');
  skin.face(faceTexture({ mood: s.mood ?? 0, sex, brow: s.brow, blink: s.blink }));
  const grip = s.grip ?? false;
  const hidden = new Set(wear?.head.hide ?? []);
  if (grip) hidden.add(9);
  rig.root.add(skinPart(body, 'body', rig, skin.material, hidden, wear?.head.cover));
  if (grip) rig.root.add(skinPart(body, 'grip', rig, skin.material));
  for (const pack of [wear, hair]) {
    if (!pack) continue;
    const paint = createPersonMaterial();
    pack.head.tones.forEach(([hex, finish, glow], i) => paint.paint(i, pack === hair && i === 0 ? s.tone ?? hex : hex, finish, glow));
    if (s.wire) paint.material.wireframe = true;
    for (const part of pack.head.parts) rig.root.add(skinPart(pack, part.name, rig, paint.material));
  }
  scene.add(rig.root);
  if (s.wire) skin.material.wireframe = true;
  scene.updateMatrixWorld(true);
  const poser = createPoser(rig.root);
  poser.capture();
  const make = POSES[s.pose ?? 'stand'];
  if (make) poser.apply(make());
  rig.relax();
  rig.root.rotation.y = (s.yaw ?? 0) * Math.PI / 180;
  scene.updateMatrixWorld(true);
  const [ty, dist, fov] = { head: [1.6, 3.1, 24], hand: [.75, 2.0, 20], legs: [.2, 3.4, 22] }[s.view] ?? [.89, 6.2, 24];
  camera.fov = fov; camera.updateProjectionMatrix();
  camera.position.set(s.x ?? 0, ty + (s.lift ?? .25), dist); camera.lookAt(s.x ?? 0, ty, 0);
  const x = n % cols, y = rows - 1 - Math.floor(n / cols);
  renderer.setViewport(x * w, y * h, w, h); renderer.setScissor(x * w, y * h, w, h);
  renderer.render(scene, camera);
}
try {
  for (const [n, s] of shots.entries()) await shoot(s, n);
  document.body.dataset.shot = canvas.toDataURL('image/jpeg', .9);
} catch (error) { document.body.dataset.error = error.stack; }
