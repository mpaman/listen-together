// เวทีเล็กสำหรับลองดูสกิลก่อนลงสนาม: ตัวละคร เอฟเฟกต์ และแสงชุดเดียวกับในลาน จึงเห็นเหมือนตอนเล่นจริง
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SKILL_POOL, SKILLS } from '../arena-rules.js';
import { createAvatar } from '../lounge-model.js';
import { createThrownWeapon } from '../thrown-weapon.js';
import { createCombatVfx, ghostsFor } from '../vfx/index.js';
import { dimScene } from '../vfx/dim.js';
import { createLens } from '../vfx/lens.js';
import { createSkillDemo } from './demo.js';

const STEP = 1 / 60;
const STOP_SPEED = 0.06; // เท่าช่วงภาพค้างใน lounge.js
const SKY = 0x26304a;
const TILES = [0x5a6988, 0x4a5675];
const SUN = 2.2;
const SUN_COLOR = 0xffe2b0;
const HEMI_COLOR = 0xc7d6ff;
const HEMI = 1.5;
const FOE_LOOK = { v: 2, sex: 1, hair: 6, hairColor: 2, skin: 1, mood: 0, glasses: 0, fit: 0 };
const HERO_LOOK = { v: 2, sex: 0, hair: 1, hairColor: 0, skin: 0, mood: 0, glasses: 0, fit: 0 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function buildFloor(scene) {
  const n = 22;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.97, 0.1, 0.97), new THREE.MeshLambertMaterial(), n * n);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: TILES[1] }));
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  base.position.y = -0.06;
  tiles.receiveShadow = true;
  for (let x = 0; x < n; x += 1) for (let z = 0; z < n; z += 1) {
    const i = x * n + z;
    tiles.setMatrixAt(i, m.makeTranslation(x - n / 2 + 0.5, -0.05, z - n / 2 + 3.5));
    tiles.setColorAt(i, c.setHex(TILES[(x + z) % 2]).multiplyScalar(0.9 + ((x * 7 + z * 13) % 5) * 0.035));
  }
  scene.add(tiles, base);
}

