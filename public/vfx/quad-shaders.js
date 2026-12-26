// รูปทรงทั้งหมดของชิ้นแบน · ขอบคมทุกแบบ (ไม่ใช่วงเบลอ) เพราะตัวละครผิวเรียบ ขอบเบลอทำให้ดูเป็นหมอกคนละโลก
// ห้ามใช้ pow() ในไฟล์นี้: ฐานติดลบได้ค่าเสีย แล้ว bloom กระจายจนจอดำทั้งลาน (เคยเกิดจริง)
import { COMPOSE } from './slots.js';

export const QUAD_VERT = /* glsl */ `
attribute vec4 iPos; attribute vec4 iVel; attribute vec4 iSize; attribute vec4 iKind; attribute vec4 iBody; attribute vec4 iCore; attribute vec4 iMisc;
uniform float uTime;
varying vec2 vUv; varying vec4 vBody; varying vec4 vCore;
varying vec4 vInfo; // เวลา 0..1, รูปทรง, เลขสุ่ม, รูปแบบย่อย
varying vec2 vAge;  // อายุเป็นวินาที, เวลาที่เหลือ
void main() {
  float age = uTime - iPos.w;
  float life = iVel.w;
  if (age < 0. || age >= life) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float t = age / life;
  float drag = iMisc.y;
  float run = drag > .01 ? (1. - exp(-drag * age)) / drag : age;
  float face = iKind.y;
  vec3 at = iPos.xyz;
  if (face < 3.5) at += iVel.xyz * run;
  at.y -= .5 * iSize.w * age * age;
  if (iSize.w > 0.) at.y = max(at.y, .04); // เศษที่ตกถึงพื้นให้ค้างบนพื้น ไม่จมหาย
  float grow = 1. - (1. - t) * (1. - t);
  float size = mix(iSize.x, iSize.y, grow);
  float turn = iKind.z + iKind.w * age;
  vec2 p = position.xy;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float cs = cos(turn), sn = sin(turn);
  vec3 off;
  if (face < .5) {
    vec2 r = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
    // ใบไม้พลิกตัวกลางอากาศ เห็นทั้งหน้าและสัน
    if (abs(iKind.x - 3.) < .5) r = vec2(p.x * cos(age * 7. + iMisc.x * 6.) * cs - p.y * sn, p.x * cos(age * 7. + iMisc.x * 6.) * sn + p.y * cs);
    off = (right * r.x + up * r.y) * size;
  } else if (face < 1.5 || face > 3.5) {
    vec3 dir = iVel.xyz * (face < 1.5 ? exp(-drag * age) : 1.);
    if (face < 1.5) dir.y -= iSize.w * age;
    dir = normalize(dir + vec3(0., 1e-4, 0.));
    vec3 side = cross(dir, normalize(cameraPosition - at));
    side /= max(length(side), 1e-3);
    off = (side * p.x + dir * p.y * iSize.z) * size;
  } else if (face < 2.5) {
    float py = p.y * iSize.z; // rot = ry ของตัวละคร แกนยาวชี้ไปข้างหน้าพอดี
    off = vec3(p.x * cs + py * sn, 0., -p.x * sn + py * cs) * size;
  } else {
    vec3 fwdSide = vec3(cos(iKind.z), 0., -sin(iKind.z));
    float a = iKind.w; // แบบตั้งขวาง: ช่องหมุนใช้เป็นมุมเอียงคงที่
    vec2 r = vec2(p.x * cos(a) - p.y * iSize.z * sin(a), p.x * sin(a) + p.y * iSize.z * cos(a));
    off = (fwdSide * r.x + vec3(0., 1., 0.) * r.y) * size;
  }
  vUv = p;
  vBody = iBody; vCore = iCore;
  vInfo = vec4(t, iKind.x, iMisc.x, iMisc.w);
  vAge = vec2(age, life - age);
  if (iMisc.z > 0.) vBody.a *= clamp(age / iMisc.z, 0., 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + off, 1.);
}
`;

