import { CLASS_WEAPONS } from './lounge-arsenal.js';
import { isMelee, strikeTime } from './lounge-strike.js';
import { createPoser, clamp, smooth } from './lounge-motion-pose.js';
import { createBody, strikeType } from './lounge-motion-body.js';
// ตัวละครโมเดล 3D (KayKit Adventurers by Kay Lousberg · CC0 · public/models/kaykit/LICENSE.txt)
// ใช้แทนตัวกล่องจาก lounge-avatar.js ด้วย API ชุดเดียวกัน (root/update/play/setHeld/…) → lounge.js กับ lounge-duel.js แทบไม่ต้องแก้
// - ระหว่างโหลดไฟล์ (~3.6 MB ต่อคลาส) โชว์ตัวกล่องไปก่อน คนในห้องจะไม่หายวับ · โหลดไม่ได้ = ใช้ตัวกล่องต่อ
// - ท่าหลัก (ยืน เดิน วิ่ง กระโดด ถือ ตี กัน บิน ว่าย นั่ง) คำนวณใน lounge-motion-body.js แล้ววางลงกระดูกด้วย IK
// - คลิปในไฟล์ใช้เฉพาะท่าอีโมต หมัดเตะ และล้ม (GESTURES ที่มี clip) ผสมทับท่าหลักตามน้ำหนัก
import * as THREE from 'three';
import { loadCharacter } from './lounge-chibi.js';
import { createHuman, classWeapon } from './lounge-human.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildBottle, buildCrown, crownTier, createAvatar as createBoxAvatar } from './lounge-avatar.js';
import { isWing } from './lounge-glide.js';
import { buildWardrobeWingRig } from './lounge-wardrobe-wings.js';
import { equippedWing } from './wing-options.js';
import { arenaLook } from './arena-outfit.js';
import { buildRod } from './lounge-pond.js';
import { WEAPONS } from './arena-rules.js';
import { animateItem, buildItem } from './lounge-items.js';
import { withSurface } from './lounge-surface.js';

export const CLASSES = [
  { file: 'Knight', name: 'อัศวิน' },
  { file: 'Barbarian', name: 'คนเถื่อน' },
  { file: 'Mage', name: 'จอมเวท' },
  { file: 'Rogue', name: 'นักธนู' },
  { file: 'Rogue_Hooded', name: 'นักฆ่าฮู้ด' },
];
const BASE = '/models/kaykit';
// โมเดลสูง ~2.4 หน่วย → ย่อให้สูงพอๆ กับตัวกล่องเดิม (ป้ายชื่อ HEAD_TOP / ที่นั่ง / ระยะตีในลานยังใช้ค่าเดิมได้)
const MODEL_SCALE = 0.72;
const CROWN_Y = 1.2; // เหนือกระดูกหัว (หน่วยของโมเดลก่อนย่อ)
const FADE_IN = 0.08;
const FADE_OUT = 0.16;

