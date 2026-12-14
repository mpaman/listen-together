import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ink = 0x17182d;

const gold = 0xabc4cf;

// รวมชิ้นสีต่างกันบนกระดูกเดียวกัน เพื่อให้วาดเพิ่มเพียงครั้งเดียวต่อกระดูก
function sculpt() {
  const parts = [];
  function add(shape, color, xyz, scale, rotation = [0, 0, 0]) {
    const geo = shape.toNonIndexed();
    geo.scale(...scale);
    geo.rotateX(rotation[0]);
    geo.rotateY(rotation[1]);
    geo.rotateZ(rotation[2]);
    geo.translate(...xyz);
    const rgb = new THREE.Color(color);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geo);
  }
  return {
    tube: (...args) => add(new THREE.CylinderGeometry(1, .87, 1, 12), ...args),
    ball: (...args) => add(new THREE.SphereGeometry(1, 16, 12), ...args),
    tuft: (...args) => add(new THREE.ConeGeometry(1, 1, 6), ...args),
    bar: (...args) => add(new THREE.BoxGeometry(), ...args),
    finish() {
      return new THREE.Mesh(mergeGeometries(parts), new THREE.MeshToonMaterial({ vertexColors: true }));
    },
  };
}

function face(style) {
  const hair = style.hair;
  const head = sculpt();
  head.ball(0xffceb1, [0, .39, .03], [.42, .43, .4]);
  head.ball(ink, [0, .55, -.09], [.48, .49, .45]);
  head.ball(hair, [0, .71, .02], [.49, .35, .43]);
  for (const side of [-1, 1]) {
    const x = side * .164;
    head.ball(0xfff8ef, [x, .35, .39], [.107, .103, .035]);
    head.ball(ink, [x, .35, .416], [.068, .102, .022]);
    head.ball(style.iris, [x, .323, .432], [.047, .064, .012]);
    head.ball(0xffffff, [x - .018, .377, .446], [.021, .021, .009]);
    head.bar(ink, [x, .445, .429], [.225, .032, .024], [0, 0, side * .17]);
    head.tuft(ink, [side * .39, .46, .24], [.117, .68, .145], [3, 0, side * .15]);
    for (let i = 0; i < 4; i++) {
      head.tuft(i % 2 ? ink : hair, [side * .37, .79 - i * .15, -.18],
        [.175, .51, .19], [-.62, 0, -side * (.95 + i * .39)]);
    }
  }
  head.bar(0x8a4046, [0, .158, .37], [.09, .012, .015]);
  for (let i = -2; i <= 2; i++) {
    head.tuft(style === styles.kuro && i === -1 ? 0x9b2142 : hair, [i * .142, .667, .39 - .02 * i * i],
      [.16, i === 0 ? .64 : .45, .115], [2.93, 0, -.28 + i * .13]);
  }
  head.tuft(hair, [.08, .99, -.1], [.13, .36, .12], [-.45, 0, -.8]);
  if (style === styles.volt) {
    head.ball(ink, [0, .16, .22], [.405, .23, .242]);
    head.bar(style.trim, [0, .183, .465], [.29, .026, .014]);
  }
  return head.finish();
}

export function blade(side, classic = false) {
  const sword = sculpt();
  const colors = classic ? [0x73e5ff, 0xff5369] : [0x626581, 0x93ffff];
  const edge = colors[side > 0 ? 1 : 0];
  sword.bar(ink, [0, 0, 0], [.068, .38, .068]);
  sword.bar(classic ? 0xffbf63 : gold, [0, .17, 0], [.3, .048, .085]);
  sword.bar(classic ? ink : (side > 0 ? 0xdaf6ff : 0x141323), [0, .68, 0], [.115, 1, .042]);
  sword.bar(edge, [.048, .68, 0], [.03, 1, .049]);
  sword.tuft(edge, [0, 1.25, 0], [.067, .16, .029]);
  sword.bar(edge, [0, .17, .048], [.083, .083, .03], [0, 0, .785]);
  const mesh = sword.finish();
  mesh.rotation.set(.93, 0, -side * (classic ? .36 : .56));
  return mesh;
}

