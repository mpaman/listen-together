// แผ่นภาพท่าอาวุธ: แถวละท่า เรียงตามเวลา · ?cls=dagger&sex=0&rows=[["idle",40],["jab",60],...]
// เวลาในท่าตี 1 = จังหวะโดน · ท่าเดินและวิ่งไล่ตามรอบก้าว
import * as T from 'three';
import { createAvatar } from '/lounge-model.js';

const q = new URLSearchParams(location.search), CLASS = ['sword', 'dagger', 'hammer', 'bow', 'staff'];
const cls = q.get('cls') ?? 'dagger', sex = Number(q.get('sex') ?? 0), rows = JSON.parse(q.get('rows') ?? '[["idle",40]]');
const times = q.has('times') ? JSON.parse(q.get('times')) : [0.3, .55, .8, 1, 1.25, 1.6], w = Number(q.get('w') ?? 210), h = Number(q.get('h') ?? 210);
const canvas = document.getElementById('c'), renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(times.length * w, rows.length * h); renderer.setScissorTest(true); renderer.shadowMap.enabled = true;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, w / h, .1, 50), wait = (ms) => new Promise((done) => setTimeout(done, ms));
scene.background = new T.Color(0xcfd8e6); scene.add(new T.HemisphereLight(0xdfe6ff, 0x8a8a7a, 2.1));
const sun = new T.DirectionalLight(0xffefd8, 1.9); sun.position.set(2.5, 5, 4); sun.castShadow = true; sun.shadow.normalBias = .02; scene.add(sun);
Object.assign(sun.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.6 });
const DUR = .9, HIT = .42, step = 1 / 60, CYCLE = { walk: [.75, .7], run: [1.6, .45], idle: [0, 1.6] };
try {
  const look = { v: 2, sex, hair: sex * 4, hairColor: 0, skin: 0, mood: 0, glasses: 0, fit: 0 }, av = createAvatar(look);
  scene.add(av.root);
  for (let i = 0; i < 300 && !av.debugModel(); i++) await wait(10);
  av.setArenaClass(cls, 0); av.setHeld(cls); await wait(300); await av.debugPerson.dress(look, { costume: cls }); await wait(300);
  const go = (sec, state = {}) => { for (let t = 0; t < sec - 1e-6; t += step) av.update(step, state); };
  const centre = new T.Vector3();
  for (const [r, [name, yaw, zoom = 6.6, up = .10]] of rows.entries()) for (const [c, time] of times.entries()) {
    av.stop(); av.setGuard(false); go(1.6);
    const base = name.replace('+run', ''), state = name.endsWith('+run') ? { speed: 1.6 } : {};
    if (state.speed) go(1, state);
    if (CYCLE[base]) { const [speed, sec] = CYCLE[base]; go(1.4 + sec * c / times.length, { speed }); }
    else if (base === 'guard') { av.setGuard(true); go(.8 * (c + 1) / times.length); }
    else { av.play(base, { sec: DUR, hitAt: DUR * HIT }); go(DUR * (time < 1 ? time * HIT : HIT + (time - 1) * (1 - HIT)), state); }
    av.root.position.set(0, 0, 0); av.root.rotation.y = 0; scene.updateMatrixWorld(true);
    centre.set(0, .70, 0); const a = yaw * Math.PI / 180;
    camera.position.set(Math.sin(a) * zoom * .72, centre.y + zoom * up, Math.cos(a) * zoom * .72); camera.lookAt(centre);
    const y = (rows.length - 1 - r) * h; renderer.setViewport(c * w, y, w, h); renderer.setScissor(c * w, y, w, h); renderer.render(scene, camera);
  }
  document.body.dataset.shot = canvas.toDataURL('image/jpeg', .9);
} catch (error) { document.body.dataset.error = error.stack; }