// ท่าชั่วคราว → คลิป · full = ทั้งตัว (ขาเปลี่ยนด้วย) · impact = สัดส่วนของคลิปที่อาวุธโดนจริง (ไว้ตรงกับ hitAt ที่ server กำหนด)
// loop = เล่นวนจนหมดเวลา · clip: null = ไม่มีคลิป หมุนแขนเอง (ดู overlayGesture)
const GESTURES = {
  slash: { clip: '1H_Melee_Attack_Slice_Diagonal', impact: 0.42 },
  stab: { clip: '2H_Melee_Attack_Stab', impact: 0.4 },
  slam: { clip: '2H_Melee_Attack_Chop', impact: 0.45, full: true },
  // ท่าคอมโบจังหวะ 2–3 (arena-rules.js § COMBOS) · ใช้คลิปที่มีใน KayKit อยู่แล้ว ไม่ต้องโหลดเพิ่ม
  slice: { clip: '1H_Melee_Attack_Slice_Horizontal', impact: 0.4 },
  chop: { clip: '1H_Melee_Attack_Chop', impact: 0.45, full: true },
  dslice: { clip: 'Dualwield_Melee_Attack_Slice', impact: 0.4 },
  dchop: { clip: 'Dualwield_Melee_Attack_Chop', impact: 0.45, full: true },
  hslice: { clip: '2H_Melee_Attack_Slice', impact: 0.42, full: true },
  spinslam: { clip: '2H_Melee_Attack_Spin', impact: 0.6, full: true },
  kick: { clip: 'Unarmed_Melee_Attack_Kick', impact: 0.45, full: true },
  punchb: { clip: 'Unarmed_Melee_Attack_Punch_B', impact: 0.35 },
  shoot: { clip: null },
  cast: { clip: null },
  drink: { clip: null },
  flinch: { clip: null },
  roll: {},
  dash: { clip: null },
  finisher: { clip: '2H_Melee_Attack_Spin', impact: 0.62, full: true },
  ko: { clip: 'Death_A', full: true },
  jump: { clip: null },
  hit: { clip: 'Hit_B', full: true },
  dance: { clip: 'Cheer', full: true, loop: true },
  laugh: { clip: 'Cheer', full: true, loop: true },
  love: { clip: 'Cheer', full: true, loop: true },
  party: { clip: 'Cheer', full: true, loop: true },
  wave: { clip: null },
  clap: { clip: null },
  cry: { clip: null },
  angry: { clip: null },
};
// ท่าต่อย/แทงสั้น (jab) ดูตามของในมือ · punch = ต่อยในลานฟังเพลง
function jabClip(held) {
  if (!held || held === 'fists') return { clip: 'Unarmed_Melee_Attack_Punch_A', impact: 0.3 };
  if (held === 'dagger') return { clip: 'Dualwield_Melee_Attack_Stab', impact: 0.35 };
  if (held === 'shield') return { clip: 'Block_Attack', impact: 0.35 };
  return { clip: '1H_Melee_Attack_Stab', impact: 0.35 };
}
// ถืออาวุธในลานฟังเพลงแล้วกดต่อย = ท่าของอาวุธนั้นแบบเดียวกับในลานประลอง (ค้อนทุบ หอกแทง ธนูยิง ...)
function punchClip(held) {
  const anim = WEAPONS[held]?.anim;
  if (!anim || held === 'fists') return { clip: 'Unarmed_Melee_Attack_Punch_A', impact: 0.3 };
  return anim === 'jab' ? jabClip(held) : GESTURES[anim];
}
const punchSec = (held) => GESTURE_SEC[WEAPONS[held]?.anim] ?? GESTURE_SEC.punch;
// ระยะเวลาเริ่มต้น (ใช้เมื่อผู้เรียกไม่ส่ง sec มา) · ท่าอาวุธ server ส่งความยาวตาม windup มาเอง
const GESTURE_SEC = { jump: 0.8, punch: 0.5, wave: 1.6, dance: 2.4, clap: 1.4, hit: 0.8, laugh: 1.4, love: 1.4, party: 1.6, cry: 1.6, angry: 1.4, jab: 0.3, slash: 0.45, stab: 0.5, slam: 1, shoot: 0.6, cast: 0.75, slice: 0.45, chop: 0.55, dslice: 0.4, dchop: 0.5, hslice: 0.55, spinslam: 1.1, kick: 0.5, punchb: 0.35, flinch: 0.3, roll: 0.48, dash: 0.25, drink: 1.6, finisher: 1.5, ko: 0.9 };

// ---------- แต่งตัว (look) ----------
// หมวก/ของบนหลังปั้นใหม่แบบโค้งใน lounge-gear.js (ไม่เอาของกล่องจากตัวเก่ามาขยายแล้ว — Man 11-28 ไม่อยากให้เหลี่ยม)
// ตัวกล่องตอนโหลด: ใช้สีใกล้เคียงกับที่เลือก (ช่วงตัวเลขของ look ใหม่ไม่ตรงกับของตัวกล่อง)
function boxLook(look) {
  if (!look) return look;
  return { skin: 0, face: 0, ...look, body: look.body > 0 ? look.body - 1 : 7, hat: 0, back: 0, outfit: 0 };
}

// ของในมือที่มีโมเดลจาก KayKit · ที่เหลือ (ค้อน/หอก/ธนู/กีตาร์/ไมค์…) ใช้ของกล่องเดิม
const ITEM_MODELS = { shield: 'shield_square' };
const LEFT_HAND = new Set(['shield']); // โล่ถือมือซ้ายตามที่โมเดลออกแบบมา
// ของที่ไม่ใช่อาวุธประจำอาชีพ: ทิศจากด้ามไปปลายเทียบตัวละคร (+z = หน้า)
const ITEM_AIM = { sword: [-.2, .8, .55], dagger: [-.2, .75, .6], wand: [-.1, .78, .62] };
const UPRIGHT = [-.04, .99, .12];
const _qItem = new THREE.Quaternion();
const _qFix = new THREE.Quaternion();
const _qBody = new THREE.Quaternion();
const _up = new THREE.Vector3();
const _want = new THREE.Vector3();
function setWorldQuat(o, q) {
  o.parent.getWorldQuaternion(_qParent);
  o.quaternion.copy(_qParent.invert().multiply(q));
}

const loader = new GLTFLoader();
const classCache = new Map(); // file → Promise<{ scene, clips, upper, splits }>
const itemCache = new Map(); // ชื่อไฟล์ → Promise<Object3D>

function loadClass() {
  const file = CLASSES[0].file;
  if (!classCache.has(file)) classCache.set(file, loadCharacter(loader, file, BASE).then(prepareClass));
  return classCache.get(file);
}

