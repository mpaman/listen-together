// วัสดุเดียวของตัวละครหนึ่งคน: จุดผิวเก็บแค่ "เลขสี" ตัวจริงอยู่ในตารางสี เปลี่ยนสีผิว ผม หรือชุดได้โดยไม่ต้องแตะโมเดล
import * as T from 'three';

export const SLOTS = 16; // จำนวนช่องสีต่อหนึ่งไฟล์
// เนื้อผ้าที่ shader รู้จัก ลำดับต้องตรงกับเลขใน grain() ข้างล่าง
const GRAINS = ['plain', 'skin', 'hair', 'cloth', 'knit', 'leather', 'satin', 'denim', 'rib', 'fleece', 'velvet', 'lace', 'metal', 'gem', 'wood'];
// ผิววัสดุ: [ความด้าน, ความเป็นโลหะ, ขนผ้าเรืองขอบ, เนื้อผ้า]
export const FINISH = {
  skin: [.62, 0, .22, 'skin'], hair: [.58, 0, .45, 'hair'], cloth: [.88, 0, .45, 'cloth'], knit: [.95, 0, .7, 'knit'], leather: [.48, 0, .1, 'leather'], satin: [.38, 0, .3, 'satin'],
  denim: [.92, 0, .3, 'denim'], rib: [.95, 0, .6, 'rib'], fleece: [1, 0, .85, 'fleece'], velvet: [.8, 0, .9, 'velvet'], lace: [.7, 0, .35, 'lace'],
  rubber: [.6, 0, 0, 'plain'], plastic: [.3, 0, 0, 'plain'], wood: [.6, 0, .08, 'wood'], steel: [.34, .42, 0, 'metal'], gold: [.32, .45, 0, 'metal'], gem: [.12, .1, .3, 'gem'], glow: [.5, 0, 0, 'plain'],
};

// คลี่ผ้าออกเป็นแผ่นเรียบแบบแพตเทิร์นตัดเสื้อจริง: แขน ขา ลำตัว กระโปรง ผ้าคลุม แยกกัน ลายจึงไม่ยืดและไม่วิ่งเป็นวง
const UNWRAP = `
vec2 wUV;      // ตำแหน่งบนผืนผ้า หน่วยเดียวกับโมเดล
float wTurn;   // ความยาวรอบวงที่ลายต้องต่อกันพอดี (0 = ผ้าไม่วนรอบ)
float wHalf;   // ครึ่งความกว้างของชิ้นตัด ใช้ไม่ให้ลายขาดตรงตะเข็บ (0 = ไม่มีตะเข็บ)
float wPanel;  // เลขชิ้นตัด
float px;      // หนึ่งพิกเซลกว้างเท่าไรบนผ้า
void unwrap(vec3 p) {
  wTurn = 0.; wHalf = 0.; wPanel = 0.;
  if (vLimb.x < 0.) { wUV = vec2(p.x + p.z, p.y); return; } // อาวุธไม่มีกระดูก
  float side = p.x < 0. ? -1. : 1.;
  if (vLimb.x > .5) {
    // ตะเข็บแขนอยู่ใต้ท้องแขน (มุม ±180 องศาจากหลังแขน)
    vec2 q = vec2(abs(p.x) - .212, p.y - 1.107);
    float out1 = dot(q, vec2(.766, .643)), a = atan(p.z, out1);
    wPanel = side * 3.;
    wUV = vec2(a * .085, dot(q, vec2(-.643, .766)));
    if (vWeave.w > .5) { float r = length(vec2(p.z, out1)); wUV.x = a * r; wHalf = 3.1416 * r; }
    else wTurn = .5341;
  } else if (vLimb.w > .02) {
    wUV = p.xy; // ผ้าคลุมหลังเป็นแผ่นแบน
  } else if (vLimb.z > .03) {
    // กระโปรงบานตัดแปดชิ้น ลายจึงไม่ยืดตามชายที่กว้างขึ้น
    float a = atan(p.x, p.z + .004), r = length(p.xz);
    wPanel = floor(a / .7854 + .5);
    wUV = vec2((a - wPanel * .7854) * r, p.y);
    wHalf = .3927 * r;
  } else if (vLimb.y > .35) {
    // ตะเข็บขาอยู่ด้านในขา
    wUV = vec2(atan(p.z, abs(p.x) - .150 + .03 * p.y) * .1, p.y);
    wTurn = .6283; wPanel = side * 5.;
  } else if (vMix.z > .74 && p.y > 1.) {
    wUV = p.xz; // บ่าเสื้อหงายขึ้นฟ้า ใช้แผ่นราบแทนการพันรอบตัว
  } else {
    wUV = vec2(atan(p.x * .83, p.z) * .168, p.y);
    wTurn = 1.0556;
  }
}
// นับช่องรอบวงให้ลงตัว ลายกับเนื้อผ้าจึงต่อกันสนิทตรงตะเข็บ
float around(float size) { return wTurn > 0. ? wUV.x / wTurn * max(1., floor(wTurn / size + .5)) : wUV.x / size; }
// ลายที่เล็กกว่าพิกเซลต้องหายไปก่อนจะระยิบ
float keep(float size) { return 1. - smoothstep(.2, .46, px / size); }`;

