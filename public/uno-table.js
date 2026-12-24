// โต๊ะกับบัลลังก์ของห้อง UNO กลางอวกาศ และไพ่ที่เคลื่อนบนโต๊ะ
// โต๊ะกับเก้าอี้ใช้โลหะทอง หินดำ และผ้าน้ำเงินชุดเดียวกัน จึงดูเป็นของชิ้นเดียวกัน
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { backTexture, CARD_H, CARD_W, cardSheet, logoSheet, texture } from './uno-art.js';

export const SEAT_R = 2.52; // กลางเบาะถึงกลางโต๊ะ
export const SEAT_Y = 0.21; // ระดับรากของตัวละครตอนนั่ง ให้สะโพกแตะเบาะพอดี
const CHAIRS = 10;
const TOP = 1.13; // ผิวโต๊ะ มือและไพ่ใน tracks-hands.js วัดจากระดับนี้
const PILE_X = 0.42, DECK_X = -0.42;
const TAU = Math.PI * 2;
export const GLOW = { r: 0xff4453, b: 0x4a96ff, g: 0x45d680, y: 0xffd447 };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const GOLD = () => new THREE.MeshStandardMaterial({ color: 0xd9a548, roughness: 0.34, metalness: 0.55, emissive: 0x3a2408, emissiveIntensity: 0.7 });
const STONE = () => new THREE.MeshStandardMaterial({ color: 0x20243c, roughness: 0.42, metalness: 0.3, emissive: 0x060814 });
const VELVET = () => new THREE.MeshStandardMaterial({ color: 0x3b2f86, roughness: 0.9, emissive: 0x120d30 });
const GOLD_LINE = '#e7bd62';

// ---------- ผิวโต๊ะ: แผนที่ดาวฝังเส้นทอง ----------
function topSheet() {
  const S = 1024, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), pen = c.getContext('2d');
  const shade = pen.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S / 2);
  shade.addColorStop(0, '#1c2352');
  shade.addColorStop(0.62, '#11153a');
  shade.addColorStop(1, '#0a0c22');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, S, S);
  pen.translate(S / 2, S / 2);
  for (let i = 0; i < 420; i += 1) {
    const a = i * 2.39996, r = Math.sqrt(i / 420) * 500, big = i % 17 === 0;
    pen.fillStyle = `rgba(214,226,255,${big ? 0.85 : 0.18 + (i * 7 % 10) / 30})`;
    pen.beginPath();
    pen.arc(Math.cos(a) * r, Math.sin(a) * r, big ? 2.6 : 1.2, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = GOLD_LINE;
  for (const [r, w] of [[248, 4], [262, 1.5], [396, 1.5], [410, 4], [488, 7]]) {
    pen.lineWidth = w;
    pen.beginPath();
    pen.arc(0, 0, r, 0, TAU);
    pen.stroke();
  }
  // ขีดหน้าปัดรอบวง กับดาวแปดแฉกที่ทิศหลัก
  for (let i = 0; i < 120; i += 1) {
    const a = i / 120 * TAU, long = i % 10 === 0;
    pen.lineWidth = long ? 4 : 1.5;
    pen.beginPath();
    pen.moveTo(Math.cos(a) * 488, Math.sin(a) * 488);
    pen.lineTo(Math.cos(a) * (long ? 456 : 474), Math.sin(a) * (long ? 456 : 474));
    pen.stroke();
  }
  pen.fillStyle = GOLD_LINE;
  for (let i = 0; i < 8; i += 1) {
    pen.save();
    pen.rotate(i / 8 * TAU);
    pen.beginPath();
    pen.moveTo(0, -396);
    pen.lineTo(i % 2 ? 7 : 13, -330);
    pen.lineTo(0, i % 2 ? -300 : -266);
    pen.lineTo(i % 2 ? -7 : -13, -330);
    pen.fill();
    pen.restore();
  }
  return texture(c);
}
// ลูกศรบอกทิศการเล่น เป็นแถบขาวแล้วค่อยย้อมด้วยสีของไพ่
function flowSheet() {
  const S = 512, c = Object.assign(document.createElement('canvas'), { width: S, height: S }), pen = c.getContext('2d');
  pen.translate(S / 2, S / 2);
  pen.strokeStyle = pen.fillStyle = '#ffffff';
  pen.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    pen.save();
    pen.rotate(i * Math.PI / 2);
    for (let k = 0; k < 12; k += 1) {
      pen.globalAlpha = 0.12 + k / 11 * 0.88;
      pen.lineWidth = 5 + k * 0.6;
      pen.beginPath();
      pen.arc(0, 0, 234, k * 0.075, k * 0.075 + 0.05);
      pen.stroke();
    }
    pen.globalAlpha = 1;
    pen.rotate(12 * 0.075 + 0.02);
    pen.beginPath();
    pen.moveTo(218, -4);
    pen.lineTo(250, -4);
    pen.lineTo(234, 26);
    pen.fill();
    pen.restore();
  }
  return texture(c);
}

