// ที่เก็บโมเดล 3 มิติของท่าใหม่: สร้างเตรียมไว้ตั้งแต่เข้าลาน หยิบมาใช้แล้วคืน จะได้ไม่กระตุกกลางท่า
// ขยับตามเวลาจริงของเกม (core.clock) ให้ตรงจุดโดนแม้ภาพกำลังค้าง
import * as THREE from 'three';
import { BACK_WING, backWing, boulder, crag, dragonHead, dragonLeg, fang, feather, HAND, handParts, hawkParts, hook, jelly, link, petal, PIECES, slab, stamp, star, warhammer, WING } from './model-geo.js';
import { surface } from './model-shader.js';

const RINGS = 110;
const SIDES = 12;
const STOCK = { dragon: 1, hawk: 1, hand: 1, rook: 1, knight: 1, queen: 1, jelly: 2, jaws: 1, chain: 1, slab: 5, boulder: 8, crag: 1, petals: 1, feathers: 1, wings: 1, stamp: 1, warhammer: 1, star: 5 };
const PETALS = 240;
const LINKS = 60;
const FANGS = 11;
const UP = new THREE.Vector3(0, 1, 0);
const LEGS = [[0.2, 1], [0.2, -1], [0.52, 1], [0.52, -1]]; // [ตรงไหนของตัว, ข้าง]
const num = (x, k) => (typeof x === 'function' ? x(k) : x);

