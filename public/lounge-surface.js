// แปะลายผิว (surface-tex.js) ลงบนวัสดุที่มีอยู่แล้ว โดยไม่เพิ่มของในฉากและไม่เพิ่ม draw call
// - ใช้พิกัดโลก (triplanar) ไม่ต้องมี UV → ใช้ได้ทุกทรงรวม InstancedMesh · ใช้กับของที่ไม่ขยับเท่านั้น (ขยับแล้วลายไหล)
// - ของที่ขยับ (ชุด/อาวุธ/ปีก) ใช้ { local: true } = พิกัดของชิ้นนั้นก่อนขยับ/ก่อนงอกระดูก ลายจึงติดไปกับผิว
// - ลายทำ 2 อย่าง: คูณความเข้มสี + เอียง normal นิดๆ ให้รับแดด/ไฟเสาเป็นรอยนูน
// - ไกลออกไป mipmap เฉลี่ยจนเรียบเอง ภาพจึงไม่ยิบ
// เครื่องที่ใช้ CPU วาดปิดไว้ (setSurfaceDetail(false) ก่อนสร้างฉาก) เพราะคิดต่อพิกเซล
import * as THREE from 'three';
import { SURF_SIZE, surfaceSteps } from './surface-tex.js';

let enabled = true;
let texture = null;
export const setSurfaceDetail = (on) => { enabled = on; };
export const surfaceDetail = () => enabled;
// เปิด/ปิดลายระหว่างเล่น (คุณภาพต่ำ): ใช้ uniform ร่วมตัวเดียว ไม่ต้องคอมไพล์ shader ใหม่ทุกวัสดุ · ปิดแล้วไม่อ่านลายเลย
const uSurfOn = { value: 1 };
export const showSurface = (on) => { uSurfOn.value = on ? 1 : 0; };

// ทยอยคิดลายทีละ ~4 ms ระหว่างเฟรม เสร็จแล้วค่อยส่งเข้าการ์ดจอทีเดียว
const SLICE_MS = 4;
function fillSlowly(tex, px) {
  const steps = surfaceSteps(px);
  const work = () => {
    const until = performance.now() + SLICE_MS;
    let done = false;
    while (!done && performance.now() < until) done = steps.next().done;
    if (done) tex.needsUpdate = true;
    else setTimeout(work, 0);
  };
  work();
}