// ลายพิมพ์บนผ้า
const WEAVES = ['hoop', 'pin', 'plaid', 'dots', 'stars', 'flowers', 'sequin'];
const WEAVE = `
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float line1(float v, float w, float e) {
  float d = abs(fract(v) - .5);
  return mix(1. - smoothstep(w * .5 - e, w * .5 + e, d), w, smoothstep(.3, .6, e));
}
float weave(vec4 w) {
  vec2 q = vec2(around(w.y), wUV.y / w.y);
  float e = px / w.y * .75 + .004;
  if (w.x < 1.5) return line1(q.y, w.z, e);
  if (w.x < 2.5) return line1(q.x, w.z, e);
  if (w.x < 3.5) { float a = line1(q.x, w.z, e), b = line1(q.y, w.z, e); return a * .55 + b * .55 - .2 * a * b; }
  bool sequin = w.x > 6.5;
  float shift = .5 * mod(floor(q.y), 2.);
  q.x += shift;
  vec2 cell = floor(q), f = fract(q) - .5;
  float turns = max(1., floor(wTurn / w.y + .5));
  float seed = hash2(vec2(wTurn > 0. ? mod(cell.x, turns) : cell.x, cell.y) + wPanel * 13.);
  float r = length(f);
  if (sequin) return mix(smoothstep(.5 + e, .3 - e, r) * (.25 + .75 * seed), .3, smoothstep(.3, .6, e));
  // ดาวหรือดอกที่จะโดนตะเข็บตัดครึ่งไม่ต้องพิมพ์
  if (wHalf > 0. && (abs(cell.x + .5 - shift) + w.z * 1.12) * w.y > wHalf) return 0.;
  float a = atan(f.y, f.x) + (seed - .5) * 1.1, edge = w.z, ink;
  if (w.x > 4.5 && w.x < 5.5) {
    // ดาวห้าแฉกขอบตรง ปลายมนเล็กน้อย
    float b = abs(mod(a + 1.5708, 1.25664) - .62832);
    vec2 s = r * vec2(cos(.62832 - b), sin(.62832 - b));
    ink = 1. - smoothstep(-e, e, dot(s - vec2(edge, 0.), vec2(.588, .809)) - .012);
  } else if (w.x > 5.5) {
    edge *= .74 + .26 * cos(5. * a);
    ink = (1. - smoothstep(edge - e, edge + e, r)) * smoothstep(w.z * .2 - e, w.z * .2 + e, r);
  } else ink = 1. - smoothstep(edge - e, edge + e, r);
  return mix(ink, w.z * w.z * 1.6, smoothstep(.3, .6, e));
}`;

