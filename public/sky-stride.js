// แดชเร่งความเร็วเป้าหมายเท่านั้น ยังต้องผ่านการตรวจพื้นและกำแพงชุดเดียวกับการเดิน
export const DASH_SPEED = 7.65;
export const SPIN_SECONDS = .49;
const BOOST = 8.75;
const BURN = 1 / 2.8;
const REFILL = 1 / 2.35;
const fresh = () => ({ energy:1, empty:false, dash:false, rest:0, jumps:0, spin:0, burst:0 });

export function createStride() {
  const state = fresh();

  function leap(normal, canLaunch) {
    if (state.jumps === 0 && canLaunch) {
      state.jumps = 1;
      return normal;
    }
    if (state.jumps >= 2) return 0;
    // เดินตกขอบเกินเวลาผ่อนผันแล้ว เหลือแรงดีดกลางอากาศเพียงครั้งเดียว
    state.jumps = 2;
    state.spin = SPIN_SECONDS;
    state.burst++;
    return BOOST;
  }

  function step(dt, held, moving, grounded) {
    if (grounded) state.jumps = 0;
    state.spin = Math.max(0, state.spin - dt);
    if (!held && state.energy >= .25) state.empty = false;
    state.dash = held && moving && !state.empty;
    if (state.dash) {
      state.energy = Math.max(0, state.energy - dt * BURN);
      state.rest = .4;
      if (!state.energy) state.empty = true;
    } else {
      state.rest = Math.max(0, state.rest - dt);
      if (!state.rest) state.energy = Math.min(1, state.energy + dt * REFILL);
    }
    return state.dash;
  }

  function rotation() {
    const k = 1 - state.spin / SPIN_SECONDS;
    return state.spin > 0 ? k * k * (3 - 2 * k) * Math.PI * 2 : 0;
  }
  return { state, step, leap, rotation, reset: () => Object.assign(state, fresh()) };
}