function surfaceTexture() {
  if (texture) return texture;
  const px = new Uint8Array(SURF_SIZE * SURF_SIZE * 4).fill(128); // ระหว่างรอ = ค่ากลาง (ผิวเรียบแบบเดิม)
  texture = new THREE.DataTexture(px, SURF_SIZE, SURF_SIZE, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4; // มุมกล้องเฉียงต่ำ ไม่งั้นพื้นไกลเบลอ (8 แพงขึ้นเกือบเท่าตัว แทบไม่เห็นต่าง)
  texture.needsUpdate = true;
  fillSlowly(texture, px);
  return texture;
}

const VERT_PARS = `
varying vec3 vSurfP;
varying vec3 vSurfN;
`;
const VERT_MAIN = `
vec4 surfP = vec4(transformed, 1.0);
vec3 surfN = objectNormal;
#ifdef USE_INSTANCING
  surfP = instanceMatrix * surfP;
  mat3 surfM = mat3(instanceMatrix);
  surfN = surfM * (surfN / vec3(dot(surfM[0], surfM[0]), dot(surfM[1], surfM[1]), dot(surfM[2], surfM[2])));
#endif
vSurfP = (modelMatrix * surfP).xyz;
vSurfN = mat3(modelMatrix) * surfN;
`;
const FRAG_PARS = `
uniform sampler2D uSurf;
uniform float uSurfOn;
varying vec3 vSurfP;
varying vec3 vSurfN;
float surfHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// อนุพันธ์ของพิกัดคิดไว้ครั้งเดียวนอก if → อ่านลายใน if ได้ (textureGrad) จุดไหนไม่ใช้ลายแบบไหนก็ไม่ต้องอ่าน
vec3 surfDx;
vec3 surfDy;
vec4 surfAt(vec2 uv, vec2 dx, vec2 dy) { return textureGrad(uSurf, uv, dx, dy); }
// แปะ 3 ด้านตามทิศผิว · ด้านที่แทบไม่มีผลไม่ต้องอ่าน (พื้นราบ/ผนังตรง = อ่านครั้งเดียว)
float surfTri(vec3 p, vec3 w, float s, vec4 ch) {
  float h = 0.0;
  if (w.x > 0.04) h += (dot(surfAt(p.zy * s, surfDx.zy * s, surfDy.zy * s), ch) - 0.5) * w.x;
  if (w.y > 0.04) h += (dot(surfAt(p.xz * s, surfDx.xz * s, surfDy.xz * s), ch) - 0.5) * w.y;
  if (w.z > 0.04) h += (dot(surfAt(p.xy * s, surfDx.xy * s, surfDy.xy * s), ch) - 0.5) * w.z;
  return h;
}
// ลายไม้ตั้ง (เสา/ลำต้น): เส้นวิ่งตามแกน y
float surfUp(vec3 p, vec3 w, float len, float wide) {
  vec2 k = vec2(len, wide);
  float h = 0.0;
  if (w.x > 0.04) h += (surfAt(p.yz * k, surfDx.yz * k, surfDy.yz * k).b - 0.5) * w.x;
  if (w.y > 0.04) h += (surfAt(p.xz * wide, surfDx.xz * wide, surfDy.xz * wide).b - 0.5) * w.y;
  if (w.z > 0.04) h += (surfAt(p.yx * k, surfDx.yx * k, surfDy.yx * k).b - 0.5) * w.z;
  return h;
}
vec2 surfTurn(vec2 p) { return vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8); }
// แปะสองขนาดคนละมุม: มองไกลไม่เห็นลายซ้ำเป็นตาราง
float surfGround(vec2 p, vec4 ch, float s) {
  float s2 = s * 0.37;
  return (dot(surfAt(p * s, surfDx.xz * s, surfDy.xz * s), ch) - 0.5) * 0.72
    + (dot(surfAt(surfTurn(p) * s2, surfTurn(surfDx.xz) * s2, surfTurn(surfDy.xz) * s2), ch) - 0.5) * 0.55;
}
float surfGrass(vec2 p) { return surfGround(p, vec4(1.0, 0.0, 0.0, 0.0), 0.34); }
float surfGravel(vec2 p) { return surfGround(p, vec4(0.0, 0.35, 0.0, 0.65), 0.45); }
// ผ้าทอ: ลายเส้นละเอียดสองแนวตัดกัน
float surfWeave(vec2 p, vec2 dx, vec2 dy) { return (surfAt(p * 2.6, dx * 2.6, dy * 2.6).b + surfAt(p.yx * 2.6, dx.yx * 2.6, dy.yx * 2.6).b) * 0.5 - 0.5; }
float surfCloth(vec3 p, vec3 w) {
  float h = 0.0;
  if (w.x > 0.04) h += surfWeave(p.zy, surfDx.zy, surfDy.zy) * w.x;
  if (w.y > 0.04) h += surfWeave(p.xz, surfDx.xz, surfDy.xz) * w.y;
  if (w.z > 0.04) h += surfWeave(p.xy, surfDx.xy, surfDy.xy) * w.z;
  return h;
}
// ชุด/อาวุธ: ลายใหญ่ (รอยยับ/รอยถลอก) ให้เห็นจากกล้องไกล + ลายละเอียดให้เห็นตอนซูม
float gearCloth(vec3 p, vec3 w) { return surfTri(p, w, 0.85, vec4(0.0, 0.6, 0.0, 0.4)) * 0.9 + surfCloth(p * 1.0, w) * 0.75; }
float gearLeather(vec3 p, vec3 w) { return surfTri(p, w, 1.3, vec4(0.0, 0.0, 0.0, 1.0)) * 0.6 + surfTri(p, w, 0.9, vec4(0.0, 1.0, 0.0, 0.0)) * 0.7; }
float gearMetal(vec3 p, vec3 w) { return surfUp(p, w, 0.5, 1.8) * 0.75 + surfTri(p, w, 1.1, vec4(0.0, 1.0, 0.0, 0.0)) * 0.4; }
// พื้นไม้กระดาน: กว้าง 0.25 ม. ยาว 2.4 ม. หัวไม้เหลื่อมกันทีละแถว · คืน (ลาย, โทนของแผ่น, ร่อง 0..1)
vec3 surfPlank(vec2 p) {
  float row = floor(p.y * 4.0);
  float u = p.x / 2.4 + surfHash(vec2(row, 3.0));
  float id = surfHash(vec2(row, floor(u)));
  vec2 k = vec2(0.28, 0.8);
  float grain = surfAt(p * k + vec2(id * 7.0, id * 3.0), surfDx.xz * k, surfDy.xz * k).b - 0.5;
  vec2 f = vec2(fract(u) * 2.4, fract(p.y * 4.0) * 0.25);
  vec2 edge = min(f, vec2(2.4, 0.25) - f);
  vec2 aa = abs(surfDx.xz) + abs(surfDy.xz);
  // ร่องกว้าง ~1.6 ซม. · ไกลจนเล็กกว่า 1 พิกเซลก็จางแทนที่จะยิบ
  vec2 g = (1.0 - smoothstep(vec2(0.008), vec2(0.008) + aa, edge)) * min(vec2(1.0), 0.016 / max(aa, vec2(0.001)));
  return vec3(grain, id - 0.5, max(g.x, g.y));
}
`;

// แต่ละผิว: ตั้ง sH (ลาย -0.5..0.5), sAmp (แรงสี), sBump (ความสูงรอยนูน หน่วยเมตร), sMul (คูณสีเพิ่ม), sShine (เงาโลหะ 0..1)
const KINDS = {
  stone: 'sH = surfTri(p, w, 0.75, vec4(0.0, 1.0, 0.0, 0.0)); sAmp = 0.95; sBump = 0.05;',
  smoothStone: 'sH = surfTri(p, w, 0.5, vec4(0.0, 1.0, 0.0, 0.0)); sAmp = 0.55; sBump = 0.02;',
  bark: 'sH = surfUp(p, w, 0.5, 1.1); sAmp = 1.1; sBump = 0.05;',
  wood: 'sH = surfUp(p, w, 0.35, 0.9); sAmp = 0.8; sBump = 0.015;',
  deck: 'vec2 k = vec2(0.3, 0.8); sH = surfAt(p.zx * k + vec2(floor(p.x * 3.1) * 0.37, 0.0), surfDx.zx * k, surfDy.zx * k).b - 0.5; sAmp = 0.9; sBump = 0.015;',
  leaf: 'sH = surfTri(p, w, 0.42, vec4(0.0, 0.0, 0.0, 1.0)); sAmp = 0.85; sBump = 0.028;',
  fabric: 'sH = surfCloth(p, w); sAmp = 0.65; sBump = 0.006;',
  grass: 'sH = surfGrass(p.xz); sAmp = 1.15; sBump = 0.045;',
  // ผืนดิน: aSurf = น้ำหนัก (ทาง/ก้นสระ, หินหรือดินโผล่, หิมะ) ที่เหลือเป็นหญ้า
  terrain: `
    float wg = max(0.0, 1.0 - vSurfW.x - vSurfW.y - vSurfW.z);
    if (wg > 0.02) sH += surfGrass(p.xz) * wg * 1.15;
    if (vSurfW.x > 0.02) sH += surfGravel(p.xz) * vSurfW.x;
    if (vSurfW.y > 0.02) sH += surfTri(p, w, 0.5, vec4(0.0, 1.0, 0.0, 0.0)) * vSurfW.y;
    if (vSurfW.z > 0.02) sH += surfGround(p.xz, vec4(0.0, 1.0, 0.0, 0.0), 0.2) * vSurfW.z * 0.25;
    sAmp = 1.0; sBump = 0.04;`,
  // ---------- ชุด/อาวุธ (ใช้กับ local) ----------
  cloth: 'sH = gearCloth(p, w); sAmp = 0.75; sBump = 0.01;',
  leather: 'sH = gearLeather(p, w); sAmp = 1.0; sBump = 0.012;',
  metal: 'sH = gearMetal(p, w); sAmp = 0.8; sBump = 0.006; sShine = 1.0;',
  gold: 'sH = gearMetal(p, w); sAmp = 0.6; sBump = 0.006; sShine = 0.8;',
  timber: 'sH = surfUp(p, w, 0.9, 2.2); sAmp = 1.1; sBump = 0.01;',
  feather: 'vec2 k = vec2(0.8, 3.2); sH = surfAt(p.xy * k, surfDx.xy * k, surfDy.xy * k).b - 0.5; sAmp = 0.8; sBump = 0.01;',
  // ตัวละคร KayKit: ทั้งตัวเป็นวัสดุเดียว แยกผิวจากสีของพิกเซล (เทา = เหล็ก · น้ำตาล = หนัง · ผิวคน = เรียบ · ที่เหลือ = ผ้า)
  outfit: `
    vec3 c = diffuseColor.rgb;
    float mx = max(c.r, max(c.g, c.b));
    float sat = (mx - min(c.r, min(c.g, c.b))) / max(mx, 0.001);
    float warm = step(c.b, c.g) * step(c.g, c.r);
    float skin = warm * smoothstep(0.42, 0.55, c.r) * smoothstep(0.2, 0.3, sat) * (1.0 - smoothstep(0.7, 0.85, sat));
    float metal = (1.0 - smoothstep(0.24, 0.36, sat)) * smoothstep(0.1, 0.2, mx) * (1.0 - skin);
    float hide = warm * smoothstep(0.35, 0.5, sat) * (1.0 - smoothstep(0.35, 0.5, mx)) * (1.0 - skin) * (1.0 - metal);
    float cloth = max(0.0, 1.0 - skin - metal - hide);
    if (metal > 0.02) sH += gearMetal(p, w) * metal;
    if (hide > 0.02) sH += gearLeather(p, w) * hide * 1.2;
    if (cloth > 0.02) sH += gearCloth(p, w) * cloth;
    sAmp = 0.85; sBump = 0.012 * (1.0 - skin); sShine = metal * 0.8;`,
  // หัวตัวละคร: ผิวหน้าเรียบ · ผม/เครา/คิ้วเป็นเส้น
  head: `
    vec3 c = diffuseColor.rgb;
    float mx = max(c.r, max(c.g, c.b));
    float sat = (mx - min(c.r, min(c.g, c.b))) / max(mx, 0.001);
    float skin = step(c.b, c.g) * step(c.g, c.r) * smoothstep(0.34, 0.46, c.r) * smoothstep(0.2, 0.3, sat);
    if (skin < 0.98) sH = surfUp(p, w, 0.6, 2.0) * (1.0 - skin);
    sAmp = 1.1; sBump = 0.016;`,
  // ก้อนที่รวมหลายผิว (พื้นเวที + หน้าผา): aKind 0 ไม้ · 1 พรม · 2 ยอดที่ราบสูง · 3 ผนังทราย · 4 เสากระโดด
  blocks: `
    if (vSurfK < 0.5) {
      vec3 pl = surfPlank(p.xz);
      sH = pl.x; sAmp = 0.7; sBump = 0.012; sMul = (1.0 + pl.y * 0.3) * (1.0 - pl.z * 0.55);
    } else if (vSurfK < 1.5) {
      vec2 k = vec2(0.5, 1.6); sH = (surfAt(p.xz * k, surfDx.xz * k, surfDy.xz * k).b + surfAt(p.zx * k, surfDx.zx * k, surfDy.zx * k).b) * 0.5 - 0.5; sAmp = 0.75; sBump = 0.01;
    } else if (vSurfK < 2.5) {
      sH = surfGravel(p.xz); sAmp = 0.6; sBump = 0.02;
    } else if (vSurfK < 3.5) {
      // ชั้นหินทรายแนวนอนบนผนัง
      sH = surfTri(p, w, 0.6, vec4(0.0, 1.0, 0.0, 0.0)) * 0.7 + (surfAt(vec2((p.x + p.z) * 0.12, p.y * 0.5), vec2((surfDx.x + surfDx.z) * 0.12, surfDx.y * 0.5), vec2((surfDy.x + surfDy.z) * 0.12, surfDy.y * 0.5)).b - 0.5) * 0.7; sAmp = 0.9; sBump = 0.05;
    } else {
      sH = surfTri(p, w, 0.6, vec4(0.0, 1.0, 0.0, 0.0)); sAmp = 0.6; sBump = 0.02;
    }`,
};

// สูตรเดียวกับ bumpMap ของ three (perturbNormalArb) แต่ใช้ค่าความสูงของเราเอง
const BUMP = `
{
  vec2 dH = vec2(dFdx(surfHeight), dFdy(surfHeight));
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dH.x * r1 + dH.y * r2));
}
`;

// เหล็กเงา: สะท้อนฟ้าด้านบนเป็นแถบ (คูณจากแสงที่ได้รับจริง กลางคืนจึงไม่เรืองเอง)
const SHINE = `
if (surfShine > 0.01) {
  float sky = smoothstep(0.1, 0.95, reflect(-normalize(vViewPosition), normal).y + surfHeight * 14.0);
  outgoingLight *= 1.0 + surfShine * (sky * 0.75 + pow(sky, 6.0) * 1.1 - 0.16);
}
`;

// ผิวที่ต้องมีข้อมูลรายจุดยอด: [ชนิด, ชื่อ attribute, ชื่อ varying]
const EXTRA = { terrain: ['vec3', 'aSurf', 'vSurfW'], blocks: ['float', 'aKind', 'vSurfK'] };

/**
 * ใส่ลายให้วัสดุ (Lambert) แล้วคืนตัวเดิม
 * @param {THREE.MeshLambertMaterial} mat
 * @param {string} kind ชื่อใน KINDS
 * @param {{local?: boolean}} [opts] local = ของที่ขยับ (ลายติดชิ้น ไม่ยึดพื้นที่ในโลก)
 */
export function withSurface(mat, kind, { local = false } = {}) {
  mat.userData.surfaceKind = kind;
  if (!enabled) return mat;
  const body = KINDS[kind];
  if (!body) throw new Error(`ไม่รู้จักผิว ${kind}`);
  const extra = EXTRA[kind];
  const vary = extra ? `varying ${extra[0]} ${extra[2]};\n` : '';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSurf = { value: surfaceTexture() };
    shader.uniforms.uSurfOn = uSurfOn;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}${vary}${extra ? `attribute ${extra[0]} ${extra[1]};\n` : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${local ? 'vSurfP = position; vSurfN = normal;' : VERT_MAIN}${extra ? `${extra[2]} = ${extra[1]};\n` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}${vary}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float surfHeight = 0.0;
        float surfShine = 0.0;
        vec3 surfP0 = vSurfP;
        vec3 surfDx0 = dFdx(surfP0), surfDy0 = dFdy(surfP0);
        if (uSurfOn > 0.5) {
          vec3 p = surfP0;
          surfDx = surfDx0;
          surfDy = surfDy0;
          vec3 w = pow(abs(normalize(vSurfN)), vec3(4.0));
          w /= w.x + w.y + w.z;
          float sH = 0.0, sAmp = 0.0, sBump = 0.0, sMul = 1.0, sShine = 0.0;
          ${body}
          diffuseColor.rgb *= max(0.2, 1.0 + sH * sAmp) * sMul;
          surfHeight = sH * sBump;
          surfShine = sShine;
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${BUMP}`)
      .replace('#include <opaque_fragment>', `${SHINE}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `surf-${kind}${local ? '-local' : ''}`;
  return mat;
}

// สีของชิ้นส่วน → ชนิดผิว (ของที่ปั้นเองบอกวัสดุด้วยสีอยู่แล้ว): เทา = เหล็ก · ทอง = โลหะทอง · น้ำตาล = หนัง/ไม้ · ที่เหลือ = ผ้า
const GEAR_BY_HEX = new Map([
  [0xc0cbdc, 'metal'], [0x8b9bb4, 'metal'], [0x5a6988, 'metal'], [0xfeae34, 'gold'],
  [0x6b3f22, 'timber'], [0x8f5a3b, 'timber'], [0x8a5a2b, 'timber'], [0x8f563b, 'leather'], [0x3e2731, 'leather'], [0x1d1029, 'leather'], [0x733e39, 'leather'],
]);
export const gearKind = (color) => GEAR_BY_HEX.get(color) ?? 'cloth';
