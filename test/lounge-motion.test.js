import test from 'node:test';
import assert from 'node:assert/strict';
import { P, POSE_SIZE, makePose, standPose, blend, spring, springState } from '../public/lounge-motion-pose.js';
import { createGait, footAt, gaitShape, idlePose, airPose } from '../public/lounge-motion-gait.js';
import { DOWN, createFlight, elevation, wristFold } from '../public/lounge-motion-flight.js';
import { SEAT_KINDS, createSwim, seatPose } from '../public/lounge-motion-rest.js';
import { createBody, strikeType } from '../public/lounge-motion-body.js';
import { wingAngles } from '../public/lounge-motion-wing.js';
import { guardPose, hasStrike, isMelee, strikePose, strikeWeight } from '../public/lounge-strike.js';
import { TONE_COUNT, MOTIFS, colorway, swatchTones } from '../public/lounge-palette.js';
import { COLOR_NAMES, EDITOR_OPTIONS, colorPreview, colorTitle } from '../public/look-options.js';
import { GUARD_KINDS, guardShape } from '../public/lounge-guardfx.js';
import { BLOCK_ARC } from '../public/arena-rules.js';

const finite = (pose) => pose.every(Number.isFinite);
const WEAPONS = ['sword', 'hammer', 'staff', 'bow', 'dagger'];
const STEP = 1 / 60;
// ห่างกันที่สุดของสองท่า ใช้จับการกระตุกระหว่างเฟรม
const gap = (a, b, skip = []) => a.reduce((m, v, i) => (skip.includes(i) ? m : Math.max(m, Math.abs(v - b[i]))), 0);

test('เท้าที่ยันพื้นอยู่ต่ำสุดและวงก้าวต่อกันไม่มีรอยสะดุด ทุกความเร็ว', () => {
  for (const speed of [.2, .6, 1, 1.4, 1.73]) {
    const shape = gaitShape(speed);
    let last = { ...footAt(.999, shape) }, planted = 0;
    for (let i = 0; i < 200; i++) {
      const foot = { ...footAt(i / 200, shape) };
      for (const key of ['y', 'z', 'pitch']) assert.ok(Number.isFinite(foot[key]));
      assert.ok(foot.y > -.03, `เท้าจมพื้นที่ความเร็ว ${speed}`);
      if (foot.contact) planted++;
      assert.ok(Math.abs(foot.z - last.z) < .09 && Math.abs(foot.y - last.y) < .09);
      last = foot;
    }
    assert.ok(planted > 20);
  }
});

test('ก้าวเดินซ้ายขวาสลับกัน และยืนนิ่งยังหายใจ', () => {
  const gait = createGait();
  assert.ok(gait);
  const a = Float32Array.from(idlePose(0)), b = Float32Array.from(idlePose(1.1));
  assert.ok(finite(a) && gap(a, b) > .001 && gap(a, b) < .3);
  assert.ok(finite(airPose(1)) && gap(Float32Array.from(airPose(1)), Float32Array.from(airPose(-1))) > .05);
});

test('กดปีกลงเร็วกว่ายกขึ้น และพับข้อปีกเฉพาะตอนยก', () => {
  assert.ok(DOWN < .5);
  assert.ok(elevation(0) > elevation(DOWN));
  assert.ok(wristFold(DOWN * .5) < .2);
  assert.ok(wristFold(DOWN + (1 - DOWN) * .5) > .5);
  for (let i = 0; i < 100; i++) assert.ok(Math.abs(elevation(i / 100) - elevation((i + 1) / 100)) < .2);
});

test('บินขึ้น ลอย ร่อน และหุบปีกได้ค่าครบทุกเฟรม', () => {
  const flight = createFlight();
  const states = [{ fly: true, air: .9, speed: 0 }, { fly: true, air: 0, speed: 1.5, lean: .8 }, { glide: true, air: -.3, speed: 1.4 }, {}];
  for (const s of states) for (let i = 0; i < 120; i++) {
    const f = flight.step(STEP, { speed: 0, air: null, lean: 0, fly: false, glide: false, ...s });
    for (const v of Object.values(f)) if (typeof v === 'number') assert.ok(Number.isFinite(v));
  }
  assert.ok(flight.state.open < .05);
});

test('นอนหงายแล้วปีกกางแบนข้างตัว ไม่ทิ่มลงพื้น', () => {
  const idle = { stroke: 0, tip: 0, fold: 0, twist: 0, sweep: 0 };
  assert.ok(wingAngles(0, idle, {}).y > .3);
  assert.ok(wingAngles(0, idle, { lying: 1 }).y < 0);
  assert.ok(wingAngles(0, idle, { lying: 1 }).fold < .5);
});

