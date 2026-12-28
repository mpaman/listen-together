import { isMelee, strikeTime } from './lounge-strike.js';
import { createPoser, clamp, P, smooth } from './lounge-motion-pose.js';
import { createRestMotion } from './lounge-motion-rest.js';
import { createBody, strikeType } from './lounge-motion-body.js';
import { EMOTES } from './lounge-motion-emote.js';
import { createClear } from './lounge-motion-clear.js';
// ตัวละคร 3D ของเว็บ: ร่าง ชุด ผม มาจาก people.js ไฟล์นี้คุมท่า ของในมือ มงกุฎ ปีก และเอฟเฟกต์โดนตี
// - ระหว่างโหลดครั้งแรกยังไม่แสดงอะไร โหลดไม่ได้ค่อยใช้ตัวกล่อง คนในห้องจะไม่หายวับ
// - ทุกท่าคำนวณใน lounge-motion-body.js แล้ววางลงกระดูกด้วย IK ไม่มีคลิปในไฟล์
import * as THREE from 'three';
import { createPerson } from './people.js';
import { FITS, LONG_FITS } from './people-catalog.js';
import { CLASS_WEAPONS, classWeapon } from './people-arms.js';
import { buildBottle, buildCrown, crownTier, createAvatar as createBoxAvatar } from './lounge-avatar.js';
import { isWing } from './lounge-glide.js';
import { buildWardrobeWingRig } from './lounge-wardrobe-wings.js';
import { equippedWing } from './wing-options.js';
import { arenaCostume } from './arena-outfit.js';
import { buildRod } from './lounge-pond.js';
import { animateItem, buildItem } from './lounge-items.js';

const MODEL_SCALE = 0.72; // ร่างสูงราว 2.2 หน่วย ย่อให้พอดีป้ายชื่อ ที่นั่ง และระยะตีเดิม
const CROWN_Y = .84; // เหนือกระดูกหัว (หน่วยของโมเดลก่อนย่อ)

// ความยาวท่าเริ่มต้น (วินาที) ใช้เมื่อผู้เรียกไม่ส่งมา · ท่าอาวุธ server ส่งความยาวตาม windup มาเสมอ
const GESTURE_SEC = { jump: 0.8, punch: 0.5, wave: 1.6, dance: 3.2, clap: 1.4, hit: 0.8, laugh: 1.6, love: 1.8, party: 2.1, cry: 1.6, angry: 1.4, jab: 0.3, slash: 0.45, stab: 0.5, slam: 1, shoot: 0.6, cast: 0.75, slice: 0.45, chop: 0.55, dslice: 0.4, dchop: 0.5, hslice: 0.7, spinslam: 1, kick: 0.5, punchb: 0.4, drink: 1.4, flinch: 0.25, roll: 0.5, dash: 0.3, finisher: 1.2, ko: 1.1 };
const PLAIN = new Set(['shoot', 'cast', 'drink', 'flinch', 'roll', 'dash', 'jump', 'wave', 'clap', 'cry', 'angry']);
// สีหน้าตามท่า · นอกนั้นใช้หน้าที่ผู้เล่นเลือก
const GESTURE_MOOD = { dance: 'joy', laugh: 'joy', party: 'joy', love: 'love', cry: 'sad', angry: 'angry', hit: 'hurt', flinch: 'hurt', ko: 'ko', finisher: 'fight' };
const FISTS = new Set(['punch', 'punchb', 'kick', 'jab', 'angry']); // ท่ามือเปล่าที่กำหมัด

// ตัวกล่องสำรอง ใช้เฉพาะตอนโหลดโมเดลไม่ได้
const boxLook = (look) => ({ body: 1 + ((look?.fit ?? 0) % 10), skin: (look?.skin ?? 0) % 6, face: 0, hat: 0, back: 0, outfit: 0, cls: 0 });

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

const _qParent = new THREE.Quaternion();
const _pivot = new THREE.Vector3();
const _step = new THREE.Vector3();