// เนื้อผ้า: คืนความสูงของเส้นด้าย (h) สีที่จางเข้มตามร่อง (ink) และความด้านที่เปลี่ยน (dull)
const GRAIN = `
float foam(vec3 p) { return dot(sin(p), cos(p.yzx * 1.31 + 1.7)); } // คลื่นไม่ซ้ำแบบถูก ค่าเฉลี่ยศูนย์
void grain(int kind, vec3 p, out float h, out float ink, out float dull) {
  h = 0.; ink = 1.; dull = 0.;
  if (kind == 0 || kind == 13) return;
  float k, broad = foam(p * 11.) + .5 * foam(p.zxy * 27.);
  if (kind == 1) { ink += .008 * broad; dull = .03 * broad; return; }
  if (kind == 2) {
    // เส้นผมไหลจากขวัญลงรอบกะโหลก สามขนาด: ปอยใหญ่ ปอยเล็ก เส้นบาง · หางผมใช้ตำแหน่งตรง ๆ เพราะไม่ได้โอบหัว
    vec3 q = p - vec3(0., 1.616, .012);
    float around0 = vLimb.y < -.5 ? .38 : length(q.xz); // ใกล้ขวัญเส้นเบียดกัน ต้องจางก่อน
    float bend = .022 * sin(q.y * 7. + q.x * 5.);
    vec2 way = vLimb.y < -.5 ? q.xz * 2.6 : normalize(q.xz + 1e-4);
    way += bend * way.yx * vec2(-1., 1.);
    float a = foam(vec3(way * 19., q.y * 3.)), b = foam(vec3(way * 52., q.y * 4.)) * keep(.12 * around0), c = foam(vec3(way * 131., q.y * 5.)) * keep(.048 * around0);
    ink += .05 * a + .075 * b + .075 * c; h = .0016 * b + .0008 * c; dull = -.04 * b; return;
  }
  if (kind == 3) {
    k = keep(.011);
    float t = sin(around(.011) * 6.2832) * sin(wUV.y / .011 * 6.2832);
    h = .0005 * t * k; ink += .05 * t * k + .016 * broad; return;
  }
  if (kind == 4) {
    // ห่วงไหมพรมรูปตัววี เรียงเป็นแถวตั้ง
    k = keep(.020);
    float x = abs(fract(around(.021)) - .5) * 2., y = fract(wUV.y / .017 + x * .62);
    float loop = (1. - (2. * y - 1.) * (2. * y - 1.)) * sqrt(max(0., 1. - (2. * x - 1.) * (2. * x - 1.)));
    h = .0026 * loop * k; ink += (.30 * (loop - .52)) * k + .015 * broad; return;
  }
  if (kind == 5) {
    k = keep(.026);
    float g = abs(foam(p * 118. + 1.6 * sin(p.yzx * 71.) + .8 * sin(p.zxy * 173.)));
    float crease = 1. - smoothstep(0., .5, g);
    h = -.0007 * crease * k; ink += -.055 * (crease - .3) * k + .035 * broad; dull = .07 * (crease - .3) * k + .05 * broad; return;
  }
  if (kind == 6) {
    k = keep(.008);
    ink += .02 * sin(wUV.y / .008 * 6.2832) * k + .03 * foam(vec3(p.xz * 9., p.y * 4.)); dull = .05 * broad; return;
  }
  if (kind == 7) {
    // ลายทแยงของยีนส์ ด้ายขาวแทรก และซีดเป็นหย่อม
    k = keep(.013);
    float t = sin((around(.013) + wUV.y / .013) * 6.2832), slub = foam(vec3(p.xz * 160., p.y * 14.)) * keep(.03);
    h = .0008 * t * k; ink += .13 * t * k + .05 * slub + .045 * broad; return;
  }
  if (kind == 8) {
    k = keep(.022);
    float x = fract(around(.022)) * 2. - 1., ridge = sqrt(max(0., 1. - x * x));
    h = .0034 * ridge * k; ink += .42 * (ridge - .785) * k + .012 * broad; return;
  }
  if (kind == 9) {
    // ปุยเป็นก้อนกลมเบียดกัน ร่องแคบ ไม่มีทิศ
    vec3 q = p * 78. + 1.1 * sin(p.yzx * 57.) + .5 * sin(p.zxy * 101.);
    float a = sqrt(min(1., abs(foam(q)) * .9 + .02)) - .72, b = foam(p.zxy * 230.);
    float ka = keep(.045), kb = keep(.02);
    h = .0060 * a * ka + .0003 * b * kb; ink += .13 * a * ka + .02 * b * kb + .02 * broad; return;
  }
  if (kind == 10) { ink += .055 * broad; return; }
  if (kind == 11) {
    // ลูกไม้: ตาข่ายโปร่งกับดอกทึบ เห็นช่องเป็นสีเงา
    k = keep(.018);
    float sx = around(.066), net = sin(around(.018) * 6.2832) * sin(wUV.y / .018 * 6.2832);
    vec2 q = vec2(sx, wUV.y / .066); q.x += .5 * mod(floor(q.y), 2.); q = fract(q) - .5;
    float r = length(q), leaf = .30 + .11 * cos(6. * atan(q.y, q.x)), e = px / .066 + .03;
    float bloom = (1. - smoothstep(leaf - e, leaf + e, r)) * smoothstep(.05, .05 + e, r) * keep(.066);
    float hole = smoothstep(-.1, .5, abs(net)) * (1. - bloom) * k;
    h = .0022 * bloom - .0008 * hole; ink += .10 * bloom - .42 * (hole - .4 * k); dull = .1 * hole; return;
  }
  if (kind == 12) {
    float s = foam(vec3(p.xz * 420., p.y * 26.)) * keep(.012);
    ink += .035 * s + .02 * broad; dull = .05 * s + .03 * broad; return;
  }
  // ไม้: ลายวงปียืดตามความยาว
  float ring = sin(p.x * 260. + p.z * 190. + 3. * foam(vec3(p.xz * 30., p.y * 9.)));
  ink += .13 * ring * keep(.03) + .05 * broad; h = .0006 * ring * keep(.03); dull = .06 * ring * keep(.03);
}
// แสงเงาผมวิ่งขวางเส้น: หาทิศของเส้นผมบนจอจากระยะที่ไหลลงจากขวัญ แล้วคิดเงาแบบเส้นใย
float strand(vec3 n, vec3 toEye, vec3 toLight, float jitter) {
  vec3 q = vAt.xyz - vec3(0., 1.616, .012), dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  float down = length(q.xz) * .7 - q.y;
  vec3 t = (dFdx(down) * cross(dy, n) + dFdy(down) * cross(n, dx)) * (dot(cross(dx, dy), n) < 0. ? -1. : 1.);
  t = normalize(t - n * dot(t, n) + n * 1e-7);
  t = normalize(t + n * (jitter - .12));
  float across = dot(t, normalize(toEye + toLight)), fine = max(0., 1. - across * across);
  return pow(fine, 64.) * .8 + pow(fine, 12.) * .14;
}
// เอียงเส้นตั้งฉากตามความสูงของด้าย จำกัดความชันไว้ ตะเข็บจึงไม่เป็นเส้นไฟ
vec3 tilt(vec3 n, float h, float face) {
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  float size = length(dx) / max(length(dFdx(vAt.xyz)), 1e-6);
  vec3 a = cross(dy, n), b = cross(n, dx);
  float det = dot(dx, a) * face;
  vec3 g = (det < 0. ? -1. : 1.) * (dFdx(h) * a + dFdy(h) * b) * size;
  float full = max(abs(det), 1e-10);
  g *= min(1., .75 * full / max(length(g), 1e-12));
  return normalize(full * n - g);
}`;
// สามเหลี่ยมเล็กกว่าพิกเซล (ปลายผม) ค่าที่ขอบจะถูกเดาเลยออกนอกรูปจนเป็นจุดดำบนผมสีอ่อน centroid บังคับให้อ่านในรูปเสมอ
const CENTROID_NORMAL = 'centroid varying vec3 vNormal;';
const VERTEX_HEAD = `
attribute vec2 paint; attribute float warm;
uniform vec3 tones[${SLOTS}]; uniform vec4 finishes[${SLOTS}]; uniform vec3 inks[${SLOTS}]; uniform vec4 weaves[${SLOTS}]; uniform float grains[${SLOTS}];
centroid varying vec3 vTone; centroid varying vec4 vFinish; centroid varying vec4 vMix; varying vec4 vLimb; centroid varying vec3 vInk; centroid varying vec4 vWeave; varying vec4 vAt;
`;
// จุดนี้เป็นแขน ขา กระโปรง หรือผ้าคลุม ดูจากกระดูกที่ผูก · ลำดับกระดูกอยู่ใน people-pack.js (4-13 ซ้าย 14-23 ขวา 24-26 ผ้าคลุม 29-36 กระโปรง)
const VERTEX = `
int slot = int(paint.x + .5);
vTone = tones[slot]; vFinish = finishes[slot]; vInk = inks[slot]; vWeave = weaves[slot]; vAt.xyz = position / 12000.;
vMix = vec4(paint.y / 255., warm, normal.y, grains[slot]);
#ifdef USE_SKINNING
vLimb = vec4(0.);
for (int i = 0; i < 4; i++) {
  float b = skinIndex[i], w = skinWeight[i], j = mod(b - 4., 10.);
  if (b > 28.5) vLimb.z += w;
  else if (b > 23.5) { if (b < 26.5) vLimb.w += w; else vLimb.y -= w; } // หางผมเป็นค่าลบ
  else if (b > 3.5) { if (j < 2.5 || (j > 5.5 && j < 7.5)) vLimb.x += w; else vLimb.y += w; }
}
#else
vLimb = vec4(-1., 0., 0., 0.); // fragment shader ไม่รู้จัก USE_SKINNING จึงส่งไปทางนี้
#endif
// หน้าวาดเป็นภาพแล้วฉายลงบนผิวหัวตรง ๆ ไม่มีแผ่นซ้อนให้กะพริบหรือลอย
vAt.w = slot == 0 && position.z > 1200. && position.y > 15000. ? 1. : 0.;
`;
const FRAGMENT_HEAD = `
centroid varying vec3 vTone; centroid varying vec4 vFinish; centroid varying vec4 vMix; varying vec4 vLimb;
uniform vec3 blush; uniform vec3 hollow; uniform sampler2D faceMap; uniform float faceOn;
centroid varying vec3 vInk; centroid varying vec4 vWeave; varying vec4 vAt;
`;

