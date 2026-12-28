// โซ่ที่ผูกผู้เล่นสองคนในด่านบนเมฆ: ฟิสิกส์ (pure) และตัวเชื่อมกับเครื่องเพื่อน ไม่แตะ DOM เพื่อให้บอทเล่นคู่ได้
// แต่ละเครื่องคิดเฉพาะตัวเอง: คนยืนพื้นเป็นสมอ คนลอยเป็นฝ่ายถูกรั้ง จึงไม่ต้องให้เซิร์ฟเวอร์คิดฟิสิกส์
import { skyLand } from './sky-land.js';

export const CHAIN = {
  length: 6, // ช่องกว้างสุดในด่าน 5.2 ม. คนแรกจึงโดดนำได้ แต่หอปีน 6.4 ม. ต้องขึ้นตามกัน
  min: 1.1, climb: 2.4, haul: 2, relax: 4,
  drag: 1.25, // เพื่อนห้อยอยู่จะค่อย ๆ ลากเราไปขอบ ช้ากว่าเดินมาก เดินต้านไหว
  jerk: 0.3, jerkMax: 2.6, snap: 15,
};
const SEND_MS = 66, LOST_MS = 12_000, FOLLOW = 14, WARP = 5, AIR_STEP = 0.35, LIP = 0.15;

export const chainLength = (a = 0, b = 0) => Math.max(CHAIN.min, CHAIN.length - a - b);
const STILL = { dx: 0, dy: 0, dz: 0, dvx: 0, dvy: 0, dvz: 0, taut: false, hanging: false, holding: false };

// แรงโซ่ต่อเราหนึ่งเฟรม · me/mate = { pos, vel?, vy, grounded } · คืนค่าที่ต้องบวก ไม่แก้ของเดิม
export function tether(me, mate, length, dt, blockedAt = skyLand.blockedAt) {
  const x = mate.pos.x - me.pos.x, y = mate.pos.y - me.pos.y, z = mate.pos.z - me.pos.z;
  const dist = Math.hypot(x, y, z), gap = dist - length;
  const holding = me.grounded && !mate.grounded && y < -0.5 && gap > -0.5;
  // เก็บโซ่สุดแล้วแต่ยังติดขอบแท่น: เพื่อนฉุดข้ามขอบให้ ไม่งั้นห้อยคาอยู่ใต้ขอบเพราะโซ่ไม่ตึงพอจะยกต่อ
  if (!me.grounded && mate.grounded && length <= CHAIN.min + 0.05 && gap < 0.4 && y > -LIP && me.vy <= 0) {
    const flat = Math.hypot(x, z) || 1, move = CHAIN.climb * dt, dy = move, dx = x / flat * move, dz = z / flat * move;
    const free = !blockedAt(me.pos.x + dx, me.pos.z + dz, me.pos.y + dy, AIR_STEP);
    return { ...STILL, dy, dx: free ? dx : 0, dz: free ? dz : 0, dvx: -me.vel.x, dvy: -me.vy, dvz: -me.vel.z, taut: true, hanging: true };
  }
  if (gap < -0.05 || dist < 1e-4) return { ...STILL, holding };
  const nx = x / dist, ny = y / dist, nz = z / dist, flat = Math.hypot(x, z);
  const out = -(me.vel.x * nx + (me.grounded ? 0 : me.vy * ny) + me.vel.z * nz); // บวก = กำลังหนีออกจากเพื่อน
  const reach = Math.max(0, gap), cap = CHAIN.snap * dt;

  if (me.grounded) {
    if (holding) {
      const pull = Math.min(1, flat / 0.6) * CHAIN.drag * dt, jerk = Math.min(CHAIN.jerkMax, Math.max(0, -mate.vy) * CHAIN.jerk);
      const kick = reach > 0.05 && mate.vy < -3 ? jerk : 0;
      return { ...STILL, dx: x / (flat || 1) * pull, dz: z / (flat || 1) * pull, dvx: x / (flat || 1) * kick, dvz: z / (flat || 1) * kick, taut: true, holding };
    }
    if (!mate.grounded) return { ...STILL, taut: true };
    // ยืนทั้งคู่: คนที่เดินหนีเป็นฝ่ายถูกรั้งเกือบหมด อีกคนถูกลากตามช้า ๆ
    const move = Math.min(cap, reach * (out > 0.5 ? 0.8 : 0.2)), free = !blockedAt(me.pos.x + nx * move, me.pos.z + nz * move, me.pos.y, AIR_STEP);
    return free ? { ...STILL, dx: nx * move, dz: nz * move, taut: true } : { ...STILL, taut: true };
  }

  const share = mate.grounded ? 1 : 0.5, move = Math.min(cap, reach * share), stop = Math.max(0, out) * share;
  const pull = { ...STILL, dvx: nx * stop, dvy: ny * stop, dvz: nz * stop, taut: true, hanging: mate.grounded && y > 0.4 };
  if (!blockedAt(me.pos.x + nx * move, me.pos.z + nz * move, me.pos.y + ny * move, AIR_STEP)) return { ...pull, dx: nx * move, dy: ny * move, dz: nz * move };
  // ขอบแท่นขวางอยู่: ยกขึ้นตรง ๆ จนพ้นขอบก่อน แล้วเฟรมถัดไปโซ่ค่อยดึงเข้าไปยืน
  const want = flat < length ? y - Math.sqrt(length * length - flat * flat) : y + LIP;
  return { ...pull, dvx: -me.vel.x, dvz: -me.vel.z, dvy: Math.max(0, -me.vy) * share, dy: Math.max(0, Math.min(cap, want * share)) };
}

