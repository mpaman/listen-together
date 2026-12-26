// ไม้ตายชนกัน (Man ขอ 2026-12-26): แมพของแต่ละคนกินฝั่งตัวเอง มีแนวปะทะกั้นกลาง
// แนวอยู่กึ่งกลางระหว่างสองคนและขยับตามตัว ใครเวลาเหลือมากกว่าดันแนวไปหาอีกฝั่ง ใครหมดก่อนแนวไหลไปทับจนหาย
import * as THREE from 'three';
import { HEAD } from './art-shaders.js';

export const RIVALS = 3; // แมพหนึ่งถูกตัดได้กี่แนว (สี่คนใช้พร้อมกัน)
const FULL = 24; // แนวไหลไปไกลเท่านี้ = พ้นลานแล้ว
const PUSH = 2.4; // เวลาเหลือต่างกันมาก แนวถูกดันได้ไกลสุดกี่เมตร
const TURN = 5;
const WALL = { long: 56, high: 2.3, parts: 140 };

// แนวหยักเดียวกันทั้งพื้น ฟ้า และม่าน · s = ระยะตามแนว (ทิศเดียวกันทั้งสองฝั่ง ขอบจึงต่อกันพอดี)
const WAVE = 'float wave(float s){return (vn(vec2(s*.42,uT*.9))-.5)*2.+(vn(vec2(s*1.7,uT*2.6+7.))-.5)*.6;}';
// cutAt(w) = ลึกเข้ามาในฝั่งเรากี่เมตร (ติดลบ = ฝั่งเขา) · uCut = (ทิศเข้าหาเรา x, z, ระยะแนว, เปิดใช้)
export const CUT = `uniform vec4 uCut[${RIVALS}];${WAVE}
float cutAt(vec2 w){float d=99.;for(int i=0;i<${RIVALS};i++){vec4 c=uCut[i];if(c.w<.5)continue;float f=c.x*.31+c.y>0.?1.:-1.;d=min(d,dot(w,c.xy)-c.z+f*wave(dot(w,vec2(-c.y,c.x)*f)));}return d;}`;
export const cutUniform = () => ({ value: Array.from({ length: RIVALS }, () => new THREE.Vector4()) });

const near = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function createClash(scene) {
  const pairs = new Map(); // 'a|b' → { angle, x, z, push } ค่าที่นุ่มแล้ว
  const walls = [];
  let geo = null;
  function wall(i) {
    if (walls[i]) return walls[i];
    geo ??= new THREE.PlaneGeometry(WALL.long, 1, WALL.parts, 1).translate(0, 0.5, 0);
    const color = () => ({ value: new THREE.Color() });
    const mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uAt: { value: 0 }, uC1: color(), uC2: color() },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT,uAt;varying vec2 vS;varying float vF;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}${WAVE}
