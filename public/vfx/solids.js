// ของแข็งสามมิติ: ก้อนหินกับผลึก · ระบายแสงเองสามโทน ไม่พึ่งไฟในฉาก จึงไม่ทำให้วัสดุอื่นต้องคอมไพล์ใหม่
import * as THREE from 'three';
import { standing, STONE } from './rock-geo.js';

const VERT = /* glsl */ `
attribute vec4 aHeat;
varying vec3 vWorld; varying vec3 vLocal; varying vec3 vTint; varying vec4 vHeat; varying float vTall;
void main() {
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
  // ลายหินยึดกับก้อน (คูณขนาดจริงเข้าไป ก้อนใหญ่ลายจึงไม่ยืด)
  vLocal = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) * 2.2;
  vWorld = w.xyz; vTint = instanceColor; vHeat = aHeat; vTall = position.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;
// aHeat.a: บวก = ความร้อนในร่องหิน ไล่จากโคน · ลบ = ขอบเรืองทั้งก้อน (ผลึก)
const FRAG = /* glsl */ `
varying vec3 vWorld; varying vec3 vLocal; varying vec3 vTint; varying vec4 vHeat; varying float vTall;
${STONE}
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 look = normalize(cameraPosition - vWorld);
  float lit = dot(n, normalize(vec3(.45, .8, .4)));
  float rim = 1. - clamp(dot(n, look), 0., 1.);
  vec3 col;
  if (vHeat.a < 0.) {
    float tone = lit > .45 ? 1.18 : lit > -.05 ? .78 : .46;
    col = mix(vTint * tone, vHeat.rgb, clamp(rim * rim + max(0., vTall - .55) * .7, 0., 1.) * -vHeat.a);
  } else {
    vec2 st = stoneAt(vLocal);
    float foot = smoothstep(-.05, .3, vTall);
    col = vTint * st.x * (.34 + .95 * max(0., lit) + .16 * (n.y * .5 + .5)) * mix(.5, 1., foot);
    col *= mix(.38, 1., smoothstep(.015, .06, st.y));                 // ร่องแตกมืด
    col += vec3(.16, .14, .12) * smoothstep(.55, .95, n.y) * st.x * .5; // ฝุ่นเกาะหน้าที่หงายขึ้น
    float heat = vHeat.a * clamp(1.25 - vTall * .85, 0., 1.);
    float glow = heat * (1. - smoothstep(.02, .05 + .17 * heat, st.y));
    col = mix(col, heatColor(glow * 1.05), smoothstep(.02, .3, glow));
    col += vec3(.5, .09, .01) * heat * exp(-max(0., vTall) * 5.);
  }
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}
`;

// ทรงตั้งโคนที่ 0 สูง 1 บิดนิด ๆ ให้ไม่เหมือนกรวยสำเร็จรูป
function pillar(sides, rings, twist) {
  const pos = [];
  const at = (ring, k) => {
    const [y, r, dx = 0] = rings[ring];
    const a = (k / sides) * Math.PI * 2 + ring * twist;
    const wob = 1 + 0.16 * Math.sin(k * 2.4 + ring * 1.7);
    return [Math.cos(a) * r * wob + dx, y, Math.sin(a) * r * wob];
  };
  for (let i = 0; i < rings.length - 1; i += 1) for (let k = 0; k < sides; k += 1) {
    const [a, b, c, d] = [at(i, k), at(i, k + 1), at(i + 1, k), at(i + 1, k + 1)];
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return geo;
}
const GEO = {
  rock: () => standing({ seed: 5, detail: 2, cuts: 15 }),
  crystal: () => pillar(5, [[-0.1, 0.32], [0.12, 0.5], [0.62, 0.4, 0.02], [1, 0.0, 0.06]], 0.12),
};

const m = new THREE.Matrix4();
const p = new THREE.Vector3();
const q = new THREE.Quaternion();
const lean = new THREE.Quaternion();
const s = new THREE.Vector3();
const axis = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const backOut = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;

export function createSolids(scene, { cap, order }) {
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false });
  const sets = Object.fromEntries(Object.entries(GEO).map(([kind, make]) => {
    const geo = make();
    const heat = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    geo.setAttribute('aHeat', heat);
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    mesh.count = 0;
    mesh.visible = false;
    scene.add(mesh);
    return [kind, { mesh, heat, list: [] }];
  }));

  // rise = แทงขึ้นจากพื้นแล้วค้าง · toss = กระเด็น เด้งพื้นหนึ่งที แล้วหด · held = เกาะตามที่สั่ง (ลูกยิง)
  function place(o, age) {
    const left = o.life - age;
    if (o.mode === 'rise') {
      const k = Math.min(1, age / 0.14);
      const grow = backOut(k) * Math.min(1, left / 0.22);
      p.set(o.x, o.y, o.z);
      q.setFromAxisAngle(axis.set(Math.cos(o.a), 0, -Math.sin(o.a)), o.lean).multiply(lean.setFromAxisAngle(UP, o.spin));
      s.set(o.w, Math.max(0.001, o.h * grow), o.d ?? o.w);
      return;
    }
    if (o.mode === 'toss') {
      const floor = o.w * 0.25;
      const land = (o.vy + Math.sqrt(o.vy * o.vy + 2 * o.g * Math.max(0.01, o.y - floor))) / o.g;
      const up = age < land ? o.y + o.vy * age - 0.5 * o.g * age * age : 0;
      const hop = age - land;
      const run = Math.min(age, land) + Math.max(0, 1 - Math.exp(-6 * Math.max(0, hop))) * 0.12;
      const small = o.vy * 0.22;
      p.set(o.x + o.vx * run, age < land ? up : floor + Math.max(0, small * hop - 0.5 * o.g * hop * hop), o.z + o.vz * run);
      q.setFromAxisAngle(axis.set(o.vz, 0.3, -o.vx).normalize(), o.spin * run);
      const k = Math.min(1, left / 0.2);
      s.set(o.w * k, o.h * k, o.w * k);
      return;
    }
    p.set(o.x, o.y, o.z);
    q.setFromAxisAngle(UP, o.ry ?? 0).multiply(lean.setFromAxisAngle(axis.set(1, 0, 0), o.pitch ?? Math.PI / 2)).multiply(lean.setFromAxisAngle(UP, (o.spin ?? 0) * age + (o.roll ?? 0)));
    const k = Math.min(1, age / 0.08 + 0.2) * Math.min(1, left / 0.08);
    s.set(o.w * k, o.h * k, (o.d ?? o.w) * k);
  }
  return {
    spawn(kind, o, now) {
      const { list } = sets[kind];
      if (list.length >= cap) list.shift();
      const item = { delay: 0, lean: 0, spin: 0, a: 0, ...o, birth: now + (o.delay ?? 0) };
      list.push(item);
      return item;
    },
    update(now) {
      for (const set of Object.values(sets)) {
        set.list = set.list.filter((o) => now < o.birth + o.life);
        let n = 0;
        for (const o of set.list) {
          if (now < o.birth) continue;
          place(o, now - o.birth);
          set.mesh.setMatrixAt(n, m.compose(p, q, s));
          set.mesh.setColorAt(n, o.body);
          // ก้อนหินเย็นลงตามเวลา โคนที่ร้อนค่อย ๆ กลับเป็นสีหิน
          const cool = o.glow > 0 ? o.glow * Math.max(0, 1 - (now - o.birth) / (o.cool ?? o.life)) : o.glow ?? 0;
          set.heat.setXYZW(n, o.core.r, o.core.g, o.core.b, cool);
          n += 1;
        }
        set.mesh.count = n;
        set.mesh.visible = n > 0;
        if (!n) continue;
        set.mesh.instanceMatrix.needsUpdate = set.mesh.instanceColor.needsUpdate = set.heat.needsUpdate = true;
      }
    },
    meshes: Object.values(sets).map((x) => x.mesh),
    alive: () => Object.values(sets).reduce((n, x) => n + x.list.length, 0),
    clear() {
      for (const set of Object.values(sets)) {
        set.list = [];
        set.mesh.count = 0;
        set.mesh.visible = false;
      }
    },
    dispose() {
      for (const { mesh } of Object.values(sets)) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.dispose();
      }
      mat.dispose();
    },
  };
}
