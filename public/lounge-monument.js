// แท่นแชมป์ (Man 11-29): รูปปั้นทองของคนที่ชนะคนจริงติดกันมากสุดในห้อง ยืนคนเดียวบนแท่นแบบอนุสาวรีย์
// ตั้งไว้นอกรั้วบนเนินหลังเวทีฝั่งขวา (Man 11-29 รอบ 30: ในลานกินที่) · กล้องเริ่มต้นหันมาทางนี้พอดี เห็นตั้งแต่เข้าห้อง
// เดินไปไม่ถึง จึงไม่ต้องมีกำแพงชน · ขยายทั้งแท่นให้ใหญ่ขึ้นเพื่อให้มองจากในลานเห็นชัด · รูปปั้นหันหน้าเข้าหาลาน (+z)
// รูปปั้น = ตัวละครจริง (createAvatar) หน้าตาเดียวกับแชมป์ แช่ท่าฉลองไว้ แล้วเปลี่ยนวัสดุเป็นทอง
import * as THREE from 'three';
import { withSurface } from './lounge-surface.js';

export const MONUMENT = { x: 12, z: -27.5, r: 1.15, top: 1.0, height: 3.4, scale: 1.6 };
const STATUE_SCALE = 1.25;
const POSE = 'party'; // ท่าฉลอง (ชูมือ) แช่ไว้กลางท่า
const FREEZE_AT = 0.55; // วินาทีของท่าที่แช่ไว้
const GOLD = 0xffcf5a;

// แผ่นป้ายลอยเหนือหัว (sprite หันหาจอเสมอ อ่านได้ทุกมุม)
function labelSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(3.2, 0.8, 1);
  const draw = (title, sub) => {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = 'rgba(24, 20, 37, 0.78)';
    g.beginPath();
    g.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 28);
    g.fill();
    g.strokeStyle = '#feae34';
    g.lineWidth = 4;
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = '#fee761';
    g.font = 'bold 44px "Noto Sans Thai", sans-serif';
    g.fillText(title, canvas.width / 2, 60, canvas.width - 48);
    g.fillStyle = '#e6edf7';
    g.font = '28px "Noto Sans Thai", sans-serif';
    g.fillText(sub, canvas.width / 2, 100, canvas.width - 48);
    texture.needsUpdate = true;
  };
  return { sprite, draw };
}

function buildPedestal(root) {
  const stone = withSurface(new THREE.MeshLambertMaterial({ color: 0x8b9bb4 }), 'stone');
  const light = withSurface(new THREE.MeshLambertMaterial({ color: 0xc0cbdc }), 'smoothStone');
  const gold = new THREE.MeshPhongMaterial({ color: 0xfeae34, shininess: 80, specular: 0x886633 });
  const tier = (r0, r1, h, y, mat) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 32), mat);
    mesh.position.y = y + h / 2;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  tier(MONUMENT.r + 0.25, MONUMENT.r + 0.35, 0.18, 0, stone); // ฐานกว้าง
  tier(MONUMENT.r, MONUMENT.r + 0.05, 0.12, 0.18, gold); // ขอบทอง
  tier(0.85, 0.95, 0.58, 0.3, light); // ตัวแท่น
  tier(1.0, 0.95, 0.12, 0.88, gold); // บ่าทองรับรูปปั้น
  // แสงส่องลงจากฟ้า (ลำแสงใส บวกแสง · bloom ทำให้ฟุ้ง) — ไม่ใช้ไฟจริง ประหยัดเครื่อง
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 1.15, 7, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfee761, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.y = MONUMENT.top + 3.5;
  root.add(beam);
  return beam;
}

// ถ้วยรางวัลหมุนรอตอนยังไม่มีแชมป์
function buildTrophy() {
  const gold = new THREE.MeshPhongMaterial({ color: 0xfeae34, shininess: 90, specular: 0x997744 });
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.12, 0.45, 24, 1, true), gold);
  cup.position.y = 0.55;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 12), gold);
  stem.position.y = 0.22;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 24), gold);
  foot.position.y = 0.05;
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 16, Math.PI), gold);
    handle.position.set(side * 0.32, 0.58, 0);
    handle.rotation.z = side * -Math.PI / 2;
    g.add(handle);
  }
  g.add(cup, stem, foot);
  g.traverse((o) => { o.castShadow = true; });
  return g;
}

