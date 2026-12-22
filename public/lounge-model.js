import { CLASS_WEAPONS } from './lounge-arsenal.js';
import { carryPose, hasStrike, slideAmount, strikePose } from './lounge-strike.js';
// ตัวละครโมเดล 3D (KayKit Adventurers by Kay Lousberg · CC0 · public/models/kaykit/LICENSE.txt)
// ใช้แทนตัวกล่องจาก lounge-avatar.js ด้วย API ชุดเดียวกัน (root/update/play/setHeld/…) → lounge.js กับ lounge-duel.js แทบไม่ต้องแก้
// - ระหว่างโหลดไฟล์ (~3.6 MB ต่อคลาส) โชว์ตัวกล่องไปก่อน คนในห้องจะไม่หายวับ · โหลดไม่ได้ = ใช้ตัวกล่องต่อ
// - ท่าทางมาจากคลิปในไฟล์ (76 ท่า) · ท่าที่ไม่มีคลิป (โบกมือ/ปรบมือ/ร้องไห้/โกรธ) หมุนกระดูกแขนเองทับท่าเดิน
// - ท่าตี/ดื่ม/ยกการ์ด ใช้แค่ "ตัวท่อนบน" (ตั้งแต่ spine ขึ้นไป) ขายังเดิน/ยืนตามจริง ไม่ไถลไปทั้งตัว
import * as THREE from 'three';
import { loadCharacter, motionLayer } from './lounge-chibi.js';
import { createHuman, classWeapon } from './lounge-human.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { buildBottle, buildCrown, crownTier, createAvatar as createBoxAvatar, SEAT_HIP } from './lounge-avatar.js';
import { isWing } from './lounge-glide.js';
import { buildWardrobeWingRig } from './lounge-wardrobe-wings.js';
import { equippedWing } from './wing-options.js';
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
// สะโพกของท่านั่ง (หน่วยหลังย่อแล้ว): ใช้ชดเชยระดับที่ lounge.js ลดตัวลง (ออกแบบไว้สำหรับตัวกล่องที่สะโพกสูง SEAT_HIP)
const CHAIR_HIP = 0.3;
const FLOOR_HIP = 0.11; // ต้องตรงกับ FLOOR_SIT_DROP ใน lounge.js (0.11 - SEAT_HIP)
const CROWN_Y = 1.2; // เหนือกระดูกหัว (หน่วยของโมเดลก่อนย่อ)
const FADE_IN = 0.08;
const FADE_OUT = 0.16;
const LOCO = { idle: 'Idle', walk: 'Walking_A', run: 'Running_A', air: 'Jump_Idle', chair: 'Sit_Chair_Idle', floor: 'Sit_Floor_Idle', lie: 'Lie_Idle' };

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
  // ธนู/ดื่มยา: KayKit ไม่มีท่าง้างธนู (2H_Ranged_Shoot = หน้าไม้ถือระดับอก ธนูหายเข้าหลังตัว · Man 11-29)
  // และ Use_Item ยื่นมือไปหน้าเฉยๆ ไม่ถึงปาก → ทำเองด้วย IK ใน overlayGesture (ขายังเดินตามท่าเดินปกติ)
  shoot: { clip: null },
  cast: { clip: 'Spellcast_Shoot', impact: 0.4 },
  drink: { clip: null },
  flinch: { clip: 'Hit_A', full: true },
  roll: {},
  dash: { clip: 'Dodge_Forward', full: true },
  finisher: { clip: '2H_Melee_Attack_Spin', impact: 0.62, full: true },
  ko: { clip: 'Death_A', full: true },
  jump: { clip: 'Jump_Full_Short', full: true },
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
// มุมถือตอนยืน/เดิน/วิ่ง (เรเดียน): ท่า idle ของ KayKit ถือของชี้ตรงไปข้างหน้าระดับสะโพกเหมือนแทงหอก ดูแปลก (Man 11-29 ว่าบัค)
// → ยกขึ้น (ของยาวตั้งตรง ดาบ/มีดเฉียงขึ้น) · ตอนตี/บล็อกค่อยๆ คืนมุม 0 เพราะท่าตีของ KayKit ทำมาสำหรับมุมเดิม
// แกน x ของ handslot ขวาชี้ลงพื้น ซ้ายชี้ขึ้น (กระจกกัน · วัดตอนแอนิเมชันเล่นแล้ว) → มือขวาหมุน z บวก มือซ้ายหมุนลบ
const CARRY_TILT = { sword: 1.0, dagger: 0.9, wand: 0.9, staff: Math.PI / 2, spear: Math.PI / 2, hammer: Math.PI / 2, bow: Math.PI / 2, torch: Math.PI / 2, mic: Math.PI / 2, guitar: Math.PI / 2 };
// ท่าที่ต้องใช้มุมเดิมของ KayKit (ท่าตี/ท่าใช้อาวุธ)
const WEAPON_GESTURES = new Set(['punch', 'jab', 'slash', 'stab', 'slam', 'shoot', 'cast', 'finisher', 'slice', 'chop', 'dslice', 'dchop', 'hslice', 'spinslam', 'kick', 'punchb']);
// ทิศถือ (แกนตัวละคร +z = หน้า) = มุมตอนยืนที่ CARRY_TILT ปรับไว้แล้ว · ใช้ประคองตอนเดิน/วิ่ง
// เหตุผล: มุมถือผูกกับข้อมือ แต่ท่าเดิน/วิ่งของ KayKit บิดข้อมือคนละแบบกับท่ายืน → ธนู/ไม้เท้าเอนไปหลังเกือบขนานพื้นแล้วแกว่ง ~70° (Man 11-29 ว่าบัค)
const STRIKE_ROLL = { hammer: 1.57, bow: -.26 };
const CARRY_DIR = { sword: [-.36,.79,.52], hammer: [-.49,.82,.29], staff: [-.22,.97,.12], bow: [-.095,.93,.21], dagger: [-.35,.77,.58], wand: [-0.1, 0.78, 0.62] };
const CARRY_UPRIGHT = [0, 0.99, 0.12]; // ของยาว: ตั้งตรงเอนหน้านิดๆ
const ROD_DIR = [0.05, 0.6, 0.8]; // คันเบ็ด: ยื่นไปข้างหน้าเฉียงขึ้น (ปลายคันอยู่เหนือน้ำ)
const carryRoll = new THREE.Quaternion();
const carryTarget = new THREE.Quaternion();
const gripAxis = new THREE.Vector3(0,1,0);
// คุมมุมบิดรอบด้ามเฉพาะช่วงถือ คืนการควบคุมให้คลิปเดิมตอนฟันหรือยิง
function alignRelic(obj,bodyQ,dir,k) {
  if(k<=.001) return;
  obj.getWorldQuaternion(_qItem);
  _up.copy(gripAxis).applyQuaternion(_qItem);
  _want.fromArray(dir).applyQuaternion(bodyQ).lerp(_up,.13).normalize();
  _up.copy(gripAxis).applyQuaternion(bodyQ);
  carryRoll.setFromAxisAngle(gripAxis,obj.name==='relic-bow'?1.14:-.21);
  carryTarget.setFromUnitVectors(_up,_want).multiply(bodyQ).multiply(carryRoll);
  setWorldQuat(obj,_qItem.slerp(carryTarget,k));
}
const HAND_FOLLOW = 0.25; // ยังแกว่งตามมือบ้าง ไม่งั้นดูเหมือนอาวุธลอยนิ่งอยู่กลางอากาศ
const _qItem = new THREE.Quaternion();
const _qFix = new THREE.Quaternion();
const _qBody = new THREE.Quaternion();
const _qId = new THREE.Quaternion();
const _up = new THREE.Vector3();
const _want = new THREE.Vector3();
// หมุนของในมือให้แกน +y ชี้ไปทาง dir (แกนตัวละคร) · k = น้ำหนัก (0 = ปล่อยตามมือ)
function steadyItem(o, bodyQ, dir, k) {
  if (k <= 0.001 || !o.parent) return;
  o.updateWorldMatrix(true, false);
  o.getWorldQuaternion(_qItem);
  _up.set(0, 1, 0).applyQuaternion(_qItem);
  _want.fromArray(dir).applyQuaternion(bodyQ).lerp(_up, HAND_FOLLOW).normalize();
  // slerp จาก identity ทีละ k (ห้าม slerpQuaternions(_qId, _qFix) ลงตัวเอง: มัน copy _qId ทับ _qFix ก่อน → ได้ identity เสมอ)
  _qFix.setFromUnitVectors(_up, _want);
  _qFix.copy(_qId.identity().slerp(_qFix, k));
  setWorldQuat(o, _qFix.multiply(_qItem));
}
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

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
const approach = (cur, target, dt, rate) => cur + (target - cur) * (1 - Math.exp(-dt * rate));

