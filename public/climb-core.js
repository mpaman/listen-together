// ผิวบนของสิ่งก่อสร้างที่ยืนได้ เก็บเป็นตารางความสูงหลายชั้น (pure ไม่แตะ THREE/DOM)
// ชั้นแรก = ผิวบนสุด · ชั้นถัดไป = ผิวที่อยู่ต่ำกว่าพอให้คนยืนใต้ได้ เช่นเปียโนใต้หลังคาเวที
export const NONE = -99;
export const LIFT = 0.3; // เดินชนแล้วก้าวขึ้นเอง สูงกว่านี้ต้องกระโดด
export const HEADROOM = 1.5;
const RAISED = 0.12; // ต่ำกว่านี้ถือว่าเป็นพื้น พื้นเดิมคิดให้อยู่แล้ว
const FOOT = 0.14; // เหยียบขอบได้ครึ่งเท้า ไม่ร่วงเพราะจุดกลางตัวพ้นขอบนิดเดียว
const BODY = 0.3;

// ตัดของบางกว่าสามช่อง (สายไฟ ราว เสาธง) ออกด้วยการกร่อนแล้วขยายกลับ
function sweep(from, to, w, h, step, pick) {
  const alongX = step === 1;
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = z * w + x, at = alongX ? x : z, last = (alongX ? w : h) - 1;
      const v = from[i], a = at > 0 ? from[i - step] : v, b = at < last ? from[i + step] : v;
      to[i] = pick(v, pick(a, b));
    }
  }
}
const lower = (a, b) => (a < b ? a : b), higher = (a, b) => (a > b ? a : b);
export function dropThin(heights, w, h) {
  const a = new Float32Array(heights.length), b = new Float32Array(heights.length);
  sweep(heights, a, w, h, 1, lower);
  sweep(a, b, w, h, w, lower);
  sweep(b, a, w, h, 1, higher);
  sweep(a, b, w, h, w, higher);
  return b;
}

// grid = { x0, z0, w, h, cell } · floorAt = พื้นเดิมของแมพ
export function createClimb(grid, layers, floorAt) {
  const { x0, z0, w, h, cell } = grid;
  function indexAt(x, z) {
    const ix = Math.floor((x - x0) / cell), iz = Math.floor((z - z0) / cell);
    return ix < 0 || iz < 0 || ix >= w || iz >= h ? -1 : iz * w + ix;
  }
  // ผิวที่สูงที่สุดในช่วง (lo, hi] ณ จุดเดียว
  function topBetween(x, z, lo, hi) {
    const i = indexAt(x, z);
    if (i < 0) return -Infinity;
    for (const layer of layers) if (layer[i] <= hi && layer[i] > lo) return layer[i];
    return -Infinity;
  }
  const reach = (x, z, limit) => topBetween(x, z, NONE + 1, limit);
  function surfaceAt(x, z, y, lift = LIFT) {
    const limit = y + lift;
    const top = Math.max(reach(x, z, limit), reach(x - FOOT, z, limit), reach(x + FOOT, z, limit), reach(x, z - FOOT, limit), reach(x, z + FOOT, limit));
    return top > floorAt(x, z) + RAISED ? top : -Infinity;
  }
  const wallAt = (x, z, y, lift) => topBetween(x, z, y + lift, y + HEADROOM) > floorAt(x, z) + RAISED;
  const canStep = (x, z, y, lift) => surfaceAt(x, z, y, lift) > -Infinity && !wallAt(x, z, y, lift);

  return {
    surfaceAt,
    // เดินอยู่บนของแล้วเจอส่วนที่สูงกว่า (พนักโซฟา) = ไถไปตามขอบ ไม่ใช่โดนดันตกลงมา
    slide(from, x, z, lift) {
      const { y } = from;
      if (surfaceAt(from.x, from.z, y, 0.05) === -Infinity || !wallAt(x, z, y, lift)) return [x, z];
      if (!wallAt(x, from.z, y, lift)) return [x, from.z];
      if (!wallAt(from.x, z, y, lift)) return [from.x, z];
      return [from.x, from.z];
    },
    // เท้าสูงพอจะเหยียบของชิ้นนี้ที่จุดนั้นแล้ว จึงไม่ต้องดันออก · มองล้ำเข้าไปครึ่งตัวด้วย ให้กระโดดขึ้นจากข้าง ๆ ได้
    clears(block, x, z, y, lift) {
      if (canStep(x, z, y, lift)) return true;
      const dx = block.x - x, dz = block.z - z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, BODY / d);
      return canStep(x + dx * k, z + dz * k, y, lift);
    },
  };
}
