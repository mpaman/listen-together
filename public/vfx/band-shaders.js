// ลวดลายของแถบโค้งทุกแบบ · u = ตามยาว 0..1, v = ขวาง 0 ใน → 1 นอก · ห้ามใช้ pow() (เหตุผลใน quad-shaders.js)
import { COMPOSE } from './slots.js';

export const BAND_VERT = /* glsl */ `
attribute vec4 iPos; attribute vec4 iTurn; attribute vec4 iLife; attribute vec4 iForm; attribute vec4 iBody; attribute vec4 iCore; attribute vec4 iMore;
uniform float uTime;
varying vec2 vUv; varying vec4 vBody; varying vec4 vCore; varying vec4 vInfo; varying vec4 vAge;
vec3 spinBy(vec4 k, vec3 v) { return v + 2. * cross(k.xyz, cross(k.xyz, v) + k.w * v); }
void main() {
  float age = uTime - iPos.w, life = iLife.x;
  if (age < 0. || age >= life) { gl_Position = vec4(2., 2., 2., 1.); return; }
  float t = age / life;
  float u = position.x, v = position.y;
  float form = iLife.y;
  float ease = 1. - (1. - t) * (1. - t) * (1. - t);
  float r = mix(iForm.x, iForm.y, ease);
  float width = iForm.z, arc = iForm.w, h = iMore.x, taper = iMore.z, twist = iMore.w;
  float prof = mix(1., 1. - (2. * u - 1.) * (2. * u - 1.), taper);
  vec3 p; vec3 world;
  if (form < .5) {
    float a = (u - .5) * arc + twist * age;
    float rr = mix(r - width * prof, r, v);
    p = vec3(sin(a) * rr, h * v * (1. - t) * prof, cos(a) * rr);
    world = iPos.xyz + spinBy(iTurn, p);
  } else if (form < 1.5) {
    float a = (u - .5) * arc + twist * age;
    float rr = r + v * width;
    p = vec3(sin(a) * rr, h * v * prof, cos(a) * rr);
    world = iPos.xyz + spinBy(iTurn, p);
  } else if (form < 2.5) {
    world = iPos.xyz + spinBy(iTurn, vec3(0., 0., u * r));
    vec3 dir = spinBy(iTurn, vec3(0., 0., 1.));
    vec3 side = cross(dir, normalize(cameraPosition - world));
    world += side / max(length(side), 1e-3) * (v - .5) * width;
  } else {
    float a = u * arc + twist * age;
    float rr = mix(iForm.x, iForm.y, u);
    p = vec3(cos(a) * rr, sin(a) * rr, u * h + (v - .5) * width * prof);
    world = iPos.xyz + spinBy(iTurn, p);
  }
  vUv = vec2(iMore.y < 0. ? 1. - u : u, v);
  vBody = iBody; vCore = iCore;
  vInfo = vec4(t, iLife.z, iLife.w, abs(iMore.y));
  vAge = vec4(age, life - age, r * arc, max(h, width));
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
}
`;

