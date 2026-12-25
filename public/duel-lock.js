// มุมเล็งรอบตัวเป้าที่ล็อก (แทนวงแดงใต้เท้า · Man ขอ 2026-12-25)
// วาดทับทุกอย่าง ไม่จมพื้น/ไม่หลังเสา และไม่ปนกับพื้นร้าวที่แปลว่า "จะโดนตรงนี้"
import * as THREE from 'three';

const W = 192;
const H = 256;
const SIZE = { w: 1.5, h: 2 };
const CENTER_Y = 0.95;
const ARM = 46;
const PAD = 14;

function drawCorners() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  // ขอบเข้มก่อนแล้วเส้นขาวทับ: เห็นชัดทั้งบนหิมะและพื้นมืด
  for (const [color, width] of [['#14121f', 18], ['#ffffff', 9]]) {
    g.strokeStyle = color;
    g.lineWidth = width;
    for (const [x, y, sx, sy] of [[PAD, PAD, 1, 1], [W - PAD, PAD, -1, 1], [PAD, H - PAD, 1, -1], [W - PAD, H - PAD, -1, -1]]) {
      g.beginPath();
      g.moveTo(x + ARM * sx, y);
      g.lineTo(x, y);
      g.lineTo(x, y + ARM * sy);
      g.stroke();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createLockMark(scene) {
  let sprite = null; // สร้างตอนล็อกครั้งแรก
  let since = 0;
  function build() {
    sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: drawCorners(), color: 0xfff0b0, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    sprite.renderOrder = 30;
    scene.add(sprite);
  }
  return {
    // t = วินาทีของเกม · เพิ่งล็อก = มุมหุบจากไกลเข้ามาจับตัว
    show(pos, t) {
      if (!sprite) build();
      if (!sprite.visible || !since) since = t;
      sprite.visible = true;
      const snap = 1 + 0.7 * Math.max(0, 1 - (t - since) / 0.18);
      const k = snap * (1 + Math.sin(t * 5) * 0.03);
      sprite.position.set(pos.x, pos.y + CENTER_Y, pos.z);
      sprite.scale.set(SIZE.w * k, SIZE.h * k, 1);
    },
    hide() {
      since = 0;
      if (sprite) sprite.visible = false;
    },
  };
}
