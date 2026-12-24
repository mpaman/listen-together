// ประกอบปีกเป็นชิ้นติดหลังตัวละคร: geometry แชร์ทุกคนต่อแบบ วัสดุแยกต่อคนต่อข้าง จึงย้อมสีและงออิสระ
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wingTones } from './lounge-palette.js';
import { bendable, wingShadow, wingUniforms } from './lounge-motion-wing.js';
import { feathered } from './lounge-wing-feather.js';
import { FORMS, formAngles } from './lounge-wing-forms.js';
import { createAura, softLight } from './lounge-wing-aura.js';

const ROLES = ['cloth', 'shell', 'trim', 'gleam', 'dark', 'leafVein']; // ลำดับต้องตรงกับ wingTones
const vector = (point) => new T.Vector3(...point);

// ---------- เครื่องมือปั้น ----------
function workshop() {
  const bins = Object.fromEntries(ROLES.map(role => [role, []]));
  // geometry ที่ใส่สีมาเองแล้ว เช่นแผ่นขน
  function raw(role, geo) {
    bins[role].push(geo.index ? geo.toNonIndexed() : geo);
    if (geo.index) geo.dispose();
  }
  function add(role, geo) {
    geo.setAttribute('color', new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    raw(role, geo);
  }
  function bead(role, point, radius) {
    add(role, new T.SphereGeometry(1, 10, 7).scale(...radius).translate(...point));
  }
  function rib(role, points, radius) {
    // หน้าตัดหยาบสำหรับเส้นเล็ก เพื่อลดงานวาดเมื่อหลายคนสวมปีกในฉากเดียว
    const fine = radius < .018;
    add(role, new T.TubeGeometry(new T.CatmullRomCurve3(points.map(vector)), (points.length - 1) * (fine ? 3 : 4), radius, fine ? 4 : 7, false));
  }
  const facet = (role, point, radius) => add(role, new T.IcosahedronGeometry(1, 0).scale(...radius).translate(...point));
  const ring = (role, point, radius, thickness) => add(role, new T.TorusGeometry(radius, thickness, 5, 22).translate(...point));
  // แฉกโลหะเรียวจากโคนถึงปลาย
  function plume(role, base, tip, width, ridge) {
    const span = vector(tip).sub(vector(base)), length = span.length();
    const geo = new T.ConeGeometry(1, length, 4).scale(width, 1, ridge).translate(0, length / 2, 0);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), span.normalize()));
    add(role, geo.translate(...base));
  }
  function finish() {
    return Object.entries(bins).flatMap(([role, geometries]) => {
      if (!geometries.length) return [];
      const result = mergeGeometries(geometries);
      for (const geometry of geometries) geometry.dispose();
      return [[role, result]];
    });
  }
  return { raw, bead, rib, facet, ring, plume, finish };
}

const cache = new Map();
function shapesFor(name, draw) {
  if (!cache.has(name)) {
    const w = workshop();
    draw(w);
    cache.set(name, w.finish());
  }
  return cache.get(name);
}
// แท่นยึดเริ่มจากหัวไหล่ด้านหลัง ปลายบานพับอยู่พ้นแนวผ้าคลุม
function drawHinge(w) {
  w.rib('shell', [[-.235, -.015, .30], [-.157, .035, .23], [-.067, .053, .105], [.01, .011, .005]], .043);
  w.rib('trim', [[-.218, .029, .293], [-.142, .070, .21], [-.057, .077, .102], [.016, .054, .02]], .016);
  w.bead('shell', [-.195, .025, .258], [.079, .081, .048]);
  w.bead('trim', [.032, .021, .032], [.072, .071, .064]);
  w.bead('gleam', [.039, .025, .086], [.028, .027, .013]);
}

function addPanels(parent, panels, id, materials, shadow) {
  for (const [role, geometry] of panels) {
    const mesh = new T.Mesh(geometry, materials[role]);
    mesh.name = 'wing-' + id + '-' + role;
    mesh.castShadow = mesh.receiveShadow = true;
    if (shadow) { mesh.customDepthMaterial = shadow; mesh.frustumCulled = false; } // งอใน shader กรอบเดิมจึงใช้คัดออกไม่ได้
    parent.add(mesh);
  }
}