const styles = {
  kuro: { classic: true, hair: 0x252742, iris: 0xe12c4a },
  bastion: { suit: 0x364355, trim: 0xf1b75d, hair: 0x822f24, iris: 0xe6a239 },
  volt: { suit: 0x212047, trim: 0x51f5ec, hair: 0x5541aa, iris: 0x39dedc },
};

export function previewStyle(name) {
  return Object.hasOwn(styles, name) ? styles[name] : null;
}

function torso(style) {
  const { suit, trim } = style;
  const heavy = style === styles.bastion;
  const ninja = style === styles.volt;
  const body = sculpt();
  body.tube(suit, [0, -.11, 0], [heavy ? .32 : .245, .59, .153]);
  body.tube(ink, [0, .17, 0], [.161, .14, .136]);
  body.tube(trim, [0, .23, 0], [.165, .015, .14]);
  body.tube(ink, [0, -.32, 0], [.228, .073, .153]);
  body.bar(trim, [0, -.32, .155], [.091, .055, .016]);
  for (const side of [-1, 1]) {
    body.bar(trim, [side * .066, -.09, .146], [.012, .44, .012], [0, 0, -side * .14]);
    body.bar(suit, [side * .105, .137, .122], [.058, .2, .028], [0, 0, -side * .45]);
    body.bar(trim, [side * .107, .139, .14], [.012, .2, .01], [0, 0, -side * .45]);
    if (heavy) {
      body.ball(0x58647a, [side * .135, .053, .095], [.164, .134, .118]);
      for (let i = 0; i < 3; i++) {
        body.bar(trim, [side * .097, -.069 - i * .064, .161], [.2, .017, .02], [0, 0, side * .22]);
      }
    }
  }
  body.bar(ink, [0, .02, .168], [.48, .054, .017], [0, 0, -.52]);
  body.bar(trim, [-.054, .052, .184], [.088, .088, .025], [0, 0, Math.PI / 4]);
  body.bar(suit, [-.054, .052, .2], [.049, .049, .01], [0, 0, Math.PI / 4]);
  if (ninja) {
    body.tube(0x5742ae, [0, .206, 0], [.194, .137, .153]);
    body.bar(trim, [.18, -.12, -.31], [.082, .81, .028], [.57, 0, .41]);
  }
  return body.finish();
}

function limb(style, length, radius, joint) {
  const part = sculpt();
  const armor = style === styles.bastion;
  part.tube(style.suit, [0, length / 2, 0], [radius, length + .036, radius]);
  part.ball(style.suit, [0, 0, 0], [radius, radius, radius]);
  if (joint === 'arm' && armor) {
    part.ball(0x566781, [0, .04, 0], [.175, .159, .181]);
    part.tube(style.trim, [0, .105, 0], [.17, .026, .17]);
  }
  if (joint === 'boot' || joint === 'sleeve') {
    const r = radius * 1.09;
    part.tube(ink, [0, length * .67, 0], [r, length * .69, r]);
    part.tube(style.trim, [0, length * .91, 0], [r * 1.04, .023, r * 1.04]);
    if (armor) part.tube(0x596984, [0, length * .58, 0], [r * 1.2, length * .47, r * 1.2]);
  }
  return part.finish();
}

function tails(style) {
  const cloth = sculpt();
  const length = style === styles.bastion ? .68 : .93;
  for (const side of [-1, 1]) {
    const angle = [0, side * .55, side * .136];
    cloth.bar(style.suit, [side * .16, -length / 2, -.025], [.31, length, .04], angle);
    cloth.bar(style.trim, [side * .28, -length / 2, .059], [.019, length, .044], angle);
    cloth.bar(style.trim, [side * .22, -length + .035, -.025], [.311, .017, .043], angle);
  }
  const mesh = cloth.finish();
  mesh.position.set(0, -.32, -.15);
  return mesh;
}