export function createPersonMaterial() {
  const uniforms = {
    tones: { value: Array.from({ length: SLOTS }, () => new T.Color(0xffffff)) },
    finishes: { value: Array.from({ length: SLOTS }, () => new T.Vector4(.7, 0, 0, 0)) },
    inks: { value: Array.from({ length: SLOTS }, () => new T.Color()) },
    weaves: { value: Array.from({ length: SLOTS }, () => new T.Vector4()) },
    grains: { value: new Array(SLOTS).fill(0) },
    blush: { value: new T.Color(0xf0705c) },
    hollow: { value: new T.Color(0x6a4a78) },
    faceMap: { value: null },
    faceOn: { value: 0 },
  };
  const material = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, side: T.DoubleSide }); // เห็นด้านในผ้าได้ ปากแขนและชายผ้าจึงไม่โหว่
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <normal_pars_vertex>', CENTROID_NORMAL).replace('#include <uv_vertex>', `${VERTEX}\n#include <uv_vertex>`);
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      // vViewPosition ประกาศในเนื้อเดิม ฟังก์ชันของเราจึงต้องมาทีหลัง
      .replace('void main() {', `${UNWRAP}\n${WEAVE}\n${GRAIN}\nvoid main() {`)
      .replace('#include <color_fragment>', `
        int kind = int(vMix.w + .5);
        px = max(length(dFdx(vAt.xyz)), length(dFdy(vAt.xyz)));
        float threadH = 0., threadInk = 1., threadDull = 0.;
        unwrap(vAt.xyz);
        grain(kind, vAt.xyz, threadH, threadInk, threadDull);
        vec3 tone = mix(vTone, vTone * blush * 1.25, vMix.y);
        if (vWeave.x > .5) tone = mix(tone, vInk, weave(vWeave));
        tone *= threadInk;
        // ซอกมืดลงแบบอมม่วง ไม่ใช่เทา ผิวและผ้าจึงไม่ดูสกปรก
        tone *= mix(hollow, vec3(1.), vMix.x);
        if (faceOn > .5 && vAt.w > .99) {
          vec4 ink = texture2D(faceMap, vec2(vAt.x / .6 + .5, (vAt.y - 1.296) / .6));
          tone = tone * (1. - ink.a) + ink.rgb;
        }
        if (!gl_FrontFacing) tone *= .42; // ด้านในผ้ามืดเหมือนเงาในรอยพับ
        diffuseColor.rgb *= tone;`)
      .replace('#include <normal_pars_fragment>', CENTROID_NORMAL)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vFinish.x + threadDull, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = tilt(normal, threadH, faceDirection);
        float facing = saturate(dot(normal, normalize(vViewPosition)));
        if (kind == 10) diffuseColor.rgb *= 1.22 - .5 * facing;                     // กำมะหยี่: ตรงหน้าเข้ม ขอบโค้งสว่าง
        if (kind == 13) diffuseColor.rgb *= .62 + .7 * facing * facing;             // อัญมณี: แสงกองอยู่กลางเม็ด`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vTone * vFinish.w;`)
      .replace('#include <opaque_fragment>', `
        vec3 around1 = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.02));
        float rim = pow(max(0., 1. - facing), 2.6);
        outgoingLight += tone * rim * vFinish.z * around1 * .9;
        #if NUM_DIR_LIGHTS > 0
        if (kind == 2) outgoingLight += (tone * .8 + .025) * strand(normal, normalize(vViewPosition), directionalLights[0].direction, (threadInk - 1.) * 1.1)
          * (reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(.02)) + around1 * .35) * 2.1;
        #endif
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'person';
  return {
    material,
    face(texture) { uniforms.faceMap.value = texture; uniforms.faceOn.value = 1; },
    // ลายผ้า: { kind, color, size, width, drape } · drape = แขนเสื้อบานมาก ให้ลายคงขนาดแทนการยืดตามผ้า
    paint(slot, color, finish = 'cloth', glow = 0, pattern = null) {
      if (pattern) uniforms.inks.value[slot].set(pattern.color);
      uniforms.weaves.value[slot].set(pattern ? WEAVES.indexOf(pattern.kind) + 1 : 0, pattern?.size ?? .1, pattern?.width ?? .3, pattern?.drape ?? 0);
      uniforms.tones.value[slot].set(color);
      const [rough, metal, fuzz, kind] = FINISH[finish];
      uniforms.finishes.value[slot].set(rough, metal, fuzz, glow);
      uniforms.grains.value[slot] = GRAINS.indexOf(kind);
    },
  };
}