// ---------- แสงที่ข้อปีกและประกายตามลม ----------
const MOTES = 10;
function focusLights(form) {
  const settings = { map: softLight(), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0, toneMapped: false };
  const center = new T.SpriteMaterial(settings);
  const mote = new T.PointsMaterial({ ...settings, size: .069, sizeAttenuation: true });
  const streams = [];
  function attach(hinge) {
    if (form.halo) {
      const spotlight = new T.Sprite(center);
      spotlight.name = 'wing-jewel-halo';
      spotlight.position.fromArray(form.spark);
      spotlight.scale.setScalar(form.halo);
      hinge.add(spotlight);
    }
    const geometry = new T.BufferGeometry();
    const position = new T.BufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position', position);
    const stream = new T.Points(geometry, mote);
    stream.name = 'wing-air-motes';
    stream.frustumCulled = false;
    hinge.add(stream);
    streams.push({ geometry, position, stream });
  }
  function update(open, time, pulse) {
    center.opacity = .34 + .29 * open + .68 * pulse;
    mote.opacity = .54 * T.MathUtils.smoothstep(open, .30, .96) + .42 * pulse;
    const [x, y, z] = form.spark;
    for (const { position, stream } of streams) {
      stream.visible = mote.opacity > .06;
      if (!stream.visible) continue;
      for (let i = 0; i < MOTES; i++) {
        const phase = (time * (.49 + .036 * (i % 4)) + i * .317) % 1, fan = (i % 5 - 2) * .172;
        position.setXYZ(i, x + .14 + phase * (.82 + .22 * open),
          y + phase * form.height * (.21 + fan) + Math.sin(phase * 4 + i) * .065,
          z - .15 - phase * (.11 + i % 3 * .040));
      }
      position.needsUpdate = true;
    }
  }
  function setColor(color) {
    center.color.copy(color);
    mote.color.copy(color).lerp(new T.Color(0xfff6dd), .19);
  }
  function dispose() {
    for (const { geometry } of streams) geometry.dispose();
    center.dispose();
    mote.dispose();
  }
  return { attach, update, setColor, dispose };
}

// ---------- วัสดุ ----------
function surfaceOf(form, role) {
  const metal = role === 'trim', glows = role === 'gleam';
  return new T.MeshStandardMaterial({
    color: form.colors[role], vertexColors: true, side: T.DoubleSide,
    roughness: glows ? .35 : metal ? .40 : form.gloss, metalness: metal ? form.metal : .04,
    emissive: glows ? form.colors[role] : 0x000000, emissiveIntensity: glows ? .54 : 1,
  });
}
function bendingSet(form, uniforms) {
  return Object.fromEntries(ROLES.map((role) => {
    const kind = form.feather[role];
    const material = bendable(surfaceOf(form, role), uniforms, kind ? new T.Color() : null);
    return [role, kind ? feathered(material, kind, form.light[role], form.lift) : material];
  }));
}
const TIP_OF = { cloth: 'leafVein', shell: 'cloth', leafVein: 'gleam' };
function paint(materials, tone) {
  for (const role of ROLES) {
    const material = materials[role], { tip, feather } = material.userData;
    material.color.setHex(tone(role));
    tip?.value.setHex(tone(TIP_OF[role] ?? 'trim'));
    if (role === 'gleam') material.emissive.copy(material.color);
    if (!feather) continue;
    feather.uGold.value.setHex(tone('trim'));
    feather.uSpot.value.setHex(tone('dark'));
    feather.uGlow.value.setHex(tone('gleam'));
  }
}

