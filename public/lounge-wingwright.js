// ช่างทำปีก: NPC ปากทางด่านบนเมฆ สวมปีกให้ดูเป็นตัวอย่าง ยืนหน้าโต๊ะช่างกับปีกที่รอเจ้าของ
// ใช้ตัวละครชุดเดียวกับผู้เล่น จึงเข้ากับทั้งเกม · ตั้งข้างทาง ไม่บังทางเดินและเสากระโดด (WINGWRIGHT ใน lounge-terrain.js)
import * as THREE from 'three';
import { createAvatar } from './lounge-model.js';
import { WINGWRIGHT, groundAt } from './lounge-terrain.js';
import { WINGS_FOR_ALL } from './wing-options.js';
import { createKit, HUE } from './sky-kit.js';
import { workshop } from './sky-props.js';

const LOOK = { cls: 3, body: 0, skin: 1, hat: 0, face: 0, back: 0, outfit: 0, mantle: 1, wing: 1 };
const AWAKE = 26; // ไกลกว่านี้ไม่วาดตัวช่าง เหลือแต่ร้านกับป้ายให้เห็นว่ามีอะไร
const HIDE = 60;
const SHADE = 13; // เงาของช่างวาดซ้ำทั้งตัว จึงเปิดเฉพาะตอนยืนใกล้พอจะเห็น

function signTexture() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 160 });
  const g = c.getContext('2d');
  g.fillStyle = '#f0e2c0';
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#a9803f';
  g.lineWidth = 8;
  g.strokeRect(12, 12, 488, 136);
  g.fillStyle = '#54351c';
  g.textAlign = 'center';
  g.font = 'bold 58px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
  g.fillText('โรงช่างปีก', 256, 78);
  g.font = '34px "IBM Plex Sans Thai", "Noto Sans Thai", sans-serif';
  g.fillText(WINGS_FOR_ALL ? 'หยิบปีกไปบินได้เลย' : 'ผ่านด่านบนเมฆ รับปีกไปบิน', 256, 126);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function buildWingwright() {
  const { x, z, gate } = WINGWRIGHT;
  const root = new THREE.Group();
  root.name = 'Wingwright';
  root.position.set(x, groundAt(x, z), z);
  root.rotation.y = Math.atan2(gate.x - x, gate.z - z); // แกน +z ของร้านหันหาคนที่เดินมา

  const kit = createKit(root, undefined, { wood: 2 });
  const { add, beam } = kit;
  const { bench, crate, lantern, wings } = workshop(kit);
  // พื้นกระดานกันหญ้า แล้วของช่างเรียงด้านหลังเป็นครึ่งวง ด้านหน้าเปิดโล่ง
  for (let i = 0; i < 9; i += 1) add('box', 'wood', i % 2 ? HUE.oak : 0xa56f3f, [-1.5 + i * 0.375, 0.02, -0.55], [0.36, 0.08, 2.1 - Math.abs(i - 4) * 0.12]);
  bench(-0.95, 0.05, -0.75, 0.45);
  crate(1.35, 0.05, -0.35, 0.44, 0.3);
  crate(1.4, 0.49, -0.35, 0.3, 0.8);
  lantern(-1.55, 0, -0.1);
  // ปีกโชว์บนขาตั้งใต้ป้าย
  for (const s of [-1, 1]) beam([s * 1.75, -0.1, -1.45], [s * 1.75, 2.95, -1.45], 0.07, HUE.walnut);
  beam([-1.95, 2.3, -1.45], [1.95, 2.3, -1.45], 0.05, HUE.walnut);
  beam([-1.95, 2.95, -1.45], [1.95, 2.95, -1.45], 0.06, HUE.walnut);
  beam([0.25, 0, -1.3], [0.25, 1.5, -1.3], 0.045, HUE.walnut);
  wings(0.25, 1.15, -1.3, 0.78, 0, [0xfff3cf, 0xf3c768, 0xffe2a0]);
  add('box', 'wood', HUE.walnut, [0, 2.62, -1.43], [2, 0.66, 0.07]);
  kit.finish();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.58), new THREE.MeshLambertMaterial({ map: signTexture() }));
  board.position.set(0, 2.62, -1.38);
  root.add(board);

  const av = createAvatar(LOOK);
  av.root.position.set(0.25, 0.06, 0.25);
  root.add(av.root);

  const target = new THREE.Box3(new THREE.Vector3(-1.8, 0, -1.6), new THREE.Vector3(1.8, 3, 0.7)); // แตะตรงไหนของร้านก็ได้
  let near = false, wait = 3, check = 0;
  // โมเดลโหลดทีหลังและสร้างชิ้นใหม่ได้ จึงไล่ตั้งซ้ำทุกครึ่งวินาทีแทนตั้งครั้งเดียว
  function shade(dt, on) {
    check -= dt;
    if (check > 0) return;
    check = 0.5;
    av.root.traverse((o) => { if (o.isMesh) o.castShadow = on; });
  }
  // เรียกทุกเฟรมจากวงหลัก · ไกลแล้วไม่คิดท่า จึงแทบไม่กินแรงเมื่ออยู่ส่วนอื่นของลาน
  function update(dt, camera) {
    const far = camera.position.distanceTo(root.position);
    root.visible = far < HIDE;
    av.root.visible = far < AWAKE;
    if (far > AWAKE) return;
    shade(dt, far < SHADE);
    wait -= dt;
    if (near && wait <= 0) {
      av.play('wave');
      wait = 9;
    }
    av.update(dt, { speed: 0 });
  }
  const ray = new THREE.Ray(), back = new THREE.Matrix4(), at = new THREE.Vector3();
  function hit(raycaster) {
    root.updateMatrixWorld();
    ray.copy(raycaster.ray).applyMatrix4(back.copy(root.matrixWorld).invert());
    return root.visible && Boolean(ray.intersectBox(target, at)) && at.distanceTo(ray.origin) < 20;
  }
  return { root, update, hit, greet: value => { near = value; } };
}
