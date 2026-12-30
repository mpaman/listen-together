// กดปุ่มสกิลค้าง = เห็นเขตที่ท่าจะไปถึง · ไฟล์นี้คำนวณรูปเขตอย่างเดียว (ตัววาด: vfx/reach.js)
// ทุกสูตรใช้ฟังก์ชันจุดเดียวกับที่ server ตัดสิน (arena-rules.js) เขตที่เห็นจึงตรงกับที่โดนจริง
import { aheadOf, aimedSpec, BODY_RADIUS, castPoint, CHESS_HALF, clampArena, farthestSpot, halfOf, inPillar, leapLanding, linePoints, localOf, loomLines, POINT_CONE, SKILLS, throwPoint, wallBox } from './arena-rules.js';

export const MAX_SHAPES = 16;
const MUZZLE = 0.5; // ลูกยิงออกจากหน้าตัวคนเท่านี้ (spawnShot ใน server/duel.js)
const TICK = 0.05; // server ขยับลูกยิงทีละ 50 ms: ระยะที่ถึงแน่นอนคือจำนวนรอบเต็มเท่านั้น
const PATH_CUTS = 14;

// รูปทรงพื้นฐาน · cap = แคปซูล a→b (จุดเดียวกัน = วงกลม) · box = แถบปลายตัด · band = วงแหวน · cone = พัด
// soft = ผลรองของท่า (คลื่นลูกที่สอง ชั้นนอก) วาดจางกว่า แต่นับว่าโดน
const disc = (p, r, soft = false) => ({ kind: 'cap', a: p, b: p, r, soft });
const cap = (a, b, r) => ({ kind: 'cap', a, b, r, soft: false });
const box = (a, b, r) => ({ kind: 'box', a, b, r, soft: false });

// ลูกยิงหยุดที่เสาหรือขอบลาน: เขตต้องหยุดตาม ไม่งั้นคนเล่นคิดว่ายิงทะลุได้
function flight(from, ry, s, obstacles) {
  const a = aheadOf(from, ry, MUZZLE);
  let far = MUZZLE;
  for (const end = MUZZLE + s.speed * TICK * Math.floor(s.life / TICK + 1e-6); far < end; far += 0.1) {
    const p = aheadOf(from, ry, far);
    // ลูกบินเลยขอบได้ 1 m ก่อนหาย (ลูกใหญ่ยิงเฉียงมุมยังเฉี่ยวคนในลานได้) · ลูกที่เด้งขอบหยุดตรงขอบพอดี
    const edge = halfOf(obstacles) + (s.bounce ? 0 : 1);
    if (Math.abs(p.x) > edge || Math.abs(p.z) > edge || inPillar(p.x, p.z, s.radius * 0.4, obstacles)) break;
  }
  return cap(a, aheadOf(from, ry, far), s.radius);
}
const fan = (from, ry, s, obstacles) => Array.from({ length: s.count ?? 1 }, (_, i) => flight(from, ry + (i - ((s.count ?? 1) - 1) / 2) * (s.spread ?? 0), s, obstacles));

// ท่าหลายจังหวะที่ชั้นหลังกว้างกว่า: ชั้นนอกสุดเป็นผลรอง
const outerOf = (s) => Math.max(0, ...(s.hits ?? []).map((h) => h.radius ?? 0), s.finish?.radius ?? 0);