// เปลี่ยนวัสดุทุกชิ้นของรูปปั้นเป็นทอง (clone ก่อนเสมอ: วัสดุโมเดลใช้ร่วมกับตัวละครจริงคลาสเดียวกัน)
function gild(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.gilded) return;
    const toGold = (src) => {
      const m = src.clone();
      m.color?.setHex(GOLD); // ลายผ้า/หน้าจาก texture ยังอยู่ แค่คูณเป็นสีทอง
      if (m.emissive) m.emissive.setHex(0x2a1c00);
      if ('metalness' in m) {
        m.metalness = 0.75;
        m.roughness = 0.35;
      }
      if ('shininess' in m) m.shininess = 80;
      return m;
    };
    o.material = Array.isArray(o.material) ? o.material.map(toGold) : toGold(o.material);
    o.userData.gilded = true;
    o.castShadow = true;
  });
}

const meshCount = (root) => {
  let n = 0;
  root.traverse((o) => { if (o.isMesh) n += 1; });
  return n;
};

// groundY = ความสูงเนินตรงที่ตั้ง (ฐานจมลงนิดหน่อย กันลอยตรงที่เนินเอียง)
export function buildMonument(scene, createAvatar, groundY = 0) {
  const root = new THREE.Group();
  root.position.set(MONUMENT.x, groundY - 0.15, MONUMENT.z);
  root.scale.setScalar(MONUMENT.scale);
  scene.add(root);
  const beam = buildPedestal(root);
  const trophy = buildTrophy();
  trophy.position.y = MONUMENT.top;
  root.add(trophy);
  const label = labelSprite();
  label.sprite.position.y = MONUMENT.top + 3.1;
  root.add(label.sprite);
  label.draw('แท่นแชมป์', 'ชนะคนในลานประลองติดกันมากสุด ได้ขึ้นแท่น');

  let statue = null; // { av, key, meshes, freeze }
  let clock = 0;

  function set(champion) {
    const key = champion ? `${champion.name}|${JSON.stringify(champion.look)}` : '';
    if (champion) label.draw(`แชมป์: ${champion.name}`, `ชนะคนจริงติดกัน ${champion.wins} ครั้ง · บินได้!`);
    else label.draw('แท่นแชมป์', 'ชนะคนในลานประลองติดกันมากสุด ได้ขึ้นแท่น');
    if ((statue?.key ?? '') === key) return;
    if (statue) root.remove(statue.av.root);
    statue = null;
    trophy.visible = !champion;
    if (!champion) return;
    const av = createAvatar(champion.look);
    av.root.position.y = MONUMENT.top;
    av.root.scale.setScalar(STATUE_SCALE);
    root.add(av.root);
    av.setCrown?.(champion.wins); // มงกุฎตามจำนวนชนะ (ชุบทองไปพร้อมตัว)
    statue = { av, key, meshes: 0, freeze: null };
  }

  // ทุกเฟรม: โมเดลโหลดเสร็จ (จำนวนชิ้นเปลี่ยน) → ชุบทอง + เริ่มท่าฉลอง · เล่นท่าถึง FREEZE_AT แล้วหยุดอัปเดต (นิ่งเหมือนรูปปั้น)
  function update(dt) {
    clock += dt;
    beam.material.opacity = 0.07 + Math.sin(clock * 1.6) * 0.025;
    if (trophy.visible) {
      trophy.rotation.y = clock * 0.8;
      trophy.position.y = MONUMENT.top + 0.1 + Math.sin(clock * 2) * 0.05;
    }
    if (!statue) return;
    const n = meshCount(statue.av.root);
    if (n !== statue.meshes) {
      statue.meshes = n;
      gild(statue.av.root);
      statue.av.play(POSE);
      statue.freeze = FREEZE_AT;
    }
    if (statue.freeze === null || statue.freeze <= 0) return;
    const step = Math.min(dt, statue.freeze);
    statue.freeze -= step;
    statue.av.update(step, {});
  }

  return { set, update };
}