test('ท่านั่งทุกชนิดใช้ได้กับทุกความสูงเบาะ เท้าบนเบาะไม่ขยับตามความสูง', () => {
  for (const kind of [...SEAT_KINDS, 'ไม่รู้จัก']) for (const height of [undefined, .11, .3, .46, .6]) assert.ok(finite(seatPose(kind, 1, { height })), kind);
  for (const kind of ['sofa', 'beanbag', 'floor']) {
    const low = seatPose(kind, 1, { height: .3 })[P.ly];
    assert.ok(Math.abs(low - seatPose(kind, 1, { height: .5 })[P.ly]) < 1e-6);
    assert.ok(low > .3); // อยู่ระดับเบาะ ไม่จมลงไปถึงพื้น
  }
});

test('ว่ายผิวน้ำยกตัวสูงกว่าดำน้ำ และดำแล้วลำตัวราบกว่าตอนลอย', () => {
  const run = (mode, speed) => { const s = createSwim(); let out; for (let i = 0; i < 240; i++) out = s.step(STEP, { mode, speed }); assert.ok(finite(out.pose)); return { pitch: out.pitch, bob: out.bob }; };
  assert.ok(run('surface', 0).pitch < .5);
  assert.ok(run('surface', 1).pitch > 1);
  assert.ok(run('surface', 1).bob > run('dive', 1).bob);
});

test('ท่าโจมตีทุกอาวุธเริ่มและจบใกล้ท่าถือ ไม่มีเฟรมกระโดด', () => {
  const kinds = { sword: ['slash', 'slice', 'chop', 'jab'], dagger: ['jab', 'dslice', 'dchop', 'stab'], hammer: ['slam', 'spinslam'], bow: ['shoot', 'chop'], staff: ['cast'] };
  for (const [kind, types] of Object.entries(kinds)) for (const type of types) {
    assert.ok(isMelee(kind));
    const key = strikeType(kind, type);
    assert.ok(key && hasStrike(kind, key), `${kind} ${type}`);
    let last = null;
    for (let i = 0; i <= 60; i++) {
      const g = { type: key, t: i * .9 / 60, dur: .9, hit: .42 };
      const pose = Float32Array.from(strikePose(kind, g, makePose()));
      assert.ok(finite(pose), `${kind} ${type} ${i}`);
      if (last) assert.ok(gap(pose, last) < .9, `${kind} ${type} กระตุกที่ ${i}: ${gap(pose, last)}`);
      last = pose;
      const k = strikeWeight(g);
      assert.ok(k >= 0 && k <= 1);
    }
  }
});

test('เก็บอาวุธตอนการ์ดกำลังลงแล้วท่าไม่พัง', () => {
  const body = createBody(.3);
  const base = { speed: 0, lean: 0, air: null, rest: null, glide: false, fly: false, groove: null, table: null, seated: false, swim: null, sitK: 0, lieK: 0, gesture: null, item: null, fishing: false };
  for (const kind of WEAPONS) {
    for (let i = 0; i < 40; i++) body.step(STEP, { ...base, kind, guard: true });
    for (let i = 0; i < 40; i++) assert.ok(finite(body.step(STEP, { ...base, kind: null, guard: false })));
    assert.ok(finite(guardPose(kind, 1)));
  }
});

test('เปลี่ยนสถานะไปมาแล้วท่าไม่กระโดดเกินช่วงแขนในเฟรมเดียว', () => {
  const body = createBody(.6);
  const base = { speed: 0, lean: 0, air: null, rest: null, glide: false, fly: false, groove: null, table: null, seated: false, swim: null, sitK: 0, lieK: 0, gesture: null, item: null, fishing: false, guard: false, kind: 'sword' };
  const route = [{}, { speed: 1.73 }, { speed: 1.73, air: .8 }, { speed: 1.7, air: -.8 }, {}, { guard: true }, { fly: true, air: .5 }, { swim: 'surface', kind: null }, { swim: 'dive', kind: null }, {}, { rest: 'sneak', speed: .45 }, { rest: 'sneak' }, {}];
  // แนวคม ความจับคู่มือ และการเลื่อนด้ามเป็นสวิตช์ ไม่ใช่ระยะ จึงไม่นับ
  const skip = [P.twin, P.twinAt, P.Rax, P.Ray, P.Raz, P.Rex, P.Rey, P.Rez, P.Lax, P.Lay, P.Laz, P.Lex, P.Ley, P.Lez, P.slide];
  let last = null;
  for (const s of route) for (let i = 0; i < 60; i++) {
    const pose = Float32Array.from(body.step(STEP, { ...base, ...s }));
    assert.ok(finite(pose));
    if (last) assert.ok(gap(pose, last, skip) < .45, `${JSON.stringify(s)} เฟรม ${i}: ${gap(pose, last, skip)}`);
    last = pose;
  }
});

