// ชุดเดิม เกมไม่เรียกแล้ว (การ์ดใหม่อยู่ที่ vfx/guard.js) · เหลือไว้ให้หน้าแล็บเทียบเดิมกับใหม่
// เอฟเฟกต์การ์ดในลานประลอง: หน้าตาตามอาชีพ แต่ทุกแบบกว้างเท่ามุมที่กันได้จริง (BLOCK_ARC) และมีเส้นโค้งที่พื้นบอกขอบเขตเดียวกัน
// คนเล่นจึงเห็นว่ากันได้แค่ด้านหน้า โดนข้าง/หลังแล้วไม่งงว่าทำไมการ์ดไม่ช่วย
// อัศวิน = โล่ตราสามแผ่น · คนเถื่อน = กำแพงหินงัดจากพื้น · จอมเวท = วงเวทหมุน · นักธนู = พุ่มใบไม้กับลม · นักฆ่า = เงาดาบไขว้
// โดนบล็อก = กระเพื่อมและแขนยุบ · ปัดได้ = แตกหายแป๊บ · ช่วงสวนได้ = ประกายทองที่มือถืออาวุธ
// หน้าตาแบบการ์ตูนหมึกให้เข้ากับทั้งเว็บ: สีแบน ขอบหมึกเข้ม ไม่ใช้แสงเรือง (Man ไม่ชอบ glow)
import * as THREE from 'three';
import { BLOCK_ARC } from './arena-rules.js';

const HALF = BLOCK_ARC / 2; // องศา
const R = 0.78; // รัศมีจากกลางตัว
const INK_HEX = 0x181425;
const GOLD_HEX = 0xfee761;
const FADE_IN = 18; // ยกการ์ด = ขึ้นเร็ว
const FADE_OUT = 10;
const RIPPLE_MS = 180;
const SHATTER_MS = 260; // ปัดได้แล้วหายไปเท่านี้ก่อนกลับมา (ถ้ายังยกการ์ดอยู่)
const RAD = Math.PI / 180;

// ---------- ปั้นแผ่นโค้งรอบตัว ----------
function sheet() {
  const layers = { fill: { p: [], c: [], i: [] }, mark: { p: [], c: [], i: [] } }, ink = [];
  const wrap = (a, y, r) => [Math.sin(a * RAD) * r, y, Math.cos(a * RAD) * r];
  const push = (layer, point, shade) => {
    const l = layers[layer];
    l.p.push(...point); l.c.push(shade, shade, shade);
    return l.p.length / 3 - 1;
  };
  const stroke = (points) => { for (let k = 1; k < points.length; k++) ink.push(...points[k - 1], ...points[k]); };
  // แผ่นระหว่างขอบล่างกับขอบบนที่เปลี่ยนตามมุม
  function strip(layer, from, to, bottom, top, { r = R, line = true, step = 3 } = {}) {
    const n = Math.max(2, Math.ceil((to - from) / step)), low = [], high = [];
    let last = null;
    for (let k = 0; k <= n; k++) {
      const a = from + (to - from) * k / n, b = wrap(a, bottom(a), r), t = wrap(a, top(a), r);
      low.push(b); high.push(t);
      const here = [push(layer, b, .74), push(layer, t, 1)];
      if (last) layers[layer].i.push(last[0], here[0], last[1], here[0], here[1], last[1]);
      last = here;
    }
    if (line) stroke([...low, ...high.reverse(), low[0]]);
  }
  // รูปหลายเหลี่ยมนูนเล็ก ๆ (มุม, สูง)
  function poly(layer, points, { r = R, line = true, shade = 1 } = {}) {
    const mid = points.reduce((m, p) => [m[0] + p[0] / points.length, m[1] + p[1] / points.length], [0, 0]);
    const center = push(layer, wrap(...mid, r), shade);
    const ids = points.map((p, k) => push(layer, wrap(...p, r), shade * (k % 2 ? .82 : 1)));
    ids.forEach((id, k) => layers[layer].i.push(center, id, ids[(k + 1) % ids.length]));
    if (line) stroke([...points, points[0]].map((p) => wrap(...p, r)));
  }
  // วงกลมบนผิวโค้ง · หน่วยรัศมีเป็นเมตร
  const circle = (a, y, radius, n = 28, turn = 0) => Array.from({ length: n }, (_, k) => {
    const t = turn + k * Math.PI * 2 / n;
    return [a + Math.sin(t) * radius / R / RAD, y + Math.cos(t) * radius];
  });
  function ring(layer, a, y, radius, width, n = 28, r = R) {
    const outer = circle(a, y, radius, n), inner = circle(a, y, radius - width, n);
    for (let k = 0; k < n; k++) poly(layer, [outer[k], outer[(k + 1) % n], inner[(k + 1) % n], inner[k]], { r, line: false });
  }
  function bar(layer, from, to, width, r = R) {
    const dx = (to[0] - from[0]) * RAD * R, dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len * width / R / RAD, ny = dx / len * width;
    poly(layer, [[from[0] + nx, from[1] + ny], [to[0] + nx, to[1] + ny], [to[0] - nx, to[1] - ny], [from[0] - nx, from[1] - ny]], { r, line: false });
  }
  function finish() {
    // ขอบเขตจริงที่พื้น เหมือนกันทุกอาชีพ
    strip('mark', -HALF, HALF, () => .045, () => .075, { r: R + .02, line: false });
    for (const s of [-1, 1]) strip('mark', s * HALF - 1.2, s * HALF + 1.2, () => .045, () => .20, { r: R + .02, line: false, step: 2 });
    const geometry = ({ p, c, i }) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      g.setIndex(i);
      return g;
    };
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(ink, 3));
    return { fill: geometry(layers.fill), mark: geometry(layers.mark), ink: lines };
  }
  return { strip, poly, ring, bar, finish };
}

