import * as T from 'three';
import { islands, skyLand, climbs } from './sky-land.js';

const gold = 0xffbd57;
const ivory = 0xffebc4;
const bark = 0x704039;
const mint = 0x49ffe8;

import { meadow, sunset, flowerMaterial, cascadeMaterial, cascade, glow } from './sky-atmosphere.js';

import { bridgeZ, gatePhase, heatLimits, pulses, shutters, springs } from './sky-trials.js';

// รวมชิ้นส่วนที่เปลี่ยนสีและขยับทุกเฟรมให้วาดเพียงสองชุด
function buildObstacles(scene) {
  const bars = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),3+shutters.length*4+pulses.size*8);
  const rings = new T.InstancedMesh(new T.TorusGeometry(1,.075,6,36),
    new T.MeshBasicMaterial(),heatLimits.size+springs.length*2);
  bars.frustumCulled = rings.frustumCulled = false;
  scene.add(bars,rings);
  const tmp = new T.Object3D();
  const amber = new T.Color(0xff9228), red = new T.Color(0xff244c);
  const mint = new T.Color(0x37ffd2), blue = new T.Color(0x42caff);
  const white = new T.Color(0xfff3cf);
  const heat = new T.Color();
  function put(mesh,i,color,x,y,z,w,h,d) {
    tmp.position.set(x,y,z);
    tmp.scale.set(w,h,d);
    tmp.rotation.x=mesh===rings ? Math.PI/2 : 0;
    tmp.updateMatrix();
    mesh.setMatrixAt(i,tmp.matrix);
    mesh.setColorAt(i,color);
  }
  return ({index,elapsed,age}) => {
    const z=bridgeZ(elapsed);
    put(bars,0,red,.15,1.84,z,1.66,.26,.17);
    for(const s of [-1,1]) put(bars,s===1?1:2,white,.15+s*.68,1.84,z,.11,.27,.18);
    let slot=3;
    for (const gate of shutters) {
      const state=gatePhase(gate,index===gate.index ? age : 0);
      const color=state.locked ? red : mint;
      for (const s of [-1,1]) {
        put(bars,slot++,color,gate.x+s*(state.locked ? .33 : .95),gate.y,gate.z+.13,.67,.19,.2);
        // ขีดบอกเวลาหดลงก่อนประตูเปลี่ยนสถานะ
        put(bars,slot++,white,gate.x+s*.72,gate.y,gate.z+.13,.09,
          1.35*state.left/(state.locked?gate.period-gate.open:gate.open)+.02,.12);
      }
    }
    // เสายกขึ้นล้อมแท่นตอนปิด เมื่อผ่านแล้วปลดถาวรจนเริ่มใหม่
    for (const [i,pulse] of pulses) {
      const p=islands[i];
      const locked=index<i && gatePhase(pulse,index===i-1 ? age : 0).locked;
      for(let j=0;j<8;j++) {
        const a=j*Math.PI/4;
        put(bars,slot++,locked?red:mint,p.x+Math.sin(a)*p.r*.94,
          p.y+(locked ? .42:.06),p.z+Math.cos(a)*p.r*.94,.09,locked ? .84:.1,.09);
      }
    }
    let n=0;
    for (const [i,limit] of heatLimits) {
      const p=islands[i];
      const t=i===index ? Math.min(1,age/limit) : 0;
      const r=p.r*(.88-.76*t);
      const color=pulses.has(i) && index<i ? (index===i-1 && !gatePhase(pulses.get(i),age).locked ? mint : red) : heat.copy(amber).lerp(red,t);
      put(rings,n++,color,p.x,p.y+.054,p.z,r,r,.47);
    }
    for (const i of springs) {
      const p=islands[i];
      for(const ratio of [.58,.87]) {
        const r=p.r*ratio;
        put(rings,n++,ratio>.7?blue:mint,p.x,p.y+.064,p.z,r,r,.52);
      }
    }
    for(const mesh of [bars,rings]) {
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  };
}

