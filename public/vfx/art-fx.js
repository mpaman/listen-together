// ตัววาดของสกิลชุดที่ 3: แผ่นรูปทรง เส้น สายฟ้า และประกายที่ถูกดูด · เดินตามเวลาของ core เท่านั้น
// frame(x, z, ry) = วาดในแกนของคนออกท่า (ยืนที่ 0 หันไป +z) จะได้ใช้จังหวะเดียวกับหน้าข้อเสนอตรง ๆ
import * as THREE from 'three';
import { F, HEAD, TAIL, VERT } from './art-shaders.js';

const MAX_SPARK = 420;
const INK = 0.6;
const PREMULTIPLIED = {
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};
const fade = (k) => Math.min(1, k * 12) * Math.min(1, (1 - k) * 3);
const num = (x, k) => (typeof x === 'function' ? x(k) : x);

function arcGeo(deg = 210, inner = 0.3, seg = 64) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= seg; i += 1) {
    const t = i / seg;
    const a = ((t - 0.5) * deg * Math.PI) / 180;
    for (const [r, y] of [[inner, 0], [1, 1]]) {
      pos.push(Math.sin(a) * r, 0, Math.cos(a) * r);
      uv.push(t, y);
    }
    const n = i * 2;
    if (i < seg) idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function funnel() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 40, 14, true).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const s = 0.28 + p.getY(i) ** 1.6 * 0.72;
    p.setX(i, p.getX(i) * s);
    p.setZ(i, p.getZ(i) * s);
  }
  return g;
}
// สายฟ้าหักมุม: ระยะเบี่ยงเก็บไว้ใน normal (เป็นส่วนของความยาว) · มีหลายแบบสลับกันให้ดูกระพริบ
function zigGeo(rand, seg = 10) {
  const g = new THREE.PlaneGeometry(2, 1, 1, seg);
  const { uv, normal } = g.attributes;
  const jag = Array.from({ length: seg + 1 }, (_, i) => (i % seg ? [(rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2] : [0, 0]));
  for (let i = 0; i < uv.count; i += 1) normal.setXYZ(i, ...jag[Math.round(uv.getY(i) * seg)], 0);
  return g;
}

function createSparks(scene, quad) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  for (const [name, size] of [['iP', 4], ['iV', 3], ['iC', 4]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPARK * size), size).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    ...PREMULTIPLIED,
    vertexShader: 'attribute vec4 iP,iC;attribute vec3 iV;varying vec2 q;varying vec4 c;void main(){q=position.xy;c=iC;vec4 m=viewMatrix*vec4(iP.xyz,1.);vec2 s=(viewMatrix*vec4(iV,0.)).xy;float l=length(s);vec2 d=l>.001?s/l:vec2(0.,1.);float L=iP.w*(1.+min(l*.55,9.));m.xy+=d*q.y*L+vec2(-d.y,d.x)*q.x*iP.w;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec2 q;varying vec4 c;void main(){float r=length(q);float k=max(0.,1.-r);float b=(k*k*1.6+smoothstep(.35,0.,r)*1.4)*c.a;gl_FragColor=vec4(c.rgb*b,min(1.,b)*.7);}',
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 24;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

export function createArtFx(scene, core, kit, stage) {
  const { rand } = core;
  const geo = {
    quad: new THREE.PlaneGeometry(2, 2), flat: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), arc: arcGeo(), line: new THREE.PlaneGeometry(2, 1).setAttribute('normal', new THREE.Float32BufferAttribute(12, 3)),
    wing: new THREE.PlaneGeometry(1, 2).rotateX(Math.PI / 2).translate(0.5, 0, 0),
    tube: new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0), funnel: funnel(), zig: Array.from({ length: 4 }, () => zigGeo(rand)),
  };
  const free = Object.fromEntries(Object.keys(F).map((f) => [f, []])); // ชิ้นที่ว่าง แยกตามรูปทรง (โปรแกรมไม่ถูกทิ้ง ไม่คอมไพล์ซ้ำกลางท่า)
  const made = [];
  const sparkMesh = createSparks(scene, geo.quad);
  let live = [];
  let sparks = [];
  let last = 0;
  let warming = 0;

  function build(f) {
    const zero = (V) => ({ value: new V() });
    const mesh = new THREE.Mesh(geo.quad, new THREE.ShaderMaterial({
      ...PREMULTIPLIED, vertexShader: VERT, fragmentShader: HEAD + F[f] + TAIL, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { ...Object.fromEntries(['uT', 'uK', 'uA', 'uS', 'uP', 'uB', 'uR'].map((n) => [n, { value: 0 }])), uInk: { value: INK }, uW: zero(THREE.Vector2), uE0: zero(THREE.Vector3), uE1: zero(THREE.Vector3), uC1: zero(THREE.Color), uC2: zero(THREE.Color) },
    }));
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    made.push(mesh);
    return mesh;
  }
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const UP = new THREE.Vector3(0, 1, 0);

  // real = เดินตามเวลาจริงของเกม (สัญญาณเตือนต้องเต็มพอดีตอนท่าเข้า แม้ภาพกำลังค้างตอนตีโดน)
  const nowOf = (o) => (o.real ? core.clock() : core.time());
  function place(it, k, time) {
    const { mesh, o, face, map } = it;
    const u = mesh.material.uniforms;
    if (face === 'line' || face === 'zig') {
      const [a, b] = o.ends(k);
      u.uE0.value.set(...map(a));
      u.uE1.value.set(...map(b));
      u.uW.value.set(num(o.w ?? 0.3, k), 0);
      if (face === 'zig') mesh.geometry = geo.zig[Math.floor(time / 0.045 + it.seed) % geo.zig.length];
    } else {
      mesh.position.set(...map(o.move ? o.move(k) : o.at));
      const s = num(o.size ?? 1, k);
      const [sx, sy, sz] = Array.isArray(s) ? [s[0], s[1], s[2] ?? s[0]] : [s, s, s];
      if (face === 'cam') {
        u.uW.value.set(sx, sy);
        u.uR.value = num(o.roll ?? 0, k);
      } else {
        mesh.scale.set(sx || 1e-4, sy || 1e-4, sz || 1e-4);
        euler.set(...(o.rot ? num(o.rot, k) : [0, num(o.roll ?? 0, k), 0]));
        mesh.quaternion.setFromEuler(euler).premultiply(turn.setFromAxisAngle(UP, it.ry));
      }
    }
    u.uK.value = o.hold ?? k;
    u.uT.value = time;
    u.uP.value = num(o.p ?? 0, k);
    u.uA.value = num(o.a ?? fade, k) * (it.tail ? Math.max(0, 1 - (time - it.cut) / it.tail) : 1);
  }
  // แผ่นรูปทรง 1 ชิ้น · face: cam หันหากล้อง, flat แนบพื้น, line เส้น (ends) หรือชื่อรูปทรงใน geo · hold = ตรึงจังหวะของรูปทรงไว้
  function put(map, ry, f, o) {
    const face = o.face ?? 'cam';
    const mesh = free[f].pop() ?? build(f);
    mesh.geometry = face === 'cam' ? geo.quad : face === 'zig' ? geo.zig[0] : geo[face];
    const u = mesh.material.uniforms;
    u.uB.value = face === 'cam' ? 1 : face === 'line' || face === 'zig' ? 2 : 0;
    u.uC1.value.setRGB(...o.c1);
    u.uC2.value.setRGB(...o.c2);
    u.uS.value = o.seed ?? rand(0, 50);
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
    mesh.scale.setScalar(1);
    mesh.renderOrder = o.order ?? (face === 'flat' ? 10 : 18);
    mesh.visible = true;
    const it = { f, mesh, o, face, map, ry, seed: rand(0, 9), birth: nowOf(o), life: o.life ?? 1, tail: 0, cut: 0 };
    live.push(it);
    place(it, 0, it.birth);
    return {
      end(tail = 0.15) {
        if (it.tail) return;
        it.tail = tail;
        it.cut = nowOf(o);
      },
    };
  }

  // ประกาย n เม็ด · to = จุดที่ดูดเข้าหา, orbit = แรงหมุนรอบจุดนั้น
  function burst(map, dirMap, n, o) {
    const count = Math.min(core.amount(n * 0.6), MAX_SPARK - sparks.length);
    for (let i = 0; i < count; i += 1) {
      const a = rand(0, Math.PI * 2);
      const r = o.ring ? rand(...o.ring) : rand(0, o.spread ?? 0.15);
      const p = map(o.at);
      const cone = o.cone ?? 0.35;
      const dir = o.dir
        ? new THREE.Vector3(...dirMap(o.dir)).normalize().add(new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(cone)).normalize()
        : new THREE.Vector3(Math.cos(a), rand(...(o.up ?? [-0.2, 1])), Math.sin(a)).normalize();
      sparks.push({
        p: new THREE.Vector3(p[0] + Math.cos(a) * r, p[1] + rand(0, o.tall ?? 0), p[2] + Math.sin(a) * r), v: dir.multiplyScalar(rand(...(o.speed ?? [1, 5]))),
        t: 0, life: rand(...(o.life ?? [0.3, 0.9])), s: rand(...(o.size ?? [0.018, 0.055])), c: rand() < (o.mix ?? 0.3) ? o.c2 : o.c1,
        g: o.g ?? 6, drag: o.drag ?? 1.6, to: o.to && new THREE.Vector3(...map(o.to)), pull: o.pull ?? 0, orbit: o.orbit ?? 0,
      });
    }
  }
  const gap = new THREE.Vector3();
  const side = new THREE.Vector3();
  function stepSparks(dt) {
    const { iP, iV, iC } = sparkMesh.geometry.attributes;
    sparks = sparks.filter((s) => (s.t += dt) < s.life);
    sparks.forEach((s, i) => {
      if (s.to) {
        gap.subVectors(s.to, s.p);
        const d = Math.max(0.25, gap.length());
        side.set(-gap.z, 0, gap.x).multiplyScalar(s.orbit / d);
        s.v.addScaledVector(gap.multiplyScalar(s.pull / d), dt).addScaledVector(side, dt);
      }
      s.v.y -= s.g * dt;
      s.v.multiplyScalar(Math.max(0, 1 - s.drag * dt));
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0.02 && s.v.y < 0) {
        s.p.y = 0.02;
        s.v.y *= -0.35;
      }
      const k = s.t / s.life;
      iP.setXYZW(i, s.p.x, s.p.y, s.p.z, s.s * (1 - k * 0.5));
      iV.setXYZ(i, s.v.x, s.v.y, s.v.z);
      iC.setXYZW(i, ...s.c, Math.min(1, k * 10) * (1 - k) ** 0.7);
    });
    sparkMesh.visible = sparks.length > 0 || warming > 0;
    // WebGL ข้ามการวาดถ้าจำนวนเป็นศูนย์ จึงส่งประกายใสหนึ่งชิ้นตอนเตรียม
    const prime = warming > 0 && sparks.length === 0;
    if (prime) {
      iP.setXYZW(0, 0, 0, 0, .001);
      iV.setXYZ(0, 0, 1, 0);
      iC.setXYZW(0, 0, 0, 0, 0);
    }
    sparkMesh.geometry.instanceCount = prime ? 1 : sparks.length;
    if (sparks.length || prime) iP.needsUpdate = iV.needsUpdate = iC.needsUpdate = true;
  }
  function release(it) {
    it.mesh.visible = false;
    free[it.f].push(it.mesh);
  }

  return {
    // y = พื้นที่คนออกท่ายืน (ลานราบ = 0)
    frame(x, z, ry = 0, y = 0) {
      const c = Math.cos(ry);
      const s = Math.sin(ry);
      const map = (p) => [x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c];
      const dirMap = (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
      const f = {
        put: (name, o) => put(map, ry, name, o),
        line: (name, a, b, o) => put(map, ry, name, { ...o, face: 'line', ends: typeof a === 'function' ? a : (k) => [a, num(b, k)] }),
        zap: (a, b, o) => put(map, ry, 'bolt', { a: (k) => 1 - k * k, w: 0.12, life: 0.25, order: 20, ...o, face: 'zig', ends: () => [a, b] }),
        burst: (n, o) => burst(map, dirMap, n, o),
        rock(n, { at, ...o }) {
          const p = map(at);
          kit.debris(p[0], p[2], { n, ...o });
        },
        light(at, lit, power, life) {
          stage.light(...map(at), lit, power, life);
        },
        // ร่างเงาเป็นตัวละครจริงของคนออกท่า · โมเดลยังไม่พร้อม = เงาแบบแผ่น
        ghost(e, { at, turn = 0, c, ...o }) {
          const [gx, gy, gz] = map(at);
          return stage.ghost(e, { x: gx, y: gy, z: gz, ry: ry + turn, lit: c.lit, ...o })
            ?? put(map, ry, 'echo', { ...c, at: [at[0], at[1] + 0.82, at[2]], size: [0.85, 0.95], life: o.life, order: 17 });
        },
        at: core.after,
        rnd: rand,
        map,
      };
      return f;
    },
    update() {
      const time = core.time();
      const dt = Math.max(0, time - last);
      last = time;
      const now = live;
      live = [];
      for (const it of now) {
        const t = nowOf(it.o);
        const k = (t - it.birth) / it.life;
        if (k >= 1 || (it.tail && t - it.cut >= it.tail)) release(it);
        else {
          place(it, Math.max(0, k), t);
          live.push(it);
        }
      }
      stepSparks(dt);
      if (warming > 0) {
        warming -= 1;
        // วาดชิ้นใสจริงสองเฟรมให้การ์ดจอเตรียม shader ไว้ ไม่กระตุกตอนออกท่าครั้งแรก
        for (const list of Object.values(free)) for (const mesh of list) mesh.visible = warming > 0;
      }
    },
    warm() {
      for (const f of Object.keys(F)) if (!free[f].length) free[f].push(build(f));
      for (const list of Object.values(free)) for (const mesh of list) mesh.material.uniforms.uA.value = 0;
      warming = 3;
    },
    clear() {
      for (const it of live) release(it);
      live = [];
      sparks = [];
      last = 0;
      stepSparks(0);
    },
    alive: () => live.length + sparks.length,
    draws: () => live.length + (sparks.length ? 1 : 0),
    dispose() {
      for (const mesh of made) {
        scene.remove(mesh);
        mesh.material.dispose();
      }
      scene.remove(sparkMesh);
      sparkMesh.geometry.dispose();
      sparkMesh.material.dispose();
      for (const g of Object.values(geo).flat()) g.dispose();
    },
  };
}
