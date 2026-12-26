// เขตของท่าตอนกดปุ่มค้าง: วาดบนพื้นแผ่นเดียว รวมทุกรูปทรงเป็นเขตเดียวกัน ขอบจึงไม่ทับกันรก
// ใช้การผสมสีปกติ ไม่ใช่แสงบวก เพราะต้องอ่านออกบนพื้นหิมะด้วย · เห็นเฉพาะคนกด จึงไม่ปนกับพื้นร้าวเตือน
import * as THREE from 'three';
import { ARENA_HALF } from '../arena-rules.js';
import { MAX_SHAPES } from '../duel-reach.js';

const KIND = { cap: 0, box: 1, band: 2, cone: 3 };
const MARGIN = 0.5;
const LAND_R = 0.42;

const VERTEX = 'uniform vec4 uBox;varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz-uBox.xy;gl_Position=projectionMatrix*viewMatrix*w;}';
const FRAGMENT = `precision highp float;
#define N ${MAX_SHAPES}
varying vec2 vP;uniform vec4 uA[N],uB[N];uniform int uN;uniform float uT,uHit,uDim,uRing,uOn;uniform vec3 uC;uniform vec2 uFrom,uSelf;uniform vec3 uLand;uniform float uHalf;
float sd(vec4 a,vec4 b){vec2 p=vP-a.xy;float d=length(p),o=0.;
if(b.y>2.5){vec2 q=a.zw;float off=abs(atan(p.x*q.y-p.y*q.x,dot(p,q)))-b.z;float al=d*cos(off);o=off<=0.?d-b.x:length(vec2(al-clamp(al,0.,b.x),d*sin(off)));}
else if(b.y>1.5)o=max(b.z-d,d-b.x);
else{vec2 v=a.zw-a.xy;float l=length(v);vec2 u=l>1e-3?v/l:vec2(0.,1.);float al=dot(p,u),si=abs(p.x*u.y-p.y*u.x);
vec2 e=vec2(si-b.x,max(-al,al-l));o=b.y<.5?length(vec2(al-clamp(al,0.,l),si))-b.x:length(max(e,0.))+min(max(e.x,e.y),0.);}
return o;}
void main(){float d=1e3,q=1e3;for(int i=0;i<N;i++){if(i>=uN)break;float s=sd(uA[i],uB[i]);if(uB[i].w>.5)q=min(q,s);else d=min(d,s);}
float px=max(.012,length(fwidth(vP))*.7);
float far=length(vP-uFrom);float run=smoothstep(.55,1.,fract(far*.85-uT*1.1))*step(.02,uHit+.35);
float dash=mix(step(.42,fract((vP.x+vP.y)*1.5)),1.,uHit);
float inD=smoothstep(px,-px,d),inQ=smoothstep(px,-px,q)*(1.-inD);
float edge=(1.-smoothstep(.05,.05+px,abs(d+.05)))*dash;
float edgeQ=(1.-smoothstep(.025,.025+px,abs(q+.025)))*(1.-inD)*step(.5,fract((vP.x-vP.y)*2.));
float shade=smoothstep(.2,0.,abs(d+.05))*.42;
float ang=atan(vP.x-uFrom.x,vP.y-uFrom.y);
float ring=uRing>0.?(1.-smoothstep(.025,.025+px,abs(far-uRing)))*step(.45,fract(ang*uRing*.75)):0.;
float ld=length(vP-uLand.xy);float land=uLand.z*max(1.-smoothstep(.035,.035+px,abs(ld-${LAND_R.toFixed(2)})),smoothstep(.13+px,.13,ld));
float landShade=uLand.z*smoothstep(${(LAND_R + 0.12).toFixed(2)},${(LAND_R - 0.1).toFixed(2)},ld)*.35;
float a=inD*(.2+.12*uHit+run*.16)+inQ*.1;vec3 c=uC*.82;
float dark=max(max(shade,landShade),ring*.3);float o=dark+a*(1.-dark);c=mix(c*a*(1.-dark),c*a,0.)/max(o,1e-3);
float hi=max(max(edge,land),max(edgeQ*.6,ring*.75));c=mix(c,mix(uC,vec3(1.),.35+.35*uHit),hi);o=max(o,hi*.95);
float g=dot(c,vec3(.3,.59,.11));c=mix(c,vec3(g),uDim*.75);
vec2 w=abs(vP+uSelf);float inside=step(max(w.x,w.y),uHalf+.3);
gl_FragColor=vec4(c,o*uOn*inside*(1.-uDim*.45));}`;