const BELLY_FIRST = new THREE.Quaternion(0, 1, 0, 0);
export function createAvatar(look) {
  const root = new THREE.Group(); // lounge.js ตั้งตำแหน่ง/ทิศของตัวนี้
  const box = createBoxAvatar(boxLook(look)); // ตัวกล่องระหว่างรอโหลด
  root.add(box.root);
  const holder = new THREE.Group(); // ขยับเอง: ลดตัวตอนนั่ง เด้ง ย่อ เอียง หมุน
  root.add(holder);

  let curLook = look ?? {};
  let arenaClass = -1;
  let arenaTint = 0; // สีชุดตอนประลอง ใช้แยกฝั่งเมื่ออาชีพซ้ำ
  let m = null; // ตัวที่พร้อมใช้ { person, model, poser, sockets, bones }
  let gone = false;
  let heldKind = null;
  let crownWins = 0;
  let guardOn = false;
  let gesture = null; // { type, t, dur, hold, hit, def, acts }
  const restMotion = createRestMotion();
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

  const person = createPerson();
  const poser = createPoser(person.root); // อ่านท่าตั้งต้นก่อนอะไรมาหมุนกระดูก
  poser.capture();
  person.root.scale.setScalar(MODEL_SCALE);
  person.root.position.y = person.ground(MODEL_SCALE);
  holder.add(person.root);
  holder.visible = box.root.visible = false;

  function ready() {
    const { bones } = person.rig;
    m = { person, model: person.root, poser, bones, sockets: { r: bones.handslotr, l: bones.handslotl } };
    m.clear = createClear(bones, person.root);
    m.model.updateWorldMatrix(true, true);
    m.wingBind = bones.chest.matrixWorld.clone().invert().multiply(m.model.matrixWorld);
    box.root.visible = false;
    holder.visible = true;
    syncWings();
    setHeld(heldKind);
    setCrown(crownWins);
  }
  let wearing = '';
  function refreshLook() {
    const arena = arenaClass < 0 ? {} : arenaCostume(CLASS_WEAPONS[arenaClass], arenaTint);
    const key = JSON.stringify([curLook, arena]);
    if (key === wearing) return;
    wearing = key;
    box.setLook(boxLook(curLook));
    if (m) syncWings();
    person.dress(curLook, arena).then((done) => { if (done && !m && !gone) ready(); }).catch((err) => {
      if (wearing === key) wearing = '';
      console.warn('โหลดตัวละครไม่ได้ ใช้ตัวกล่องแทน', err);
      if (!m) box.root.visible = true;
    });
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

  // ---------- ของในมือ ----------
  let held = []; // ของที่ติดมืออยู่ตอนนี้ (ไว้ถอดออก)
  function attach(socket, obj) {
    obj.visible = !atTable;
    socket.add(obj);
    held.push(obj);
  }
  // ขว้างอาวุธออกไปแล้ว มือว่างจนกว่าจะวนกลับ
  const stow = (on) => held.forEach((o) => { o.visible = !on; });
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
  refreshLook();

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
    if (!m || !heldKind || heldKind === 'fists' || isWing(heldKind)) return; // ปีกไม่ได้ถือในมือ (ใส่หลังใน syncWings)
    const relic = classWeapon(heldKind);
    if (relic) {
      attach(m.sockets.r, relic);
      if (heldKind === 'dagger') attach(m.sockets.l, classWeapon(heldKind));
      return;
    }
    const item = buildItem(heldKind); // ทำมาให้ด้ามอยู่ที่ 0 ชี้ขึ้น +y
    item.scale.setScalar(1 / MODEL_SCALE);
    attach(m.sockets.r, item);
    if (item.userData.dual) {
      const left = buildItem(heldKind);
      left.scale.setScalar(1 / MODEL_SCALE);
      attach(m.sockets.l, left);
    }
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
  const emptyHand = () => !heldKind || heldKind === 'fists' || isWing(heldKind);
  const knows = (type) => type in EMOTES || PLAIN.has(type) || strikeType(heldKind, type);
  // sec = ความยาวท่า · hitAt = วินาทีที่โดนจริง · hold = จบแล้วค้างท่าสุดท้าย (ล้มน็อก)
  function play(type, { sec, hitAt, hold = false } = {}) {
    box.play(type, { sec, hitAt, hold });
    if (!knows(type)) return;
    const dur = sec ?? GESTURE_SEC[type === 'punch' ? strikeType(heldKind, type) ?? type : type] ?? 1;
    gesture = { type, t: 0, dur, hold, hit: hitAt !== undefined ? Math.min(0.85, hitAt / dur) : null };
    setBottle(type === 'drink');
  }
  function stop() {
    box.stop();
    gesture = null;
    setBottle(false);
  }

  function flash() {
    box.flash();
    flashT = 0.12;
    for (const mat of person.mats()) mat.emissive.setHex(0xffffff);
  }
  function tickFlash(dt) {
    if (flashT <= 0) return;
    flashT -= dt;
    if (flashT <= 0) for (const mat of person.mats()) mat.emissive.setHex(0x000000);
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
  function stepGesture(dt) {
    if (!gesture) return;
    gesture.t += dt;
    if (gesture.t < gesture.dur) return;
    if (gesture.hold) gesture.t = Math.max(gesture.t, gesture.dur);
    else stop();
  }
  // กำมือเมื่อมีด้ามอยู่ในมือจริง หรือออกหมัด
  function closeHands(pose, stowed) {
    const fist = gesture && FISTS.has(gesture.type) && !strikeType(heldKind, gesture.type);
    const holding = held.some((o) => o.visible);
    const left = fist || Boolean(bottle?.parent) || (holding && (pose[P.twin] > .5 || held.some((o) => o.visible && o.parent === m.sockets.l)));
    person.setGrip(left, fist || Boolean(rod?.parent) || (holding && !stowed && held.some((o) => o.visible && o.parent === m.sockets.r)));
  }
  function moodNow(rest) {
    if (gesture) return GESTURE_MOOD[gesture.type] ?? (strikeType(heldKind, gesture.type) || FISTS.has(gesture.type) ? 'fight' : null);
    if (guardOn) return 'fight';
    return rest === 'lie' && lieK > .8 ? 'sleep' : null;
  }

  function update(dt, opts = {}) {
    const { speed = 0, seated = false, groove = null, air = null, lean = 0, rest = null, glide = false, fly = false, swim = null, table = null, ladder = null } = opts;
    ({ sitK, lieK } = restMotion(dt, seated, rest === 'lie'));
    if (!m) { // ยังโหลดไม่เสร็จ: ตัวกล่องทำงานเหมือนเดิม
      box.update(dt, opts);
      if (gesture && (gesture.t += dt) >= gesture.dur && !gesture.hold) gesture = null;
      return;
    }
    clock += dt;
    stepGesture(dt);
    const hand = isWing(heldKind) || heldKind === 'fists' ? null : heldKind;
    const kind = isMelee(hand) ? hand : null;
    // เก็บก่อนเริ่มยกมือ ไม่เช่นนั้นตัวกันอาวุธทะลุหัวจะผลักข้อมือระหว่างทาง
    const busy = Boolean(table) || Boolean(ladder) || swim !== null;
    const striking = gesture && strikeType(kind, gesture.type);
    const stowed = busy || Boolean(kind && !striking && !guardOn && (sitK > 0 || lieK > 0));
    const outfit = FITS[curLook.fit];
    const fit = arenaClass < 0 ? (outfit?.cut ?? outfit?.id) : CLASS_WEAPONS[arenaClass];
    const pose = body.step(dt, {
      ladder, speed, lean, air, rest, glide, fly, groove, table, seated, swim, sitK, lieK, gesture,
      seat: opts.seat, seatHeight: opts.seatHeight, guard: guardOn, fishing: Boolean(rod?.parent),
      longHem: LONG_FITS.includes(fit), fullSkirt: fit === 'staff' || (fit === 'gown' && curLook.sex === 1),
      // ซ่อนชิ้นอาวุธได้ แต่ต้องผสมแขนจากท่าถือจริงจนถึงตัก
      local: readHeading(dt), wing: wingRig?.id ?? null, kind: busy ? null : kind,
      item: hand && !kind && !stowed ? { aim: ITEM_AIM[hand] ?? UPRIGHT, both: hand === 'shield' } : null,
    });
    m.poser.apply(pose);
    placeBody(groove);
    if (table) overlayTable(table);
    // ปรับแขนให้พ้นอาวุธก่อนคำนวณข้อครึ่งมุม ปลอกแขนจะได้ตามศอกของเฟรมนี้
    placeHeld(pose, stowed);
    if (kind && !stowed) m.clear(pose, held.map((o) => [o, o.parent === m.sockets.l ? 'l' : 'r']), () => { m.poser.apply(pose); holder.updateMatrixWorld(true); placeHeld(pose, stowed); });
    person.setMood(moodNow(rest));
    person.update(dt, {
      speed: Math.min(speed, 1.8) + body.flight.state.on * .8, lean, time: clock,
      air: swim === null && !fly && !glide ? air : null, seat: body.seatKind(), sitK, lieK,
      flat: Math.max(sitK, lieK, swim === null ? 0 : .7),
    });
    // ในตู้เปิดปีกให้ดูได้โดยไม่ต้องให้ตัวละครลอยหรือเริ่มท่าบิน
    if (wingRig) wingRig.mount.visible = !opts.celebrating;
    if (opts.previewWings) wingRig?.update(1, clock);
    else wingRig?.update(body.flight.state.open, clock, { flight: body.flight.state, lying: lieK });
    if (crown) {
      crownT += dt;
      crown.rotation.y = crownT * 0.9;
      crown.position.y = CROWN_Y + Math.sin(crownT * 2.4) * 0.04;
    }
    closeHands(pose, stowed);
    if (rod?.parent) rod.quaternion.copy(m.poser.grips.r.turn);
    tipBottle();
    placeBottle();
    tickFlash(dt);
  }

  // หมุนทั้งตัวรอบสะโพก (หรืออกตอนอยู่ในน้ำ) เท้าจึงไม่กวาดเป็นวงรอบพื้น
  function placeBody(groove) {
    const { y, pitch, roll, yaw, pivot } = body.move;
    holder.rotation.set(pitch, yaw, roll, 'YXZ');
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
      // มีดโค้ง: ท้องมีดคือด้านคม ให้นำทางฟัน ปลายจึงเชิดขึ้นตอนถือ ไม่งุ้มลงเหมือนกรงเล็บ
      if (o.name === 'relic-dagger') o.quaternion.multiply(BELLY_FIRST);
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

  // คืนของที่สร้างเฉพาะตัวนี้ · รูปทรงชุดและอาวุธใช้ร่วมกันทุกคน (cache ใน people-pack.js) ห้ามคืน
  function dispose() {
    gone = true; // โมเดลที่ยังโหลดค้างอยู่ต้องไม่ถูกประกอบต่อ
    wingRig?.dispose();
    wingRig = null;
    person.dispose();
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
    stow,
    guarding: () => guardOn,
    // ตำแหน่งมือขวา (ที่ถืออาวุธ) ในฉาก ไว้วางเอฟเฟกต์ที่อาวุธ · โมเดลยังโหลดไม่เสร็จ = false (ให้คนเรียกใช้ตำแหน่งอกแทน)
    handPos: (out) => Boolean(m?.sockets.r && m.sockets.r.getWorldPosition(out)),
    // ตัวอาวุธในมือ (side = 'r' | 'l') ให้รอยฟันลากตามปลายจริง · ยังโหลดไม่เสร็จ = null
    weapon: (side = 'r') => m?.sockets[side]?.children.find((o) => o.name.startsWith('relic-')) ?? null,
    setCrown,
    held: () => heldKind,
    wing: () => equippedWing(curLook),
    setRod,
    isBusy: () => gesture !== null,
    gesture: () => gesture?.type ?? null,
    sitAmount: () => sitK * (1 - lieK),
    land,
    flash,
    // แรงกระแทกตอนกันติด ให้แขนยุบแล้วดันคืน
    brace: (strength) => body.bump(strength),
    debugPerson: person,
    debugModel: () => m, // ใช้ตอนทดสอบท่าในเบราว์เซอร์เท่านั้น
  };
}