export function createSkillStage(canvas, { calm = () => false, look } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false;
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 100);
  const scene = new THREE.Scene();
  const sky = new THREE.Color(SKY);
  scene.background = sky.clone();
  scene.fog = new THREE.Fog(SKY, 24, 44);
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN);
  sun.position.set(5, 11, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  const hemi = new THREE.HemisphereLight(HEMI_COLOR, 0x4a5a32, HEMI);
  scene.add(sun, hemi);
  buildFloor(scene);

  const actors = [look ?? HERO_LOOK, FOE_LOOK].map((l) => {
    const av = createAvatar(l);
    scene.add(av.root);
    return { pos: new THREE.Vector3(), ry: 0, viewY: 0, av, kind: null, motion: null, look: l };
  });
  const [hero, foe] = actors;
  const feel = { stopT: 0, shakeT: 0, stop: (s) => !calm() && (feel.stopT = Math.max(feel.stopT, s)), shake: (s) => !calm() && (feel.shakeT = Math.max(feel.shakeT, s)) };
  const vfx = createCombatVfx(scene, { calm, makeAvatar: createAvatar });
  vfx.warm();
  const demo = createSkillDemo({ actors, vfx, feel, throwWeapon: (kind) => createThrownWeapon(scene, kind) });

  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  const lens = createLens();
  for (const pass of [new RenderPass(scene, camera), new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 0.88), lens.pass, new OutputPass()]) composer.addPass(pass);

  const cam = { yaw: 0.6, pitch: 0.36, dist: 8.2, y: 1.15, z: 1.7 };
  let key = null;
  let time = 0;
  let length = 1;
  let turn = 0; // กดเปลี่ยนท่ารัว ๆ: เฉพาะคำสั่งล่าสุดที่ได้เริ่ม

  async function dress(cls) {
    const kinds = [cls, cls === 'sword' ? 'hammer' : 'sword'];
    actors.forEach((a, i) => {
      if (a.kind === kinds[i]) return;
      a.kind = kinds[i];
      a.av.setArenaClass(kinds[i], 0);
      a.av.setHeld(kinds[i]);
    });
    const count = ghostsFor(Object.values(SKILL_POOL[cls]).flat());
    const keys = Object.values(SKILL_POOL[cls]).flat();
    vfx.warmRealms(keys);
    const cast = count ? [{ e: hero, kind: cls, look: hero.look, count }] : [];
    if (keys.includes('blooddoll')) cast.push({ e: foe, kind: foe.kind, look: foe.look, count: 1 });
    vfx.cast(cast);
    for (let i = 0; i < 300 && !actors.every((a) => a.av.debugModel()); i += 1) await wait(20);
    // ชุดกับอาวุธโหลดแยกไฟล์ รอให้ครบก่อน ไม่งั้นภาพแรกมือเปล่า
    await Promise.all(actors.flatMap((a) => ['r', 'l'].flatMap((s) => a.av.debugModel().sockets[s].children.map((o) => o.userData.ready))));
    for (let i = 0; i < 100 && !vfx.castReady(); i += 1) await wait(20);
  }
  function start() {
    const gap = demo.gap(key);
    actors.forEach((a, i) => {
      a.pos.set(0, 0, i ? gap : 0);
      Object.assign(a, { ry: i ? Math.PI : 0, viewY: 0, motion: null });
      a.av.stop();
      a.av.setGuard(false);
    });
    vfx.clear();
    feel.stopT = feel.shakeT = time = 0;
    Object.assign(cam, demo.cam(key));
    length = demo.play(key);
    step(0);
  }
  function step(dt) {
    const slow = feel.stopT > 0 ? STOP_SPEED : 1;
    feel.stopT = Math.max(0, feel.stopT - dt);
    feel.shakeT = Math.max(0, feel.shakeT - dt);
    demo.tick(dt);
    for (const a of actors) {
      a.av.root.position.set(a.pos.x, a.viewY, a.pos.z);
      a.av.root.rotation.y = a.ry;
      a.av.root.visible = !demo.hidden(a);
      a.av.update(dt * slow, { speed: a.motion && !a.motion.y ? 2 : 0 });
    }
    scene.updateMatrixWorld();
    vfx.update(dt);
    time += dt;
  }
  function draw() {
    // ตั้งค่าเต็มก่อนทุกเฟรม แล้วค่อยหรี่ (dimScene คูณทับ)
    sun.intensity = SUN;
    hemi.intensity = HEMI;
    sun.color.setHex(SUN_COLOR);
    hemi.color.setHex(HEMI_COLOR);
    scene.background.copy(sky);
    scene.fog.color.copy(sky);
    const mood = vfx.mood();
    dimScene(scene, [sun, hemi], mood.dim, mood.tint);
    lens.set(mood);
    const dist = cam.dist * (camera.aspect < 1.3 ? 1.2 : 1);
    const flat = Math.cos(cam.pitch) * dist;
    camera.position.set(-Math.sin(cam.yaw) * flat, cam.y + Math.sin(cam.pitch) * dist, cam.z - Math.cos(cam.yaw) * flat);
    camera.lookAt(0, cam.y, cam.z);
    if (feel.shakeT > 0) {
      camera.position.x += Math.sin(time * 91) * feel.shakeT * 0.3;
      camera.position.y += Math.sin(time * 117) * feel.shakeT * 0.3;
    }
    renderer.info.reset();
    composer.render();
  }
  return {
    get length() { return length; },
    get time() { return time; },
    get key() { return key; },
    renderer,
    vfx,
    actors,
    async load(next) {
      turn += 1;
      const mine = turn;
      await dress(SKILLS[next].cls);
      if (mine !== turn) return false;
      key = next;
      start();
      return true;
    },
    start,
    // เดินเวลาแล้ววาด · จบบทแล้ววนใหม่
    frame(dt) {
      if (!key) return;
      step(Math.min(0.05, dt));
      if (time >= length) start();
      draw();
    },
    seek(t) {
      if (t < time) start();
      while (time + STEP / 2 < t) step(Math.min(STEP, t - time));
    },
    draw,
    // เปลี่ยนมุมกล้องเอง (หน้าแล็บใช้ถ่ายรูปสกิล)
    look: (next) => Object.assign(cam, next),
    dispose() {
      turn += 1; // ท่าที่ยังโหลดค้างไม่ต้องเริ่มแล้ว
      vfx.dispose();
      for (const a of actors) a.av.dispose();
      composer.dispose();
      target.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // จำนวนจอ WebGL ต่อหน้ามีจำกัด ต้องคืนทันที
    },
    resize(w, h, ratio = 1) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
  };
}
