// ไพ่ในมือของทุกคนบนโต๊ะ: หุบ = กองคว่ำตรงหน้า · เปิด = พัดไพ่ในมือ
// วาดเป็นหลังไพ่ทั้งสองด้านเสมอ เครื่องเราไม่เคยได้หน้าไพ่ของคนอื่น จึงหมุนไปดูมุมไหนก็ไม่เห็น
import * as THREE from 'three';

const SHOWN = 8, SEATS = 10, RADIUS = 2.52;
const lerp = (a,b,k) => a+(b-a)*k;
const ease = t => t*t*(3-2*t);

function backArt() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 136;
  const pen = c.getContext('2d');
  pen.fillStyle = '#ffedba';
  pen.fillRect(0,0,96,136);
  pen.fillStyle = '#211c2b';
  pen.fillRect(6,6,84,124);
  pen.strokeStyle = '#ffcd56';
  for (const [r,w] of [[30,3],[23,1.5],[9,7]]) {
    pen.lineWidth = w;
    pen.beginPath();
    pen.arc(48,68,r,0,Math.PI*2);
    pen.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function createHands(group) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.34,.012),
    new THREE.MeshStandardMaterial({ map:backArt(), roughness:.6 }),SHOWN*SEATS);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.count = 0;
  group.add(mesh);
  const rigs = new Map();
  const o = new THREE.Object3D();
  const rig = id => {
    if (!rigs.has(id)) rigs.set(id,{ lift:0, hold:0, left:new THREE.Vector3(), right:new THREE.Vector3() });
    return rigs.get(id);
  };
  function place(r, seat, count, base) {
    const a = seat.turn-Math.PI, sin = Math.sin(a), cos = Math.cos(a);
    const k = ease(r.lift), n = Math.min(SHOWN,count);
    const gap = Math.min(.085,.5/n);
    // ยกเป็นโค้งขึ้นก่อนค่อยเข้าหาตัว ไม่ให้ไพ่ทะลุขอบโต๊ะ
    const far = lerp(1.6,1.96,k), y = lerp(1.15,1.44,k)+Math.sin(k*Math.PI)*.08;
    for (let j=0;j<n;j++) {
      const c = j-(n-1)/2, side = c*lerp(.012,gap,k);
      const out = far+(j-n/2)*.004*k;
      o.position.set(out*sin+side*cos,y+lerp(j*.013,-c*c*.006,k),out*cos-side*sin);
      o.rotation.set(lerp(-Math.PI/2,-.28,k),a,lerp(c*.04,-c*.12,k),'YXZ');
      o.updateMatrix();
      mesh.setMatrixAt(base+j,o.matrix);
    }
    const grip = gap*(n-1)/2+.1;
    for (const [hand,s] of [[r.left,-1],[r.right,1]]) {
      hand.set(far*sin+s*grip*cos,y-.12,far*cos-s*grip*sin);
      group.localToWorld(hand);
    }
    return n;
  }
  return {
    step(dt, state, seats, mine, still) {
      let total = 0;
      for (const id of rigs.keys()) if (!seats.has(id)) rigs.delete(id);
      for (const p of state.players) {
        const seat = seats.get(p.id);
        if (!seat) continue;
        const r = rig(p.id);
        const shown = state.live && p.count > 0 && (p.id === mine.me ? mine.open : p.open);
        const k = still ? 1 : 1-Math.exp(-dt*9);
        r.lift += ((shown ? 1 : 0)-r.lift)*k;
        r.hold = state.live && p.count > 0 ? ease(r.lift) : 0;
        if (state.live && p.count > 0) total += place(r,seat,p.count,total);
      }
      mesh.count = total;
      mesh.instanceMatrix.needsUpdate = total > 0;
    },
    pose: rig
  };
}