// ปีนโซ่กับสาวโซ่: คืนความยาวที่ "เก็บ" ไว้ฝั่งเรา ยืนพื้นทั้งคู่แล้วค่อยคลายกลับเต็มเส้น
export function nextReel(reel, { hanging, holding, mateDown, otherReel = 0 }, { climb, haul }, dt) {
  const max = CHAIN.length - CHAIN.min;
  // ทั้งคู่สาวพร้อมกันได้ แต่เมื่อยืนได้แล้วต้องคลายจากความยาวที่เก็บได้จริง
  if (mateDown) return Math.max(0, Math.min(reel, max - otherReel) - CHAIN.relax * dt);
  if (hanging && climb) return Math.min(max, reel + CHAIN.climb * dt);
  if (holding && haul) return Math.min(max, reel + CHAIN.haul * dt);
  return reel;
}

export function createLink({ socket, serverNow = Date.now, input = () => ({}) }) {
  const on = { start() {}, reset() {}, end() {}, invited() {}, cancelled() {}, declined() {} };
  let mate = null, turn = 0, at = 0, reel = 0, sentAt = 0, fallen = false, state = STILL;

  function drop(reason) {
    const gone = mate;
    mate = null;
    state = STILL;
    if (gone) on.end({ name: gone.name, reason });
  }
  function fresh(next) {
    turn = next;
    reel = 0;
    fallen = false;
    state = STILL;
  }
  socket.on('chain:start', (s) => {
    fresh(s.turn);
    at = s.at;
    mate = { id: s.partner, name: s.name, side: s.side, pos: null, target: null, vy: 0, grounded: true, reel: 0, index: 0, ry: 0, speed: 0, seenAt: serverNow() };
    on.start(mate);
  });
  socket.on('chain:pose', (p) => {
    if (!mate || p.t !== turn) return;
    Object.assign(mate, { target: { x: p.x, y: p.y, z: p.z }, vy: p.vy, grounded: p.g, reel: p.r, index: p.i, ry: p.ry, seenAt: serverNow() });
    mate.pos ??= { ...mate.target };
  });
  socket.on('chain:reset', (r) => {
    if (!mate) return;
    fresh(r.turn);
    Object.assign(mate, { pos: null, target: null, grounded: true, vy: 0, reel: 0, index: r.index });
    on.reset(r.index, r.by === mate.id);
  });
  socket.on('chain:end', () => drop('left'));
  socket.on('disconnect', () => drop('lost'));
  for (const type of ['invited', 'cancelled', 'declined']) socket.on('chain:' + type, (data) => on[type](data));

  function follow(dt) {
    const { pos, target } = mate, far = Math.hypot(target.x - pos.x, target.y - pos.y, target.z - pos.z);
    const k = far > WARP ? 1 : 1 - Math.exp(-dt * FOLLOW);
    mate.speed = Math.hypot(target.x - pos.x, target.z - pos.z) * k / Math.max(dt, 1e-3);
    for (const axis of ['x', 'y', 'z']) pos[axis] += (target[axis] - pos[axis]) * k;
  }
  function share(me, index, now) {
    if (now - sentAt < SEND_MS) return;
    sentAt = now;
    const { x, y, z } = me.pos, round = (v) => Math.round(v * 1000) / 1000;
    (socket.volatile ?? socket).emit('chain:pose', { x: round(x), y: round(y), z: round(z), ry: round(me.ry ?? 0), vy: round(me.vy), g: me.grounded, r: round(reel), i: index, t: turn });
  }

  return {
    on,
    mate: () => mate,
    active: () => mate !== null,
    elapsed: () => Math.max(0, serverNow() - at),
    state: () => state,
    length: () => chainLength(reel, mate?.reel),
    // เรียกหนึ่งครั้งต่อเฟรมหลังแรงของด่าน ก่อนเกมคิดการเดิน
    step(me, index, dt, now) {
      share(me, index, now);
      if (serverNow() - mate.seenAt > LOST_MS) {
        socket.emit('chain:leave');
        return drop('lost');
      }
      if (!mate.target) return;
      follow(dt);
      reel = nextReel(reel, { ...state, mateDown: me.grounded && mate.grounded, otherReel: mate.reel }, input(), dt);
      state = tether(me, mate, chainLength(reel, mate.reel), dt);
      me.pos.x += state.dx;
      me.pos.y += state.dy;
      me.pos.z += state.dz;
      me.vel.x += state.dvx;
      me.vel.z += state.dvz;
      me.vy += state.dvy;
    },
    fall(index) {
      if (fallen) return;
      fallen = true;
      socket.emit('chain:fall', { turn, index });
    },
    again: () => socket.emit('chain:again'),
    leave() {
      if (!mate) return;
      socket.emit('chain:leave');
      mate = null;
      state = STILL;
    },
    invite: (id, done) => socket.emit('chain:invite', id, done),
    cancel: () => socket.emit('chain:cancel'),
    answer: (from, ok, busy = false) => socket.emit('chain:answer', { from, ok, busy }),
  };
}
