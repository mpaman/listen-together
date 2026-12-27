// ฉากกลางอวกาศของห้อง UNO: เนบิวลา ดาวเคราะห์ แท่นลอย และเอฟเฟกต์ตามไพ่ที่ลง
// เห็นเฉพาะคนที่เปิดโต๊ะ · สร้างตอนเข้าเล่นครั้งแรก คนที่ไม่เล่นจึงไม่เสียแรงเครื่อง
import * as THREE from 'three';
import { GLOW } from './uno-table.js';

const TAU = Math.PI * 2;
const FAR = 380;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const rand = (() => { // ฉากต้องเหมือนกันทุกครั้งที่เข้า
  let a = 20261224;
  return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
})();
const NOISE = `
  float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + 1.), f.x), f.y), f.z); }
  float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;

// วาดท้องฟ้าลงภาพครั้งเดียว ทุกเฟรมจึงแค่แปะภาพ ไม่ต้องคิดหมอกต่อพิกเซล
function bakeSky(renderer) {
  const target = new THREE.WebGLRenderTarget(2048, 1024, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace }); // การ์ดจอแปลงสีให้ตอนเขียน จึงห้ามยกแกมมาใน shader ซ้ำ
  target.texture.wrapS = THREE.RepeatWrapping;
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; ${NOISE}
      void main(){
        float a = (vUv.x - .5) * 6.28318, b = (vUv.y - .5) * 3.14159;
        vec3 d = vec3(cos(b) * cos(a), sin(b), cos(b) * sin(a));
        vec3 warp = vec3(fbm(d * 2. + 3.), fbm(d * 2. + 11.), fbm(d * 2. + 23.));
        float gas = fbm(d * 2.4 + warp * 1.7);
        float lean = dot(d, normalize(vec3(.35, .82, -.3))) * 2.3 + (warp.x - .5) * .9, band = exp(-lean * lean);
        float dust = smoothstep(.42, .72, fbm(d * 5. + warp * 2.4));
        vec3 c = mix(vec3(.010, .013, .040), vec3(.030, .036, .105), gas);
        c += vec3(.28, .13, .52) * smoothstep(.42, .82, gas) * (.35 + band);
        c += vec3(.07, .26, .50) * smoothstep(.50, .86, fbm(d * 3.1 + warp.zxy * 1.8 + 5.)) * (.3 + band * .9);
        c += vec3(.62, .30, .26) * pow(band, 3.) * smoothstep(.45, .85, gas) * .8;
        c *= 1. - dust * band * .65;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  const stage = new THREE.Scene().add(quad);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(stage, new THREE.Camera());
  renderer.setRenderTarget(before);
  mat.dispose();
  quad.geometry.dispose();
  return target.texture;
}

function buildStars(group) {
  const n = 2600, at = new Float32Array(n * 3), info = new Float32Array(n * 2), color = new Float32Array(n * 3), v = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i += 1) {
    v.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(FAR * 0.95);
    at.set([v.x, v.y, v.z], i * 3);
    info.set([rand() ** 9 * 5 + 1.3, rand() * TAU], i * 2);
    c.setHSL(rand() < 0.7 ? 0.6 : 0.09, 0.5, 0.72 + rand() * 0.25);
    color.set([c.r, c.g, c.b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, vertexColors: true,
    vertexShader: 'attribute vec2 aInfo; uniform float uT; varying vec3 vC; void main(){ vC = color * (.72 + .28 * sin(uT * (.6 + aInfo.y * .3) + aInfo.y * 9.)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = aInfo.x; }',
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(vC, smoothstep(.5, .12, d)); }',
  });
  const stars = new THREE.Points(g, mat);
  stars.frustumCulled = false;
  group.add(stars);
  return mat.uniforms.uT;
}

// ---------- ดาวเคราะห์: ผิวกับขอบบรรยากาศคิดใน shader จึงคมทุกระยะ ----------
const LIGHT = new THREE.Vector3(0.55, 0.62, 0.56).normalize();
function planet(group, { at, r, kind, a, b, c, air }) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uC: { value: new THREE.Color(c) }, uAir: { value: new THREE.Color(air) }, uL: { value: LIGHT } },
    vertexShader: 'varying vec3 vP, vN, vV; void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN, vV; uniform vec3 uA, uB, uC, uAir, uL; ${NOISE}
      void main(){
        ${kind === 'gas'
    ? 'float w = fbm(vP * vec3(2., 5., 2.)); float s = fbm(vec3(vP.y * 9. + w * 1.6, w * 2., 3.)); vec3 col = mix(uA, uB, smoothstep(.3, .7, s)); col = mix(col, uC, smoothstep(.55, .8, fbm(vec3(vP.y * 22. + w * 3., 1., 7.))) * .8);'
    : 'float h = fbm(vP * 2.6 + 4.); float land = smoothstep(.50, .54, h); vec3 col = mix(uA, uB, land); col = mix(col, uC, smoothstep(.52, .74, fbm(vP * 4. + fbm(vP * 3.) * 2.2)) * .85);'}
        float sun = dot(vN, uL), day = smoothstep(-.18, .55, sun), rim = pow(1. - max(dot(vN, vV), 0.), 3.);
        gl_FragColor = vec4(pow(col * (.035 + day * 1.05) + uAir * rim * (.12 + day) * .9, vec3(1. / 2.2)), 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 40), mat);
  m.position.set(...at);
  group.add(m);
  return m;
}
function ringSheet() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 4 }), pen = c.getContext('2d');
  for (let i = 0; i < 512; i += 1) {
    const k = i / 511, gap = Math.abs(k - 0.62) < 0.035 ? 0.08 : 1;
    const v = 0.35 + 0.65 * Math.abs(Math.sin(k * 37) * Math.sin(k * 91 + 1));
    pen.fillStyle = `rgba(${200 + v * 40},${170 + v * 45},${140 + v * 40},${v * gap * Math.min(1, k * 8, (1 - k) * 8) * 0.85})`;
    pen.fillRect(i, 0, 1, 4);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
function buildWorlds(group) {
  const giant = planet(group, { at: [-64, -48, -170], r: 34, kind: 'gas', a: 0xc98a5a, b: 0xf0d3a4, c: 0x8c4a3a, air: 0xffb27a });
  giant.rotation.z = 0.35;
  const g = new THREE.RingGeometry(43, 70, 160, 1), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 43) / 27, 0.5);
  const ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: ringSheet(), side: THREE.DoubleSide, transparent: true, depthWrite: false }));
  ring.position.copy(giant.position);
  ring.rotation.set(-1.22, 0.3, 0);
  group.add(ring);
  const blue = planet(group, { at: [92, -64, -128], r: 27, kind: 'rock', a: 0x0d3f8c, b: 0x3f7a4c, c: 0xf2f6ff, air: 0x5fb0ff });
  const ice = planet(group, { at: [70, 26, 170], r: 20, kind: 'gas', a: 0x2c6d8e, b: 0x7fd0d8, c: 0xc6f0ee, air: 0x8fe8ff });
  const red = planet(group, { at: [-150, 34, 70], r: 15, kind: 'rock', a: 0x7c2f22, b: 0xb9583a, c: 0x59231c, air: 0xff8a5c });
  const moon = planet(group, { at: [34, -26, -150], r: 6, kind: 'rock', a: 0x6d7080, b: 0xa3a6b4, c: 0x4f5262, air: 0x9aa4c8 });
  return [[giant, 0.02], [blue, 0.03], [ice, 0.025], [red, 0.04], [moon, 0.02]];
}

// ---------- แท่นลอย ----------
function floorSheet() {
  const S = 1024, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), pen = c.getContext('2d');
  pen.fillStyle = '#12142a';
  pen.fillRect(0, 0, S, S);
  pen.translate(S / 2, S / 2);
  for (let i = 0; i < 20; i += 1) { // แผ่นหินรูปพัดสลับเข้มอ่อน
    pen.fillStyle = i % 2 ? '#191c38' : '#141730';
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.arc(0, 0, 500, i / 20 * TAU, (i + 1) / 20 * TAU);
    pen.fill();
  }
  pen.strokeStyle = '#d6a64f';
  for (const [r, w] of [[232, 3], [246, 7], [352, 2], [440, 2], [456, 5], [500, 14]]) {
    pen.lineWidth = w;
    pen.beginPath();
    pen.arc(0, 0, r, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = '#d6a64f';
  for (let i = 0; i < 40; i += 1) {
    pen.save();
    pen.rotate(i / 40 * TAU);
    pen.beginPath();
    pen.arc(396, 0, i % 4 ? 3 : 9, 0, TAU);
    pen.fill();
    if (i % 4 === 0) {
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(352, 0);
      pen.lineTo(440, 0);
      pen.stroke();
    }
    pen.restore();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function buildPlatform(group) {
  const map = floorSheet();
  const top = new THREE.Mesh(new THREE.CircleGeometry(4.6, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.4, metalness: 0.2, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }));
  top.receiveShadow = true;
  const points = [[4.6, 0], [4.72, -0.08], [4.6, -0.2], [3.4, -0.62], [1.6, -1.1], [0.5, -2.1], [0, -3.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const keel = new THREE.Mesh(new THREE.LatheGeometry(points.reverse(), 64), new THREE.MeshStandardMaterial({ color: 0x1b1e3a, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9a548, roughness: 0.35, metalness: 0.55, emissive: 0x3a2408 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.68, 0.07, 10, 140).rotateX(Math.PI / 2), gold);
  group.add(top, keel, rim);
  // วงแหวนแตกสามชั้นลอยรอบแท่น หมุนตามทิศการเล่น
  const glow = new THREE.MeshBasicMaterial({ color: GLOW.y });
  const orbits = [[5.5, 5, 0.1], [6.5, 7, -0.25], [7.8, 9, 0.35]].map(([r, parts, y], k) => {
    const orbit = new THREE.Group();
    orbit.position.y = y;
    for (let i = 0; i < parts; i += 1) {
      const arc = TAU / parts * 0.72, turn = i / parts * TAU;
      const stone = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09 + k * 0.02, 6, 36, arc).rotateX(Math.PI / 2).scale(1, 0.6, 1), gold);
      const light = new THREE.Mesh(new THREE.TorusGeometry(r - 0.13, 0.018, 5, 36, arc).rotateX(Math.PI / 2), glow);
      stone.rotation.y = light.rotation.y = turn;
      orbit.add(stone, light);
    }
    group.add(orbit);
    return orbit;
  });
  return { orbits, glow };
}
function buildRocks(group) {
  const base = new THREE.IcosahedronGeometry(1, 1), p = base.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) { // บิดผิวตามพิกัด จุดที่ซ้อนกันจึงขยับไปด้วยกันไม่ปริ
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(0.8 + 0.28 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 4));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  base.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(base, new THREE.MeshStandardMaterial({ color: 0x6b6884, roughness: 1, flatShading: true }), 90), o = new THREE.Object3D();
  for (let i = 0; i < 90; i += 1) {
    const a = rand() * TAU, r = 13 + rand() * 24, s = 0.12 + rand() ** 3 * 1.5;
    o.position.set(Math.cos(a) * r, (rand() - 0.62) * 7, Math.sin(a) * r);
    o.rotation.set(rand() * TAU, rand() * TAU, 0);
    o.scale.set(s, s * (0.6 + rand() * 0.5), s * (0.7 + rand() * 0.5));
    o.updateMatrix();
    rocks.setMatrixAt(i, o.matrix);
  }
  rocks.frustumCulled = false;
  group.add(rocks);
  return rocks;
}

// ---------- อนุภาคชุดเดียวใช้กับทุกเอฟเฟกต์ ----------
const SPARKS = 700;
function buildSparks(group) {
  const at = new Float32Array(SPARKS * 3).fill(-999), color = new Float32Array(SPARKS * 3), size = new Float32Array(SPARKS);
  const list = Array.from({ length: SPARKS }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, drag: 1, fall: 0, r: 1, g: 1, b: 1, size: 6 }));
  const g = new THREE.BufferGeometry();
  for (const [name, data, n] of [['position', at, 3], ['color', color, 3], ['aSize', size, 1]]) g.setAttribute(name, new THREE.BufferAttribute(data, n).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float aSize; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(aSize * 60. / -mv.z, 0., 60.); }',
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; gl_FragColor = vec4(vC * (pow(1. - d, 2.) + smoothstep(.35, .0, d)), 1.); }',
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  group.add(points);
  const c = new THREE.Color();
  let next = 0, alive = 0;
  return {
    emit(x, y, z, vx, vy, vz, { hex, life = 0.8, size: s = 1, drag = 1.5, fall = 0 }) {
      const p = list[next];
      next = (next + 1) % SPARKS;
      c.setHex(hex);
      Object.assign(p, { life, max: life, x, y, z, vx, vy, vz, drag, fall, r: c.r, g: c.g, b: c.b, size: s });
      alive = SPARKS;
    },
    update(dt) {
      if (!alive) return;
      alive = 0;
      list.forEach((p, i) => {
        if (p.life <= 0) { size[i] = 0; return; }
        p.life -= dt;
        alive += 1;
        const slow = Math.exp(-dt * p.drag);
        p.vx *= slow; p.vz *= slow; p.vy = p.vy * slow - p.fall * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        const k = Math.max(0, p.life / p.max);
        at.set([p.x, p.y, p.z], i * 3);
        color.set([p.r * k, p.g * k, p.b * k], i * 3);
        size[i] = p.size * (0.4 + 0.6 * k);
      });
      for (const name of ['position', 'color', 'aSize']) g.attributes[name].needsUpdate = true;
    },
  };
}
// วงคลื่นแบนและลำแสงตั้ง หมุนเวียนใช้ซ้ำ
function buildShapes(group) {
  const make = (n, geometry, side) => Array.from({ length: n }, () => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side }));
    mesh.visible = false;
    group.add(mesh);
    return { mesh, t: Infinity, life: 1 };
  });
  const waves = make(8, new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2), THREE.DoubleSide);
  const beams = make(4, new THREE.CylinderGeometry(1, 1, 14, 28, 1, true).translate(0, 7, 0), THREE.DoubleSide);
  let w = 0, b = 0;
  const start = (slot, x, y, z, hex, life, more) => {
    Object.assign(slot, { t: 0, life, ...more });
    slot.mesh.position.set(x, y, z);
    slot.mesh.material.color.setHex(hex);
  };
  return {
    wave(x, y, z, hex, from, to, life = 0.7) { start(waves[w++ % waves.length], x, y, z, hex, life, { from, to }); },
    beam(x, z, hex, r = 0.55, life = 1.1) { start(beams[b++ % beams.length], x, 0, z, hex, life, { r }); },
    update(dt) {
      for (const s of waves) {
        s.t += dt;
        const k = s.t / s.life;
        s.mesh.visible = k < 1;
        if (!s.mesh.visible) continue;
        s.mesh.scale.setScalar(s.from + (s.to - s.from) * (1 - (1 - k) ** 2.4));
        s.mesh.material.opacity = (1 - k) ** 1.5 * 0.85;
      }
      for (const s of beams) {
        s.t += dt;
        const k = s.t / s.life;
        s.mesh.visible = k < 1;
        if (!s.mesh.visible) continue;
        const grow = Math.min(1, k * 7);
        s.mesh.scale.set(s.r * (1 - k * 0.6), grow, s.r * (1 - k * 0.6));
        s.mesh.material.opacity = (1 - k) * 0.42;
      }
    },
  };
}

export function buildSpace(scene, renderer) {
  const group = new THREE.Group();
  scene.add(group);
  const heavens = new THREE.Group(); // หมุนช้า ๆ แยกจากแท่น
  group.add(heavens);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(FAR, 48, 24), new THREE.MeshBasicMaterial({ map: bakeSky(renderer), side: THREE.BackSide, depthWrite: false, fog: false }));
  sky.renderOrder = -2;
  heavens.add(sky);
  // ท้องฟ้าอยู่ในการ์ดจออย่างเดียว ปิดเกมแล้วหาย (lounge-sleep.js)
  renderer.domElement.addEventListener('webglcontextrestored', () => { sky.material.map = bakeSky(renderer); });
  const starTime = buildStars(heavens);
  const worlds = buildWorlds(group);
  const { orbits, glow } = buildPlatform(group);
  const rocks = buildRocks(group);
  const sparks = buildSparks(group);
  const shapes = buildShapes(group);
  const meteors = []; // { at, from, to, hex, hit }
  const later = []; // { at, run }
  const flash = new THREE.PointLight(0xffffff, 0, 14, 1.6);
  flash.position.set(0, 3, 0);
  group.add(flash);
  let clock = 0, turning = 0.12, shake = 0, comet = 4;

  function burst(x, y, z, hex, n, speed, more) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU, up = Math.random() * 2 - 1, r = Math.sqrt(1 - up * up), s = speed * (0.35 + Math.random() * 0.65);
      sparks.emit(x, y, z, Math.cos(a) * r * s, up * s, Math.sin(a) * r * s, { hex, ...more });
    }
  }
  const pulse = (hex, power) => { flash.color.setHex(hex); flash.intensity = Math.max(flash.intensity, power); };
  const after = (delay, run) => later.push({ at: clock + delay, run });

  // เอฟเฟกต์แต่ละแบบ รับสีของไพ่และเก้าอี้ที่เกี่ยว (พิกัดในโต๊ะ)
  const EFFECTS = {
    play({ hex }) {
      burst(0.42, 1.25, 0, hex, 26, 2.4, { life: 0.6, size: 0.8 });
      shapes.wave(0.42, 1.16, 0, hex, 0.3, 1.9, 0.5);
      pulse(hex, 14);
    },
    suit({ hex }) {
      shapes.wave(0, 0.05, 0, hex, 1, 15, 1.1);
      after(0.12, () => shapes.wave(0, 0.05, 0, hex, 1, 11, 1));
    },
    wild() {
      ['r', 'b', 'g', 'y'].forEach((suit, i) => {
        const a = i * TAU / 4 + 0.4;
        after(i * 0.07, () => {
          shapes.beam(Math.cos(a) * 1.5, Math.sin(a) * 1.5, GLOW[suit], 0.28, 0.9);
          burst(Math.cos(a) * 1.5, 1.4, Math.sin(a) * 1.5, GLOW[suit], 24, 4, { life: 1, size: 0.9 });
        });
      });
    },
    reverse({ hex }) {
      for (let i = 0; i < 70; i += 1) { // พายุหมุนรอบแท่นในทิศใหม่
        const a = i / 70 * TAU, s = turnTo * 7;
        sparks.emit(Math.cos(a) * 4.3, 0.3 + (i % 5) * 0.3, Math.sin(a) * 4.3, Math.sin(a) * s, 0.6, -Math.cos(a) * s, { hex, life: 1.1, size: 1, drag: 1 });
      }
      turning = turnTo * 3.2;
    },
    skip({ seat }) {
      for (let i = 0; i < 3; i += 1) after(i * 0.12, () => shapes.wave(seat.lx, 0.2 + i * 0.55, seat.lz, 0xff4453, 1.25, 0.6, 0.7));
    },
    meteors({ seat, count }) {
      const n = Math.min(8, count);
      for (let i = 0; i < n; i += 1) {
        const a = Math.atan2(seat.lz, seat.lx) + (Math.random() - 0.5) * 1.6;
        meteors.push({
          at: clock + 0.25 + i * 0.09, travel: 0.42, hex: i % 2 ? 0xffb14a : 0xff5a34, last: i === n - 1, count,
          from: [Math.cos(a) * 16, 13 + Math.random() * 4, Math.sin(a) * 16],
          to: [seat.lx + (Math.random() - 0.5) * 0.9, 0.15, seat.lz + (Math.random() - 0.5) * 0.9],
        });
      }
    },
    uno({ seat }) {
      shapes.beam(seat.lx, seat.lz, 0xffd447, 0.7, 1.4);
      shapes.wave(0, 1.2, 0, 0xffd447, 0.5, 6, 0.9);
      burst(0, 2.2, 0, 0xffd447, 50, 4.5, { life: 1.1, size: 1 });
      pulse(0xffd447, 26);
    },
    win({ seat }) {
      shapes.beam(seat.lx, seat.lz, 0x8a6a2c, 0.8, 2.6); // สีหม่นเพราะแสงบวกทับกัน ถ้าใช้สีสว่างจะขาวจนมองไม่เห็นโต๊ะ
      for (let i = 0; i < 9; i += 1) after(i * 0.24, () => {
        const a = Math.random() * TAU, r = 3 + Math.random() * 6, hex = Object.values(GLOW)[i % 4];
        const x = Math.cos(a) * r, y = 4 + Math.random() * 3, z = Math.sin(a) * r;
        burst(x, y, z, hex, 60, 6.5, { life: 1.5, size: 1.2, drag: 1.7, fall: 1.4 });
        pulse(hex, 22);
      });
      for (let i = 0; i < 3; i += 1) after(i * 0.3, () => shapes.wave(0, 0.05, 0, 0xffe9a8, 1, 18, 1.4));
    },
  };
  let turnTo = 1;

  function flyMeteors() {
    for (let i = meteors.length - 1; i >= 0; i -= 1) {
      const m = meteors[i], k = (clock - m.at) / m.travel;
      if (k < 0) continue;
      const p = m.from.map((v, j) => v + (m.to[j] - v) * Math.min(1, k));
      for (let j = 0; j < 4; j += 1) sparks.emit(...p, (Math.random() - 0.5) * 0.8, 1 + Math.random(), (Math.random() - 0.5) * 0.8, { hex: m.hex, life: 0.45, size: 2.2 - j * 0.4 });
      if (k < 1) continue;
      meteors.splice(i, 1);
      burst(...m.to, m.hex, 16, 4.5, { life: 0.7, size: 1, fall: 4 });
      shapes.wave(m.to[0], 0.06, m.to[2], m.hex, 0.2, m.last ? 2.6 : 1.3, 0.55);
      pulse(m.hex, m.last ? 24 + m.count * 2 : 12);
      if (m.last) shake = Math.min(0.4, 0.12 + m.count * 0.03);
    }
  }
  // ดาวตกไกล ๆ ผ่านเป็นระยะ ให้ฉากมีชีวิตตอนรอคิดไพ่
  function passComet(dt) {
    comet -= dt;
    if (comet > 0) return;
    comet = 5 + Math.random() * 6;
    const a = Math.random() * TAU, x = Math.cos(a) * 45, z = Math.sin(a) * 45, y = 6 + Math.random() * 14;
    for (let i = 0; i < 26; i += 1) after(i * 0.03, () => sparks.emit(x - Math.sin(a) * i, y - i * 0.3, z + Math.cos(a) * i, 0, 0, 0, { hex: 0xcfe2ff, life: 0.8, size: 5 }));
  }

  return {
    group,
    fire(type, detail = {}) {
      if (!reduced.matches) EFFECTS[type]?.(detail);
    },
    shake: () => shake,
    clear() { meteors.length = later.length = 0; shake = 0; },
    // tint = สีไพ่ที่ไล่นุ่มแล้วจากโต๊ะ ทั้งโต๊ะและแท่นจึงเปลี่ยนพร้อมกัน
    update(dt, { direction, tint }) {
      const calm = reduced.matches;
      turnTo = direction;
      clock += dt;
      glow.color.copy(tint);
      sky.material.color.setRGB(0.86, 0.86, 0.86).lerp(tint, 0.14);
      flash.intensity *= Math.exp(-dt * 6);
      shake = Math.max(0, shake - dt);
      if (calm) return;
      turning += (turnTo * 0.12 - turning) * (1 - Math.exp(-dt * 1.4));
      orbits.forEach((orbit, i) => {
        orbit.rotation.y += dt * turning * (1 - i * 0.22);
        orbit.rotation.x = Math.sin(clock * 0.3 + i * 2) * 0.05 * (i + 1);
        orbit.rotation.z = Math.cos(clock * 0.24 + i) * 0.05 * (i + 1);
      });
      heavens.rotation.y += dt * 0.004;
      rocks.rotation.y += dt * 0.012;
      for (const [world, speed] of worlds) world.rotateY(dt * speed);
      starTime.value = clock;
      for (let i = later.length - 1; i >= 0; i -= 1) if (later[i].at <= clock) later.splice(i, 1)[0].run();
      passComet(dt);
      flyMeteors();
      sparks.update(dt);
      shapes.update(dt);
    },
  };
}
