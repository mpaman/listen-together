import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

// หมุนจากท่าที่ mixer คืนให้ในแต่ละเฟรม เพื่อไม่สะสมมุมตอนยืนนิ่ง
const rhythm = [1.65,1.95,1.42,1.8,1.55];
export function motionLayer(turn, actor, cls, time, weights, lean, blend) {
  if (blend <= .001) return;
  const phase = time*(rhythm[cls] ?? rhythm[0]);
  const breath = Math.sin(phase)*weights.idle;
  const stride = weights.run + .4*weights.walk;
  const bank = THREE.MathUtils.clamp(lean,-1,1)*stride;
  turn(actor.model,actor.bones.chest,.022*breath+.085*stride,0,-.045*bank,blend);
  turn(actor.model,actor.bones.head,-.014*breath-.055*stride-.06*weights.air,
    .042*Math.sin(phase*.45)*weights.idle+.09*bank,.075*bank,blend);
}

// จุดอ้างอิงจากร่าง KayKit ในท่า T วัดจากพื้นถึงหัวไหล่ และจากกลางลำตัวถึงปลายนิ้ว
const shoulder = 1.107;
const arm = [[0,'chest'],[.212,'upperarm'],[.454,'lowerarm'],[.713,'wrist'],[.787,'hand']];
const leg = [[0,'foot'],[.145,'lowerleg'],[.292,'upperleg'],[.519,'hips']];
const trunk = [[0,'hips'],[.598,'spine'],[.973,'chest'],[1.241,'head']];
const middle = new Set(['head','chest','spine','hips']);
function segment(point) {
  const x = Math.abs(point.x);
  const y = point.y;
  if (y < .52 && x > .025) return [leg,y];
  if (x > .19 && y < 1.27 && y > .91 - x * .22) return [arm,x];
  return [trunk,y];
}

function weights(point, indices) {
  const [chain,distance] = segment(point);
  const side = point.x >= 0 ? 'l' : 'r';
  const bone = name => indices.get(middle.has(name) ? name : name+side);
  let a = bone(chain[0][1]);
  for (const [pivot,name] of chain.slice(1)) {
    const b = bone(name);
    const radius = Math.min(.075, pivot*.22);
    if (distance < pivot+radius) {
      const t = THREE.MathUtils.smoothstep(distance,pivot-radius,pivot+radius);
      return [a,b,t];
    }
    a = b;
  }
  return [a,a,0];
}

// หาระดับมือจากช่วงปลายแขนทั้งสองข้าง เพื่อให้เท้าติดพื้นและมือถึงจุดถือของ
function fit(source) {
  source.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(source,true);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const ratio = size.x / size.y;
  if (!(ratio > .68 && ratio < 1.6 && size.z < size.x*.8)) throw Error('Expected frontal T pose');
  const hands = new THREE.Box3();
  const p = new THREE.Vector3();
  source.traverse(o => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh || o.morphTargetInfluences || Array.isArray(o.material)) throw Error('Expected static mesh');
    const attr = o.geometry.getAttribute('position');
    for (let i=0; i<attr.count; i++) {
      p.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);
      if (Math.abs(p.x-center.x) > .43*size.x) hands.expandByPoint(p);
    }
  });
  const level = (hands.min.y+hands.max.y)/2 - bounds.min.y;
  if (!(level > .35*size.y && level < .75*size.y && hands.max.y-hands.min.y < .22*size.y)) throw Error('Hands not level');
  return {center, floor:bounds.min.y, level, width:1.94/size.x, height:size.y};
}

function skinPart(mesh, frame, rig) {
  const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  const pos = geometry.getAttribute('position');
  const joints = new Uint16Array(pos.count*4);
  const values = new Float32Array(pos.count*4);
  const v = new THREE.Vector3();
  for (let i=0; i<pos.count; i++) {
    v.fromBufferAttribute(pos,i);
    v.x = (v.x-frame.center.x)*frame.width;
    v.z = (v.z-frame.center.z)*frame.width;
    const rise = v.y-frame.floor;
    v.y = rise <= frame.level ? rise*shoulder/frame.level :
      shoulder + (rise-frame.level)*(2.35-shoulder)/(frame.height-frame.level);
    if (!Number.isFinite(v.lengthSq())) throw Error('Invalid vertex');
    pos.setXYZ(i,v.x,v.y,v.z);
    const [a,b,t] = weights(v,rig.indices);
    if (a === undefined || b === undefined) throw Error('Unknown joint');
    joints.set([a,b],i*4);
    values.set([1-t,t],i*4);
  }
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(values,4));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const out = new THREE.SkinnedMesh(geometry,mesh.material);
  out.name = mesh.name;
  out.userData = {...mesh.userData};
  out.bind(rig.skeleton,new THREE.Matrix4());
  return out;
}

export function attachChibi(base, source) {
  const frame = fit(source);
  const scene = clone(base.scene);
  const old = [];
  scene.traverse(o => { if (o.isMesh) old.push(o); });
  const body = old.find(o => o.isSkinnedMesh && o.name.endsWith('_Body'));
  if (!body) throw Error('No KayKit body');
  const skeleton = body.skeleton;
  const indices = new Map(skeleton.bones.map((b,i)=>[b.name,i]));
  const parts = [];
  source.traverse(o => {
    if (o.isMesh) parts.push(skinPart(o,frame,{skeleton,indices}));
  });
  if (!parts.length) throw Error('Empty character');
  const parent = body.parent;
  for (const part of old) part.removeFromParent();
  parent.add(...parts);
  scene.userData.chibi = true;
  return {...base,scene};
}

export async function loadCharacter(loader,file,baseURL,customURL) {
  const base = await loader.loadAsync(baseURL+'/characters/'+file+'.glb');
  if (!customURL) return base;
  try {
    const custom = await loader.loadAsync(customURL);
    return attachChibi(base,custom.scene);
  } catch (error) {
    console.warn('ใช้ตัวเดิมเพราะโหลดชุด Chibi ไม่ได้',file,error);
    return base;
  }
}