function classicKuro({ model, bones, sockets }) {
  model.getObjectByName('Rogue_Head').visible = false;
  model.traverse(part => {
    if (part.isSkinnedMesh) part.material.color.set(0x534c74);
  });
  const coat = model.getObjectByName('Rogue_Body').material;
  coat.map = null;
  coat.color.set(0x29263e);
  const head = face(styles.kuro);
  head.name = 'Kuro';
  bones.head.add(head);

  const cloth = sculpt();
  const red = 0xe12c4a;
  cloth.ball(red, [0, .18, 0], [.4, .132, .34]);
  cloth.ball(0x9b153c, [0, .105, .035], [.357, .094, .327]);
  cloth.bar(0xffbf63, [.21, .155, .287], [.115, .115, .036], [0, .5, .78]);
  for (const side of [-1, 1]) {
    cloth.bar(ink, [side * .17, -.39, -.33], [.34, 1.06, .067], [.29, 0, side * .13]);
    cloth.bar(red, [side * .17, -.85, -.473], [.33, .045, .075], [.29, 0, side * .13]);
  }
  cloth.bar(red, [-.19, -.22, -.46], [.17, .94, .045], [.41, 0, -.38]);
  cloth.bar(0xffbf63, [0, -.19, -.423], [.19, .19, .03], [.28, 0, .785]);
  bones.chest.add(cloth.finish());
  const chest = bones.chest;
  const pair = [1, -1].map(side => {
    const sword = blade(-side, true);
    sword.name = side > 0 ? 'KuroLeft' : 'KuroRight';
    chest.add(sword);
    return {
      sword, side, hand: side > 0 ? sockets.l : sockets.r,
      target: new THREE.Vector3(),
      back: new THREE.Vector3(side * .39, .235, -.57 + side * .045),
    };
  });
  let stowed = false;
  let progress = 0;
  let direction = 0;
  const up = new THREE.Vector3();
  const edge = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const correction = new THREE.Quaternion();
  const origin = new THREE.Vector3();

  function clearGround(sword) {
    // คำนวณจากความยาวรวมปลายดาบในพิกัดอก จึงชดเชยการเอียงตัวได้โดยไม่ต้อง raycast
    const height = edge.subVectors(sword.position, origin).dot(up);
    const limit = THREE.MathUtils.clamp((.045 - height) / 1.41, -.99, .99);
    edge.set(0, 1, 0).applyQuaternion(sword.quaternion);
    const slope = edge.dot(up);
    if (slope >= limit + .06) return;
    const gap = limit - slope;
    const lift = gap >= .06 ? gap : (gap + .06) ** 2 / .24;
    pivot.crossVectors(edge, up).normalize();
    const angle = Math.asin(Math.min(1, slope + lift)) - Math.asin(Math.max(-1, slope));
    sword.quaternion.premultiply(correction.setFromAxisAngle(pivot, angle));
  }
  const wrist = new THREE.Vector3();
  const nod = new THREE.Quaternion();
  const axis = new THREE.Vector3(1, 0, 0);
  const smooth = THREE.MathUtils.smoothstep;

  return (visible, speed, seated, air, motion) => {
    const { dt, phase, hands, carryPole, free, clock } = motion;
    if (air === null) stowed = speed > (stowed ? 1.12 : 1.3);
    // เก็บและชักใช้เส้นทางเดียวกัน กลับทิศระหว่างทางได้โดยไม่รีเซ็ตท่า
    direction = THREE.MathUtils.damp(direction, stowed ? 1 : -1, 32, dt);
    progress = THREE.MathUtils.clamp(progress + direction * dt / .56, 0, 1);
    if (progress === 0 || progress === 1) direction = 0;
    const reach = smooth(progress, 0, .72);
    const settle = smooth(progress, .36, .72);
    const release = smooth(progress, .69, 1);
    const arc = Math.sin(reach * Math.PI);
    const moving = Math.min(speed, 1);
    const idle = (1 - moving) * free;
    const breath = Math.sin(clock * 2.15) * idle;
    const shift = Math.sin(clock * 1.13) * idle;
    const beat = (phase - .19) * Math.PI * 2;
    const swing = Math.sin(beat) * moving * (1 - reach);
    const lag = Math.sin(beat - .42) * moving * (1 - reach);
    if (visible) {
      bones.chest.rotation.x += .024 * breath;
      bones.chest.rotation.y -= .065 * swing * free;
      bones.head.rotation.y += .105 * shift;
      bones.head.rotation.z += .036 * shift;
      bones.head.rotation.x += .021 * Math.sin(clock * 2.15 - .7) * idle;
    }
    for (const { side, target, sword } of pair) {
      sword.visible = visible;
      target.set(side * (.395 + .035 * reach + .19 * arc), -.34 + .54 * reach + .056 * arc + .045 * swing * swing + .013 * breath,
        .155 + side * swing * .125 - .56 * reach - .06 * arc);
      model.worldToLocal(chest.localToWorld(target));
    }
    // ปล่อยแขนคืนคลิปวิ่งหลังมือถึงไหล่ เผื่อท่ากระโดดและอีโมตใช้แขนได้เต็มที่
    hands(pair[0].target, pair[1].target, visible ? free * (1 - release) : 0, carryPole);
    if (!visible) return;
    // ให้ข้อมือตามแขนช้ากว่าจังหวะก้าวเล็กน้อย แล้วผ่อนคืนคลิปตอนปล่อยมือ
    const flex = (.105 * lag + .18 * arc) * free * (1 - release);
    bones.handL.rotation.x += flex;
    bones.handR.rotation.x += (.18 * arc - .105 * lag) * free * (1 - release);
    chest.worldToLocal(motion.root.localToWorld(origin.set(0, 0, 0)));
    chest.worldToLocal(motion.root.localToWorld(up.set(0, 1, 0))).sub(origin).normalize();
    for (const { sword, side, hand, back } of pair) {
      chest.worldToLocal(hand.getWorldPosition(wrist));
      sword.position.lerpVectors(wrist, back, settle);
      // คุมองศาจากลำตัว ปลายดาบจึงไม่เหวี่ยงตามการบิดข้อมือของคลิปเดิน
      nod.setFromAxisAngle(axis, .105 * side * lag + .018 * breath);
      // ให้ปลายดาบชี้ไปด้านหน้า แล้วอ้อมนอกแขนก่อนเข้าแนวไขว้หลัง
      const turn = smooth(progress, 0, .76);
      const drop = smooth(progress, .34, .79);
      sword.rotation.set(-1.22 + .96 * drop, side * (.15 + (Math.PI - .15) * turn),
        -side * (Math.PI - .09 - .53 * drop), 'YXZ');
      sword.quaternion.premultiply(nod);
      clearGround(sword);
    }
  };
}

