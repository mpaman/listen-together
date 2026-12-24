// ผิวน้ำทั้งแมพ (ทะเล ลำธาร แอ่งน้ำตก) และภาพตอนกล้องอยู่ใต้น้ำ
// หลักที่ใช้: สีและความใสตามความลึก · คลื่นที่ vertex · ฟองวิ่งเข้าหาฝั่งโดยอ่านความลึกจากตารางพื้น (ไม่ต้องวาดฉากซ้ำอีกรอบ)
import * as THREE from 'three';
import { EX, EZ, HR, NX, NZ, PIER, terrainY, WATER_Y } from './lounge-terrain.js';

const f = (n) => Number(n).toFixed(4);
// คลื่นชุดเดียวกันทั้งใน shader และฝั่ง JS เพื่อให้เรือ โคม และคนว่ายลอยตามผิวน้ำที่เห็น
const WAVES = [[0.42, 0.31, 1.1, 0, 0.5], [-0.28, 0.55, 1.45, 1.3, 0.32], [0.95, -0.4, 2.1, 4.1, 0.18]];
const HEIGHT = 0.11;
const shallow = (depth) => { const t = Math.min(1, Math.max(0, (depth - 0.6) / 2.2)); return t * t * (3 - 2 * t); };
const crest = (a) => Math.exp(Math.sin(a) - 1) * 1.58 - 0.73; // ยอดแหลมกว่าท้องคลื่น

export function swellAt(x, z, t) {
  const h = WAVES.reduce((sum, [a, b, speed, shift, k]) => sum + crest(a * x + b * z + t * speed + shift) * k, 0);
  return h * HEIGHT * shallow(WATER_Y - terrainY(x, z));
}

const GLSL_SWELL = `
  float crest(float a){ return exp(sin(a) - 1.0) * 1.58 - 0.73; }
  float swell(vec2 p){ return ${WAVES.map(([a, b, speed, shift, k]) => `crest(dot(p, vec2(${f(a)}, ${f(b)})) + uT * ${f(speed)} + ${f(shift)}) * ${f(k)}`).join(' + ')}; }
  vec2 heightUv(vec2 p){ return ((p + vec2(${EX}.0, ${EZ}.0)) * ${HR}.0 + 0.5) / vec2(${NX}.0, ${NZ}.0); }
  float bedDepth(vec2 p){ vec2 uv = heightUv(p); return uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? ${f(WATER_Y)} - texture2D(tHeight, uv).r : 5.0; }`;

