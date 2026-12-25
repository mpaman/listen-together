// นาฬิกาจำลองของแล็บ: หยุด ดูช้า และเลื่อนเวลาได้ ทั้งของเก่าและของใหม่
// เอฟเฟกต์เดิมใช้ setTimeout กับ performance.now ตรง ๆ → สลับเป็นของแล็บเฉพาะระหว่างที่เรียกมัน แล้วคืนทันที
export function createClock() {
  let now = 1000;
  let queue = [];
  let seed = 1;
  let nextId = 1;
  // สุ่มจากเลขตั้งต้นเดิมทุกครั้ง เลื่อนเวลากลับมาที่เดิมจึงได้ภาพเดิม
  const random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const after = (ms, fn) => {
    queue.push({ at: now + Math.max(0, ms || 0), fn, id: nextId });
    return nextId++;
  };
  let depth = 0;
  function run(fn) {
    if (depth) return fn();
    const real = { setTimeout: window.setTimeout, now: performance.now, random: Math.random };
    window.setTimeout = (cb, ms) => after(ms, cb);
    performance.now = () => now;
    Math.random = random;
    depth += 1;
    try {
      return fn();
    } finally {
      depth -= 1;
      window.setTimeout = real.setTimeout;
      performance.now = real.now;
      Math.random = real.random;
    }
  }
  return {
    run,
    after,
    now: () => now,
    advance(dt) {
      const end = now + dt * 1000;
      for (;;) {
        const due = queue.filter((q) => q.at <= end).sort((a, b) => a.at - b.at || a.id - b.id)[0];
        if (!due) break;
        queue = queue.filter((q) => q !== due);
        now = Math.max(now, due.at);
        run(due.fn);
      }
      now = end;
    },
    reset() {
      now = 1000;
      queue = [];
      seed = 1;
    },
  };
}