// ---------- บัลลังก์ ----------
const lathe = (points, segs = 40) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs);
const tube = (points, r, segs = 28, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, r, sides);
const merged = (list) => mergeGeometries(list.map((g) => {
  const flat = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(flat.attributes)) if (!['position', 'normal'].includes(name)) flat.deleteAttribute(name);
  return flat;
}));
function archShape(w, h, spring) {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.8, 0);
  s.lineTo(w * 0.8, 0);
  s.bezierCurveTo(w, spring * 0.5, w, spring, w * 0.92, spring);
  s.quadraticCurveTo(w * 0.6, h * 0.94, 0, h);
  s.quadraticCurveTo(-w * 0.6, h * 0.94, -w * 0.92, spring);
  s.bezierCurveTo(-w, spring, -w, spring * 0.5, -w * 0.8, 0);
  return s;
}
const slab = (shape, depth, bevel) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 });
// หันหน้าไปทาง -z (เข้าหาโต๊ะ) · จุดเริ่มอยู่กลางเบาะที่ระดับพื้น
function throneParts() {
  const back = (g) => g.rotateX(0.13).translate(0, 0.6, 0.4);
  const stone = merged([
    new THREE.BoxGeometry(0.98, 0.16, 0.9).translate(0, 0.5, 0.02),
    back(slab(archShape(0.5, 1.2, 0.78), 0.06, 0.03)),
    lathe([[0, 0.05], [0.12, 0.08], [0.2, 0.2], [0.46, 0.42], [0, 0.43]], 28),
  ]);
  const velvet = merged([
    new THREE.SphereGeometry(1, 28, 14).scale(0.44, 0.1, 0.42).translate(0, 0.585, -0.02),
    back(slab(archShape(0.38, 1.0, 0.66), 0.02, 0.04)).translate(0, 0.05, -0.075),
  ]);
  const rim = archShape(0.55, 1.28, 0.8).getPoints(12).map((p) => [p.x, p.y, 0.04]);
  const gold = [
    back(tube([...rim, rim[0]], 0.035, 80)),
    new THREE.TorusGeometry(0.47, 0.03, 8, 36).rotateX(Math.PI / 2).scale(1.05, 1, 0.98).translate(0, 0.43, 0.02),
    lathe([[0, -0.06], [0.05, 0], [0.13, 0.07], [0.1, 0.1], [0, 0.1]], 20),
  ];
  for (const s of [-1, 1]) {
    gold.push(tube([[s * 0.47, 0.56, 0.38], [s * 0.55, 0.88, 0.3], [s * 0.56, 0.93, -0.02], [s * 0.53, 0.86, -0.3], [s * 0.48, 0.58, -0.38]], 0.038));
    gold.push(new THREE.SphereGeometry(0.06, 14, 10).translate(s * 0.55, 0.92, -0.2));
    // ครีบโค้งข้างพนัก อ่านเป็นปีกของยานจากระยะไกล
    gold.push(back(tube([[s * 0.5, 0.5, 0.05], [s * 0.68, 0.78, 0.09], [s * 0.66, 1.12, 0.13]], 0.022, 18, 6)));
  }
  gold.push(back(new THREE.OctahedronGeometry(0.1).scale(0.8, 1.7, 0.5)).translate(0, 1.3, 0.17));
  return { stone, velvet, gold: merged(gold) };
}

function buildThrones(group, mats) {
  const parts = throneParts();
  const haloShape = new THREE.TorusGeometry(0.3, 0.016, 6, 48);
  const jetShape = new THREE.ConeGeometry(0.17, 0.42, 20, 1, true).rotateX(Math.PI).translate(0, -0.24, 0);
  return Array.from({ length: CHAIRS }, (_, i) => {
    const root = new THREE.Group();
    for (const key of ['stone', 'velvet', 'gold']) {
      const m = new THREE.Mesh(parts[key], mats[key]);
      m.castShadow = m.receiveShadow = true;
      root.add(m);
    }
    const halo = new THREE.Mesh(haloShape, new THREE.MeshBasicMaterial({ color: 0x8f86c8 }));
    halo.position.set(0, 2.0, 0.6);
    halo.rotation.x = 0.13;
    const jet = new THREE.Mesh(jetShape, new THREE.MeshBasicMaterial({ color: 0x7fb4ff, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide }));
    root.add(halo, jet);
    group.add(root);
    return { root, halo, jet, lit: 0, seed: i * 1.7 };
  });
}