function prepareClass(gltf) {
  const scene = gltf.scene;
  const original = [];
  scene.traverse(o => { if (o.isMesh) original.push(o); });
  for (const mesh of original) mesh.removeFromParent();
  const upper = new Set();
  scene.getObjectByName('spine')?.traverse((o) => upper.add(o.name));
  return { scene, clips: new Map(gltf.animations.map((c) => [c.name, c])), upper, splits: new Map() };
}

// แยกคลิปเป็นท่อนบน/ท่อนล่าง (ครั้งเดียวต่อคลาส) → ผสมท่าตีท่อนบนกับท่าเดินท่อนล่างได้
function splitClip(base, name) {
  if (base.splits.has(name)) return base.splits.get(name);
  const clip = base.clips.get(name);
  let result = null;
  if (clip) {
    const isUpper = (t) => base.upper.has(THREE.PropertyBinding.parseTrackName(t.name).nodeName);
    result = {
      upper: new THREE.AnimationClip(`${name}:upper`, clip.duration, clip.tracks.filter(isUpper)),
      lower: new THREE.AnimationClip(`${name}:lower`, clip.duration, clip.tracks.filter((t) => !isUpper(t))),
    };
  }
  base.splits.set(name, result);
  return result;
}

function loadItemModel(file) {
  if (!itemCache.has(file)) {
    itemCache.set(file, loader.loadAsync(`${BASE}/weapons/${file}.gltf`).then((g) => {
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.material = withSurface(new THREE.MeshLambertMaterial({ map: o.material.map }), 'outfit', { local: true }); // อาวุธ KayKit แยกเหล็ก/หนังจากสีเหมือนชุด
        o.castShadow = o.receiveShadow = true; // รับเงาต้นไม้ด้วย ไม่งั้นตัวสว่างโดดจากพื้นรอบตัว
      });
      return g.scene;
    }));
  }
  return itemCache.get(file);
}

const approach = (cur, target, dt, rate) => cur + (target - cur) * (1 - Math.exp(-dt * rate));

const _qParent = new THREE.Quaternion();
const _pivot = new THREE.Vector3();
const _step = new THREE.Vector3();

