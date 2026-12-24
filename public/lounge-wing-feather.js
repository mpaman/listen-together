// ขนนกหนึ่งเส้นและวัสดุของมัน ใช้ร่วมกันทุกปีก
// ลายขนคำนวณเป็นภาพหน้ากาก (R เงาเส้นขน · G สีแกน · B จุดเข้ม · A ขอบขน) สีจริงมาจากวัสดุ จึงย้อมได้ครบทุกสี
import * as T from 'three';
import { clamp, mix, smooth } from './lounge-motion-pose.js';

const W = 96, H = 384;
export const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

// ระยะถึงจุดสุ่มที่ใกล้สุดในตาราง = ลายจุดที่ปลายขน
function spots(x, y) {
  let near = 9;
  const cx = Math.floor(x), cy = Math.floor(y);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const px = cx + i + .2 + .6 * hash(cx + i, cy + j), py = cy + j + .2 + .6 * hash(cy + j, cx + i + 7);
    near = Math.min(near, Math.hypot(x - px, (y - py) * .8));
  }
  return near;
}

const roundEnd = (v, from) => (v < from ? 1 : Math.sqrt(Math.max(0, 1 - ((v - from) / (1 - from)) ** 2)));
const taper = (v, from, power) => 1 - clamp((v - from) / (1 - from)) ** power;
// ความกว้างขนตามยาว 0..1: ปลายมน = นางฟ้า · ปลายแหลม = ปีกดำ · ขนหางมีดวงตาที่ปลาย
const OUTLINE = {
  angel: (v) => Math.min(1, .40 + v * 2.6) * roundEnd(v, .52) ** 1.25,
  down: (v) => Math.min(1, .55 + v * 3) * roundEnd(v, .55),
  blade: (v) => Math.min(1, .42 + v * 2.6) * taper(v, .34, 1.9),
  scale: (v) => Math.min(1, .62 + v * 2) * taper(v, .30, 2.1),
  flame: (v) => Math.min(1, .34 + v * 1.9) * taper(v, .46, 2.2),
  tail: (v) => (v < .70 ? .20 + .30 * v : mix(.41, 1, smooth((v - .70) / .13))) * roundEnd(v, .80) ** 1.4,
};
export const FEATHERS = Object.keys(OUTLINE);

// ลายเฉพาะแบบ คืน [สีแกนเพิ่ม, จุดเข้ม]
function marking(kind, u, v, a, width, row, side) {
  if (kind === 'angel') {
    const tip = smooth((v - .755 + .05 * (hash(row, side) - .5)) / .07);
    const streak = smooth((.34 - a) / .3) * smooth((v - .12) / .2) * smooth((.72 - v) / .2) * .20;
    const rim = tip && a > width - .16;
    return [Math.max(tip * .34, streak, rim ? .85 : 0), rim ? 0 : tip * smooth((.40 - spots(u * 2.6 + 9, v * 27)) / .13)];
  }
  if (kind === 'tail') {
    const r = Math.hypot(u * .95, (v - .85) / .13);
    return [smooth((.15 - Math.abs(r - .58)) / .08), smooth((.36 - r) / .10)];
  }
  // ขอบขนสว่างกว่ากลาง ขนสีเข้มที่ซ้อนกันจึงยังแยกเส้นออก
  if (kind === 'blade' || kind === 'scale') return [.55 * smooth((a - width + .20) / .16) * smooth((v - .10) / .25), 0];
  if (kind === 'down') return [.62 * smooth((a - width + .20) / .14) * smooth((v - .30) / .3), 0]; // ขอบทองบาง ๆ แยกเกล็ดขนขาวแต่ละชั้น
  if (kind === 'flame') return [.70 * smooth((a - width + .13) / .10) * smooth((v - .25) / .3), 0];
  return [0, 0];
}

