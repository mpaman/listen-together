// วงพายุของลานใหญ่: ม่านลมหมุนตรงขอบวง + พื้นนอกวงหม่นลง · รัศมีคิดจากสูตรเดียวกับ server (stormRadius) จึงไม่ต้องส่งทุก tick
// สีฟ้าอมม่วง ไม่ใช้แดงหรือเหลือง (Man ขอให้เลี่ยงสองสีนี้ในสัญญาณเตือน)
import * as THREE from 'three';
import { STORM, stormRadius } from '../arena-rules.js';

const TALL = 3.4;
const LEAD = 4000; // โผล่ก่อนเริ่มบีบให้ตั้งตัว
const NOISE = `float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}`;

export function createStorm(scene, origin) {
  const u = { uT: { value: 0 }, uR: { value: 20 }, uA: { value: 0 } };
  const common = { uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    ...common,
    vertexShader: 'varying vec2 vU;varying float vH;void main(){vU=uv;vH=clamp(position.y,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // ลายวนรอบวงพอดีจำนวนเต็ม ไม่งั้นเห็นรอยต่อ · ใช้มุมเป็นวงกลมแทน uv ตรง ๆ
    fragmentShader: `varying vec2 vU;varying float vH;uniform float uT,uR,uA;${NOISE}
void main(){float a=vU.x*6.28318;float h=clamp(vH,0.,1.);vec2 c=vec2(cos(a+h*.5-uT*.25),sin(a+h*.5-uT*.25))*uR*.55;
float n=ns(c*1.3+vec2(0.,h*2.-uT*.9))*.65+ns(c*3.1+vec2(h*5.,uT*1.6))*.35;
float streak=smoothstep(.45,.8,n);float foot=smoothstep(.16,0.,h);
float k=(1.-h)*(1.-h)*(.16+.5*streak)+foot*.55;
vec3 col=mix(vec3(.24,.3,.85),vec3(.72,.9,1.),clamp(streak*.6+foot*.7,0.,1.));
gl_FragColor=vec4(col,clamp(k,0.,.8)*uA);}`,
  }));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...common,
    vertexShader: 'varying vec2 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xz-modelMatrix[3].xz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec2 vP;uniform float uT,uR,uA;${NOISE}
void main(){float d=length(vP)-uR;if(d<0.)discard;float n=ns(vP*.7+vec2(uT*.5,-uT*.35));
gl_FragColor=vec4(mix(vec3(.1,.12,.36),vec3(.3,.4,.8),n*.5),(.34+.2*n)*smoothstep(0.,.5,d)*uA);}`,
  }));
  floor.position.y = 0.035;
  wall.frustumCulled = false;
  wall.renderOrder = 5;
  floor.renderOrder = 3;
  const root = new THREE.Group();
  root.position.set(origin.x, 0, origin.z);
  root.visible = false;
  root.add(floor, wall);
  scene.add(root);
  return {
    // since = สู้มาแล้วกี่ ms · วาดตั้งแต่ต้นแมตช์แบบมองไม่เห็น การ์ดจอจะได้เตรียม shader ก่อนพายุมาจริง (ไม่งั้นกระตุกกลางไฟต์)
    tick(half, since, now) {
      root.visible = true;
      const r = stormRadius(half, since);
      u.uT.value = (now / 1000) % 600;
      u.uR.value = r;
      u.uA.value = Math.min(1, Math.max(0, (since - STORM.at + LEAD) / 1500));
      wall.scale.set(r, TALL, r);
      floor.scale.set(half * 2 + 0.6, 1, half * 2 + 0.6);
      return since > STORM.at - LEAD ? r : null;
    },
    hide() { root.visible = false; },
  };
}