export const BAND_FRAG = /* glsl */ `
uniform sampler2D uNoise;
varying vec2 vUv; varying vec4 vBody; varying vec4 vCore; varying vec4 vInfo; varying vec4 vAge;
${COMPOSE}
float wide(vec2 p) { return texture2D(uNoise, p).r; }
float fine(vec2 p) { return texture2D(uNoise, p).g; }
float hash(vec2 n) { return fract(sin(dot(n, vec2(91.345, 47.853))) * 47453.5453); }
float cut(float d) { float w = max(fwidth(d), 1e-4); return 1. - smoothstep(-w, w, d); }
void main() {
  float u = vUv.x, v = vUv.y, t = vInfo.x, seed = vInfo.z, sweep = vInfo.w;
  int style = int(vInfo.y + .5);
  float a = 0., c = 0., shade = 1.;
  float head = sweep > 0. ? clamp(vAge.x / sweep, 0., 1.) : 1.;
  float late = smoothstep(.3, 1., t);
  float prof = 1. - (2. * u - 1.) * (2. * u - 1.);
  float open = min(1., vAge.x * 9.), out01 = clamp(vAge.y * 8., 0., 1.);
  if (style == 0) { // ใบดาบ: ขอบนอกคมกริบ ด้านในแตกเป็นริ้วลม
    float streak = fine(vec2(u * .22 + seed, v * .55)) * .75 + wide(vec2(u * .1, v * .8 + seed)) * .25;
    float inner = mix(.18, 1.02, late) + (streak - .5) * 1.1 * (1. - v);
    a = cut(inner - v) * cut(u - head) * cut(late * 1.15 - .15 - u);
    shade = v > .72 ? 1. : .55 + .3 * step(.5, streak);
    c = cut(mix(.84, .97, t) - v) * cut(u - head) * cut(late * 1.1 - .05 - u) * step(.02, prof);
  } else if (style == 1) { // วงกระแทกพื้น: ขอบหยัก
    float jag = fine(vec2(u * 2.5 + seed, .3)) * .7;
    a = cut(mix(.1, .95, t) + jag * .7 - v) * cut(v - 1. + jag * .25);
    shade = v > .75 ? 1. : .6;
    c = cut(abs(v - .8 + jag * .3) - .07 * (1. - t)) * (1. - late);
  } else if (style == 2) { // ลม: เส้นบางหลายเส้นไหลไม่พร้อมกัน
    float lane = floor(v * 4.), f = abs(fract(v * 4.) - .5);
    float o = hash(vec2(lane, seed));
    float lead = clamp(head * 1.35 - o * .35, 0., 1.);
    a = cut(f - .34 * (1. - t * .8) * sqrt(max(prof, 0.))) * cut(u - lead) * cut(late * 1.3 - o * .3 - u);
    c = a * step(2.5, lane) ;
    shade = lane < 1. ? .55 : 1.;
  } else if (style == 3) { // เวท: เส้นคู่กับขีดบอกองศา
    float rim = min(abs(v - .92), abs(v - .3)) - .06;
    float tick = max(abs(v - .6) - .16, abs(fract(u * 36.) - .5) - .16);
    a = cut(min(rim, tick)) * cut(u - head) * out01;
    c = cut(rim + .03) * cut(u - head) * out01;
  } else if (style == 4) { // เงา: ใบมืดเส้นใยขาด แกนชมพูเส้นเดียว
    float fib = fine(vec2(u * .12 + seed, v * 1.6));
    float lens = abs(v - .55) * 2.;
    a = cut(lens - (1. - late) * (.55 + fib * .65)) * cut(u - head) * cut(late * 1.2 - .2 - u);
    shade = lens > .35 ? 0. : 1.;
    c = cut(lens - .16 * (1. - t)) * cut(u - head) * cut(late * 1.1 - .1 - u);
  } else if (style == 5) { // โล่ดาบ: แผ่นเหล็กสามพับ มีสันกลาง
    float p3 = abs(fract(u * 3.) - .5) * 2.;
    float top = .98 - p3 * .1, bot = .04 + (1. - abs(u - .5) * 2.) * -.02 + p3 * .16;
    float box = max(v - top, bot - v);
    float gap = p3 - .93;
    float edge = max(box, gap);
    float body = cut(edge) * cut(v - open);
    float line = cut(abs(edge + .05) - .022);
    a = body * mix(.42, .95, line) * out01;
    shade = mix(.75 + .25 * step(fract(u * 3.), .5), 1., line);
    c = max(line * .9, cut(abs(p3) - .05) * step(.2, v) * step(v, .82)) * body * out01;
  } else if (style == 6) { // โล่ค้อน: กำแพงหินก่อ
    vec2 q = vec2(u * 6., v * 4.);
    q.x += step(1., mod(q.y, 2.)) * .5;
    vec2 f = abs(fract(q) - .5);
    float hole = .43 + .04 * hash(floor(q));
    float d = max(f.x - hole, f.y - .4);
    float ragged = v - .82 - .2 * hash(vec2(floor(q.x), 7.));
    float rows = floor(q.y) / 4.;
    a = cut(max(d, ragged)) * step(rows, open) * .86 * out01;
    shade = .55 + .45 * hash(floor(q) + 3.);
    c = cut(abs(d - .035) - .03) * cut(ragged) * .55 * out01 * open;
  } else if (style == 7) { // โล่เวท: ช่องหกเหลี่ยมใต้วงสองชั้น
    vec2 q = vec2((u - .5) * 2.05, (v - .5) * 1.1);
    float r = length(q * vec2(.52, 1.)); // วงรีกว้างเต็มมุมที่กันได้
    vec2 g = q * 7.; g.x *= 1.1547; g.y += mod(floor(g.x), 2.) * .5;
    vec2 k = abs(fract(g) - .5);
    float hex = abs(max(k.x * 1.5 + k.y, k.y * 2.) - 1.);
    float disc = r - .54 * open;
    float rim = min(abs(r - .5 * open), abs(r - .43 * open)) - .012;
    a = max(cut(rim), cut(disc) * mix(.26, .7, cut(hex - .09))) * out01;
    c = max(cut(rim + .004), cut(hex - .03) * cut(disc) * .5) * out01;
  } else if (style == 8) { // โล่ธนู: ริ้วลมไหลขึ้นเฉียง
    float s = fract(u * 2. - v * 1.1 + vAge.x * .9 + seed);
    float w = .3 * (1. - (2. * v - 1.) * (2. * v - 1.));
    float n = fract(s * 5.);
    a = max(cut(abs(n - .5) - w), .16) * cut(abs(v - .5) - .49 * open * sqrt(max(prof, 0.))) * .85 * out01;
    shade = s < .5 ? .7 : 1.;
    c = cut(abs(n - .5) - w * .3) * cut(abs(v - .5) - .44 * open * sqrt(max(prof, 0.))) * out01;
  } else if (style == 9) { // โล่มีดคู่: รอยกรีดไขว้
    vec2 q = vec2((u - .5) * 2.05, v - .5);
    float d1 = abs(q.x * .55 + q.y) , d2 = abs(q.x * .55 - q.y);
    float len = 1. - abs(q.x) * 1.02;
    float w = .17 * max(len, 0.) * open;
    float d = min(d1, d2) - w;
    float small = min(abs(q.x * .55 + q.y - .26), abs(q.x * .55 - q.y - .26)) - w * .3;
    float back = cut(abs(q.y) - .47 * max(len, 0.) * open) * .3; // พื้นเงาบาง ๆ ให้เห็นขอบเขตที่กันได้
    a = max(cut(min(d, small)) * .92, back) * out01;
    shade = d < -w * .4 ? 1. : small < 0. ? .8 : .12;
    c = cut(d + w * .72) * out01;
  } else if (style == 10) { // หอกแสง: ปลายแหลม ริ้ววิ่งตามแนว
    float k = min(1., u / max(head, .02)); // ปลายแหลมอยู่ที่หัวเสมอ แม้ลำยังยืดไม่สุดตอนภาพค้าง
    float w = (k < .82 ? mix(.12, 1., k / .82) : (1. - k) / .18) * (1. - late);
    float y = abs(v - .5) * 2.;
    float str = fine(vec2(u * .35 - vAge.x * 2.2 + seed, v * .7));
    a = cut(y - w * (.6 + str * .5)) * cut(u - head);
    shade = y > w * .55 ? .5 : 1.;
    c = cut(y - w * .3) * cut(u - head);
  } else if (style == 11) { // กำแพงแรงระเบิด: ลิ้นแหลมพุ่งขึ้น
    float n = wide(vec2(u * 3. + seed, v * .18 - vAge.x * .5)) * .7 + fine(vec2(u * 5. + seed, .5)) * .5;
    float top = n * (1. - t * .55);
    a = cut(v - top) * cut(t * 1.2 - .1 - fine(vec2(u * 4., v * .6 + seed)));
    shade = v < top * .55 ? 1. : .5;
    c = cut(v - top * .3) * (1. - late);
  } else if (style == 12) { // กำแพงน้ำแข็ง: ยอดแหลมเหลี่ยมต่อกัน
    float k = u * 22., id = floor(k);
    float tri = 1. - abs(fract(k) - .5) * 2.;
    float top = (.35 + .65 * hash(vec2(id, seed))) * tri * open;
    a = cut(v - top) * .9 * (1. - late);
    shade = fract(k) > .5 ? .6 : 1.;
    c = cut(abs(v - top + .05) - .04) * (1. - late);
  } else { // แผ่นหนักของค้อน: ทึบ ขอบท้ายฉีก
    float n = fine(vec2(u * .8 + seed, v * .35));
    a = cut(mix(.05, 1., late) + (n - .5) * .5 - v) * cut(u - head) * cut(late * 1.2 - .2 - u);
    shade = v > .8 ? 1. : v > .45 ? .62 : .34;
    c = cut(abs(v - .9) - .06 * (1. - t)) * cut(u - head) * cut(late * 1.1 - .1 - u);
  }
  a *= vBody.a;
  c *= vBody.a * min(vCore.a, 1.);
  if (a + c < .004) discard;
  gl_FragColor = compose(vBody.rgb * mix(.22, 1., shade), a, vCore.rgb * max(1., vCore.a), c);
}
`;