void main(){vec3 p=position;vS=vec2(p.x,p.y);p.z-=wave(uAt-p.x);p.y*=${WALL.high.toFixed(1)};vec4 v=modelViewMatrix*vec4(p,1.);vF=smoothstep(.04,.35,abs(dot(normalize(v.xyz),normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz))))*smoothstep(3.,8.,-v.z);gl_Position=projectionMatrix*v;}`,
      // ต้อง clamp ความสูง: ม่านหันข้างเข้ากล้อง ค่าที่ขอบถูกประมาณเลยออกไป exp จึงระเบิดเป็นจุดขาวทั้งจอ
      fragmentShader: `${HEAD}varying vec2 vS;varying float vF;void main(){float h=clamp(vS.y,0.,1.);float n=fbm(vec2(vS.x*1.1,vS.y*2.2-uT*1.7));float n2=fbm(vec2(vS.x*2.7+4.,vS.y*4.-uT*3.1));float body=smoothstep(.95,.0,h+(n-.5)*.9);
float side=smoothstep(.35,.65,n+(n2-.5)*.5);float core=exp(-h*10.)*.55+smoothstep(.64,.82,n2)*body*.35;vec3 c=mix(uC1,uC2,side)*(body*.10+core*.42);gl_FragColor=vec4(c*uA*vF*smoothstep(${(WALL.long / 2).toFixed(1)},${(WALL.long / 2 - 9).toFixed(1)},abs(vS.x)),1.);}`,
    });
    const mesh = Object.assign(new THREE.Mesh(geo, mat), { frustumCulled: false, renderOrder: 17, visible: false });
    scene.add(mesh);
    walls.push(mesh);
    return mesh;
  }
  // แต่ละแมพต้องมี { id, owner.pos, k กางแล้วแค่ไหน, left เวลาเหลือ, uniforms.uCut, glow สีของแมพ } · คืน true = มีแนวปะทะ
  function update(list, now, dt) {
    for (const it of list) for (const c of it.uniforms.uCut.value) c.w = 0;
    const count = new Map(list.map((it) => [it, 0]));
    const seen = new Set();
    let used = 0;
    for (let i = 0; i < list.length; i += 1) for (let j = i + 1; j < list.length; j += 1) {
      const [a, b] = [list[i], list[j]];
      if (count.get(a) >= RIVALS || count.get(b) >= RIVALS) continue;
      const [p, q] = [a.owner.pos, b.owner.pos];
      const key = `${a.id}|${b.id}`;
      seen.add(key);
      const gap = Math.hypot(p.x - q.x, p.z - q.z);
      const push = PUSH * ((a.left - b.left) / Math.max(0.5, a.left + b.left));
      const want = Math.atan2(p.x - q.x, p.z - q.z); // จาก b ไปหา a
      const [x, z] = [(p.x + q.x) / 2, (p.z + q.z) / 2];
      let s = pairs.get(key);
      if (!s) pairs.set(key, (s = { angle: gap > 0.05 ? want : 0, x, z, push }));
      const soft = 1 - Math.exp(-dt * TURN);
      if (gap > 0.9) s.angle += near(s.angle, want) * soft; // ยืนชิดกันมาก ทิศแกว่ง ใช้แนวเดิมไปก่อน
      s.x += (x - s.x) * soft;
      s.z += (z - s.z) * soft;
      s.push += (push - s.push) * soft;
      const n = [Math.sin(s.angle), Math.cos(s.angle)];
      // ฝั่งที่เพิ่งกางหรือกำลังหาย แนวอยู่ชิดฝั่งนั้น แล้วไหลมากลางลาน (หรือไหลไปทับจนหมด)
      const off = s.x * n[0] + s.z * n[1] - s.push + FULL * ((1 - a.k) - (1 - b.k));
      a.uniforms.uCut.value[count.get(a)].set(n[0], n[1], off, 1);
      b.uniforms.uCut.value[count.get(b)].set(-n[0], -n[1], -off, 1);
      count.set(a, count.get(a) + 1);
      count.set(b, count.get(b) + 1);
      const mesh = wall(used);
      used += 1;
      // แกน z ของม่าน = ทิศตั้งฉากของแนว · แกน x สวนกับ s ใน cutAt จึงนับถอยหลังจาก uAt หยักจะได้ตรงกัน
      const f = n[0] * 0.31 + n[1] > 0 ? 1 : -1;
      const along = (s.x * -n[1] + s.z * n[0]) * f; // ระยะตามแนวของจุดกลาง ม่านต้องอยู่ตรงสองคนนี้ ไม่ใช่ที่ศูนย์ของฉาก
      mesh.position.set(n[0] * off - n[1] * f * along, 0, n[1] * off + n[0] * f * along);
      mesh.rotation.y = Math.atan2(n[0] * f, n[1] * f);
      mesh.visible = true;
      const u = mesh.material.uniforms;
      u.uT.value = now;
      u.uAt.value = along;
      u.uA.value = Math.min(a.k, b.k);
      u.uC1.value.setRGB(...a.glow);
      u.uC2.value.setRGB(...b.glow);
    }
    for (const key of pairs.keys()) if (!seen.has(key)) pairs.delete(key);
    walls.forEach((m, i) => { m.visible = i < used; });
    return used > 0;
  }
  return {
    update,
    // เตรียมม่านไว้ตั้งแต่เข้าลาน (วาดจริงแบบใส)
    warm(on) {
      const m = wall(0);
      m.material.uniforms.uA.value = 0;
      m.visible = on;
    },
    clear() {
      pairs.clear();
      for (const m of walls) m.visible = false;
    },
    dispose() {
      for (const m of walls) {
        scene.remove(m);
        m.material.dispose();
      }
      geo?.dispose();
    },
  };
}