function buildBody(group, mats) {
  const solid = (g, mat, y = 0) => {
    const m = new THREE.Mesh(g, mat);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  };
  solid(lathe([[0, 0.98], [1.98, 0.98], [2.12, 1.03], [2.14, 1.09], [2.05, 1.115], [0, 1.115]], 96), mats.stone);
  solid(new THREE.TorusGeometry(2.1, 0.045, 10, 120).rotateX(Math.PI / 2), mats.gold, 1.1);
  const top = new THREE.Mesh(new THREE.CircleGeometry(2.04, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: topSheet(), roughness: 0.55, emissive: 0xffffff, emissiveIntensity: 0.32 }));
  top.material.emissiveMap = top.material.map;
  top.position.y = TOP - 0.006;
  top.receiveShadow = true;
  group.add(top);
  // ฐาน: เสาแก้วคอดกลางในวงแหวนสองวงที่หมุนสวนกัน
  solid(lathe([[1.15, 0], [1.05, 0.09], [0.5, 0.2], [0.24, 0.48], [0.5, 0.78], [1.3, 0.98]], 64), mats.stone);
  for (const [r, y] of [[1.12, 0.06], [0.52, 0.2], [0.55, 0.8]]) solid(new THREE.TorusGeometry(r, 0.028, 8, 72).rotateX(Math.PI / 2), mats.gold, y);
  const core = solid(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: GLOW.y }), 0.5);
  const gimbals = [0.46, 0.55].map((r) => solid(new THREE.TorusGeometry(r, 0.022, 8, 72), mats.gold, 0.5));
  // เส้นไฟใต้ขอบโต๊ะกับลูกศรบนโต๊ะ ใช้สีของไพ่ที่กำลังเล่น
  const tint = new THREE.MeshBasicMaterial({ color: GLOW.y });
  solid(new THREE.TorusGeometry(2.13, 0.02, 6, 120).rotateX(Math.PI / 2), tint, 1.02).castShadow = false;
  const flow = new THREE.Mesh(new THREE.PlaneGeometry(2.78, 2.78).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: flowSheet(), transparent: true, depthWrite: false }));
  flow.position.y = TOP + 0.003;
  group.add(flow);
  return { core, gimbals, tint, flow };
}

function cardMesh(front) {
  const edge = new THREE.MeshBasicMaterial({ color: 0xe9e7f2 });
  const back = new THREE.MeshBasicMaterial({ map: backTexture() });
  return new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.012, 0.56 * CARD_H / CARD_W), [edge, edge, front ?? back, back, edge, edge]);
}

// ใช้หลังไพ่แบบเดียวกันทุกคน จึงไม่ต้องส่งข้อมูลไพ่ของคนอื่นมาทำภาพเคลื่อนไหว
function drawMotion(group) {
  const master = cardMesh();
  const pool = Array.from({ length: 12 }, () => {
    const card = master.clone();
    card.visible = false;
    group.add(card);
    return { card, seat: null };
  });
  let offset = 0;
  function deal(seat, count, delay) {
    if (reduced.matches || !seat) return;
    const start = performance.now() + delay;
    const shown = Math.min(pool.length, count);
    for (let i = 0; i < shown; i += 1) {
      const slot = pool[offset++ % pool.length];
      slot.spread = count === 1 ? 0 : (i % 2 ? -1 : 1) * (0.28 + 0.16 * (i % 3));
      slot.seat = seat;
      slot.start = start + i * Math.min(95, 650 / shown);
      slot.card.visible = false;
    }
  }
  function step(now) {
    for (const slot of pool) {
      if (!slot.seat) continue;
      const { card, seat, start } = slot;
      const t = (now - start) / 440;
      card.visible = t >= 0 && t < 1 && !reduced.matches;
      if (t >= 1 || reduced.matches) slot.seat = null;
      if (!card.visible) continue;
      const k = t * t * (3 - 2 * t), lateral = slot.spread * Math.sin(Math.PI * t);
      card.position.set(DECK_X + (seat.lx - DECK_X) * k + lateral * Math.cos(seat.turn), 1.42 + 3.1 * t * (1 - t), seat.lz * k - lateral * Math.sin(seat.turn));
      card.rotation.set(t * 0.7, (seat.turn - Math.PI) * k, 0.22 * Math.sin(t * Math.PI) + lateral, 'YXZ');
      card.scale.setScalar(1 - 0.42 * k);
    }
  }
  return { deal, step };
}

