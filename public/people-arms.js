// อาวุธประจำอาชีพ: คืนกล่องเปล่าทันทีแล้วเติมรูปเมื่อโหลดเสร็จ ผู้เรียกจึงไม่ต้องรอ
import * as T from 'three';
import { loadProp } from './people.js';
import { weaponProbe } from './lounge-motion-clear.js';

export const CLASS_WEAPONS = ['sword', 'hammer', 'staff', 'bow', 'dagger'];

const probes = {}; // จุดตัวแทนไว้ตรวจว่าอาวุธโดนตัวคนถือไหม คิดครั้งเดียวต่อชนิด
export function classWeapon(kind) {
  if (!CLASS_WEAPONS.includes(kind)) return null;
  const holder = new T.Group();
  holder.name = `relic-${kind}`;
  holder.userData.ready = loadProp(`weapon-${kind}`).then((prop) => {
    const [mesh] = prop.children;
    holder.userData.probe = (probes[kind] ??= weaponProbe(mesh.geometry, mesh.scale.x));
    holder.add(prop);
  }).catch((err) => console.warn('โหลดอาวุธไม่ได้', kind, err));
  return holder;
}
