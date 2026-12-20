// น้ำตก: น้ำไหลมาในร่อง พ้นปากผาแล้วตกตามแรงโน้มถ่วง ลายน้ำจึงยืดและเร็วขึ้นเองเมื่อตกลงไป
import * as THREE from 'three';
import { hash, terrainY, WATER_Y } from './lounge-terrain.js';

const ORIGIN = { x: -22.6, z: -18.9 };
const OUT = { x: 0.78, z: 0.62 }; // ทิศที่น้ำพุ่งออก
const at = (s, l) => [ORIGIN.x - OUT.x * s + OUT.z * l, ORIGIN.z - OUT.z * s - OUT.x * l];
const LIP = 1.35, TOP = 5.4, GRAVITY = 9.8;

// หนึ่งสายน้ำ: tau = เวลา (วินาที) นับจากปากผา ติดลบ = ยังไหลอยู่ในร่อง
function sheet({ lat, width, spread, speed, rows = 46, cols = 16, seed }) {
  const [lx, lz] = at(LIP, lat), lip = Math.max(terrainY(lx, lz) + 0.16, WATER_Y + 3);
  const end = Math.sqrt(2 * (lip - WATER_Y + 0.15) / GRAVITY);
  const pos = [], tau = [], side = [], fall = [], index = [];
  for (let j = 0; j <= rows; j += 1) {
    const k = j / rows * 1.35 - 0.35, t = k < 0 ? k / 0.35 * 2.2 : k * end;
    for (let i = 0; i <= cols; i += 1) {
      const u = i / cols * 2 - 1, f = Math.max(0, k);
      const wave = Math.sin(u * 5 + seed) * 0.09 + Math.sin(u * 11 + seed * 2) * 0.05;
      const s = t < 0 ? LIP + (TOP - LIP) * -t / 2.2 : LIP - (speed + wave * 2.4) * t;
      const l = lat + u * (width + spread * f ** 0.8) + (hash(Math.round(i / 3), seed) - 0.5) * 0.12 * f;
      const [x, z] = at(s, l);
      const bed = t < 0 ? Math.max(lip, terrainY(x, z) + 0.1) : lip - GRAVITY / 2 * t * t;
      pos.push(x, bed + wave * 0.25 * (1 - f), z);
      tau.push(t); side.push(u, l); fall.push(f);
    }
  }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const a = j * (cols + 1) + i, b = a + cols + 1;
    index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aTau', new THREE.Float32BufferAttribute(tau, 1));
  g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 2));
  g.setAttribute('aFall', new THREE.Float32BufferAttribute(fall, 1));
  g.setIndex(index);
  return g;
}

const OUTPUT = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;
// สีฟองตามแสงฟ้าในเวลานั้น กลางคืนจึงไม่ขาวจ้า
const FOAM = 'vec3 foamC = uLow * 0.5 + uCl * 0.55 + vec3(0.05, 0.065, 0.09);';

