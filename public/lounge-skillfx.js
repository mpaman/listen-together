// ชิ้นส่วนเอฟเฟกต์สกิลในลานประลอง (แค่ภาพ ไม่เกี่ยวกับการตัดสินโดน)
// ท่าไหนใช้ชิ้นไหนตอนไหน อยู่ที่ lounge-skillshow.js · ไฟล์นี้มีแค่ "วัตถุดิบ"
// ทำด้วย shader ทั้งหมด ไม่มีไฟล์รูป · shader คอมไพล์ล่วงหน้าใน warm() ตอนเข้าลาน (ไม่งั้นกดสกิลครั้งแรกภาพกระตุก)
// ห้ามเพิ่มไฟ (Light) ตอนออกท่า: จำนวนไฟเปลี่ยน = three คอมไพล์วัสดุทั้งฉากใหม่ กระตุกแรง → ใช้แสงบวกสี (additive) แทน
import * as THREE from 'three';

const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.3) * 0.3 + vnoise(p * 4.3 + 3.1) * 0.15; }
// ระยะถึงเส้นแบ่งช่อง (ไว้ทำรอยแตก/ผลึก)
float cracks(vec2 p) {
  vec2 n = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = vec2(h21(n + g), h21(n + g + 17.7));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1;
}
`;
const VERT = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

// ทุกชิ้นใช้ uniform ชุดเดียวกัน: uK = อายุ 0..1 · uT = เวลา (วิ) · uC/uC2 = สี · uSeed = สุ่มต่อชิ้น
// ฐานของ pow ต้องไม่ติดลบ ไม่งั้นได้ค่าเสีย แล้วแสงฟุ้งในลานประลองดำทั้งจอ
const FRAGS = {
  // รอยฟัน: u = ตามแนวกวาด · v = ในถึงขอบคม · หัวคมขาว หางเป็นเส้นลมจางไป
  slash: `
    float head = (1.0 - pow(max(0.0, 1.0 - uK), 2.6)) * 1.95;
    float behind = head - vUv.x;
    float tail = smoothstep(0.0, 0.05, behind) * (1.0 - smoothstep(0.35, 1.0, behind));
    float streak = fbm(vec2(vUv.x * 3.0 - uT * 2.0, vUv.y * 14.0 + uSeed * 9.0));
    float edge = pow(max(0.0, vUv.y), 3.0) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
    float body = smoothstep(0.0, 0.55, vUv.y) * (0.35 + 0.65 * smoothstep(0.35, 0.75, streak)) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
    float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x));
    float a = tail * ends * (body * 0.6 + edge * 1.1);
    col = mix(uC, vec3(1.0), clamp(edge * 0.75 + (1.0 - smoothstep(0.0, 0.15, behind)) * 0.35, 0.0, 1.0));
    alpha = a * (1.0 - smoothstep(0.55, 1.0, uK));`,
  // ลำแทง: u = ข้าง · v = โคนถึงปลาย
  beam: `
    float x = abs(vUv.x - 0.5) * 2.0;
    float taper = mix(1.0, 0.15, pow(max(0.0, vUv.y), 2.0));
    float core = 1.0 - smoothstep(0.0, 0.22 * taper, x);
    float glow = 1.0 - smoothstep(0.0, taper, x);
    float flow = 0.45 + 0.75 * fbm(vec2(vUv.x * 5.0, vUv.y * 5.0 - uT * 9.0 + uSeed * 5.0));
    float reach = smoothstep(0.0, 0.1, uK * 4.0 - vUv.y) * smoothstep(0.0, 0.18, vUv.y);
    float gone = smoothstep(uK * 1.5 - 0.6, uK * 1.5 - 0.2, vUv.y);
    col = mix(uC, vec3(1.0), core);
    alpha = (core + glow * glow * flow * 0.8) * reach * gone * (1.0 - smoothstep(0.6, 1.0, uK));`,
  // กำแพงคลื่นกระแทกตั้งจากพื้น: v = ล่างขึ้นบน
  wall: `
    float n = fbm(vec2(vUv.x * 18.0 + uSeed * 7.0, vUv.y * 2.0 - uT * 2.5));
    float a = (1.0 - vUv.y) * smoothstep(0.1 + vUv.y * 0.5, 0.75, n + 0.25 * (1.0 - vUv.y));
    col = mix(uC, uC2, smoothstep(0.0, 0.5, 1.0 - vUv.y));
    alpha = a * pow(max(0.0, 1.0 - uK), 1.4);`,
  // โดมพลัง: ขอบสว่าง กลางใส
  dome: `
    float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 2.2);
    float n = fbm(vUv * vec2(14.0, 8.0) + uT * vec2(0.6, 1.2) + uSeed * 5.0);
    col = mix(uC, vec3(1.0), rim * 0.5);
    alpha = rim * (0.5 + n * 0.9) * pow(max(0.0, 1.0 - uK), 1.2);`,
  // เกราะรับ: ลายรังผึ้งวิ่งเป็นคลื่น
  shield: `
    float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 2.0);
    float c = cracks(vUv * vec2(16.0, 9.0));
    float line = 1.0 - smoothstep(0.02, 0.1, c);
    float sweep = smoothstep(0.25, 0.0, abs(fract(vUv.y * 1.2 - uT * 1.3) - 0.5));
    col = mix(uC, vec3(1.0), line * sweep);
    alpha = (rim * 0.75 + line * (0.16 + sweep * 0.55)) * smoothstep(0.0, 0.12, uK) * (1.0 - smoothstep(0.8, 1.0, uK));`,
  // แสงวาบหันหาจอ: แกนขาว + แฉก
  flare: `
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float ang = atan(p.y, p.x);
    float rays = pow(abs(cos(ang * 2.0 + uSeed * 6.28)), 24.0) + 0.5 * pow(abs(cos(ang * 3.0 + uSeed * 3.0)), 40.0);
    float core = exp(-r * r * 22.0);
    float a = core * 1.4 + exp(-r * 5.0) * 0.6 + rays * exp(-r * 3.6) * 0.8;
    col = mix(uC, vec3(1.0), clamp(core * 1.6, 0.0, 1.0));
    alpha = a * (1.0 - smoothstep(0.7, 1.0, r)) * pow(max(0.0, 1.0 - uK), 1.6);`,
  // วงแหวนคลื่นบนพื้น/กลางอากาศ
  ring: `
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float w = mix(0.28, 0.05, uK);
    float n = fbm(vec2(atan(p.y, p.x) * 3.0 + uSeed * 6.0, r * 4.0 - uT * 2.0));
    float a = smoothstep(1.0 - w, 0.96, r) * (1.0 - smoothstep(0.96, 1.0, r));
    col = mix(uC, vec3(1.0), smoothstep(0.85, 0.97, r) * 0.6);
    alpha = a * (0.55 + n * 0.8) * (1.0 - uK);`,
  // วงเวท: วงซ้อน + อักขระ + รูปดาว หมุนสวนกัน
  rune: `
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float ang = atan(p.y, p.x);
    float px = fwidth(r) * 1.2;
    #define LINE(d, w) (1.0 - smoothstep(w, w + px, abs(d)))
    float a = LINE(r - 0.95, 0.018) + LINE(r - 0.72, 0.012) + LINE(r - 0.34, 0.014);
    float band = step(0.75, r) * step(r, 0.92);
    vec2 cell = vec2(floor((ang + uT * 0.7) * 24.0 / 6.2832), floor((r - 0.75) * 24.0));
    vec2 cf = vec2(fract((ang + uT * 0.7) * 24.0 / 6.2832), fract((r - 0.75) * 24.0));
    a += band * step(0.5, h21(cell + 3.0)) * step(0.2, cf.x) * step(cf.x, 0.75) * 0.8;
    float an = ang - uT * 0.9;
    for (int i = 0; i < 2; i++) {
      float k = 2.0943951;
      float t = mod(an + float(i) * 1.0472, k) - k * 0.5;
      a += LINE(r * cos(t) - 0.36, 0.012) * step(r, 0.73);
    }
    float fill = exp(-r * 2.2) * 0.35;
    float draw = smoothstep(0.0, 0.05, uK * 3.2 - fract(ang / 6.2832 + 0.5));
    col = mix(uC, vec3(1.0), 0.25);
    alpha = (clamp(a, 0.0, 1.2) * draw + fill) * step(r, 1.0) * (1.0 - smoothstep(0.72, 1.0, uK));`,
  // พื้นแตก: ร่องดำ + แสงร้อนในร่องที่เย็นลงเอง (ไม่ใช่ additive เพราะต้องมืดได้)
  crack: `
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float ang = atan(p.y, p.x);
    vec2 q = vec2(ang * 1.9 + fbm(p * 5.0 + uSeed * 9.0) * 0.8, r * 2.0 + uSeed * 4.0);
    float c = min(cracks(vec2(cos(ang), sin(ang)) * (1.6 + r) + p * 1.6 + uSeed * 5.0), abs(fract(q.x) - 0.5) * 0.55 + r * 0.03);
    float w = mix(0.2, 0.05, r);
    float line = 1.0 - smoothstep(w * 0.5, w, c);
    float reach = 1.0 - smoothstep(0.6, 1.0, r + fbm(p * 4.0 + uSeed) * 0.35 - 0.15);
    float open = smoothstep(0.0, 0.06, uK);
    float heat = pow(max(0.0, 1.0 - uK), 1.3);
    float inner = 1.0 - smoothstep(0.0, w * 0.6, c);
    col = mix(vec3(0.03, 0.025, 0.03), mix(uC, vec3(1.0, 0.95, 0.8), inner * heat), inner * heat * (1.0 - r * 0.35));
    alpha = max(line, (1.0 - smoothstep(0.0, 0.35, r)) * 0.5) * reach * open * (1.0 - smoothstep(0.65, 1.0, uK)) * 0.92;`,
  // พื้นไหม้: ดำกลาง ขอบถ่านแดง
  scorch: `
    vec2 p = (vUv - 0.5) * 2.0;
    float n = fbm(p * 3.5 + uSeed * 9.0);
    float r = length(p) + (n - 0.5) * 0.55;
    float ember = smoothstep(0.55, 0.72, r) * (1.0 - smoothstep(0.72, 0.9, r)) * smoothstep(0.45, 0.7, fbm(p * 9.0 + uT * 0.4));
    float heat = 1.0 - smoothstep(0.1, 0.75, uK);
    col = mix(vec3(0.025, 0.02, 0.02), uC, ember * heat);
    alpha = (1.0 - smoothstep(0.55, 0.95, r)) * 0.8 * (1.0 - smoothstep(0.6, 1.0, uK)) + ember * heat * 0.6;`,
  // พื้นน้ำแข็ง: แผ่นฟ้าใส + ลายผลึกขาว
  frost: `
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float ang = atan(p.y, p.x);
    float n = fbm(p * 4.0 + uSeed * 9.0);
    float c = cracks(p * 4.5 + uSeed * 3.0);
    float feather = 1.0 - smoothstep(0.0, 0.09, abs(fract(ang * 1.9099 + n * 0.35) - 0.5) * r);
    float reach = 1.0 - smoothstep(0.75, 1.0, r + (n - 0.5) * 0.5);
    float grow = smoothstep(0.0, 0.12, uK - r * 0.1);
    float white = max(1.0 - smoothstep(0.0, 0.1, c), feather * 0.7);
    col = mix(uC, vec3(0.95, 1.0, 1.0), white * 0.85 + n * 0.15);
    alpha = (0.4 + white * 0.5) * reach * grow * (1.0 - smoothstep(0.7, 1.0, uK));`,
  // ลูกไฟ: เปลวไหลบนทรงกลม
  flame: `
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float n = fbm(vUv * vec2(7.0, 5.0) + vec2(uT * 0.5, -uT * 3.2) + uSeed * 6.0);
    float hot = smoothstep(0.25, 0.95, facing * 0.75 + n * 0.5);
    col = mix(uC * 0.8, mix(uC2, vec3(1.0, 0.97, 0.85), smoothstep(0.75, 1.1, hot)), hot * hot);
    alpha = smoothstep(0.1, 0.55, facing + n * 0.55 - 0.2);`,
};
const NORMAL_BLEND = new Set(['crack', 'scorch', 'frost']);

function shaderMat(kind, hex, hex2 = 0xffffff) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uK: { value: 0 }, uT: { value: 0 }, uSeed: { value: Math.random() }, uGain: { value: 1 },
      uC: { value: new THREE.Color(hex) }, uC2: { value: new THREE.Color(hex2) },
    },
    vertexShader: VERT,
    fragmentShader: `
      uniform float uK, uT, uSeed, uGain;
      uniform vec3 uC, uC2;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      ${NOISE}
      void main() {
        vec3 col = uC;
        float alpha = 1.0;
        ${FRAGS[kind]}
        alpha = clamp(alpha * uGain, 0.0, 1.0);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: NORMAL_BLEND.has(kind) ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
}

