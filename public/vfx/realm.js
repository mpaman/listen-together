// เปลี่ยนแมพชั่วขณะตอนใช้ไม้ตาย: โดมท้องฟ้าครอบลาน + พื้นทับลาน + ของปลิวในอากาศ + สีของแสงจริง
// พื้นใช้วัสดุที่รับแสงและเงาจริง ตัวละครจึงยังมีเงายืนอยู่บนพื้น ไม่ลอย · เสา กำแพง และทุกอย่างที่ชนได้อยู่ที่เดิม กติกาไม่เปลี่ยน
import * as THREE from 'three';
import { HEAD } from './art-shaders.js';
import { createClash, CUT, cutUniform } from './realm-clash.js';
import { REALM_LIB } from './realm-shaders.js';
import { REALMS } from './realm-shaders-2.js';

const FAR = 34; // รัศมีโดม · ต้องไกลกว่ากล้องที่ถอยออกนอกลานได้
const SPREAD = 0.6; // ฉากกางจากเท้าคนออกท่าจนเต็มใช้กี่วินาที
const LEAVE = 0.55;
const AIR = 240;
const BOX = [22, 9, 22]; // ปริมาตรที่ของปลิวอยู่ รอบคนออกท่า
const smooth = (k) => k * k * (3 - 2 * k);
const WHITE = new THREE.Color(1, 1, 1);
const tone = new THREE.Color();
const clamp01 = (x) => Math.min(1, Math.max(0, x));

const SKY_VERT = 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// กางออกเป็นคลื่นจากพื้นขึ้นฟ้า ขอบขรุขระตามลายสุ่ม
const SKY_MAIN = `varying vec3 vD;uniform vec2 uF,uDome;uniform vec3 uEdge;uniform float uOut;${CUT}void main(){vec3 w=normalize(vD);vec3 d=vec3(w.x*uF.y-w.z*uF.x,w.y,w.x*uF.x+w.z*uF.y);float n=fbm(vec2(az(d)*2.,d.y*5.));
float a=smoothstep(0.,.14,uK*1.75-(d.y*.5+.5)-n*.35)*(1.-smoothstep(0.,.25,uOut*1.3-n));float ct=cutAt(uDome+vD.xz);a*=smoothstep(-.12,.12,ct);if(a<.003)discard;gl_FragColor=vec4(max(sky(d),0.)+uEdge*.45*exp(-ct*ct*.8)*step(ct,90.),a*uA);
#include <colorspace_fragment>
}`;
const AIR_VERT = `uniform vec4 uCut[3];attribute vec4 seed;uniform float uT,uA,uFall,uSize,uSwirl,uTall,uPx;uniform vec3 uBox;varying float vA,vS,vR;
void main(){vec3 p=(seed.xyz-.5)*uBox;p.y=fract(seed.y-uT*uFall/uBox.y)*uBox.y;float drift=uFall>6.?0.:1.;p.x+=sin(uT*(.5+seed.w)+seed.x*40.)*.5*drift;p.z+=cos(uT*(.4+seed.w)+seed.z*40.)*.5*drift;
float a=uSwirl*uT*(.4+seed.w*.6);p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=min(uTall>2.?70.:22.,uPx*uSize*(.6+seed.w)*uTall/max(.4,-v.z));
vec2 wp=(modelMatrix*vec4(p,1.)).xz;float own=1.;for(int i=0;i<3;i++)if(uCut[i].w>.5)own*=smoothstep(-.3,.6,dot(wp,uCut[i].xy)-uCut[i].z);
vA=uA*own*smoothstep(0.,.08,p.y/uBox.y)*smoothstep(1.,.8,p.y/uBox.y)*smoothstep(.8,2.5,-v.z);vS=seed.w;vR=uT*(1.+seed.w*2.)+seed.x*30.;}`;
const SHAPES = ['float k=smoothstep(.5,.0,length(q));k*=k;', 'float k=max(smoothstep(.05,.0,abs(q.x))*smoothstep(.5,.0,abs(q.y)),smoothstep(.05,.0,abs(q.y))*smoothstep(.5,.0,abs(q.x)))+smoothstep(.16,.0,length(q));',
  'q=mat2(cos(vR),-sin(vR),sin(vR),cos(vR))*q;float k=smoothstep(.46,.36,length(q*vec2(1.,1.7+sin(vR*1.3))));', 'float k=smoothstep(.5,.32,length(q*vec2(1.,1.25))+.035*sin(atan(q.y,q.x)*3.+vS*20.)+.02*sin(atan(q.y,q.x)*7.+vS*50.));', 'float k=smoothstep(.035,.0,abs(q.x))*smoothstep(.5,.2,abs(q.y));'];