export function createReachView(scene) {
  const vec4s = () => Array.from({ length: MAX_SHAPES }, () => new THREE.Vector4());
  const u = { uA: { value: vec4s() }, uB: { value: vec4s() }, uN: { value: 0 }, uT: { value: 0 }, uHit: { value: 0 }, uDim: { value: 0 }, uRing: { value: 0 }, uOn: { value: 0 }, uC: { value: new THREE.Color(1, 1, 1) }, uFrom: { value: new THREE.Vector2() }, uSelf: { value: new THREE.Vector2() }, uHalf: { value: ARENA_HALF }, uLand: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector4() } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
  Object.assign(mesh, { frustumCulled: false, renderOrder: 6, visible: false });
  scene.add(mesh);
  let warming = 3; // วาดจริงแบบมองไม่เห็นสองสามเฟรมแรก ให้การ์ดจอเตรียม shader ก่อนกดครั้งแรก
  let on = false;

  // จุดกลางของแผ่น = คนกด · พิกัดเล็กลงแล้วเส้นขอบไม่สั่นตอนอยู่ไกลจุดกำเนิดของฉาก
  function fit(plan, base) {
    const r = { x0: -1, x1: 1, z0: -1, z1: 1 };
    const grow = (p, pad) => {
      const [x, z] = [p.x - plan.from.x, p.z - plan.from.z];
      Object.assign(r, { x0: Math.min(r.x0, x - pad), x1: Math.max(r.x1, x + pad), z0: Math.min(r.z0, z - pad), z1: Math.max(r.z1, z + pad) });
    };
    grow(plan.from, plan.ring + MARGIN);
    if (plan.land) grow(plan.land, LAND_R + MARGIN);
    for (const s of plan.shapes) {
      grow(s.a, s.r + MARGIN);
      if (s.kind !== 'cone') grow(s.b, s.r + MARGIN);
    }
    mesh.scale.set(r.x1 - r.x0, 1, r.z1 - r.z0);
    mesh.position.set(base.x + (r.x0 + r.x1) / 2, 0.045, base.z + (r.z0 + r.z1) / 2);
  }
  return {
    // plan จาก reachOf · base = ตำแหน่งคนกดในฉาก · hit = มีคู่ในเขต · dim = ท่ายังไม่พร้อม
    show(plan, { base, color, hit, dim, now }) {
      on = true;
      mesh.visible = true;
      fit(plan, base);
      u.uBox.value.set(base.x, base.z, 0, 0);
      u.uHalf.value = plan.half ?? ARENA_HALF;
      u.uSelf.value.set(plan.from.x, plan.from.z); // ตัดที่ขอบลาน ท่ายาวไม่ต้องวาดลอยออกไปข้างนอก
      u.uN.value = plan.shapes.length;
      plan.shapes.forEach((s, i) => {
        const [ax, az] = [s.a.x - plan.from.x, s.a.z - plan.from.z];
        const end = s.kind === 'cone' ? [s.b.x, s.b.z] : [s.b.x - plan.from.x, s.b.z - plan.from.z];
        u.uA.value[i].set(ax, az, ...end);
        u.uB.value[i].set(s.r, KIND[s.kind], s.half ?? s.inner ?? 0, s.soft ? 1 : 0);
      });
      u.uC.value.set(color).convertLinearToSRGB(); // ShaderMaterial ไม่แปลงสีให้ตอนออกจอ
      u.uHit.value += ((hit ? 1 : 0) - u.uHit.value) * 0.35;
      u.uDim.value = dim ? 1 : 0;
      u.uRing.value = plan.ring;
      u.uLand.value.set(plan.land ? plan.land.x - plan.from.x : 0, plan.land ? plan.land.z - plan.from.z : 0, plan.land ? 1 : 0);
      u.uT.value = (now / 1000) % 100;
      u.uOn.value = 1;
    },
    hide() {
      on = false;
      u.uOn.value = 0;
      u.uHit.value = 0;
      mesh.visible = warming > 0;
    },
    tick() {
      if (on || warming < 0) return;
      warming -= 1;
      mesh.visible = warming > 0;
    },
    visible: () => on,
    dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mat.dispose();
    },
  };
}
