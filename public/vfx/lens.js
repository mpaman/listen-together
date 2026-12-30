// เอา mood() ของเอฟเฟกต์ไปใช้กับจอ: เลนส์ (เฟรมปะทะ สีเหลื่อม ขอบมืด สีซีด)
import { Color } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const LENS = {
  uniforms: { tDiffuse: { value: null }, uImp: { value: 0 }, uAb: { value: 0 }, uVig: { value: 0 }, uGrey: { value: 0 }, uKeep: { value: 0 }, uC: { value: new Color() } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uImp,uAb,uVig,uGrey,uKeep;uniform vec3 uC;
    void main(){vec2 d=vUv-.5;vec3 c=vec3(texture2D(tDiffuse,vUv+d*uAb).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-d*uAb).b);
    float l=dot(c,vec3(.3,.59,.11));float red=uKeep*smoothstep(.10,.34,c.r-max(c.g,c.b)*1.5);c=mix(c,vec3(l)*mix(vec3(1.05,1.,.86),vec3(1.03,1.,.92),uKeep),uGrey*(1.-red));
    c=mix(c,mix(uC*.05,uC*1.1+.12,smoothstep(.10,.55,l)*(1.-.93*smoothstep(1.3,2.6,l))),uImp);c*=1.-uVig*smoothstep(.25,.85,length(d));gl_FragColor=vec4(c,1.);}`,
};

export function createLens() {
  const pass = new ShaderPass(LENS);
  const u = pass.uniforms;
  let prime = true;
  return {
    pass,
    // ไม่มีอะไรให้ทำ = ปิดชั้นนี้ไปเลย ไม่ต้องวาดจอซ้ำฟรี ๆ
    set({ dim, grey, impact, split, color, keep = 0 }) {
      u.uImp.value = impact > 0 ? 1 : 0;
      u.uAb.value = split;
      u.uGrey.value = grey;
      u.uKeep.value = keep; // ม้วนภาพหมึก: ขาวดำทั้งจอ เหลือสีแดงไว้สีเดียว
      u.uVig.value = (1 - dim) * 0.55;
      u.uC.value.copy(color);
      // เฟรมแรกคงสีเดิม ใช้เตรียม shader แทนการรอจนมีดาเมจครั้งแรก
      pass.enabled = prime || impact > 0 || split > 0 || grey > 0 || dim < 1;
      prime = false;
    },
  };
}
