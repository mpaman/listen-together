// ทางรถไฟฟ้าหลังตึก: ทางยกระดับ รางสองเส้น เสา สถานี และขบวนรถที่มองเข้าไปเห็นที่นั่ง
import * as THREE from 'three';
import { structuralMaterial } from './roof-structure.js';
import { createRoofKit } from './roof-kit.js';

import { ASOK, CAR, CARS, PERIOD, RAIL, STATION, STREET, trainCenter } from './roof-district.js';

// วาดชิ้นส่วนซ้ำเป็นชุดเดียว แทนการลบมุมให้หมอนรองรางทุกท่อนที่มองจากชั้น 27
function viaduct(root, landscape) {
  const concrete = 0xadaeaa, steel = 0x68737a, navy = 0x233958;
  const parts = [], bulbs = [];
  const box = (w,h,d,color,x,y,z,rx=0,lit=false) => {
    (lit ? bulbs : parts).push({x,y:RAIL.y+y,z:RAIL.z+z,w,h,d,color,rx});
  };
  box(2000,1.25,8.8,concrete,0,-0.5,0);
  for (const s of [-1,1]) {
    box(2000,1.15,0.28,concrete,0,0.55,s*4.35);
    box(2000,0.22,0.4,steel,0,1.1,s*4.35);
    for (const r of [-0.72,0.72]) box(2000,0.18,0.11,steel,0,0.4,s*2.12+r);
    box(2000,0.36,0.19,navy,0,0.43,s*3.46);
  }
  for (const s of [-1,1]) {
    box(1000,.22,.21,0x424855,0,.09,s*4.48);
    box(1000,.14,.18,0xc2c4c6,0,.99,s*4.51);
    box(1000,.078,.085,0xa99a81,0,.34,s*4.54);
    box(1000,.07,.09,0x202836,0,-.69,s*4.46);
    for (let x=-130;x<330;x+=5.6) {
      box(.16,1.14,.16,0x65737b,x,.54,s*4.55);
      box(.28,.22,.18,0x333d4b,x,.3,s*4.64);
    }
    for (const r of [-.72,.72]) box(1000,.032,.098,0xaebbc1,0,.51,s*2.12+r);
    for (const z of [3.35,4.92,6.51]) box(113,.18,.095,0x697e8e,STATION,6.14-.18*(z-6.21),s*z);
    for (let j=-5;j<=5;j++) {
      box(6.8,.19,.75,0x88a7bd,STATION+j*10,6.42,s*4.7,s*.18);
      box(.28,2.8,.24,0x87949f,STATION+j*10,4.26,s*4.85);
    }
  }
  for (let x=-220; x<=375; x+=0.86) box(0.24,0.18,7.5,0x5e5750,x,0.22,0);
  for (let x=-485; x<551; x+=25) {
    if (Math.abs(x-ASOK)<16) continue;
    const height = RAIL.y-STREET-1;
    box(2,height,2,concrete,x,-1-height/2,0);
    box(3,1.2,8,concrete,x,-1.48,0);
    box(2.4,0.9,5,concrete,x,-2.27,0);
  }
  // ทางเดินจากไทมส์ สแควร์ ผ่านโรงแรมไปถึงชั้นจำหน่ายตั๋ว
  box(333,0.55,4.6,concrete,21,-7.4,4.5);
  for (const z of [2.25,6.75]) box(333,1.1,0.13,steel,21,-6.64,z);
  for (let x=-133; x<140; x+=11) {
    box(0.2,3.35,0.2,steel,x,-5.45,6.65);
    box(6.7,0.13,0.15,0xfff0cb,x,-3.92,6.69,0,true);
  }
  box(276,0.19,4.75,0x537177,4,-3.69,4.5);
  for (let x=-133;x<140;x+=3.5) {
    box(.09,.12,4.79,0x9dacab,x,-3.56,4.5);
    box(.18,1.35,.18,0x7d8389,x,-6.52,6.83);
  }
  for (const [x,z] of [[19,17],[58,17],[42,-39],[153,-23]]) {
    const side = Math.sign(z), length = Math.abs(z)-4;
    if (z<0) box(5.2,0.6,10,concrete,x,-7.4,0);
    box(5.4,0.24,length,0x608591,x,-3.84,side*(4+length/2));
    for (const off of [-2.5,2.5]) {
      for(let v=5;v<Math.abs(z);v+=6) box(0.19,3.4,0.19,steel,x+off,-5.5,side*v);
      box(0.18,0.16,length,0xffe2ab,x+off,-4.1,side*(4+length/2),0,true);
    }
    box(5.2,0.61,length,concrete,x,-7.4,side*(4+length/2));
    for (const off of [-2.5,2.5]) box(0.15,1.2,length,steel,x+off,-6.6,side*(4+length/2));
  }
  // ช่องแสงบนหลังคาและแนวตะเข็บช่วยให้แยกสถานีออกจากทางวิ่งไกล ๆ
  for (let x=STATION-54;x<=STATION+54;x+=3) {
    for (const side of [-1,1]) box(0.09,0.18,6.7,steel,x,6.06,side*6.21,side*0.18);
  }
  box(124,1.24,18.8,concrete,STATION,-7.7,0);
  for (const s of [-1,1]) {
    box(106,0.65,5.3,concrete,STATION,1.02,s*6.8);
    box(106,0.12,0.34,0xf2c445,STATION,1.4,s*4.55);
    box(106,1.96,0.15,navy,STATION,2.28,s*9.3);
    box(106,1.1,0.18,navy,STATION,5.29,s*9.3);
    box(118,0.18,6.7,0xc6cdd1,STATION,5.93,s*6.21,s*0.18);
    box(116,0.19,3.05,0x8797a0,STATION,6.64,s*1.5,s*0.06);
    box(107,0.17,0.26,0xffebc0,STATION,5.04,s*8.9,0,true);
    for (let i=-5; i<=5; i++) {
      box(0.32,5,0.32,steel,STATION+i*10,3.62,s*8.7);
      box(0.24,0.17,6.8,steel,STATION+i*10,6.1,s*6.21,s*0.18);
      box(0.65,7.7,0.65,concrete,STATION+i*10,-3,s*8.7);
    }
  }
  const lamp = new THREE.MeshBasicMaterial();
  for (const [items,material] of [[parts,structuralMaterial(landscape,RAIL)],[bulbs,lamp]]) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),material,items.length);
    const dummy = new THREE.Object3D(), tint = new THREE.Color();
    items.forEach((p,i) => {
      dummy.position.set(p.x,p.y,p.z);
      dummy.rotation.x = p.rx;
      dummy.scale.set(p.w,p.h,p.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,tint.set(p.color));
    });
    root.add(mesh);
  }
  return lamp;
}