export function buildTable(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const mats = { gold: GOLD(), stone: STONE(), velvet: VELVET() };
  const { core, gimbals, tint, flow } = buildBody(group, mats);
  const chairs = buildThrones(group, mats);

  // กองจั่ว: ซ้อนเหลื่อมเล็กน้อยให้เห็นว่าเป็นไพ่หลายใบ
  for (let i = 0; i < 9; i += 1) {
    const card = cardMesh();
    card.position.set(DECK_X + Math.sin(i * 2.3) * 0.008, TOP + 0.012 + i * 0.02, Math.cos(i * 1.7) * 0.008);
    card.rotation.y = Math.sin(i * 3.1) * 0.03;
    card.castShadow = i === 0;
    group.add(card);
  }
  const screen = Object.assign(document.createElement('canvas'), { width: CARD_W, height: CARD_H });
  const map = texture(screen);
  const face = cardMesh(new THREE.MeshBasicMaterial({ map }));
  group.add(face);
  const REST = [PILE_X, TOP + 0.02, 0];
  face.position.set(...REST);
  function paint(card, suit) {
    screen.getContext('2d').drawImage(cardSheet(card, suit), 0, 0);
    map.needsUpdate = true;
  }

  // โลโก้ลอยเหนือกลางโต๊ะ ตอนยังไม่เริ่มและตอนมีคนประกาศ UNO
  const logo = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(logoSheet()), transparent: true, depthWrite: false }));
  logo.position.y = 2.1;
  group.add(logo);
  let callAt = -Infinity;

  const motion = drawMotion(group);
  let flight = null;
  function toss(seat) {
    flight = seat && !reduced.matches ? { seat, start: performance.now() } : null;
    moveCard();
  }
  function moveCard() {
    if (!flight || reduced.matches) {
      flight = null;
      face.position.set(...REST);
      face.rotation.set(0, 0, 0);
      return;
    }
    const k = Math.min(1, (performance.now() - flight.start) / 420), r = (1 - k) ** 2;
    face.position.set(PILE_X + (flight.seat.lx - PILE_X) * r, REST[1] + 0.43 * r + 2.5 * k * (1 - k), flight.seat.lz * r);
    face.rotation.set(0, r * 3.4, -0.45 * Math.sin(Math.PI * k));
    if (k === 1) flight = null;
  }

  const want = new THREE.Color(), idle = new THREE.Color(0x8f86c8), lit = new THREE.Color();
  let spin = 1;
  // state: { suit, direction, turn: ลำดับเก้าอี้ที่ถึงตา หรือ -1, live }
  function update(dt, state) {
    const now = performance.now(), t = reduced.matches ? 0 : now / 1000, k = 1 - Math.exp(-dt * 6);
    motion.step(now);
    moveCard();
    want.setHex(GLOW[state.suit] ?? 0xffd447);
    tint.color.lerp(want, k);
    core.material.color.copy(tint.color);
    flow.material.color.copy(tint.color);
    flow.visible = state.live;
    // กลับทิศ: ลูกศรพลิกแล้วหมุนสวนทางเดิม · สเกลผ่านศูนย์จึงเห็นเป็นการพลิกจริง
    spin += (state.direction - spin) * (1 - Math.exp(-dt * 5));
    flow.scale.x = -Math.sign(spin || 1) * Math.max(0.02, Math.abs(spin));
    if (!reduced.matches) {
      flow.rotation.y += dt * 0.5 * spin;
      core.rotation.y += dt;
      gimbals[0].rotation.set(t * 0.5, t * 0.35, 0);
      gimbals[1].rotation.set(-t * 0.4, 0, t * 0.55);
    }
    chairs.forEach((chair, i) => {
      if (!chair.root.visible) return;
      const mine = state.live && i === state.turn;
      chair.lit += ((mine ? 1 : 0) - chair.lit) * k;
      chair.halo.material.color.copy(idle).lerp(lit.copy(tint.color), chair.lit);
      chair.halo.scale.setScalar(1 + chair.lit * (0.3 + 0.05 * Math.sin(t * 5)));
      chair.jet.scale.y = 1 + 0.12 * Math.sin(t * 9 + chair.seed) + chair.lit * 0.5;
      chair.jet.material.color.copy(lit.setHex(0x7fb4ff)).lerp(tint.color, chair.lit);
    });
    const called = (now - callAt) / 1500, calling = called >= 0 && called < 1;
    logo.visible = !state.live || calling;
    if (logo.visible) {
      const pop = calling ? Math.min(1, called * 6) * (1.25 - 0.25 * Math.min(1, called * 4)) : 0.62;
      logo.scale.set(1.9 * pop, 1.33 * pop, 1);
      logo.position.y = (calling ? 2.3 + called * 0.9 : 1.9) + Math.sin(t * 1.3) * 0.05;
      logo.material.opacity = calling ? Math.min(1, (1 - called) * 3) : 1;
    }
  }
  return { group, chairs, paint, toss, update, deal: motion.deal, announce: () => { callAt = performance.now(); }, tint: tint.color };
}