// u = -1..1 ข้ามความกว้าง · v = 0 โคน .. 1 ปลาย
export function featherTexel(u, v, kind = 'angel') {
  const a = Math.abs(u), side = u < 0 ? 0 : 1;
  const barb = v * 46 - a * 5.5; // เส้นขนเฉียงออกจากแกนไปทางปลาย
  const row = Math.floor(barb);
  const ragged = kind === 'scale' || kind === 'down' ? .05 : .12;
  const width = .95 * OUTLINE[kind](v) * (1 - ragged * hash(row, side + 3) * (v < .84 ? 1 : .35));
  // รอยแยกของแพขน มีไม่กี่จุดและไม่ถึงแกน
  const splits = kind === 'blade' ? .78 : kind === 'angel' ? .86 : 2;
  const split = v < .80 && hash(row >> 1, side) > splits && a > width * .5;
  const shaft = a < .070 * (1 - .75 * v);
  const [accent, spot] = marking(kind, u, v, a, width, row, side);
  const shade = .84 + .11 * Math.sin(barb * Math.PI * 2) * smooth(a / .2) + .10 * smooth(a / .7) - .12 * smooth((.18 - v) / .18) - (kind === 'down' ? .16 * smooth((.62 - v) / .4) : 0);
  return [shade, Math.max(shaft ? 1 : 0, accent), spot, a > width || (split && !shaft) ? 0 : 1];
}

const textures = {};
export function featherMask(kind) {
  if (textures[kind]) return textures[kind];
  const data = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    data.set(featherTexel((x + .5) / W * 2 - 1, (y + .5) / H, kind).map(n => Math.round(255 * clamp(n))), (y * W + x) * 4);
  }
  const map = new T.DataTexture(data, W, H, T.RGBAFormat);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  textures[kind] = map;
  return map;
}

