// เงาสัมผัส: รอยมืดนุ่มตรงที่ของแตะพื้น · เงาแดดอย่างเดียวหายไปตอนครึ้ม กลางคืน และคุณภาพต่ำ ของเลยดูลอย
import * as THREE from 'three';

const SIZE = 64;
function softBox(round) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let j = 0; j < SIZE; j += 1) {
    for (let i = 0; i < SIZE; i += 1) {
      const x = Math.abs((i + 0.5) / SIZE * 2 - 1), y = Math.abs((j + 0.5) / SIZE * 2 - 1);
      const d = round ? Math.hypot(x, y) : Math.hypot(Math.max(0, x - 0.55), Math.max(0, y - 0.55)) / 0.45;
      const k = Math.max(0, 1 - d);
      data[(j * SIZE + i) * 4 + 3] = 255 * k * k * (3 - 2 * k);
    }
  }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export function createContacts(scene) {
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const material = (round, opacity) => new THREE.MeshBasicMaterial({
    color: 0x05070a, map: softBox(round), transparent: true, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const disc = material(true, 0.62), box = material(false, 0.5);
  const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  return {
    // ของนิ่ง: กว้าง w ลึก d
    still(x, y, z, w, d, round = false, parent = scene) {
      const m = new THREE.Mesh(plane, round ? disc : box);
      m.position.set(x, y, z);
      m.scale.set(w, 1, d);
      m.renderOrder = 1;
      parent.add(m);
      return m;
    },
    actor() {
      const m = new THREE.Mesh(plane, disc);
      m.renderOrder = 1;
      scene.add(m);
      return m;
    },
    // เอียงตามเนิน และเล็กลงเมื่อลอยสูงขึ้น
    follow(m, x, y, z, ground) {
      const h = ground(x, z), gap = y - h;
      m.visible = gap < 2.5 && gap > -0.4;
      if (!m.visible) return;
      normal.set(ground(x - 0.25, z) - ground(x + 0.25, z), 0.5, ground(x, z - 0.25) - ground(x, z + 0.25)).normalize();
      if (normal.y < 0.6) normal.copy(up); // ขอบสะพานหรือเสา
      m.quaternion.setFromUnitVectors(up, normal);
      m.position.set(x, h + 0.025, z);
      m.scale.setScalar(1.15 * (1 - Math.max(0, gap) / 2.5));
    },
  };
}
