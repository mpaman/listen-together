// ปั้นก้อนหินจริง: เอาทรงกลมมาเฉือนด้วยระนาบหลายทิศ ได้หน้าตัดเรียบ ๆ เหลี่ยมคมแบบหินที่แตกจากภูเขา
// (ของเดิมเป็นกรวยบิดนิดหน่อย Man ว่าเหมือนเอาหินปลอมมาแปะ)
import * as THREE from 'three';

// สุ่มแบบจำค่าได้ หินต้องหน้าตาเดิมทุกเครื่องและทุกครั้งที่ถ่ายภาพเทียบ
function dice(seed) {
  let s = seed;
  return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (s / 2147483647) * (b - a); };
}
// cuts = จำนวนรอยเฉือน · depth = [ตื้นสุด, ลึกสุด] เป็นส่วนของรัศมี (น้อย = เฉือนลึก) · rough = ผิวขรุขระ
export function chunk({ seed = 7, detail = 2, cuts = 13, depth = [0.55, 0.86], rough = 0.03 } = {}) {
  const rnd = dice(seed * 7919 + 13);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const planes = Array.from({ length: cuts }, () => {
    const n = new THREE.Vector3(rnd(-1, 1), rnd(-0.8, 0.8), rnd(-1, 1)).normalize();
    return { n, d: rnd(...depth) };
  });
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return h - Math.floor(h) - 0.5; };
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const key = [v.x, v.y, v.z].map((c) => Math.round(c * 400) / 400); // จุดร่วมต้องขยับเท่ากัน ไม่งั้นผิวแตกเป็นรู
    for (const { n, d } of planes) {
      const over = v.dot(n) - d;
      if (over > 0) v.addScaledVector(n, -over);
    }
    v.multiplyScalar(1 + hash(...key) * rough);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
// ก้อนที่ตั้งบนพื้น: โคนอยู่ที่ 0 สูง 1 · ปลายสอบ (tip) และเอียงไปข้าง (bend) ให้เป็นแท่งหินที่แทงขึ้นมา
export function standing({ tip = 0.35, bend = 0.12, wide = 0.55, ...o } = {}) {
  const geo = chunk(o).scale(wide, 0.55, wide).translate(0, 0.5, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i);
    const k = 1 - (1 - tip) * Math.max(0, y) ** 1.5;
    p.setXYZ(i, p.getX(i) * k + bend * y * y, Math.min(1, y), p.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// ผิวหินที่ใช้ร่วมกันทุกก้อน (ก้อนเล็กใน solids.js และชิ้นใหญ่ใน model-shader.js)
// stoneAt คืน vec2(ความสว่างของเนื้อหิน, ห่างจากรอยร้าวแค่ไหน 0 = อยู่ในร่อง)
export const STONE = /* glsl */ `
float sh3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float sn3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(sh3(i),sh3(i+vec3(1,0,0)),f.x),mix(sh3(i+vec3(0,1,0)),sh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh3(i+vec3(0,0,1)),sh3(i+vec3(1,0,1)),f.x),mix(sh3(i+vec3(0,1,1)),sh3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 stoneAt(vec3 q){float big=sn3(q*2.2),mid=sn3(q*5.7+3.),fine=sn3(q*17.);
  float layer=.5+.5*sin(q.y*15.+big*7.);float body=.62+.36*mid+.22*(fine-.5)+.12*(layer-.5);
  float seam=abs(sn3(q*2.7+11.)-.5)+.35*abs(sn3(q*7.1+5.)-.5);return vec2(body,seam);}
// สีของหินร้อนตามอุณหภูมิ 0..1: แดงคล้ำ ส้ม เหลืองขาว (ลาวาจริงไล่แบบนี้ ไม่ใช่ส้มเท่ากันทั้งก้อน)
vec3 heatColor(float t){return vec3(1.9,.24,.02)*smoothstep(0.,.35,t)+vec3(.35,.62,.05)*smoothstep(.3,.75,t)+vec3(.1,.5,.55)*smoothstep(.75,1.15,t);}
`;