// หมุนกระดูกรอบแกนของ "ตัวละคร" (ไม่ใช่แกนของกระดูกเอง ซึ่งแต่ละชิ้นหันไม่เหมือนกัน)
// x ลบ = ยกไปข้างหน้า · z = กางออกข้าง · เรียกจากกระดูกแม่ไปลูก (ลูกใช้ตำแหน่งแม่ที่หมุนแล้ว)
const _qModel = new THREE.Quaternion();
const _qParent = new THREE.Quaternion();
const _qBone = new THREE.Quaternion();
const _qTurn = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _euler = new THREE.Euler();
function turnBone(model, bone, ax, ay, az, k) {
  if (!bone || k <= 0.001) return;
  model.getWorldQuaternion(_qModel);
  bone.parent.getWorldQuaternion(_qParent);
  bone.getWorldQuaternion(_qBone);
  _qTurn.setFromEuler(_euler.set(ax * k, ay * k, az * k));
  _qTurn.premultiply(_qModel).multiply(_qInv.copy(_qModel).invert()); // แกนของตัวละคร → แกนโลก
  _qBone.premultiply(_qTurn);
  bone.quaternion.copy(_qParent.invert().multiply(_qBone));
  bone.updateMatrixWorld(true);
}

// IK สองท่อน (ต้นแขน + แขนท่อนล่าง): วางมือไว้ที่จุดเป้า (หน่วย/แกนของตัวละคร) · pole = ทิศที่ข้อศอกชี้ไป
// ใช้กับท่าที่ไม่มีคลิป: บอก "มืออยู่ตรงไหน" แม่นกว่าหมุนกระดูกทีละท่อนแล้วเดาว่ามือจะไปตกตรงไหน
const _S = new THREE.Vector3();
const _E = new THREE.Vector3();
const _H = new THREE.Vector3();
const _T = new THREE.Vector3();
const _P = new THREE.Vector3();
const _d = new THREE.Vector3();
const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
function aimBone(bone, pivot, from, to) { // หมุน bone (โลก) ให้ทิศ pivot→from ชี้ไปทาง pivot→to
  _from.subVectors(from, pivot).normalize();
  _to.subVectors(to, pivot).normalize();
  _qTurn.setFromUnitVectors(_from, _to);
  bone.parent.getWorldQuaternion(_qParent);
  bone.getWorldQuaternion(_qBone);
  _qBone.premultiply(_qTurn);
  bone.quaternion.copy(_qParent.invert().multiply(_qBone));
  bone.updateMatrixWorld(true);
}
function reachHand(model, upper, lower, hand, target, pole, k) {
  if (!upper || !lower || !hand || k <= 0.001) return;
  upper.getWorldPosition(_S);
  lower.getWorldPosition(_E);
  hand.getWorldPosition(_H);
  const a = _S.distanceTo(_E);
  const b = _E.distanceTo(_H);
  model.localToWorld(_T.copy(target));
  _T.lerp(_H, 1 - k); // k < 1 = ไปไม่ถึงเป้า (ค่อยๆ เข้าท่า/ออกท่า)
  const dist = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, _S.distanceTo(_T)));
  _d.subVectors(_T, _S).normalize();
  // ระนาบของแขน: ทิศเป้า + ทิศ pole (ตัดส่วนที่ขนานกับทิศเป้าออก)
  _P.copy(pole).transformDirection(model.matrixWorld);
  _P.addScaledVector(_d, -_P.dot(_d)).normalize();
  const cosA = (a * a + dist * dist - b * b) / (2 * a * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const elbow = _from.copy(_S).addScaledVector(_d, cosA * a).addScaledVector(_P, sinA * a);
  const elbowTarget = elbow.clone();
  aimBone(upper, _S, _E, elbowTarget);
  lower.getWorldPosition(_E);
  hand.getWorldPosition(_H);
  _T.copy(_S).addScaledVector(_d, dist);
  aimBone(lower, _E, _H, _T);
}