// ต่อจาก bendable: ตัดขอบตามหน้ากาก ผสมสามสี แล้วเติมแสงในตัวขน
// uLight = ปลายเรืองแสง, แถบแสงวิ่งจากโคนไปปลาย, ขอบรับแสง, เวลา
// lift = ขนสว่างด้วยสีตัวเองเท่าไร ขนขาวที่หันหลังให้แดดในเกมจะได้ไม่กลายเป็นสีเทา
export function feathered(material, kind, [tip = 0, sweep = 0, rim = 0] = [], lift = 0) {
  const tint = {
    uFeather: { value: featherMask(kind) }, uGold: { value: new T.Color() }, uSpot: { value: new T.Color() },
    uGlow: { value: new T.Color() }, uLift: { value: lift }, uLight: { value: new T.Vector4(tip, sweep, rim, 0) },
  };
  const bend = material.onBeforeCompile;
  material.userData.feather = tint;
  material.customProgramCacheKey = () => 'wing-feather-4';
  material.onBeforeCompile = (shader, renderer) => {
    bend(shader, renderer);
    Object.assign(shader.uniforms, tint);
    shader.vertexShader = 'varying vec2 vFeather;\n' + shader.vertexShader
      .replace('vec3 transformed=wingP;', 'vec3 transformed=wingP;\nvFeather=uv;');
    shader.fragmentShader = `uniform sampler2D uFeather;
uniform vec3 uGold,uSpot,uGlow;
uniform vec4 uLight;
uniform float uLift;
varying vec2 vFeather;
` + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 plume=texture2D(uFeather,vFeather);
        if(plume.a<.38) discard;
        diffuseColor.rgb=mix(mix(diffuseColor.rgb*plume.r,uGold*(.72+.4*plume.r),plume.g),uSpot,plume.b);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // ฐานของ pow ต้องไม่ติดลบ: ขอบขนที่ลบรอยหยักได้ค่าเลยขอบ กลายเป็นค่าเสีย แล้วแสงฟุ้งในลานประลองดำทั้งจอ
        float wingRim=pow(saturate(1.-abs(dot(normal,normalize(vViewPosition)))),2.2);
        float wingSweep=pow(max(0.,sin(vFeather.y*2.4+vSpan*2.2-uLight.w*1.5)),14.);
        totalEmissiveRadiance+=diffuseColor.rgb*uLift+uGlow*plume.r*(uLight.x*pow(saturate(vFeather.y),2.6)+uLight.y*wingSweep*(.35+.65*vFeather.y)+uLight.z*wingRim);`);
  };
  return material;
}

// ---------- รูปทรง ----------
const sweepBack = (x) => .052 * x * x; // ปลายปีกลู่ไปข้างหลัง
// ขนหนึ่งเส้น: แผ่นโค้งสองแกน bend = โค้งในระนาบปีก · cup = ห่อข้ามความกว้าง · lift = โก่งออกจากปีก
export function vane(w, role, root, tip, width, { bend = .06, cup = .02, lift = 0, shade = 1, rows = 7 } = {}) {
  const span = [tip[0] - root[0], tip[1] - root[1]], len = Math.hypot(...span) || 1;
  const across = [-span[1] / len, span[0] / len];
  const position = [], uv = [], index = [], color = [];
  for (let row = 0; row <= rows; row++) {
    const t = row / rows, arc = Math.sin(t * Math.PI * .5) * (1 - t) * 1.9 * bend;
    for (let edge = 0; edge < 3; edge++) {
      const u = edge - 1, x = root[0] + span[0] * t + across[0] * (u * width + arc);
      position.push(x, root[1] + span[1] * t + across[1] * (u * width + arc),
        mix(root[2], tip[2], t) - sweepBack(x) + lift * Math.sin(t * Math.PI) - cup * u * u);
      uv.push(edge / 2, t);
      const tone = shade * (.66 + .34 * smooth(t / .6)); // โคนอยู่ใต้ขนชั้นบน จึงมืดกว่า
      color.push(tone, tone, tone);
    }
    if (row === rows) continue;
    const a = row * 3;
    for (const e of [0, 1]) index.push(a + e, a + e + 1, a + e + 4, a + e, a + e + 4, a + e + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  w.raw(role, geometry);
}

const curve = (points) => new T.CatmullRomCurve3(points.map(([x, y, z = 0]) => new T.Vector3(x, y, z)), false, 'centripetal');
const lerp2 = (a, b, k) => [mix(a.x, b.x, k), mix(a.y, b.y, k)];

// ปีกหนึ่งข้าง · bone = แนวกระดูกจากไหล่ถึงปลายมือ · tips = ปลายขนจากนอกสุดถึงโคน
// long = ขนยาวหลายชั้น · scales = ขนคลุมหน้าและหลัง เรียงจากชั้นไกลกระดูกเข้ามา ชั้นใกล้กระดูกทับชั้นไกล
export function buildWing(w, { bone, tips, long, scales, arm = .045, piping = 0, crowd = 1.25 }) {
  const arc = curve(bone), edge = curve(tips);
  const rootAt = (t) => arc.getPoint(1 - .95 * t ** crowd); // ขนนอกสุดแผ่จากปลายมือ ขนในเรียงตามท่อนแขน
  for (const [layer, { count, reach = 1, width, narrow = .25, role = 'cloth', bend = .10, z = 0, jag = 0 }] of long.entries()) {
    for (let i = 0; i < count; i++) {
      const t = (i + (layer % 2) * .5) / (count - 1 + (layer % 2)), root = rootAt(t);
      const k = reach * (1 - (i % 2 ? jag : 0)) * (.97 + .06 * hash(i, layer));
      const depth = z - .0036 * i;
      vane(w, role, [root.x, root.y, depth], [...lerp2(root, edge.getPoint(t), k), depth - .03], width * (1 - narrow * t),
        { bend: bend * (1 - .55 * t), lift: .03, shade: .90 + .10 * hash(i, layer + 2), rows: 8 });
    }
  }
  for (const face of [1, -1]) for (const [row, { count, from, to, size, role = 'shell', bend = .012 }] of scales.entries()) {
    for (let i = 0; i < count; i++) {
      const t = (i + (row % 2) * .5) / count, root = rootAt(t), end = edge.getPoint(t);
      const k = to * (.94 + .12 * hash(i, row));
      const z = face * (.052 + .013 * row);
      vane(w, role, [...lerp2(root, end, from), z + face * .010], [...lerp2(root, end, k), z - face * .004], size * (.90 + .20 * hash(i, row + 9)),
        { bend, cup: face * .014, lift: face * .016, shade: .84 + .16 * hash(i, row + 5), rows: 4 });
    }
  }
  const lead = (dz, dy = 0) => bone.map(([x, y, z = 0]) => [x, y + dy, z + dz - sweepBack(x)]);
  if (arm) w.rib('shell', lead(0), arm);
  if (piping) for (const face of [1, -1]) w.rib('trim', lead(face * .052, .022), piping);
  return (t) => { const p = arc.getPoint(t); return [p.x, p.y, p.z - sweepBack(p.x)]; };
}