export function createAvatar(look) {
  const root = new THREE.Group(); // lounge.js ตั้งตำแหน่ง/ทิศของตัวนี้
  const box = createBoxAvatar(boxLook(look)); // ตัวกล่องระหว่างรอโหลด
  root.add(box.root);
  const holder = new THREE.Group(); // ขยับเอง: ลดตัวตอนนั่ง เด้ง ย่อ เอียง หมุน
  root.add(holder);

  let cls = look?.cls ?? 0;
  let curLook = look ?? {};
  let arenaClass = -1;
  let arenaTint = 0; // สีชุดตอนประลอง ใช้แยกฝั่งเมื่ออาชีพซ้ำ
  let m = null; // โมเดลที่พร้อมใช้ { model, mixer, base, bones, loco, guard, sockets }
  let loadToken = 0;
  let heldKind = null;
  let crownWins = 0;
  let guardOn = false;
  let gesture = null; // { type, t, dur, hold, hit, def, acts }
  let sitK = 0;
  let atTable = false;
  let lieK = 0;
  let bottleTilt = null; // มุมเอียงขวดตอนดื่ม (เรเดียนรอบแกน x ของตัว) · null = ไม่ดื่ม
  let bottleSip = 0; // 0..1 ขวดชิดปากแค่ไหน
  const body = createBody();
  const lastRoot = new THREE.Vector3(NaN, 0, 0);
  const heading = { x: 0, z: 1, seen: false };
  let rod = null; // คันเบ็ดในมือขวาตอนตกปลา (แยกจากของที่ถือ · ปีกอยู่หลัง มือว่างอยู่แล้ว)
  let wingRig = null;
  let clock = Math.random() * 10;
  let flashT = 0;

  function useModel(base, token) {
    if (token !== loadToken) return; // เปลี่ยนคลาสไปแล้วระหว่างโหลด
    wingRig?.dispose();
    wingRig = null;
    if (m) {
      holder.remove(m.model);
      m.mixer.stopAllAction();
    }
    const model = cloneSkinned(base.scene);
    const poser = createPoser(model); // อ่านท่าตั้งต้นก่อนอะไรมาหมุนกระดูก
    poser?.capture();
    const human = createHuman(model);
    model.scale.setScalar(MODEL_SCALE);
    human.pose();
    const mats = human.mats;
    // GLTFLoader ตัดจุดออกจากชื่อ node (handslot.r → handslotr) จึงต้องค้นด้วยชื่อที่ไม่มีจุด
    const bone = (n) => model.getObjectByName(n.replaceAll('.', ''));
    const sockets = { r: bone('handslot.r'), l: bone('handslot.l') };
    // ซ่อนอาวุธ/โล่ที่ติดมากับโมเดล (เราใส่ของตามที่ถือจริงเอง)
    for (const s of Object.values(sockets)) for (const c of s?.children ?? []) c.visible = false;
    const mixer = new THREE.AnimationMixer(model);
    const action = (clip, loop = true) => {
      const a = mixer.clipAction(clip);
      a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      a.clampWhenFinished = !loop;
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.play();
      return a;
    };
    m = {
      model, human, mixer, base, mats, sockets, poser, action,
      bones: {
        head: bone('head'), chest: bone('chest'),
      },
    };
    holder.add(model);
    model.updateWorldMatrix(true, true);
    const chest = m.bones.chest;
    if (chest) m.wingBind = chest.matrixWorld.clone().invert().multiply(model.matrixWorld);
    applyLook();
    box.root.visible = false;
    holder.visible = true;
    setHeld(heldKind);
    setCrown(crownWins);
    if (gesture) startGestureActions(gesture);
  }

  function load(index) {
    cls = Number.isInteger(index) ? index : 0;
    const token = ++loadToken;
    loadClass().then((base) => useModel(base, token)).catch((err) => {
      console.warn('โหลดโมเดลตัวละครไม่ได้ ใช้ตัวกล่องแทน', err);
    });
  }
  holder.visible = false;
  load(cls);

  function outfit() {
    return arenaClass < 0 ? curLook : arenaLook(curLook, arenaClass, arenaTint);
  }

  function refreshLook() {
    const active = outfit();
    box.setLook(boxLook(active));
    if (!m) {
      load(active.cls ?? 0);
      return;
    }
    cls = active.cls ?? 0;
    applyLook();
  }

  function setLook(next) {
    curLook = next ?? {};
    // อัปเดตชุดส่วนตัวต่อได้แม้กำลังสู้ เอาค่าล่าสุดมาใช้ตอนกลับลาน
    refreshLook();
  }

  function setArenaClass(kind, tint = 0) {
    const next = CLASS_WEAPONS.indexOf(kind);
    if (arenaClass === next && arenaTint === tint) return;
    arenaClass = next;
    arenaTint = tint;
    refreshLook();
  }

  function applyLook() {
    // ซ่อนเครื่องแต่งตัวรุ่นก่อนชั่วคราว ให้หมวกและผ้าคลุมประจำชุดแสดงตามปกติ
    m?.human.dress({ ...outfit(), hat: 0, back: 0 });
    syncWings();
  }

  // ---------- ของในมือ ----------
  let held = []; // ของที่ติดมืออยู่ตอนนี้ (ไว้ถอดออก)
  let heldToken = 0;
  function attach(socket, obj) {
    socket.add(obj);
    held.push(obj);
  }
  // ปีกใช้จุดยึดของตัวเองบนอก เก็บผ้าคลุมและอาวุธเป็นคนละชิ้น
  function syncWings() {
    if (!m?.wingBind) return;
    const selected = equippedWing(curLook);
    if (wingRig?.id !== selected?.id) {
      wingRig?.dispose();
      wingRig = selected ? buildWardrobeWingRig(selected.id) : null;
      if (wingRig) {
        wingRig.mount.matrix.copy(m.wingBind);
        m.bones.chest.add(wingRig.mount);
      }
    }
    wingRig?.setColor(curLook.wingColor);
  }

  // ถือ/เก็บคันเบ็ด · lounge.js เรียกทุกเฟรมระหว่างตกปลา (โมเดลโหลดเสร็จทีหลัง/เปลี่ยนคลาส = มือใหม่ ก็ย้ายตามเอง)
  // คืนจุดปลายคัน (Object3D) ไว้ผูกสาย · ยังไม่มีโมเดล = null
  function setRod(on) {
    if (!on || !m) {
      rod?.removeFromParent();
      return null;
    }
    rod ??= buildRod();
    if (rod.parent !== m.sockets.r) {
      rod.scale.setScalar(1 / MODEL_SCALE);
      m.sockets.r.add(rod);
    }
    return rod.userData.tip;
  }

  function setHeld(kind) {
    heldKind = kind ?? null;
    box.setHeld(isWing(heldKind) ? null : heldKind); // ตัวกล่อง (ระหว่างโหลด) ไม่โชว์ปีก
    for (const o of held) o.removeFromParent();
    held = [];
    const token = ++heldToken;
    if (!m || !heldKind || heldKind === 'fists' || isWing(heldKind)) return; // ปีกไม่ได้ถือในมือ (ใส่หลังใน syncWings)
    const relic = classWeapon(heldKind);
    if (relic) {
      attach(m.sockets.r, relic);
      if (heldKind === 'dagger') attach(m.sockets.l, relic.clone());
      return;
    }
    const file = ITEM_MODELS[heldKind];
    const hand = LEFT_HAND.has(heldKind) ? m.sockets.l : m.sockets.r;
    if (!file) { // ของกล่องเดิม: ทำมาให้ด้ามอยู่ที่ 0 ชี้ขึ้น +y · ขยายกลับให้ขนาดเท่าในมือตัวกล่อง
      const item = buildItem(heldKind);
      item.scale.setScalar(1 / MODEL_SCALE);
      attach(m.sockets.r, item);
      if (item.userData.dual) {
        const left = buildItem(heldKind);
        left.scale.setScalar(1 / MODEL_SCALE);
        attach(m.sockets.l, left);
      }
      return;
    }
    loadItemModel(file).then((src) => {
      if (token !== heldToken || !m) return; // เปลี่ยนของไปแล้วระหว่างโหลด
      attach(hand, src.clone());
    }).catch((err) => console.warn('โหลดโมเดลอาวุธไม่ได้', err));
  }

  // ขวดยาในมือซ้าย: โผล่เฉพาะตอนดื่ม
  let bottle = null;
  function setBottle(on) {
    if (!m) return;
    if (on && !bottle) {
      bottle = buildBottle();
      bottle.position.set(0, 0, 0);
      bottle.rotation.set(0, 0, 0);
      bottle.scale.setScalar(1.3 / MODEL_SCALE); // ใหญ่กว่าตัวกล่องนิด หัวโมเดลโต ขวดเล็กจะจมหาย
    }
    if (bottle) {
      if (on) m.sockets.l.add(bottle);
      else bottle.removeFromParent();
    }
    for (const o of held) if (o.parent === m.sockets.l) o.visible = !on;
  }

  let crown = null;
  let crownT = 0;
  function setCrown(wins) {
    crownWins = Math.max(0, Math.floor(wins) || 0);
    box.setCrown(crownWins);
    crown?.removeFromParent();
    crown = null;
    const tier = crownTier(crownWins);
    if (!tier || !m?.bones.head) return;
    crown = buildCrown(tier);
    crown.scale.setScalar(1 / MODEL_SCALE);
    m.bones.head.add(crown);
  }

  // ---------- ท่าชั่วคราว ----------
  function gestureDef(type) {
    const hand = isWing(heldKind) ? null : heldKind; // ปีกอยู่บนหลัง มือว่าง → ต่อยมือเปล่า
    if (strikeType(hand, type)) return { clip: null }; // อาวุธประจำอาชีพใช้ท่าที่ออกแบบเอง ไม่ผสมคลิป
    if (type === 'jab') return jabClip(hand);
    if (type === 'punch') return punchClip(hand);
    return GESTURES[type] ?? null;
  }
  function startGestureActions(gs) {
    if (!m) return;
    stopGestureActions();
    const s = gs.def.clip ? splitClip(m.base, gs.def.clip) : null;
    if (!s) return;
    gs.acts = { upper: m.action(s.upper, false), lower: m.action(s.lower, false), duration: s.upper.duration };
    for (const a of [gs.acts.upper, gs.acts.lower]) {
      a.reset();
      a.timeScale = 0; // เดินเวลาของคลิปเอง (ให้ตรง hitAt) ไม่ให้ mixer เดิน
    }
  }
  function stopGestureActions() {
    if (!gesture?.acts) return;
    for (const a of [gesture.acts.upper, gesture.acts.lower]) a.stop();
    gesture.acts = null;
  }

  // sec = ความยาวท่า · hitAt = วินาทีที่โดนจริง · hold = จบแล้วค้างท่าสุดท้าย (ล้มน็อก)
  function play(type, { sec, hitAt, hold = false } = {}) {
    box.play(type, { sec, hitAt, hold });
    const def = gestureDef(type);
    if (!def) return;
    stopGestureActions();
    const dur = sec ?? (type === 'punch' ? punchSec(heldKind) : GESTURE_SEC[type]) ?? 1;
    gesture = { type, t: 0, dur, hold, def, hit: hitAt !== undefined ? Math.min(0.85, hitAt / dur) : null, acts: null };
    startGestureActions(gesture);
    setBottle(type === 'drink');
  }
  function stop() {
    box.stop();
    stopGestureActions();
    gesture = null;
    setBottle(false);
  }

  // เวลาในคลิปตามความคืบหน้าของท่า: ก่อนจังหวะโดนยืด/หดให้ถึงจุด impact พอดี แล้วค่อยเล่นที่เหลือ
  function clipTime(gs, p, duration) {
    if (gs.def.loop) return (gs.t % duration);
    const impact = gs.def.impact;
    if (impact === undefined || gs.hit === null) return p * duration;
    if (p <= gs.hit) return (p / gs.hit) * impact * duration;
    return (impact + ((p - gs.hit) / (1 - gs.hit)) * (1 - impact)) * duration;
  }

  function flash() {
    box.flash();
    flashT = 0.12;
    for (const mat of m?.mats ?? []) mat.emissive.setHex(0xffffff);
  }
  function tickFlash(dt) {
    if (flashT <= 0) return;
    flashT -= dt;
    if (flashT <= 0) for (const mat of m?.mats ?? []) mat.emissive.setHex(0x000000);
  }

  function setGuard(on) {
    guardOn = Boolean(on);
    box.setGuard(on);
  }
  function land(strength) {
    box.land(strength);
    body.land(clamp(strength));
  }

  // ---------- ทุกเฟรม ----------
  // ทิศเดินเทียบหน้าตัว วัดจากรากที่ lounge.js ขยับไปแล้วในเฟรมนี้ ใช้เลือกก้าวข้างหรือถอยหลัง
  function readHeading(dt) {
    const at = root.position;
    _step.subVectors(at, lastRoot);
    lastRoot.copy(at);
    const dist = Math.hypot(_step.x, _step.z);
    if (!(dist > 1e-4) || dist > 1.2) return heading.seen ? heading : null; // วาร์ปหรือหน้าพรีวิวที่รากนิ่ง
    if (dist / dt < 0.15) return heading;
    const sin = Math.sin(root.rotation.y), cos = Math.cos(root.rotation.y);
    heading.x = (_step.x * cos - _step.z * sin) / dist;
    heading.z = (_step.x * sin + _step.z * cos) / dist;
    heading.seen = true;
    return heading;
  }
  // เดินเวลาของท่า คืนน้ำหนักคลิป 0..1 (ท่าที่คำนวณเองไม่ใช้คลิป)
  function stepGesture(dt) {
    if (!gesture) return 0;
    gesture.t += dt;
    const p = Math.min(gesture.t / gesture.dur, 1), acts = gesture.acts;
    let weight = 0;
    if (acts) {
      weight = gesture.hold && p >= 1 ? 1 : smooth(Math.min(gesture.t / FADE_IN, (gesture.dur - gesture.t) / FADE_OUT));
      if (gesture.hold) weight = smooth(gesture.t / FADE_IN);
      const time = Math.min(clipTime(gesture, p, acts.duration), acts.duration - 1e-3);
      for (const a of [acts.upper, acts.lower]) { a.time = time; a.setEffectiveWeight(1); }
      m.poser.restore(); // mixer เขียนเฉพาะค่าที่เปลี่ยน ถ้าไม่คืนก่อน ท่าที่ IK วางไว้จะค้างสะสม
      m.mixer.update(dt);
      m.poser.capture();
    }
    if (p >= 1 && !gesture.hold) stop();
    return weight;
  }

  function update(dt, opts = {}) {
    const { speed = 0, seated = false, groove = null, air = null, lean = 0, rest = null, glide = false, fly = false, swim = null, table = null } = opts;
    sitK = approach(sitK, seated ? 1 : 0, dt, 9);
    if (Math.abs(sitK - (seated ? 1 : 0)) < 0.002) sitK = seated ? 1 : 0;
    if (!m) { // ยังโหลดไม่เสร็จ: ตัวกล่องทำงานเหมือนเดิม
      box.update(dt, opts);
      if (gesture && (gesture.t += dt) >= gesture.dur && !gesture.hold) gesture = null;
      return;
    }
    clock += dt;
    lieK = approach(lieK, rest === 'lie' ? 1 : 0, dt, 6);
    const clipK = stepGesture(dt);
    const full = Boolean(gesture?.def.full);
    const hand = isWing(heldKind) || heldKind === 'fists' ? null : heldKind;
    const kind = isMelee(hand) ? hand : null;
    const stowed = Boolean(table) || swim !== null || Boolean(kind && (sitK > 0.5 || lieK > 0.4));
    const pose = body.step(dt, {
      speed, lean, air, rest, glide, fly, groove, table, seated, swim, sitK, lieK, gesture,
      seat: opts.seat, seatHeight: opts.seatHeight, guard: guardOn, fishing: Boolean(rod?.parent),
      local: readHeading(dt), wing: wingRig?.id ?? null, kind: stowed ? null : kind,
      item: hand && !kind && !stowed ? { aim: ITEM_AIM[hand] ?? UPRIGHT, both: hand === 'shield' } : null,
    });
    m.human.pose(full ? clipK : 0);
    m.poser.apply(pose, 1 - clipK, full ? 1 - clipK : 1);
    placeBody(groove);
    if (clipK > 0) holder.position.y += m.human.lift() * clipK; // คลิปเดิมทำมาสำหรับขาสั้น กันพื้นรองเท้าจม
    if (table) overlayTable(table);
    const moved = body.move;
    m.human.update(dt, clock, Math.min(speed, 1.8), Math.max(sitK, lieK), lean, air !== null && !swim, { swim, pitch: moved.pitch, fly: body.flight.state, tuck: rest === 'lie' || (seated && opts.seat === 'hammock') });
    wingRig?.update(body.flight.state.open, clock, { flight: body.flight.state, lying: lieK });
    if (crown) {
      crownT += dt;
      crown.rotation.y = crownT * 0.9;
      crown.position.y = CROWN_Y + Math.sin(crownT * 2.4) * 0.04;
    }
    placeHeld(pose, stowed);
    if (rod?.parent) rod.quaternion.copy(m.poser.grips.r.turn);
    tipBottle();
    placeBottle();
    tickFlash(dt);
  }

  // หมุนทั้งตัวรอบสะโพก (หรืออกตอนอยู่ในน้ำ) เท้าจึงไม่กวาดเป็นวงรอบพื้น
  function placeBody(groove) {
    const { y, pitch, roll, yaw, pivot } = body.move;
    const spin = gesture?.type === 'dance' ? Math.min(1, gesture.t / gesture.dur) * Math.PI * 2 : 0;
    holder.rotation.set(pitch, yaw + spin, roll, 'YXZ');
    _pivot.set(0, pivot, 0).applyEuler(holder.rotation);
    holder.position.set(-_pivot.x, y + pivot - _pivot.y, -_pivot.z);
    if (groove !== null && !gesture) holder.position.y += Math.abs(Math.sin(groove * Math.PI)) * 0.05;
    holder.updateMatrixWorld(true);
  }

  function placeHeld(pose, stowed) {
    // คืนของเฉพาะตอนเปลี่ยนสถานะ ไม่ยุ่งกับของที่คันเบ็ดหรือขวดซ่อนไว้
    if (stowed !== atTable) for (const o of held) o.visible = !stowed;
    atTable = stowed;
    const slide = body.gripSlide(pose);
    for (const o of held) {
      const left = o.parent === m.sockets.l;
      o.quaternion.copy(m.poser.grips[left ? 'l' : 'r'].turn);
      if (!left) o.position.set(0, -slide, 0);
      if (o.name === 'relic-bow') updateString(o);
      animateItem(o, clock);
    }
    const at = gesture?.type === 'shoot' || gesture?.type === 'punch' || gesture?.type === 'finisher' ? strikeType(heldKind, gesture.type) : null;
    const time = at === 'shoot' ? strikeTime(gesture) : 0;
    placeArrow(time > 0.36 && time < 1);
  }

  // โต๊ะไพ่: ก้มดูไพ่ในมือและจับขอบพัดไพ่ (จุดจับเป็นพิกัดโลก มาจาก tracks.js)
  const _tL = new THREE.Vector3();
  const _tR = new THREE.Vector3();
  function overlayTable({ hold, left, right }) {
    if (gesture || hold < 0.01) return;
    body.holdCards(m.model.worldToLocal(_tL.copy(left)), m.model.worldToLocal(_tR.copy(right)), hold);
    m.poser.apply(body.pose);
    holder.updateMatrixWorld(true);
  }

  function placeBottle() {
    if (!bottle?.parent || bottleTilt === null) return; // ขวดตั้งตรงตอนยก → คว่ำคอขวดเข้าปากตอนดื่ม
    m.model.getWorldQuaternion(_qBody);
    bottle.position.set(0, 0, 0); // เริ่มจากมือทุกเฟรม (ไม่สะสมการเลื่อนของเฟรมก่อน)
    bottle.updateWorldMatrix(true, false);
    _qFix.setFromAxisAngle(_up.set(1, 0, 0), bottleTilt);
    setWorldQuat(bottle, _qItem.copy(_qBody).multiply(_qFix));
    if (bottleSip <= 0.001) return;
    m.bones.head.localToWorld(_a.set(0.02, 0.19, 0.31)); // ปากอยู่กับหัว จึงตามตอนเงยหน้า
    bottle.getWorldScale(_b);
    _up.set(0, 1, 0).applyQuaternion(_qItem); // ทิศคอขวด (โลก)
    _a.addScaledVector(_up, -0.17 * _b.y);
    bottle.getWorldPosition(_b).lerp(_a, bottleSip);
    bottle.position.copy(bottle.parent.worldToLocal(_b));
  }

  // พิกัดสายอยู่ในคันธนู จึงยังตรงกับปลายคันแม้หมุนตัวหรือสลับชุด
  let stringLine;
  function updateString(bow){
    if(!stringLine){
      const points=[-1,0,1].map(y=>new THREE.Vector3(0,y*.608,-.114));
      stringLine=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:0xf4ddaf}));
      stringLine.name='bow-string';
      stringLine.frustumCulled=false;
    }
    if(stringLine.parent!==bow)bow.add(stringLine);
    const pos=stringLine.geometry.attributes.position;
    _a.set(0,0,-.114);
    if(gesture?.type==='shoot'){
      const at=strikeTime(gesture);
      const weight=smooth((at-.30)/.10)*clamp(1-(at-1)/.05);
      m.sockets.l.getWorldPosition(_b);
      _a.lerp(bow.worldToLocal(_b),weight);
    }
    pos.setXYZ(1,_a.x,_a.y,_a.z);
    pos.needsUpdate=true;
  }

  // ลูกธนูพาดสาย: จากมือง้างพุ่งผ่านคันไปหน้า · ปล่อยแล้วซ่อน (ลูกที่บินจริงมาจาก lounge-duel)
  let arrow = null;
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  function placeArrow(k) {
    if (k <= 0.05) {
      if (arrow) arrow.visible = false;
      return;
    }
    if (!arrow) {
      arrow = new THREE.Group();
      const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2b });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5).translate(0, 0.31, 0), wood);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5).translate(0, 0.66, 0), new THREE.MeshLambertMaterial({ color: 0xc0cbdc }));
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.004).translate(0, 0.08, 0), new THREE.MeshLambertMaterial({ color: 0xe43b44 }));
      arrow.add(shaft, tip, fin);
    }
    if (arrow.parent !== holder) holder.add(arrow);
    m.sockets.l.getWorldPosition(_a);
    m.sockets.r.getWorldPosition(_b);
    _up.subVectors(_b, _a);
    _up.normalize(); // ยาวคงที่ ~0.7 ม. เลยคันไปนิด เห็นหัวลูกโผล่หน้าคัน
    _qFix.setFromUnitVectors(_want.set(0, 1, 0), _up);
    arrow.position.copy(holder.worldToLocal(_a.clone()));
    setWorldQuat(arrow, _qFix);
    arrow.visible = true;
  }

  // แขนตัวละครสั้น (หัวโต) ถึงปากไม่ได้จริง → ยกขวดไว้หน้าปากแล้วเอาคอขวดชี้เข้าปากแทน
  function tipBottle() {
    bottleTilt = null;
    if (gesture?.type !== 'drink') return;
    const p = clamp(gesture.t / gesture.dur);
    const sip = smooth((p - 0.12) / 0.14) * (1 - smooth((p - 0.78) / 0.12));
    const gulp = Math.max(0, Math.sin(Math.PI * 6 * clamp((p - 0.3) / 0.45))) * sip; // กลืน 3 อึก
    bottleTilt = -1.75 * sip - 0.15 * gulp;
    bottleSip = sip;
    if (!bottle) return;
    const liquid = bottle.children[1]; // น้ำยาลดลงตามอึกที่กลืน (ก้นขวดอยู่ที่เดิม)
    const left = 1 - 0.85 * clamp((p - 0.3) / 0.45);
    liquid.scale.y = left;
    liquid.position.y = -0.075 + 0.06 * left;
  }

  // คืนของที่สร้างเฉพาะตัวนี้ · รูปทรงชุดและอาวุธใช้ร่วมกันทุกคน (cache ใน lounge-human.js) ห้ามคืน
  function dispose() {
    loadToken += 1; // โมเดลที่ยังโหลดค้างอยู่ต้องไม่ถูกประกอบต่อ
    heldToken += 1;
    wingRig?.dispose();
    wingRig = null;
    if (!m) return;
    m.mixer.stopAllAction();
    m.mixer.uncacheRoot(m.model);
    m.human.dispose();
    m.model.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose());
    for (const extra of [stringLine, arrow]) extra?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    m = null;
  }

  return {
    root,
    dispose,
    update,
    play,
    stop,
    setLook,
    setArenaClass,
    setHeld,
    setGuard,
    guarding: () => guardOn,
    // ตำแหน่งมือขวา (ที่ถืออาวุธ) ในฉาก ไว้วางเอฟเฟกต์ที่อาวุธ · โมเดลยังโหลดไม่เสร็จ = false (ให้คนเรียกใช้ตำแหน่งอกแทน)
    handPos: (out) => Boolean(m?.sockets.r && m.sockets.r.getWorldPosition(out)),
    setCrown,
    held: () => heldKind,
    wing: () => equippedWing(curLook),
    setRod,
    isBusy: () => gesture !== null,
    gesture: () => gesture?.type ?? null,
    sitAmount: () => sitK,
    land,
    flash,
    // แรงกระแทกตอนกันติด ให้แขนยุบแล้วดันคืน
    brace: (strength) => body.bump(strength),
    debugModel: () => m, // ใช้ตอนทดสอบท่าในเบราว์เซอร์เท่านั้น
  };
}