test('ย่องย่อต่ำกว่าเดิน ยกเท้าสูงกว่า และหยุดแล้วยังหมอบอยู่', () => {
  const base = { lean: 0, air: null, glide: false, fly: false, groove: null, table: null, seated: false, swim: null, sitK: 0, lieK: 0, gesture: null, item: null, fishing: false, guard: false, kind: null };
  const measure = (rest, speed) => {
    const body = createBody();
    let low = Infinity, lift = 0;
    for (let i = 0; i < 240; i++) {
      const pose = body.step(STEP, { ...base, rest, speed });
      if (i < 90) continue; // รอให้เข้าท่าเต็มก่อนวัด
      low = Math.min(low, pose[P.py]);
      lift = Math.max(lift, pose[P.ly]);
    }
    return { low, lift };
  };
  const walk = measure(null, .45), sneak = measure('sneak', .45), held = measure('sneak', 0);
  assert.ok(sneak.low < walk.low - .2);
  assert.ok(sneak.lift > walk.lift);
  assert.ok(held.low < -.25);
});

test('ผสมท่าและสปริงถึงเป้าโดยไม่ระเบิด', () => {
  const pose = standPose();
  assert.equal(pose.length, POSE_SIZE);
  blend(pose, makePose(), 1);
  assert.ok(pose.every((v) => v === 0));
  const s = springState(0);
  for (let i = 0; i < 300; i++) spring(s, 1, STEP, 2, .8);
  assert.ok(Math.abs(s.x - 1) < .01);
});

const luma = (hex) => .299 * (hex >> 16) + .587 * (hex >> 8 & 255) + .114 * (hex & 255);
test('ทุกสีของทุกอาชีพเป็นโครงสีคนละชุด มีน้ำหนักต่างกันพอให้อ่านรูปออก', () => {
  for (let id = 0; id < 5; id++) {
    const seen = new Set(), names = new Set(), motifs = new Set();
    for (let color = 1; color < COLOR_NAMES.length; color++) {
      const way = colorway(id, color);
      assert.equal(way.tones.length, TONE_COUNT);
      assert.ok(way.motif >= 0 && way.motif < MOTIFS.length);
      const [, base, light, cloth, trim] = way.tones;
      assert.ok(luma(light) > luma(base), `${id}/${color} สีรับแสงต้องสว่างกว่าแผ่นหลัก`);
      assert.ok(Math.max(Math.abs(luma(trim) - luma(base)), Math.abs(luma(trim) - luma(cloth))) > 25, `${id}/${color} ขอบกลืน`);
      seen.add(way.tones.join()); names.add(way.name); motifs.add(way.motif);
    }
    assert.equal(seen.size, COLOR_NAMES.length - 1);
    assert.equal(names.size, COLOR_NAMES.length - 1);
    assert.ok(motifs.size >= 3);
  }
  assert.equal(colorway(0, 0), null); // ช่องแรก = สีเดิมของชุด
});

test('ปุ่มเลือกสีโชว์โครงสีจริงของชิ้นที่ใส่อยู่ ทุกช่องมีชื่อ', () => {
  for (const option of EDITOR_OPTIONS.filter((o) => o.color)) for (let cls = 0; cls < 5; cls++) for (let i = 0; i < COLOR_NAMES.length; i++) {
    const look = { cls, [option.key]: option.key === 'cls' ? cls : 0 };
    const css = colorPreview(option, look, i);
    if (i) assert.match(css, /^linear-gradient\(135deg, #[0-9a-f]{6} .*#[0-9a-f]{6}.*#[0-9a-f]{6}/, option.key);
    else assert.equal(css, null);
    assert.ok(colorTitle(option, look, i)?.length);
  }
  assert.equal(swatchTones('armor', 0, 3).length, 3);
});

test('การ์ดของทุกอาวุธกว้างเท่ามุมที่กันได้จริง และใช้ geometry ร่วมกัน', () => {
  assert.deepEqual([...GUARD_KINDS].sort(), [...WEAPONS].sort());
  for (const kind of GUARD_KINDS) {
    const shape = guardShape(kind);
    assert.equal(guardShape(kind), shape);
    const p = shape.mark.getAttribute('position');
    let edge = 0;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < .1) edge = Math.max(edge, Math.abs(Math.atan2(p.getX(i), p.getZ(i))) * 180 / Math.PI);
    assert.ok(Math.abs(edge - BLOCK_ARC / 2) < 3, `${kind} ${edge}`);
  }
});