export function createAvatar(look) {
  const root = new THREE.Group(); // lounge.js ตั้งตำแหน่ง/ทิศของตัวนี้
  const box = createBoxAvatar(boxLook(look)); // ตัวกล่องระหว่างรอโหลด
  root.add(box.root);
  const holder = new THREE.Group(); // ขยับเอง: ลดตัวตอนนั่ง เด้ง ย่อ เอียง หมุน
  root.add(holder);

  let cls = look?.cls ?? 0;
  let curLook = look ?? {};
  let arenaClass = -1;
  let m = null; // โมเดลที่พร้อมใช้ { model, mixer, base, bones, loco, guard, sockets }
  let loadToken = 0;
  let heldKind = null;
  let crownWins = 0;
  let guardOn = false;
  let gesture = null; // { type, t, dur, hold, hit, def, acts }
  let sitK = 0;
  let atTable = false;
  let lieK = 0;
  let airK = 0;
  let guardK = 0;
  let bottleTilt = null;
  let bottleSip = 0; // 0..1 ขวดชิดปากแค่ไหน // มุมเอียงขวดตอนดื่ม (เรเดียนรอบแกน x ของตัว) · null = ไม่ดื่ม
  let carryK = 1; // 1 = ถือแบบยกขึ้น (ยืน/เดิน) · 0 = มุมเดิมของ KayKit (ตอนตี/บล็อก)
  let helloK = 0;
  let glideK = 0; // 0 = หุบ · 1 = กางเต็ม (ค่อยๆ กาง/หุบ)
  let flyK = 0; // 0 = ไม่บิน · 1 = บินเต็มที่ (ปีกกระพือ ตัวตั้งตรงกว่าร่อน)
  let motionK = 0;
  let rod = null; // คันเบ็ดในมือขวาตอนตกปลา (แยกจากของที่ถือ · ปีกอยู่หลัง มือว่างอยู่แล้ว)
  let wingRig = null;
  let clean = null; // ท่าสะอาดจาก mixer (ดู saveClean)
  let squash = 0;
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
    clean = null; // กระดูกชุดใหม่ ต้องเก็บท่าสะอาดใหม่ (ถ้าค้างของโมเดลเก่า โมเดลใหม่จะไม่ถูกคืนท่า → หัวหมุนอีก)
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
    const loco = {};
    for (const [key, name] of Object.entries(LOCO)) {
      const s = splitClip(base, name);
      if (s) loco[key] = { lower: action(s.lower), upper: action(s.upper), w: key === 'idle' ? 1 : 0 };
    }
    const g = splitClip(base, 'Blocking');
    const guard = g ? action(g.upper) : null;
    m = {
      model, human, mixer, base, mats, sockets, loco, guard, action,
      bones: {
        head: bone('head'), chest: bone('chest'), spine: bone('spine'),
        armL: bone('upperarm.l'), armR: bone('upperarm.r'), foreL: bone('lowerarm.l'), foreR: bone('lowerarm.r'),
        handL: bone('hand.l'), handR: bone('hand.r'),
        thighL: bone('upperleg.l'), thighR: bone('upperleg.r'),
        shinL: bone('lowerleg.l'), shinR: bone('lowerleg.r'),
        footL: bone('foot.l'), footR: bone('foot.r'),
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
    return arenaClass < 0 ? curLook : { ...curLook, cls: arenaClass };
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

  function setArenaClass(kind) {
    const next = CLASS_WEAPONS.indexOf(kind);
    if (arenaClass === next) return;
    arenaClass = next;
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
    obj.userData.tilt = (CARRY_TILT[heldKind] ?? 0) * (m && socket === m.sockets.l ? -1 : 1);
    obj.rotation.z = obj.userData.tilt * carryK;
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
    squash = Math.max(squash, 0.35 + strength * 0.65);
  }

  // ---------- ทุกเฟรม ----------
  function update(dt, opts = {}) {
    const { speed = 0, seated = false, groove = null, air = null, lean = 0, rest = null, glide = false, fly = false } = opts;
    const spread = glide || fly;
    glideK = approach(glideK, spread ? 1 : 0, dt, spread ? 7 : 12); // กางช้ากว่าหุบนิดหน่อย
    flyK = approach(flyK, fly ? 1 : 0, dt, 6);
    // บิน: กระพือแรงตอนพุ่งขึ้น เบาลงตอนลอยนิ่ง/ร่อนลง
    const flap = flyK * (0.35 + 0.65 * Math.max(0, air ?? 0));
    wingRig?.update(glideK, clock, { lean, flap });
    sitK = approach(sitK, seated ? 1 : 0, dt, 9);
    if (Math.abs(sitK - (seated ? 1 : 0)) < 0.002) sitK = seated ? 1 : 0;
    if (!m) { // ยังโหลดไม่เสร็จ: ตัวกล่องทำงานเหมือนเดิม
      box.update(dt, opts);
      if (gesture && (gesture.t += dt) >= gesture.dur && !gesture.hold) gesture = null;
      return;
    }
    clock += dt;
    lieK = approach(lieK, rest === 'lie' ? 1 : 0, dt, 6);
    helloK = approach(helloK, rest === 'hello' ? 1 : 0, dt, 8);
    airK = approach(airK, air === null ? 0 : 1, dt, 14);
    guardK = approach(guardK, guardOn ? 1 : 0, dt, 16);
    squash *= Math.exp(-dt * 7);

    // น้ำหนักท่าพื้นฐาน (รวมกัน = 1): นอน → นั่ง → ลอย → ยืน/เดิน/วิ่ง
    const slide = gesture?.type === 'roll';
    const move = Math.min(speed, 1.8);
    const run = clamp01((move - 1) / 0.6);
    const going = clamp01(move * 2.5);
    const lieW = lieK;
    const sitW = sitK * (1 - lieW);
    const rest1 = 1 - lieW - sitW;
    const airW = airK * rest1;
    const groundW = rest1 - airW;
    const W = {
      lie: lieW,
      floor: rest === 'sit' ? sitW : 0,
      chair: rest === 'sit' ? 0 : sitW,
      air: airW,
      idle: groundW * (slide ? 1 : 1 - going),
      walk: slide ? 0 : groundW * going * (1 - run),
      run: slide ? 0 : groundW * going * run,
    };
    if (m.loco.walk) m.loco.walk.lower.timeScale = m.loco.walk.upper.timeScale = Math.max(0.6, move * 1.1);
    if (m.loco.run) m.loco.run.lower.timeScale = m.loco.run.upper.timeScale = Math.max(0.8, move / 1.6);

    // ท่าชั่วคราว: ค่อยๆ ผสมเข้า/ออก · ท่าค้าง (hold) อยู่เต็มจนกว่าจะสั่งท่าอื่น
    let g = 0;
    let full = false;
    if (gesture) {
      gesture.t += dt;
      const p = Math.min(gesture.t / gesture.dur, 1);
      const acts = gesture.acts;
      if (acts) {
        g = gesture.hold && p >= 1 ? 1 : ease(clamp01(Math.min(gesture.t / FADE_IN, (gesture.dur - gesture.t) / FADE_OUT)));
        if (hasStrike(heldKind, gesture.type)) g *= heldKind === 'bow' && gesture.type === 'chop' ? .36 : .55;
        full = Boolean(gesture.def.full);
        const time = clipTime(gesture, p, acts.duration);
        acts.upper.time = acts.lower.time = Math.min(time, acts.duration - 1e-3);
        acts.upper.setEffectiveWeight(g);
        acts.lower.setEffectiveWeight(full ? g : 0);
      }
      if (p >= 1 && !gesture.hold) stop();
    }
    const guardW = (1 - g) * guardK * (m.guard ? 1 : 0);
    m.guard?.setEffectiveWeight(guardW);
    for (const [key, act] of Object.entries(m.loco)) {
      const w = W[key] ?? 0;
      act.lower.setEffectiveWeight(w * (full ? 1 - g : 1));
      act.upper.setEffectiveWeight(w * (1 - g) * (1 - guardK));
    }
    restoreClean(); // ต้องคืนท่าก่อน mixer: mixer เขียนกระดูกเฉพาะตอนค่าเปลี่ยน ถ้าไม่คืน ท่าเสริมจะสะสมทับเฟรมก่อนจนหัวหมุน
    m.mixer.update(dt);
    saveClean();

    // ขยับทั้งตัวเอง: ชดเชยระดับนั่ง · ย่อตอนลงพื้น · เอียงเข้าโค้ง · เด้งตามเพลง
    const hipTarget = rest === 'sit' ? FLOOR_HIP : CHAIR_HIP;
    holder.position.set(0, (SEAT_HIP - hipTarget) * sitK - squash * 0.08, 0);
    holder.scale.set(1 + squash * 0.06, 1 - squash * 0.1, 1 + squash * 0.06);
    holder.rotation.set(0, 0, -lean * 0.18 * Math.min(1, move) * (1 - sitK));
    holder.rotation.x = 0.35 * glideK * (1 - 0.6 * flyK); // ร่อน = โน้มตัวไปข้างหน้าแบบนก · บิน = ตั้งตรงกว่า
    const dancing = groove !== null && !gesture && W.idle > 0.5;
    const occupied = gesture || dancing || opts.table || rest || spread || seated;
    motionK = approach(motionK, occupied ? 0 : 1 - guardK, dt, occupied ? 22 : 7);
    motionLayer(turnBone, m, cls, clock, W, lean, motionK);
    if (dancing) {
      const bounce = Math.abs(Math.sin(groove * Math.PI));
      const side = Math.sin(groove * Math.PI);
      holder.position.y += bounce * 0.07;
      holder.rotation.z += side * 0.08;
      holder.rotation.y = side * 0.25;
    }
    if (gesture?.type === 'dance') holder.rotation.y = Math.min(1, gesture.t / gesture.dur) * Math.PI * 2;

    // ท่าที่ไม่มีคลิป: หมุนกระดูกแขนทับท่าเดิม
    overlayGesture();
    overlayHello();
    if (opts.table) overlayTable(opts.table);
    if (glideK > 0.01 && !gesture) hands(_tL.set(0.72, 1.02, -0.12), _tR.set(-0.72, 1.02, -0.12), glideK); // กางแขนออกข้างตามปีก
    if (dancing) overlayGroove(groove);

    m.human.pose(Math.max(sitK, lieK));
    const glideSlide = gesture?.type === 'roll' ? slideAmount(gesture.t / gesture.dur) : 0;
    if (glideSlide > 0) poseSlide(glideSlide, gesture.t / gesture.dur);
    const gait = m.loco[run > .4 ? 'run' : 'walk']?.lower;
    const phase = gait ? gait.time / gait.getClip().duration * 2 * Math.PI : clock;
    const carrying = (!occupied && air === null) || glideSlide > 0;
    const walkPose = carrying ? carryPose(heldKind, phase, glideSlide ? 0 : going, glideSlide ? 0 : run, glideSlide) : null;
    const strike = walkPose ?? (gesture ? strikePose(heldKind, gesture) : null);

    if (strike) {
      const b = m.bones;
      placeGrip(b.armR,b.foreR,b.handR,m.sockets.r,strike.r,strikePoleR);
      if(strike.l) placeGrip(b.armL,b.foreL,b.handL,m.sockets.l,strike.l,strikePoleL);
      if (heldKind === 'bow' && gesture?.type === 'shoot') drawBow(strike.r);
      if (heldKind === 'bow' && gesture?.type === 'chop') {
        const strength = ease(clamp01(Math.min(gesture.t / .14, (gesture.dur - gesture.t) / .17)));
        hands(_tL.set(.52, .63, .58), null, strength);
      }
    }
    if ((!occupied || glideSlide > 0) && air === null) holder.position.y += m.human.lift();
    m.human.update(dt, clock, move, Math.max(sitK, lieK), lean, glideK > .1 || airK > .1);
    if (crown) {
      crownT += dt;
      crown.rotation.y = crownT * 0.9;
      crown.position.y = CROWN_Y + Math.sin(crownT * 2.4) * 0.04;
    }
    const swinging = guardOn || (gesture !== null && WEAPON_GESTURES.has(gesture.type));
    carryK = strike ? 1 : approach(carryK, swinging ? 0 : 1, dt, swinging ? 30 : 8); // เข้าท่าตีเร็ว (ไม่ให้ตีผิดมุม) · เก็บอาวุธกลับช้ากว่า
    m.model.getWorldQuaternion(_qBody);
    // มือต้องว่างไว้ถือไพ่ · คืนของเฉพาะตอนลุกจากโต๊ะ ไม่ยุ่งกับของที่คันเบ็ดซ่อนไว้
    if (opts.table || atTable) for (const o of held) o.visible = !opts.table;
    atTable = Boolean(opts.table);
    for (const o of held) {
      o.rotation.set(0,0,o.userData.tilt * carryK);
      const left = o.parent === m.sockets.l;
      const path = left ? strike?.l : strike?.r;
      if (path) {
        _want.fromArray(path, 3).normalize();
        orientGrip(o, _want, Boolean(walkPose));
      } else if (o.userData.tilt) {
        const dir = CARRY_DIR[heldKind] ?? CARRY_UPRIGHT;
        const aim = left ? [-dir[0], dir[1], dir[2]] : dir;
        if (o.name.startsWith('relic-')) alignRelic(o, _qBody, aim, carryK);
        else steadyItem(o, _qBody, aim, carryK);
      }
      if (o.name === 'relic-bow') updateString(o);
      animateItem(o, clock);
    }
    if (rod?.parent) { // ตั้งคันเบ็ดใหม่ทุกเฟรมจากมุมตั้งต้น (ไม่สะสมการหมุนของเฟรมก่อน)
      rod.rotation.set(0, 0, 0);
      steadyItem(rod, _qBody, ROD_DIR, 1);
    }
    if (bottle?.parent && bottleTilt !== null) { // ขวดตั้งตรงตอนยก → คว่ำคอขวดเข้าปากตอนดื่ม
      bottle.position.set(0, 0, 0); // เริ่มจากมือทุกเฟรม (ไม่สะสมการเลื่อนของเฟรมก่อน)
      bottle.updateWorldMatrix(true, false);
      _qFix.setFromAxisAngle(_up.set(1, 0, 0), bottleTilt);
      setWorldQuat(bottle, _qItem.copy(_qBody).multiply(_qFix));
      if (bottleSip > 0.001) { // เลื่อนขวดให้ปากขวดแตะปากตัวละครพอดี (ห่างจากมือแค่ไม่กี่ ซม.)
        m.model.localToWorld(_a.set(0.02, 1.43, 0.3)); // ปาก (แกนโมเดล ตอนเงยหน้า)
        bottle.getWorldScale(_b);
        _up.set(0, 1, 0).applyQuaternion(_qItem); // ทิศคอขวด (โลก)
        _a.addScaledVector(_up, -0.17 * _b.y);
        bottle.getWorldPosition(_b).lerp(_a, bottleSip);
        bottle.position.copy(bottle.parent.worldToLocal(_b));
      }
    }
    tickFlash(dt);
  }

  // จุดวางมือของท่าที่ไม่มีคลิป (แกนตัวละคร: +x = ซ้ายของตัว, +y = ขึ้น, +z = หน้า · หน่วยก่อนย่อ: อก ~0.94 คอ ~1.2 หัวใหญ่สูงถึง ~2.3)
  // ข้อศอกชี้ลง/ออกข้าง (pole) แขนจะได้ไม่บิดเข้าลำตัว
  const POLE_L = new THREE.Vector3(1, -1, -0.4);
  const POLE_R = new THREE.Vector3(-1, -1, -0.4);
  const _tL = new THREE.Vector3();
  const _tR = new THREE.Vector3();
  function hands(left, right, k) {
    const b = m.bones;
    if (left) reachHand(m.model, b.armL, b.foreL, b.handL, left, POLE_L, k);
    if (right) reachHand(m.model, b.armR, b.foreR, b.handR, right, POLE_R, k);
  }

  // โต๊ะไพ่: ก้มดูไพ่ในมือและจับขอบพัดไพ่ (จุดจับเป็นพิกัดโลก มาจาก tracks.js)
  function overlayTable({ hold, left, right }) {
    turnBone(m.model, m.bones.head, 0.22 * hold, 0, 0, 1);
    if (gesture || hold < 0.01) return;
    hands(m.model.worldToLocal(_tL.copy(left)), m.model.worldToLocal(_tR.copy(right)), hold);
  }

  function overlayGesture() {
    bottleTilt = null;
    if (arrow?.visible && (gesture?.type !== 'shoot' || heldKind !== 'bow')) arrow.visible = false; // ท่ายิงถูกตัดกลางทาง → อย่าทิ้งลูกค้างมือ
    if (!gesture || gesture.def.clip) return;
    const { model, bones: b } = m;
    const t = gesture.t;
    const k = ease(clamp01(Math.min(t / 0.15, (gesture.dur - t) / 0.2)));
    switch (gesture.type) {
      case 'shoot':
        overlayShoot();
        return;
      case 'drink':
        overlayDrink();
        return;
      case 'wave': // ยกมือขวาข้างหัว โบกซ้ายขวา
        hands(null, _tR.set(-0.75 + Math.sin(t * 12) * 0.14, 1.8, 0.2), k);
        break;
      case 'clap': { // สองมือยื่นไปหน้าอก ตบเข้าหากัน
        const c = Math.abs(Math.sin(t * 11));
        hands(_tL.set(0.05 + 0.22 * c, 1.02, 0.5), _tR.set(-0.05 - 0.22 * c, 1.02, 0.5), k);
        break;
      }
      case 'cry': // ก้มหน้า เอามือปิดตา
        turnBone(model, b.head, 0.3, 0, 0, k);
        hands(_tL.set(0.2, 1.45, 0.6), _tR.set(-0.2, 1.45, 0.6), k);
        break;
      case 'angry': { // กำหมัดลงข้างตัว ตัวสั่น
        const shake = Math.sin(t * 30) * 0.05;
        turnBone(model, b.spine, 0, 0, shake, k);
        hands(_tL.set(0.42, 0.78, 0.22), _tR.set(-0.42, 0.78, 0.22), k);
        break;
      }
      default:
        break;
    }
  }
  const edge = new THREE.Vector3(), face = new THREE.Vector3(), frame = new THREE.Matrix4();
  // แกน X ของโมเดลดาบคือแนวคม ให้คมนำทิศฟันและปลายดาบชี้ไปด้านหน้าในท่าถือ
  function orientGrip(item, aim, carrying) {
    if (heldKind === 'sword') {
      if (carrying || gesture?.type === 'jab') edge.set(.62, -.08, .84);
      else edge.set(1, -.28, .18);
      edge.addScaledVector(aim, -edge.dot(aim)).normalize();
      face.crossVectors(edge, aim);
      carryTarget.setFromRotationMatrix(frame.makeBasis(edge, aim, face));
    } else {
      const roll = STRIKE_ROLL[heldKind] ?? 0;
      carryTarget.setFromUnitVectors(gripAxis, aim).multiply(carryRoll.setFromAxisAngle(gripAxis, roll));
    }
    setWorldQuat(item, carryTarget.premultiply(_qBody));
  }

  const kneeDir = new THREE.Vector3(0, .05, 1);
  const leadFoot = new THREE.Vector3(), trailFoot = new THREE.Vector3();
  function poseSlide(weight, progress) {
    const { model, bones: b } = m;
    const drop = .15 * weight;
    holder.position.y -= drop;
    turnBone(model, b.spine, .26 * weight, -.12 * weight, .10 * weight, 1);
    turnBone(model, b.head, -.13 * weight, .10 * weight, 0, 1);
    const floor = .066 + drop / MODEL_SCALE;
    const recover = ease(clamp01((progress - .55) / .45));
    leadFoot.set(-.20, floor, .39 - .12 * recover);
    trailFoot.set(.23, floor + .035, -.25 + .22 * recover);
    reachHand(model, b.thighR, b.shinR, b.footR, leadFoot, kneeDir, weight);
    reachHand(model, b.thighL, b.shinL, b.footL, trailFoot, kneeDir, weight);
  }

  const wrist = new THREE.Vector3(), offset = new THREE.Vector3(), axis = new THREE.Vector3();
  const bowPole = new THREE.Vector3(-1, -.25, 0);
  const strikePoleR = new THREE.Vector3(-.15, -1, -.1);
  const strikePoleL = new THREE.Vector3(.15, -1, -.1);
  const POLE_DRAW = new THREE.Vector3(1, .2, -1);

  // ให้ด้ามพาดผ่านฝ่ามือและเว้นปลายด้ามจากปลอกแขน
  function placeGrip(upper, fore, hand, socket, path, pole) {
    if (!upper || !fore || !hand?.parent || !socket) return;
    axis.fromArray(path, 3).normalize();
    const joint = hand.parent;
    joint.getWorldPosition(_a);
    socket.getWorldPosition(_b);
    const length = _a.distanceTo(_b) / m.model.getWorldScale(_want).x;
    if (heldKind === 'bow') offset.set(.79, .1, 1);
    else offset.set(Math.sign(pole.x) * .88, .24, 1);
    offset.addScaledVector(axis, -axis.dot(offset)).normalize().multiplyScalar(length);
    wrist.fromArray(path).sub(offset);
    reachHand(m.model, upper, fore, joint, wrist, heldKind === 'bow' ? bowPole : pole, 1);
    joint.getWorldPosition(_a);
    socket.getWorldPosition(_b);
    offset.transformDirection(m.model.matrixWorld).multiplyScalar(_a.distanceTo(_b));
    aimBone(joint, _a, _b, wrist.copy(_a).add(offset));
  }

  function drawBow(path) {
    const b = m.bones;
    const hit = gesture.dur * (gesture.hit ?? .42);
    const draw = Math.min(1, gesture.t / hit);
    const release = Math.max(0, gesture.t - hit);
    const strength = ease(Math.min(1, draw * 2.5, (gesture.dur - gesture.t) / .15));
    _tL.set(path[0] + .12 + Math.min(.58, release * 3), 1.04, .72 - .092 * draw);
    reachHand(m.model, b.armL, b.foreL, m.sockets.l, _tL, POLE_DRAW, strength);
    placeArrow(release === 0 && draw > .43 ? 1 : 0);
  }

  function overlayShoot() {
    const { model, bones: b } = m;
    const p = clamp01(gesture.t / gesture.dur);
    const hp = gesture.hit ?? 0.45;
    const raise = ease(clamp01(p / (hp * 0.45)));
    const k=raise*ease(clamp01((gesture.dur-gesture.t)/.22));
    turnBone(model,b.spine,0,.3*k,0,1);
    turnBone(model,b.head,0,-.3*k,0,1);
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
      const hit=gesture.dur*(gesture.hit??.42);
      const weight=ease(clamp01(gesture.t/(hit*.45)))*clamp01(1-(gesture.t-hit)/.055);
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

  // ดื่มยา (มือซ้าย): ยกขวดขึ้นหน้าอก → ถึงปาก เงยหน้า กระดกขวด กลืนเป็นจังหวะ น้ำยาพร่องลงจริง → ลดขวด ถอนหายใจ
  // แขนตัวละครสั้น (หัวโต) ถึงปากไม่ได้จริง → ยกขวดไว้หน้าปากแล้วเอาคอขวดชี้เข้าปากแทน
  function overlayDrink() {
    const { model, bones: b } = m;
    const p = clamp01(gesture.t / gesture.dur);
    const lift = ease(clamp01(p / 0.16));
    const sip = ease(clamp01((p - 0.12) / 0.14)) * (1 - ease(clamp01((p - 0.78) / 0.12)));
    const done = ease(clamp01((p - 0.86) / 0.14));
    const gulp = Math.max(0, Math.sin(Math.PI * 2 * clamp01((p - 0.3) / 0.45) * 3)) * sip; // กลืน 3 อึก
    turnBone(model, b.head, -0.55 * sip + 0.08 * gulp, 0, 0, 1);
    turnBone(model, b.spine, -0.12 * sip + 0.06 * Math.sin(Math.PI * clamp01((p - 0.8) / 0.2)), 0, 0, 1); // เงย แล้วถอนหายใจโล่ง
    _tL.set(0.18 - 0.1 * sip, 1.02 + 0.5 * sip + 0.03 * gulp, 0.38);
    hands(_tL, null, lift * (1 - done));
    bottleTilt = -1.75 * sip - 0.15 * gulp; // คอขวดเอียงเกือบแนวนอนชี้เข้าปาก (แขนสั้นยกขวดเหนือหัวไม่ได้)
    bottleSip = sip;
    if (!bottle) return;
    const liquid = bottle.children[1]; // น้ำยาลดลงตามอึกที่กลืน (ก้นขวดอยู่ที่เดิม)
    const left = 1 - 0.85 * clamp01((p - 0.3) / 0.45);
    liquid.scale.y = left;
    liquid.position.y = -0.075 + 0.06 * left;
  }

  function overlayHello() { // โบกมือทักทายค้างไว้: ยกมือขวาข้างหัว โบกช้ากว่าอีโมตโบกมือนิดหน่อย
    if (helloK < 0.01) return;
    hands(null, _tR.set(-0.75 + Math.sin(clock * 9) * 0.14, 1.8, 0.2), helloK);
  }
  // ท่าสะอาดจาก mixer ของกระดูกที่ท่าเสริม (IK/turnBone) แตะ · เก็บหลัง mixer.update แล้วคืนก่อนเฟรมถัดไป
  // เหตุผล: PropertyMixer ของ three เขียนค่าลงกระดูกเฉพาะเมื่อค่าที่ผสมได้ต่างจากเฟรมก่อน
  // ตอนยืนนิ่งค่ามักเท่าเดิม → กระดูกค้างค่าที่ท่าเสริมหมุนไว้ แล้วโดนหมุนซ้ำทุกเฟรม (บั๊กหัวหมุนตอนไหว้ 11-28)
  function saveClean() {
    const list = [...Object.values(m.bones), m.bones.handR?.parent, m.bones.handL?.parent].filter(Boolean);
    clean ??= list.map((b) => ({ b, q: b.quaternion.clone() }));
    for (const c of clean) c.q.copy(c.b.quaternion);
  }
  function restoreClean() {
    if (clean) for (const c of clean) c.b.quaternion.copy(c.q);
  }
  function overlayGroove(groove) { // ยกมือโยกตามบีต
    const bounce = Math.abs(Math.sin(groove * Math.PI));
    hands(_tL.set(0.5, 1.2 + bounce * 0.25, 0.3), _tR.set(-0.5, 1.2 + bounce * 0.25, 0.3), 1);
  }

  return {
    root,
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
    debugModel: () => m, // ใช้ตอนทดสอบท่าในเบราว์เซอร์เท่านั้น
  };
}