const SOLID_AIR = [2, 3]; // ชิ้นทึบ (กลีบ เถ้า หยดหมึก) ไม่บวกแสง

function skyMaterial(def, uniforms) {
  return new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, side: THREE.BackSide, vertexShader: SKY_VERT, fragmentShader: `${HEAD}${REALM_LIB}vec3 sky(vec3 d){${def.sky}}${SKY_MAIN}` });
}
function groundMaterial(key, def, uniforms) {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = `varying vec2 vG;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;')}`;
    // HEAD ประกาศ vUv ไว้ให้แผ่นเอฟเฟกต์ วัสดุนี้ไม่มีลาย จึงตัดออก
    const head = HEAD.replace('varying vec2 vUv;', '').replace('#define TAU', '\n#define TAU');
    s.fragmentShader = `${head}${REALM_LIB}varying vec2 vG;uniform vec2 uF,uRoot;uniform vec3 uEdge;uniform float uOut;${CUT}vec3 ground(vec2 p,out vec3 glow){${def.ground}}\n${s.fragmentShader
      .replace('#include <color_fragment>', `vec2 gp=vec2(vG.x*uF.y-vG.y*uF.x,vG.x*uF.x+vG.y*uF.y);vec3 gGlow;vec3 gC=ground(gp,gGlow);float gr=length(gp);float gn=fbm(gp*.5);
float edge=uK*uK*36.;float ga=smoothstep(edge,edge-1.6,gr+gn*2.4)*(1.-smoothstep(0.,.25,uOut*1.3-gn));float ct=cutAt(uRoot+vG);ga*=smoothstep(-.12,.12,ct);if(ga<.003)discard;diffuseColor=vec4(max(gC,0.),ga*uA*smoothstep(34.,26.,gr));`)
      .replace('#include <emissivemap_fragment>', 'float gFront=smoothstep(1.6,.0,abs(edge-gr-gn*2.4-.8))*step(uK,.99);totalEmissiveRadiance+=max(gGlow,0.)+uC2*gFront*.8+(uEdge*.55+.10)*(exp(-ct*ct*26.)*.8+exp(-ct*2.2)*.10)*step(ct,90.);')}`;
  };
  m.customProgramCacheKey = () => `realm-${key}`;
  return m;
}