export function buildWardrobeWingRig(id) {
  if (!Object.hasOwn(FORMS, id)) return null;
  const form = FORMS[id], [folded, spread] = form.scale;
  const mount = new T.Group();
  mount.name = 'wardrobe-wings';
  mount.matrixAutoUpdate = false;
  const lights = focusLights(form);
  const fixed = Object.fromEntries(ROLES.map(role => [role, surfaceOf(form, role)]));

  // แต่ละข้างงอคนละจังหวะตอนเลี้ยว จึงมีชุดวัสดุของตัวเอง แต่ใช้โปรแกรม shader เดียวกัน
  function buildHinge(side, low, sideGroup) {
    const uniforms = wingUniforms(), materials = bendingSet(form, uniforms), shadow = wingShadow(uniforms);
    const hinge = new T.Group();
    hinge.rotation.order = 'YXZ';
    if (low) hinge.position.set(-.02, -.20, -.03);
    sideGroup.add(hinge);
    const part = low ? 'lower' : 'upper';
    addPanels(hinge, shapesFor(id + part, form[part]), id, materials, shadow);
    if (!low) lights.attach(hinge);
    return { hinge, side, low, uniforms, materials, shadow, angles: {} };
  }
  const hinges = [-1, 1].flatMap((side) => {
    const sideGroup = new T.Group();
    sideGroup.position.set(side * .53, 1.23, -.49);
    sideGroup.scale.x = side;
    mount.add(sideGroup);
    const pair = (form.lower ? [false, true] : [false]).map(low => buildHinge(side, low, sideGroup));
    addPanels(sideGroup, shapesFor('hinge', drawHinge), id + '-mount', fixed);
    return pair;
  });
  const aura = createAura(form.aura);
  mount.add(aura.group);
  const sets = [fixed, ...hinges.map(h => h.materials)];

  function setColor(value) {
    const tones = wingTones(value);
    const tone = (role) => (tones ? tones[ROLES.indexOf(role)] : form.colors[role]);
    for (const materials of sets) paint(materials, tone);
    aura.setColor(fixed.gleam.color, fixed.leafVein.color, fixed.cloth.color);
    fixed.shell.color.setHex(tone('trim')); // บานพับเป็นโลหะ ไม่ใช่สีขน
    lights.setColor(fixed.gleam.color);
  }
  setColor(0);

  let lastOpen = 0, lastTime = 0, pulse = 0;
  function update(open, clock, { flight = null, lying = 0 } = {}) {
    const elapsed = Math.max(0, Math.min(.15, clock - lastTime));
    // แสงแรงขึ้นตามจังหวะกดปีกจริง และตอนกางออกครั้งแรก
    pulse = Math.min(1, pulse * Math.exp(-6 * elapsed) + Math.max(0, open - lastOpen) * 2.4);
    lastOpen = open;
    lastTime = clock;
    const breath = Math.sin(clock * 1.5) * (1 - open), push = flight?.power ?? 0;
    // ขยับยืดปีกเองเป็นครั้งคราวตอนยืน
    const stretch = (1 - open) * (1 - lying) * Math.max(0, Math.sin(clock * .62)) ** 10;
    for (const { hinge, side, low, uniforms, materials, angles } of hinges) {
      formAngles(form, open, flight, side, low, { ...flight, lying, stretch }, angles);
      hinge.rotation.set(angles.x, angles.y + .025 * breath, angles.z + .018 * breath);
      hinge.scale.setScalar(T.MathUtils.lerp(folded, spread, open));
      uniforms.uBend.value.set(angles.tip, angles.fold, angles.twist, angles.flex);
      uniforms.uRipple.value.set(clock, open * (.35 + .65 * (flight?.cruise ?? 0)));
      for (const role in form.feather) materials[role].userData.feather.uLight.value.w = clock;
    }
    const glow = .56 + Math.sin(clock * 2.7) * .092 + .20 * open + .50 * Math.max(pulse, push);
    for (const materials of sets) materials.gleam.emissiveIntensity = glow;
    lights.update(open, clock, Math.max(pulse, push * .35));
    aura.update(open, clock, flight ?? undefined);
  }
  function dispose() {
    mount.removeFromParent();
    lights.dispose();
    aura.dispose();
    for (const materials of sets) for (const material of Object.values(materials)) material.dispose();
    for (const { shadow } of hinges) shadow.dispose();
  }
  return { id, mount, update, setColor, dispose };
}