const BUILD = {
  // โล่ทรงว่าวตรงกลาง ปีกโล่สองข้าง ขอบโลหะและตราดาบ
  sword(s) {
    const kite = (inset) => [(a) => .34 + inset * 1.6 + .62 * Math.pow(Math.abs(a) / 29, 1.7), (a) => 1.50 - inset - .10 * Math.pow(Math.abs(a) / 29, 2) + .05 * Math.max(0, 1 - Math.abs(a) / 6)];
    s.strip('fill', -29, 29, ...kite(0), { r: R + .03 });
    s.strip('mark', -27, 27, (a) => kite(0)[1](a) - .075, (a) => kite(0)[1](a) - .035, { r: R + .036, line: false });
    s.strip('mark', -26, 26, (a) => kite(0)[0](a) + .05, (a) => kite(0)[0](a) + .09, { r: R + .036, line: false });
    s.bar('mark', [0, .62], [0, 1.30], .026, R + .04);
    s.bar('mark', [-11, 1.12], [11, 1.12], .026, R + .04);
    s.poly('mark', [[0, 1.24], [4, 1.12], [0, 1.0], [-4, 1.12]], { r: R + .045 });
    for (const f of [-1, 1]) {
      const at = (a) => (Math.abs(a) - 33) / (HALF - 33);
      const range = f < 0 ? [-HALF, -33] : [33, HALF];
      s.strip('fill', ...range, (a) => .62 + .14 * at(a), (a) => 1.36 - .26 * at(a) ** 1.4);
      s.strip('mark', ...range, (a) => 1.30 - .26 * at(a) ** 1.4, (a) => 1.33 - .26 * at(a) ** 1.4, { r: R + .006, line: false });
      for (const k of [.3, .62]) s.bar('mark', [f * (33 + k * (HALF - 33)), .72 + .1 * k], [f * (33 + k * (HALF - 33)), 1.22 - .16 * k], .012, R + .006);
    }
  },
  // หินเจ็ดก้อนไม่เท่ากัน มีรอยแยกสีไฟ
  hammer(s) {
    const tops = [.56, .82, 1.00, 1.12, .94, .86, .58], n = tops.length, w = HALF * 2 / n;
    tops.forEach((h, k) => {
      const a = -HALF + w * k, r = R + (k % 2 ? .07 : -.02), lean = (k % 3 - 1) * .10;
      const peak = (x) => { const u = (x - a) / w; return h - .20 * Math.abs(u - .42 - lean) - (u > .7 ? .07 : 0); };
      s.strip('fill', a + .6, a + w + 1.2, () => .02, peak, { r, step: w / 5 });
      const mid = a + w * .5;
      s.bar('mark', [mid - 2, .16], [mid + 2.4, h * .42], .013, r + .008);
      s.bar('mark', [mid + 2.4, h * .42], [mid - 1.6, h * .72], .011, r + .008);
      s.bar('mark', [mid + 2.4, h * .42], [mid + 5.5, h * .56], .008, r + .008);
    });
  },
  // วงเวทกลางหนึ่งวง ข้างละวงเล็ก เชื่อมด้วยแถบอักษร
  staff(s) {
    s.strip('fill', -HALF, HALF, (a) => .70 - .14 * Math.cos(a * RAD * 1.2), (a) => 1.24 + .14 * Math.cos(a * RAD * 1.2));
    s.ring('mark', 0, .98, .50, .030, 36, R + .02);
    for (const f of [-1, 1]) {
      s.ring('mark', f * 55, .97, .21, .020, 20, R + .012);
      s.poly('mark', [[f * 55, 1.10], [f * 55 + 6, .97], [f * 55, .84], [f * 55 - 6, .97]], { r: R + .014, line: false, shade: .9 });
    }
    for (let k = 0; k < 12; k++) {
      const a = -HALF + 5 + k * (HALF * 2 - 10) / 11;
      if (Math.abs(a) < 38 || Math.abs(Math.abs(a) - 55) < 16) continue;
      s.bar('mark', [a, .90], [a + 1.5, 1.05], .010, R + .012);
    }
  },
  // ใบไม้ซ้อนสองชั้นเป็นพุ่ม
  bow(s) {
    const leaf = (a, y, size, tilt, r) => {
      const u = [Math.sin(tilt), Math.cos(tilt)], v = [u[1], -u[0]];
      const at = (l, w) => [a + (u[0] * l + v[0] * w) * size / R / RAD, y + (u[1] * l + v[1] * w) * size];
      s.poly('fill', [at(1, 0), at(.62, .22), at(.18, .33), at(-.28, .27), at(-.62, 0), at(-.28, -.27), at(.18, -.33), at(.62, -.22)], { r });
      s.bar('mark', at(-.60, 0), at(.86, 0), .009, r + .008);
      for (const k of [-.15, .2, .5]) for (const f of [-1, 1]) s.bar('mark', at(k, 0), at(k + .20, f * .19 * (1.2 - k)), .005, r + .008);
    };
    for (let k = 0; k < 6; k++) { const a = -62 + k * 24.8; leaf(a, .86 - .0008 * Math.abs(a), .46, a * RAD * .55, R - .03); }
    for (let k = 0; k < 5; k++) { const a = -48 + k * 24; leaf(a, .62, .38, a * RAD * .8, R + .04); }
    s.strip('mark', -HALF, HALF, (a) => .50 + .07 * Math.sin(a * .09), (a) => .515 + .07 * Math.sin(a * .09) + .018 * Math.cos(a * RAD), { r: R + .07, line: false });
    s.strip('mark', -HALF * .8, HALF, (a) => 1.10 + .06 * Math.sin(a * .08 + 1), (a) => 1.112 + .06 * Math.sin(a * .08 + 1) + .014 * Math.cos(a * RAD), { r: R + .07, line: false });
  },
  // รอยดาบสองเส้นไขว้ เศษเงาลอยรอบ
  dagger(s) {
    for (const f of [-1, 1]) {
      const mid = (a) => .92 + f * .0076 * a, thick = (a) => .15 * Math.pow(Math.max(0, 1 - (a / HALF) ** 2), .7);
      s.strip('fill', -HALF, HALF, (a) => mid(a) - thick(a), (a) => mid(a) + thick(a) * .75, { r: R + f * .03 });
      s.strip('mark', -HALF * .9, HALF * .9, (a) => mid(a) + thick(a) * .35, (a) => mid(a) + thick(a) * .35 + .022 * (1 - Math.abs(a) / HALF), { r: R + f * .03 + .008, line: false });
    }
    for (const [a, y, k] of [[0, 1.42, 1], [-22, 1.30, .7], [22, 1.30, .7], [0, .42, .9], [-24, .52, .65], [24, .52, .65], [-60, .90, .6], [60, .90, .6]]) {
      s.poly('fill', [[a, y + .13 * k], [a + 4 * k, y], [a, y - .17 * k], [a - 4 * k, y]], { r: R + .05 });
      s.bar('mark', [a, y + .08 * k], [a, y - .10 * k], .006, R + .058);
    }
  },
};
const STYLE = {
  sword: { fill: 0x5f8fd8, mark: 0xffe2a0, opacity: .40 },
  hammer: { fill: 0x7d6a5c, mark: 0xffa24a, opacity: .82 },
  staff: { fill: 0xa06be0, mark: 0xf3dcff, opacity: .26 },
  bow: { fill: 0x6fae4a, mark: 0xeaf7b0, opacity: .74 },
  dagger: { fill: 0x4b2f73, mark: 0xe6b8ff, opacity: .66 },
};
export const GUARD_KINDS = Object.keys(STYLE);
const cache = new Map();
// geometry ใช้ร่วมทุกคน สร้างครั้งแรกที่มีคนถืออาวุธนั้นยกการ์ด
export function guardShape(kind) {
  if (!cache.has(kind)) {
    const s = sheet();
    BUILD[kind](s);
    cache.set(kind, s.finish());
  }
  return cache.get(kind);
}
let sigilGeometry;
// ลายแปดแฉกกลางวงเวท แยกชิ้นเพื่อให้หมุนได้
function sigil() {
  if (sigilGeometry) return sigilGeometry;
  const p = [], i = [];
  for (let t = 0; t < 2; t++) for (let k = 0; k < 4; k++) {
    const [a, b] = [k, k + 1].map((n) => (n / 2 + t / 4) * Math.PI);
    const at = (angle, r) => [Math.sin(angle) * r, Math.cos(angle) * r, 0];
    const n = p.length / 3;
    p.push(...at(a, .45), ...at(b, .45), ...at(b, .41), ...at(a, .41));
    i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  sigilGeometry = new THREE.BufferGeometry();
  sigilGeometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  sigilGeometry.setAttribute('color', new THREE.Float32BufferAttribute(p.map(() => 1), 3));
  sigilGeometry.setIndex(i);
  return sigilGeometry;
}

export function createGuardFx({ scene, fx, calm }) {
  const shields = new Map(); // id → ชิ้นส่วน + สถานะของคนนั้น
  const hand = new THREE.Vector3();
  const flat = (more) => ({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, ...more });

  function make(id) {
    const fill = new THREE.MeshBasicMaterial(flat({ vertexColors: true, side: THREE.DoubleSide }));
    const mark = new THREE.MeshBasicMaterial(flat({ vertexColors: true, side: THREE.DoubleSide }));
    const ink = new THREE.LineBasicMaterial(flat({ color: INK_HEX }));
    const group = new THREE.Group();
    const empty = new THREE.BufferGeometry();
    const parts = { fill: new THREE.Mesh(empty, fill), mark: new THREE.Mesh(empty, mark), ink: new THREE.LineSegments(empty, ink), spin: new THREE.Mesh(sigil(), mark) };
    parts.mark.renderOrder = 1;
    parts.spin.position.set(0, .98, R + .03);
    group.add(...Object.values(parts));
    group.visible = false;
    scene.add(group);
    const s = { group, parts, fill, mark, ink, kind: null, entry: null, k: 0, rippleAt: -Infinity, brokenUntil: 0, goldUntil: 0, sparkIn: 0 };
    shields.set(id, s);
    return s;
  }
  function style(s, entry) {
    const held = entry.av.held?.();
    const kind = Object.hasOwn(STYLE, held ?? '') ? held : 'sword';
    if (s.kind === kind) return;
    s.kind = kind;
    const shape = guardShape(kind);
    for (const name of ['fill', 'mark', 'ink']) s.parts[name].geometry = shape[name];
    s.parts.spin.visible = kind === 'staff';
  }

  // ทุกเฟรม: list = [{ id, entry, on }] คนในลานที่เราเห็น · on = ยกการ์ดอยู่ไหม
  function tick(dt, now, list) {
    const seen = new Set();
    for (const { id, entry, on } of list) {
      seen.add(id);
      const s = shields.get(id) ?? make(id);
      s.entry = entry;
      const want = on && now >= s.brokenUntil ? 1 : 0;
      const rate = want > s.k ? FADE_IN : FADE_OUT;
      s.k += (want - s.k) * Math.min(1, dt * rate);
      if (s.k < 0.01 && !want) s.k = 0;
      s.group.visible = s.k > 0;
      if (s.group.visible) place(s, entry, now);
      if (now < s.goldUntil) goldSparks(s, entry, dt);
    }
    for (const [id, s] of shields) if (!seen.has(id)) drop(id, s);
  }

  function place(s, entry, now) {
    style(s, entry);
    // กระเพื่อม: ขยายออกแล้วหด + ทึบขึ้นแป๊บหนึ่ง (เครื่องที่ตั้งลดการเคลื่อนไหว = แค่ทึบขึ้น ไม่ขยาย)
    const still = calm(), r = Math.max(0, 1 - (now - s.rippleAt) / RIPPLE_MS);
    const pulse = still ? 0 : Math.sin(r * Math.PI) * 0.12;
    const rise = still ? 1 : s.k; // หินงัดขึ้นจากพื้น ใบไม้ผลิ โล่กาง ตามจังหวะยกการ์ด
    s.group.position.set(entry.pos.x, entry.viewY, entry.pos.z);
    s.group.rotation.y = entry.ry;
    s.group.scale.set((.82 + .18 * rise) * (1 + pulse), s.kind === 'hammer' ? .15 + .85 * rise : .72 + .28 * rise, (.82 + .18 * rise) * (1 + pulse));
    if (s.parts.spin.visible && !still) s.parts.spin.rotation.z = now * .0011;
    const gold = now < s.goldUntil, look = STYLE[s.kind];
    s.fill.color.setHex(gold ? GOLD_HEX : look.fill);
    s.mark.color.setHex(gold ? 0xffffff : look.mark);
    s.fill.opacity = s.k * Math.min(.95, look.opacity + r * .30);
    s.mark.opacity = s.k * .95;
    s.ink.opacity = s.k * .9;
  }

  // ช่วงสวนได้: ประกายทองเล็กๆ ที่มือถืออาวุธ (ปล่อยทีละนิดตลอดช่วง) · ไม่มีโมเดล = ที่อก
  function goldSparks(s, entry, dt) {
    s.sparkIn -= dt;
    if (s.sparkIn > 0) return;
    s.sparkIn = 0.05;
    if (!entry.av.handPos?.(hand)) hand.set(entry.pos.x, entry.viewY + 1.1, entry.pos.z);
    fx.spark(hand.x, hand.y, hand.z, { n: 3, speed: 1.6, hex: GOLD_HEX, size: 0.8, life: 0.3 });
  }

  function drop(id, s) {
    scene.remove(s.group);
    for (const material of [s.fill, s.mark, s.ink]) material.dispose();
    shields.delete(id);
  }

  return {
    tick,
    // โดนบล็อก (ธรรมดา): กระเพื่อม และแขนรับแรงกระแทก
    ripple: (id) => {
      const s = shields.get(id);
      if (!s) return;
      s.rippleAt = performance.now();
      s.entry?.av.brace?.(1);
    },
    // ปัดได้: แตกหายทันที แล้วกลับมาเองถ้ายังยกการ์ดค้าง (เศษโล่ lounge-duel.js ยิงเอง)
    shatter: (id) => {
      const s = shields.get(id);
      if (!s) return;
      s.k = 0;
      s.group.visible = false;
      s.brokenUntil = performance.now() + SHATTER_MS;
      s.entry?.av.brace?.(.5);
    },
    // ช่วงสวนได้ ms (ของเราเท่านั้น คนอื่นไม่ต้องรู้)
    gold: (id, ms) => {
      const s = shields.get(id);
      if (s) s.goldUntil = performance.now() + ms;
    },
    clear: () => {
      for (const [id, s] of shields) drop(id, s);
    },
  };
}
