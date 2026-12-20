import { blockedAt, deckAt, terrainY, WATER_Y, HALF_X, HALF_Z, supportAt, TABLE, inRect, STAGE } from './lounge-terrain.js';
import { pushOutOfBlocks } from './lounge-world.js';

// ค้นกริดครึ่งเมตร เฉพาะเมื่อเลือกหมุด ต้นทุนพื้นนอกทางสูงกว่าเพื่อให้เดินตามทางและข้ามสะพาน
const width = HALF_X * 4 + 1, height = HALF_Z * 4 + 1;
const cell = (x, z) => Math.round((z + HALF_Z) * 2) * width + Math.round((x + HALF_X) * 2);
const point = id => ({ x: id % width / 2 - HALF_X, z: Math.floor(id / width) / 2 - HALF_Z });
const offsets = [-1, 1, -width, width, -width - 1, -width + 1, width - 1, width + 1];

export function createRouter(blocks, road) {
  const costs = new Uint8Array(width * height);
  const nearby = new Map();
  for (const b of blocks) {
    const r = Math.max(b.hx ?? b.r, b.hz ?? b.r) + 1;
    for (let i = Math.floor(b.x - r); i <= b.x + r; i++) {
      for (let j = Math.floor(b.z - r); j <= b.z + r; j++) {
        const key = i * 256 + j;
        if (!nearby.has(key)) nearby.set(key, []);
        nearby.get(key).push(b);
      }
    }
  }
  function clear(x, z, y) {
    // เดินตามแผนที่ใช้สะพาน ไม่พาลุยน้ำ
    if (deckAt(x, z) === -Infinity && terrainY(x, z) < WATER_Y) return false;
    if (blockedAt(x, z, y) || Math.hypot(x - TABLE.x, z - TABLE.z) < 2.65) return false;
    const group = nearby.get(Math.floor(x) * 256 + Math.floor(z));
    if (!group) return true;
    const [a, b] = pushOutOfBlocks(group, x, z, y);
    return a === x && b === z;
  }
  function cost(id, x, z) {
    if (costs[id]) return costs[id];
    if (!clear(x, z, supportAt(x, z))) return costs[id] = 255;
    const paved = road(x, z) || deckAt(x, z) > -Infinity || inRect(x, z, STAGE);
    return costs[id] = paved ? 1 : 5;
  }
  // ตรวจช่วงกลางด้วย เพราะความสูงยอดเขาและขอบสะพานเปลี่ยนในระยะสั้น
  function crosses(a, b) {
    let y = supportAt(a.x, a.z);
    for (let i = 1; i <= 4; i++) {
      const x = a.x + (b.x - a.x) * i / 4, z = a.z + (b.z - a.z) * i / 4;
      if (!clear(x, z, y)) return false;
      y = supportAt(x, z);
    }
    return true;
  }
  function unwind(parent, id) {
    const route = [];
    while (parent[id] >= 0) {
      const prev = parent[id];
      if (!route.length) route.push(point(id));
      if (parent[prev] >= 0 && id - prev !== prev - parent[prev]) route.push(point(prev));
      id = prev;
    }
    return route.reverse();
  }
  return (from, to) => {
    const start = cell(from.x, from.z), goal = cell(to.x, to.z);
    const parent = new Int32Array(costs.length).fill(-1);
    const distance = new Int32Array(costs.length).fill(2147483647);
    const buckets = [[start]];
    distance[start] = 0;
    for (let d = 0; d < buckets.length; d++) {
      if (!buckets[d]) continue;
      for (const id of buckets[d]) {
        if (distance[id] !== d) continue;
        if (id === goal) return unwind(parent, id);
        const a = point(id);
        for (const offset of offsets) {
          const next = id + offset;
          if (next < 0 || next >= costs.length || distance[next] <= d + 10) continue;
          const b = point(next);
          if (Math.abs(a.x - b.x) > 0.5) continue;
          const weight = cost(next, b.x, b.z);
          const total = d + weight * (a.x !== b.x && a.z !== b.z ? 14 : 10);
          if (weight === 255 || total >= distance[next] || !crosses(a, b)) continue;
          distance[next] = total;
          parent[next] = id;
          (buckets[total] ??= []).push(next);
        }
      }
    }
    return null;
  };
}
