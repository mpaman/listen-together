// งอปีกใน vertex shader: โคน → ข้อปีก → ปลายปีกโค้งต่อเนื่องเป็นแผ่นเดียว ไม่มีรอยต่อของชิ้นแข็ง
// geometry ยังใช้ร่วมกันทุกคน เปลี่ยนแค่ uniform ต่อข้าง จึงไม่เพิ่ม draw call และไม่คำนวณจุดบน CPU
import * as T from 'three';
import { clamp, mix } from './lounge-motion-pose.js';

export const WRIST = [.46, .60]; // จุดข้อปีกในพิกัดปีก
const head = `
uniform vec4 uBend; // ปลายตาม, งอข้อ, บิดผิว, ขอบหลังลู่ลม
uniform vec2 uRipple; // เวลา, แรงลม
varying float vSpan;
vec2 wingTurn(vec2 v, float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
void wingBend(inout vec3 p, inout vec3 n){
  float reach=smoothstep(.20,1.10,p.x), span=max(0.,p.x);
  vSpan=span;
  // งอข้อ: ปลายปีกหุบลงหาตัว ขนชั้นในขยับน้อยกว่าจึงซ้อนกันเหมือนพัด
  float f=-uBend.y*mix(.28,1.22,reach);
  vec2 wrist=vec2(${WRIST[0]},${WRIST[1]});
  p.xy=wrist*reach+wingTurn(p.xy-wrist*reach,f); n.xy=wingTurn(n.xy,f);
  // บิดผิวรอบขอบหน้า + ขอบหลังช้ากว่าแกนปีก
  float trailing=smoothstep(.75,-.55,p.y);
  float t=uBend.z*reach+uBend.w*trailing;
  p.yz=vec2(.62,0.)+wingTurn(p.yz-vec2(.62,0.),t); n.yz=wingTurn(n.yz,t);
  // ปลายปีกตามหลังโคน โค้งทีละน้อยตลอดช่วงแขน
  float b=-uBend.x*reach;
  p.xz=vec2(.30,0.)+wingTurn(p.xz-vec2(.30,0.),b); n.xz=wingTurn(n.xz,b);
  p.z+=uRipple.y*(.012+.030*span)*trailing*sin(uRipple.x*11.+p.x*9.-p.y*5.);
}
`;
const inject = (shader, uniforms) => {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = head + shader.vertexShader;
};
export function wingUniforms() {
  return { uBend: { value: new T.Vector4() }, uRipple: { value: new T.Vector2() } };
}
// วัสดุผิวปีก: ไล่สีไปปลาย + เส้นขนละเอียดในแผ่นที่เป็นขนหรือผ้า
export function bendable(material, uniforms, tip = null) {
  const uTip = { value: tip ?? new T.Color(1, 1, 1) }, uBlend = { value: tip ? .55 : 0 };
  material.userData.tip = uTip;
  material.customProgramCacheKey = () => 'wing-bend-1';
  material.onBeforeCompile = (shader) => {
    inject(shader, uniforms);
    Object.assign(shader.uniforms, { uTip, uBlend });
    shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 wingP=vec3(position);wingBend(wingP,objectNormal);')
      .replace('#include <begin_vertex>', 'vec3 transformed=wingP;');
    shader.fragmentShader = 'uniform vec3 uTip;\nuniform float uBlend;\nvarying float vSpan;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb=mix(diffuseColor.rgb,uTip*vColor.rgb,uBlend*smoothstep(.55,1.55,vSpan));`);
  };
  return material;
}
// เงาต้องงอเหมือนตัวจริง
export function wingShadow(uniforms) {
  const material = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
  material.customProgramCacheKey = () => 'wing-shadow-1';
  material.onBeforeCompile = (shader) => {
    inject(shader, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <begin_vertex>', 'vec3 wingP=vec3(position),wingN=vec3(0.,0.,1.);wingBend(wingP,wingN);vec3 transformed=wingP;');
  };
  return material;
}

// แปลงจังหวะบินเป็นมุมของข้างหนึ่ง (พิกัดข้างขวาของปีก ข้างซ้ายใช้ค่าเดียวกันผ่าน scale.x)
// ตัวตั้ง = ปีกโบกเฉียงบนหลัง-ล่างหน้า · ตัวราบ = แกนโบกขนานลำตัวเหมือนนกเต็มที่
export function wingAngles(open, side, { cruise = 0, brake = 0, glide = 0, effort = 0, lying = 0 } = {}, out = {}) {
  const { stroke = 0, tip = 0, fold = 0, twist = 0, sweep = 0 } = side ?? {};
  const shut = 1 - open;
  out.y = shut * .62 + .06 + open * (stroke * mix(.72, 1.0, cruise) + brake * .22);
  out.z = -.10 * shut + open * (stroke * mix(.62, .16, cruise) + .10 * glide + .16 * brake) - sweep * .35 * open;
  out.x = open * (-.07 - twist * .30 - .30 * brake);
  out.tip = open * tip + shut * .22;
  out.fold = clamp(shut * .92 + open * (fold * .82 + .10 * (1 - glide)), 0, 1.05);
  out.twist = twist * .75 * open;
  out.flex = clamp(-tip * .55 - .10 * effort, -.45, .45) * open;
  if (lying > 0) {
    // นอนหงาย: ปีกกางแบนไปข้างตัวแล้วกระดกขึ้นเล็กน้อย ปลายจึงวางบนพื้นแทนที่จะทิ่มลงดิน
    out.y = mix(out.y, -.30, lying);
    out.z = mix(out.z, .06, lying);
    out.x = mix(out.x, 0, lying);
    out.tip = mix(out.tip, -.10, lying);
    out.fold = mix(out.fold, .35, lying);
    out.twist *= 1 - lying;
    out.flex *= 1 - lying;
  }
  return out;
}
