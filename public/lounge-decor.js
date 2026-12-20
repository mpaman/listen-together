import { HALF_X, HALF_Z, terrainY, pathK, stageDist, fbm, nearTable } from './lounge-terrain.js';

// กระจายกรวดเฉพาะริมทางและริมฝั่ง เว้นพื้นที่เล่นไพ่ไว้แม้ลดจำนวนชิ้นที่วาด
export function pebbles(r, reserved = nearTable) {
  const items = [];
  for (let i = 0; i < 9000 && items.length < 1400; i++) {
    const x = (r() * 2 - 1) * HALF_X, z = (r() * 2 - 1) * HALF_Z;
    const p = pathK(x, z), y = terrainY(x, z);
    if (reserved(x, z, 0.2) || stageDist(x, z) < 0.5) continue;
    if ((p > 0.15 && p < 0.75) || (y > -0.6 && y < -0.1)) {
      const s = 0.018 + r() ** 3 * 0.06;
      items.push({ x, y: y + s * 0.3, z, sx: s * 1.4, sy: s * 0.8, sz: s, ry: r() * 6 });
    }
  }
  return items;
}

export function flowerBeds(r, reserved = nearTable) {
  const items = [];
  const beds = [[-13, 17, 6, 0xffffff], [-31, 13, 5, 0xe8b531], [-18, 19.5, 4, 0xc9618c], [-9, 14, 4, 0x7d86cf], [11, 17, 4, 0xe8b531], [13, 0, 3, 0xffffff], [-31, 1, 5, 0xc9618c], [3, -21, 4, 0x7d86cf], [-22, 3, 3, 0xffffff], [0, 26, 4, 0xc9618c], [33, 6, 5, 0xffffff], [25, -14, 4, 0xe8b531]];
  for (const [cx, cz, rad, color] of beds) for (let i = 0; i < rad * 34; i += 1) {
    const a = r() * 6.283, d = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (reserved(x, z, 0.5) || fbm(x * 0.4, z * 0.4) < 0.4 || pathK(x, z) > 0.1 || stageDist(x, z) < 1 || terrainY(x, z) < 0.15) continue;
    items.push({ x, y: terrainY(x, z) + 0.28 + r() * 0.2, z, rx: (r() - 0.5) * 0.5, ry: r() * 6, s: 0.75 + r() * 0.6, color });
  }
  return items;
}
