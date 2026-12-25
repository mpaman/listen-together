// ลายสุ่มต่อขอบได้ 1 ผืน ใช้ร่วมทุกเอฟเฟกต์ · อ่านจากภาพถูกกว่าคิดสดทุกพิกเซลมาก โดยเฉพาะมือถือ
import * as THREE from 'three';

const SIZE = 128;

// สุ่มแบบมีเลขตั้งต้น ทุกเครื่องได้ผืนเดียวกัน
function lattice(cells, seed) {
  const v = new Float32Array(cells * cells);
  let a = seed;
  for (let i = 0; i < v.length; i += 1) {
    a = (Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x9e3779b1) >>> 0;
    v[i] = ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  }
  return (x, y) => {
    const gx = (x / SIZE) * cells;
    const gy = (y / SIZE) * cells;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = (gx - x0) ** 2 * (3 - 2 * (gx - x0));
    const fy = (gy - y0) ** 2 * (3 - 2 * (gy - y0));
    const at = (i, j) => v[((j + cells) % cells) * cells + ((i + cells) % cells)];
    return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  };
}

export function createNoise() {
  const wide = [lattice(4, 11), lattice(8, 23), lattice(16, 37)];
  const fine = [lattice(16, 53), lattice(32, 71)];
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
    const i = (y * SIZE + x) * 4;
    data[i] = 255 * (wide[0](x, y) * 0.5 + wide[1](x, y) * 0.32 + wide[2](x, y) * 0.18);
    data[i + 1] = 255 * (fine[0](x, y) * 0.6 + fine[1](x, y) * 0.4);
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