export function createRealms(scene, core) {
  const clash = createClash(scene);
  const made = new Map(); // ท่า → ชุดของฉากนั้น (สองคนใช้ท่าเดียวกันพร้อมกัน = สองชุด)
  let seq = 0;
  let last = 0;
  let live = []; // ซ้อนกันได้ถ้าสองคนใช้ไม้ตายพร้อมกัน อันหลังอยู่บน
  let warming = 0;
  let order = 0;
  const look = { k: 0, lit: 0, grey: 0, keep: 0, tint: new THREE.Color(1, 1, 1) };
  let dome = null;
  let disc = null;
  let cloud = null;
  function shared() {
    if (dome) return;
    dome = new THREE.SphereGeometry(FAR, 48, 24);
    disc = new THREE.CircleGeometry(FAR, 64).rotateX(-Math.PI / 2);
    cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(AIR * 3), 3));
    cloud.setAttribute('seed', new THREE.Float32BufferAttribute(Float32Array.from({ length: AIR * 4 }, () => core.rand()), 4));
  }
  // ชุดของคนนี้ที่กางอยู่ → ชุดที่ว่าง → สร้างเพิ่ม
  function build(key, owner = null) {
    const have = made.get(key)?.find((it) => it.on && it.owner === owner) ?? made.get(key)?.find((it) => !it.on);
    if (have) return have;
    shared();
    const def = REALMS[key];
    const num = (names) => Object.fromEntries(names.map((n) => [n, { value: 0 }]));
    const uniforms = { ...num(['uT', 'uK', 'uA', 'uS', 'uP', 'uInk', 'uOut']), uF: { value: new THREE.Vector2(0, 1) }, uRoot: { value: new THREE.Vector2() }, uDome: { value: new THREE.Vector2() }, uCut: cutUniform(), uEdge: { value: new THREE.Color(...(def.edge ?? def.air.c2)) }, uC1: { value: new THREE.Color(...def.air.c1) }, uC2: { value: new THREE.Color(...def.air.c2) } };
    const { air } = def;
    const airU = { uT: uniforms.uT, uCut: uniforms.uCut, uA: { value: 0 }, uFall: { value: air.fall }, uSize: { value: air.size }, uSwirl: { value: air.swirl ?? 0 }, uTall: { value: air.shape === 4 ? 6 : 1.6 }, uPx: { value: 900 }, uBox: { value: new THREE.Vector3(...BOX) }, uC1: uniforms.uC1, uC2: uniforms.uC2 };
    const points = new THREE.Points(cloud, new THREE.ShaderMaterial({
      uniforms: airU, transparent: true, depthWrite: false, blending: SOLID_AIR.includes(air.shape) ? THREE.NormalBlending : THREE.AdditiveBlending, vertexShader: AIR_VERT,
      fragmentShader: `varying float vA,vS,vR;uniform vec3 uC1,uC2;void main(){vec2 q=gl_PointCoord-.5;${SHAPES[air.shape]}if(k*vA<.01)discard;gl_FragColor=vec4(mix(uC1,uC2,step(.62,vS)*vS)${SOLID_AIR.includes(air.shape) ? '*.62' : ''},min(1.,k)*vA);}`,
    }));
    const root = new THREE.Group();
    const sky = new THREE.Mesh(dome, skyMaterial(def, uniforms));
    const floor = new THREE.Mesh(disc, groundMaterial(key, def, uniforms));
    floor.receiveShadow = true;
    floor.position.y = 0.012;
    for (const x of [sky, floor, points]) x.frustumCulled = false;
    root.add(sky, floor, points);
    root.visible = false;
    scene.add(root);
    const it = { id: (seq += 1), key, def, glow: def.edge ?? def.air.c2, uniforms, airU, root, sky, floor, points, on: null, owner: null, k: 0, left: 0 };
    made.set(key, [...(made.get(key) ?? []), it]);
    return it;
  }
  function show(it) {
    order = (order + 1) % 8;
    it.sky.renderOrder = 1 + order * 0.1;
    it.floor.renderOrder = 1.05 + order * 0.1;
    it.points.renderOrder = 16;
  }
  return {
    has: (key) => Boolean(REALMS[key]),
    // เตรียมฉากของท่าที่ใส่มา ไม่ให้กระตุกตอนกดไม้ตายครั้งแรก
    warm(keys, refresh = false) {
      const fresh = keys.filter((k) => REALMS[k] && !made.has(k));
      for (const k of fresh) build(k);
      if (fresh.length || (refresh && made.size)) warming = 3;
    },
    // กางฉาก: owner = คนออกท่า, ry = หันไปทางไหน, wait = อีกกี่วินาทีเริ่มกาง, sec = อยู่นานเท่าไหร่หลังกาง
    open(key, owner, { ry, wait = 0, sec }) {
      if (!REALMS[key]) return;
      const it = build(key, owner);
      const { x, z } = owner.pos;
      it.owner = owner;
      const from = core.clock() + wait;
      it.on = { from, until: from + sec };
      it.root.position.set(x, 0, z);
      it.uniforms.uRoot.value.set(x, z);
      it.uniforms.uF.value.set(Math.sin(ry), Math.cos(ry));
      live = [...live.filter((o) => o !== it), it];
      show(it);
    },
    // ปิดก่อนเวลา (เหยี่ยวบินกลับ เสาหาย ประทับตราแล้ว)
    close(key, owner, wait = 0) {
      for (const it of made.get(key) ?? []) if (it.on && (!owner || it.owner === owner)) it.on.until = Math.min(it.on.until, core.clock() + wait);
    },
    // k = ฉากกางแล้วแค่ไหน · tint/lit = สีและความสว่างของแสงจริง
    look,
    update() {
      const now = core.clock();
      const dt = Math.max(0, now - last);
      last = now;
      live = live.filter((it) => {
        if (now < it.on.until + LEAVE) return true;
        it.on = null;
        it.root.visible = false;
        return false;
      });
      const shown = live.filter((it) => now >= it.on.from);
      for (const it of shown) {
        it.inn = clamp01((now - it.on.from) / SPREAD);
        it.out = clamp01((now - it.on.until) / LEAVE);
        it.k = smooth(it.inn) * (1 - smooth(it.out));
        it.left = Math.max(0, it.on.until - now);
      }
      const fighting = clash.update(shown, now, dt);
      const calm = core.calm();
      const anchor = shown[0]?.root.position;
      let sum = 0;
      Object.assign(look, { k: 0, lit: 0, grey: 0, keep: 0 });
      look.tint.setRGB(0, 0, 0);
      for (const it of live) it.root.visible = shown.includes(it);
      for (const it of shown) {
        const u = it.uniforms;
        u.uT.value = now;
        u.uK.value = calm ? 1 : it.inn;
        u.uA.value = calm ? it.k : 1;
        // มีคู่แข่งอยู่: ไม่สลายเอง ปล่อยให้แนวของอีกฝั่งไหลมาทับ
        u.uOut.value = calm || fighting ? 0 : it.out;
        it.airU.uA.value = calm ? 0 : it.k;
        // โดมของทุกคนใช้ศูนย์เดียวกัน แนวบนฟ้าจึงต่อกันพอดีไม่ว่ามองจากไหน
        it.sky.position.set(anchor.x - it.root.position.x, 0, anchor.z - it.root.position.z);
        u.uDome.value.set(anchor.x, anchor.z);
        cloud.setDrawRange(0, Math.min(AIR, core.amount(it.def.air.n)));
        sum += it.k;
        look.k = Math.max(look.k, it.k);
        look.lit += it.def.lit * it.k;
        look.grey += (it.def.grey ?? 0) * it.k;
        look.keep = Math.max(look.keep, (it.def.keep ?? 0) * it.k);
        look.tint.add(tone.setRGB(...it.def.tint).multiplyScalar(it.k));
      }
      // แสงจริงมีชุดเดียวทั้งลาน สองแมพชนกันจึงใช้ค่าเฉลี่ย · ภาพขาวดำทั้งจอใช้ได้เฉพาะตอนไม่มีคู่แข่ง
      if (sum > 0) {
        look.lit /= sum;
        look.grey = fighting ? 0 : (look.grey / sum) * look.k;
        look.tint.multiplyScalar(1 / sum).lerp(WHITE, 1 - look.k);
      } else look.tint.setRGB(1, 1, 1);
      if (warming > 0) {
        warming -= 1;
        clash.warm(warming > 0);
        for (const it of [...made.values()].flat()) if (!it.on) {
          it.root.visible = warming > 0;
          it.uniforms.uK.value = 1;
          it.uniforms.uA.value = it.airU.uA.value = 0.0001;
        }
      }
    },
    alive: () => live.length,
    clear() {
      for (const it of live) {
        it.on = null;
        it.root.visible = false;
      }
      live = [];
      last = 0;
      clash.clear();
      Object.assign(look, { k: 0, lit: 0, grey: 0, keep: 0 });
    },
    dispose() {
      clash.dispose();
      for (const it of [...made.values()].flat()) {
        scene.remove(it.root);
        for (const x of [it.sky, it.floor, it.points]) x.material.dispose();
      }
      made.clear();
      for (const g of [dome, disc, cloud]) g?.dispose();
      dome = disc = cloud = null;
    },
  };
}