export function createModels(scene, core, mood) {
  const free = Object.fromEntries(Object.keys(STOCK).map((k) => [k, []]));
  const all = [];
  const owned = [];
  let live = [];
  let warm = 3;
  const [v1, v2, v3, v4] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const [m1, q1, q2, e1, s1] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];

  const mesh = (geo, mat, shadow = true) => Object.assign(new THREE.Mesh(geo, mat), { frustumCulled: false, castShadow: shadow });
  const many = (geo, mat, n) => {
    const x = Object.assign(new THREE.InstancedMesh(geo, mat, n), { frustumCulled: false });
    x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return x;
  };

  // ---------- ตัวมังกร: ท่อที่ร้อยตามเส้นทาง คำนวณใหม่ทุกเฟรม ----------
  function dragonBody() {
    const n = RINGS * (SIDES + 1) + RINGS * 2;
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['glow', 1]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
    const idx = [];
    for (let i = 0; i < RINGS - 1; i += 1) {
      for (let j = 0; j < SIDES; j += 1) {
        const a = i * (SIDES + 1) + j;
        idx.push(a, a + SIDES + 1, a + 1, a + 1, a + SIDES + 1, a + SIDES + 2);
      }
      const f = RINGS * (SIDES + 1) + i * 2;
      idx.push(f, f + 1, f + 2, f + 1, f + 3, f + 2);
    }
    g.setIndex(idx);
    return g;
  }
  function poseBody(g, at, thick) {
    const { position: P, normal: N, uv, glow } = g.attributes;
    const side = v3.set(1, 0, 0);
    for (let i = 0; i < RINGS; i += 1) {
      const t = i / (RINGS - 1);
      const p = at(t);
      const q = at(Math.min(1, t + 0.012));
      const o = at(Math.max(0, t - 0.012));
      const dir = v1.set(o[0] - q[0], o[1] - q[1], o[2] - q[2]);
      if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
      dir.normalize();
      // ตั้งแกนข้างจากแนวราบ · ตอนพุ่งดิ่งไม่มีแนวราบให้อ้าง ใช้แกนของวงก่อนหน้าแทน ตัวจะได้ไม่บิด
      const flat = v2.crossVectors(UP, dir);
      if (flat.lengthSq() > 0.06) side.lerp(flat.normalize(), i ? 0.45 : 1);
      side.addScaledVector(dir, -side.dot(dir)).normalize();
      const up = v4.crossVectors(dir, side);
      const w = thick * p[3] * (0.72 + 0.5 * Math.sin(Math.min(1, t * 2.4 + 0.25) * Math.PI * 0.62)) * (1 - t ** 2.2 * 0.93);
      for (let j = 0; j <= SIDES; j += 1) {
        const a = (j / SIDES) * Math.PI * 2;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const n = i * (SIDES + 1) + j;
        const [nx, ny, nz] = [side.x * c + up.x * s, side.y * c + up.y * s, side.z * c + up.z * s];
        P.setXYZ(n, p[0] + nx * w, p[1] + ny * w, p[2] + nz * w);
        N.setXYZ(n, nx, ny, nz);
        uv.setXY(n, j / SIDES, i * 0.62);
      }
      const f = RINGS * (SIDES + 1) + i * 2;
      // ครีบหลังเป็นคลื่นต่อเนื่อง ปลายเอนไปทางหาง หางบานเป็นพู่
      const tall = w * (1.45 + 0.75 * ((i % 4) / 4)) + (t > 0.9 ? thick * 1.5 * p[3] * Math.sin((t - 0.9) * 31.4) : 0);
      P.setXYZ(f, p[0] + up.x * w * 0.8, p[1] + up.y * w * 0.8, p[2] + up.z * w * 0.8);
      P.setXYZ(f + 1, p[0] + up.x * tall + dir.x * -w * 0.9, p[1] + up.y * tall + dir.y * -w * 0.9, p[2] + up.z * tall + dir.z * -w * 0.9);
      for (const n of [f, f + 1]) {
        N.setXYZ(n, side.x, side.y, side.z);
        uv.setXY(n, 0.25, i * 0.62);
        glow.setX(n, 0.5);
      }
    }
    P.needsUpdate = N.needsUpdate = uv.needsUpdate = glow.needsUpdate = true;
  }

  // ---------- วิธีสร้างและวิธีขยับของแต่ละชนิด · pose(it, k, t) t = วินาทีตั้งแต่โผล่ ----------
  const shared = {};
  const once = (name, make) => (shared[name] ??= make());
  const BUILD = {
    dragon() {
      const { head, jaw } = once('head', dragonHead);
      const mat = surface('scale');
      const root = new THREE.Group();
      const skull = new THREE.Group();
      const chin = mesh(jaw, mat);
      chin.position.set(0, -0.17, 0.08);
      skull.add(mesh(head, mat), chin);
      const body = mesh(dragonBody(), mat);
      owned.push(body.geometry);
      const legs = LEGS.map(() => mesh(once('leg', dragonLeg), mat));
      root.add(body, skull, ...legs);
      return { root, mats: [mat], pose(it, k, t) {
        const { o } = it;
        const at = o.path(k); // at(0..1 หัวถึงหาง) → [x, y, z, หนา]
        poseBody(body.geometry, at, o.thick ?? 0.3);
        const [p, q] = [at(0), at(0.02)];
        skull.position.set(p[0], p[1], p[2]);
        skull.scale.setScalar(Math.max(0.001, (o.thick ?? 0.3) * 3.1 * p[3]));
        v1.set(2 * p[0] - q[0], 2 * p[1] - q[1], 2 * p[2] - q[2]);
        skull.lookAt(v1);
        chin.rotation.x = 0.15 + 0.6 * num(o.jaw ?? 0.6, k);
        // ขาสี่ข้างเกาะตามลำตัว แกว่งเหมือนว่ายอยู่ในลม
        legs.forEach((leg, i) => {
          const [q0, side] = LEGS[i];
          const a = at(q0);
          const b = at(q0 + 0.03);
          v1.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize();
          v2.crossVectors(UP, v1).normalize();
          const w = (o.thick ?? 0.3) * a[3];
          leg.position.set(a[0] + v2.x * side * w * 0.9, a[1] - w * 0.35, a[2] + v2.z * side * w * 0.9);
          leg.scale.setScalar(Math.max(0.001, w * 3));
          leg.lookAt(v3.set(leg.position.x + v1.x, leg.position.y + v1.y, leg.position.z + v1.z));
          leg.rotateX(0.5 + 0.55 * Math.sin(t * 7 + i * 1.7));
          leg.rotateZ(side * 0.35);
        });
      } };
    },
    // เหยี่ยว: กระพือตาม o.flap(k, t) = -1..1 · o.tuck 0..1 = หุบปีกตอนดิ่ง
    hawk() {
      const { body, inner, outer } = once('hawk', hawkParts);
      const mat = surface('feather');
      const root = new THREE.Group();
      const wings = [1, -1].map((side) => {
        const arm = new THREE.Group();
        const tip = new THREE.Group();
        arm.scale.x = side;
        arm.position.set(side * 0.14, 0.08, 0.1);
        tip.position.set(WING.inner, 0.02, 0);
        tip.add(mesh(outer, mat));
        arm.add(mesh(inner, mat), tip);
        root.add(arm);
        return { arm, tip, side };
      });
      root.add(mesh(body, mat));
      return { root, mats: [mat], pose(it, k, t) {
        const beat = it.o.flap(k, t);
        const lag = it.o.flap(k, t - 0.07);
        const tuck = num(it.o.tuck ?? 0, k);
        for (const { arm, tip, side } of wings) {
          arm.rotation.set(0, side * tuck * 1.05, side * (beat * 0.62 + 0.12) * (1 - tuck));
          tip.rotation.set(0, tuck * 0.9, (lag * 0.75 - 0.05) * (1 - tuck * 0.8));
        }
      } };
    },
    // ปีกคู่กลางหลัง · o.open(k) 0 = หุบแนบหลัง 1 = กางสุด · o.sweep(k) = กวาดไปหน้า (ลบ = ง้างไปหลัง)
    wings() {
      const { arm, hand } = once('wings', backWing);
      const mat = surface('feather');
      const root = new THREE.Group();
      const pair = [1, -1].map((side) => {
        const [a, h] = [new THREE.Group(), new THREE.Group()];
        a.scale.x = side;
        a.position.x = side * 0.09;
        h.position.set(BACK_WING.x, BACK_WING.y, 0);
        h.add(mesh(hand, mat));
        a.add(mesh(arm, mat), h);
        root.add(a);
        return { a, h, side };
      });
      return { root, mats: [mat], pose(it, k) {
        const open = num(it.o.open, k);
        const sweep = num(it.o.sweep ?? 0, k);
        for (const { a, h, side } of pair) {
          a.rotation.set(0, side * (0.42 * open - sweep), side * (0.55 * (1 - open)));
          h.rotation.set(0, -sweep * 0.55, -2.15 * (1 - open)); // ปลายปีกพับเก็บเข้าตัวก่อนกาง
        }
      } };
    },
    hand() {
      const { arm, bones } = once('hand', handParts);
      const mat = surface('rock', { flat: true, rough: 1.7 });
      const root = new THREE.Group();
      const tip = new THREE.Group();
      tip.add(mesh(arm, mat));
      root.add(tip);
      const fingers = [-1.15, -0.4, 0.4, 1.15, Math.PI].map((a, i) => {
        const base = new THREE.Group();
        base.position.set(Math.sin(a) * HAND.palm * 0.82, HAND.arm + 0.32, Math.cos(a) * HAND.palm * 0.82);
        base.rotation.y = a;
        const joints = [];
        let on = base;
        bones.slice(0, i === 4 ? 3 : 3).forEach((b, n) => {
          const j = new THREE.Group();
          j.position.y = n ? [0.92, 0.78][n - 1] : 0;
          j.scale.setScalar(n ? 1 : [0.86, 1.04, 1, 0.8, 1.16][i]);
          j.add(mesh(b, mat));
          on.add(j);
          joints.push(j);
          on = j;
        });
        tip.add(base);
        return joints;
      });
      return { root, mats: [mat], pose(it, k) {
        const { o } = it;
        const grip = num(o.grip, k); // 0 = กางออก, 1 = กำแน่น
        fingers.forEach((js, i) => js.forEach((j, n) => { j.rotation.x = [0.95, -0.25, -0.2][n] - grip * [0.72, 0.62, 0.62][n] - (i % 2) * 0.05; }));
        tip.rotation.x = num(o.tilt ?? 0, k);
        tip.position.y = num(o.rise ?? 0, k);
      } };
    },
    jaws() {
      const mat = surface('fang');
      const root = new THREE.Group();
      const rows = [0, 1].map(() => many(once('fang', fang), mat, FANGS));
      root.add(...rows);
      return { root, mats: [mat], pose(it, k) {
        const shut = num(it.o.shut, k);
        const R = it.o.radius;
        rows.forEach((row, up) => {
          for (let i = 0; i < FANGS; i += 1) {
            const a = ((i + up * 0.5) / FANGS) * Math.PI * 2;
            const size = (it.o.size ?? 1) * (0.8 + ((i * 7) % 5) * 0.09);
            const r = R * (1 - shut * 0.34);
            const y = up ? 5.4 - shut * 2.9 : -1.9 * size * (1 - Math.min(1, shut * 1.9)) - 0.1;
            q1.setFromAxisAngle(UP, a + Math.PI);
            q2.setFromEuler(e1.set(up ? Math.PI - 0.32 - shut * 0.35 : 0.05 + shut * 0.5, 0, 0));
            if (up) q1.setFromAxisAngle(UP, a);
            row.setMatrixAt(i, m1.compose(v1.set(Math.sin(a) * r, y, Math.cos(a) * r), q1.multiply(q2), s1.setScalar(size * (up ? 1.15 : 1))));
          }
          row.instanceMatrix.needsUpdate = true;
        });
      } };
    },
    chain() {
      const mat = surface('steel');
      const root = new THREE.Group();
      const links = many(once('link', link), mat, LINKS);
      const blade = mesh(once('hook', hook), mat);
      root.add(links, blade);
      return { root, mats: [mat], pose(it, k) {
        const { pts, tip } = it.o.line(k); // เส้นกลางของโซ่เป็นพิกัดในฉาก
        const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
        const n = Math.min(LINKS, Math.max(2, Math.round(curve.getLength() / 0.155)));
        links.count = n;
        for (let i = 0; i < n; i += 1) {
          const t = (i + 0.5) / n;
          q1.setFromUnitVectors(UP, curve.getTangentAt(t, v1)).multiply(q2.setFromAxisAngle(UP, (i % 2) * (Math.PI / 2) + 0.4));
          links.setMatrixAt(i, m1.compose(curve.getPointAt(t, v2), q1, s1.setScalar(1)));
        }
        links.instanceMatrix.needsUpdate = true;
        blade.position.copy(curve.getPointAt(1, v2));
        blade.lookAt(v2.add(tip ? v1.set(...tip) : curve.getTangentAt(1, v1)));
      } };
    },
    petals: (name = 'petal', make = petal) => {
      const mat = surface(name);
      const root = many(once(name, make), mat, PETALS);
      const seed = Array.from({ length: PETALS }, () => Array.from({ length: 5 }, () => core.rand()));
      return { root, mats: [mat], pose(it, k, t) {
        const n = core.amount(it.o.n ?? PETALS);
        root.count = Math.min(PETALS, n);
        for (let i = 0; i < root.count; i += 1) {
          const s = seed[i];
          const p = it.o.fly(s, k, t); // [x, y, z, ขนาด]
          q1.setFromEuler(e1.set(s[1] * 6 + t * (2 + s[2] * 5), s[3] * 6 + t * (1 + s[4] * 4), s[0] * 6 + t * 2));
          root.setMatrixAt(i, m1.compose(v1.set(p[0], Math.max(0.03, p[1]), p[2]), q1, s1.setScalar(Math.max(0.001, p[3] * (0.7 + s[2] * 0.7)))));
        }
        root.instanceMatrix.needsUpdate = true;
      } };
    },
  };
  const simple = (name, make, kind, opt, shadow) => () => {
    const mat = surface(kind, opt);
    return { root: mesh(once(name, make), mat, shadow), mats: [mat], pose() {} };
  };
  for (const name of Object.keys(PIECES)) BUILD[name] = simple(name, PIECES[name], 'marble', {});
  BUILD.jelly = simple('jelly', jelly, 'jelly', {}, false);
  BUILD.warhammer = simple('warhammer', warhammer, 'steel');
  BUILD.feathers = () => BUILD.petals('feather', feather);
  BUILD.stamp = simple('stamp', stamp, 'marble');
  BUILD.star = simple('star', star, 'steel', {}, false);
  BUILD.slab = simple('slab', slab, 'rock', { flat: true, rough: 2 });
  BUILD.boulder = simple('boulder', boulder, 'rock', { flat: true, rough: 2.2 });
  BUILD.crag = simple('crag', crag, 'rock', { flat: true, rough: 1.9 });

  function make(kind) {
    const it = { kind, ...BUILD[kind]() };
    if (kind === 'jelly') it.root.renderOrder = 17;
    it.root.visible = false;
    scene.add(it.root);
    all.push(it);
    return it;
  }
  for (const [kind, n] of Object.entries(STOCK)) for (let i = 0; i < n; i += 1) free[kind].push(make(kind));

  function place(it, k, t) {
    const { o, root } = it;
    if (o.at) {
      const p = o.map(num(o.at, k));
      const s = num(o.size ?? 1, k);
      root.position.set(p[0], p[1], p[2]);
      if (Array.isArray(s)) root.scale.set(...s.map((x) => Math.max(1e-3, x)));
      else root.scale.setScalar(Math.max(1e-3, s));
      root.rotation.set(...(o.tip ? num(o.tip, k) : [0, 0, 0]));
      root.quaternion.premultiply(q1.setFromAxisAngle(UP, (o.ry ?? 0) + num(o.turn ?? 0, k)));
    }
    it.pose(it, k, t);
    for (const { uniforms: u } of it.mats) {
      u.uT.value = core.clock();
      u.uP.value = num(o.heat ?? 0.4, k);
      u.uK.value = num(o.melt ?? 0, k);
      u.uInk.value = num(o.flash ?? 0, k);
      u.uA.value = it.kind === 'jelly' ? num(o.a ?? 1, k) : mood().dim;
    }
  }
  function drop(it) {
    it.root.visible = false;
    free[it.kind].push(it);
  }
  return {
    // o = { life, c, body สีเนื้อ, at/size/turn/tip (ฟังก์ชันของ 0..1), heat, melt, flash, map แปลงพิกัดของคนออกท่า }
    spawn(kind, o) {
      const it = free[kind].pop() ?? make(kind);
      it.o = { map: (p) => p, ...o };
      it.birth = core.clock();
      it.life = o.life;
      for (const { uniforms: u } of it.mats) {
        u.uC1.value.setRGB(...o.c.c1);
        u.uC2.value.setRGB(...o.c.c2);
        u.uB.value.setRGB(...(o.body ?? [0.05, 0.05, 0.07]));
        u.uS.value = o.seed ?? core.rand(0, 20);
      }
      live.push(it);
      if (!o.at) {
        it.root.position.set(0, 0, 0);
        it.root.quaternion.identity();
        it.root.scale.setScalar(1);
      }
      place(it, 0, 0);
      it.root.visible = true;
      return { end: (tail = 0.2) => { it.life = Math.min(it.life, core.clock() - it.birth + tail); } };
    },
    update() {
      const now = core.clock();
      const list = live;
      live = [];
      for (const it of list) {
        const t = now - it.birth;
        if (t >= it.life) drop(it);
        else {
          place(it, t / it.o.life, t);
          live.push(it);
        }
      }
      if (warm > 0) {
        warm -= 1;
        // วาดจริงสองเฟรมแรกให้การ์ดจอเตรียมไว้ · ย่อจนมองไม่เห็น
        for (const it of all) if (!live.includes(it)) {
          it.root.visible = warm > 0;
          it.root.scale.setScalar(1e-3);
        }
      }
    },
    alive: () => live.length,
    clear() {
      for (const it of live) drop(it);
      live = [];
    },
    dispose() {
      for (const it of all) {
        scene.remove(it.root);
        for (const m of it.mats) m.dispose();
        it.root.traverse((x) => x.isInstancedMesh && x.dispose());
      }
      for (const g of [...owned, ...Object.values(shared).flatMap((x) => (x.isBufferGeometry ? [x] : Object.values(x).flat()))]) g.dispose();
    },
  };
}
