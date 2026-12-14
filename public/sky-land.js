// จุดกลางและรัศมีใช้ร่วมกับภาพ เพื่อให้ขอบทองตรงกับพื้นรับเท้า
export const islands = [
  [0, 0, 0, 2.35], [0, .42, -4.65, 1.24], [1.72, .85, -7.9, .97],
  [.15, 1.3, -11.3, 1.24], [.15, 1.3, -18.3, 3.05],
  [2.4, 1.8, -23.45, .96], [5.18, 2.28, -26.48, .83],
  [3.06, 2.78, -30, .79], [5.54, 3.23, -33.27, .81], [8.26, 3.7, -38.25, 2.38],
  [8.26, 9.2, -43.2, 1.19], [5.6, 9.92, -45.82, .76],
  [8.22, 10.58, -48.9, .8], [6.05, 11.31, -52.28, .91],
  [6.05, 17.81, -55.84, 1.15], [8.86, 18.55, -59.04, 1.12],
  [6.04, 19.32, -62.19, .81], [8.89, 19.98, -65, .7],
  [8.89, 27.48, -68.35, 1.15], [5.85, 28.25, -71.03, .68],
  [8.35, 28.9, -73.98, .72], [5.68, 29.57, -76.87, .69],
  [8.33, 30.27, -79.65, .67], [5.81, 30.87, -82.6, .84],
  [8.8, 31.61, -85.67, .67], [6.1, 32.3, -90.8, 2.95],
].map(([x, y, z, r], i) => {
  // ยกทุกเกาะหลังสปริงพร้อมกันเพื่อรักษาความชันของบันไดช่วงถัดไป
  const lift = (i > 10 ? 2.45 : 0) + (i > 18 ? 2.45 : 0) + (i > 23 ? 2.45 : 0);
  return { x, y: y+lift, z, r };
});


// ทุกช่วงปีนหันไปทาง -Z ความชันและตำแหน่งซี่บันไดใช้พิกัดเดียวกับฟิสิกส์
export const climbs = [10, 14, 18].map(index => {
  const low = islands[index - 1], high = islands[index];
  const start = low.z - low.r + .16;
  const end = high.z + high.r - .16;
  return { index, x: low.x, bottom: low.y, top: high.y, start, end,
    width: index === 18 ? .64 : .78, slope: (high.y - low.y) / (start - end) };
});

export function ladderAt(x,z) {
  return climbs.find(c => Math.abs(x-c.x) <= c.width/2 && z <= c.start && z >= c.end);
}

export function climbStep(pos, vx, vz, dt) {
  const dz = vz * dt;
  const c = ladderAt(pos.x,pos.z) ?? ladderAt(pos.x+vx*dt,pos.z+dz);
  if (!c || pos.y < c.bottom-.1 || pos.y > c.top+.1) return [vx*dt,dz];
  const limit = 3.2 * dt / c.slope;
  return [vx*dt*.22, Math.max(-limit,Math.min(limit,dz))];
}

export function islandAt(x, z) {
  return islands.findIndex(p => Math.hypot(x - p.x, z - p.z) <= p.r + .09);
}

function floor(x, z) {
  const c = ladderAt(x,z);
  if (c) return c.bottom + (c.start-z)*c.slope;
  const i = islandAt(x, z);
  if (i >= 0) return islands[i].y;
  if (Math.abs(x - .15) <= .77 && z < -11.3 && z > -18.3) return 1.3;
  return -15;
}

export const skyLand = {
  groundAt: floor, supportAt: floor, clampX: x => x, clampZ: z => z,
  push: (x, z) => [x, z], dust: 0xffd98a,
  blockedAt: (x, z, y, step) => floor(x, z) > y + step,
};
