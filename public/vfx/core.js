// แกนของเอฟเฟกต์ชุดใหม่: เวลา คิวจังหวะ และที่เก็บชิ้นภาพทั้งหมด
// ทุกอย่างเดินตาม update(dt) อย่างเดียว (ไม่ใช้ setTimeout) จึงหยุด ดูช้า และไม่ค้างหลังออกจากลาน
import { createBands } from './bands.js';
import { createNoise } from './noise.js';
import { createQuads, FACE, SHAPE } from './quads.js';
import { createSolids } from './solids.js';
import { createTrails } from './trails.js';

const HOLD_LEAD = 0.035;
const HOLD_SPEED = 0.06; // เท่าจังหวะค้างของท่าทางใน lounge.js ภาพกับตัวละครจะค้างพร้อมกัน

// detail = 0..1 ตามระดับภาพของเกม เปลี่ยนระหว่างเล่นได้ · จองช่องเต็มไว้ครั้งเดียว จำนวนที่ปล่อยค่อยลดตาม
export function createVfxCore(scene, { detail = 1, calm = () => false } = {}) {
  const noise = createNoise();
  const uniforms = { uTime: { value: 0 }, uNoise: { value: noise } };
  let k = detail;
  const ground = createQuads(scene, { cap: 40, uniforms, order: 11, ground: true });
  const smoke = createQuads(scene, { cap: 180, uniforms, order: 12 });
  const solids = createSolids(scene, { cap: 150, order: 0 });
  const bands = createBands(scene, { cap: 64, uniforms, order: 13 });
  const trails = createTrails(scene, { order: 14 });
  const spark = createQuads(scene, { cap: 520, uniforms, order: 15 });
  const timed = [ground, smoke, bands, spark, solids];
  const meshes = [ground.mesh, smoke.mesh, bands.mesh, spark.mesh, trails.mesh, ...solids.meshes];
  let warming = 0;
  let time = 0; // เวลาของภาพ ช้าลงตอนค้าง
  let clock = 0; // เวลาจริงของเกม จังหวะตีต้องไม่เลื่อนตามภาพที่ค้าง
  let holdLeft = 0;
  let jobs = [];
  let watchers = [];
  let seed = 1;

  // สุ่มของตัวเอง ไม่ไปขยับลำดับสุ่มของเกม
  function rand(a = 0, b = 1) {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
  }
  const amount = (n) => Math.max(1, Math.round(n * k * (calm() ? 0.5 : 1)));
  function after(sec, fn) {
    if (sec <= 0) fn();
    else jobs.push({ at: clock + sec, fn });
  }
  return {
    rand,
    amount,
    after,
    calm,
    time: () => time,
    clock: () => clock,
    // ทำซ้ำทุก every วินาทีจนครบ sec
    every(sec, every, fn) {
      for (let t = 0; t < sec; t += every) after(t, () => fn(t / sec));
    },
    // เรียกทุกเฟรมนาน sec วินาที (ของที่ต้องเกาะตามตัวละคร)
    follow(sec, fn) {
      watchers.push({ until: clock + sec, from: clock, fn });
    },
    quad: (o) => {
      const set = o.face === FACE.ground ? ground : o.shape === SHAPE.puff ? smoke : spark;
      const i = set.spawn(o, time);
      return { move: (x, y, z) => set.move(i, x, y, z), end: (tail) => set.end(i, time, tail) };
    },
    band: (o) => {
      const i = bands.spawn(o, time);
      return { move: (x, y, z) => bands.move(i, x, y, z), turn: (...a) => bands.turn(i, ...a), end: (tail) => bands.end(i, time, tail) };
    },
    solid: (kind, o) => {
      const item = solids.spawn(kind, o, time);
      return { move: (x, y, z) => Object.assign(item, { x, y, z }), end: (tail = 0.1) => (item.life = time - item.birth + tail) };
    },
    trail: (o) => trails.start({ ...o, from: time + (o.wait ?? 0), to: time + (o.wait ?? 0) + o.sec }),
    // ภาพค้างตอนตีเข้า · รอให้รอยกางสุดก่อนค่อยค้าง ไม่งั้นช่วงที่ค้างจะเห็นแต่รอยครึ่งเดียว · โหมดลดการเคลื่อนไหวไม่ค้าง
    hold: (sec) => !calm() && after(HOLD_LEAD, () => (holdLeft = Math.max(holdLeft, sec))),
    update(dt) {
      clock += dt;
      const slow = Math.min(holdLeft, dt);
      holdLeft -= slow;
      time += dt - slow + slow * HOLD_SPEED;
      uniforms.uTime.value = time;
      // งานที่ถึงเวลาอาจเพิ่มงานใหม่ จึงแยกชุดออกมาก่อนค่อยทำ
      const due = jobs.filter((j) => j.at <= clock).sort((a, b) => a.at - b.at);
      jobs = jobs.filter((j) => j.at > clock);
      for (const j of due) j.fn();
      const live = watchers;
      watchers = [];
      for (const w of live) if (w.fn((clock - w.from), dt) !== false && clock < w.until) watchers.push(w);
      trails.update(time);
      for (const s of timed) s.update(time);
      if (warming > 0) {
        warming -= 1;
        for (const x of meshes) x.visible = true;
      }
    },
    clear() {
      jobs = [];
      watchers = [];
      holdLeft = 0;
      seed = 1;
      time = 0; // เริ่มนับใหม่ เวลาที่โตมาก ๆ ทำให้การ์ดจอคิดเศษวินาทีหยาบ
      clock = 0;
      for (const s of [...timed, trails]) s.clear();
    },
    // เตรียม shader ตอนเข้าลาน ไม่ให้กระตุกตอนฟันครั้งแรก
    // ให้เกมวาดชิ้นว่างจริงสองเฟรม เพราะสั่ง compile เองจะได้ shader คนละแบบกับตอนวาดผ่านแสงฟุ้ง
    warm: () => (warming = 2),
    setDetail: (next) => (k = next),
    stats: () => ({ pieces: ground.alive(time) + smoke.alive(time) + bands.alive(time) + spark.alive(time) + solids.alive(), draws: meshes.filter((x) => x.visible).length }),
    dispose() {
      for (const s of [...timed, trails]) s.dispose();
      noise.dispose();
    },
  };
}