function buildTrain(root, env, side) {
  const train = new THREE.Group(), k = createRoofKit(train, env);
  // ชิ้นเล็กมองผ่านระยะระดับตึก ใช้กล่องเรียบ ยกเว้นขอบมนที่กำหนดรูปทรงหัวรถ
  const box = (w,h,d,skin,x,y,z,opts) => {
    if (opts?.round>=0.14) k.box(w,h,d,skin,x,y,z,opts);
    else k.add(new THREE.BoxGeometry(w,h,d),skin,x,y,z,0,0,opts?.rz ?? 0);
  };
  const { cyl, mat, glow } = k, body = mat(0xf0eeea, '', { roughness: 0.32, metalness: 0.1 }), blue = mat(0x124384, '', { roughness: 0.35 }), red = mat(0xc8442f, '', { roughness: 0.4 });
  const glass = mat(0x10171c, '', { roughness: 0.06, metalness: 0.2 }), inside = glow(0xffe0b0, 0.12, 1.5, 0x8b949a), dark = mat(0x26282b), steel = mat(0x9a9c9e, 'metal'), seat = mat(0x2d5f8f);
  const HW = 1.56;
  const ac = mat(0xbdc5c9, '', { roughness:0.82 });
  for (let i = 0; i < CARS; i += 1) {
    const x = i * CAR, end = i === 0 ? -1 : i === CARS - 1 ? 1 : 0;
    box(CAR - 0.35, 0.86, HW * 2, body, x, -0.55, 0, { round: 0.06 });
    box(CAR - 0.35, 0.4, HW * 2, body, x, 1.02, 0, { round: 0.14 });
    box(CAR - 0.4, 0.38, HW * 2 + 0.02, blue, x, -0.32, 0, { round: 0.01 });
    box(CAR - 0.4, 0.06, HW * 2 + 0.025, red, x, -0.48, 0, { round: 0.01 });
    box(CAR - 0.5, 0.06, HW * 2 - 0.1, inside, x, 0.84, 0);
    box(CAR - 0.5, 0.05, HW * 2 - 0.1, dark, x, -0.1, 0);
    // เสาระหว่างหน้าต่าง กับช่องกระจกที่มองทะลุเข้าไปได้
    for (let n = 0; n <= 18; n += 1) for (const s of [-1, 1]) box(n % 4 === 2 ? 0.1 : 0.16, 1, 0.06, body, x - CAR / 2 + 0.25 + n * (CAR - 0.5) / 18, 0.38, s * (HW - 0.03), { round: 0.01 });
    for (const dx of [-7.6,-2.54,2.54,7.6]) for (const s of [-1, 1]) {
      box(1.24, 1.62, 0.03, mat(0xdcdad4, '', { roughness: 0.3 }), x + dx, 0.05, s * (HW + 0.005), { round: 0.02 });
      for (const q of [-0.3, 0.3]) box(0.44, 0.86, 0.04, glass, x + dx + q, 0.3, s * (HW + 0.012), { round: 0.05 });
      box(0.03, 1.6, 0.045, dark, x + dx, 0.05, s * (HW + 0.012), { round: 0.005 });
    }
    for (const s of [-1, 1]) box(2.6, 0.34, 0.4, seat, x, 0.1, s * 0.85, { round: 0.06 });
    for (const q of [-3, -1.2, 1.2, 3]) cyl(0.02, 0.02, 0.95, steel, x + q, 0.36, 0, 6);
    for (const q of [-6.4,-2.3,2.3,6.4]) box(3.1, 0.28, 1.96, ac, x + q, 1.31, 0, { round: 0.05 });
    for (const q of [-7.5, 7.5]) {
      box(1.9, 0.3, 1.7, dark, x + q, -1.14, 0);
      for (const w of [-0.6, 0.6]) for (const s of [-1, 1]) cyl(0.32, 0.32, 0.12, steel, x + q + w, -1.24, s * 0.68, 18, Math.PI / 2);
    }
    if (i) box(0.5, 1.7, 1.6, dark, x - CAR / 2, 0.1, 0);
    if (end) { // หัวรถโค้งลาด กระจกหน้ากว้าง ไฟหน้า และป้ายปลายทาง
      const fx = x + end * (CAR / 2 - 0.16);
      box(0.7, 1.3, HW * 2 - 0.04, body, fx, -0.35, 0, { round: 0.28 });
      box(0.5, 1.2, HW * 2 - 0.16, glass, fx + end * 0.02, 0.52, 0, { rz: end * 0.2, round: 0.2 });
      box(0.06, 0.16, 1.1, glow(0xffa63d, 0.7, 2), fx + end * 0.24, 1.0, 0);
      for (const s of [-1, 1]) box(0.08, 0.14, 0.42, glow(end === -side ? 0xfff2d0 : 0xff3a24, 0.5, 3.6), fx + end * 0.33, -0.36, s * 0.72);
    }
  }
  k.finish();
  train.position.set(0, RAIL.y + 2.05, RAIL.z + side * 2.12);
  train.userData.live = true;
  root.add(train);
  return { train, k, side };
}

export function buildRail(root, env) {
  const lamp = viaduct(root, env.landscape);
  const trains = [buildTrain(root, env, 1), buildTrain(root, env, -1)];
  return (time, night) => {
    lamp.color.setScalar(0.35 + night * 2.4);
    for (const { train, k: kit, side } of trains) {
      kit.light(night, time);
      const offset = side > 0 ? PERIOD - 3 : PERIOD - 14.6;
      train.position.x = trainCenter(time + offset,-side) - CAR*(CARS-1)/2;
    }
  };
}
