// วัสดุเดียวของตัวละครหนึ่งคน: จุดผิวเก็บแค่ "เลขสี" ตัวจริงอยู่ในตารางสี เปลี่ยนสีผิว ผม หรือชุดได้โดยไม่ต้องแตะโมเดล
import * as T from 'three';

export const SLOTS = 32; // จำนวนช่องสีต่อหนึ่งไฟล์
// ผิววัสดุ: [ความด้าน, ความเป็นโลหะ, ขนผ้าเรืองขอบ]
export const FINISH = {
  skin: [.62, 0, .22], hair: [.58, 0, .45], cloth: [.88, 0, .45], knit: [.95, 0, .7], leather: [.48, 0, .1], satin: [.38, 0, .3],
  rubber: [.6, 0, 0], plastic: [.3, 0, 0], steel: [.32, .85, 0], gold: [.28, .85, 0], gem: [.12, .1, .3], glow: [.5, 0, 0],
};

const VERTEX_HEAD = `
attribute vec2 paint; attribute float warm;
uniform vec3 tones[${SLOTS}]; uniform vec4 finishes[${SLOTS}];
varying vec3 vTone; varying vec4 vFinish; varying float vHollow; varying float vWarm; varying vec3 vFace;
`;
const VERTEX = `
int slot = int(paint.x + .5);
vTone = tones[slot]; vFinish = finishes[slot]; vHollow = paint.y / 255.; vWarm = warm;
// หน้าวาดเป็นภาพแล้วฉายลงบนผิวหัวตรง ๆ ไม่มีแผ่นซ้อนให้กะพริบหรือลอย
vFace = vec3(position.xy / 12000., slot == 0 && position.z > 1200. && position.y > 15000. ? 1. : 0.);
`;
const FRAGMENT_HEAD = `
varying vec3 vTone; varying vec4 vFinish; varying float vHollow; varying float vWarm; varying vec3 vFace;
uniform vec3 blush; uniform vec3 hollow; uniform sampler2D faceMap; uniform float faceOn;
`;

export function createPersonMaterial() {
  const uniforms = {
    tones: { value: Array.from({ length: SLOTS }, () => new T.Color(0xffffff)) },
    finishes: { value: Array.from({ length: SLOTS }, () => new T.Vector4(.7, 0, 0, 0)) },
    blush: { value: new T.Color(0xf0705c) },
    hollow: { value: new T.Color(0x6a4a78) },
    faceMap: { value: null },
    faceOn: { value: 0 },
  };
  const material = new T.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <uv_vertex>', `${VERTEX}\n#include <uv_vertex>`);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 tone = mix(vTone, vTone * blush * 1.25, vWarm);
        // ซอกมืดลงแบบอมม่วง ไม่ใช่เทา ผิวและผ้าจึงไม่ดูสกปรก
        tone *= mix(hollow, vec3(1.), vHollow);
        if (faceOn > .5 && vFace.z > .99) {
          vec4 ink = texture2D(faceMap, vec2(vFace.x / .6 + .5, (vFace.y - 1.296) / .6));
          tone = tone * (1. - ink.a) + ink.rgb;
        }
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
    paint(slot, color, finish = 'cloth', glow = 0) {
      uniforms.tones.value[slot].set(color);
      const [rough, metal, fuzz] = FINISH[finish];
      uniforms.finishes.value[slot].set(rough, metal, fuzz, glow);
    },
  };
}
