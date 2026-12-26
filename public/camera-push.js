// กล้องถูกแรงตีดันไปทางเดียวกับทิศที่โดน แล้วเด้งกลับเอง · ใช้แทนการสั่นสุ่ม คนดูจึงรู้ว่าแรงมาจากไหน
// แนวคิดและจังหวะ 0.05 วิ จาก pixelfx3d (MIT, https://github.com/kocyigitkim/pixelfx3d) · เขียนใหม่เป็นสปริงให้โดนซ้อนกันได้โดยภาพไม่กระโดด
const PEAK_AT = 0.05; // วินาทีหลังโดนที่กล้องไปไกลสุด
const W = 1 / PEAK_AT;

// ระยะไกลสุด (เมตร) คิดจากกล้องเกมที่ห่างตัวราว 14.7 ม. · guard = บล็อกได้ แรงถึงตัวนิดเดียว
export const PUSH = { guard: 0.07, light: 0.11, heavy: 0.22, ultimate: 0.37 };

export function pushSize({ blocked, heavy, ultimate }) {
  if (blocked) return PUSH.guard;
  if (ultimate) return PUSH.ultimate;
  return heavy ? PUSH.heavy : PUSH.light;
}

export function createCameraPush() {
  const at = { x: 0, z: 0 };
  let vx = 0;
  let vz = 0;
  const axis = (x, v, dt) => {
    // สูตรปิดของสปริงที่ไม่แกว่งเลย ผลเท่ากันทุกเฟรมเรต
    const c = v + W * x;
    const fade = Math.exp(-W * dt);
    return [(x + c * dt) * fade, (v - W * c * dt) * fade];
  };
  return {
    offset: at,
    hit(dx, dz, size) {
      const len = Math.hypot(dx, dz);
      if (!(len > 0) || !(size > 0)) return; // ไม่มีทิศ (หรือข้อมูลขาด) = ไม่ดัน
      vx += (dx / len) * size * Math.E * W;
      vz += (dz / len) * size * Math.E * W;
      // โดนรัว ๆ ในเฟรมใกล้กัน กล้องต้องไม่ไหลไกลกว่าไม้ตายครั้งเดียว
      const over = Math.hypot(vx, vz) / (PUSH.ultimate * Math.E * W);
      if (over > 1) {
        vx /= over;
        vz /= over;
      }
    },
    update(dt) {
      [at.x, vx] = axis(at.x, vx, dt);
      [at.z, vz] = axis(at.z, vz, dt);
    },
    clear() {
      at.x = at.z = vx = vz = 0;
    },
  };
}
