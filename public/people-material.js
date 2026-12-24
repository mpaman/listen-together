// วัสดุเดียวของตัวละครหนึ่งคน: จุดผิวเก็บแค่ "เลขสี" ตัวจริงอยู่ในตารางสี เปลี่ยนสีผิว ผม หรือชุดได้โดยไม่ต้องแตะโมเดล
import * as T from 'three';

export const SLOTS = 16; // จำนวนช่องสีต่อหนึ่งไฟล์
// ผิววัสดุ: [ความด้าน, ความเป็นโลหะ, ขนผ้าเรืองขอบ]
export const FINISH = {
  skin: [.62, 0, .22], hair: [.58, 0, .45], cloth: [.88, 0, .45], knit: [.95, 0, .7], leather: [.48, 0, .1], satin: [.38, 0, .3],
  denim: [.92, 0, .3], rib: [.95, 0, .6], fleece: [1, 0, .85], velvet: [.8, 0, .9], lace: [.7, 0, .35],
  rubber: [.6, 0, 0], plastic: [.3, 0, 0], steel: [.34, .42, 0], gold: [.32, .45, 0], gem: [.12, .1, .3], glow: [.5, 0, 0],
};

// ลายคิดจากตำแหน่งบนผ้าตอนปั้น จึงคมทุกระยะและเกาะไปกับผ้าทุกท่า
const WEAVES = ['hoop', 'pin', 'plaid', 'dots', 'stars', 'flowers', 'sequin'];
const WEAVE = `
float line1(float v, float w) { float d = abs(fract(v) - .5), e = fwidth(v) + 1e-4; return 1. - smoothstep(w * .5 - e, w * .5 + e, d); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float weave(vec4 w, vec3 at) {
  // อ้อมตัวแทน x ตรง ๆ ลายข้างตัวจึงไม่ยืด
  float round1 = abs(at.x) > .27 && at.y > .5 ? (abs(at.x) - .27) * .64 - at.y * .76 : atan(at.x, at.z + .001) * .17;
  vec2 q = vec2(round1, at.y) / w.y;
  if (w.x < 1.5) return line1(q.y, w.z);
  if (w.x < 2.5) return line1(q.x, w.z);
  if (w.x < 3.5) return line1(q.x, w.z) * .55 + line1(q.y, w.z) * .55 - .2 * line1(q.x, w.z) * line1(q.y, w.z);
  if (w.x > 6.5) { vec2 c = floor(q); vec2 f = fract(q) - .5; return smoothstep(.55, .2, length(f)) * step(.35, hash2(c)) * (.35 + .65 * hash2(c + 3.)); }
  q.x += .5 * mod(floor(q.y), 2.);
  vec2 cell = floor(q), f = fract(q) - .5;
  float turn = hash2(cell) * 6.28, r = length(f), a = atan(f.y, f.x) + turn, e = fwidth(q.y) + .01, edge = w.z;
  if (w.x > 4.5 && w.x < 5.5) edge = w.z * (.62 + .38 * cos(5. * a) * .9);
  if (w.x > 5.5) edge = w.z * (.70 + .30 * cos(5. * a));
  float ink = 1. - smoothstep(edge - e, edge + e, r);
  if (w.x > 5.5) ink *= smoothstep(w.z * .22 - e, w.z * .22 + e, r);
  return ink;
}`;
const VERTEX_HEAD = `
attribute vec2 paint; attribute float warm;
uniform vec3 tones[${SLOTS}]; uniform vec4 finishes[${SLOTS}]; uniform vec3 inks[${SLOTS}]; uniform vec4 weaves[${SLOTS}];
varying vec3 vTone; varying vec4 vFinish; varying float vHollow; varying float vWarm; varying vec3 vFace; varying vec3 vInk; varying vec4 vWeave; varying vec3 vAt;
`;
const VERTEX = `
int slot = int(paint.x + .5);
vTone = tones[slot]; vFinish = finishes[slot]; vHollow = paint.y / 255.; vWarm = warm; vInk = inks[slot]; vWeave = weaves[slot]; vAt = position / 12000.;
// หน้าวาดเป็นภาพแล้วฉายลงบนผิวหัวตรง ๆ ไม่มีแผ่นซ้อนให้กะพริบหรือลอย
vFace = vec3(position.xy / 12000., slot == 0 && position.z > 1200. && position.y > 15000. ? 1. : 0.);
`;
const FRAGMENT_HEAD = `
varying vec3 vTone; varying vec4 vFinish; varying float vHollow; varying float vWarm; varying vec3 vFace;
uniform vec3 blush; uniform vec3 hollow; uniform sampler2D faceMap; uniform float faceOn;
varying vec3 vInk; varying vec4 vWeave; varying vec3 vAt;
${WEAVE}
`;

export function createPersonMaterial() {
  const uniforms = {
    tones: { value: Array.from({ length: SLOTS }, () => new T.Color(0xffffff)) },
    finishes: { value: Array.from({ length: SLOTS }, () => new T.Vector4(.7, 0, 0, 0)) },
    inks: { value: Array.from({ length: SLOTS }, () => new T.Color()) },
    weaves: { value: Array.from({ length: SLOTS }, () => new T.Vector4()) },
    blush: { value: new T.Color(0xf0705c) },
    hollow: { value: new T.Color(0x6a4a78) },
    faceMap: { value: null },
    faceOn: { value: 0 },
  };
  const material = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, side: T.DoubleSide }); // เห็นด้านในผ้าได้ ปากแขนและชายผ้าจึงไม่โหว่
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <uv_vertex>', `${VERTEX}\n#include <uv_vertex>`);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 tone = mix(vTone, vTone * blush * 1.25, vWarm);
        if (vWeave.x > .5) tone = mix(tone, vInk, weave(vWeave, vAt));
        // ซอกมืดลงแบบอมม่วง ไม่ใช่เทา ผิวและผ้าจึงไม่ดูสกปรก
        tone *= mix(hollow, vec3(1.), vHollow);
        if (faceOn > .5 && vFace.z > .99) {
          vec4 ink = texture2D(faceMap, vec2(vFace.x / .6 + .5, (vFace.y - 1.296) / .6));
          tone = tone * (1. - ink.a) + ink.rgb;
        }
        if (!gl_FrontFacing) tone *= .42; // ด้านในผ้ามืดเหมือนเงาในรอยพับ
        diffuseColor.rgb *= tone;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vTone * vFinish.w;`)
      .replace('#include <opaque_fragment>', `
        float rim = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6);
        outgoingLight += tone * rim * vFinish.z * (reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.02))) * .9;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'person';
  return {
    material,
    face(texture) { uniforms.faceMap.value = texture; uniforms.faceOn.value = 1; },
    // ลายผ้า: { kind, color, size, width }
    paint(slot, color, finish = 'cloth', glow = 0, pattern = null) {
      if (pattern) uniforms.inks.value[slot].set(pattern.color);
      uniforms.weaves.value[slot].set(pattern ? WEAVES.indexOf(pattern.kind) + 1 : 0, pattern?.size ?? .1, pattern?.width ?? .3, 0);
      uniforms.tones.value[slot].set(color);
      const [rough, metal, fuzz] = FINISH[finish];
      uniforms.finishes.value[slot].set(rough, metal, fuzz, glow);
    },
  };
}