export function dressKuro(rig, style) {
  if (style === styles.kuro) return classicKuro(rig);
  const { model, bones } = rig;
  model.traverse(part => {
    if (part.isSkinnedMesh || part.name === 'Rogue_Cape') part.visible = false;
  });
  const head = face(style);
  head.name = 'Kuro';
  head.scale.set(.34, .36, .34);
  head.position.y = -.021;
  bones.head.add(head);
  bones.chest.add(torso(style));
  const coat = tails(style);
  if (style !== styles.volt) bones.chest.add(coat);
  const legs = [];
  const bone = name => model.getObjectByName(name);
  const hip = sculpt();
  hip.ball(style.suit, [0, .104, 0], [.206, .16, .135]);
  bone('hips').add(hip.finish());
  for (const side of ['l', 'r']) {
    const thigh = bone('upperleg' + side);
    const shin = bone('lowerleg' + side);
    const foot = bone('foot' + side);
    legs.push({ thigh, shin, foot, x: side === 'l' ? .112 : -.112 });
    thigh.add(limb(style, .428, .101, 'thigh'));
    shin.add(limb(style, .394, .078, 'boot'));
    const shoe = sculpt();
    shoe.ball(ink, [0, .051, -.005], [.088, .152, .081]);
    foot.add(shoe.finish());
    bone('upperarm' + side).add(limb(style, .247, .079, 'arm'));
    bone('lowerarm' + side).add(limb(style, .326, .064, 'sleeve'));
    const hand = sculpt();
    hand.ball(ink, [0, .076, -.023], [.069, .092, .062]);
    bone('hand' + side).add(hand.finish());
  }
  return (_visible, speed, seated, air) => {
    // คลิปเดิมบันทึกตำแหน่งขาสั้นไว้ จึงต้องคืนระยะหลัง mixer ทุกเฟรม
    for (const { thigh, shin, foot, x } of legs) {
      thigh.position.x = x;
      shin.position.y = .428;
      foot.position.y = .394;
    }
    model.position.y = seated ? 0 : .303;
    coat.rotation.x = .16 + Math.min(speed * .085, .46) + (air == null ? 0 : .19);

  };
}
