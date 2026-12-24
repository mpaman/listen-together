// อาวุธประจำอาชีพ: คืนกล่องเปล่าทันทีแล้วเติมรูปเมื่อโหลดเสร็จ ผู้เรียกจึงไม่ต้องรอ
import * as T from 'three';
import { loadProp } from './people.js';

export const CLASS_WEAPONS = ['sword', 'hammer', 'staff', 'bow', 'dagger'];

export function classWeapon(kind) {
  if (!CLASS_WEAPONS.includes(kind)) return null;
  const holder = new T.Group();
  holder.name = `relic-${kind}`;
  holder.userData.ready = loadProp(`weapon-${kind}`).then((prop) => holder.add(prop)).catch((err) => console.warn('โหลดอาวุธไม่ได้', kind, err));
  return holder;
}