const FRAGMENT = `
  varying vec3 vW; varying float vCrest;
  uniform sampler2D tHeight; uniform vec3 uW1, uW2, uFogC; uniform vec2 uFogR;
  // ผิวละเอียด: ลายสามขนาดไหลคนละทาง
  float wv(vec2 p){ return texture2D(tNoise, p * 0.055 + vec2(uT * 0.010, uT * 0.006)).r * 0.55 + texture2D(tNoise, p * 0.13 - vec2(uT * 0.013, -uT * 0.009)).g * 0.3 + texture2D(tNoise, p * 0.31 + vec2(-uT * 0.02, uT * 0.017)).a * 0.15; }
  // เส้นแสงที่ตัดกันเป็นตาข่ายแบบผิวน้ำทะเลตื้น
  float web(vec2 p){ float a = texture2D(tNoise, p * 0.085 + uT * 0.009).r - texture2D(tNoise, p * 0.1 - uT * 0.011).r; return pow(max(0.0, 1.0 - abs(a) * 11.0), 2.0); }
  // ฟองรอบเสาสะพานปลา คำนวณจากตำแหน่งเสาจริง
  float posts(vec2 p, float n){
    if (p.x < ${f(PIER.x0)} || p.x > ${f(PIER.x1 + 0.6)}) return 0.0;
    vec2 q = vec2(mod(p.x - ${f(PIER.x0 + 0.7)} + 1.15, 2.3) - 1.15, abs(p.y - ${f(PIER.z)}) - ${f(PIER.w / 2 + 0.04)});
    float d = length(q) + (n - 0.5) * 0.12, ring = 0.17 + 0.05 * sin(uT * 1.7 + p.x);
    return smoothstep(ring + 0.1, ring, d);
  }
  vec3 below(vec3 n, vec3 vd, float dist){
    // มองจากใต้น้ำ: เห็นฟ้าเฉพาะวงเหนือหัว นอกวงผิวน้ำสะท้อนน้ำลึกกลับลงมา
    float ct = abs(dot(n, vd)), window = smoothstep(0.55, 0.74, ct + (n.x + n.z) * 0.25);
    vec3 up = normalize(vec3(-vd.x * 1.25 + n.x, max(-vd.y, 0.05), -vd.z * 1.25 + n.z));
    vec3 sky = skyBase(up) * vec3(0.72, 0.95, 1.0) + uDisc * pow(max(dot(up, uSunD), 0.0), 90.0) * 2.0;
    return mix(uW2 * 0.7 + uW1 * 0.25, sky, window) + uW1 * web(vW.xz) * 0.35;
  }
  void main(){
    vec2 p = vW.xz; float depth = bedDepth(p); if (depth < -0.12) discard;
    vec3 vd = cameraPosition - vW; float dist = length(vd); vd /= dist;
    float sea = smoothstep(0.6, 2.8, depth), e = 0.09 + dist * 0.004, w0 = wv(p), amp = (0.95 - sea * 0.45) / (1.0 + dist * 0.02);
    float s0 = swell(p), se = 0.35 + dist * 0.01, sk = ${f(HEIGHT)} * sea / se;
    vec3 n = normalize(vec3((w0 - wv(p + vec2(e, 0.0))) / e * amp * 0.5 + (s0 - swell(p + vec2(se, 0.0))) * sk, 1.0,
      (w0 - wv(p + vec2(0.0, e))) / e * amp * 0.5 + (s0 - swell(p + vec2(0.0, se))) * sk));
    float fg = smoothstep(uFogR.x, uFogR.y, dist);
    if (!gl_FrontFacing){
      gl_FragColor = vec4(mix(below(n, vd, dist), uFogC, fg), mix(0.72, 1.0, fg));
    } else {
      float day = clamp(dot(uLow + uMid, vec3(0.3)), 0.1, 1.05);
      float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, vd), 0.0), 5.0); vec3 r = reflect(-vd, n); r.y = abs(r.y) + 0.01;
      vec3 sky = skyBase(r); float cl = cloudD(r * (1.08 / max(r.y, 0.06)), 0.0) * smoothstep(0.05, 0.25, r.y); sky = mix(sky, mix(uCd, uCl, 0.7), cl * 0.8);
      // แสงเดินทางผ่านน้ำยาวขึ้นเมื่อมองเฉียง จึงขุ่นและเข้มเร็วกว่ามองตรงลง
      float path = max(depth, 0.0) / max(vd.y, 0.28);
      vec3 body = mix(uW1 * vec3(1.15, 1.35, 1.2), uW1 * vec3(0.55, 0.92, 0.98), smoothstep(0.1, 1.1, depth));
      body = mix(body, uW2 * vec3(1.0, 1.25, 1.2), smoothstep(0.9, 4.2, depth)) * day;
      body += uW1 * day * smoothstep(0.25, 1.1, vCrest) * 0.5 * sea; // แสงลอดยอดคลื่น
      body += uDisc * web(p) * day * 0.16 * smoothstep(0.12, 0.7, depth) * (1.0 - smoothstep(18.0, 45.0, dist));
      vec3 c = mix(body, sky, clamp(fr, 0.0, 1.0));
      float sp = pow(max(dot(r, uSunD), 0.0), 420.0) * 14.0 + pow(max(dot(r, uSunD), 0.0), 60.0) * 0.4; c += uDisc * sp * mix(1.0, 0.35, uNight);
      // ฟอง: ขอบบางติดฝั่งตลอด + คลื่นสองลูกวิ่งเข้าหาฝั่งแล้วสลาย + ประปรายบนยอดคลื่นน้ำลึก
      float fo = texture2D(tNoise, p * 0.4 + uT * 0.012).b, bubble = texture2D(tNoise, p * 1.15 - uT * 0.02).g, lap = sin(uT * 0.9 + p.x * 0.3 + p.y * 0.2) * 0.05;
      float edge = smoothstep(0.17, 0.02, depth + lap) * smoothstep(0.36, 0.58, fo + 0.2 * smoothstep(0.1, 0.0, depth));
      float roll = fract(depth * 1.55 + uT * 0.13 + (fo - 0.5) * 0.5);
      float wash = smoothstep(0.0, 0.05, roll) * smoothstep(0.30, 0.05, roll) * smoothstep(1.05, 0.25, depth) * smoothstep(0.06, 0.2, depth);
      wash *= smoothstep(0.38, 0.62, bubble * 0.6 + fo * 0.5);
      float cap = smoothstep(0.62, 1.05, vCrest + (bubble - 0.5) * 0.9) * smoothstep(0.5, 0.66, fo) * sea * 0.5;
      float foam = clamp(edge + wash * 0.8 + cap + posts(p, bubble) * smoothstep(0.3, 0.55, bubble + 0.15), 0.0, 0.94);
      c = mix(c, (uLow * 0.7 + uCl * 0.35) * mix(1.0, 0.8, uNight), foam);
      float a = clamp(max(1.0 - exp(-path * 0.8), max(fr, foam)), 0.08, 1.0);
      c = mix(c, uFogC, fg); gl_FragColor = vec4(c, max(a, fg));
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// ตารางถี่เฉพาะเขตที่เดินถึง แล้วยืดออกไปถึงขอบฟ้าด้วยจุดไม่กี่แถว
function surfaceGrid(inner, segments) {
  const geometry = new THREE.PlaneGeometry(2, 2, segments, segments).rotateX(-Math.PI / 2);
  const P = geometry.attributes.position;
  const stretch = (v) => { const k = Math.abs(v); return Math.sign(v) * (k < 0.86 ? (k / 0.86) * inner : inner + ((k - 0.86) / 0.14) ** 2 * (450 - inner)); };
  for (let i = 0; i < P.count; i += 1) P.setXYZ(i, stretch(P.getX(i)), 0, stretch(P.getZ(i)));
  geometry.computeBoundingSphere();
  return geometry;
}

export function createWater({ scene, uniforms, glslSky, cheap }) {
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; varying float vCrest; uniform sampler2D tHeight; uniform float uT; ${GLSL_SWELL}
      void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vCrest = swell(w.xz); w.y += vCrest * ${f(HEIGHT)} * smoothstep(0.6, 2.8, bedDepth(w.xz)); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${glslSky}\n${FRAGMENT.replace('uniform vec2 uFogR;', `uniform vec2 uFogR; ${GLSL_SWELL}`)}`,
  });
  const mesh = new THREE.Mesh(surfaceGrid(62, cheap ? 48 : 108), material);
  mesh.name = 'water';
  mesh.position.y = WATER_Y;
  mesh.renderOrder = 6;
  scene.add(mesh);
  return mesh;
}

