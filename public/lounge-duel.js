// ลานประลอง 1v1 ฝั่งหน้าเว็บ: วาดลาน + ลูกธนู/ลูกไฟ + แถบเลือด/สตามินา + ช่องอาวุธ/สกิลอาชีพ + ป้ายแพ้ชนะ
// ท่าของเรา (ตี/บล็อก/กลิ้ง/สกิล) เล่นทันทีในเครื่อง แล้วค่อยบอก server · server ตัดสินสตามินา/ดาเมจจริง
// สตามินาใช้แค่กลิ้ง · แดชปิดไว้ (DASH_ENABLED ใน arena-rules.js)
// server ตัดสินดาเมจเอง หน้าเว็บมีหน้าที่ "โชว์" + ส่งตำแหน่ง/การกดโจมตีของเรา
// ลานอยู่ในฉากเดียวกับลานฟังเพลงแต่ไกลออกไป (ARENA_ORIGIN) → หมอกบังลานฟังเพลงให้เอง ไม่ต้องสร้างฉากใหม่
// พิกัดที่ส่งกับ server = พิกัดในลาน (กลางลาน 0,0) · ในฉาก = บวก ARENA_ORIGIN
import { BIG_THEMES, bigTile, gateBeams, outerParts, propParts } from './arena-props.js';
import { createMinimap } from './duel-minimap.js';
import * as THREE from 'three';
import { surfaceDetail, withSurface } from './lounge-surface.js';
import { createSkillFx } from './lounge-skillfx.js';
import { createDuelVfx, createStorm } from './duel-vfx.js';
import { pushSize } from './camera-push.js';
import { createBodyFx } from './lounge-duelbody.js';
import { createDuelField, ORB_NAMES } from './lounge-duelfield.js';
import { createDuelWonders } from './lounge-duelwonders.js';
import { CHARGE_KEY, createDuelAim } from './lounge-duelaim.js';
import { reachOf, shortIfFacing, shortOf } from './duel-reach.js';
import { createStatusBook, headIcons, renderChips } from './duel-status.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildItem, animateItem } from './lounge-items.js';
import { createAvatar } from './lounge-model.js';
import { readSkills, saveSkills } from './duel-loadout.js';
import { createThrownWeapon } from './thrown-weapon.js';
import { skillOmens } from './duel-omens.js';
import {
  aimedSpec, FFA, halfOf, isBigMap, STORM, withWalls, ARENA_MAPS, attackSpec, castPoint, BLOCK_MOVE, BODY_RADIUS, canPlunge, CHARGE, chargePower, CHARGES, clampArena, CLASS_CHARGE, CLASS_NAMES, COMBO_WINDOW, GAUGE, PASSIVES, cleanSkills, placeSkill, SKILL_POOL, formOf, placeReach, sameSkill, skillOf, slotOf, throwPoint, nextComboStep, DASH_DIST, DASH_ENABLED, DASH_MS, hpMaxOf, inPillar, farthestSpot, leapLanding, linePoints, obstaclesOf, PLUNGE, plungeBusy, PLUNGES, plungeWindup, POTION, RESULT_MS, RIPOSTE,
  MIRE_MOVE, pullSpeed, ROLL_MS, slideSpeed, SKILL_RECOVER_MS, SKILLS, SLOW_MOVE, STAMINA, SWAP_MS, WEAPON_KINDS, WEAPONS, REVIVE, STATUSES, TEAMS,
} from './arena-rules.js';
import { boxBlocks, wallBlocks } from './arena-view.js';
import { arenaCostume, arenaTints } from './arena-outfit.js';
import { actionOf, labelOf, mouseSwapped, skillKeys } from './keybinds.js';
import { setSettings, settings } from './lounge-settings.js';
import { icon } from './game-icons.js';
import { createLockMark } from './duel-lock.js';
import { createSkillBar, PASSIVE_HTML, SKILLBAR_HTML, skillImage } from './duel-skillbar.js';
import { classRows, hitLabel, MISS_TIPS, missTipForHit, shouldTip } from './duel-text.js';
import { skillCardHtml } from './duel-guide.js';

export const ARENA_ORIGIN = { x: 0, z: 150 };
const AIM_ASSIST = Math.cos((60 * Math.PI) / 180); // คู่อยู่ในมุม ±60° จากที่หัน → หันไปหาคู่ให้เอง
const DMG_FLOAT_MS = 900;
const TIP_CLOSE_MS = 6000; // มีปุ่มปิด ให้ทันอ่านและกด (เริ่มตีก่อน = หายทันที)
const HINT_MS = 5000; // คำใบ้เมาส์ตอนเริ่มแมตช์
const TIP_MS = 4000; // คำแนะนำในลาน โชว์แป๊บเดียวพอ
// สีประจำอาชีพ (ไอคอนในช่อง/วงเอฟเฟกต์สกิล) · ตรงกับการ์ดเลือกอาชีพใน style.css
export const CLASS_COLORS = { sword: '#c0cbdc', shield: '#60a5fa', hammer: '#f97316', spear: '#facc15', bow: '#4ade80', staff: '#fb7185', dagger: '#a78bfa' };
const REACH_COLORS = { ...CLASS_COLORS, sword: '#4f86ff' }; // สีเทาของนักดาบกลืนกับพื้นหินและหิมะ
const hexOf = (css) => Number.parseInt(css.slice(1), 16);
const FACE_HOLD_MS = 260; // หลังโดนจริงแล้วยังหันทางที่ฟันอีกแป๊บ (ไม่งั้นเดินตีแล้วตัวหมุนกลับทางเดินกลางท่า)
const LOW_STAMINA = STAMINA.roll; // ต่ำกว่านี้ = กลิ้งไม่ได้ → แถบเปลี่ยนสีเตือน
export const ARENA_SPEED = 4.2; // ในลานไม่มีวิ่ง → เดินเร็วกว่าลานฟังเพลงนิดนึง
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// ท่าตีทุกแบบ (ใช้กันท่าสะดุ้งมาทับกลางท่า)
const ATTACK_ANIMS = new Set(['jab', 'slash', 'stab', 'slam', 'shoot', 'cast', 'slice', 'chop', 'dslice', 'dchop', 'hslice', 'spinslam', 'kick', 'punchb']);
// ท่าหนัก (จังหวะ 3 ของคอมโบ / ท่าชาร์จ) โดนแล้วภาพค้างนานกว่าตีปกติ + จอสั่น
const HEAVY_HITSTOP = 0.13;
const PERFECT_HITSTOP = 0.14; // ปัดได้ = ภาพค้างนานกว่าตีปกติ ให้เป็นช็อตที่รู้สึกได้
// ขอบจอแดงเมื่อเลือดเราเหลือไม่ถึงเท่านี้ (สัดส่วนของเลือดเต็ม) · ต่ำกว่า CRITICAL = แดงเต้นเป็นจังหวะ
const LOW_HP = 0.35;
const ROW_LOW = 0.3; // หลอดเลือดเปลี่ยนสีเตือน
const maxHp = (f) => f.hpMax ?? hpMaxOf(f.cls ?? f.weapon);
const hpPct = (f) => Math.min(1, Math.max(0, f.hp) / maxHp(f));
const CRITICAL_HP = 0.15;
// ท่าปิดเกม (น็อกเท่านั้น): ผู้ชนะพุ่งไปยืนข้างผู้แพ้ → กระโดดทุบ → ผู้แพ้ล้ม → ค่อยขึ้นป้ายผล
// ทั้งสองเครื่องเล่นเองจาก duel:end (ไม่ต้องรอ server ส่งตำแหน่ง) จึงเห็นเหมือนกันทั้งสองฝั่ง
const FINISH = { gap: 1.1, approachMin: 220, approachMax: 520, sec: 1.5, hitAt: 0.62, bannerAfter: 750 };
// มุมป้ายผลบอกเหตุที่จบ (รวมไว้ในป้ายเดียวกับแพ้ชนะ ไม่มีป้าย K.O. แยกแล้ว · Man 11-30)
const WHY_STAMP = { ko: 'K.O.', time: 'TIME UP', left: 'OPPONENT LEFT' };
// ท่าลอยล้ม: ตัวลอยขึ้นแล้วตกพอดีกับเวลาที่ server ล็อกไว้
const HOP_Y = 1.1;

// ชื่อคู่แข่งขัน: "เอ ปะทะ บี" · 2v2 = "เอ, บี ปะทะ ซี, ดี"
const versus = (m) => m.ffa ? `${m.fighters.map((f) => f.name).join(', ')} สู้จนเหลือคนสุดท้าย` : [0, 1].map((team) => m.fighters.filter((f) => f.team === team).map((f) => f.name).join(', ')).join(' ปะทะ ');
// ท่าที่จุดโดนรู้จริงแค่ server (เงา รอยแยก จุดย้อนเวลา ศูนย์กลางวง): ของเราเล่นท่าทางทันที ภาพรอ server ยืนยัน
// วาดเดาไปก่อนแล้วผิดที่ = คนกดเห็นวงเตือนคนละจุดกับที่โดนจริง
const CONFIRMED = new Set(['scroll', 'inkring', 'buff', 'doom', 'pillar', 'hawk', 'drake', 'burst', 'strip', 'shadow', 'flurry', 'area', 'path', 'rewind', 'loom', 'ink', 'wall', 'grab', 'jelly', 'chess', 'stars']);
const DASHES = new Set(['leap', 'hop']);
const HOP_LEAN = 0.5; // ตัวเอนหลังตามแรงระเบิดลม (เรเดียน) // ตัวคนลอยไปเองช่วงง้าง ขาถูกตรึงใช้ไม่ได้
const AGAIN_HINT = { inkline: 'ลากเส้นที่สอง', rockwall: 'ดันกำแพงใส่คู่', orbit: 'เหวี่ยงวงดาวออกไป', stormpillar: 'เรียกค้อนพุ่งกลับ', hawk: 'สั่งเหยี่ยวโฉบ', winddrake: 'สั่งมังกรเลี้ยว', inkworld: 'ประทับตราแดง' };
const AIM_AGAIN = new Set(['hawk', 'winddrake', 'inkworld']); // กดซ้ำแล้วยังเล็งจุดได้
const WARP_POSE = { deathmark: ['dslice', 0.45, 0.05],  redmoon: ['dchop', 0.7, 0.26], riftstep: ['hslice', 0.45, 0.05], nightline: ['dslice', 0.5, 0.06], inkline: ['dslice', 0.45, 0.05] };
const ROOT_LOOKS = { trap: 'vine', bloodweb: 'none' };
const TRY_GAP_MS = 280;
const CARD_MS = 6000; // กดเลขเปลี่ยนสกิลตอนล็อกเมาส์ ชี้ไม่ได้ การ์ดจึงขึ้นเองแล้วหายเอง
const SLOT_ACTION = { q: 'skill', r: 'skillR', v: 'skillV' }; // ช่องสกิล → ชื่อปุ่มใน keybinds
const VANISH_LEAD_MS = 140; // ควันขึ้นก่อนแล้วตัวค่อยหาย
const REVIVE_SEGS = 40;

const freshCds = () => ({ q: { at: 0, total: 1 }, r: { at: 0, total: 1 } });
const toWorld = (x, z) => ({ x: x + ARENA_ORIGIN.x, z: z + ARENA_ORIGIN.z });
const toLocal = (x, z) => ({ x: x - ARENA_ORIGIN.x, z: z - ARENA_ORIGIN.z });

// สิ่งกีดขวางของแผนที่ที่กำลังสู้ (เปลี่ยนทุกแมตช์ตามที่ server สุ่ม)
let mapObstacles = obstaclesOf('stone');
let obstacles = mapObstacles;
// กำแพงภูผาของผู้เล่นกันเดินเหมือนเสาของแผนที่
const setWalls = (boxes) => { obstacles = withWalls(mapObstacles, boxes); };

// หน้าตาแต่ละแผนที่: สีพื้นสลับ 2 สี + วงกลาง · กำแพง · สิ่งกีดขวาง · ของบนหัวสิ่งกีดขวาง · ฝุ่นตอนวิ่ง
// ลานหิน = ม่วงเทาเดิม · ซากปราสาท = ทรายส้ม หินทรายแตกๆ · ทุ่งหิมะ = ขาวฟ้า หินมีหิมะคลุม
const MAP_THEMES = {
  ...BIG_THEMES,
  stone: { tiles: [0x5a6988, 0x4a5675], center: 0xb55088, wall: 0x3a4466, block: 0x8b9bb4, cap: 0xfeae34, trim: 0xfeae34, base: 0x4f5b79, dust: 0x8b9bb4, capStyle: 'slab' },
  ruins: { tiles: [0xc28569, 0xb07258], center: 0xe4a672, wall: 0x8f563b, block: 0xd9a066, cap: 0xbe7d50, trim: 0x733e39, base: 0x9c654e, dust: 0xe4a672, capStyle: 'broken' },
  snow: { tiles: [0xe8f1ff, 0xd4e3f5], center: 0x8bd3e6, wall: 0x9badb7, block: 0x6b7a99, cap: 0xffffff, trim: 0x8bd3e6, base: 0xb4c4da, dust: 0xffffff, capStyle: 'snow' },
};

// พื้นดินของลาน (หน้าตาเดียวกับของลานฟังเพลง ให้ lounge.js สลับใช้แทนกันได้)
export const ARENA_LAND = {
  clampX: (x) => ARENA_ORIGIN.x + clampArena(x - ARENA_ORIGIN.x, halfOf(mapObstacles)),
  clampZ: (z) => ARENA_ORIGIN.z + clampArena(z - ARENA_ORIGIN.z, halfOf(mapObstacles)),
  supportAt: () => 0,
  groundAt: () => 0,
  blockedAt: (x, z) => inPillar(x - ARENA_ORIGIN.x, z - ARENA_ORIGIN.z, BODY_RADIUS, obstacles),
  push: (x, z) => [x, z],
  dust: 0x8b9bb4,
};

const lambert = (color) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const soft = (color) => new THREE.MeshLambertMaterial({ color });
// สุ่มแบบคงที่ตามตำแหน่ง → ทุกเครื่องเห็นลายหิน/รอยแตกเหมือนกัน
const jitter = (a, b) => {
  const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

// ของหลายชิ้นรูปทรงเดียวกัน ขนาด/สี/การหมุนต่างกัน → InstancedMesh เดียว
function instancedIn(parent, geo, items, mat) {
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    q.setFromEuler(e.set(it.rx ?? 0, it.ry ?? 0, it.rz ?? 0));
    inst.setMatrixAt(i, m.compose(p.set(it.x, it.y, it.z), q, s.set(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1)));
    inst.setColorAt(i, c.setHex(it.color).multiplyScalar(it.shade ?? 1));
  });
  inst.castShadow = inst.receiveShadow = true;
  parent.add(inst);
  return inst;
}

// ---------- ฉากลาน ----------
// หน้าตาโค้งมนแบบหินจริง: แผ่นปูพื้นขอบมนวางเหลื่อมนิดๆ · กำแพงก่ออิฐทีละก้อน · เสาหินลบมุม
// ตำแหน่ง/ขนาดที่ชนยังมาจาก arena-rules.js เหมือนเดิม (แค่เปลี่ยนรูปร่างที่วาด)
function buildArena(scene, floor, map) {
  const theme = MAP_THEMES[map] ?? MAP_THEMES.stone;
  mapObstacles = obstaclesOf(map);
  obstacles = mapObstacles;
  ARENA_LAND.dust = theme.dust;
  const root = new THREE.Group();
  root.position.set(ARENA_ORIGIN.x, 0, ARENA_ORIGIN.z);
  scene.add(root);
  const half = halfOf(mapObstacles);
  const big = isBigMap(map);
  const size = half * 2;
  const white = withSurface(soft(0xffffff), 'smoothStone'); // สีจริงมาจาก instance color
  const rough = withSurface(soft(0xffffff), 'stone');

  // พื้นแผ่นหินขอบมน: ความสูง/มุม/สีเหลื่อมกันเล็กน้อยทีละแผ่น (เหลื่อมไม่เกิน 1.5 ซม. เดินไม่สะดุด)
  const tiles = [];
  for (let x = 0; x < size; x += 1) {
    for (let z = 0; z < size; z += 1) {
      const ring = Math.max(Math.abs(x - half + 0.5), Math.abs(z - half + 0.5));
      const r = jitter(x, z);
      tiles.push({
        x: x - half + 0.5, y: -0.1 + (r - 0.5) * 0.03, z: z - half + 0.5, ry: (jitter(z, x) - 0.5) * 0.06,
        color: (big ? bigTile(map, x - half + 0.5, z - half + 0.5) : ring < 2) ? theme.center : theme.tiles[(x + z) % 2], shade: 0.88 + r * 0.2, // วงกลางสีเด่น
      });
    }
  }
  instancedIn(root, new RoundedBoxGeometry(0.95, 0.2, 0.95, big ? 1 : 2, 0.05), tiles, white).castShadow = false;
  // แผ่นมองไม่เห็นไว้ให้คลิกเดิน
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ visible: false }));
  hit.rotation.x = -Math.PI / 2;
  root.add(hit);
  hit.userData.arenaFloor = true;
  floor.push(hit);

  // กำแพงเตี้ยรอบลาน: ก่ออิฐ 2 ชั้น ก้อนยาวไม่เท่ากัน ชั้นบนเหลื่อมรอยต่อ + แผ่นทับหลังขอบมน
  // แยกเป็นสี่ด้าน กล้องอยู่หลังด้านไหนจะได้ซ่อนเฉพาะด้านนั้น
  const walls = [];
  const wallSide = (len, place, side) => {
    const bricks = [];
    const group = new THREE.Group();
    root.add(group);
    for (const [row, y] of [[0, 0.03], [1, 0.48]]) {
      let s = -len / 2 + (row ? 0.45 : 0);
      if (row) bricks.push(place(-len / 2 + 0.225, y, 0.43, row)); // ก้อนครึ่งหัวแถว
      while (s < len / 2 - 0.01) {
        const l = Math.min(len / 2 - s, 0.8 + jitter(s, row + len) * 0.5);
        bricks.push(place(s + l / 2, y, l - 0.04, row));
        s += l;
      }
    }
    instancedIn(group, new RoundedBoxGeometry(1, 0.43, 0.5, 2, 0.07), bricks, rough);
    instancedIn(group, new RoundedBoxGeometry(1, 0.1, 0.58, 2, 0.04), [place(0, 0.74, len + 0.1, 2)], white);
    walls.push({ side, group });
  };
  const along = (axisX, fixed) => (t, y, l, row) => {
    const base = { y, color: row === 2 ? theme.trim : theme.wall, shade: row === 2 ? 1 : 0.85 + jitter(t, fixed + row) * 0.3 };
    return axisX ? { ...base, x: t, z: fixed, sx: l } : { ...base, x: fixed, z: t, sx: l, ry: Math.PI / 2 };
  };
  wallSide(size + 1, along(true, half + 0.25), ['z', 1]);
  wallSide(size + 1, along(true, -half - 0.25), ['z', -1]);
  wallSide(size, along(false, half + 0.25), ['x', 1]);
  wallSide(size, along(false, -half - 0.25), ['x', -1]);

  // ฐานใต้ลาน: โทนเดียวกับพื้น เพราะกล้องมุมต่ำเห็นเป็นแถบเต็มด้านล่างจอ สีเข้มจะดูเหมือนมีอะไรดำบังอยู่
  const base = new THREE.Mesh(new RoundedBoxGeometry(size + (big ? 15 : 6), 1, size + (big ? 15 : 6), 3, 0.35), withSurface(soft(theme.base), 'stone'));
  base.position.y = -0.7;
  base.receiveShadow = true;
  root.add(base);

  // สิ่งกีดขวาง (ที่หลบลูกยิง): เสาหินลบมุม + ของบนหัวตามแผนที่ + เศษหิน
  const blockMat = withSurface(soft(theme.block), 'stone');
  const capMat = withSurface(soft(theme.cap), 'smoothStone');
  // เสาที่บังตัวเปลี่ยนเป็นวัสดุโปร่ง ยังเห็นว่ามีที่กำบังตรงนั้น
  const ghostOf = new Map([[blockMat, ghost(theme.block)], [capMat, ghost(theme.cap)]]);
  const pillars = obstacles.map((box) => ({ box, meshes: [], faded: false }));
  let pillar = null;
  const add = (geo, mat, x, y, z, ry = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    pillar.meshes.push({ mesh, solid: mat, ghost: ghostOf.get(mat) });
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  // ของลานใหญ่มีวัสดุเพิ่ม: ใบไม้ ไม้ทาสี ไส้โคม · ทุกตัวต้องมีคู่โปร่งไว้ใช้ตอนบังตัว
  const mats = { block: blockMat, cap: capMat };
  const outer = [];
  if (big) {
    Object.assign(mats, { leaf: soft(theme.leaf), wood: withSurface(soft(theme.wood), 'wood'), glow: new THREE.MeshBasicMaterial({ color: theme.glow }) });
    for (const name of ['leaf', 'wood', 'glow']) ghostOf.set(mats[name], ghost(theme[name]));
    const parts = outerParts(map, half);
    const trunk = soft(0x5b4636);
    for (const [i, side] of [['z', 1], ['x', 1], ['z', -1], ['x', -1]].entries()) {
      const group = new THREE.Group();
      group.rotation.y = (i * Math.PI) / 2;
      for (const [name, geo] of parts) {
        const mesh = new THREE.Mesh(geo, mats[name] ?? trunk);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
      }
      root.add(group);
      outer.push({ side, group });
    }
    const beams = gateBeams(obstacles);
    if (beams) {
      const mesh = new THREE.Mesh(beams, mats.wood);
      mesh.castShadow = true;
      root.add(mesh);
    }
  }
  const rbox = (w, h, d, r = 0.12) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, Math.min(w, h, d) * 0.45));
  const rubble = [];
  for (const [i, p] of obstacles.entries()) {
    pillar = pillars[i];
    if (p.look) {
      for (const [name, geo] of propParts(p)) add(geo, mats[name], p.x, 0, p.z);
      continue;
    }
    add(rbox(p.sx * 2, p.h, p.sz * 2), blockMat, p.x, p.h / 2, p.z);
    if (theme.capStyle === 'slab') {
      add(rbox(p.sx * 2 + 0.2, 0.2, p.sz * 2 + 0.2, 0.07), capMat, p.x, p.h, p.z);
    } else if (theme.capStyle === 'snow') {
      // หิมะคลุมหัว: แผ่นมนหนาๆ + กองหิมะโป่งๆ ตรงกลาง + หิมะกองที่โคนเสา
      add(rbox(p.sx * 2 + 0.12, 0.2, p.sz * 2 + 0.12, 0.09), capMat, p.x, p.h + 0.04, p.z);
      add(new THREE.SphereGeometry(Math.min(p.sx, p.sz) * 0.9, 16, 10).scale(p.sx / Math.min(p.sx, p.sz), 0.35, p.sz / Math.min(p.sx, p.sz)), capMat, p.x, p.h + 0.12, p.z);
      add(new THREE.SphereGeometry(0.5, 14, 8).scale(p.sx * 2.4, 0.3, p.sz * 2.4), capMat, p.x, 0, p.z);
    } else { // ซากปราสาท: ยอดแตกเป็นก้อนเล็กไม่เท่ากัน + เศษหินตกข้างฐาน
      add(rbox(p.sx, 0.35, p.sz, 0.08), capMat, p.x - p.sx / 2, p.h + 0.17, p.z - p.sz / 2, 0.08);
      add(rbox(p.sx * 0.6, 0.6, p.sz * 0.6, 0.1), blockMat, p.x + p.sx * 0.5, p.h + 0.3, p.z + p.sz * 0.4, -0.12);
      for (let k = 0; k < 4; k += 1) {
        const a = jitter(p.x + k, p.z) * Math.PI * 2;
        const s = 0.18 + jitter(p.z, p.x + k) * 0.2;
        rubble.push({ x: p.x + Math.cos(a) * (p.sx + 0.35), y: s * 0.3, z: p.z + Math.sin(a) * (p.sz + 0.35), sx: s * 1.3, sy: s * 0.8, sz: s, rx: a, ry: a * 2, color: k % 2 ? theme.cap : theme.block });
      }
    }
  }
  if (rubble.length) instancedIn(root, new THREE.DodecahedronGeometry(0.5, 0), rubble, withSurface(lambert(0xffffff), 'stone'));

  const flames = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const torch = buildItem('torch');
      torch.scale.setScalar(2);
      torch.position.set(sx * (half + 0.25), 0.78, sz * (half + 0.25));
      root.add(torch);
      torch.userData.sides = [['x', sx], ['z', sz]];
      flames.push(torch);
    }
  }
  // เกาะขอบกำแพงไว้เพื่อให้พื้นประลองและแนวมองของผู้เล่นโล่ง
  const bulbGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const bulbMat = new THREE.MeshBasicMaterial();
  const christmas = walls.map(({ side: [axis, sign], group }) => {
    const bulbs = [];
    for (let i = 1; i < size; i += 1) {
      const offset = i - half;
      const edge = sign * (half + 0.25);
      bulbs.push({ x: axis === 'x' ? edge : offset, y: 0.87, z: axis === 'x' ? offset : edge, color: i % 2 ? 0xe84d55 : 0xffcf6b });
    }
    const string = instancedIn(group, bulbGeo, bulbs, bulbMat);
    string.castShadow = string.receiveShadow = false;
    return string;
  });
  return { root, flames, map, hit, christmas, walls, pillars, outer, half };
}