export function createFalls({ scene, uniforms, rock }) {
  const water = new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: `attribute float aTau, aFall; attribute vec2 aSide; uniform float uT; varying float vTau, vFall; varying vec2 vSide;
      void main(){ vTau = aTau; vFall = aFall; vSide = aSide; vec3 p = position; p.xz += sin(uT * 2.3 + aTau * 7.0 + aSide.y * 3.0) * 0.035 * aFall; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying float vTau, vFall; varying vec2 vSide; uniform float uT; uniform sampler2D tNoise; uniform vec3 uW1, uLow, uCl;
      float strand(float l, float t){
        float bend = (texture2D(tNoise, vec2(l * 0.12, t * 0.2)).g - 0.5) * 0.5; l += bend * vFall;
        return texture2D(tNoise, vec2(l * 0.31, t * 0.16)).r * 0.42 + texture2D(tNoise, vec2(l * 0.83 + 0.3, t * 0.27)).g * 0.33 + texture2D(tNoise, vec2(l * 2.1, t * 0.5)).a * 0.25;
      }
      void main(){
        float t = vTau - uT * 0.85, n = strand(vSide.y, t), r = strand(vSide.y + 0.05, t);
        float body = smoothstep(0.30, 0.58, n);
        // ขอบฉีกเป็นริ้ว และแตกเป็นฝอยมากขึ้นเมื่อใกล้ถึงน้ำ
        float edge = smoothstep(1.0, 0.55, abs(vSide.x) + (0.5 - n) * 0.9);
        float torn = mix(1.0, smoothstep(0.24, 0.46, n), smoothstep(0.2, 1.0, vFall));
        float relief = clamp(0.86 + (n - r) * 3.2, 0.58, 1.15);
        ${FOAM}
        vec3 c = mix(uW1 * 0.55 + foamC * 0.22, foamC * relief, clamp(body * 0.85 + smoothstep(0.6, 1.0, vFall) * 0.35, 0.0, 1.0));
        float a = edge * torn * mix(0.66, 0.95, body) * smoothstep(-2.2, -1.5, vTau);
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);${OUTPUT}
      }`,
  });
  // สายหลักหนึ่งสาย กับสายเล็กไหลแนบหินสองข้าง ความเร็วต่างกันจึงเห็นเป็นชั้น
  for (const part of [
    { lat: 0, width: 1.05, spread: 0.6, speed: 1.5, seed: 2 },
    { lat: 0.1, width: 0.8, spread: 0.8, speed: 1.9, seed: 7 },
    { lat: -1.5, width: 0.22, spread: 0.2, speed: 1.15, seed: 4, cols: 6 },
    { lat: 1.6, width: 0.18, spread: 0.22, speed: 1.2, seed: 9, cols: 6 },
  ]) {
    const m = new THREE.Mesh(sheet(part), water);
    m.renderOrder = 7;
    scene.add(m);
  }

  // หินที่ปากผาและโคนน้ำตก บังรอยต่อระหว่างน้ำกับหน้าผา
  const stone = new THREE.IcosahedronGeometry(1, 3), P = stone.attributes.position;
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const k = 0.86 + Math.sin(x * 3.1 + z * 2) * 0.1 + Math.sin(y * 4.3 + x * 1.7) * 0.08;
    P.setXYZ(i, x * k, y * k, z * k);
  }
  stone.computeVertexNormals();
  const stones = [
    [2.3, -2.0, 0.8, 0.1], [2.3, 2.1, 0.9, 0.1], [3.6, -1.9, 0.6, 0.1], [3.8, 2.0, 0.65, 0.1], [5.5, 0, 1.15, 0.35], [5.2, -1.2, 0.8, 0.2], [5.1, 1.2, 0.8, 0.2],
    [-0.5, -1.9, 0.6, 0], [-0.5, 2.0, 0.7, 0], [-1.5, -2.3, 0.5, 0], [-1.7, 2.4, 0.55, 0], [-1.7, 1.0, 0.36, -0.1],
  ].map(([s, l, r, lift], i) => {
    const [x, z] = at(s, l);
    return { x, z, r, y: s < 0 ? WATER_Y - 0.1 : terrainY(x, z) - 0.25 * r + lift * r, turn: i * 1.9 };
  });
  const rocks = new THREE.InstancedMesh(stone, rock, stones.length), o = new THREE.Object3D();
  stones.forEach((t, i) => {
    o.position.set(t.x, t.y, t.z);
    o.rotation.set(t.turn * 0.3, t.turn, 0);
    o.scale.set(t.r * 1.15, t.r * 0.85, t.r);
    o.updateMatrix();
    rocks.setMatrixAt(i, o.matrix);
  });
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);

  // ฟองกระจายออกจากจุดที่น้ำกระแทก
  const [hx, hz] = at(-0.75, 0);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; uniform float uT; uniform sampler2D tNoise; uniform vec3 uLow, uCl;
      void main(){
        float d = length(vP * vec2(1.0, 1.0)); vec2 dir = vP / max(d, 0.01);
        float n = texture2D(tNoise, vP * 0.22 - dir * uT * 0.05).r * 0.55 + texture2D(tNoise, vP * 0.6 - dir * uT * 0.11).g * 0.45;
        float a = smoothstep(0.30, 0.62, n + (1.1 - d) * 0.28) * smoothstep(3.1, 0.9, d);
        a += smoothstep(0.03, 0.0, abs(fract(d * 0.55 - uT * 0.35) - 0.5) - 0.05) * smoothstep(3.0, 1.2, d) * smoothstep(0.42, 0.6, n) * 0.3;
        ${FOAM}
        gl_FragColor = vec4(foamC, clamp(a, 0.0, 0.88));${OUTPUT}
      }`,
  }));
  foam.position.set(hx, WATER_Y + 0.03, hz);
  foam.renderOrder = 7;
  scene.add(foam);

  // ละอองน้ำนุ่มๆ ลอยขึ้นจากโคน
  const puff = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  puff.setAttribute('position', quad.attributes.position);
  puff.setIndex(quad.index);
  const seeds = new Float32Array(26 * 4).map((_, i) => hash(i, 41));
  puff.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  puff.instanceCount = 26;
  const mist = new THREE.Mesh(puff, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 aSeed; uniform float uT; varying vec2 vQ; varying float vK;
      void main(){ vK = fract(aSeed.x + uT * (0.12 + aSeed.y * 0.1)); vQ = position.xy * 2.0;
        vec3 c = vec3((aSeed.z - 0.5) * 2.6, vK * (1.0 + aSeed.y * 1.6), (aSeed.w - 0.5) * 1.8); c.xz *= 1.0 + vK * 0.7;
        vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += position.xy * (0.7 + vK * 1.7); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying float vK; uniform vec3 uLow, uCl;
      void main(){ float d = max(0.0, 1.0 - length(vQ)); ${FOAM} gl_FragColor = vec4(foamC, d * d * 0.2 * sin(vK * 3.1416));${OUTPUT} }`,
  }));
  mist.position.set(hx, WATER_Y + 0.1, hz);
  mist.frustumCulled = false;
  mist.renderOrder = 8;
  scene.add(mist);
}