// ---------- ภาพตอนกล้องจมน้ำ ----------
const HAZE = { near: 1.5, far: 24 };
export function createUnderwater(scene, container) {
  // ฉากไกล ๆ (ขอบฟ้า ภูเขา) ต้องหายไปในน้ำ ลูกกลมสีน้ำล้อมกล้องราคาถูกกว่าแก้ทุก shader
  const wall = new THREE.Mesh(new THREE.SphereGeometry(HAZE.far + 6, 20, 12),
    new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, transparent: true, depthWrite: false }));
  wall.renderOrder = 5.5;
  wall.visible = false;
  wall.frustumCulled = false;
  const veil = document.createElement('div');
  veil.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none;display:none;'
    + 'background:radial-gradient(ellipse at 50% 12%,rgb(170 245 240 / .16),transparent 52%),radial-gradient(ellipse at center,transparent 45%,rgb(1 22 38 / .5))';
  container.append(veil);
  // ฟองจากคนดำ ลอยขึ้นแล้วแตกที่ผิวน้ำ
  const COUNT = 46;
  const at = new Float32Array(COUNT * 3).fill(-99);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage));
  const bubbles = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xd9fbff, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false }));
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 5.8;
  scene.add(wall, bubbles);
  const deep = new THREE.Color();
  let next = 0;
  let wet = false;
  return {
    breathe(x, y, z, n = 1) {
      for (let i = 0; i < n; i += 1) {
        at.set([x + (Math.random() - 0.5) * 0.25, y + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.25], next * 3);
        next = (next + 1) % COUNT;
      }
    },
    // active = กล้องอยู่ในล็อบบี้ · เข้าลานประลองจากใต้น้ำต้องปิดม่านน้ำทันที ไม่งั้นค้างทั้งแมตช์
    update(camera, dt, day, active = true) {
      for (let i = 0; i < COUNT; i += 1) {
        if (at[i * 3 + 1] < -50) continue;
        at[i * 3] += Math.sin(at[i * 3 + 1] * 7 + i) * dt * 0.18;
        at[i * 3 + 1] += dt * (0.9 + (i % 5) * 0.12);
        if (at[i * 3 + 1] > WATER_Y - 0.03) at[i * 3 + 1] = -99;
      }
      geometry.attributes.position.needsUpdate = true;
      const now = active && camera.position.y < WATER_Y - 0.02 && terrainY(camera.position.x, camera.position.z) < WATER_Y;
      if (now !== wet) {
        wet = now;
        wall.visible = now;
        veil.style.display = now ? 'block' : 'none';
      }
      if (!wet) return false;
      const depth = Math.min(1, (WATER_Y - camera.position.y) / 4);
      deep.setRGB(0.03, 0.27 - depth * 0.1, 0.33 - depth * 0.08).multiplyScalar(0.18 + 0.82 * day);
      scene.fog.color.copy(deep);
      scene.fog.near = HAZE.near;
      scene.fog.far = HAZE.far;
      wall.material.color.copy(deep);
      wall.position.copy(camera.position);
      return true;
    },
  };
}