const GHOST_OPACITY = 0.22;
const ghost = (color) => new THREE.MeshLambertMaterial({ color, transparent: true, opacity: GHOST_OPACITY, depthWrite: false });
const camSpot = new THREE.Vector3();
const footSpot = new THREE.Vector3();
// ทำทุกเฟรมหลังวางกล้อง: ซ่อนกำแพงฝั่งกล้องและทำเสาที่คั่นให้โปร่ง
const OUTER_AT = 1.3; // กล้องเลยกำแพงออกไปเท่านี้ = กำลังจะมุดเข้าไปในอัฒจันทร์/แนวต้นไม้
function clearSight({ root, walls, pillars, flames, outer, half }, cam, foot) {
  camSpot.copy(cam).sub(root.position);
  footSpot.copy(foot).sub(root.position);
  const open = new Set();
  for (const { side, group } of walls) {
    group.visible = !wallBlocks(side, camSpot, footSpot, !group.visible, half);
    if (!group.visible) open.add(side.join());
  }
  for (const { side: [axis, sign], group } of outer) group.visible = camSpot[axis] * sign < half + OUTER_AT;
  for (const torch of flames) torch.visible = !torch.userData.sides.some((side) => open.has(side.join()));
  for (const p of pillars) {
    const faded = boxBlocks(p.box, camSpot, footSpot);
    if (faded === p.faded) continue;
    p.faded = faded;
    for (const m of p.meshes) m.mesh.material = faded ? m.ghost : m.solid;
  }
}

// ทิ้งลานเก่า (แมตช์ใหม่ได้แผนที่ต่างไป) · คืนหน่วยความจำการ์ดจอของ geometry ที่สร้างเฉพาะลานนี้
function disposeArena(scene, floor, arena) {
  scene.remove(arena.root);
  for (const string of arena.christmas) string.dispose();
  arena.christmas[0].material.dispose();
  for (const p of arena.pillars) for (const m of p.meshes) m.ghost.dispose();
  const at = floor.indexOf(arena.hit);
  if (at >= 0) floor.splice(at, 1);
  arena.root.traverse((o) => {
    if (o.isMesh && !arena.flames.some((f) => f === o || f.getObjectById(o.id))) o.geometry.dispose();
  });
}

// ---------- กล่องแถบเลือด (HTML ทับลาน) ----------
function buildHud(container) {
  const hud = document.createElement('div');
  hud.className = 'duel-hud';
  hud.hidden = true;
  hud.innerHTML = `
    <div class="duel-side" data-side="0"></div>
    <div class="duel-clock" aria-live="polite"></div>
    <div class="duel-side" data-side="1"></div>`;
  // ช่องอาวุธ + สตามินาของเรา (โชว์เฉพาะคนที่สู้อยู่)
  const kit = document.createElement('div');
  kit.className = 'duel-kit';
  kit.hidden = true;
  kit.innerHTML = `
    <div class="duel-status" aria-live="polite"></div>
    <div class="duel-kit-stam" role="meter" aria-label="สตามินา" aria-valuemin="0" aria-valuemax="${STAMINA.max}"><i></i></div>
    ${PASSIVE_HTML}
    <div class="duel-slots">
      <div class="duel-slot is-weapon"><span class="duel-ico"></span><i class="cd"></i></div>${SKILLBAR_HTML}
      <div class="duel-potion"><kbd>E</kbd><span>ยา</span><i class="sweep"></i><b class="sec"></b></div>
    </div>
    <div class="duel-practice" role="group" aria-label="เปลี่ยนอาวุธในมือ (โหมดลองอาวุธ)" hidden>
      ${WEAPON_KINDS.map((kind) => `<button type="button" class="duel-pick" data-kind="${kind}" style="--cls:${CLASS_COLORS[kind]}">${icon(kind, 'gi duel-pick-ico')}${CLASS_NAMES[kind]}</button>`).join('')}
      <div class="duel-try" role="group" aria-label="สกิลที่ลองได้"></div>
    </div>`;
  // ขอบจอแดงตอนเลือดใกล้หมด (อยู่ใต้แถบเลือด/ป้าย · ไม่รับคลิก)
  const vignette = document.createElement('div');
  vignette.className = 'duel-vignette';
  vignette.setAttribute('aria-hidden', 'true');
  // ขอบจอแดงวาบตอนเราโดนตี (คนละชั้นกับขอบแดงเลือดน้อย ที่ค้างตามเลือด · อันนี้วาบแล้วหาย)
  const hurt = document.createElement('div');
  hurt.className = 'duel-hurt';
  hurt.setAttribute('aria-hidden', 'true');
  // ม่านมืดตอนโดนตาบอด: เหลือเห็นแค่รอบตัว
  const dark = document.createElement('div');
  dark.className = 'duel-dark';
  dark.setAttribute('aria-hidden', 'true');
  const lockHint = document.createElement('div');
  lockHint.className = 'lock-hint';
  lockHint.hidden = true;
  const renderLockHint = (text) => {
    lockHint.hidden = !text;
    if (lockHint.textContent !== text) lockHint.textContent = text;
  };
  const banner = document.createElement('div');
  banner.className = 'duel-banner';
  banner.hidden = true;
  const tip = document.createElement('div');
  tip.className = 'duel-tip';
  tip.hidden = true;
  // แถบคนดู: บอกว่ากำลังดูคู่ไหน + สลับคู่/ออก (โชว์เฉพาะตอนดู)
  const watchBar = document.createElement('div');
  watchBar.className = 'duel-watch-bar';
  watchBar.hidden = true;
  watchBar.innerHTML = `
    <svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>
    <span class="duel-watch-who" aria-live="polite"></span>
    <button type="button" class="duel-watch-next">คู่ถัดไป</button>
    <button type="button" class="duel-watch-stop" title="เลิกดู (Esc)">เลิกดู</button>`;
  // การ์ดอธิบายสกิลเต็ม ๆ: ชี้หรือโฟกัสปุ่มสกิล (ลานทดลอง และช่อง Q R V ตอนไม่ล็อกเมาส์)
  const card = document.createElement('div');
  card.className = 'duel-card-pop';
  card.id = 'duel-card';
  card.setAttribute('role', 'tooltip');
  card.hidden = true;
  kit.append(card);
  container.append(dark, vignette, hurt, hud, banner, tip, kit, lockHint, watchBar);
  const sides = [...hud.querySelectorAll('.duel-side')];
  return {
    hud, banner, tip, sides, kit, card, lockHint, renderLockHint, vignette, hurt, dark, watchBar,
    watchWho: watchBar.querySelector('.duel-watch-who'),
    watchNext: watchBar.querySelector('.duel-watch-next'),
    watchStop: watchBar.querySelector('.duel-watch-stop'),
    potion: kit.querySelector('.duel-potion'),
    practice: kit.querySelector('.duel-practice'),
    tryRow: kit.querySelector('.duel-try'),
    clock: hud.querySelector('.duel-clock'),
    status: kit.querySelector('.duel-status'),
    stam: kit.querySelector('.duel-kit-stam'),
    weaponSlot: kit.querySelector('.duel-slot.is-weapon'),
    skills: createSkillBar(kit),
  };
}

