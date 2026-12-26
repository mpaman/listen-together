// จอ 1 จอของแล็บ: ตัววาด กล้อง แสงฟุ้งแบบในเกม และเวลาของตัวเอง
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createClock } from './clock.js';
import { createWorld } from './world.js';
import { createDirector } from './moves.js';
import { createCameraPush } from '/camera-push.js';

const STEP = 1 / 60;
const GAME_DIST = 14.7; // กล้องเกมห่างตัวเท่านี้ แล็บใกล้กว่า ต้องย่อระยะดันตามสัดส่วน
const STOP_SPEED = 0.06; // เท่า HIT_STOP_SPEED ใน lounge.js

export function createView(canvas, makeSystem, { calm }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const clock = createClock();
  let time = 0;
  let marks = []; // เวลาที่ภาพค้าง = จังหวะโดนจริง ใช้ปักหมุดบนแถบเวลา
  const push = createCameraPush();
  const feel = { push: (...a) => !calm() && push.hit(...a), stopT: 0, shakeT: 0, stop: (s) => (marks.push(time), !calm()) && (feel.stopT = Math.max(feel.stopT, s)), shake: (s) => !calm() && (feel.shakeT = Math.max(feel.shakeT, s)) };
  const world = createWorld((scene) => makeSystem(scene, { clock, shake: feel.shake, calm, camera, renderer }), clock);
  const director = createDirector({ world, clock, feel });
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(world.scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.3, 0.85)); // ค่าเดียวกับลานประลองจริง
  composer.addPass(new OutputPass());
  const cam = { yaw: 2.2, pitch: 0.42, dist: 6.6, y: 0.85 };
  let bloom = true;
  let length = 1;
  let current = null;

  function step(dt) {
    clock.advance(dt);
    feel.shakeT = Math.max(0, feel.shakeT - dt);
    push.update(dt);
    const slow = feel.stopT > 0 ? STOP_SPEED : 1;
    feel.stopT = Math.max(0, feel.stopT - dt);
    const now = clock.now();
    director.tick(dt, now);
    world.step(dt, dt * slow, now);
    time += dt;
  }
  function start() {
    clock.reset();
    feel.stopT = feel.shakeT = time = 0;
    push.clear();
    marks = [];
    length = director.play(current.move, current.cls);
    step(0);
  }
  return {
    renderer, world, cam, camera,
    get time() { return time; },
    get length() { return length; },
    // เดินจนจบหนึ่งรอบเพื่อรู้จังหวะโดนทั้งหมดล่วงหน้า แล้วกลับไปต้น
    findMarks() {
      while (time < length) step(STEP);
      const found = marks.filter((t, i) => !i || t - marks[i - 1] > 0.02);
      start();
      return found;
    },
    async setMove(move, cls) {
      current = { move, cls };
      await world.dress([cls, move === 'duo' && cls === 'sword' ? 'hammer' : move === 'duo' ? 'staff' : 'sword']);
      start();
    },
    start,
    step,
    // เลื่อนไปเวลาใดก็ได้: เริ่มใหม่แล้วเดินทีละเฟรมจนถึง ภาพจึงเหมือนเล่นจริงทุกครั้ง
    seek(t) {
      if (t < time) start();
      while (time + STEP / 2 < t) step(Math.min(STEP, t - time));
    },
    setBloom: (on) => (bloom = on),
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    draw() {
      const [a, b] = world.actors;
      const mid = { x: (a.pos.x + b.pos.x) / 2, z: (a.pos.z + b.pos.z) / 2 };
      // จอแคบต้องถอยกล้องให้เห็นทั้งสองคนเสมอ (มือถือแนวตั้ง ท่ายิงยืนห่างกัน 5 เมตร)
      const gap = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z);
      const side = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
      const dist = Math.max(cam.dist * (camera.aspect < 1 ? 1.35 : 1), (gap * 0.5 * Math.abs(Math.sin(cam.yaw)) + 0.9) / side + gap * 0.3);
      const flat = Math.cos(cam.pitch) * dist;
      camera.position.set(mid.x - Math.sin(cam.yaw) * flat, cam.y + Math.sin(cam.pitch) * dist, mid.z - Math.cos(cam.yaw) * flat);
      camera.lookAt(mid.x, cam.y, mid.z);
      if (feel.shakeT > 0) {
        camera.position.x += Math.sin(time * 91) * feel.shakeT * 0.3;
        camera.position.y += Math.sin(time * 117) * feel.shakeT * 0.3;
      }
      camera.position.x += push.offset.x * (dist / GAME_DIST);
      camera.position.z += push.offset.z * (dist / GAME_DIST);
      renderer.info.reset();
      if (bloom) composer.render();
      else renderer.render(world.scene, camera);
      return renderer.info.render;
    },
    // รอการ์ดจอทำงานเสร็จจริงก่อนจับเวลา ไม่งั้นได้แค่เวลาที่ส่งคำสั่ง
    finish() {
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
}
