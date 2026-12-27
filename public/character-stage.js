// ตัวละคร 3D ในหน้าโปรไฟล์: ใช้โมเดลเดียวกับในลาน · ลาก = หมุน · ล้อเมาส์/ถ่างนิ้ว = ซูม · ลูกศรซ้ายขวา = หมุน
// วาดเฉพาะตอนเปิดหน้าอยู่ ปิดแล้วหยุด ไม่กินแบต
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createAvatar } from './lounge-model.js';

const HOME = { y: 1.15, z: 4.7 };
const CENTER_Y = 0.95;
const KEY_TURN = Math.PI / 8;
const SHOW_ANGLE = 0.45; // หันเฉียงนิดหน่อย เห็นทั้งตัวและของด้านข้าง
const MAX_PIXEL_RATIO = 2;

export function createCharacterStage(canvas, { onTurn = () => {} } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.2);
  sun.position.set(2, 4, 4);
  // แสงติดกับกล้อง หมุนไปด้านหลังแล้วยังเห็นชัด ไม่มืด
  camera.add(sun);
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }),
  );
  scene.add(new THREE.HemisphereLight(0xc7d6ff, 0x6a6a5a, 1.7), camera, floor);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enablePan: false, enableDamping: true,
    minDistance: 2.6, maxDistance: 22, minPolarAngle: 0.5, maxPolarAngle: Math.PI / 2,
  });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let avatar = null;
  let goal = 0; // มุมที่ตัวละครกำลังหันไป
  let facing = null; // มุมเทียบกับกล้องที่ต้องหันให้ดู · null = ผู้ใช้หมุนเองอยู่
  let last = 0;
  let wingView = false;
  let backView = false;

  function frameOutfit() {
    const spread = backView && wingView;
    const targetY = spread ? 1.38 : CENTER_Y;
    const away = camera.position.clone().sub(controls.target);
    controls.target.y = targetY;
    // เผื่อทั้งความสูงและระยะปลายปีกสองข้าง โดยยังซูมเองได้หลังเปลี่ยนหมวด
    const distance = spread ? Math.max(8.2, 12.4 / camera.aspect) : (wingView ? 6.4 : HOME.z);
    camera.position.copy(controls.target).add(away.setLength(distance));
    controls.update();
  }

  // เทียบกับกล้องทุกเฟรม เพราะปัดแรงๆ แล้วกล้องยังไหลต่ออีกพัก · เลือกรอบที่ใกล้สุด ไม่หมุนอ้อม
  function aim(now) {
    if (facing === null) return goal;
    const want = controls.getAzimuthalAngle() + facing;
    return now + Math.atan2(Math.sin(want - now), Math.cos(want - now));
  }
  controls.addEventListener('start', () => {
    facing = null; // จับหมุนเองแล้ว เลิกหันให้
    if (avatar) goal = avatar.root.rotation.y;
    onTurn();
  });
  canvas.addEventListener('keydown', event => {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!way) return;
    event.preventDefault();
    facing = null;
    goal += way * KEY_TURN;
    onTurn();
  });

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (wingView && backView) frameOutfit();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const { root } = avatar;
    controls.update();
    goal = aim(root.rotation.y);
    root.rotation.y += (goal - root.rotation.y) * (calm.matches ? 1 : 1 - Math.exp(-dt * 9));
    avatar.update(dt, { previewWings: wingView && backView });
    renderer.render(scene, camera);
  }

  return {
    start(look) {
      if (avatar) avatar.setLook(look);
      else {
        avatar = createAvatar(look);
        scene.add(avatar.root);
      }
      backView = false;
      wingView = Boolean(avatar.wing());
      camera.position.set(0, HOME.y, wingView ? 6.4 : HOME.z);
      controls.target.set(0, CENTER_Y, 0);
      controls.update();
      facing = null;
      goal = avatar.root.rotation.y = SHOW_ANGLE;
      last = performance.now();
      resize();
      renderer.setAnimationLoop(frame);
    },
    stop: () => renderer.setAnimationLoop(null),
    setLook(look) {
      avatar.setLook(look);
      const hasWing = Boolean(avatar.wing());
      if (hasWing === wingView) return;
      wingView = hasWing;
      frameOutfit();
    },
    // หันด้านหน้าหรือด้านหลังเข้าหากล้อง ไม่ว่าจะหมุนกล้องไปมุมไหนอยู่
    show(back) {
      facing = back ? Math.PI : (wingView ? .12 : SHOW_ANGLE);
      if (back === backView) return;
      backView = back;
      frameOutfit();
    },
  };
}