// เสี้ยวรอยฟันรอบแกน y (หน้า = +z) · u ตามมุม · v จากในถึงขอบคม · ขอบในยกขึ้นนิดให้ดูเป็นใบมีดโค้ง
function slashGeo(r0, r1, arc, segs = 40) {
  const pos = [];
  const uv = [];
  const idx = [];
  const rows = 4;
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const a = (u - 0.5) * arc;
    for (let j = 0; j <= rows; j += 1) {
      const v = j / rows;
      const r = r0 + (r1 - r0) * v;
      pos.push(Math.sin(a) * r, (1 - v) * 0.5 - 0.12 + Math.sin(u * Math.PI) * 0.12, Math.cos(a) * r);
      uv.push(u, v);
      if (i === segs || j === rows) continue;
      const n = i * (rows + 1) + j;
      idx.push(n, n + 1, n + rows + 1, n + 1, n + rows + 2, n + rows + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------- อนุภาคนุ่ม (ควัน / เปลว / ละออง) ----------
// จุดหันหาจอเอง ขอบฟุ้งด้วย noise · 2 ชุด: แสง (บวกสี) กับควัน (ทึบ) · จำนวนคงที่ ไม่สร้างใหม่ระหว่างสู้
function softPool(scene, count, additive) {
  const geo = new THREE.BufferGeometry();
  const buf = {
    position: new Float32Array(count * 3), aColor: new Float32Array(count * 3),
    aData: new Float32Array(count * 3), // ขนาด, ความทึบ, สุ่ม
  };
  for (const [name, arr] of Object.entries(buf)) geo.setAttribute(name, new THREE.BufferAttribute(arr, 3).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uH: { value: 600 } },
    vertexShader: `
      attribute vec3 aColor;
      attribute vec3 aData;
      uniform float uH;
      varying vec3 vC;
      varying vec2 vD;
      void main() {
        vC = aColor;
        vD = aData.yz;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aData.y <= 0.0 ? 0.0 : min(400.0, aData.x * projectionMatrix[1][1] * uH * 0.5 / -mv.z);
      }`,
    fragmentShader: `
      varying vec3 vC;
      varying vec2 vD;
      ${NOISE}
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float s = sin(vD.y * 40.0), c = cos(vD.y * 40.0);
        vec2 q = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
        float n = fbm(q * 4.0 + vD.y * 50.0);
        float a = 1.0 - smoothstep(0.15, 1.0, length(p) * 2.0 + (n - 0.5) * ${additive ? '0.5' : '0.9'});
        ${additive ? '' : 'vec3 shade = vC * (0.72 + 0.4 * (0.5 - gl_PointCoord.y) + n * 0.25);'}
        gl_FragColor = vec4(${additive ? 'vC * (0.7 + a * 0.6)' : 'shade'}, a * vD.x);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = additive ? 6 : 5;
  const size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    const target = renderer.getRenderTarget();
    mat.uniforms.uH.value = target ? target.height : renderer.getDrawingBufferSize(size).y;
  };
  scene.add(points);

  const parts = Array.from({ length: count }, () => ({ alive: false }));
  const c = new THREE.Color();
  let next = 0;
  let live = 0;
  function emit(p) {
    const i = next;
    next = (next + 1) % count;
    if (!parts[i].alive) live += 1;
    parts[i] = { alive: true, age: 0, g: 0, drag: 2, fade: 1, ...p, c0: new THREE.Color(p.hex), c1: new THREE.Color(p.hex2 ?? p.hex) };
    buf.aData[i * 3 + 2] = Math.random();
  }
  function update(dt) {
    if (!live) {
      points.visible = false;
      return;
    }
    points.visible = true;
    for (let i = 0; i < count; i += 1) {
      const p = parts[i];
      if (!p.alive) continue;
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.alive = false;
        live -= 1;
        buf.aData[i * 3 + 1] = 0;
        continue;
      }
      const drag = Math.exp(-dt * p.drag);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * drag - p.g * dt;
      p.x += p.vx * dt;
      p.y = Math.max(p.floor ?? -9, p.y + p.vy * dt);
      p.z += p.vz * dt;
      buf.position.set([p.x, p.y, p.z], i * 3);
      c.copy(p.c0).lerp(p.c1, k).toArray(buf.aColor, i * 3);
      buf.aData[i * 3] = p.s0 + (p.s1 - p.s0) * (1 - (1 - k) ** 2);
      buf.aData[i * 3 + 1] = p.fade * Math.min(1, p.age * 14) * (1 - k * k);
    }
    for (const name of Object.keys(buf)) geo.attributes[name].needsUpdate = true;
  }
  function clear() {
    for (const p of parts) p.alive = false;
    buf.aData.fill(0);
    live = 0;
    points.visible = false;
  }
  return { emit, update, clear };
}

// lite = เครื่องที่ใช้ CPU วาด: ลดอนุภาคเหลือหนึ่งในสาม ไม่ใช้โดม/กำแพงคลื่น (คิดต่อพิกเซลหนัก)
// calm = ผู้ใช้ขอลดการเคลื่อนไหว: แสงวาบจางลงมาก
export function createSkillFx(scene, { lite = false, calm = () => false } = {}) {
  const glow = softPool(scene, lite ? 90 : 420, true);
  const smoke = softPool(scene, lite ? 50 : 220, false);
  const live = [];
  const follow = new THREE.Vector3();
  const UNIT = {
    plane: new THREE.PlaneGeometry(1, 1),
    disc: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    dome: new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    sphere: new THREE.SphereGeometry(1, 28, 18),
    wall: new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0),
    ice: new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0),
    rock: new THREE.DodecahedronGeometry(0.5, 0).scale(1, 1.5, 1).translate(0, 0.35, 0),
  };
  const shared = new Set(Object.values(UNIT));
  const ICE = new THREE.MeshPhongMaterial({ color: 0xbfeaff, emissive: 0x2a7fb8, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.86, flatShading: true });
  const ROCK = new THREE.MeshLambertMaterial({ color: 0x8a8078, flatShading: true });

  // เพิ่มชิ้นเข้าฉาก: step(k, age) ทุกเฟรม (k = 0..1) จบอายุแล้วเก็บเอง · at = entry ที่ต้องเกาะตาม
  function add(obj, life, step, { at = null, dy = 0, delay = 0, hold = null } = {}) {
    obj.traverse((o) => { o.frustumCulled = false; });
    obj.visible = delay <= 0;
    scene.add(obj);
    const it = { obj, life, step, at, dy, hold, age: -delay };
    live.push(it);
    step?.(0, 0);
    return it;
  }
  function drop(it) {
    scene.remove(it.obj);
    it.obj.traverse((o) => {
      if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose();
      if (o.material?.isShaderMaterial) o.material.dispose();
      o.isInstancedMesh && o.dispose();
    });
  }
  function stop(it) {
    const i = live.indexOf(it);
    if (i < 0) return;
    live.splice(i, 1);
    drop(it);
  }
  const mesh = (geo, kind, hex, hex2) => new THREE.Mesh(geo, shaderMat(kind, hex, hex2));
  const mark = (m, order) => { m.renderOrder = order; return m; };

  // ---------- ชิ้นส่วน ----------
  // รอยฟันโค้ง · tilt = เอียงแนวฟัน (เรเดียน) · flip = กวาดสวนทาง
  function slash(x, y, z, ry, { range = 2, arc = 1.4, hex = 0xeaf4ff, life = 0.32, tilt = 0, flip = false, gain = 1, at = null, dy = 0 } = {}) {
    const m = mesh(slashGeo(range * 0.42, range * 1.05, arc), 'slash', hex);
    const g = new THREE.Group();
    g.add(m);
    if (flip) m.scale.x = -1;
    m.rotation.z = tilt;
    g.position.set(x, y, z);
    g.rotation.y = ry;
    m.material.uniforms.uGain.value = gain;
    return add(g, life, (k) => g.scale.setScalar(0.94 + 0.1 * k), { at, dy });
  }
  // ลำแทงไปข้างหน้า (แผ่นไขว้กัน 2 แผ่น มองมุมไหนก็เห็น)
  function beam(x, y, z, ry, len, { hex = 0x8fd3ff, width = 0.5, life = 0.34 } = {}) {
    const g = new THREE.Group();
    for (const roll of [0, Math.PI / 2]) {
      const m = mesh(UNIT.plane, 'beam', hex);
      m.scale.set(width, len, 1);
      m.position.z = len / 2;
      // แผ่นนอนตามแกน z แล้วหมุนรอบแกนตัวเอง
      m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
      g.add(m);
    }
    g.position.set(x, y, z);
    g.rotation.y = ry;
    return add(g, life, null);
  }
  // วงคลื่น · แบน (พื้น) หรือตั้งขวางทิศ ry (เจาะอากาศ)
  function wave(x, y, z, { hex = 0xffffff, radius = 2, life = 0.45, ry = null, delay = 0, gain = 1 } = {}) {
    const m = mesh(UNIT.disc, 'ring', hex);
    m.position.set(x, y, z);
    if (ry !== null) {
      m.rotation.y = ry;
      m.rotateX(Math.PI / 2);
    }
    m.material.uniforms.uGain.value = gain;
    return add(mark(m, 4), life, (k) => m.scale.setScalar(0.15 + (radius - 0.15) * (1 - (1 - k) ** 3)), { delay });
  }
  function wall(x, y, z, { hex = 0xffffff, hex2 = 0xffffff, radius = 2.5, height = 0.9, life = 0.5 } = {}) {
    if (lite || !detail.glowFx) return null;
    const m = mesh(UNIT.wall, 'wall', hex, hex2);
    m.position.set(x, y, z);
    return add(m, life, (k) => {
      const e = 1 - (1 - k) ** 3;
      m.scale.set(0.3 + radius * e, height * (0.5 + 0.5 * Math.sin(Math.min(1, k * 1.3) * Math.PI)), 0.3 + radius * e);
    });
  }
  function dome(x, y, z, { hex = 0xffffff, radius = 2, life = 0.4 } = {}) {
    if (lite || !detail.glowFx) return null;
    const m = mesh(UNIT.dome, 'dome', hex);
    m.position.set(x, y, z);
    return add(m, life, (k) => m.scale.setScalar(0.3 + radius * (1 - (1 - k) ** 3)));
  }
  function flare(x, y, z, { hex = 0xffffff, size = 2, life = 0.22, gain = 1 } = {}) {
    const m = mesh(UNIT.plane, 'flare', hex);
    m.position.set(x, y, z);
    m.onBeforeRender = (_r, _s, camera) => { m.quaternion.copy(camera.quaternion); m.updateMatrixWorld(); m.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, m.matrixWorld); };
    m.material.uniforms.uGain.value = gain * (calm() ? 0.25 : 1);
    return add(mark(m, 7), life, (k) => m.scale.setScalar(size * (0.6 + 0.6 * (1 - (1 - k) ** 2))));
  }
  function shield(entry, { hex = 0xeaf4ff, radius = 1.15, life = 0.4 } = {}) {
    const m = mesh(UNIT.sphere, 'shield', hex);
    return add(m, life, (k) => m.scale.setScalar(radius * (0.82 + 0.18 * Math.min(1, k * 6))), { at: entry, dy: 0.95 });
  }
  // รอยบนพื้น: crack / scorch / frost / rune · at = เกาะตามตัว (วงเวทใต้เท้า)
  let layer = 0;
  function decal(kind, x, z, { y = 0.03, hex = 0xffffff, radius = 1.5, life = 3, at = null, gain = 1, hold = null } = {}) {
    const m = mesh(UNIT.disc, kind, hex);
    layer = (layer + 1) % 12; // รอยซ้อนกันหลายวง: ยกสูงต่างกันนิดเดียว กันกะพริบแย่งกัน
    m.position.set(x, y + layer * 0.0015, z);
    m.scale.setScalar(radius);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.material.uniforms.uGain.value = gain;
    return add(mark(m, kind === 'rune' ? 3 : 2), life, null, { at, dy: y, hold });
  }
  // แท่งพุ่งจากพื้น (น้ำแข็ง/หิน): โผล่เร็วเด้งเกินนิด ค้าง แล้วจม
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const e4 = new THREE.Euler();
  const p4 = new THREE.Vector3();
  const s4 = new THREE.Vector3();
  function spikes(kind, list, { life = 1.1, hold = 0.55 } = {}) {
    const m = new THREE.InstancedMesh(kind === 'ice' ? UNIT.ice : UNIT.rock, kind === 'ice' ? ICE : ROCK, list.length);
    m.castShadow = kind === 'rock' && !lite;
    return add(m, life, (k) => {
      list.forEach((s, i) => {
        const t = Math.max(0, k * life - (s.delay ?? 0)) / life;
        const up = Math.min(1, t / 0.1);
        const pop = t <= 0 ? 0 : up < 1 ? up * 1.18 : 1.18 - 0.18 * Math.min(1, (t - 0.1) / 0.08);
        const sink = Math.max(0, (k - hold) / (1 - hold));
        const h = s.h * pop * (1 - sink * sink);
        q4.setFromEuler(e4.set(Math.cos(s.a) * s.lean, s.spin, -Math.sin(s.a) * s.lean, 'XYZ'));
        m.setMatrixAt(i, m4.compose(p4.set(s.x, s.y - sink * 0.2, s.z), q4, s4.set(s.w, Math.max(0.001, h), s.w)));
      });
      m.instanceMatrix.needsUpdate = true;
    });
  }

  // ---------- อนุภาค ----------
  let detail = { fx: 1, glowFx: true };
  // เครื่อง CPU วาดกับคุณภาพต่ำ: อนุภาคน้อยลง ไม่มีโดม/กำแพงแสง · รอยฟัน วงเตือน และคลื่นยังอยู่ครบ ให้อ่านท่าได้เท่าเดิม
  const count = (n) => Math.ceil(n * (lite ? 1 / 3 : detail.fx));
  // กระจายรอบจุด · dir = ดันไปทิศหนึ่ง · ringR = เกิดตามขอบวงแล้วพุ่งออก
  function burst(pool, x, y, z, { n = 10, speed = 3, up = 1, size = [0.3, 0.9], life = 0.6, hex = 0xffffff, hex2, drag = 4, g = 0, fade = 1, dir = null, push = 0, ringR = 0, jitter = 0.15, floor } = {}) {
    for (let i = 0; i < count(n); i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.35 + Math.random() * 0.65);
      pool.emit({
        x: x + Math.cos(a) * ringR + (Math.random() - 0.5) * jitter, y: y + (Math.random() - 0.5) * jitter, z: z + Math.sin(a) * ringR + (Math.random() - 0.5) * jitter,
        vx: Math.cos(a) * s + (dir ? dir.x * push : 0), vy: up * (0.3 + Math.random() * 0.9), vz: Math.sin(a) * s + (dir ? dir.z * push : 0),
        s0: size[0] * (0.7 + Math.random() * 0.6), s1: size[1] * (0.7 + Math.random() * 0.6),
        life: life * (0.6 + Math.random() * 0.7), hex, hex2, drag, g, fade, floor,
      });
    }
  }
  const fire = (x, y, z, o) => burst(glow, x, y, z, { hex: 0xffd27a, hex2: 0xc2280c, g: -1.5, ...o });
  const embers = (x, y, z, o) => burst(glow, x, y, z, { size: [0.14, 0.03], drag: 1.6, g: 3.5, life: 0.9, floor: 0.03, ...o });
  const fog = (x, y, z, o) => burst(smoke, x, y, z, { fade: 0.55, g: -0.3, ...o });
  // ดูดเข้าหาตัว (ตอนสะสมพลัง)
  function gather(x, y, z, { n = 6, radius = 1.6, hex = 0xffffff, life = 0.45, size = 0.16 } = {}) {
    for (let i = 0; i < count(n); i += 1) {
      const a = Math.random() * Math.PI * 2;
      const h = Math.random() * 1.6 - 0.5;
      const r = radius * (0.6 + Math.random() * 0.4);
      glow.emit({ x: x + Math.cos(a) * r, y: y + h, z: z + Math.sin(a) * r, vx: (-Math.cos(a) * r) / life, vy: -h / life, vz: (-Math.sin(a) * r) / life, s0: size, s1: size * 0.3, life, hex, drag: 0.2 });
    }
  }

  // ลูกไฟ (ใช้เป็นตัวลูกยิง): แกนขาว + เปลวหมุน + วงแสง · คืนกลุ่มที่มี userData.mats ให้ป้อนเวลา
  function flameOrb(hex = 0xff5a1f, hex2 = 0xffc861) {
    const g = new THREE.Group();
    const inner = mesh(UNIT.sphere, 'flame', hex, hex2);
    inner.scale.setScalar(0.3);
    const outer = mesh(UNIT.sphere, 'flame', 0xb3200a, hex);
    outer.scale.setScalar(0.42);
    outer.material.uniforms.uGain.value = 0.55;
    const halo = mesh(UNIT.plane, 'flare', hex);
    halo.scale.setScalar(2.2);
    halo.material.uniforms.uGain.value = 0.3;
    halo.onBeforeRender = (_r, _s, camera) => {
      halo.matrixWorld.compose(p4.setFromMatrixPosition(g.matrixWorld), camera.quaternion, s4.setScalar(2.2 * g.scale.x));
      halo.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, halo.matrixWorld);
    };
    g.add(inner, outer, halo);
    g.userData.mats = [inner, outer, halo].map((m) => m.material);
    return g;
  }
  function disposeOrb(g) {
    for (const m of g.userData.mats ?? []) m.dispose();
  }

  // ---------- ทุกเฟรม ----------
  let clock = 0;
  function update(dt) {
    clock += dt;
    if (warmLeft > 0) {
      warmLeft -= dt;
      if (warmLeft <= 0) scene.remove(warmed);
    }
    glow.update(dt);
    smoke.update(dt);
    for (let i = live.length - 1; i >= 0; i -= 1) {
      const it = live[i];
      it.age += dt;
      if (it.age < 0) continue;
      it.obj.visible = true;
      // hold = คุมอายุเอง (วงเวทตอนชาร์จค้าง) ไม่หมดอายุจนกว่าจะ stop()
      const k = it.hold ? it.hold() : Math.min(1, it.age / it.life);
      if (it.at) {
        follow.set(it.at.pos.x, it.at.viewY + it.dy, it.at.pos.z);
        it.obj.position.copy(follow);
      }
      it.step?.(k, it.age);
      it.obj.traverse((o) => {
        const u = o.material?.uniforms;
        if (!u?.uK) return;
        u.uK.value = k;
        u.uT.value = clock;
      });
      if (k < 1 || it.hold) continue;
      live.splice(i, 1);
      drop(it);
    }
  }
  function clear() {
    for (const it of live) drop(it);
    live.length = 0;
    glow.clear();
    smoke.clear();
  }

  // คอมไพล์ shader ทุกแบบไว้ก่อน: วาดตัวอย่างจริงใต้พื้นช่วงแรกที่เข้าลาน แล้วเอาออกจากฉาก
  // วัสดุตัวอย่างค้างไว้ตลอด (ถ้าทิ้ง โปรแกรมถูกลบตาม ต้องคอมไพล์ใหม่) · ใช้วาดจริงไม่ใช้ renderer.compile
  // เพราะตอนเปิด bloom วาดลงภาพคนละชนิดกับจอ three นับเป็นคนละโปรแกรม
  let warmed = null;
  let warmLeft = 0;
  function warm() {
    if (warmed) return;
    warmed = new THREE.Group();
    for (const kind of Object.keys(FRAGS)) warmed.add(mesh(UNIT.plane, kind, 0xffffff));
    warmed.add(new THREE.InstancedMesh(UNIT.ice, ICE, 1), new THREE.InstancedMesh(UNIT.rock, ROCK, 1));
    for (const o of warmed.children) o.frustumCulled = false;
    warmed.position.y = -60;
    scene.add(warmed);
    warmLeft = 1;
    for (const pool of [glow, smoke]) pool.emit({ x: 0, y: -60, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.1, s1: 0.1, life: 0.5, hex: 0xffffff });
  }

  return { slash, beam, wave, wall, dome, flare, shield, decal, spikes, fire, embers, fog, gather, burst: (o) => burst(glow, o.x, o.y, o.z, o), flameOrb, disposeOrb, stop, update, clear, warm, setDetail: (next) => { detail = next; }, now: () => clock, stats: () => live.length };
}