export function createDuel(ctx) {
  const { scene, floor, fx, camera, container, layer } = ctx;
  let arena = null; // สร้างตอนประลองครั้งแรก (คนที่ไม่เคยประลองไม่ต้องเสียเวลาสร้าง)
  const ui = buildHud(container);
  let match = null; // publicMatch ล่าสุดของแมตช์ที่แสดงอยู่ (ของเราเองหรือคู่ที่กดดู · ไม่มี = null)
  const active = new Map(); // แมตช์ที่กำลังสู้ในห้องตอนนี้: id → { ids, names, over } (ซ่อนตัวคนที่อยู่ในลาน + รายการให้กดดู)
  let phaseEndsAt = 0; // performance.now() ที่ช่วงปัจจุบันจะหมด
  let inArena = false; // เราเป็นคนสู้อยู่
  let saved = null; // ตำแหน่ง/ของในมือในลานฟังเพลงก่อนเข้าลาน
  let watching = false; // กำลังดูคู่อื่นสู้ (เห็นลาน/เอฟเฟกต์ แต่ไม่มีปุ่มสู้)
  const viewing = () => inArena || watching; // ต้องวาดสิ่งที่เกิดในลานไหม
  const sfx = createSkillFx(scene, { lite: !surfaceDetail(), calm: () => reducedMotion.matches });
  // ภาพทุกท่าตอนสู้ · ของบนพื้น/สถานะบนตัว ยังวาดด้วย sfx กับ fx เดิม
  const vfx = createDuelVfx({ scene, sfx, fx, env: {
    alive: viewing, shake: (sec) => !reducedMotion.matches && ctx.shake(sec), calm: () => reducedMotion.matches,
    // เครื่องที่ใช้ CPU วาดไม่สร้างร่างเงาเป็นโมเดล (ท่าจะใช้เงาแบบแผ่นแทน)
    makeAvatar: surfaceDetail() ? createAvatar : null,
  } });
  const book = createStatusBook(); // สถานะที่ติดอยู่ของทุกคนในแมตช์ (server บอก เครื่องนับถอยหลัง)
  const body = createBodyFx({ scene, sfx, avatars: ctx.avatars, book, calm: () => reducedMotion.matches });
  const storm = createStorm(scene, ARENA_ORIGIN);
  const minimap = createMinimap(container);
  const field = createDuelField({ scene, sfx, fx, toWorld, isMine: (by) => fighterOf(by)?.team === (myFighter()?.team ?? 0) });
  const wonders = createDuelWonders({ avatars: ctx.avatars, myId: () => ctx.myId(), vfx, toWorld, viewing: () => viewing(), setWalls, text: (...a) => floatText(...a), on: {
    // ถูกลาก/ถูกยก: หยุดทุกแรงที่เครื่องเราสั่งไว้ ตำแหน่งเป็นของ server จนกว่าจะปล่อย
    carried(ms) {
      motion = null;
      breakFlow();
      if (blocking) setBlocking(false);
      ctx.stopWalking();
      stunUntil = Math.max(stunUntil, performance.now() + ms);
    },
    miss(ms) {
      const now = performance.now();
      whiffFrom = now;
      whiffUntil = now + ms;
    },
    busy(ms) {
      const until = performance.now() + ms;
      stillUntil = Math.max(stillUntil, until);
      readyAt = Math.max(readyAt, until + SKILL_RECOVER_MS);
      ctx.stopWalking();
    },
    shatter(ms) {
      if (blocking) setBlocking(false);
      guardOffUntil = performance.now() + ms;
    },
    blind(ms) {
      ui.dark.classList.add('is-on');
      clearTimeout(blindTimer);
      blindTimer = setTimeout(() => ui.dark.classList.remove('is-on'), ms);
    },
    // บวก = ถูกยืด นับต่อจากตอนนี้ถ้าพร้อมอยู่แล้ว · ลบ = ได้คืน
    cd(ms, only) {
      const now = performance.now();
      for (const slot of only ? [only] : ['q', 'r']) {
        const c = cds[slot];
        const at = (ms > 0 ? Math.max(c.at, now) : c.at) + ms;
        cds[slot] = { at, total: Math.max(c.total, at - now) };
      }
    },
  } });
  let guardOffUntil = 0; // การ์ดแตก ยกใหม่ไม่ได้ถึงเมื่อไหร่
  let blindTimer = 0;
  const hops = new Map(); // คนที่กำลังลอยล้ม ไอดี → { from, until }
  const missSeen = new Set(); // คำเตือนที่ขึ้นไปแล้วในแมตช์นี้
  let whiffFrom = 0; // ตั้งท่าสวนแล้วไม่มีใครตี: ช่วงเสียจังหวะ ทำอะไรไม่ได้
  let whiffUntil = 0;
  const parked = new Map(); // ตำแหน่งในลานฟังเพลงของคนสู้ก่อนเราย้ายไปวาดในลาน (คืนตอนเลิกดู)
  let readyAt = 0;
  let readyFrom = 0; // เริ่มนับ cooldown ตอนไหน (ไว้วาดแถบในช่องอาวุธ)
  // สกิลใช้ได้อีกเมื่อไหร่ (เวลาเครื่องเรา) · V ใช้เกจ ไม่มีคูลดาวน์
  let cds = freshCds();
  let spin = { until: 0, move: 1, text: '' }; // ท่าที่เดินช้าระหว่างออก (หมุนค้อน/ฟันรัว)
  let stillUntil = 0; // ง้างไม้ตาย ยืนนิ่ง
  let shadowUntil = 0; // เงาของเรายังอยู่ถึงเมื่อไหร่ (กด Q ซ้ำ = สลับที่)
  const lean = new Map(); // คนที่ถูกแรงลมดีดถอย entry → { from, ms } ตัวเอนหลังแล้วกลับมาตั้งตรงตอนลงพื้น
  const vanished = new Map(); // คนที่หายตัวอยู่ ไอดี → { from, until }
  const thrown = new Map(); // คนที่ขว้างอาวุธออกไป entry → { from, until, item, at, ry, s } อาวุธจริงหมุนไปแล้ววนกลับ
  const inkOmens = new Map(); // คนลากหมึก → สัญญาณเตือนที่ยังนับอยู่
  const pulls = []; // วงดูด { x, z, radius, speed, until, by } พิกัดในฉาก
  const rifts = new Map(); // รอยแยกบนลาน id → { by, end }
  const shots = new Map(); // id → { pos, vx, vz, until, view }
  const floats = []; // ตัวเลขดาเมจลอย
  const stamina = new Map(); // id → สตามินาล่าสุด (server ส่งทุก 200 ms · ของเราลดเองทันทีตอนกด)
  let blocking = false; // ยกการ์ดอยู่ (ของเรา)
  let blockHeld = false; // ผู้เล่นยังกดปุ่มบล็อกค้างอยู่
  let stunUntil = 0; // การ์ดแตก มึน
  let riposteUntil = 0; // เพิ่งบล็อกได้ ตีตอนนี้ = ท่าสวน (server ตัดสินดาเมจเอง · ในเครื่องแค่เร่งท่าให้ตรงกัน)
  let busyUntil = 0; // กลิ้ง/แดชอยู่ ทำอย่างอื่นไม่ได้
  let motion = null; // { vx, vz, until } ความเร็วบังคับตอนกลิ้ง/แดช (lounge.js ใช้แทนปุ่มเดิน)
  let face = null; // { ry, until } ตีแล้วหันค้างทางที่ฟันจนจบท่า (lounge.js ค่อยๆ หมุนไปหา ไม่วาร์ป)
  let lockId = null; // กด Tab ล็อกเป้า: ทุกท่าตีพุ่งไปทางเป้าเสมอ (กล้อง/การเดินคุมเองตามปกติ · Man ขอ 11-28 ไม่ให้ล็อกจอ)
  let lockStep = 0; // กด Tab วนมาแล้วกี่เป้า (ครบทุกคน = ปลด)
  const lockMark = createLockMark(scene);
  const revives = new Map(); // 2v2: ไอดีคนล้ม → { by, start, ms, ring }
  const teamRings = new Map(); // 2v2: วงสีทีมใต้เท้า ไอดี → mesh
  let tipTimer = null;
  let hintUntil = 0; // คำใบ้เมาส์ขึ้นถึงเมื่อไหร่ (แค่ช่วงเริ่มแมตช์ 3 แมตช์แรก)
  let bannerTimer = null;
  let drinkUntil = 0; // กำลังดื่มยาถึงเมื่อไหร่ (เดินช้า ตี/กลิ้ง/บล็อกไม่ได้)
  let pendingDrink = false; // ส่งดื่มยาไปแล้ว รอ server ยืนยัน (ปฏิเสธ = คืน cd หยุดท่า)
  let potionReadyAt = 0; // ดื่มยาได้อีกเมื่อไหร่ (เวลาเครื่องเรา)
  let combo = 0; // จังหวะคอมโบล่าสุดของเรา (0,1,2) · นับเองในเครื่องให้ท่าออกทันที server นับแยกเพื่อตัดสินดาเมจ
  let comboUntil = 0; // ต่อคอมโบได้ถึงเมื่อไหร่
  let attackHeldAt = 0; // กดปุ่มตีค้างไว้ตั้งแต่ตอนไหน (0 = ไม่ได้กด) · ค้างเกิน CHARGE.start = เริ่มชาร์จ
  let chargeFrom = 0; // เริ่มชาร์จเมื่อไหร่ (0 = ไม่ได้ชาร์จ)
  let chargePlayed = false; // ปล่อยชาร์จรอบล่าสุดเล่นท่าในเครื่องไปแล้ว (server นับเวลาเองอาจตัดสินต่างจากเรานิดหน่อย)
  const auras = new Map(); // id → แสงชาร์จใต้เท้า { ring, start, hex, full }
  let finish = null; // ท่าปิดเกมที่กำลังเล่น { winId, loseId, start, swingAt, impactAt, bannerAt, ... }

  // ปุ่มเลือกอาวุธตอนซ้อม: คลิกแล้วปล่อยโฟกัสทันที (ไม่งั้น Space/Enter ไปกดปุ่มซ้ำแทนกระโดด/เต็มจอ)
  ui.practice.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    btn.blur();
    if (btn.dataset.try) practiceSkill(btn.dataset.try);
    else practicePick(btn.dataset.kind);
  });

  // ---------- การ์ดอธิบายสกิล ----------
  let cardTimer = null;
  function showCard(key, ms = 0) {
    clearTimeout(cardTimer);
    if (!SKILLS[key]) return;
    const f = myFighter();
    const at = f && slotOf(f, key);
    ui.card.innerHTML = skillCardHtml(key, at ? skillKeys()[at] : '');
    ui.card.style.setProperty('--cls', CLASS_COLORS[SKILLS[key].cls]);
    ui.card.hidden = false;
    if (ms) cardTimer = setTimeout(hideCard, ms);
  }
  function hideCard() {
    clearTimeout(cardTimer);
    ui.card.hidden = true;
  }
  const cardKey = (e) => {
    const el = e.target.closest?.('[data-try], .duel-skill');
    return el && (el.dataset.try ?? skillOf(myFighter(), el.dataset.slot));
  };
  for (const type of ['pointerover', 'focusin']) ui.kit.addEventListener(type, (e) => { const key = cardKey(e); if (key) showCard(key); });
  for (const type of ['pointerout', 'focusout']) ui.kit.addEventListener(type, (e) => { if (cardKey(e)) hideCard(); });

  for (const [btn, pick] of [[ui.watchNext, () => nextMatchId()], [ui.watchStop, () => null]]) {
    // ปล่อยโฟกัสหลังคลิก ไม่งั้น Space/Enter ไปกดปุ่มซ้ำ
    btn.addEventListener('click', () => {
      btn.blur();
      ctx.send.watch(pick());
    });
  }

  // คนในห้องที่ท้าได้ตอนนี้ (ไม่รวมเรา และคนที่อยู่ในลานซึ่งรวม NPC ด้วย)
  function players() {
    const busy = new Set([...active.values()].flatMap((m) => m.ids)); // คนที่ออกกลางคันถูกตัดออกจาก ids แล้ว
    return [...ctx.avatars]
      .filter(([id]) => id !== ctx.myId() && !busy.has(id))
      .map(([id, entry]) => ({ id, name: entry.name }));
  }
  const present = () => match?.fighters.filter((f) => !f.left) ?? []; // คนที่ยังอยู่ในลาน
  const fighterIds = () => present().map((f) => f.id);
  const fighterOf = (id) => match?.fighters.find((f) => f.id === id);
  const myFighter = () => fighterOf(ctx.myId());
  const isDown = (f) => Boolean((match?.teams || match?.ffa) && f && !f.left && f.hp <= 0);
  const downed = () => inArena && match?.phase !== 'over' && isDown(myFighter()); // เราล้มอยู่ ทำอะไรไม่ได้
  // ศัตรูที่ยังสู้อยู่ เรียงใกล้ → ไกล · { id, entry, dist }
  function foes() {
    const mine = myFighter();
    const me = ctx.me();
    if (!mine || !me) return [];
    return present()
      .filter((f) => f.team !== mine.team && !isDown(f))
      .map((f) => ({ id: f.id, entry: ctx.avatars.get(f.id) }))
      .filter((f) => f.entry)
      .map((f) => ({ ...f, dist: Math.hypot(f.entry.pos.x - me.pos.x, f.entry.pos.z - me.pos.z) }))
      .sort((a, b) => a.dist - b.dist);
  }

  function showBanner(text, ms, cls = '') {
    ui.banner.textContent = text;
    ui.banner.dataset.text = text; // ชั้นเงาหมึกหลังตัวหนังสือ (CSS)
    ui.banner.className = `duel-banner ${cls}`;
    ui.banner.hidden = false;
    clearTimeout(bannerTimer);
    if (ms) bannerTimer = setTimeout(() => (ui.banner.hidden = true), ms);
  }

  // ป้ายผลใบเดียว: เหตุที่จบ (ตราประทับ) + แพ้/ชนะ + จำนวนครั้งที่ชนะ · ขึ้นหลังท่าปิดเกมจบแล้ว จึงไม่บังฉาก
  function showResult(text, tone, why, wins, note = '') {
    showBanner('', 0, `is-result ${tone}`);
    const line = (tag, cls, content) => {
      if (!content) return null;
      const node = document.createElement(tag);
      node.className = cls;
      node.textContent = content;
      return node;
    };
    ui.banner.replaceChildren(...[line('span', 'duel-stamp', why), line('strong', 'duel-verdict', text), line('small', 'duel-wins', note || (wins && `WINS ${wins}`))].filter(Boolean));
  }

  // ผูกชุดกับอาชีพของแมตช์ แยกจากอาวุธชั่วคราวและชุดส่วนตัวในลานเพลง
  function syncFighters() {
    const tints = arenaTints(match.id, match.fighters);
    for (const f of present()) {
      const entry = ctx.avatars.get(f.id);
      if (!entry) continue;
      entry.av.setArenaClass(f.cls ?? f.weapon, tints.get(f.id));
      const kind = f.weapon === 'fists' ? null : f.weapon;
      if (entry.av.held() !== kind) entry.av.setHeld(kind);
      // การ์ดของคนอื่นมากับ state · ของเราใช้ค่าในเครื่อง (ตอบสนองทันที)
      if (f.id !== ctx.myId()) entry.av.setGuard(Boolean(f.blocking));
    }
  }

  const myStamina = () => stamina.get(ctx.myId()) ?? STAMINA.max;
  // มึน/ลอย = ทำอะไรไม่ได้ · ตรึง = ขยับ/กลิ้ง/กระโดดไม่ได้ แต่ยังตีและบล็อกได้
  const isStunned = (now) => now < stunUntil || book.has(ctx.myId(), 'stun', now) || book.has(ctx.myId(), 'launch', now);
  const isRooted = (now) => book.has(ctx.myId(), 'root', now);
  function setMyStamina(v) {
    stamina.set(ctx.myId(), Math.max(0, v));
    renderStamina();
  }
  function setBlocking(on) {
    blocking = on;
    ctx.me()?.av.setGuard(on);
  }

  // rows = [[ปุ่ม, คำ], …] · ปุ่มว่าง = ไม่มีป้ายปุ่ม · หลายบรรทัด = ชิดมุมซ้ายล่าง บรรทัดเดียว = เหนือแถบสกิล
  // closable = มีปุ่ม "เข้าใจแล้ว" · เฉพาะป้ายแรกตอนเริ่มแมตช์ (ขึ้นตอนสู้แล้วบัง · Man 11-30)
  let closable = false;
  function showTip(rows, canClose = false) {
    closable = canClose && rows.length > 0;
    ui.tip.replaceChildren(...rows.map(([key, text]) => {
      const row = document.createElement('div');
      if (key) row.append(Object.assign(document.createElement('kbd'), { textContent: key }));
      row.append(Object.assign(document.createElement('span'), { textContent: text }));
      return row;
    }), ...(closable ? [tipCloser()] : []));
    ui.tip.classList.toggle('is-rows', rows.length > 1);
    ui.tip.hidden = !rows.length;
    clearTimeout(tipTimer);
    if (rows.length) tipTimer = setTimeout(hideTip, closable ? TIP_CLOSE_MS : TIP_MS);
  }
  function hideTip() {
    ui.tip.hidden = true;
    closable = false;
  }
  // ปุ่ม "เข้าใจแล้ว": ล็อกเมาส์อยู่คลิกไม่ได้ จึงมีปุ่มคีย์บอร์ด T ด้วย
  function tipCloser() {
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'tip-close', textContent: 'เข้าใจแล้ว ปิดการสอน' });
    if (ctx.isDesktop() && !actionOf('KeyT')) btn.prepend(Object.assign(document.createElement('kbd'), { textContent: 'T' }));
    btn.addEventListener('mousedown', (e) => e.preventDefault()); // ไม่แย่งโฟกัสจากลาน
    btn.addEventListener('click', closeTips);
    return btn;
  }
  // คืน true = มีคำสอนขึ้นอยู่และปิดให้แล้ว
  function closeTips() {
    if (!closable) return false;
    hideTip();
    setSettings({ tips: false });
    ctx.notice('ปิดการสอนแล้ว · เปิดอีกครั้งได้ในตั้งค่า');
    return true;
  }
  // อาชีพนี้กดอะไรได้อะไร 3 บรรทัด
  const weaponTip = (kind, first = false) => settings().tips && showTip(classRows(kind, { hit: hitLabel({ touch: !ctx.isDesktop(), drag: settings().drag, swapped: mouseSwapped(), key: labelOf('attack') }), ...skillKeys() }, myFighter()?.skills), first);
  // เตือนตอนพลาด อย่างละครั้งต่อแมตช์ (รู้แล้วไม่ต้องย้ำ)
  function missTip(name, action = MISS_TIPS[name]?.key) {
    const tip = MISS_TIPS[name];
    if (!tip || !settings().tips || missSeen.has(name) || !inArena || match?.phase !== 'fight') return;
    missSeen.add(name);
    showTip([[action ? labelOf(action) : '', tip.text]]);
  }

  // ---------- เข้า/ออกลาน ----------
  // ใช้ลานเดิมถ้าแผนที่ตรง · คนละแผนที่ = ทิ้งของเก่าสร้างใหม่
  function ensureArena(map) {
    if (arena && arena.map !== map) {
      disposeArena(scene, floor, arena);
      arena = null;
    }
    arena ??= buildArena(scene, floor, map);
    sfx.warm();
    vfx.warm();
  }
  function placeFighters() {
    for (const f of present()) {
      const e = ctx.avatars.get(f.id);
      if (!e) continue;
      const w = toWorld(f.pose.x, f.pose.z);
      e.sit = null;
      if (f.id === ctx.myId()) ctx.standUp?.(); // ให้ปุ่มท่าทางเลิกค้างด้วย
      e.rest = null; // นั่งพื้น/นอนค้างไว้ก่อนเข้าลาน → ยืนขึ้นสู้
      e.swim = null; // ในลานส่งแค่ท่าสู้ ถ้าไม่ล้างตรงนี้ คนอื่นจะเห็นว่ายน้ำอยู่กลางลาน
      e.fly = e.glide = false;
      e.pos.set(w.x, 0, w.z);
      e.viewY = 0;
      e.ry = f.pose.ry;
      e.target = { x: w.x, y: 0, z: w.z, ry: f.pose.ry };
      e.vel.x = e.vel.z = 0;
      e.vy = 0;
    }
  }

  function enter() {
    const entry = ctx.me();
    if (!entry || inArena) return;
    ensureArena(match.map);
    inArena = true;
    container.classList.add('is-dueling'); // ซ่อนคำแนะนำลานฟังเพลง (ทับกับคำแนะนำอาวุธ)
    saved = { x: entry.pos.x, y: entry.pos.y, z: entry.pos.z, ry: entry.ry, sit: entry.sit, held: entry.av.held() };
    ctx.setLand(ARENA_LAND);
    placeFighters();
    ctx.stopWalking();
    readyAt = 0;
    cds = freshCds();
    resetCombat();
    ui.kit.hidden = false;
    syncFighters();
    ctx.snapCamera(entry.ry);
  }

  function resetCombat() {
    blocking = false;
    blockHeld = false;
    stunUntil = 0;
    riposteUntil = 0;
    busyUntil = 0;
    spin = { until: 0, move: 1, text: '' };
    stillUntil = 0;
    shadowUntil = 0;
    whiffUntil = 0;
    drinkUntil = 0;
    pendingDrink = false;
    potionReadyAt = 0;
    motion = null;
    breakFlow();
    clearAuras();
    setLockOn(null);
    ctx.me()?.av.setGuard(false);
  }
  // ตัดคอมโบ + ทิ้งชาร์จของเรา (กลิ้ง/ใช้สกิล/โดนตี/เปลี่ยนอาชีพ) · ตรงกับ breakFlow ฝั่ง server
  function breakFlow() {
    combo = 0;
    comboUntil = 0;
    attackHeldAt = 0;
    riposteUntil = 0;
    if (chargeFrom) stopAura(ctx.myId());
    chargeFrom = 0;
  }

  // ---------- ล็อกเป้า ----------
  // ตำแหน่งเป้าที่ล็อกอยู่ (null = ไม่ได้ล็อก / ไม่มีคู่) · ใช้เล็งท่าตี + วาดวงใต้เป้า
  // เป้าล้ม/ออก (2v2) → ย้ายไปคนที่ใกล้สุดที่เหลือ
  function lockTarget() {
    if (!lockId || !inArena) return null;
    const list = foes();
    const found = list.find((f) => f.id === lockId) ?? list[0];
    lockId = found?.id ?? null;
    return found?.entry.pos ?? null;
  }
  function setLockOn(id) {
    lockId = id;
    if (!id) lockStep = 0;
    lockMark.hide();
  }
  // กดครั้งแรก = ใกล้สุด · กดต่อ = ศัตรูคนถัดไป · ครบทุกคนแล้ว = ปลด (1v1 จึงกดล็อก/ปลดเหมือนเดิม)
  function toggleLockOn() {
    if (aim.relock()) return; // กำลังเล็งเองอยู่ = กลับไปล็อกคู่ ไม่ใช่ปลดล็อก
    const list = foes();
    if (!lockId) {
      if (!list.length) return flashStatus('ไม่มีเป้าให้ล็อก');
      setLockOn(list[0].id);
      lockStep = 1;
    } else if (lockStep >= list.length) setLockOn(null);
    else {
      const ids = present().map((f) => f.id).filter((id) => list.some((f) => f.id === id));
      setLockOn(ids[(ids.indexOf(lockId) + 1) % ids.length]);
      lockStep += 1;
    }
    const name = fighterOf(lockId)?.name;
    flashStatus(lockId ? `ล็อกเป้า ${name} · ${labelOf('lockon')} ${lockStep >= list.length ? 'ปลด' : 'เปลี่ยนเป้า'}` : 'ปลดล็อกเป้า');
  }
  function updateLockMark(t) {
    const pos = lockTarget();
    if (pos && !vanished.has(lockId)) lockMark.show(pos, t);
    else lockMark.hide();
  }

  function leave() {
    if (!inArena) return;
    inArena = false;
    container.classList.remove('is-dueling');
    ctx.releaseMouse();
    resetCombat();
    ui.kit.hidden = true;
    hideCard();
    ui.lockHint.hidden = true;
    ctx.setLand(null);
    const entry = ctx.me();
    if (entry && saved) {
      const back = ctx.movedTo() ?? saved;
      entry.pos.set(back.x, back.y, back.z);
      entry.viewY = back.y;
      entry.ry = back.ry;
      entry.vel.x = entry.vel.z = 0;
      entry.vy = 0;
      entry.av.setArenaClass(null);
      entry.av.setHeld(saved.held);
    }
    // คนอื่นในแมตช์: ตำแหน่งในลานฟังเพลงจะมากับ pose ถัดไป · ระหว่างนี้ซ่อนไว้ไม่ให้โผล่กลางอากาศ
    for (const id of fighterIds()) {
      const other = id !== ctx.myId() && ctx.avatars.get(id);
      if (!other) continue;
      other.av.setArenaClass(null);
      other.av.setHeld(other.loungeHeld ?? null);
      other.av.setGuard(false);
    }
    saved = null;
    ctx.stopWalking();
    ctx.snapCamera();
    ctx.sendPoseNow();
    clearShots();
  }
  function clearShots() {
    for (const [id, s] of shots) dropShot(id, s);
  }

  // ---------- ดูคู่อื่นสู้ ----------
  // ภาพตั้งต้นมาจาก publicMatch ตอนกดดู แล้วเหตุการณ์ในลานจาก server ขยับต่อเหมือนที่คนสู้เห็น
  function watch(next) {
    if (inArena || !next) return;
    clearView(); // ดูคู่อื่นค้างอยู่ → เก็บของเก่าก่อน
    track(next);
    match = next;
    ensureArena(next.map);
    watching = true;
    ctx.parkMe(); // ตัวเราจอดรอในลานฟังเพลง (ส่งตำแหน่งก่อนสลับพื้นเป็นลานประลอง)
    setMatch(next);
    spawnNpcs();
    for (const f of present()) {
      const e = !f.npc && ctx.avatars.get(f.id);
      if (e) parked.set(f.id, { x: e.pos.x, y: e.pos.y, z: e.pos.z, ry: e.ry, sit: e.sit, rest: e.rest });
    }
    placeFighters();
    ctx.setLand(ARENA_LAND);
    container.classList.add('is-dueling');
    syncFighters();
    syncField(next.field);
    for (const ev of next.six ?? []) six(ev);
    ui.hud.hidden = false;
    renderWatchBar();
    ctx.snapCamera(-Math.PI / 2); // มองจากด้านข้าง คนแรกอยู่ซ้าย ตรงกับหลอดเลือดบนจอ
    // กดดูกลางเกม: คนที่ล้มอยู่ต้องนอน และวงชุบต้องต่อจากที่ค้าง
    for (const f of present()) {
      if (!isDown(f)) continue;
      lieDown(ctx.avatars.get(f.id));
      if (f.reviveBy) startRevive(f.id, f.reviveBy, REVIVE.ms, REVIVE.ms - f.reviveIn);
    }
  }
  function stopWatchScene() {
    if (!watching) return;
    watching = false;
    container.classList.remove('is-dueling');
    ui.watchBar.hidden = true;
    ctx.setLand(null);
    for (const id of fighterIds()) restoreAvatar(id);
    parked.clear();
    clearShots();
    clearAuras();
    ctx.snapCamera();
  }
  // คืนของในมือ/ตำแหน่งในลานฟังเพลงของคนที่เราวาดอยู่ในลาน
  function restoreAvatar(id) {
    const e = ctx.avatars.get(id);
    if (!e) return;
    e.av.setArenaClass(null);
    e.av.setHeld(e.loungeHeld ?? null);
    e.av.setGuard(false);
    const at = parked.get(id);
    if (!at) return;
    parked.delete(id);
    e.pos.set(at.x, at.y, at.z);
    e.viewY = at.y;
    e.ry = at.ry;
    e.sit = at.sit;
    e.rest = at.rest;
    e.target = { x: at.x, y: at.y, z: at.z, ry: at.ry };
  }
  // แมตช์ที่กดดูได้ (ยังไม่จบ และไม่ใช่ของเรา)
  const matches = () => [...active]
    .filter(([, m]) => !m.over && !m.ids.includes(ctx.myId()))
    .map(([id, m]) => ({ id, title: m.title }));
  function nextMatchId() {
    const ids = matches().map((m) => m.id);
    return ids[(ids.indexOf(match?.id) + 1) % ids.length] ?? null;
  }
  function renderWatchBar() {
    ui.watchBar.hidden = !watching;
    if (!watching || !match) return;
    ui.watchWho.textContent = `กำลังดู ${versus(match)}`;
    ui.watchNext.hidden = !matches().some((m) => m.id !== match.id);
  }
  let watchOn = null; // คนที่กล้องเกาะอยู่ตอนดูลานใหญ่
  // จุดที่กล้องคนดูมอง = กึ่งกลางระหว่างสองคน
  function watchFocus() {
    // ตกรอบแล้ว: กล้องตามคนที่ยังสู้กันอยู่ ไม่ค้างอยู่ที่ตัวเรา
    if (!watching && !(match?.ffa && downed())) return null;
    const up = present().filter((f) => !match.ffa || !isDown(f));
    const seen = up.map((f) => ctx.avatars.get(f.id)).filter(Boolean);
    if (!seen.length) return { x: ARENA_ORIGIN.x, y: 0, z: ARENA_ORIGIN.z };
    // ลานใหญ่คนกระจายกัน จุดกลางของทุกคนมักเป็นที่ว่าง → เกาะคนเดียวจนกว่าเขาจะตกรอบ แล้วย้ายไปคนที่ล้มเขา
    if (match.ffa && isBigMap(match.map) && seen.length > 2) {
      const on = up.find((f) => f.id === watchOn) ?? up[0];
      watchOn = on.id;
      const e = ctx.avatars.get(on.id) ?? seen[0];
      return { x: e.pos.x, y: e.viewY, z: e.pos.z };
    }
    const mean = (pick) => seen.reduce((sum, e) => sum + pick(e), 0) / seen.length;
    return { x: mean((e) => e.pos.x), y: mean((e) => e.viewY), z: mean((e) => e.pos.z) };
  }

  // ---------- เหตุการณ์จาก server ----------
  function setMatch(next) {
    match = next;
    const lengthLeft = next.msLeft ?? 0;
    phaseEndsAt = performance.now() + lengthLeft;
    for (const f of next.fighters) {
      const e = !f.left && ctx.avatars.get(f.id);
      if (e && e.loungeHeld === undefined) e.loungeHeld = e.av.held(); // จำของที่ถือในลานฟังเพลงไว้คืนตอนจบ
      // ของเราลดเองในเครื่องอยู่แล้ว → รับค่าจาก state แค่ครั้งแรก (ค่าตรงอยู่แล้วจาก duel:stamina ทุก 200 ms)
      if (f.status) applyStatus(f.id, f.status);
      if (Number.isFinite(f.stamina) && (f.id !== ctx.myId() || !stamina.has(f.id))) stamina.set(f.id, f.stamina);
      if (f.kit) setKit(f.id, f.kit);
      // cooldown สกิลของเรา: server บอกเวลาที่เหลือ (ค่าในเครื่องตอนกดเองแม่นกว่า เลยรับแค่ตอนต่างกันจริง)
      if (f.id === ctx.myId()) {
        syncCd('q', f.skillIn, f);
        syncCd('r', f.rIn, f);
      }
    }
    renderHud();
  }

  function syncCd(slot, left, f) {
    if (!Number.isFinite(left)) return;
    const at = performance.now() + left;
    if (left === 0) cds[slot] = { at: 0, total: 1 };
    else if (at > cds[slot].at + 150) cds[slot] = { at, total: SKILLS[skillOf(f, slot)]?.cd ?? left };
  }
  // เกจ/ขีดของอาชีพ · wind = ลมส่งเหลือกี่ ms → เก็บเป็นเวลาหมดของเครื่องเรา
  function setKit(id, { gauge, stack, wind }) {
    const f = fighterOf(id);
    if (!f) return;
    f.kit = { gauge, stack, windUntil: performance.now() + (wind ?? 0) };
    renderUlt(f);
  }
  const buffed = (kind, now) => book.has(ctx.myId(), kind, now);
  const windy = (now) => (myFighter()?.kit?.windUntil ?? 0) > now;

  // NPC ไม่มีตัวในลานฟังเพลง → สร้างตัวชั่วคราวตอนเริ่ม ลบตอนจบ (เฉพาะคนที่สู้กับมัน)
  function spawnNpcs() {
    for (const f of match.fighters) {
      if (!f.npc || ctx.avatars.has(f.id)) continue;
      const w = toWorld(f.pose.x, f.pose.z);
      ctx.addAvatar({ id: f.id, name: f.name, bot: true, look: f.look, pose: { x: w.x, y: 0, z: w.z, ry: f.pose.ry }, held: null });
      ctx.avatars.get(f.id).loungeHeld = null;
    }
  }

  // ข้อความบอกปุ่ม (ตามที่ผู้เล่นตั้งไว้ · สลับเมาส์ซ้าย/ขวาแล้วก็บอกตาม)
  // ปุ่มที่ป้ายอาชีพไม่ได้บอก (ตี/ชาร์จ/สกิลอยู่ในป้ายแล้ว · ที่เหลืออยู่ในแผงวิธีเล่น)
  function controlsHint() {
    const mouse = mouseSwapped() ? 'คลิกซ้าย' : 'คลิกขวา';
    const guard = settings().drag ? labelOf('block') : mouse; // ไม่ล็อกเมาส์ = คลิกขวาใช้หมุนกล้อง
    return `${guard} บล็อก · ${labelOf('roll')} สไลด์ · ${labelOf('heal')} ยา`;
  }

  // แมตช์ใหม่ในห้อง: ของเรา = เข้าลาน · ของคนอื่น = แค่จำไว้ซ่อนตัวเขา + แจ้งในแชท (หลายคู่สู้พร้อมกันได้)
  function start(next) {
    track(next);
    if (!next.fighters.some((f) => f.id === ctx.myId())) {
      const how = ctx.isDesktop() ? ' (กดปุ่มประลองเพื่อดู)' : '';
      if (!next.practice) ctx.notice(`${versus(next)} ในลานประลอง${how}`, 'sword');
      renderWatchBar();
      return;
    }
    clearView(); // ได้ลงสนามตอนกำลังดูคู่อื่น → ออกจากโหมดดูก่อน
    setMatch(next);
    ui.hud.hidden = false;
    spawnNpcs();
    enter();
    syncField(next.field);
    for (const ev of next.six ?? []) six(ev);
    showBanner('READY?', 900);
    if (next.ffa) ctx.notice(`${ARENA_MAPS[next.map]?.name ?? 'ลานใหญ่'} · ${next.fighters.length} คน ล้มแล้วตกรอบ คนสุดท้ายชนะ`);
    if (next.teams) {
      const team = TEAMS[myFighter().team];
      ctx.notice(`คุณอยู่${team.name} · เพื่อนล้ม ยืนข้างๆ ${REVIVE.ms / 1000} วิ เพื่อชุบ`);
    }
    missSeen.clear();
    const kind = myFighter()?.weapon;
    // เล่นอาชีพนี้มาหลายครั้งแล้ว = ไม่ต้องบอกอีก (โหมดลองอาชีพบอกเสมอ เข้ามาเพื่อลอง)
    const fresh = kind && settings().tips && shouldTip(kind);
    if (next.practice) ctx.notice('กดเลข 1–0 ใส่สกิลที่จะลอง (มีคำอธิบายขึ้นให้) · กดปุ่มสกิลค้าง = เล็ง · เปลี่ยนอาชีพกดปุ่มด้านล่าง (Esc ก่อนถ้าล็อกเมาส์)');
    else if (fresh) ctx.notice(controlsHint());
    if (fresh || next.practice) weaponTip(kind, true);
    hintUntil = settings().tips && ctx.isDesktop() && shouldTip('mouse') ? performance.now() + HINT_MS : 0;
  }
  // เข้าห้องตอนมีคนสู้อยู่: จำไว้เฉยๆ ไม่เด้งข้อความ
  function track(m) {
    active.set(m.id, { ids: m.fighters.filter((f) => !f.left).map((f) => f.id), title: versus(m), over: m.phase === 'over' });
  }

  function state(next) {
    if (!match || next.id !== match.id) return;
    const wasFight = match?.phase === 'fight';
    setMatch(next);
    if (viewing()) syncFighters();
    if (next.phase === 'fight' && !wasFight && viewing()) showBanner('FIGHT!', 900, 'is-go');
  }

  function hit(ev) {
    if (!match) return;
    const f = match.fighters.find((x) => x.id === ev.target);
    if (f) f.hp = ev.hp;
    if (Number.isFinite(ev.stamina)) stamina.set(ev.target, ev.stamina);
    renderHud();
    if (!viewing()) return;
    const entry = ctx.avatars.get(ev.target);
    if (!entry) return;
    const heavyHit = ev.heavy || ev.riposte; // ท่าสวนเข้า = เอฟเฟกต์ระดับท่าหนัก
    if (ev.blocked) {
      // บล็อกได้: ไม่สะดุ้ง ประกายสีเงินแทนเลือด · บอกว่ากันจากเท่าไหร่เหลือเท่าไหร่ (เห็นว่าบล็อกคุ้ม)
      if (ev.perfect) perfectBlock(entry, ev);
      else {
        vfx.block(entry, ev);
        if (ev.plunge && ev.knock) floatText(entry, 'กระเด็น!', 'is-stun');
        floatText(entry, Number.isFinite(ev.raw) ? `กัน ${ev.raw} → ${ev.dmg}` : `บล็อก −${ev.dmg}`, 'is-blocked');
      }
      if (ev.target === ctx.myId()) {
        riposteUntil = performance.now() + RIPOSTE.window;
        floatText(entry, 'สวนได้!', 'is-riposte-ready');
        vfx.riposte(entry, RIPOSTE.window); // ประกายทองที่มือตลอดช่วงที่สวนได้ (ข้อความลอยอ่านไม่ทันกลางวงตี)
      }
    } else {
      if (ev.target === ctx.myId()) ctx.standUp?.(); // โดนตีตอนนอนยั่ว = สะดุ้งลุก
      // ไม่ทำตัวขาววาบ (แสงฟุ้งขยายจนเห็นเป็นหุ่นขาว) รอยแผลของอาวุธบอกแทน
      // กำลังตีอยู่ = ไม่สะดุ้ง (เดิมท่าสะดุ้งทับท่าตีกลางคัน แขนวาร์ปกลับ ดูแปลก)
      if (!ATTACK_ANIMS.has(entry.av.gesture())) entry.av.play('flinch');
      floatText(entry, `-${ev.dmg}`, heavyHit ? 'is-heavy' : '');
      if (ev.riposte) floatText(entry, 'สวนกลับ!', 'is-riposte');
      if (ev.backstab) floatText(entry, 'แทงหลัง!', 'is-backstab');
      if (ev.executed) {
        floatText(entry, 'ปลิดชีพ!', 'is-heavy');
        vfx.art(ev.weapon, 'execute', { foe: entry, ry: Math.atan2(ev.kx ?? 0, ev.kz ?? 1) });
      }
      if (ev.exposed) floatText(entry, 'เข้าเป้า!', 'is-heavy');
      if (ev.guardMiss) floatText(entry, 'กันไม่ทัน!', 'is-guardmiss'); // ยกการ์ดอยู่แต่โดนจากข้าง/หลัง
      if (ev.spilled) spillDrink(entry, ev.target);
      stopAura(ev.target); // โดนตีเข้า = หลุดชาร์จ (server ตัดให้แล้ว)
      if (ev.target === ctx.myId()) breakFlow();
      vfx.impact(entry, ev, heavyHit);
    }
    // ภาพค้างแป๊บหนึ่งตอนตีเข้า (hit-stop) ให้รู้สึกว่าตีหนัก · ค้างแค่ท่าทาง/อนุภาค การเดินและ server ไม่หยุด
    if (!reducedMotion.matches) {
      const stop = ev.perfect ? PERFECT_HITSTOP : ev.blocked ? 0.06 : 0.05 + 0.06 * Math.min(1, (ev.dmg || 0) / 32);
      ctx.hitStop(heavyHit && !ev.blocked ? Math.max(stop, HEAVY_HITSTOP) : stop);
      // จอของคนตีกับคนโดนถูกดันไปตามทิศของแรง คนอื่นในลานไม่โดนดัน · โดนปัด = แรงชนกันไม่มีทิศ จึงสั่นแบบเดิม
      if (!ev.perfect && (ev.by === ctx.myId() || ev.target === ctx.myId())) {
        ctx.push(ev.kx, ev.kz, pushSize({ blocked: ev.blocked, heavy: heavyHit, ultimate: SKILLS[ev.weapon]?.gauge }));
      }
      if (ev.perfect && ev.by === ctx.myId()) ctx.shake(0.22);
    }
    // หน้าตาของการตรึง: กับดัก = ปากเหล็ก · ใยโลหิต = มีใยของท่าอยู่แล้ว ไม่ต้องมีของซ้อน · อื่นๆ = น้ำแข็ง (ตัวสถานะเองมากับ duel:status ที่ตามมาทันที)
    missTip(missTipForHit(ev, ctx.myId()));
    if (ev.root) body.setRootLook(ev.target, ROOT_LOOKS[ev.weapon] ?? 'ice');
    if (ev.target === ctx.myId()) {
      const now = performance.now();
      if (ev.stun) {
        stunUntil = Math.max(stunUntil, now + ev.stun);
        if (blocking) setBlocking(false); // server ลดการ์ดให้แล้ว
        motion = null;
      }
      if (ev.launch) motion = null;
      if (!ev.blocked) flashHurt(ev.dmg);
      if (!ev.down) ctx.knockback(ev.kx, ev.kz, ev.knock); // ล้มแล้ว server ไม่รับตำแหน่งใหม่ ห้ามไถล
      if (!reducedMotion.matches && ev.perfect) ctx.shake(0.12);
    }
    if (ev.down) fall(entry, ev.target);
  }

  // ---------- สถานะ / ของบนพื้น ----------
  // ใช้ทั้งจาก duel:status และ publicMatch · เด้งชื่อสถานะครั้งเดียวตอนเพิ่งติด (เวลาเหลือดูที่ไอคอนใต้หลอดเลือด)
  function applyStatus(id, left) {
    const now = performance.now();
    if (match?.phase === 'over') return; // จบแล้ว ไม่ติดสถานะค้างทับท่าปิดเกม
    const fresh = book.set(id, left, now);
    const entry = viewing() && ctx.avatars.get(id);
    if (!entry) return;
    for (const kind of fresh) floatText(entry, `${STATUSES[kind].name}!`, `is-status is-${kind}`);
    if (fresh.includes('launch')) startHop(entry, id, left.launch, now);
    if (id !== ctx.myId()) return;
    if (fresh.includes('stun') || fresh.includes('launch')) {
      if (blocking) setBlocking(false);
      breakFlow();
      motion = null;
      whiffUntil = 0;
    }
    if (fresh.includes('root')) {
      motion = null;
      ctx.stopWalking();
    }
  }
  function status(ev) {
    if (!match || !fighterOf(ev.id)) return;
    applyStatus(ev.id, ev.status);
  }
  // ลอยล้ม: ท่าล้มค้าง + ตัวลอยโค้ง · ของเราใช้แรงกระโดดจริง · NPC ไม่มีเครื่องส่งความสูงมา จึงยกในเครื่องเรา
  function startHop(entry, id, ms, now) {
    entry.av.setGuard(false);
    entry.av.play('ko', { hold: true, sec: Math.min(0.6, ms / 1000) });
    hops.set(id, { from: now, until: now + ms, lift: Boolean(fighterOf(id)?.npc) });
    if (id === ctx.myId()) ctx.launch(ms / 1000);
  }
  function tickHops(now) {
    for (const [id, h] of hops) {
      const entry = ctx.avatars.get(id);
      const done = now >= h.until || !book.has(id, 'launch', now);
      if (entry && h.lift && entry.target) {
        const k = Math.min(1, (now - h.from) / (h.until - h.from));
        entry.target.y = done ? 0 : Math.sin(k * Math.PI) * HOP_Y;
      }
      if (!done) continue;
      hops.delete(id);
      if (entry && !isDown(fighterOf(id)) && finish?.loseId !== id) entry.av.stop();
    }
  }
  function dot(ev) {
    const f = fighterOf(ev.target);
    if (!f) return;
    f.hp = ev.hp;
    renderHud();
    const entry = viewing() && ctx.avatars.get(ev.target);
    if (!entry) return;
    if (ev.kinds.includes('poison')) vfx.poison(entry);
    else entry.av.flash();
    floatText(entry, `-${ev.dmg}`, `is-dot is-${ev.kinds[0]}`);
  }
  const trap = (ev) => viewing() && field.addTrap(ev, performance.now());
  const trapEnd = (ev) => field.removeTrap(ev);
  const zone = (ev) => viewing() && field.addZone(ev, performance.now());
  function orb(ev) {
    if (!match) return;
    if (ev.state === 'spawn') {
      if (!viewing()) return;
      field.setOrb(ev, performance.now());
      showTip([['', `ลูกแก้ว: ${ORB_NAMES[ev.kind]}`]]);
      return;
    }
    const f = fighterOf(ev.id);
    if (f) f.hp = ev.hp;
    if (ev.kind === 'cd' && ev.id === ctx.myId()) cds = freshCds();
    renderHud();
    if (!viewing()) return;
    field.orbTaken();
    const entry = ctx.avatars.get(ev.id);
    if (!entry) return;
    floatText(entry, ev.kind === 'heal' ? `+${ev.gain}` : 'สกิลพร้อม!', ev.kind === 'heal' ? 'is-heal' : 'is-status is-root');
    fx.rise(entry.pos.x, entry.viewY + 0.1, entry.pos.z, { n: 20, radius: 0.6, hex: ev.kind === 'heal' ? 0x6af0a0 : 0x5aa9ff });
  }

  // ---------- 2v2: ล้ม / ชุบ / ออกกลางคัน ----------
  function lieDown(entry) {
    if (!entry) return;
    entry.av.setGuard(false);
    entry.sit = null;
    entry.rest = null;
    entry.av.play('ko', { hold: true });
    if (entry.target) entry.target.y = 0; // ตัวคนอื่น: ตำแหน่งสุดท้ายอาจกำลังกระเด็นลอยอยู่ → ลงพื้น
  }
  function fall(entry, id) {
    lieDown(entry);
    stopAura(id);
    floatText(entry, 'ล้ม!', 'is-heavy');
    if (id !== ctx.myId()) return;
    // ล้างสถานะสู้ของเราให้ตรงกับ server (ไม่ใช้ resetCombat: ตัวนั้นรีเซ็ตคูลดาวน์ยาและแสงชาร์จของคนอื่นด้วย)
    blocking = blockHeld = pendingDrink = false;
    stunUntil = busyUntil = whiffUntil = stillUntil = shadowUntil = drinkUntil = attackHeldAt = 0;
    spin = { until: 0, move: 1, text: '' };
    motion = face = null;
    breakFlow();
    setLockOn(null);
    ctx.stopWalking();
  }
  function startRevive(id, by, ms, done = 0) {
    stopRevive(id);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.94, REVIVE_SEGS, 1),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.geometry.setDrawRange(0, 0);
    scene.add(ring);
    revives.set(id, { by, ms, start: performance.now() - done, ring });
  }
  function stopRevive(id) {
    const r = revives.get(id);
    if (!r) return;
    scene.remove(r.ring);
    r.ring.geometry.dispose();
    r.ring.material.dispose();
    revives.delete(id);
  }
  const reviveProgress = (r, now) => Math.min(1, (now - r.start) / r.ms);
  function tickRevives(now) {
    for (const [id, r] of revives) {
      const e = ctx.avatars.get(id);
      if (!e) continue;
      r.ring.position.set(e.pos.x, e.viewY + 0.07, e.pos.z);
      r.ring.geometry.setDrawRange(0, Math.ceil(REVIVE_SEGS * reviveProgress(r, now)) * 6); // 1 ช่อง = 6 index
    }
  }
  function revive(ev) {
    const f = fighterOf(ev.id);
    if (!f) return;
    f.reviveBy = ev.by;
    renderHud();
    if (!viewing()) return;
    if (ev.by) startRevive(ev.id, ev.by, ev.ms);
    else stopRevive(ev.id);
  }
  function revived(ev) {
    const f = fighterOf(ev.id);
    if (!f) return;
    f.hp = ev.hp;
    f.reviveBy = null;
    stopRevive(ev.id);
    renderHud();
    const entry = viewing() && ctx.avatars.get(ev.id);
    if (!entry) return;
    entry.av.stop();
    floatText(entry, 'ลุกแล้ว!', 'is-heal');
    fx.rise(entry.pos.x, entry.viewY + 0.1, entry.pos.z, { n: 24, radius: 0.6, hex: 0x6af0a0 });
    fx.ring(entry.pos.x, entry.viewY + 0.05, entry.pos.z, { hex: 0x4ade80, radius: 1.8, life: 0.55 });
  }
  // สีประจำตัวในโหมดเหลือคนสุดท้าย = สีชุดที่ใส่อยู่ · อาชีพไม่ซ้ำใครใช้สีอาชีพ · ใช้ทั้งวงใต้เท้าและหน้าในแถบเลือด
  let hues = { id: null, of: new Map() };
  function hueOf(f) {
    if (hues.id !== match.id) {
      const tints = arenaTints(match.id, match.fighters);
      hues = { id: match.id, of: new Map(match.fighters.map((x) => [x.id, arenaCostume(x.cls, tints.get(x.id)).tint?.main ?? CLASS_COLORS[x.cls] ?? '#c0cbdc'])) };
    }
    return hues.of.get(f.id);
  }
  // server บอกว่ามีคนตกรอบ: จดอันดับ บอกทุกคนว่าใครล้มใคร เหลือกี่คน
  function ko(ev) {
    if (!match || ev.matchId !== match.id) return;
    const [f, by] = [fighterOf(ev.id), fighterOf(ev.by)];
    if (!f) return;
    Object.assign(f, { hp: 0, place: ev.place });
    if (by) by.kills = (by.kills ?? 0) + 1;
    if (by && (watchOn === f.id || f.id === ctx.myId())) watchOn = by.id;
    renderHud();
    if (!viewing()) return;
    const name = (x) => (x.id === ctx.myId() ? 'คุณ' : x.name);
    ctx.notice(`${by ? `${name(by)} ล้ม ${name(f)}` : `${name(f)} ตกรอบ`} · เหลือ ${ev.left} คน`, 'sword');
    const entry = !f.left && ctx.avatars.get(f.id);
    if (entry && entry.av.gesture() !== 'ko') fall(entry, f.id); // ล้มเพราะช่วงเดือด ไม่มีใครตี
  }
  function heat(ev) {
    if (!viewing() || ev.matchId !== match.id) return;
    showBanner('ช่วงเดือด', 1400, 'is-go');
    ctx.notice('ครบ 2 นาที เลือดทุกคนลดลงเรื่อย ๆ รีบล้มกันให้จบ');
  }
  function stormStart(ev) {
    if (!viewing() || ev.matchId !== match.id) return;
    showBanner('พายุมาแล้ว', 1400, 'is-go');
    ctx.notice('วงพายุบีบเข้ากลางลาน อยู่นอกวงเสียเลือดเรื่อย ๆ');
  }
  // สู้มาแล้วกี่ ms
  const stormSince = (now) => (match.phase === 'countdown' ? 0 : match.phase === 'over' ? stormHeld : (stormHeld = Math.max(0, FFA.heatAt - (phaseEndsAt - now))));
  let stormHeld = 0; // จบแมตช์แล้ววงค้างที่เดิมจนออกจากลาน
  let outside = false;
  function tickBigMap(now) {
    if (!match?.ffa || !isBigMap(match.map)) return;
    const since = stormSince(now);
    const r = storm.tick(arena.half, since, now);
    const spots = present().filter((f) => !isDown(f)).map((f) => ({ f, e: ctx.avatars.get(f.id) })).filter(({ e }) => e);
    const mine = spots.find(({ f }) => f.id === ctx.myId())?.e.pos;
    const p = mine && toLocal(mine.x, mine.z);
    outside = Boolean(p && r !== null && match.phase === 'fight' && since >= STORM.at && Math.hypot(p.x, p.z) > r);
    minimap.draw({
      half: arena.half, obstacles, storm: r, yaw: ctx.camYaw(),
      people: spots.map(({ f, e }) => ({ ...toLocal(e.pos.x, e.pos.z), ry: e.ry, color: hueOf(f), me: f.id === ctx.myId() })),
    }, now);
  }
  // วงสีทีมใต้เท้า: แยกเพื่อน/ศัตรูได้จากในลาน (สีเดียวกับหลอดเลือดบนจอ)
  function tickTeamRings() {
    if (!match?.teams && !match?.ffa) return;
    for (const f of present()) {
      const e = ctx.avatars.get(f.id);
      if (!e) continue;
      let ring = teamRings.get(f.id);
      if (!ring) {
        ring = new THREE.Mesh(
          new THREE.RingGeometry(0.42, 0.56, 28),
          new THREE.MeshBasicMaterial({ color: match.ffa ? hueOf(f) : TEAMS[f.team].hex, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
        );
        ring.rotation.x = -Math.PI / 2;
        scene.add(ring);
        teamRings.set(f.id, ring);
      }
      ring.position.set(e.pos.x, e.viewY + 0.05, e.pos.z);
      ring.visible = !isDown(f);
    }
  }
  function removeTeamRing(id) {
    const ring = teamRings.get(id);
    if (!ring) return;
    scene.remove(ring);
    ring.geometry.dispose();
    ring.material.dispose();
    teamRings.delete(id);
  }
  function clearTeamFx() {
    for (const id of [...revives.keys()]) stopRevive(id);
    for (const id of [...teamRings.keys()]) removeTeamRing(id);
  }
  // มีคนออกกลางคัน: เลิกซ่อนตัวเขา · ถ้าเป็นเราเอง = กลับลานฟังเพลง
  function left({ matchId, id }) {
    const listed = active.get(matchId);
    if (listed) listed.ids = listed.ids.filter((other) => other !== id);
    if (!match || match.id !== matchId) return renderWatchBar();
    if (id === ctx.myId()) return clearView();
    const f = fighterOf(id);
    if (!f) return;
    Object.assign(f, { left: true, hp: 0, reviveBy: null });
    stopRevive(id);
    stopAura(id);
    removeTeamRing(id);
    const entry = ctx.avatars.get(id);
    if (viewing() && entry) {
      entry.av.stop();
      entry.tag.setFight(null);
      restoreAvatar(id);
      delete entry.loungeHeld;
    }
    ctx.notice(`${f.name} ออกจากการประลอง`, 'sword');
    renderHud();
  }

  // ปัดจังหวะพอดี: การ์ดแตกพุ่งใส่คนตี + ดาวทอง + ป้าย "ปัด!" · คนตีระยะประชิดเสียหลัก (server ตั้งมึนแล้ว ส่ง stagger มา)
  function perfectBlock(entry, ev) {
    floatText(entry, 'ปัด!', 'is-perfect');
    vfx.perfect(entry, ctx.avatars.get(ev.by));
    if (!ev.stagger) return;
    const attacker = ctx.avatars.get(ev.by);
    if (attacker) {
      floatText(attacker, 'เสียหลัก!', 'is-stun');
      if (!ATTACK_ANIMS.has(attacker.av.gesture())) attacker.av.play('flinch');
    }
    if (ev.by !== ctx.myId()) return;
    stunUntil = Math.max(stunUntil, performance.now() + ev.stagger);
    if (blocking) setBlocking(false);
    breakFlow();
    motion = null;
  }

  // โดนตีระหว่างดื่มยา: ยาหก ไม่ได้เลือด (server ตัดสินแล้ว) · ท่าดื่มถูกท่าสะดุ้งทับเอง · cd ยาไม่คืน
  function spillDrink(entry, id) {
    floatText(entry, 'ยาหก!', 'is-spill');
    fx.puff(entry.pos.x, entry.viewY + 1.2, entry.pos.z, { n: 10, spread: 1.6, up: 0.6, hex: 0x4ade80 });
    if (id !== ctx.myId()) return;
    pendingDrink = false;
    drinkUntil = 0;
    busyUntil = Math.min(busyUntil, performance.now());
  }

  // โดนตี: ขอบจอแดงวาบ · ดาเมจมากวาบเข้มกว่า (มีด 6 จางๆ · ค้อน 32 เข้มสุด) · บล็อกได้ไม่วาบ จะได้รู้ว่ากันได้
  // ใช้ el.animate() ไม่ใช้ CSS animation: เครื่องที่ตั้งลดการเคลื่อนไหว CSS ทั้งเว็บปิด animation หมด (!important)
  // แต่การวาบสีจางลงไม่ใช่การเคลื่อนที่ และเป็นสัญญาณว่าโดนตี จึงต้องเห็นทุกเครื่อง
  let hurtAnim = null;
  function flashHurt(dmg) {
    hurtAnim?.cancel(); // โดนติดกันเร็วๆ เริ่มวาบใหม่ทุกที
    hurtAnim = ui.hurt.animate([{ opacity: Math.min(1, 0.45 + (dmg || 0) / 40) }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
  }

  // เงาของนักฆ่าออกท่าเดียวกับเจ้าของจากจุดที่มันยืน
  function mimic(ev, spec) {
    const entry = ev.mimic && ctx.avatars.get(ev.id);
    if (entry) vfx.mimic(entry, { at: toWorld(ev.mimic.x, ev.mimic.z), ry: ev.mimic.ry, anim: spec.anim, windup: ev.windup / 1000, range: spec.range, heavy: spec.heavy });
  }
  function swing(ev) {
    if (!viewing()) return;
    if (ev.mimic) mimic(ev, attackSpec(ev.weapon, ev.step ?? 0));
    if (ev.id === ctx.myId()) {
      // ท่าของเราเล่นไปแล้วตอนกด · กระโดดฟัน: server ตัดสินจุดลงเอง → หันเส้นทางพุ่งไปจุดนั้น (เหมือนกระโจน)
      const now = performance.now();
      if (ev.plunge && motion?.next) motion.next.at = toWorld(ev.x, ev.z);
      else if (ev.plunge && motion) dashTo(ctx.me(), toWorld(ev.x, ev.z), motion.until - now, now);
      return;
    }
    const entry = ctx.avatars.get(ev.id);
    entry?.av.setGuard(false); // ตีแล้ว server ลดการ์ดให้เอง
    if (ev.plunge) playPlunge(entry, ev.weapon, ev.ry, toWorld(ev.x, ev.z), ev.windup);
    else playSwing(entry, ev.weapon, ev.windup, ev.ry, ev.step ?? 0);
  }

  // เตือนเขตโดนของการตีปกติ ใช้พื้นร้าวแบบเดียวกับสกิล · บวกรัศมีตัว เพราะ server นับว่าโดนตั้งแต่ขอบตัวแตะเขต
  function warn(at, radius, ms, cls) {
    if (ms > 0) vfx.omen({ x: at.x, z: at.z, radius: radius + BODY_RADIUS, ms, cls });
  }

  // กระโดดฟัน (ทุกเครื่องเห็นเหมือนกัน): ท่าฟันลง + พื้นร้าวตรงจุดลงตั้งแต่กด (หลบทัน) + ลงพื้นแล้วฝุ่น/พื้นแตก/รอยฟัน
  function playPlunge(entry, kind, ry, at, windup) {
    const p = PLUNGES[kind];
    if (!entry || !p) return;
    if (entry.target) entry.target.ry = ry;
    entry.av.play(p.anim, { sec: windup / 1000 + 0.45, hitAt: windup / 1000 });
    warn(at, p.radius, windup, kind);
    vfx.plunge(entry, kind, p, ry, at, windup);
  }

  // ท่าบล็อก/กลิ้ง/แดชของทุกคน (server ยืนยันแล้ว) · ของเราเล่นไปก่อนแล้ว เลยสนใจแค่ตอนโดนปฏิเสธ
  function act(ev) {
    if (!viewing()) return;
    if (ev.id === ctx.myId()) {
      if (Number.isFinite(ev.stamina)) setMyStamina(ev.stamina);
      if (ev.act === 'denied') {
        motion = null; // สตามินาฝั่ง server ไม่พอ → หยุดพุ่ง
        if (pendingDrink) cancelDrink();
      }
      if (ev.act === 'block' && ev.on !== blocking) setBlocking(ev.on);
      if (ev.act === 'heal') pendingDrink = false;
      return;
    }
    const entry = ctx.avatars.get(ev.id);
    if (!entry) return;
    if (ev.act === 'heal') {
      entry.av.setGuard(false);
      entry.av.play('drink', { sec: (ev.ms ?? POTION.ms) / 1000 });
    } else if (ev.act === 'block') entry.av.setGuard(ev.on);
    else if (ev.act === 'roll' || ev.act === 'dash') {
      entry.av.setGuard(false);
      entry.av.play(ev.act, { sec: ev.ms / 1000 + (ev.act === 'dash' ? 0.08 : 0) });
      if (ev.act === 'roll') vfx.roll(entry, entry.ry, ev.ms);
    }
  }

  // ดื่มยาเสร็จ (server): เลือดเข้า + ตัวเลขเขียวลอย + ประกายเขียว
  function healed(ev) {
    const f = match?.fighters.find((x) => x.id === ev.id);
    if (!f) return;
    f.hp = ev.hp;
    // เลือดจากสกิล (วงแสง ดูดเลือด) ไม่เกี่ยวกับยาที่กำลังดื่มอยู่
    if (ev.id === ctx.myId() && !ev.art) {
      pendingDrink = false;
      drinkUntil = 0;
    }
    renderHud();
    const entry = viewing() && ctx.avatars.get(ev.id);
    if (!entry) return;
    floatText(entry, `+${ev.gain}`, 'is-heal');
    if (ev.art) return;
    fx.puff(entry.pos.x, entry.viewY + 1, entry.pos.z, { n: 10, spread: 1.6, up: 2, hex: 0x4ade80 });
    fx.rise(entry.pos.x, entry.viewY + 0.1, entry.pos.z, { n: 18, radius: 0.55, hex: 0x6af0a0 });
    fx.ring(entry.pos.x, entry.viewY, entry.pos.z, { hex: 0x4ade80, radius: 1.4, life: 0.55 });
  }

  function updateStamina(values) {
    for (const [id, v] of Object.entries(values ?? {})) stamina.set(id, v);
    renderStamina();
  }

  function dodge(ev) {
    const entry = viewing() && ctx.avatars.get(ev.target);
    if (entry) floatText(entry, 'หลบ!', 'is-dodge');
  }


  // step = จังหวะคอมโบ (0,1,2) · ใช้ท่า/ระยะ/มุมของจังหวะนั้น (attackSpec) ภาพจึงตรงกับที่ server ตัดสิน
  function playSwing(entry, kind, windup, ry, step = 0) {
    if (!entry) return;
    const spec = attackSpec(kind, step);
    if (!spec) return;
    // ไม่ตั้ง entry.ry ตรงๆ (ตัวจะวาร์ปหมุนในเฟรมเดียว) · คนอื่น = ตั้งเป้าแล้วให้ระบบเดิมหมุนตามนุ่มๆ
    if (entry.target) entry.target.ry = ry;
    entry.av.play(spec.anim, { sec: windup / 1000 + (spec.heavy ? 0.45 : 0.35), hitAt: windup / 1000 });
    if (spec.type === 'slam') warn({ x: entry.pos.x + Math.sin(ry) * spec.range, z: entry.pos.z + Math.cos(ry) * spec.range }, spec.radius, windup, kind);
    vfx.swing(entry, kind, { ...spec, windup }, ry);
  }

  // ---------- ท่าชาร์จ (กดตีค้าง) ----------
  // ภาพตอนปล่อยท่าชาร์จ (ทั้งของเราและคู่) · server ตัดสินโดน · ท่ายิงได้ลูกจาก duel:shot แยกต่างหาก
  function playCharge(entry, key, windup, ry) {
    const c = CHARGES[key];
    if (!entry || !c) return;
    if (entry.target) entry.target.ry = ry;
    entry.av.play(c.anim, { sec: windup / 1000 + 0.45, hitAt: windup / 1000 });
    if (c.type === 'around') warn(entry.pos, c.radius, windup, c.cls);
    vfx.charge(entry, key, windup, ry);
  }

  // ภาพตอนสะสมแรง ค่อยๆ เข้มจนชาร์จเต็ม · จำ entry ไว้เอง เพราะคนออกห้องแล้วหาจากไอดีไม่เจอ
  function startAura(id, key) {
    const c = CHARGES[key];
    const entry = ctx.avatars.get(id);
    if (!c || !entry || auras.has(id)) return;
    auras.set(id, { start: performance.now(), entry });
    vfx.chargeStart(entry, c.cls, hexOf(CLASS_COLORS[c.cls] ?? '#ffffff'));
  }
  function stopAura(id) {
    const a = auras.get(id);
    if (!a) return;
    vfx.chargeStop(a.entry);
    auras.delete(id);
  }
  function clearAuras() {
    for (const id of [...auras.keys()]) stopAura(id);
  }
  function tickAuras(now) {
    for (const [id, a] of auras) {
      if (ctx.avatars.get(id) !== a.entry) stopAura(id);
      else vfx.charging(a.entry, Math.min(1, (now - a.start) / CHARGE.full));
    }
  }

  // server ตอบเรื่องชาร์จ: ของคู่ = แสงชาร์จ/ท่าปล่อย · ของเรา = สนใจแค่ตอนโดนปฏิเสธ (ดับแสง ไม่ออกท่า)
  function chargeEvent(ev) {
    if (!viewing()) return;
    if (ev.mimic) mimic(ev, { ...CHARGES[ev.charge], heavy: true });
    if (ev.id === ctx.myId()) {
      if (ev.denied) breakFlow();
      // เราปล่อยก่อนถึงขั้นต่ำในเครื่อง แต่ server นับว่าถึง (เน็ตหน่วงตอนส่งเริ่มชาร์จ) → ยึดตาม server เล่นท่าตอนนี้
      else if (Number.isFinite(ev.windup) && !chargePlayed) {
        chargePlayed = true;
        const now = performance.now();
        readyFrom = now;
        readyAt = now + ev.windup + CHARGE.recover;
        face = { ry: ev.ry, until: now + ev.windup + FACE_HOLD_MS };
        playCharge(ctx.me(), ev.charge, ev.windup, ev.ry);
      }
      return;
    }
    const entry = ctx.avatars.get(ev.id);
    if (!entry) return;
    if (ev.on) {
      entry.av.setGuard(false);
      startAura(ev.id, ev.charge);
      return;
    }
    stopAura(ev.id);
    if (Number.isFinite(ev.windup)) playCharge(entry, ev.charge, ev.windup, ev.ry);
  }

  // กดค้างนานพอ → เริ่มชาร์จ (เรียกจาก tick) · อาชีพไม่มีท่าชาร์จ / ยกการ์ด / มึน = ไม่ชาร์จ
  function startCharge(now) {
    const f = myFighter();
    const key = CLASS_CHARGE[f?.cls ?? f?.weapon];
    if (!key || !canAct(now) || blocking) {
      attackHeldAt = 0;
      return;
    }
    chargeFrom = now;
    chargePlayed = false;
    startAura(ctx.myId(), key);
    ctx.send.charge(true);
    aimId = null;
    if (settings().aim) aim.charge(now);
  }
  // ปล่อยปุ่มตี: ชาร์จยังไม่ถึงขั้นต่ำ = ยกเลิกเงียบๆ · ถึงแล้ว = ออกท่า (รอจบท่าตีเดิมก่อน เหมือน server)
  function attackUp() {
    attackHeldAt = 0;
    if (!chargeFrom) return;
    const now = performance.now();
    const f = myFighter();
    const key = CLASS_CHARGE[f?.cls ?? f?.weapon];
    const c = CHARGES[key];
    const power = chargePower(now - chargeFrom);
    const aimed = aim.chargeEnd();
    chargeFrom = 0;
    stopAura(ctx.myId());
    const entry = ctx.me();
    if (power === null) missTip('early');
    if (!entry || !c || power === null || !canAct(now)) {
      ctx.send.charge(false, entry ? aimed?.ry ?? aimRy(entry) : undefined, aimed?.own); // ส่งทิศไปด้วย เผื่อ server นับว่าถึงขั้นต่ำ
      return;
    }
    const ry = aimed?.ry ?? aimRy(entry);
    const windup = Math.max(now, readyAt) - now + c.windup;
    readyFrom = now;
    readyAt = now + windup + CHARGE.recover;
    combo = 0;
    comboUntil = 0;
    face = { ry, until: now + windup + FACE_HOLD_MS };
    if (c.lunge) {
      const speed = c.lunge / (Math.max(50, windup) / 1000);
      motion = { vx: Math.sin(ry) * speed, vz: Math.cos(ry) * speed, until: now + windup };
    }
    chargePlayed = true;
    playCharge(entry, key, windup, ry);
    ctx.send.charge(false, ry, aimed?.own);
  }

  // ---------- สกิล Q / R / ไม้ตาย V ----------
  // ท่าทางของตัวละคร · key = ชื่อสกิล · ms = ท่ากินเวลาเท่าไหร่
  function skillPose(entry, s, windup, ry, ms) {
    if (entry.target) entry.target.ry = ry;
    if (s.type === 'parry') {
      // ตั้งท่ารับ: ยกอาวุธค้าง + วงแสงสีอาชีพรอบตัวตลอดช่วงรับ
      entry.av.setGuard(true);
      setTimeout(() => entry.av.setGuard(entry === ctx.me() ? blocking : false), s.window);
      return;
    }
    if (s.combo) {
      // ฟันรัว: สลับซ้ายขวาทุกจังหวะ ทีสุดท้ายฟันไขว้ลง
      s.combo.forEach((_, i) => setTimeout(() => viewing() && entry.av.gesture() !== 'ko' && entry.av.play(i === s.combo.length - 1 ? 'dchop' : 'dslice', { sec: s.every / 1000 + (i === s.combo.length - 1 ? 0.3 : 0.08), hitAt: 0.03 }), windup + i * s.every - 30));
      return;
    }
    entry.av.play(s.anim ?? 'slash', { sec: (s.ticks && !s.free ? ms : windup) / 1000 + 0.35, hitAt: windup / 1000 });
  }
  // ภาพของสกิล + สัญญาณเตือนบนพื้นตามเขตที่ server ใช้ตัดสินจริง · ex = จุดลง/แนว/รอยแยก (พิกัดในฉาก)
  function skillEffect(entry, key, windup, ry, ms, ex = {}) {
    const s = SKILLS[key];
    // ลากเส้นที่สอง = เวลาสาดเปลี่ยน สัญญาณของเส้นแรกต้องเริ่มนับใหม่พร้อมกัน
    for (const o of inkOmens.get(entry) ?? []) o.end();
    const omens = skillOmens(s, entry.pos, { windup, ry, ms, ...ex }).filter((o) => o.ms > 0).map((o) => vfx.omen(o));
    if (s.type === 'ink') inkOmens.set(entry, omens);
    else inkOmens.delete(entry);
    vfx.skill(entry, key, windup, ry, ms, ex);
  }
  function playSkill(entry, key, windup, ry, ms, ex) {
    if (!entry || !SKILLS[key]) return;
    skillPose(entry, SKILLS[key], windup, ry, ms);
    skillEffect(entry, key, windup, ry, ms, ex);
  }

  // จุดจาก server (หรือคำนวณเองตอนเรากด) → พิกัดในฉาก
  const inScene = (p) => toWorld(p.x, p.z);
  const skillPlace = ({ x, z, points, spots, drops, from, to, reach, swap, bomb, lines, cross, dir, jelly, wall, again }) => ({
    ...(Number.isFinite(x) ? { at: toWorld(x, z) } : {}),
    ...(points ? { points: points.map(inScene) } : {}),
    ...(spots ? { spots: spots.map(inScene) } : {}),
    ...(drops ? { drops: drops.map(inScene) } : {}),
    ...(from ? { from: inScene(from) } : {}),
    ...(to ? { to: inScene(to) } : {}),
    ...(reach ? { reach } : {}),
    ...(swap ? { swap, bomb } : {}),
    ...(lines ? { lines: lines.map((l) => ({ a: inScene(l.a), b: inScene(l.b) })), cross: inScene(cross) } : {}),
    ...(Number.isFinite(dir) ? { dir } : {}),
    ...(jelly ? { jelly } : {}),
    ...(again ? { again, wall } : {}),
  });
  function ownPlace(entry, s, ry) {
    const from = toLocal(entry.pos.x, entry.pos.z);
    const others = foes().map((f) => toLocal(f.entry.pos.x, f.entry.pos.z));
    if (s.type === 'seesaw' || s.type === 'stillair') return skillPlace(castPoint(from, ry, s, others, obstacles));
    if (s.type === 'line') return skillPlace({ points: linePoints(from, ry, s, obstacles) });
    if (s.type === 'leap') return skillPlace(leapLanding(from, ry, s, others, obstacles));
    if (s.type === 'hop') return skillPlace(farthestSpot(from, ry + Math.PI, s.back, obstacles));
    return {};
  }
  // พุ่งไปจุด at ให้ถึงใน ms (กระโจน / ก้าวสวน)
  function dashTo(entry, at, ms, now) {
    const sec = Math.max(0.05, ms / 1000);
    motion = { vx: (at.x - entry.pos.x) / sec, vz: (at.z - entry.pos.z) / sec, until: now + ms };
  }
  // server ยืนยันสกิล: ของคู่ = เล่นท่า+ภาพ · ของเราเล่นท่าไปแล้วตอนกด เหลือภาพของท่าที่ต้องรอจุดจริง
  const riders = new Map();
  const dolls = new Set();
  const dismounts = new Map();
  let followUntil = 0;
  function six(ev) {
    if (!viewing()) return;
    const e = ctx.avatars.get(ev.by);
    const now = performance.now();
    wonders.six(ev, now);
    if (ev.skill === 'blooddoll') {
      if (ev.step === 'state') dolls.add(ev.by);
      else if (ev.step === 'end') dolls.delete(ev.by);
    }
    if (ev.skill === 'windstag') {
      if (ev.dash && riders.has(ev.by)) dismounts.set(ev.by, now);
      if (ev.step === 'end' || ev.dash) riders.delete(ev.by);
      else if (ev.step === 'state') riders.set(ev.by, ev.ry);
    }
    if (ev.step === 'flip' && ev.flying?.length && ev.actor === ctx.myId() && myFighter()?.weapon === 'hammer') {
      readyAt = Math.min(readyAt, now);
      followUntil = now + SKILLS.seesaw.launch;
    }
    if (ev.step === 'move' && e) {
      const pos = { ...toWorld(ev.x, ev.z), y: ev.y };
      Object.assign(e.pos, pos);
      if (e.target) Object.assign(e.target, pos);
      e.viewY = ev.y;
      e.vy = 0;
      if (e === ctx.me()) motion = null;
    } else if (e) {
      vfx.art(ev.skill, ev.step, { e, ev, foe: ctx.avatars.get(ev.target), toWorld, reason: ev.reason });
    }
  }
  function skillEvent(ev) {
    if (!viewing()) return;
    const mine = ev.id === ctx.myId();
    const now = performance.now();
    if (ev.denied) {
      if (mine) skillDenied(ev, now);
      return;
    }
    const entry = ctx.avatars.get(ev.id);
    const s = SKILLS[ev.skill];
    if (!entry || !s) return;
    if (ev.mimic) mimic(ev, s);
    wonders.cast(ev, now); // ต้องมาก่อนทางลัดของท่าเราเองข้างล่าง ไม่งั้นท่าที่เล่นไปก่อนแล้ว (ดาราโคจร) กดซ้ำไม่ได้
    if (mine && !ev.swap && !ev.again && !CONFIRMED.has(s.type)) {
      // กระโจน: server เป็นคนตัดสินจุดลง → หันเส้นทางไปจุดนั้นในเวลาที่เหลือ
      if (DASHES.has(s.type) && motion) dashTo(entry, toWorld(ev.x, ev.z), motion.until - now, now);
      return;
    }
    const ex = skillPlace(ev);
    if (ev.swap) moveTo(entry, ex.at, ev.ry, mine);
    if (!mine || ev.swap || ev.again) skillPose(entry, ev.swap ? { anim: s.anim } : s, ev.windup, ev.ry, ev.ms);
    skillEffect(entry, ev.skill, ev.windup, ev.ry, ev.ms, ex);
    if (s.type === 'burst') dropRifts(ev.id); // ท่านี้ใช้รอยแยกทั้งหมดไปแล้ว
    if (s.type === 'doom') vanished.set(ev.id, { from: now + VANISH_LEAD_MS, until: now + ev.windup + 60 });
    if (s.vanish) vanished.set(ev.id, { from: now + VANISH_LEAD_MS, until: now + ev.ms + 200 });
    if (s.type === 'hop') lean.set(entry, { from: now, ms: ev.windup });
    if (s.type === 'path' && !s.free) throwHeld(entry, { from: now + ev.windup, until: now + ev.ms, at: { x: ev.x, z: ev.z }, ry: ev.ry, s: { ...s, reach: ev.reach } });
    if (mine && s.type === 'shadow') shadowUntil = ev.swap ? 0 : now + ev.ms;
  }
  // server ไม่ให้ใช้ (จังหวะในเครื่องต่างกันนิดเดียว) → คืนสถานะ ขยับได้ทันที
  function skillDenied(ev, now) {
    const slot = ev.slot ?? 'q';
    busyUntil = Math.min(busyUntil, now);
    whiffUntil = 0;
    stillUntil = 0;
    if (cds[slot]) cds[slot] = { ...cds[slot], at: ev.skillIn ? now + ev.skillIn : 0 };
    motion = null;
    spin = { until: 0, move: 1, text: '' };
  }
  // ย้ายที่ทันที (สลับเงา / ย้อนเวลา / โผล่จากจันทร์แดง) · ตั้งเป้าของคนอื่นด้วย ไม่งั้นตัวไถลกลับจุดเก่า
  function moveTo(entry, at, ry, mine) {
    entry.pos.x = at.x;
    entry.pos.z = at.z;
    if (Number.isFinite(ry)) entry.ry = ry;
    if (entry.target) Object.assign(entry.target, { x: at.x, z: at.z, ry: entry.ry });
    if (!mine) return;
    motion = null;
    stillUntil = 0;
    face = { ry: entry.ry, until: performance.now() + FACE_HOLD_MS };
    ctx.sendPoseNow();
  }
  function warp(ev) {
    const entry = viewing() && ctx.avatars.get(ev.id);
    if (!entry) return;
    const from = { x: entry.pos.x, z: entry.pos.z };
    const to = toWorld(ev.x, ev.z);
    vanished.delete(ev.id);
    moveTo(entry, to, ev.ry, ev.id === ctx.myId());
    vfx.warp(entry, ev.skill, from, to);
    const [anim, sec, hitAt] = WARP_POSE[ev.skill] ?? [];
    if (anim) entry.av.play(anim, { sec, hitAt });
  }
  // วงดูด: ตัวเราขยับเอง (ตำแหน่งเป็นของเครื่องเรา) · บอทถูกดูดที่ server
  function pull(ev) {
    if (!viewing()) return;
    const at = toWorld(ev.x, ev.z);
    const drifting = { vx: ev.vx ?? 0, vz: ev.vz ?? 0 }; // พายุเคลื่อนไปเรื่อย ๆ วงดูดต้องไปด้วย
    pulls.push({ ...at, ...drifting, born: performance.now(), radius: ev.radius, speed: ev.speed, ramp: ev.ramp, ms: ev.ms, by: ev.by, until: performance.now() + ev.ms });
    if (ev.skill === 'cyclone') vfx.storm({ ...at, ...drifting, radius: ev.radius, ms: ev.ms });
  }
  function drift() {
    const now = performance.now();
    for (let i = pulls.length - 1; i >= 0; i -= 1) if (now >= pulls[i].until) pulls.splice(i, 1);
    const entry = ctx.me();
    if (!pulls.length || !inArena || !entry || downed() || motion || match?.phase !== 'fight') return null;
    let vx = 0;
    let vz = 0;
    for (const p of pulls) {
      if (fighterOf(p.by)?.team === myFighter()?.team) continue;
      const age = (now - p.born) / 1000;
      const dx = p.x + p.vx * age - entry.pos.x;
      const dz = p.z + p.vz * age - entry.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > p.radius || d < 0.15) continue;
      const v = Math.min(pullSpeed(p, (now - p.born) / p.ms), d * 6); // ใกล้กลางแล้วผ่อนแรง ไม่งั้นตัวสั่นข้ามไปข้ามมา
      vx += (dx / d) * v;
      vz += (dz / d) * v;
    }
    return vx || vz ? { vx, vz } : null;
  }
  function rift(ev) {
    if (!viewing()) return;
    dropRift(ev.old);
    dropRift(ev.id);
    rifts.set(ev.id, { by: ev.by, x: ev.x, z: ev.z, ...vfx.rift({ ...toWorld(ev.x, ev.z), ms: ev.ms }) });
  }
  function dropRift(id) {
    rifts.get(id)?.end();
    rifts.delete(id);
  }
  function dropRifts(by) {
    for (const [id, r] of rifts) if (r.by === by) dropRift(id);
  }
  function kit(ev) {
    if (match) setKit(ev.id, ev);
  }
  // เริ่มแมตช์/เข้ามาดูกลางคัน: วางของบนลานตามที่ server บอก
  function syncField(data) {
    field.sync(data, performance.now());
    for (const id of [...rifts.keys()]) dropRift(id);
    data?.rifts?.forEach(rift);
    wonders.sync(data);
  }
  function tickArts(now) {
    for (const [id, v] of vanished) if (now >= v.until) vanished.delete(id);
    for (const [entry, v] of thrown) {
      if (now >= v.until) {
        catchHeld(entry);
        continue;
      }
      if (now < v.from) continue;
      const p = throwPoint(v.at, v.ry, v.s, (now - v.from) / (v.until - v.from));
      const w = toWorld(p.x, p.z);
      entry.av.stow(true);
      v.item.place(w.x, w.z, now / 1000);
    }
  }
  function throwHeld(entry, v) {
    const kind = entry.av.held();
    if (!kind) return;
    catchHeld(entry);
    thrown.set(entry, { ...v, item: createThrownWeapon(scene, kind) });
  }
  function catchHeld(entry) {
    const v = thrown.get(entry);
    if (!v) return;
    v.item.remove();
    entry.av.stow(false);
    thrown.delete(entry);
  }
  function clearArts() {
    riders.clear();
    dolls.clear();
    dismounts.clear();
    followUntil = 0;
    inkOmens.clear();
    wonders.clear();
    aim.cancel();
    clearTimeout(blindTimer);
    ui.dark.classList.remove('is-on');
    guardOffUntil = 0;
    vanished.clear();
    lean.clear();
    for (const entry of [...thrown.keys()]) catchHeld(entry);
    pulls.length = 0;
    rifts.clear(); // ตัวภาพ vfx.clear() เก็บให้แล้ว
  }

  // สวนกลับสำเร็จ: ก้าวเข้าหาคนตีแล้วฟันสวนจริง (server ตัดสินดาเมจอีก delay ms) · ลูกยิง = ปัดกลับไปหาคนยิง
  function parry(ev) {
    const entry = viewing() && ctx.avatars.get(ev.target);
    if (!entry) return;
    const foe = ctx.avatars.get(ev.by);
    const ry = foe ? Math.atan2(foe.pos.x - entry.pos.x, foe.pos.z - entry.pos.z) : entry.ry;
    const now = performance.now();
    const mine = ev.target === ctx.myId();
    entry.av.setGuard(false);
    if (entry.target) entry.target.ry = ry;
    floatText(entry, ev.reflect ? 'ตีกลับ!' : 'สวนกลับ!', 'is-parry');
    vfx.parried(entry, ry, ev.reflect ? undefined : ev.delay);
    if (mine) {
      whiffUntil = 0;
      face = { ry, until: now + ev.delay + FACE_HOLD_MS };
    }
    if (ev.reflect) {
      entry.av.play('slice', { sec: 0.4, hitAt: 0.08 });
    } else if (ev.counter) {
      entry.av.play('slash', { sec: ev.delay / 1000 + 0.4, hitAt: ev.delay / 1000 });
      if (mine) {
        busyUntil = now + ev.delay;
        const gap = foe ? Math.hypot(foe.pos.x - entry.pos.x, foe.pos.z - entry.pos.z) - 0.9 : 0;
        const step = Math.min(ev.step, Math.max(0, gap)); // ไม่ก้าวทะลุตัวคนตี
        if (!isRooted(now)) dashTo(entry, { x: entry.pos.x + Math.sin(ry) * step, z: entry.pos.z + Math.cos(ry) * step }, ev.delay, now);
      }
    }
    if (!reducedMotion.matches) ctx.hitStop(PERFECT_HITSTOP);
  }

  function shot(ev) {
    if (!viewing()) return;
    const w = toWorld(ev.x, ev.z);
    // size = ท่าชาร์จ (ธนูทะลวง/อุกกาบาต) ลูกใหญ่กว่าปกติ · มีดที่ขว้างได้ตอนนี้มีแต่มีดพิษ
    const s = { kind: ev.kind, size: ev.size ?? 1, pos: new THREE.Vector3(w.x, ev.y, w.z), vx: ev.vx, vz: ev.vz, venom: ev.kind === 'knife' };
    shots.set(ev.id, { ...s, view: vfx.shot(s), until: performance.now() + ev.life * 1000 + 200 });
  }

  function shotEnd(ev) {
    const s = shots.get(ev.id);
    if (!s) return;
    const w = toWorld(ev.x, ev.z);
    s.pos.set(w.x, s.pos.y, w.z); // แตกตรงจุดที่ server บอก ไม่ใช่จุดที่เครื่องเราเดินไปถึง
    dropShot(ev.id, s);
  }
  function dropShot(id, s) {
    s.view.end();
    shots.delete(id);
  }

  function end(ev) {
    const why = { ko: 'น็อก!', time: 'หมดเวลา', left: 'อีกฝ่ายออกจากห้อง' }[ev.reason] ?? '';
    const ended = active.get(ev.matchId);
    if (ended) ended.over = true;
    if (!match || ev.matchId !== match.id) { // แมตช์ของคนอื่น
      renderWatchBar();
      ctx.notice(ev.winner ? `${ev.winner} ชนะการประลอง (${why})` : 'การประลองจบลงด้วยผลเสมอ', 'trophy');
      return;
    }
    match.phase = 'over';
    match.winner = ev.winner;
    for (const id of [...revives.keys()]) stopRevive(id);
    phaseEndsAt = performance.now() + RESULT_MS;
    const wins = Object.entries(ev.wins ?? {}).map(([name, n]) => `${name} ${n}`).join(' · ');
    setLockOn(null);
    if (watching) ctx.notice(ev.winner ? `${ev.winner} ชนะการประลอง (${why})` : 'การประลองจบลงด้วยผลเสมอ', 'trophy');
    for (const id of hops.keys()) if (finish?.loseId !== id) ctx.avatars.get(id)?.av.stop();
    hops.clear();
    book.clear();
    if (viewing()) {
      const mine = ev.winners ? ev.winners.includes(ctx.myId()) : ev.winnerId === ctx.myId();
      const who = match.teams ? TEAMS[ev.winnerTeam]?.banner : ev.winner;
      const place = match.ffa && !mine && !watching ? myFighter()?.place : 0;
      const text = place ? `อันดับ ${place}` : ev.winner === null ? 'DRAW' : watching ? `${who} WINS` : mine ? 'YOU WIN' : 'YOU LOSE';
      const tone = ev.winner === null ? 'is-draw' : mine || watching ? 'is-win' : 'is-lose';
      const result = () => showResult(text, tone, WHY_STAMP[ev.reason], match?.ffa ? null : wins, match?.ffa && !mine && ev.winner ? `${ev.winner} ชนะ` : '');
      // น็อก = เล่นท่าปิดเกมก่อน แล้วค่อยขึ้นป้ายผล · หมดเวลา/อีกฝ่ายออก = ขึ้นป้ายเลย
      const loseId = fighterIds().find((id) => id !== ev.winnerId);
      // 2v2 ไม่เล่นท่าปิดเกม: คนแพ้ล้มกันไปแล้ว และผู้ชนะมีสองคน
      if (!(ev.reason === 'ko' && !match.teams && !match.ffa && ev.winnerId && startFinisher(ev.winnerId, loseId, result))) result();
    } else {
      ctx.notice(ev.winner ? `${ev.winner} ชนะการประลอง (${why})` : 'การประลองจบลงด้วยผลเสมอ', 'trophy');
    }
    renderHud();
    renderWatchBar();
  }

  // ev.matchId = ปิดแมตช์ไหน · ไม่ส่ง = ล้างทั้งหมด (ต่อ socket ใหม่)
  function close(ev) {
    if (ev?.matchId === undefined) active.clear();
    else {
      active.delete(ev.matchId);
      // แมตช์คนอื่นปิด → แค่เลิกซ่อนตัวเขา
      if (ev.matchId !== match?.id) return renderWatchBar();
    }
    clearView();
  }

  // เก็บทุกอย่างของแมตช์ที่แสดงอยู่ แล้วกลับลานฟังเพลง (ทั้งคนสู้และคนดู)
  function clearView() {
    for (const id of fighterIds()) ctx.avatars.get(id)?.av.stop(); // ล้มน็อกค้างอยู่ → ลุกก่อนกลับลานฟังเพลง
    finish = null;
    for (const id of fighterIds()) ctx.avatars.get(id)?.tag.setFight(null);
    leave();
    stopWatchScene();
    clearTeamFx();
    hops.clear();
    book.clear();
    body.clear();
    field.clear();
    vfx.clear();
    vfx.cast([]); // ออกจากลานแล้ว คืนหน่วยความจำของร่างเงา
    castKey = '';
    clearArts();
    sfx.clear(); // เลิกวาดลานแล้ว tick ไม่เดินต่อ → ล้างเอฟเฟกต์/ตัวเลขลอยที่ค้าง
    for (const f of floats.splice(0)) f.node.remove();
    clearTimeout(bannerTimer);
    for (const f of match?.fighters ?? []) {
      if (f.npc) ctx.removeAvatar(f.id);
      const e = ctx.avatars.get(f.id);
      if (e) delete e.loungeHeld;
    }
    renderVignette(null);
    storm.hide();
    minimap.hide();
    outside = false;
    watchOn = null;
    match = null;
    ui.hud.hidden = true;
    ui.banner.hidden = true;
    hideTip();
    stamina.clear();
  }

  function pose({ id, x, y, z, ry, rest }) {
    const entry = ctx.avatars.get(id);
    if (!entry || !viewing() || wonders.carried(id)) return;
    const w = toWorld(x, z);
    entry.target = { x: w.x, y, z: w.z, ry };
    entry.rest = rest ?? null; // คู่ต่อสู้นั่ง/นอนยั่ว
  }

  // ---------- การกดของเรา ----------
  const canAct = (now) => inArena && match?.phase === 'fight' && !downed() && !isStunned(now) && now >= busyUntil && !(now >= whiffFrom && now < whiffUntil);

  // ทิศที่จะตี/ใช้สกิล: ล็อกเป้า = ใส่เป้าเสมอ · ไม่ล็อกแต่คู่อยู่ใกล้ทิศที่หัน = หันไปหาให้
  function aimRy(entry) {
    const locked = lockTarget();
    if (locked) return Math.atan2(locked.x - entry.pos.x, locked.z - entry.pos.z);
    // ช่วยเล็ง: ศัตรูที่ตรงทิศที่หันที่สุด (ในมุมที่กำหนด)
    let ry = entry.ry;
    let best = AIM_ASSIST;
    for (const { entry: other, dist } of foes()) {
      if (dist <= 0.01) continue;
      const dx = other.pos.x - entry.pos.x;
      const dz = other.pos.z - entry.pos.z;
      const dot = (Math.sin(entry.ry) * dx + Math.cos(entry.ry) * dz) / dist;
      if (dot < best) continue;
      best = dot;
      ry = Math.atan2(dx, dz);
    }
    return ry;
  }

  // ตี: เช็ค cooldown ในเครื่องก่อน (กดรัวไม่ส่งรัว) · คู่อยู่ใกล้ทิศที่หัน → หันไปหาให้ · ไม่ใช้สตามินา
  // ยกการ์ดอยู่ตีไม่ได้ ต้องปล่อยการ์ดก่อน (เหมือนเกมต่อสู้ทั่วไป และกันการ์ดค้างผิดจังหวะกับ server)
  // ตีติดกันภายใน COMBO_WINDOW หลังจบท่า = จังหวะถัดไปของคอมโบ (ท่าเปลี่ยน · จังหวะ 3 แรงสุด) · ช้าไป = เริ่มจังหวะ 1 ใหม่
  // กดค้าง = นับเวลาไว้ให้ tick เริ่มชาร์จ (กดแล้วยังตีไม่ได้เพราะติด cooldown ก็ค้างชาร์จได้)
  // hold = ปุ่มนี้ส่งตอนปล่อยด้วย (คีย์บอร์ด/เมาส์) · ปุ่มบนจอมือถือไม่มีตอนปล่อย จึงไม่นับค้าง (กันชาร์จค้างไม่จบ)
  function attack(hold = false) {
    const entry = ctx.me();
    const f = myFighter();
    const now = performance.now();
    if (hold) attackHeldAt = now;
    if (!entry || !f || !canAct(now) || blocking || chargeFrom || now < readyAt) return;
    ctx.standUp?.();
    if (closable) hideTip(); // เริ่มสู้แล้ว ป้ายสอนไม่ต้องค้าง
    if (canPlunge(f.weapon) && !entry.grounded && entry.pos.y >= PLUNGE.minY && !isRooted(now)) return plungeAttack(entry, f, now);
    // เพิ่งบล็อกได้ = ท่าสวน: จังหวะ 1 + ง้างเร็วขึ้นเท่ากับ server (ดาเมจ server คิดเอง)
    const riposte = now < riposteUntil;
    const step = riposte ? 0 : nextComboStep(f.weapon, combo, now, comboUntil);
    const spec = attackSpec(f.weapon, step);
    const ry = aimRy(entry);
    const windup = now < followUntil ? SKILLS.seesaw.followMs : riposte ? Math.round(spec.windup * RIPOSTE.speed) : spec.windup;
    followUntil = 0;
    riposteUntil = 0;
    vfx.riposte(entry, 0); // ใช้สิทธิ์สวนไปแล้ว
    readyFrom = now;
    readyAt = now + Math.round(spec.cooldown * Math.min(windy(now) ? PASSIVES.bow.haste : 1, buffed('gale', now) ? SKILLS.galeheart.haste : 1)); // ลมส่ง/หัวใจพายุ: ยิงถี่ขึ้น
    combo = step;
    comboUntil = readyAt + COMBO_WINDOW;
    face = { ry, until: now + windup + FACE_HOLD_MS };
    playSwing(entry, f.weapon, windup, ry, step);
    ctx.sendPoseNow(); // ให้ server รู้ตำแหน่งล่าสุดก่อนตัดสิน (ปกติส่งทุก 75 ms)
    ctx.send.attack(ry);
  }

  // กระโดดฟัน: ค้างกลางอากาศ hang แล้วพุ่งลงไปจุดลง (จุดเดียวกับที่ server คิด · server ตอบมาแล้วปรับตาม)
  // ระหว่างค้าง/พุ่งทำอย่างอื่นไม่ได้ · ลงแล้วชะงัก recover (ช่องให้อีกฝ่ายสวน) · คอมโบขาด
  function plungeAttack(entry, f, now) {
    const p = PLUNGES[f.weapon];
    const ry = aimRy(entry);
    const windup = plungeWindup();
    const from = toLocal(entry.pos.x, entry.pos.z);
    const land = leapLanding(from, ry, p, foes().map((x) => toLocal(x.entry.pos.x, x.entry.pos.z)), obstacles);
    const at = toWorld(land.x, land.z);
    breakFlow();
    vfx.riposte(entry, 0);
    readyFrom = now;
    readyAt = now + plungeBusy();
    busyUntil = now + windup;
    face = { ry, until: now + windup + FACE_HOLD_MS };
    // ช่วงค้าง: ไม่ขยับแนวราบ · หมดค้างแล้วพุ่งไปจุดลงในเวลา fall (next ถูกปรับได้ถ้า server ตอบจุดลงมาก่อน)
    motion = { vx: 0, vz: 0, until: now + PLUNGE.hang, next: { at, ms: PLUNGE.fall } };
    ctx.plunge(PLUNGE.hang, PLUNGE.fall);
    playPlunge(entry, f.weapon, ry, at, windup);
    ctx.sendPoseNow();
    ctx.send.attack(ry, { air: true });
  }

  // บล็อก (คลิกขวา/X ค้าง): ยกการ์ดทันทีในเครื่อง · server ยืนยัน/ปฏิเสธทีหลัง
  function block(on) {
    if (on && riders.has(ctx.myId())) return;
    blockHeld = on;
    if (on && aim.holding() !== CHARGE_KEY && aim.cancel()) flashStatus('ยกเลิกสกิล');
    const now = performance.now();
    if (on && !canAct(now)) return;
    if (on && now < guardOffUntil) return flashStatus('การ์ดแตกอยู่');
    if (!inArena || on === blocking) return;
    setBlocking(on);
    ctx.send.act('block', on);
  }

  // กลิ้ง (/ แดชถ้าเปิด): พุ่งไปทางปุ่มเดินที่กดอยู่ ไม่กด = ไปทางที่หัน
  function evade(type) {
    aim.cancel();
    const entry = ctx.me();
    const now = performance.now();
    if (!entry || !canAct(now) || riders.has(ctx.myId()) || (type === 'dash' && !DASH_ENABLED)) return;
    if (isRooted(now)) return flashStatus('ขาถูกตรึงอยู่');
    const cost = STAMINA[type];
    if (myStamina() < cost) return flashStatus('สตามินาไม่พอ');
    const ms = type === 'roll' ? ROLL_MS : DASH_MS;
    const speed = type === 'roll' ? slideSpeed(0) : DASH_DIST / (ms / 1000);
    const dir = ctx.moveDir() ?? { x: Math.sin(entry.ry), z: Math.cos(entry.ry) };
    motion = { vx: dir.x * speed, vz: dir.z * speed, until: now + ms, slide: type === 'roll' ? dir : null };
    busyUntil = now + ms;
    if (blocking) setBlocking(false); // server ลดการ์ดให้เองตอนกลิ้ง/แดช
    breakFlow();
    setMyStamina(myStamina() - cost);
    entry.av.play(type, { sec: ms / 1000 + (type === 'dash' ? 0.08 : 0) });
    if (type === 'roll') vfx.roll(entry, Math.atan2(dir.x, dir.z), ms);
    ctx.send.act(type);
  }

  // เช็คในเครื่อง → เล่นท่าทันที → บอก server (ปฏิเสธ = skillEvent คืนค่า) · ยกการ์ดอยู่ก็ใช้ได้ (server ลดการ์ดให้)
  // กระแทกโล่ = พุ่งไปข้างหน้าเองช่วงง้าง (ใช้ motion แบบเดียวกับกลิ้ง)
  // aimed = { ry, put } จากการเล็ง (ไม่มี = ช่วยเล็งแบบเดิม)
  function useSkill(slot = 'q', aimed = null) {
    const entry = ctx.me();
    const f = myFighter();
    const now = performance.now();
    if (!entry || !f || !canAct(now)) return;
    const key = skillOf(f, slot);
    const s = aimedSpec(SKILLS[key], aimed?.put);
    if (!s) return flashStatus('อาชีพนี้ยังไม่มีไม้ตาย');
    if (s.type === 'shadow' && now < shadowUntil) return swapShadow(entry, slot);
    const more = wonders.press(key, now);
    if (more === 'go') sendAgain(entry, slot, aimed);
    if (more) return;
    const why = cannotUse(f, s, slot, now);
    if (why) return flashStatus(why);
    ctx.standUp?.();
    const ry = aimed?.ry ?? aimRy(entry);
    if (cds[slot]) cds[slot] = { at: now + s.cd, total: s.cd };
    if (blocking) setBlocking(false);
    breakFlow();
    const windup = s.windup ?? 0;
    const ms = skillMs(s, windup);
    const lock = s.free ? windup : ms; // ท่าที่ปล่อยไปแล้วทำงานเอง ออกท่าอื่นต่อได้เลย
    if (s.type !== 'parry') {
      readyFrom = now;
      readyAt = Math.max(readyAt, now + lock + (s.recover ?? SKILL_RECOVER_MS));
      face = { ry, until: now + lock + FACE_HOLD_MS };
    }
    lockBody(entry, s, now, windup, ms);
    const place = ownPlace(entry, aimedSpec(s, aimed?.put), ry);
    if (s.type === 'parry') startParry(entry, s, now, slot);
    if (DASHES.has(s.type)) {
      dashTo(entry, place.at, windup, now);
      if (s.type === 'hop') {
        motion.ease = { vx: motion.vx, vz: motion.vz, from: now, ms: windup };
        lean.set(entry, { from: now, ms: windup });
      }
      busyUntil = now + windup;
      ctx.launch(windup / 1000);
    }
    if (s.lunge) {
      const speed = s.lunge / (windup / 1000);
      motion = { vx: Math.sin(ry) * speed, vz: Math.cos(ry) * speed, until: now + windup };
    }
    if (CONFIRMED.has(s.type)) skillPose(entry, s, windup, ry, ms);
    else playSkill(entry, key, windup, ry, ms, place);
    ctx.sendPoseNow();
    ctx.send.skill(ry, slot, aimed);
  }
  // ---------- กดค้างเล็ง (สกิลและท่าชาร์จ) ----------
  // คู่ที่ล็อกให้: เป้าที่กดล็อกไว้ > คนที่อยู่ในมุมช่วยเล็ง > คนใกล้สุด · จำคนเดิมไว้ตลอดที่กดค้าง
  // ถ้าเลือกใหม่ทุกเฟรม พอคู่เข้าออกมุมช่วยเล็ง ทิศจะสลับไปมาทันทีจนดูกระตุก
  let aimId = null;
  function aimFoe(entry) {
    const list = foes().filter((x) => !vanished.has(x.id)); // หายตัวอยู่: ห้ามบอกตำแหน่งผ่านการล็อก
    const wanted = lockId ?? aimId;
    const kept = list.find((x) => x.id === wanted);
    if (kept) return kept;
    const near = (x) => x.dist * (Math.sin(entry.ry) * (x.entry.pos.x - entry.pos.x) + Math.cos(entry.ry) * (x.entry.pos.z - entry.pos.z) >= AIM_ASSIST * x.dist ? 0.5 : 1);
    return [...list].sort((a, b) => near(a) - near(b))[0] ?? null;
  }
  function lockedAim() {
    const entry = ctx.me();
    if (!entry) return { ry: 0, d: 4 };
    const foe = aimFoe(entry);
    aimId = foe?.id ?? null;
    return foe ? { ry: Math.atan2(foe.entry.pos.x - entry.pos.x, foe.entry.pos.z - entry.pos.z), d: foe.dist } : { ry: entry.ry, d: 4 };
  }
  const chargeOf = (f) => CHARGES[CLASS_CHARGE[f?.cls ?? f?.weapon]];
  const trail = []; // ทางที่เราเพิ่งเดินผ่าน ใช้บอกว่าย้อนเวลาจะพากลับไปตรงไหน (ตัวจริงอยู่ที่ server)
  const aim = createDuelAim({
    view: vfx.reach,
    use: (slot, aimed) => useSkill(slot, aimed),
    alive: (what) => inArena && match?.phase === 'fight' && !downed() && (what !== CHARGE_KEY || chargeFrom > 0),
    reachOf: (what) => (what === CHARGE_KEY ? 0 : placeReach(SKILLS[skillOf(myFighter(), what)])),
    lock: lockedAim,
    instant(slot) {
      const f = myFighter();
      const now = performance.now();
      const s = SKILLS[f && skillOf(f, slot)];
      const more = wonders.waiting(now, skillOf(f, slot));
      return !settings().aim || !s || s.type === 'parry' || (s.type === 'scroll' && !more) || (now < shadowUntil && s.type === 'shadow') || (Boolean(more) && !AIM_AGAIN.has(skillOf(f, slot)));
    },
    look(what, now, { ry, put, manual }) {
      const [entry, f] = [ctx.me(), myFighter()];
      if (!entry || !f) return null;
      const charging = what === CHARGE_KEY;
      const key = charging ? CLASS_CHARGE[f.cls ?? f.weapon] : skillOf(f, what);
      const s = charging ? chargeOf(f) : SKILLS[key];
      face = { ry, until: now + 80 }; // ตัวหันตามที่เล็ง คู่ต่อสู้จึงอ่านทางได้เหมือนกัน
      const others = foes().map((x) => toLocal(x.entry.pos.x, x.entry.pos.z));
      const mine = [...rifts.values()].filter((r) => r.by === f.id);
      const past = trail.find((p) => p.at >= now - (s.ago ?? 0)) ?? null;
      const plan = reachOf(key, { from: toLocal(entry.pos.x, entry.pos.z), ry, put, foes: others, obstacles, rifts: mine, past, ...(charging ? { spec: s } : {}) });
      const short = plan ? Math.min(Infinity, ...others.map((p) => shortOf(plan, p))) : Infinity;
      const turned = plan ? Math.min(Infinity, ...others.map((p) => shortIfFacing(plan, p))) : Infinity;
      const why = charging ? null : cannotUse(f, s, what, now);
      const text = `${charging ? `${chargeText(now)} · ` : ''}${aimText(s, short, turned, why, charging)}${why ? '' : manual ? ` · ${labelOf('lockon')} = ล็อก` : ''}`;
      const early = charging && now - chargeFrom < CHARGE.min; // ปล่อยตอนนี้ท่าไม่ออก
      return { plan, base: entry.pos, color: REACH_COLORS[f.cls ?? f.weapon], hit: short <= 0, dim: Boolean(why) || early, text, bad: Boolean(why) };
    },
  });
  function aimText(s, short, turned, why, charging) {
    if (why) return why;
    if (charging) return short <= 0 ? 'ถึง' : turned <= 0 ? 'หันไปทางคู่ก่อน' : `ไม่ถึง อีก ${Math.max(0.1, Math.min(short, turned)).toFixed(1)} m`;
    if (s.type === 'rewind') return `${s.name} · ปล่อย = กลับไปจุดที่วงไว้`;
    if (s.type === 'trap') return `${s.name} · วางตรงที่ยืน`;
    if (!Number.isFinite(short)) return s.name;
    if (short <= 0) return `${s.name} · ถึง ปล่อยเพื่อใช้`;
    if (turned <= 0) return `${s.name} · หันไปทางคู่ก่อน`;
    return `${s.name} · ไม่ถึง อีก ${Math.max(0.1, Math.min(short, turned)).toFixed(1)} m`;
  }
  function aimKey(slot, press, down) {
    if (press) aimId = null;
    if (press) aim.press(slot, performance.now());
    else if (!down) aim.release(slot);
  }
  function tickAim(now) {
    const me = inArena && ctx.me();
    if (me) trail.push({ at: now, ...toLocal(me.pos.x, me.pos.z) });
    while (trail.length && trail[0].at < now - SKILLS.rewind.ago - 100) trail.shift();
    aiming = aim.tick(now);
  }
  let aiming = null;
  // กดไม่ได้เพราะอะไร (null = กดได้) · บอกเหตุผลตรง ๆ ดีกว่าปุ่มเงียบ
  function cannotUse(f, s, slot, now) {
    if (wonders.waiting(now, skillOf(f, slot))) return null; // กดซ้ำได้อยู่ ไม่ต้องใช้เกจหรือคูลดาวน์
    if (s.gauge) return match.practice || (f.kit?.gauge ?? 0) >= GAUGE.max ? null : `เกจไม้ตาย ${Math.floor(f.kit?.gauge ?? 0)}%`;
    if (now < cds[slot].at) return `${s.name} อีก ${Math.ceil((cds[slot].at - now) / 1000)} วิ`;
    if (DASHES.has(s.type) && isRooted(now)) return 'ขาถูกตรึงอยู่ กระโจนไม่ได้';
    if (s.type === 'doom' && !foes().some((x) => x.dist <= s.reach)) return `ไม่มีคู่ในระยะ ${s.reach} m`;
    if (s.type === 'burst' && !f.kit?.stack) return 'ยังไม่มีรอยแยก ฟันให้โดนก่อน';
    return null;
  }
  // ท่านี้กินเวลาทั้งหมดเท่าไหร่
  function skillMs(s, windup) {
    if (s.ticks) return windup + s.ticks * s.every;
    if (s.combo) return windup + s.combo.length * s.every;
    if (s.type === 'path') return windup + s.out + s.ret;
    return windup;
  }
  // ช่วงที่เดินช้า/ยืนนิ่ง ให้ตรงกับ server
  function lockBody(entry, s, now, windup, ms) {
    const slow = (s.move ?? 1) < 1 ? ' (เดินช้า)' : '';
    if (s.ticks && !s.free) spin = { until: now + ms, move: s.move ?? 1, text: `หมุนค้อนอยู่${slow}` };
    if (s.combo) spin = { until: now + ms, move: s.move, text: 'กำลังฟันรัว (เดินช้า)' };
    // ลำแสง/รอยฟันยังออกจากจุดที่ยืน → ยืนนิ่งจนทีสุดท้าย (พุ่งทะลุแนวไปแล้วเดินต่อได้)
    if (s.type === 'strip' || (s.gauge && !s.free)) stillUntil = now + windup + (s.type === 'strip' && !s.dash ? s.hits?.at(-1).at ?? 0 : 0);
    if (s.vanish) stillUntil = busyUntil = now + windup + s.hits.at(-1).at;
    if (s.hold) stillUntil = readyAt = now + windup + s.hits.at(-1).at;
    if (stillUntil > now) ctx.stopWalking();
  }
  // กดซ้ำตอนเงายังอยู่ = สลับที่ · รอ server ยืนยันก่อนย้าย (เงาอาจเพิ่งหมดเวลา)
  function swapShadow(entry, slot) {
    shadowUntil = 0;
    sendAgain(entry, slot);
  }
  // กดซ้ำ: server เป็นคนบอกว่าติดไหม ท่าทางกับภาพรอ event
  function sendAgain(entry, slot, aimed = null) {
    if (blocking) setBlocking(false);
    breakFlow();
    ctx.sendPoseNow();
    ctx.send.skill(aimed?.ry ?? aimRy(entry), slot, aimed);
  }

  // ตั้งท่าสวน: ไม่มีใครตีจนหมดช่วง = เสียจังหวะ (ตรงกับ server · สวนติดแล้ว parry() ล้างให้)
  function startParry(entry, s, now, slot) {
    whiffFrom = now + s.window;
    whiffUntil = whiffFrom + (s.whiff ?? 0);
    const mark = whiffUntil;
    setTimeout(() => inArena && whiffUntil === mark && match?.phase === 'fight' && (floatText(entry, 'เสียจังหวะ', 'is-miss'), missTip('whiff', SLOT_ACTION[slot])), s.window);
  }

  // ดื่มยา: ไม่จำกัดขวด แต่ติด cd (เริ่มนับทันทีในเครื่อง) · ระหว่างดื่มเดินช้า ตี/กลิ้ง/บล็อก/สลับอาวุธไม่ได้ (busyUntil)
  // เลือดเข้าตอนดื่มเสร็จ (server ส่ง duel:healed) · เลือดเต็ม/ติด cd = บอกแล้วไม่ทำ
  function drink() {
    const entry = ctx.me();
    const f = myFighter();
    const now = performance.now();
    if (!entry || !f || !canAct(now)) return;
    if (now < potionReadyAt) return flashStatus(`ยาอีก ${Math.ceil((potionReadyAt - now) / 1000)} วิ`);
    if (f.hp >= maxHp(f)) return flashStatus('เลือดเต็มอยู่แล้ว');
    if (blocking) setBlocking(false);
    drinkUntil = now + POTION.ms;
    busyUntil = Math.max(busyUntil, drinkUntil);
    pendingDrink = true;
    potionReadyAt = now + POTION.cd;
    entry.av.play('drink', { sec: POTION.ms / 1000 });
    renderHud();
    ctx.send.act('heal');
  }
  // server ไม่ให้ดื่ม (จังหวะในเครื่องกับ server ต่างกันนิดนึง) → คืน cd หยุดท่า ขยับได้ทันที
  function cancelDrink() {
    pendingDrink = false;
    potionReadyAt = 0;
    if (drinkUntil > performance.now()) {
      busyUntil = drinkUntil = 0;
      ctx.me()?.av.stop();
      flashStatus('ดื่มยาไม่ได้ตอนนี้');
    }
    renderHud();
  }

  // โหมดลองอาวุธ: เปลี่ยนอาวุธในมือเป็นชิ้นไหนก็ได้ · ทำแบบเดียวกับ server ในเครื่องก่อน (ตอบสนองทันที) แล้ว duel:state มายืนยัน
  function practicePick(kind) {
    hideCard(); // แถวปุ่มถูกสร้างใหม่ใต้เมาส์ pointerout ของปุ่มเดิมไม่มา การ์ดจึงค้าง
    const f = myFighter();
    const now = performance.now();
    if (!match?.practice || !inArena || match.phase !== 'fight' || !f || !WEAPONS[kind]) return;
    if (!canAct(now)) return flashStatus('รอจบท่าก่อน');
    if (f.weapon === kind) return weaponTip(kind);
    f.cls = f.weapon = kind;
    f.skills = cleanSkills(kind, readSkills(kind));
    practiceReset(f, now);
    weaponTip(kind);
    ctx.send.practiceWeapon(kind, f.skills);
  }
  // ใส่สกิลลองได้ทุกท่าโดยไม่ต้องออกจากลาน: ไม้ตายลง V · สกิลธรรมดาลงปุ่มที่ใส่ไว้นานกว่า (สลับ Q กับ R ไปเรื่อย ๆ)
  // กดท่าที่ใส่อยู่แล้ว = สลับปุ่ม Q กับ R
  let trySlot = 'q';
  let triedAt = 0;
  const tryTo = (f, key) => {
    if (SKILLS[key].gauge) return 'v';
    const at = ['q', 'r'].find((slot) => sameSkill(skillOf(f, slot), key));
    if (at && !slotOf(f, key)) return at; // อีกรูปแบบของสกิลที่ใส่อยู่ = เปลี่ยนในช่องเดิม
    return { q: 'r', r: 'q' }[at] ?? trySlot;
  };
  function practiceSkill(key) {
    const f = myFighter();
    const now = performance.now();
    if (!match?.practice || !inArena || match.phase !== 'fight' || !f || SKILLS[key]?.cls !== f.cls) return;
    if (now - triedAt < TRY_GAP_MS) return; // กดรัวเกิน server ไม่รับ แล้วชุดสองฝั่งจะไม่ตรงกัน
    if (!canAct(now)) return flashStatus('รอจบท่าก่อน');
    if (SKILLS[key].gauge && slotOf(f, key)) return;
    triedAt = now;
    const slot = tryTo(f, key);
    f.skills = placeSkill(f.cls, f.skills ?? cleanSkills(f.cls), slot, key);
    if (slot !== 'v') trySlot = slot === 'q' ? 'r' : 'q';
    saveSkills(f.cls, f.skills);
    practiceReset(f, now);
    ctx.send.practiceWeapon(f.cls, f.skills);
  }
  // แถวลองสกิล: ทุกท่ามีปุ่มของตัวเอง รวมทุกรูปแบบ (Man บอกว่าแบบที่สองลองไม่ได้ เพราะเดิมต้องกดปุ่มเดิมซ้ำโดยไม่มีอะไรบอก)
  const tryTiles = (f) => Object.values(SKILL_POOL[f?.cls] ?? {}).flat();
  const practiceKey = (n) => {
    const f = myFighter();
    const key = tryTiles(f)[(n || 10) - 1]; // ท่าที่สิบใช้เลข 0
    if (!match?.practice || !key) return false;
    practiceSkill(key);
    showCard(key, CARD_MS);
    return true;
  };
  function practiceReset(f, now) {
    breakFlow();
    cds = freshCds(); // เปลี่ยนอาชีพแล้วลองสกิลใหม่ได้ทันที (server ก็ล้างให้)
    shadowUntil = 0;
    wonders.forget();
    f.kit = null;
    dropRifts(f.id);
    if (readyAt < now + SWAP_MS) {
      readyFrom = now;
      readyAt = now + SWAP_MS;
    }
    if (blocking) setBlocking(false);
    syncFighters();
    renderHud();
  }

  // ท่าปิดเกม: คืน false = เล่นไม่ได้ (ไม่มีตัวใดตัวหนึ่ง) ให้ขึ้นป้ายผลเลย
  function startFinisher(winId, loseId, showResult) {
    const win = ctx.avatars.get(winId);
    const lose = ctx.avatars.get(loseId);
    if (!win || !lose) return false;
    const dx = win.pos.x - lose.pos.x;
    const dz = win.pos.z - lose.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    // จุดยืนข้างผู้แพ้ ฝั่งเดียวกับที่ผู้ชนะยืนอยู่ (ไม่ต้องเดินอ้อม) · ไกลมาก (ธนู) ก็พุ่งไปเร็วขึ้น ไม่ช้าลง
    const tx = lose.pos.x + (dx / d) * FINISH.gap;
    const tz = lose.pos.z + (dz / d) * FINISH.gap;
    const ry = Math.atan2(lose.pos.x - tx, lose.pos.z - tz);
    const approach = Math.min(FINISH.approachMax, Math.max(FINISH.approachMin, Math.abs(d - FINISH.gap) * 60));
    const now = performance.now();
    const me = ctx.myId();
    if (winId === me) {
      const s = approach / 1000;
      motion = { vx: (tx - win.pos.x) / s, vz: (tz - win.pos.z) / s, until: now + approach };
      face = { ry, until: now + RESULT_MS };
    } else win.target = { x: tx, y: 0, z: tz, ry };
    // ผู้แพ้หันมาหาผู้ชนะ (ตัวเราเองหันด้วย face · ตัวอื่นหันผ่าน target)
    const loseRy = Math.atan2(tx - lose.pos.x, tz - lose.pos.z);
    if (loseId === me) face = { ry: loseRy, until: now + RESULT_MS };
    else lose.target = { x: lose.pos.x, y: lose.pos.y, z: lose.pos.z, ry: loseRy };
    win.av.setGuard(false);
    lose.av.setGuard(false);
    const swingAt = now + approach;
    const impactAt = swingAt + FINISH.sec * FINISH.hitAt * 1000;
    finish = { winId, loseId, swingAt, impactAt, bannerAt: impactAt + FINISH.bannerAfter, showResult, swung: false, hit: false, shown: false };
    return true;
  }
  function tickFinisher(now) {
    if (!finish) return;
    const win = ctx.avatars.get(finish.winId);
    const lose = ctx.avatars.get(finish.loseId);
    if (!finish.swung && now >= finish.swingAt) {
      finish.swung = true;
      win?.av.play('finisher', { sec: FINISH.sec, hitAt: FINISH.sec * FINISH.hitAt });
    }
    if (!finish.hit && now >= finish.impactAt) {
      finish.hit = true;
      if (lose) {
        lose.av.play('ko', { hold: true });
        // แรงไปจากคนชนะ รอยแผลเป็นของอาวุธที่ใช้ปิดเกม
        const dx = lose.pos.x - (win?.pos.x ?? lose.pos.x);
        const dz = lose.pos.z - (win?.pos.z ?? lose.pos.z);
        const d = Math.hypot(dx, dz) || 1;
        vfx.ko(lose, { weapon: fighterOf(finish.winId)?.weapon, kx: dx / d, kz: dz / d });
      }
      if (!reducedMotion.matches) {
        ctx.shake(0.45);
        ctx.hitStop(0.22); // ท่าปิดเกมค้างนานกว่าตีปกติ ให้เป็นช็อตสำคัญ
      }
    }
    if (!finish.shown && now >= finish.bannerAt) {
      finish.shown = true;
      finish.showResult();
    }
  }
  // กล้องระหว่างท่าปิดเกม: มองกึ่งกลางสองคน · axis = ทิศเส้นที่ลากระหว่างสองคน (lounge.js หมุนกล้องไปด้านข้างเส้นนี้)
  function cinematic() {
    if (!finish || !viewing()) return null;
    const a = ctx.avatars.get(finish.winId);
    const b = ctx.avatars.get(finish.loseId);
    if (!a || !b) return null;
    return {
      x: (a.pos.x + b.pos.x) / 2,
      y: Math.min(a.viewY, b.viewY),
      z: (a.pos.z + b.pos.z) / 2,
      axis: Math.atan2(a.pos.x - b.pos.x, a.pos.z - b.pos.z),
    };
  }

  // ปุ่มคีย์บอร์ดในลาน · action = ชื่อท่าจาก keybinds.js (lounge.js แปลงจากปุ่มที่ผู้เล่นตั้งไว้)
  // คืน true = ลานจัดการแล้ว (lounge.js ไม่ต้องทำต่อ) · เดิน/กระโดด คืน false ให้ lounge.js ทำตามปกติ
  function key(action, down, repeat) {
    if (!inArena) return false;
    const press = down && !repeat;
    if (press && action !== 'lockon' && action !== 'fullscreen') ctx.standUp?.(); // กดท่าสู้ = ลุกจากท่าค้าง
    switch (action) {
      // case 'dash': // ปิดไว้ก่อน (Man ขอ 2026-11-27) · เปิดกลับ: DASH_ENABLED + เพิ่มท่า dash ใน keybinds.js
      //   if (press) evade('dash');
      //   return true;
      case 'attack':
        if (press) attack(true);
        else if (!down) attackUp();
        return true;
      case 'roll':
        if (press) evade('roll');
        return true;
      case 'block':
        if (!repeat) block(down);
        return true;
      case 'skill':
        aimKey('q', press, down);
        return true;
      case 'skillR':
        aimKey('r', press, down);
        return true;
      case 'skillV':
        aimKey('v', press, down);
        return true;
      case 'heal':
        if (press) drink();
        return true;
      case 'lockon':
        if (press) toggleLockOn();
        return true;
      default:
        return false;
    }
  }

  // ความเร็วบังคับตอนกลิ้ง/แดช (หมดเวลาแล้วคืน null)
  // motion.next = ช่วงถัดไปต่อทันที (กระโดดฟัน: ค้างกลางอากาศ → พุ่งลง)
  function currentMotion(now) {
    if (motion && now >= motion.until) {
      const next = motion.next;
      motion = null;
      const entry = ctx.me();
      if (next && entry) dashTo(entry, next.at, next.ms, now);
    }
    if (motion?.ease) {
      // แรงระเบิดดีดแรงตอนต้นแล้วผ่อนลง ระยะรวมเท่าเดิม (อินทิกรัลของ 1.8 → 0.2 = 1)
      const { vx, vz, from, ms } = motion.ease;
      const k = 1.8 - 1.6 * Math.min(1, (now - from) / ms);
      motion.vx = vx * k;
      motion.vz = vz * k;
    }
    if (motion?.slide) {
      const velocity = slideSpeed(now - (motion.until - ROLL_MS));
      motion.vx = motion.slide.x * velocity;
      motion.vz = motion.slide.z * velocity;
    }
    return motion;
  }

  // โล่แสงของทุกคนในแมตช์ที่ยกการ์ดอยู่ · ของเราใช้ blocking (ขึ้นทันทีที่กด ไม่รอ server)
  function tickGuards() {
    const list = [];
    for (const f of match?.fighters ?? []) {
      const entry = ctx.avatars.get(f.id);
      if (!entry || f.left) continue;
      const on = f.id === ctx.myId() ? blocking : Boolean(entry.av.guarding?.());
      list.push({ entry, on });
    }
    vfx.guards(list);
  }

  // ---------- ตัวเลขดาเมจ/ข้อความลอยขึ้นจากหัว ----------
  function floatText(entry, text, cls = '') {
    const node = document.createElement('div');
    node.className = `duel-dmg ${cls}`;
    node.textContent = text;
    layer.append(node);
    floats.push({ node, entry, born: performance.now() });
  }
  const point = new THREE.Vector3();
  function updateFloats(now) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    for (let i = floats.length - 1; i >= 0; i -= 1) {
      const f = floats[i];
      const k = (now - f.born) / DMG_FLOAT_MS;
      if (k >= 1) {
        f.node.remove();
        floats.splice(i, 1);
        continue;
      }
      point.set(f.entry.pos.x, f.entry.viewY + 2.3 + k * 0.8, f.entry.pos.z).project(camera);
      f.node.style.transform = `translate(${((point.x + 1) / 2) * w}px, ${((1 - point.y) / 2) * h}px)`;
      f.node.style.opacity = String(1 - k * k);
    }
  }

  // ---------- แถบเลือด ----------
  function renderHud() {
    if (!match) return;
    ui.hud.classList.toggle('is-teams', Boolean(match.teams));
    ui.hud.classList.toggle('is-ffa', Boolean(match.ffa));
    ui.sides.forEach(renderSide);
    for (const f of match.fighters) {
      const row = memberRows.get(f.id);
      row.querySelector('.duel-name').textContent = f.id === ctx.myId() ? `${f.name} (คุณ)` : f.name;
      const pct = hpPct(f);
      row.querySelector('.duel-bar i').style.transform = `scaleX(${pct})`;
      row.querySelector('.duel-bar s').style.transform = `scaleX(${pct})`;
      row.classList.toggle('is-low', pct <= ROW_LOW);
      renderFace(row, f);
      if (match.ffa) row.querySelector('.duel-face').style.setProperty('--c', hueOf(f));
      row.classList.toggle('is-down', isDown(f) || Boolean(f.left));
      row.querySelector('.duel-info').textContent = infoText(f);
      renderUlt(f);
    }
    if (match.ffa) ui.sides[1].querySelector('.duel-team-name').textContent = `เหลือ ${present().filter((f) => !isDown(f)).length} จาก ${match.fighters.length} คน`;
    renderStamina();
    renderVignette(isDown(myFighter()) ? null : myFighter()); // ล้มแล้วไม่ต้องเตือนเลือดน้อย จอแดงบังตอนดูคนอื่น
    renderPotion();
    renderPractice();
    renderSlots(myFighter());
  }
  const memberRows = new Map(); // ไอดีคนสู้ → แถวหลอดเลือด
  function renderSide(side, team) {
    // เหลือคนสุดท้าย: ซ้าย = เรา (คนดู = คนแรก) ขวา = ที่เหลือทั้งหมด
    const lead = match.ffa && (myFighter() ?? match.fighters[0]);
    const members = match.fighters.filter((f) => (match.ffa ? (f === lead) === (team === 0) : f.team === team));
    const key = `${match.id}|${members.map((f) => f.id).join(',')}`;
    if (side.dataset.key === key) return;
    side.dataset.key = key;
    const label = document.createElement('span');
    label.className = 'duel-team-name';
    label.textContent = match.ffa ? '' : TEAMS[team].name;
    label.hidden = match.ffa ? team === 0 : !match.teams;
    const rows = members.map((f) => {
      const row = document.createElement('div');
      row.className = 'duel-member';
      // s = เลือดที่เพิ่งเสีย (ไหลตามช้ากว่า) · ช่องสถานะอยู่ใต้หลอดสตามินา
      row.innerHTML = '<span class="duel-face"></span><div class="duel-card"><b class="duel-name"></b><span class="duel-info"></span><div class="duel-bar"><s></s><i></i></div></div><div class="duel-stam"><i></i></div><div class="duel-ult" hidden><span class="duel-ult-bar"><i></i></span><b></b></div><div class="duel-chips"></div>';
      memberRows.set(f.id, row);
      return row;
    });
    side.replaceChildren(label, ...rows);
  }
  // หน้าหลอดเลือด = ไอคอนอาชีพ (เปลี่ยนได้ตอนลองอาวุธ)
  function renderFace(row, f) {
    const kind = f.cls ?? f.weapon;
    if (row.dataset.kind === kind) return;
    row.dataset.kind = kind;
    const face = row.querySelector('.duel-face');
    face.style.setProperty('--c', CLASS_COLORS[kind] ?? '#c0cbdc');
    face.innerHTML = icon(kind);
  }
  // เกจไม้ตายของทุกคน อีกฝั่งจะได้รู้ว่าเมื่อไหร่ต้องระวัง (Man ขอ 2026-12-26) · null = อาชีพนี้ไม่มีไม้ตาย
  const ultPct = (f) => (SKILLS[skillOf(f, 'v')] ? Math.min(1, (match?.practice ? GAUGE.max : f.kit?.gauge ?? 0) / GAUGE.max) : null);
  function renderUlt(f) {
    const box = memberRows.get(f.id)?.querySelector('.duel-ult');
    if (!box) return;
    const pct = ultPct(f);
    box.hidden = pct === null;
    if (pct === null) return;
    const full = pct >= 1;
    box.querySelector('i').style.transform = `scaleX(${pct})`;
    box.querySelector('b').textContent = full ? 'ไม้ตายพร้อม' : `ไม้ตาย ${Math.floor(pct * 100)}%`;
    box.classList.toggle('is-full', full);
  }
  // ทุกเฟรม: ไอคอนสถานะใต้หลอด + บนหัว + สีหลอดตอนติดพิษ
  function renderStatuses(now) {
    for (const f of present()) {
      const list = isDown(f) ? [] : book.active(f.id, now);
      const row = memberRows.get(f.id);
      if (row) {
        renderChips(row.querySelector('.duel-chips'), list, now);
        row.classList.toggle('is-poison', list.some((s) => s.kind === 'poison'));
      }
      const kind = f.cls ?? f.weapon;
      ctx.avatars.get(f.id)?.tag.setFight({ color: CLASS_COLORS[kind] ?? '#c0cbdc', icon: icon(kind), pct: hpPct(f), ult: ultPct(f), states: headIcons(list) });
    }
  }
  function infoText(f) {
    if (f.left) return 'ออกจากการประลอง';
    if (match.ffa && isDown(f)) return f.place ? `อันดับ ${f.place}` : 'ตกรอบ'; // สั้นไว้ บนมือถือช่องนี้อยู่แถวเดียวกับชื่อ
    if (isDown(f)) return f.reviveBy ? 'กำลังถูกชุบ' : 'ล้ม';
    return `${f.hp}/${maxHp(f)} · ${CLASS_NAMES[f.cls ?? f.weapon] ?? WEAPONS[f.weapon]?.name ?? ''}`;
  }
  // ข้อความเรื่องชุบเพื่อน (null = ไม่มีอะไรต้องบอก)
  function reviveStatus(now) {
    const mine = myFighter();
    if (outside) return { text: 'อยู่นอกวงพายุ วิ่งเข้ากลางลาน', bad: true };
    if (match?.ffa && match.phase === 'fight' && isDown(mine)) return { text: `คุณตกรอบ${mine.place ? ` อันดับ ${mine.place}` : ''} ดูต่อได้ หรือกดออกจากลาน`, bad: true };
    if (!match?.teams || match.phase !== 'fight' || !mine) return null;
    const pct = (r) => `${Math.round(reviveProgress(r, now) * 100)}%`;
    if (isDown(mine)) {
      const r = revives.get(mine.id);
      return { text: r ? `${fighterOf(r.by)?.name} กำลังชุบคุณ ${pct(r)}` : 'คุณล้ม รอเพื่อนมาชุบ', bad: !r };
    }
    const mate = present().find((f) => f.team === mine.team && f.id !== mine.id && isDown(f));
    if (!mate) return null;
    const r = revives.get(mate.id);
    if (r?.by === mine.id) return { text: `กำลังชุบ ${mate.name} ${pct(r)} (ออกท่าหรือโดนตี = เริ่มใหม่)`, bad: false };
    return { text: `${mate.name} ล้ม เข้าไปยืนข้างๆ เพื่อชุบ`, bad: true };
  }
  // ช่องอาวุธ + ช่องสกิล: ไอคอนย้อมสีอาชีพ · วาดใหม่เฉพาะตอนอาชีพ/ปุ่มเปลี่ยน (innerHTML ทุกเฟรมเปลือง)
  let slotsKey = '';
  function renderSlots(f) {
    const kind = f?.cls ?? f?.weapon;
    const mine = f && Object.fromEntries(Object.keys(SLOT_ACTION).map((slot) => [slot, skillOf(f, slot)]));
    const k = [kind, ...Object.values(mine ?? {}), ...Object.values(skillKeys())].join('|');
    if (!f || !WEAPONS[kind] || k === slotsKey) return;
    slotsKey = k;
    const color = CLASS_COLORS[kind] ?? '#ffffff';
    ui.weaponSlot.style.setProperty('--cls', color);
    ui.weaponSlot.querySelector('.duel-ico').innerHTML = icon(kind);
    ui.weaponSlot.title = `${CLASS_NAMES[kind]} · ${WEAPONS[kind].hint}`;
    ui.skills.setClass(kind, color, skillKeys(), mine);
  }

  // ขอบจอแดง: เข้มขึ้นเรื่อยๆ ยิ่งเลือดน้อย · วิกฤต = เต้นเป็นจังหวะหัวใจ (ปิดถ้าเครื่องตั้งลดการเคลื่อนไหว — ทำใน CSS)
  function renderVignette(f) {
    const pct = inArena && f ? hpPct(f) : 1;
    const level = pct < LOW_HP ? 1 - pct / LOW_HP : 0;
    ui.vignette.style.opacity = level > 0 ? String(0.4 + 0.6 * level) : '0';
    ui.vignette.classList.toggle('is-critical', level > 0 && pct <= CRITICAL_HP);
  }
  function renderPotion() {
    ui.potion.querySelector('kbd').textContent = labelOf('heal');
    ui.potion.title = `ดื่มยา +${POTION.heal} เลือด · ไม่จำกัดขวด · คูลดาวน์ ${POTION.cd / 1000} วิ`;
    ui.potion.classList.toggle('is-active', performance.now() < drinkUntil);
  }
  // ช่องยา: วงมืดกวาด + วินาทีที่เหลือ แบบเดียวกับช่องสกิล
  function renderPotionCd(now) {
    const left = Math.max(0, potionReadyAt - now);
    ui.potion.style.setProperty('--p', (left / POTION.cd).toFixed(3));
    const sec = left > 0 ? String(Math.ceil(left / 1000)) : '';
    const secEl = ui.potion.querySelector('.sec');
    if (secEl.textContent !== sec) secEl.textContent = sec;
    ui.potion.classList.toggle('is-cd', left > 0);
  }
  function renderPractice() {
    const on = inArena && Boolean(match?.practice);
    ui.practice.hidden = !on;
    if (!on) return;
    const f = myFighter();
    for (const btn of ui.practice.querySelectorAll('[data-kind]')) {
      const active = btn.dataset.kind === f?.weapon;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    renderTry(f);
  }
  let tryKey = '';
  function renderTry(f) {
    const pool = f && SKILL_POOL[f.cls];
    const keys = skillKeys();
    const k = [f?.cls, trySlot, ...Object.values(f?.skills ?? {}), ...Object.values(keys)].join('|');
    if (!pool || k === tryKey) return;
    tryKey = k;
    ui.tryRow.innerHTML = tryTiles(f).map((key, i) => {
      const at = slotOf(f, key);
      const forms = formOf(key);
      const to = keys[at ?? tryTo(f, key)];
      const { name, gauge } = SKILLS[key];
      return `<button type="button" class="duel-try-btn${at ? ' is-on' : ''}${gauge ? ' is-ult' : ''}" data-try="${key}" aria-describedby="duel-card" aria-label="${name} ${at ? `อยู่ที่ปุ่ม ${to}` : `กดเพื่อใส่ที่ปุ่ม ${to}`}"><img src="${skillImage(key)}" alt="" width="44" height="44" draggable="false"><i>${(i + 1) % 10}</i>${forms ? `<b>${forms.labels[forms.keys.indexOf(key)]}</b>` : ''}<kbd>${to}</kbd></button>`;
    }).join('');
  }

  function renderStamina() {
    if (!match) return;
    for (const f of match.fighters) {
      const v = stamina.get(f.id) ?? f.stamina ?? STAMINA.max;
      const bar = memberRows.get(f.id)?.querySelector('.duel-stam i');
      if (bar) bar.style.transform = `scaleX(${v / STAMINA.max})`;
    }
    const mine = myStamina();
    ui.stam.querySelector('i').style.transform = `scaleX(${mine / STAMINA.max})`;
    ui.stam.setAttribute('aria-valuenow', String(Math.round(mine)));
    ui.stam.classList.toggle('is-low', mine < LOW_STAMINA);
  }

  // สถานะใต้ช่องอาวุธ: มึน / ยกการ์ด / สตามินาใกล้หมด · flashStatus = ข้อความชั่วคราว (กดแล้วทำไม่ได้)
  let flashUntil = 0;
  let statusKey = '';
  function setStatus(text, bad) {
    const k = `${text}|${bad}`;
    if (k === statusKey) return;
    statusKey = k;
    ui.status.textContent = text;
    ui.status.classList.toggle('is-bad', bad);
  }
  function flashStatus(text) {
    flashUntil = performance.now() + 900;
    setStatus(text, true);
  }
  // ช่องที่กดซ้ำได้ตอนนี้ (เงายังอยู่ / หมึกยังไม่สาด / กำแพงยังตั้ง)
  const againSlot = (f, now) => { const key = now < shadowUntil ? 'shadow' : wonders.waiting(now); return key && f ? slotOf(f, key) : null; };
  const againText = (now) => (now < shadowUntil ? 'สลับที่กับเงา' : AGAIN_HINT[wonders.waiting(now)] ?? 'ใช้ต่อ');
  function renderKit(now) {
    if (ui.kit.hidden) return;
    const f = myFighter();
    if (f) {
      const left = readyAt > now ? (readyAt - now) / Math.max(1, readyAt - readyFrom) : 0;
      ui.weaponSlot.querySelector('.cd').style.transform = `scaleX(${left})`;
      const cd = (slot) => ({ left: Math.max(0, cds[slot].at - now), total: cds[slot].total });
      const swapSlot = againSlot(f, now);
      const emptySlot = f.kit?.stack ? null : slotOf(f, 'riftburst'); // ยังไม่มีรอยแยกให้ระเบิด
      ui.skills.render({ cds: { q: cd('q'), r: cd('r') }, gauge: match?.practice ? GAUGE.max : f.kit?.gauge ?? 0, stack: f.cls === 'bow' ? Number(windy(now)) : f.kit?.stack ?? 0, emptySlot, swapSlot, aimSlot: aim.slot() });
    }
    renderPotionCd(now);
    if (aiming) return setStatus(aiming.text, aiming.bad); // กดค้างอยู่ = อยากรู้ระยะตอนนี้ มาก่อนคำแจ้งเก่า
    if (now < flashUntil) return;
    ui.potion.classList.toggle('is-active', now < drinkUntil);
    const team = reviveStatus(now);
    if (team) setStatus(team.text, team.bad);
    else if (now < drinkUntil) setStatus('กำลังดื่มยา… (เดินช้า ตีไม่ได้)', false);
    else if (now < spin.until) setStatus(spin.text, false);
    else if (againSlot(f, now)) setStatus(`กด ${labelOf(SLOT_ACTION[againSlot(f, now)])} อีกครั้งเพื่อ${againText(now)}`, false);
    else if (chargeFrom) setStatus(chargeText(now), false);
    else if (blocking) setStatus('ยกการ์ดอยู่ (เดินช้าลง)', false);
    else if (myStamina() < STAMINA.roll) setStatus('สตามินาไม่พอ', true);
    else setStatus('', false);
  }

  // ข้อความตอนชาร์จ: ยังไม่ถึงขั้นต่ำ = บอกว่าปล่อยตอนนี้จะยกเลิก · เต็มแล้ว = ปล่อยได้เลย
  function chargeText(now) {
    const f = myFighter();
    const c = CHARGES[CLASS_CHARGE[f?.cls ?? f?.weapon]];
    const held = now - chargeFrom;
    if (held < CHARGE.min) return `ชาร์จ ${c?.name ?? ''}… ค้างไว้`;
    const pct = Math.round(Math.min(1, held / CHARGE.full) * 100);
    return pct >= 100 ? `${c?.name ?? 'ชาร์จ'} ปล่อยเลย!` : `ชาร์จ ${c?.name ?? ''} ${pct}%`;
  }

  let lastClock = '';
  function renderClock(now) {
    if (!match) return;
    const left = Math.max(0, phaseEndsAt - now);
    let text = '';
    if (match.phase === 'countdown') text = String(Math.ceil(left / 1000));
    else if (match.phase === 'fight' && match.practice) text = 'ซ้อม';
    else if (match.phase === 'fight' && match.ffa && left <= 0) text = 'เดือด';
    else if (match.phase === 'fight') text = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
    else text = 'จบ';
    if (text === lastClock) return;
    lastClock = text;
    ui.clock.textContent = text;
    ui.clock.classList.toggle('is-count', match.phase === 'countdown');
    if (match.phase === 'countdown' && viewing()) showBanner(text, 0, 'is-count');
  }

  // ร่างเงาเป็นโมเดลของเจ้าของท่า ต้องโหลดไว้ก่อน · เช็คเฉพาะตอนคน/อาชีพ/สกิลเปลี่ยน
  let castKey = '';
  function castGhosts() {
    const list = present().map((f) => ({ f, e: ctx.avatars.get(f.id) })).filter(({ e }) => e);
    const k = list.map(({ f }) => [f.id, f.cls, ...Object.values(f.skills ?? {})].join()).join('|');
    if (k === castKey) return;
    castKey = k;
    vfx.cast(list.map(({ f, e }) => ({ e, kind: f.cls ?? f.weapon, look: e.look, keys: Object.keys(SLOT_ACTION).map((slot) => skillOf(f, slot)) })));
  }

  // ---------- ทุกเฟรม ----------
  function tick(dt, now) {
    renderClock(now);
    if (!viewing()) return;
    castGhosts();
    tickGuards();
    const t = now / 1000;
    sfx.update(dt);
    for (const string of arena.christmas) string.visible = document.documentElement.dataset.sceneTheme === 'snow';
    for (const flame of arena.flames) animateItem(flame, t);
    for (const [id, s] of shots) {
      s.pos.x += s.vx * dt;
      s.pos.z += s.vz * dt;
      s.view.move(dt);
      if (now > s.until) dropShot(id, s);
    }
    tickFinisher(now);
    tickHops(now);
    body.tick(now);
    field.tick(now, ctx.me()?.pos);
    tickArts(now);
    wonders.tick(now);
    tickAim(now);
    renderStatuses(now);
    if (attackHeldAt && !chargeFrom && now - attackHeldAt >= CHARGE.start) startCharge(now);
    tickAuras(now);
    vfx.update(dt); // หลังทุกอย่างขยับแล้ว รอยอาวุธกับการ์ดจะได้ไม่ช้าไปหนึ่งเฟรม
    // ส่งดื่มยาไปแล้ว server ไม่ตอบเลย (โดนจำกัดความถี่) → ถือว่าไม่ได้ดื่ม คืน cd ในเครื่อง
    if (pendingDrink && now > drinkUntil + 400) cancelDrink();
    renderKit(now);
    tickTeamRings();
    tickBigMap(now);
    tickRevives(now);
    updateLockMark(t);
    ui.renderLockHint(inArena && now < hintUntil && settings().tips ? ctx.mouseHint() : '');
    updateFloats(now);
  }

  return {
    start,
    state,
    hit,
    swing,
    shot,
    shotEnd,
    end,
    close,
    pose,
    act,
    skill: skillEvent,
    parry,
    status,
    dot,
    trap,
    trapEnd,
    zone,
    orb,
    rift,
    pull,
    warp,
    kit,
    drift,
    canJump: () => !inArena || (!riders.has(ctx.myId()) && !isStunned(performance.now()) && !isRooted(performance.now())),
    healed,
    cinematic,
    stamina: updateStamina,
    dodge,
    left,
    revive,
    revived,
    ko,
    heat,
    storm: stormStart,
    arenaHalf: () => (arena && viewing() ? arena.half : 0),
    downed,
    attack,
    attackUp,
    charge: chargeEvent,
    block,
    cancelAim: () => aim.cancel(),
    aiming: () => Boolean(aim.holding()),
    steer: (...move) => inArena && aim.push(...move),
    pointAt: (...at) => inArena && aim.point(...at),
    useSkill,
    practiceKey,
    closeTips,
    key,
    motion: () => (inArena ? currentMotion(performance.now()) : null),
    lockTarget,
    // ทิศที่ต้องหันค้างไว้ระหว่างท่าตี (null = ไม่ล็อก)
    faceLock: () => (inArena && !downed() && face && performance.now() < face.until ? face.ry : null),
    // ใช้ตอน ?debug=1 / ทดสอบ: ดูสถานะการต่อสู้ของเรา
    debugState: () => ({ inArena, phase: match?.phase, blocking, blockHeld, stunUntil, busyUntil, whiffUntil, spin, stillUntil, shadowUntil, cds, kit: myFighter()?.kit, vanished: [...vanished.keys()], rifts: rifts.size, stamina: myStamina(), readyAt, combo, comboUntil, chargeFrom, now: performance.now() }),
    // คุณภาพภาพเปลี่ยน → จำนวนอนุภาคสกิล
    setDetail: (q) => {
      sfx.setDetail(q);
      vfx.setDetail(q.fx);
    },
    warmPipeline() {
      if (!viewing()) return;
      sfx.warm();
      vfx.warm();
    },
    debugVfx: vfx.stats, // จำนวนชิ้นภาพกับคำสั่งวาดตอนนี้ (เฉพาะ ?debug)
    // ดูภาพท่าโดยไม่ต้องกดจริง (เฉพาะ ?debug): debugPlay('skill'|'charge'|'swing', ชื่อ, จังหวะ)
    debugPlay: (what, key, step = 0) => {
      const e = ctx.me();
      if (what === 'skill') playSkill(e, key, SKILLS[key].windup ?? 0, e.ry, (SKILLS[key].windup ?? 0) + (SKILLS[key].ticks ?? 0) * (SKILLS[key].every ?? 0), ownPlace(e, SKILLS[key], e.ry));
      else if (what === 'shot') {
        const at = { x: e.pos.x - ARENA_ORIGIN.x, z: e.pos.z - ARENA_ORIGIN.z };
        const [vx, vz] = [Math.sin(e.ry) * 6, Math.cos(e.ry) * 6];
        shot({ id: 'debug', x: at.x + vx * 0.1, y: 1, z: at.z + vz * 0.1, vx, vz, kind: key, life: 9999, size: step || 1 });
        setTimeout(() => shotEnd({ id: 'debug', x: at.x + vx * 0.6, z: at.z + vz * 0.6 }), 500);
      } else if (what === 'hit') hit({ target: ctx.myId(), by: 'x', weapon: key, dmg: step || 15, hp: 100, kx: 1, kz: 0, knock: 0, heavy: step > 20, slow: key === 'frost' ? 100 : 0 });
      else if (what === 'status') applyStatus(ctx.myId(), key);
      else if (what === 'result') showResult('YOU WIN', 'is-win', 'K.O.', 'เอ 2 · บี 1');
      else if (what === 'trap') field.addTrap({ id: `dbg${performance.now()}`, by: ctx.myId(), ...key, armIn: 800 }, performance.now());
      else if (what === 'zone') field.addZone(key, performance.now());
      else if (what === 'orb') field.setOrb(key, performance.now());
      else if (what === 'charge') playCharge(e, key, CHARGES[key].windup, e.ry);
      else playSwing(e, key, attackSpec(key, step).windup, e.ry, step);
    },
    tick,
    // ฉากควรมืด/ซีดแค่ไหนจากท่าที่กำลังออก (null = ไม่ได้อยู่ในลาน)
    mood: () => (viewing() ? vfx.mood() : null),
    showArena(visible) { if (arena) arena.root.visible = visible; },
    art: wonders.art, six,
    rider: id => riders.get(id),
    tagLift: id => riders.has(id) ? 1.05 : dolls.has(id) ? 1.15 : 0,
    dismount(id, now) {
      if (!dismounts.has(id)) return null;
      const k = (now - dismounts.get(id)) / 560;
      if (k < 1) return Math.max(0, k);
      dismounts.delete(id);
      return null;
    },
    rideAim() {
      const d = riders.has(ctx.myId()) && ctx.moveDir();
      return d ? Math.atan2(d.x, d.z) : undefined;
    },
    clearSight(cam, foot) { if (arena && viewing()) clearSight(arena, cam, foot); },
    inArena: () => inArena,
    watch,
    unwatch: () => watching && clearView(),
    watching: () => watching,
    watchFocus,
    matches,
    players,
    isPractice: () => Boolean(match?.practice),
    // เอนตัวไปข้างหลังกี่เรเดียนตอนนี้ (0 = ตั้งตรง)
    leanOf(entry) {
      const v = lean.get(entry);
      if (!v) return 0;
      const k = (performance.now() - v.from) / v.ms;
      if (k >= 1) lean.delete(entry);
      return k >= 1 ? 0 : -HOP_LEAN * Math.sin(Math.min(1, k * 1.15) * Math.PI);
    },
    vanished: (id) => (vanished.get(id)?.from ?? Infinity) <= performance.now(),
    // อยู่ลานฟังเพลง: ซ่อนตัวคนสู้ (ไปอยู่ในลานแล้ว) · คนสู้/คนดู: ซ่อนทุกคนยกเว้นคู่ที่แสดงอยู่
    hides: (id) => {
      if (viewing()) return !fighterIds().includes(id);
      for (const m of active.values()) if (m.ids.includes(id)) return true;
      return false;
    },
    track,
    // ยกการ์ด = เดินช้าลง · มึน = เดินไม่ได้
    moveScale: () => {
      if (!inArena) return 1;
      const now = performance.now();
      if (riders.has(ctx.myId()) || downed() || isStunned(now) || isRooted(now) || now < stillUntil || match?.phase === 'over') return 0; // จบแมตช์แล้วยืนนิ่ง (ท่าปิดเกมพาเดินเอง)
      return WEAPONS[myFighter()?.weapon ?? 'fists'].move * (blocking ? BLOCK_MOVE : 1) * (now < drinkUntil ? POTION.move : 1)
        * (buffed('mire', now) ? MIRE_MOVE : 1) * (book.has(ctx.myId(), 'slow', now) ? SLOW_MOVE : 1) * (now < spin.until ? spin.move : 1) * Math.max(windy(now) ? PASSIVES.bow.move : 1, buffed('gale', now) ? SKILLS.galeheart.move : 1, buffed('moon', now) ? SKILLS.bloodmoon.move : 1) * (chargeFrom ? CHARGE.move : 1);
    },
    toLocal,
  };
}
