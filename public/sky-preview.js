import * as T from 'three';
import { createAvatar } from './lounge-model.js';
import { islands } from './sky-land.js';
import { createSkyHud } from './sky-hud.js';
import { createStride } from './sky-stride.js';
import { buildIslands } from './sky-islands.js';
import { victoryLift } from './sky-spectacle.js';
import { skySound } from './sky-chime.js';

// แยกจากห้องจริงโดยไม่เปิด socket จึงไม่มีผลต่อสิทธิ์หรือสถิติ
const el = s => document.querySelector(s);
const canvas = el('canvas'), notice = el('#notice');
const renderer = new T.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const camera = new T.PerspectiveCamera(57, 1, .05, 400);
const map = buildIslands();
const trial = { index:islands.length-1, age:0, elapsed:72230, victory:0 };
const { state } = createStride();
const hero = createAvatar({ v:2, fit:22, hair:4, sex:1, skin:0, mood:1, hairColor:0, glasses:0 });
map.scene.add(hero.root);
const top = islands.at(-1);
const hud = createSkyHud(el('main'));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = skySound(el('#sound'));
let speed = 1, last = 0, running = false, side = 0, high = 0;

function draw(time, dt) {
  const t = Math.min(5, Math.max(time,0));
  if (t >= .52 && trial.victory < .52) hero.play('party');
  trial.victory = t;
  hero.root.position.set(top.x,top.y + victoryLift(t,calm),top.z+1.1);
  hero.root.rotation.y = calm ? 0 : Math.PI*(1-T.MathUtils.smoothstep(t,0,.65));
  hero.update(dt, { celebrating:true });
  camera.position.set(top.x,top.y+3.1,top.z+8);
  map.update(camera,hero.root.position,trial,calm ? 0 : t+.01,state,0);
  if (side || high) {
    const focus = hero.root.position.clone();
    focus.y += 1;
    camera.position.sub(focus).applyAxisAngle(new T.Vector3(0,1,0),side);
    camera.position.y += high;
    camera.position.add(focus);
    camera.lookAt(focus);
  }
  renderer.render(map.scene,camera);
  el('#time').value = t;
}

function replay() {
  hero.stop();
  hud.reset();
  hud.finish(trial.elapsed,false);
  hud.reward('preview');
  running = true;
  sound();
  draw(0,0);
  last = performance.now();
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w,h,false);
  camera.aspect = w/h;
  camera.updateProjectionMatrix();
  draw(trial.victory,0);
}

async function start() {
  for (let i = 0; i < 400 && !hero.debugModel(); i++) await new Promise(resolve => setTimeout(resolve,25));
  if (!hero.debugModel()) {
    notice.textContent = 'โหลดตัวละครไม่ได้ ลองเปิดใหม่';
    return;
  }
  notice.hidden = true;
  new ResizeObserver(resize).observe(canvas);
  el('#slow').onclick = () => {
    speed = speed === 1 ? .5 : 1;
    el('#slow').setAttribute('aria-pressed', String(speed === .5));
  };
  el('#replay').onclick = replay;
  window.__fx = { step(t, angle = 0, y = 0) {
    running = false;
    side = angle;
    high = y;
    draw(t,.016);
  } };
  el('#time').oninput = e => window.__fx.step(+e.target.value);
  resize();
  replay();
  renderer.setAnimationLoop(now => {
    if (!running) return;
    const dt = Math.min(.1,Math.max(0,(now-last)/1000))*speed;
    last = now;
    draw(trial.victory + dt, dt);
    if (trial.victory >= 5) running = false;
  });
}
start();