function clearReach(s, c) {
  let d = 0;
  const reach = s.reach ?? s.range;
  for (let k = 0.05; k <= reach + 0.001; k += 0.05) {
    const p = aheadOf(c.from, c.ry, k);
    if (inPillar(p.x, p.z, 0.05, c.obstacles)) break;
    d = k;
  }
  return Math.max(0.01, d);
}
const PLANS = {
  bloodtrail: (s, c) => PLANS.melee({ ...s, range: Math.max(0.01, clearReach({ range: s.range }, c)) - BODY_RADIUS }, c),
  blooddoll: (s, c) => ({ shapes: [box(c.from, aheadOf(c.from, c.ry, clearReach(s, c)), s.radius)] }),
  seesaw: (s, c) => ({ ...aimed(s, c, at => [disc(at, s.radius)]), body: 0 }),
  stillair: (s, c) => aimed(s, c, at => [disc(at, s.radius)]),
  windstag: (s, c) => ({ shapes: [cap(c.from, aheadOf(c.from, c.ry, s.reach), s.radius)] }),
  timedebt: (s, c) => ({ shapes: [], land: c.from }),
  timeloop: (s, c) => ({ shapes: [disc(c.from, s.radius)], body: 0 }),
  shot: (s, c) => ({ shapes: fan(c.from, c.ry, s, c.obstacles) }),
  hop(s, c) {
    const land = farthestSpot(c.from, c.ry + Math.PI, s.back, c.obstacles);
    return { shapes: fan(land, c.ry, s, c.obstacles), land };
  },
  leap(s, c) {
    const land = leapLanding(c.from, c.ry, s, c.foes, c.obstacles);
    const quake = s.quake ? [{ kind: 'band', a: land, b: land, r: s.quake.outer, inner: s.quake.inner, soft: true }] : [];
    return { shapes: [disc(land, s.radius), ...quake], land, ring: s.reach };
  },
  around: (s, c) => ({ shapes: [disc(c.from, s.radius), ...(outerOf(s) > s.radius ? [disc(c.from, outerOf(s), true)] : [])] }),
  line: (s, c) => ({ shapes: linePoints(c.from, c.ry, s, c.obstacles).map((p) => disc(p, s.radius)) }),
  burst: (s, c) => ({ shapes: c.rifts.slice(0, MAX_SHAPES).map((p) => disc(p, s.radius)) }),
  strip: (s, c) => ({ shapes: [box(c.from, aheadOf(c.from, c.ry, s.length), s.radius)], ...(s.dash ? { land: farthestSpot(c.from, c.ry, s.length, c.obstacles) } : {}) }),
  ink(s, c) {
    const land = farthestSpot(c.from, c.ry, s.dash, c.obstacles);
    return { shapes: [box(c.from, land, s.width)], land };
  },
  loom: (s, c) => aimed(s, c, (at) => loomLines(at, c.ry, s).map((l) => box(l, aheadOf(l, l.ry, s.length), s.radius))),
  area(s, c) {
    const rings = (at) => [disc(at, s.radius), ...(outerOf(s) > s.radius ? [disc(at, outerOf(s), true)] : [])];
    return s.self ? { shapes: rings(c.from) } : aimed(s, c, rings);
  },
  grab: (s, c) => aimed(s, c, (at) => [disc(at, s.radius)]),
  stars: (s, c) => aimed(s, c, (at) => [disc(at, s.radius)]),
  // กระดานดูว่ากลางตัวยืนอยู่ช่องไหน ไม่นับขอบตัว
  chess: (s, c) => ({ body: 0, ...aimed(s, c, (at) => {
    const half = (CHESS_HALF + 0.5) * s.cell;
    return [box(aheadOf(at, c.ry, -half), aheadOf(at, c.ry, half), half)];
  }) }),
  shadow(s, c) {
    const land = farthestSpot(c.from, c.ry, s.put ?? s.reach, c.obstacles);
    // จุดที่ยืนอยู่จะระเบิดตามหลังตอนสลับที่ คู่ที่ประชิดอยู่จึงโดนด้วย
    return { shapes: [disc(land, s.range), disc(c.from, s.bomb.radius, true)], land };
  },
  flurry: (s, c) => ({ shapes: [{ kind: 'cone', a: c.from, b: aheadOf({ x: 0, z: 0 }, c.ry, 1), r: s.range, half: (s.arc / 360) * Math.PI, soft: false }] }),
  path(s, c) {
    let { reach } = s;
    while (reach > 1.4 && inPillar(c.from.x + Math.sin(c.ry) * reach, c.from.z + Math.cos(c.ry) * reach, 0.2, c.obstacles)) reach -= 0.3;
    const at = (i) => throwPoint(c.from, c.ry, { ...s, reach }, i / PATH_CUTS);
    return { shapes: Array.from({ length: PATH_CUTS }, (_, i) => cap(at(i), at(i + 1), s.radius)) };
  },
  wall(s, c) {
    const wall = wallBox(c.from, c.ry, s);
    let { reach } = s;
    const free = (d) => { const p = aheadOf(wall, c.ry, d); return clampArena(p.x, halfOf(c.obstacles)) === p.x && clampArena(p.z, halfOf(c.obstacles)) === p.z; };
    while (reach > 1 && !free(reach)) reach -= 0.25;
    return { shapes: [box(aheadOf(wall, c.ry, -s.thick), aheadOf(wall, c.ry, reach + s.thick), s.half)] };
  },
  jelly(s, c) {
    const at = farthestSpot(c.from, c.ry, 1.2, c.obstacles);
    return { shapes: [disc(at, s.radius), disc(at, s.radius + (s.speed * (s.zaps.at(-1) - s.windup)) / 1000, true)] };
  },
  // ท่าชาร์จประชิด: พุ่งก่อนแล้วค่อยฟัน เขตจึงนับจากจุดที่พุ่งไปถึง
  // server ดูมุมจากกลางตัวคู่ (body 0) แต่ระยะนับถึงขอบตัว จึงบวกความหนาตัวไว้ในรัศมีแทน
  melee(s, c) {
    const land = s.lunge ? farthestSpot(c.from, c.ry, s.lunge, c.obstacles) : c.from;
    return { shapes: [{ kind: 'cone', a: land, b: aheadOf({ x: 0, z: 0 }, c.ry, 1), r: s.range + BODY_RADIUS, half: (s.arc / 360) * Math.PI, soft: false }], body: 0, ...(s.lunge ? { land } : {}) };
  },
  trap: (s, c) => ({ shapes: [disc(c.from, s.radius)], body: 0 }), // กับดักนับจากกลางตัวคนเหยียบ
  inkring: (s, c) => aimed(s, c, (at) => [disc(at, s.radius)]),
  scroll: (s, c) => aimed(s, c, (at) => [disc(at, s.radius)]), // ตราที่ประทับตอนกดซ้ำ
  pillar: (s, c) => aimed(s, c, (at) => [disc(at, s.radius), { ...cap(at, c.from, s.tether.radius), soft: true }]),
  // เหยี่ยวกับมังกร: จุดที่สั่งไป (โดนจริงตอนมันไปถึง)
  hawk: (s, c) => aimed(s, c, (at) => [disc(at, s.radius)]),
  drake: (s, c) => aimed(s, c, (at) => [disc(at, s.radius)]),
  doom: (s, c) => ({ shapes: [disc(c.from, s.reach - BODY_RADIUS)] }),
  rewind: (s, c) => ({ shapes: [], land: c.past ?? c.from }),
};
// ท่าที่ลงตรงตัวคู่ให้เอง: มีวงระยะไกลสุดประกอบ · snap = อยู่ในระยะและอยู่ตรงหน้าก็โดน
function aimed(s, c, build) {
  return { shapes: build(castPoint(c.from, c.ry, s, c.foes, c.obstacles)), ring: s.reach, snap: s.put ? 0 : s.reach }; // เล็งจุดเอง = ไม่ดูดเข้าหาคู่ ต้องอยู่ในเขตจริง
}

