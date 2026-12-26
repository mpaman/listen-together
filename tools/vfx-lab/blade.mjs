// node tools/vfx-lab/blade.mjs [อาชีพ,...] (ต้องเปิด server.mjs ไว้ก่อน) · วัดว่าปลายอาวุธฟันเอียงกี่เรเดียนจริง ใช้ตั้งมุมใบฟัน
// tilt ใส่ตรง ๆ ใน kit.crescent ได้ · แนวคิดจาก bladeArc ของ pixelfx3d (MIT, https://github.com/kocyigitkim/pixelfx3d)
import { openPage } from './cdp.mjs';

const BEFORE = 0.09; // ช่วงรอบจุดโดนที่ดาบกวาดจริง (วินาที)
const AFTER = 0.07;
const CHEST = 0.95; // จุดหมุนเดียวกับ kit.crescent

const RECORD = (cls) => `
  const THREE = await import('three');
  const { createView } = await import('/lab/view.js');
  const { createNewSystem } = await import('/lab/new-system.js');
  const { weaponTip } = await import('/vfx/trails.js');
  const view = createView(document.createElement('canvas'), createNewSystem, { calm: () => true });
  view.resize(64, 48, 1);
  const [me] = view.world.actors;
  const { system } = view.world;
  const { attack } = system;
  const swings = [];
  system.attack = (e, kind, spec, ry) => {
    if (e === me) swings.push({ at: view.time + spec.windup / 1000, anim: spec.anim, ry });
    return attack(e, kind, spec, ry);
  };
  await view.setMove('combo', '${cls}');
  const tips = [];
  const v = new THREE.Vector3();
  while (view.time < view.length) {
    view.step(1 / 240);
    for (const side of ['r', 'l']) if (weaponTip(me, v, side)) tips.push({ t: view.time, side, p: [v.x - me.pos.x, v.y - me.viewY - ${CHEST}, v.z - me.pos.z] });
  }
  return { swings, tips };`;

// ระนาบที่ปลายอาวุธกวาด = ผลรวม cross product ของจุดที่อยู่ติดกัน
function planeOf(points) {
  let n = [0, 0, 0];
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1], points[i]];
    n = [n[0] + a[1] * b[2] - a[2] * b[1], n[1] + a[2] * b[0] - a[0] * b[2], n[2] + a[0] * b[1] - a[1] * b[0]];
  }
  const size = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
  return { tilt: -Math.asin(n[0] / size), pitch: Math.atan2(n[2] / size, n[1] / size), flip: n[1] < 0 };
}

const rows = [];
for (const cls of process.argv[2]?.split(',') ?? ['sword', 'dagger']) {
  const page = await openPage('http://127.0.0.1:3188/lab/shot.html?idle');
  try {
    const { swings, tips } = await page.run(RECORD(cls));
    for (const { at, anim, ry } of swings) for (const side of ['r', 'l']) {
      const points = tips.filter((x) => x.side === side && x.t >= at - BEFORE && x.t <= at + AFTER).map(({ p: [x, y, z] }) => [x * Math.cos(ry) - z * Math.sin(ry), y, x * Math.sin(ry) + z * Math.cos(ry)]);
      if (points.length < 2) continue;
      const { tilt, pitch, flip } = planeOf(points);
      rows.push({ cls, anim, side, tilt: tilt.toFixed(2), pitch: pitch.toFixed(2), flip });
    }
  } finally {
    await page.close();
  }
}
console.table(rows);
