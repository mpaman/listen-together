// อาวุธจริงที่หลุดจากมือไปหมุนกลางอากาศ (ขว้างค้อน) · ใช้ทั้งในลานและหน้าลองสกิล
import * as THREE from 'three';
import { buildItem } from './lounge-items.js';
import { classWeapon } from './people-arms.js';

const Y = 1;
const SPIN = 22; // เรเดียน/วิ
const SCALE = 0.85; // ใหญ่กว่าตอนอยู่ในมือ (0.72) นิดนึง ให้เห็นตอนหมุนเร็ว

export function createThrownWeapon(scene, kind) {
  const item = new THREE.Group();
  const weapon = classWeapon(kind) ?? buildItem(kind);
  weapon.rotation.x = Math.PI / 2; // วางนอน แล้วให้กล่องนอกหมุนรอบแกนตั้ง
  item.add(weapon);
  item.visible = false;
  item.scale.setScalar(SCALE);
  scene.add(item);
  return {
    place(x, z, sec) {
      item.visible = true;
      item.position.set(x, Y, z);
      item.rotation.y = sec * SPIN;
    },
    remove: () => scene.remove(item),
  };
}
