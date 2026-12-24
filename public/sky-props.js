// ของในโรงช่างปีก ใช้ร่วมกันทั้งบนเมฆและโต๊ะช่างในลาน เพื่อให้เห็นแล้วรู้ว่าเป็นเรื่องเดียวกัน
import * as T from 'three';
import { HUE } from './sky-kit.js';

export function workshop({ add, beam }) {
  function lantern(x, y, z) {
    beam([x, y, z], [x, y + 1.25, z], 0.035, HUE.walnut);
    beam([x, y + 1.22, z], [x + 0.22, y + 1.3, z], 0.022, HUE.walnut);
    add('ball', 'glow', HUE.glow, [x + 0.22, y + 1.1, z], [0.075, 0.1, 0.075]);
    for (const dy of [-0.12, 0.1]) add('disc', 'metal', HUE.brass, [x + 0.22, y + 1.1 + dy, z], [0.085, 0.03, 0.085]);
  }

  // ปีกไม้ขนนกบนขาตั้ง · scale 1 = กว้างข้างละ ~1.4 ม.
  function wings(x, y, z, scale, ry, tones) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (u, v, w = 0) => [x + (u * c + w * s) * scale, y + v * scale, z + (-u * s + w * c) * scale];
    for (const side of [-1, 1]) {
      const bone = [[0.08, 0], [0.55, 0.42], [1.15, 0.5], [1.5, 0.3]].map(([u, v]) => at(u * side, v));
      for (let i = 1; i < bone.length; i += 1) beam(bone[i - 1], bone[i], (0.06 - i * 0.011) * scale, HUE.brass, 'metal');
      for (let row = 0; row < 2; row += 1) for (let i = 0; i < 9 - row; i += 1) {
        const t = (i + row * 0.5) / 8, u = 0.2 + t * 1.24, v = 0.14 + Math.sin(Math.min(1, t * 1.5) * Math.PI / 2) * 0.34 - Math.max(0, t - 0.75) * 0.6;
        const len = (row ? 0.52 : 0.95) * (0.62 + t * 0.55) * scale, tilt = side * (0.08 + t * 0.72);
        const f = add('feather', 'feather', tones[(i + row) % tones.length], at(u * side, v, row * 0.035 + 0.02), [1.05 * scale, scale, len]);
        // ก้านขนชี้ลง แล้วแผ่ออกข้างมากขึ้นเมื่อใกล้ปลายปีก
        f.quaternion.setFromEuler(new T.Euler(0, ry, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(Math.PI / 2, 0, tilt, 'ZXY')));
      }
    }
  }

  function bench(x, y, z, ry) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v, w) => [x + u * c + w * s, y + v, z - u * s + w * c];
    add('box', 'wood', HUE.oak, at(0, 0.62, 0), [1.15, 0.08, 0.5], [0, ry]);
    for (const u of [-0.48, 0.48]) for (const w of [-0.18, 0.18]) beam(at(u, 0, w), at(u, 0.6, w), 0.04, HUE.walnut);
    add('box', 'cloth', HUE.sail, at(-0.1, 0.665, 0.02), [0.55, 0.012, 0.36], [0, ry + 0.08]);
    for (let i = 0; i < 3; i += 1) add('feather', 'feather', [HUE.sail, HUE.teal, HUE.rust][i], at(-0.3 + i * 0.16, 0.7, -0.16), [0.7, 1, 0.36], [0, ry + 0.2 * i]);
    add('keg', 'metal', HUE.copper, at(0.42, 0.76, 0.05), [0.09, 0.2, 0.09]);
    for (let i = 0; i < 4; i += 1) beam(at(0.42, 0.8, 0.05), at(0.42 + Math.sin(i * 2) * 0.07, 1.08, 0.05 + Math.cos(i * 2) * 0.07), 0.01, HUE.walnut);
  }

  function crate(x, y, z, s, ry) {
    add('box', 'wood', HUE.oak, [x, y + s / 2, z], [s, s, s], [0, ry]);
    for (const dy of [0.12, 0.88]) add('box', 'wood', HUE.walnut, [x, y + s * dy, z], [s * 1.04, s * 0.12, s * 1.04], [0, ry]);
  }
  return { lantern, wings, bench, crate };
}