// ctx = { from, ry, foes: [{x,z}], obstacles, rifts, past, put, spec } พิกัดในลาน · put = เล็งจุดลงเอง · spec = ท่าที่ไม่ใช่สกิล (ชาร์จ) · null = ท่านี้ไม่มีเขตให้ดู (ท่ารับ)
export function reachOf(key, ctx) {
  const s = ctx.spec ?? aimedSpec(SKILLS[key], ctx.put);
  const plan = PLANS[s?.type]?.(s, { foes: [], obstacles: [], rifts: [], ...ctx });
  return plan ? { from: ctx.from, ry: ctx.ry, ring: 0, snap: 0, land: null, half: halfOf(ctx.obstacles ?? []), ...plan } : null;
}

// ห่างจากขอบเขตกี่เมตร (ติดลบ = อยู่ข้างใน)
function distTo(shape, p) {
  const { kind, a, b, r } = shape;
  const d = Math.hypot(p.x - a.x, p.z - a.z);
  if (kind === 'band') return Math.max(shape.inner - d, d - r);
  if (kind === 'cone') {
    const off = Math.abs(Math.atan2((p.x - a.x) * b.z - (p.z - a.z) * b.x, (p.x - a.x) * b.x + (p.z - a.z) * b.z)) - shape.half;
    if (off <= 0) return d - r;
    const along = d * Math.cos(off);
    return Math.hypot(along - Math.min(r, Math.max(0, along)), d * Math.sin(off));
  }
  const len = Math.hypot(b.x - a.x, b.z - a.z);
  const { along, side } = localOf(a, Math.atan2(b.x - a.x, b.z - a.z), p);
  if (kind === 'cap') return Math.hypot(along - Math.min(len, Math.max(0, along)), side) - r;
  const [dx, dz] = [Math.abs(side) - r, Math.max(-along, along - len)];
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
}
// อีกกี่เมตรถึงจะโดนคนนี้ (0 = ถึงแล้ว) · นับจากขอบตัวคน เหมือน server
export function shortOf(plan, foe) {
  const gaps = plan.shapes.map((x) => distTo(x, foe) - (plan.body ?? BODY_RADIUS));
  const { along, side } = localOf(plan.from, plan.ry, foe);
  const d = Math.hypot(along, side);
  if (plan.snap && (d < 0.5 || along / d >= POINT_CONE)) gaps.push(d - plan.snap);
  return Math.max(0, Math.min(Infinity, ...gaps));
}
// ถ้าหันไปทางคู่แล้วจะขาดอีกกี่เมตร (0 = แค่หันก็ถึง) · ไม่งั้นคู่ที่ยืนข้างหลังจะได้คำบอกว่า "ไม่ถึง" ทั้งที่ใกล้พอ
export function shortIfFacing(plan, foe) {
  return shortOf(plan, aheadOf(plan.from, plan.ry, Math.hypot(foe.x - plan.from.x, foe.z - plan.from.z)));
}