export function buildIslands() {
  const scene = new T.Scene();
  const updateObstacles = buildObstacles(scene);
  scene.fog = new T.FogExp2(0xb9b3e0, .023);
  let seed = 74;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dome = sunset(scene);
  const water = cascadeMaterial();
  const flowers = flowerMaterial(rand);
  const sun = new T.DirectionalLight(0xffd49a, 3.15);
  sun.position.set(-16, 17, -30);
  sun.target.position.set(1,0,-19);
  // ฉากหยุดนิ่งจึงเก็บเงาครั้งเดียว ยกเว้นตัวละครที่มีเงาแยกตามตำแหน่ง
  sun.castShadow = true;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.normalBias = .035;
  Object.assign(sun.shadow.camera,{left:-24,right:24,bottom:-15,top:15,near:.1,far:60});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,new T.HemisphereLight(0xffeeff,0xb8bbff,1.62));
  const summit = islands.at(-1);
  glow(scene,0xffbc52,summit.x,summit.y+1.58,summit.z-.45,4.7);
  glow(scene,mint,-1,2.63,-17.4,1.69);
  const tau = Math.PI * 2;
  const shapes = {
    flowers: new T.PlaneGeometry(), rock: new T.DodecahedronGeometry(1), gem: new T.OctahedronGeometry(1),
    box: new T.BoxGeometry(), disc: new T.CylinderGeometry(1, 1, 1, 24),
    cliff: new T.CylinderGeometry(1, .23, 1, 9), hoop: new T.TorusGeometry(1, .045, 6, 40),
    rod: new T.CylinderGeometry(.86, 1, 1, 7),
  };
  const batches = new Map();
  const lit = new T.MeshStandardMaterial({ flatShading: true });
  const light = new T.MeshBasicMaterial();
  const brass = new T.MeshStandardMaterial({metalness:.23,roughness:.3,flatShading:true});
  const field = new T.MeshLambertMaterial({map: meadow(rand)});
  // ภาพนิ่งใช้คำสั่งวาดร่วมกันตามทรงและวัสดุ เพื่อลดงานบนมือถือ
  function add(kind, color, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0, glow = false) {
    const key = kind + glow + (color===gold ? "brass" : color===0x83b663 ? "field" : "");
    if (!batches.has(key)) batches.set(key, { kind, glow, material: color===gold ? brass : color===0x83b663 ? field : lit, items: [] });
    const obj = new T.Object3D();
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz);
    batches.get(key).items.push({ obj, color });
    return obj;
  }
  function beam(a, b, radius, color) {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid = new T.Vector3(...a).addScaledVector(v, .5);
    add('rod', color, ...mid.toArray(), radius, v.length(), radius)
      .quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
  }
  function sakura(x,y,z,s) {
    const pt = (a,b,c) => [x+a*s,y+b*s,z+c*s];
    const trunk = [[0,0,0],[-.29,.48,.06],[-.42,.94,.05],[-.26,1.3,0],[.15,1.58,0],[.38,1.95,-.05]];
    for(let j=1;j<trunk.length;j++){
      const radius = (.38-j*.046)*s;
      beam(pt(...trunk[j-1]),pt(...trunk[j]),radius,bark);
      add('rock',bark,...pt(...trunk[j]),radius*1.05);
    }
    for(let j=0;j<7;j++) {
      beam(pt(-.1,.32,0),pt(Math.cos(j)*.72,0,Math.sin(j)*.69),.13*s,bark);
    }
    const forks = [];
    for(let i=0;i<7;i++) {
      const a=i*2.4;
      const base=pt(.16+.63*Math.cos(a),1.86+.24*Math.sin(a*3),.54*Math.sin(a));
      beam(pt(.06,1.54,0),base,.103*s,bark);
      forks.push(base);
    }
    for(let i=0;i<28;i++) {
      const a=(i%7)*2.4+rand()*.88-.44,r=Math.sqrt(rand())*1.84;
      const u=r*Math.cos(a)*1.22, v=r*Math.sin(a)*.78, t=3.09-r*.46+rand()*.38;
      const elbow=pt(u*.57,1.86+rand()*.28,v*.57);
      beam(forks[i%7],elbow,.048*s,bark);
      beam(elbow,pt(u,t,v),.027*s,bark);
      for(let j=0;j<10;j++){
        const k=(.38+rand()*.48)*s;
        const color=[0xd8427d,0xff659c,0xff94ba,0xffcae3,0xfff7fc][Math.floor(j/2)];
        add('flowers',color,...pt(u+rand()*.67-.33,t+j*.064,v+rand()*.75-.37),
          k,k*.78,1);
      }
    }
  }
  function island({x,y,z,r}, garden) {
    add('cliff',0x504966,x,y-r*.66-.15,z,r*.96,r*1.32,r*.96);
    for(let i=0;i<18;i++) {
      const a=i*tau/18, k=rand()*.28+.27;
      const u=x+Math.cos(a)*r*.67, v=z+Math.sin(a)*r*.67;
      add('rock',[0x62566a,0x766883,0x645e75][i%3],u,y-.23-r*k,v,r*.32,r*k,r*.31,0,a);
      add('gem',0x565373,x+(u-x)*.62,y-r*.88-.12,z+(v-z)*.62,r*.29,r*k*1.65,r*.26,0,a,.25);
      if (i%4!==0) continue;
      const length = garden?15:6;
      for(let j=0;j<length;j++){
        const rad=r+.035-j*j*.0017;
        add('rock',j%2?0x257454:0x51a769,x+Math.cos(a)*rad+rand()*.08,
          y-.03-j*.076,z+Math.sin(a)*rad+rand()*.08,.14-j*.005,.105,.12);
      }
    }
    add('disc',gold,x,y-.14,z,r,.23,r);
    add('disc',garden?0x83b663:0xd6bca7,x,y-.04,z,r*.94,.08,r*.94);
    for(let j=0;j<24;j++){
      const a=tau*(j+.5)/24;
      add('gem',0xffebae,x+Math.sin(a)*r*.997,y-.12,z+Math.cos(a)*r*.997,.027,.036,.027);
    }
    const ring = garden ? 1.34 : r*.8;
    if(garden && z!==0) add('disc',0xe5c4a6,x,y-.018,z,ring,.05,ring);
    for(const ratio of (z===0 ? [] : [1,.87,.61])) {
      const radius=ring*ratio;
      add('hoop',ratio===1?gold:0xb88e79,x,y+.009,z,radius,radius,.16,Math.PI/2);
    }
    if(!garden) return;
    for(let i=0;i<180;i++){
      const a=rand()*tau, k=r*(.66+rand()*.31);
      if(Math.abs(Math.cos(a))<.48) continue;
      const u=x+Math.cos(a)*k,v=z+Math.sin(a)*k;
      const h=.09+rand()*.26;
      add('gem',i%2?0x267755:0x7cbe4c,u,y+.06,v,.09,h,.075,0,a,.6);
      if(i%3===0) add('flowers',i%2?0xff9cb4:ivory,u,y+h*.83,v,.29,.24,1);
      if(i%13===0) add('rock',0x6e6372,u,y+.08,v,.33,.22,.29,0,a);
    }
  }
  islands.forEach((p,i)=>{
    const garden=[0,4,9,islands.length-1].includes(i);
    island(p,garden);
    if (i===islands.length-1) return;
    const next=islands[i+1], angle=Math.atan2(p.x-next.x,p.z-next.z);
    for(const side of [-1,1]){
      add('box',0xffed91,p.x+side*.16*Math.cos(angle),p.y+.035,p.z-side*.16*Math.sin(angle),
        .14,.055,.48,0,angle+side*.8,0,true);
    }
  });
  sakura(-2.35,0,-1.12,1.34);
  sakura(-1.84,1.3,-19.87,1.25);
  sakura(summit.x+2,summit.y,summit.z-.75,.52);
  for(const c of climbs) {
    const h=c.top-c.bottom, middle=c.bottom+h/2;
    const top=islands[c.index];
    add('cliff',0x625982,c.x,middle,top.z,top.r*.91,h,top.r*.97);
    for(const side of [-1,1]){
      const x=c.x+side*c.width/2;
      beam([x,c.bottom,c.start],[x,c.top,c.end],.055,bark);
      add('gem',mint,x,c.top+.2,c.end,.075,.24,.075,0,0,0,true);
      for(let j=0;j<6;j++){
        add('rock',j%2?0x695879:0x89718a,c.x+side*.62,c.bottom+(j+.5)*h/6,top.z,.48,.84,.65);
      }
    }
    const count=Math.ceil(h/.29);
    for(let j=0;j<=count;j++){
      const t=j/count;
      add('box',gold,c.x,c.bottom+t*h-.042,c.start+t*(c.end-c.start),c.width+.1,.084,.15);
    }
  }
  for(const i of springs) {
    const p=islands[i];
    for(const side of [-1,1]) {
      for(const dy of [.25,.53]) {
        add('box',mint,p.x+side*.13,p.y+dy,p.z-.46,.34,.066,.085,0,0,-side*.62,true);
      }
    }
  }
  for(const g of shutters) {
    for(const s of [-1,1]) {
      add('rod',bark,g.x+s*.72,g.y,g.z,.092,1.66,.09);
      add('gem',gold,g.x+s*.72,g.y+.94,g.z,.14,.22,.14);
    }
  }
  for(const i of [9,15]){
    const p=islands[i];
    add('hoop',mint,p.x,p.y+.025,p.z,p.r*.76,p.r*.76,.33,Math.PI/2,0,0,true);
    add('rod',gold,p.x-p.r*.75,p.y+.66,p.z,.046,1.32,.046);
    add('gem',mint,p.x-p.r*.75,p.y+1.46,p.z,.15,.33,.15,0,0,0,true);
  }
  for(const p of [islands[4],islands[9]]) {
    add('disc',0x73f7ff,p.x+1.58,p.y+.01,p.z+1.72,.78,.035,.74);
    cascade(scene,water,p.x+1.98,p.y,p.z+2.12,.93);
  }
  for(let i=0;i<11;i++) add('box',i%2?0xb96738:0xd6894b,.15,1.215,-12.45-i*.3,1.55,.17,.28);
  for(const x of [-.57,.87]){
    for(let i=0;i<=4;i++){
      const z=-12.45-i*.75;
      add('rod',bark,x,1.53,z,.062,.83,.062);
      add('rock',gold,x,1.98,z,.1);
      if(i) {
        const knot=[x,1.71,z+.375];
        beam([x,1.86,z],knot,.025,0xba864b);
        beam(knot,[x,1.86,z+.75],.025,0xba864b);
      }
    }
  }
  // ส้อมเสียงข้างทางเดิน เว้นกลางเกาะให้เห็นแท่นถัดไป
  add('hoop',gold,-1,2.35,-17.6,.83);
  for(const x of [-1.29,-.71]) add('disc',mint,x,2.86,-17.6,.07,1.22,.07,0,0,0,true);
  add('disc',mint,-1,1.73,-17.6,.074,.55,.074,0,0,0,true);
  const fork = new T.Mesh(new T.TorusGeometry(.29,.07,8,18,Math.PI),
    new T.MeshBasicMaterial({color:mint}));
  fork.rotation.z=Math.PI;
  fork.position.set(-1,2.25,-17.6);
  scene.add(fork);
  add('disc',gold,-1,1.42,-17.6,.53,.24,.53);
  for(const [x,y,z] of [[-2.7,2,-8],[5.9,3,-15],[.1,3.7,-25],[7.7,4,-26],[1,4,-30],[8,5,-34]]){
    add('gem',0xf0c8ff,x-.15,y+.28,z+.28,.09,.45,.085,0,.3,-.25,true);
    add('gem',0xa639ff,x,y,z,.52,1.12,.52,0,.3);
    add('hoop',gold,x,y,z,.74,.74,.74,1.36);
    add('gem',0xdf77ff,x+.6,y-.65,z,.14,.35,.14);
  }
  const end=summit;
  for(const x of [-2.75,-2.1]){
    beam([x,1.3,-18],[x,3.45,-18],.046,bark);
    add('rock',gold,x,3.5,-18,.08);
  }
  beam([-2.84,3.4,-18],[-1.99,3.4,-18],.05,gold);
  for(let j=0;j<5;j++){
    const x=-2.71+j*.148, bottom=2.36+Math.sin(j)*.19;
    beam([x,3.4,-18],[x,bottom,-18],.014,bark);
    add('disc',gold,x,bottom+.3,-18,.036,.6,.036);
  }
  for(let i=0;i<12;i++){
    const a=(i+.5)*tau/12, x=end.x+2.55*Math.sin(a),z=end.z+2.55*Math.cos(a);
    if(i===0||i===11) continue;
    add('disc',ivory,x,end.y+2.27,z,.14,4.55,.14);
    for(const y of [end.y+.22,end.y+4.38]) add('disc',gold,x,y,z,.24,.31,.24);
  }
  add('hoop',gold,end.x,end.y+4.58,end.z,2.55,2.55,4,Math.PI/2);
  add('disc',ivory,end.x,end.y-.004,end.z,1.98,.02,1.98);
  for(const r of [1.25,1.46,1.65]) add('hoop',gold,end.x,end.y+1.58,end.z-.75,r);
  add('disc',0xffeb8a,end.x,end.y+1.58,end.z-.75,1.24,.05,1.24,Math.PI/2,0,0,true);
  for (let j=0;j<5;j++) {
    const r = .2+j*.21;
    add('hoop',0xfff6c9,end.x,end.y+1.58,end.z-.68,r,r,.52,0,0,0,true);
  }
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    add('gem',gold,end.x+1.9*Math.cos(a),end.y+1.58+1.9*Math.sin(a),end.z-.75,.13,i%2?.32:.61,.12,0,0,a-Math.PI/2);
  }
  for(let i=0;i<14;i++){
    const x=(i%2 ? 1 : -1)*(10+rand()*18)+6, z=-46-rand()*50;
    const y=rand()*25+3, r=1.3+rand()*2.5;
    add('cliff',0x766c9f,x,y-r*.82,z,r,r*1.69,r);
    add('disc',0x559f87,x,y,z,r,.18,r);
    if(i%3===0) cascade(scene,water,x+r*.6,y,z+r*.73,.82);
  }
  for(let i=0;i<18;i++){
    const x=(i%2?1:-1)*(18+rand()*32),z=10-rand()*78,y=rand()*14-9,r=1+rand()*3;
    add('cliff',0x675e7f,x,y-r*.61,z,r,r*1.27,r);
    add('disc',0x508174,x,y,z,r,.16,r);
    for(let j=0;j<12;j++){
      const h=r*(.3+rand()*.66), a=j*2.4;
      add('rock',0x716b8a,x+Math.sin(a)*r*.53,y-.44*r,z+Math.cos(a)*r*.56,r*.42,h*.68,r*.44);
      add('gem',0x696a89,x+Math.sin(a)*r*.44,y,z+Math.cos(a)*r*.49,r*.42,h,r*.39,0,a,.25);
    }
    if(i%4===0) cascade(scene,water,x+r*.61,y,z+r*.76,.85);
  }
  for(const {kind,glow,items,material} of batches.values()){
    const mesh=new T.InstancedMesh(shapes[kind],kind==='flowers'?flowers:glow?light:material,items.length);
    mesh.castShadow=!glow && kind!=='hoop';
    mesh.receiveShadow=!glow;
    items.forEach(({obj,color},i)=>{
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new T.Color(color));
    });
    scene.add(mesh);
  }
  // ตัดเงาตัวละครออกจากแผนที่เงานิ่ง ไม่ให้เกิดเงาค้างที่จุดเริ่ม
  const dynamic = [];
  scene.onBeforeRender = () => {
    if (!sun.shadow.needsUpdate) return;
    for (const group of scene.children) {
      if (group.isInstancedMesh || group.isLight) continue;
      group.traverse(o => {
        if (o.castShadow) {
          dynamic.push(o);
          o.castShadow = false;
        }
      });
    }
  };
  scene.onAfterRender = () => {
    for (const o of dynamic) o.castShadow = true;
    dynamic.length = 0;
  };
  const petals=new T.InstancedMesh(shapes.rock,new T.MeshBasicMaterial({color:0xffc6dc}),100);
  const foam=new T.InstancedMesh(shapes.gem,new T.MeshBasicMaterial({color:0xcfffff}),80);
  const temp=new T.Object3D();
  scene.add(petals,foam);
  const shade = new T.Mesh(new T.CircleGeometry(.38, 24),
    new T.MeshBasicMaterial({ color: 0x341742, transparent: true, opacity: .32, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2;
  scene.add(shade);
  function update(camera,feet,trial,time){
    updateObstacles(trial);
    water.uniforms.clock.value=time;
    const ground = skyLand.supportAt(feet.x, feet.z);
    shade.visible = ground > -2;
    shade.position.set(feet.x, ground + .021, feet.z);
    dome.position.copy(camera.position);
    temp.scale.set(.047,.019,.035);
    for(let i=0;i<100;i++){
      temp.position.set(Math.sin(i*23)*5+Math.sin(time+i),5-(time*.54+i*.71)%7+(i%2?1.3:0),-(i%2)*18+Math.cos(i*15)*4);
      temp.rotation.set(i,time+i,time*2+i);
      temp.updateMatrix();
      petals.setMatrixAt(i,temp.matrix);
    }
    temp.rotation.set(0,0,0);
    temp.scale.set(.019,.052,.019);
    for(let i=0;i<80;i++){
      const p=i%2?islands[4]:islands[9];
      const v=(time*.45+i*.174)%1;
      const k=Math.sin(i*7)*.53;
      temp.position.set(p.x+2.27+k+v*.33,p.y-.16-v*v*8,p.z+2.56-k*.65+v*.43);
      temp.updateMatrix();
      foam.setMatrixAt(i,temp.matrix);
    }
    petals.instanceMatrix.needsUpdate=foam.instanceMatrix.needsUpdate=true;
  }
  return {scene,update};
}