export const QUAD_FRAG = /* glsl */ `
uniform sampler2D uNoise; uniform float uTime;
varying vec2 vUv; varying vec4 vBody; varying vec4 vCore; varying vec4 vInfo; varying vec2 vAge;
#define TAU 6.2831853
${COMPOSE}
float wide(vec2 p) { return texture2D(uNoise, p).r; }
float fine(vec2 p) { return texture2D(uNoise, p).g; }
float hash(float n) { return fract(sin(n * 91.345 + 3.7) * 47453.5453); }
// ขอบคมที่เรียบทุกระยะกล้อง: d < 0 = ข้างใน
float cut(float d) { float w = max(fwidth(d), 1e-4); return 1. - smoothstep(-w, w, d); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }

void main() {
  float t = vInfo.x, seed = vInfo.z, vary = vInfo.w;
  int kind = int(vInfo.y + .5);
  vec2 p = vUv;
  float r = length(p);
  float a = 0., c = 0., shade = 1.;
  float left = 1. - t;
  if (kind == 0) { // ดาวสี่แฉกคม
    float d = sqrt(abs(p.x)) + sqrt(abs(p.y));
    a = cut(d - .98);
    c = cut(d - .62);
  } else if (kind == 1) { // เกล็ดแสงหัวแหลมหางยาว
    float w = p.y > .45 ? (1. - p.y) / .55 : (p.y + 1.) / 1.45;
    a = cut(abs(p.x) - w * .9);
    c = cut(abs(p.x) - w * .42) * step(-.55, p.y);
    a *= min(1., left * 3.); c *= min(1., left * 2.2);
  } else if (kind == 2) { // ควันสองโทน กัดหายจากข้างใน
    float n = wide(p * .16 + seed * 7.);
    float d = r + (n - .5) * .95 + (fine(p * .22 + seed * 3.) - .5) * .25;
    float eat = fine(p * .3 + seed * 5. + vec2(0., -t * .12));
    a = cut(d - .82) * cut(t * 1.25 - .12 - eat);
    shade = .55 + .45 * cut(.12 - (dot(p, vec2(-.35, .8)) + (n - .5) * 1.4));
    c = cut(d - .3) * vary;
  } else if (kind == 3) { // ใบไม้
    float w = .5 * (1. - p.y * p.y) * (1. - .4 * p.y);
    a = cut(abs(p.x) - w);
    shade = p.x > 0. ? 1. : .62;
    c = cut(abs(p.x) - .045) * step(abs(p.y), .8) * .8;
    a *= min(1., left * 4.); c *= min(1., left * 4.);
  } else if (kind == 4) { // รอยกรีดทรงเลนส์ วิ่งสุดเส้นใน 2 เฟรม
    float w = (1. - p.y * p.y) * mix(1., .04, t * t);
    float head = step(p.y, -1. + vAge.x * 60.);
    a = cut(abs(p.x) - w) * head;
    c = cut(abs(p.x) - w * .38) * head;
  } else if (kind == 5) { // พื้นยุบแตกเป็นแผ่น: ร่องดำลึก ขอบแผ่นรับแสง ร้อนเฉพาะก้นร่องตรงกลาง
    float grow = min(1., vAge.x * 10.);
    vec2 g = p * 3.3 + seed * 11. + (vec2(wide(p * .5 + seed), wide(p * .5 + seed + .4)) - .5) * 1.4;
    vec2 gi = floor(g), gf = fract(g);
    float d1 = 9., d2 = 9.; vec2 id = vec2(0.);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      vec2 h = vec2(hash(dot(gi + o, vec2(12.7, 31.1))), hash(dot(gi + o, vec2(26.9, 18.3)) + 4.));
      float dd = length(o + h - gf);
      if (dd < d1) { d2 = d1; d1 = dd; id = gi + o; } else if (dd < d2) d2 = dd;
    }
    float e = d2 - d1;
    float edge = grow * (.7 + .5 * wide(vec2(atan(p.y, p.x) * .5, seed)));
    float zone = cut(r - edge);
    float w = .03 + .17 * max(0., 1. - r * 1.15);
    float gap = cut(e - w);
    float tilt = hash(dot(id, vec2(7.3, 3.1))) - .5;
    a = zone * mix(.62 * (1. - r * .55), .96, gap) * min(1., left * 3.);
    shade = mix(.95 + tilt * .7 + (fine(p * .8 + seed) - .5) * .5, .1, gap);
    c = cut(e - w * .45) * zone * max(0., 1. - r * 1.5) * (1. - smoothstep(.05, .6, t)) * vary;
  } else if (kind == 6) { // วงเวท: เส้นลากตัวเองรอบวง
    float ang = atan(p.x, p.y) / TAU + .5;
    float draw = step(ang, vAge.x * 5.5);
    float line = min(abs(r - .95), abs(r - .8));
    float tick = max(abs(r - .875) - .035, abs(fract((ang + vAge.x * .06) * 24.) - .5) * r * TAU / 24. - .022);
    float turn = vAge.x * .7;
    mat2 m = mat2(cos(turn), -sin(turn), sin(turn), cos(turn));
    vec2 q = m * p;
    float d = 9.;
    if (vary < .5) { // ไฟ: สามเหลี่ยมซ้อนสองอัน
      for (int i = 0; i < 6; i++) {
        float k = float(i) * TAU / 6.;
        d = min(d, seg(q, .78 * vec2(cos(k), sin(k)), .78 * vec2(cos(k + TAU / 3.), sin(k + TAU / 3.))));
      }
      d = min(d, abs(r - .3));
    } else { // น้ำแข็ง: เกล็ดหิมะหกแฉก
      float k = mod(atan(q.y, q.x) + TAU / 12., TAU / 6.) - TAU / 12.;
      vec2 f = r * vec2(cos(k), abs(sin(k)));
      d = min(seg(f, vec2(0.), vec2(.76, 0.)), min(seg(f, vec2(.34, 0.), vec2(.48, .16)), seg(f, vec2(.54, 0.), vec2(.7, .17))));
    }
    float e = min(line - .014, min(tick, d - .016));
    float fade = min(1., vAge.y * 6.);
    a = max(cut(e - .012), .2 * cut(r - .95)) * draw * fade;
    shade = mix(.5, 1., cut(e - .012));
    c = cut(e + .004) * draw * fade;
  } else if (kind == 7) { // คราบบนพื้น
    float d = r + (wide(p * .2 + seed * 4.) - .5) * .8 + (fine(p * .3 + seed) - .5) * .25;
    float open = min(1., vAge.x * 10.);
    a = cut(d - .78 * open) * cut(t * 1.2 - .25 - fine(p * .35 + seed * 2.));
    shade = .6 + .4 * cut(d - .6 * open);
    c = cut(abs(d - .7 * open) - .05) * (1. - smoothstep(0., .5, t)) * vary;
  } else if (kind == 8) { // ประกายปะทะแฉกไม่เท่ากัน
    float n = 9. + floor(seed * 5.);
    float s = (atan(p.y, p.x) / TAU + .5) * n + seed * 3.;
    float tri = 1. - abs(fract(s) - .5) * 2.;
    float len = .5 + .5 * hash(mod(floor(s), n) + seed * 17.);
    float edge = mix(.3, len, tri * tri);
    float hole = smoothstep(.25, 1., t) * 1.05;
    a = cut(r - edge) * cut(hole - r);
    c = cut(r - edge * .62) * cut(hole * 1.15 - r);
  } else if (kind == 9) { // เปลวไฟทรงหยด
    float n = wide(vec2(p.x * .25 + seed * 3., p.y * .2 - vAge.x * .9 + seed));
    float x = p.x + (n - .5) * .7 * (p.y + 1.) * .5;
    float w = (p.y < -.35 ? sqrt(max(0., 1. - (p.y + .35) * (p.y + .35) / .42)) : (1. - p.y) / 1.35) * .62;
    float eat = cut(t * 1.15 - .1 - fine(p * .28 + vec2(seed, -vAge.x)));
    a = cut(abs(x) - w) * eat;
    shade = .55 + .45 * cut(abs(x) - w * .75);
    c = cut(abs(x) - w * .46) * step(p.y, .35) * eat * (1. - t);
  } else if (kind == 10) { // ฟอง
    a = max(cut(abs(r - .82) - .14), .35 * cut(r - .82));
    c = cut(length(p - vec2(-.35, .4)) - .16);
  } else if (kind == 11) { // เกล็ดน้ำแข็งหกแฉก
    float k = mod(atan(p.y, p.x), TAU / 6.) - TAU / 12.;
    vec2 f = r * vec2(cos(k), abs(sin(k)));
    float d = min(f.y - .1 * (1. - f.x), abs(f.x - .55) - .07 + max(0., f.y - .25));
    a = cut(max(d, r - .95)) * min(1., left * 4.);
    c = cut(max(f.y - .045, r - .8)) * min(1., left * 4.);
  } else if (kind == 12) { // แสงจาง ๆ บนพื้น ใช้บอกพื้นที่เท่านั้น
    a = max(0., 1. - r) * min(1., vAge.y * 5.);
  } else if (kind == 14) { // ลูกพลังเวท: ผิวม้วนเป็นริ้ว แกนร้อน
    float n = wide(vec2(p.x * .22 + vAge.x * .5, p.y * .22 - vAge.x * .35 + seed));
    float f = fine(vec2(atan(p.y, p.x) / TAU + vAge.x * .4, r * .4 - vAge.x * .8));
    a = cut(r - .74 - (f - .5) * .42);
    shade = cut(r - .52 - (n - .5) * .5) * .5 + .5;
    c = cut(r - .3 - (n - .5) * .5);
  } else { // หัวลูกศรลม
    float d = abs(p.y + abs(p.x) * 1.1 - .35) - .2 * (1. - abs(p.x));
    a = cut(max(d, abs(p.x) - .95)) * min(1., left * 3.);
    c = cut(max(d + .1, abs(p.x) - .7)) * min(1., left * 3.);
  }
  a *= vBody.a;
  c *= vBody.a * min(vCore.a, 1.);
  if (a + c < .004) discard;
  gl_FragColor = compose(vBody.rgb * mix(.25, 1., shade), a, vCore.rgb * max(1., vCore.a), c);
}
`;
