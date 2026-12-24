// ผ้าทุกชิ้นบนดาดฟ้า: ลายพิมพ์วาดเอง เนื้อทอนูน และผ้าราวที่พลิ้วตามลม
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NEAR_FADE, paint } from './roof-kit.js';
import { rng } from './lounge-terrain.js';

let weave;
// ความนูนของเส้นด้าย ใช้กับผ้าที่มีภาพพิมพ์ของตัวเอง
export function weaveBump() {
  weave ??= paint(128, 128, (g) => {
    g.fillStyle = '#555';
    g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 1) {
      const across = (x + y) % 2, fade = across ? g.createLinearGradient(x * 8, 0, x * 8 + 8, 0) : g.createLinearGradient(0, y * 8, 0, y * 8 + 8);
      fade.addColorStop(0, '#222'); fade.addColorStop(0.5, '#fff'); fade.addColorStop(1, '#222');
      g.fillStyle = fade;
      g.fillRect(x * 8 + (across ? 1 : 0), y * 8 + (across ? 0 : 1), across ? 6 : 8, across ? 8 : 6);
    }
  });
  weave.colorSpace = THREE.NoColorSpace;
  return weave;
}

const hem = (g, color) => { g.strokeStyle = color; g.lineWidth = 3; g.setLineDash([9, 6]); g.strokeRect(12, 12, 488, 488); g.setLineDash([]); };
const PRINT = {
  stripe: ([base, a, b]) => (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) { g.fillStyle = a; g.fillRect(0, y, 512, 26); g.fillStyle = b; g.fillRect(0, y + 34, 512, 5); g.fillRect(0, y + 46, 512, 5); }
    hem(g, 'rgba(255,255,255,.55)');
  },
  check: ([base, a]) => (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.fillStyle = a; g.globalAlpha = 0.45;
    for (let i = 0; i < 512; i += 64) { g.fillRect(i, 0, 32, 512); g.fillRect(0, i, 512, 32); }
    g.globalAlpha = 1; hem(g, 'rgba(255,255,255,.6)');
  },
  // ผ้าพิมพ์ดอก
  bloom: ([base, a, b]) => (g) => {
    const r = rng(12); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 40; i += 1) {
      const x = r() * 512, y = r() * 512, s = 14 + r() * 20, turn = r() * 6;
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
        g.fillStyle = i % 3 ? a : b;
        for (let p = 0; p < 6; p += 1) { const q = turn + p * 1.047; g.beginPath(); g.ellipse(x + ox + Math.cos(q) * s * 0.6, y + oy + Math.sin(q) * s * 0.6, s * 0.52, s * 0.26, q, 0, 7); g.fill(); }
        g.fillStyle = base; g.beginPath(); g.arc(x + ox, y + oy, s * 0.2, 0, 7); g.fill();
      }
    }
  },
  towel: ([base, a]) => (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.fillStyle = a;
    for (const y of [50, 70, 420, 440]) g.fillRect(0, y, 512, 10);
    const r = rng(5); for (let i = 0; i < 9000; i += 1) { g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.07)'; g.fillRect(r() * 512, r() * 512, 2, 4); }
  },
};

const prints = new Map();
export function printed(landscape, pattern, colors, extra = {}) {
  const key = pattern + colors.join() + JSON.stringify(extra);
  if (!prints.has(key)) {
    const bump = weaveBump().clone();
    bump.repeat.set(14, 14);
    const m = new THREE.MeshStandardMaterial({ map: paint(512, 512, PRINT[pattern](colors)), bumpMap: bump, bumpScale: 1.2, roughness: 1, ...extra });
    landscape.shine(m);
    prints.set(key, m);
  }
  return prints.get(key);
}

// เสื้อยืดบนไม้แขวน
function shirt(w, h) {
  const s = new THREE.Shape(), a = w / 2;
  s.moveTo(-a * 0.32, h / 2);
  s.quadraticCurveTo(0, h / 2 - h * 0.16, a * 0.32, h / 2);
  for (const [x, y] of [[0.62, 0.45], [1.05, 0.16], [0.8, 0.03], [0.6, 0.18], [0.62, -0.5], [-0.62, -0.5], [-0.6, 0.18], [-0.8, 0.03], [-1.05, 0.16], [-0.62, 0.45]]) s.lineTo(a * x, h * y);
  // แบ่งผิวให้ละเอียดพอจะพลิ้ว: ตัดจากตาราง เอาเฉพาะช่องที่อยู่ในทรงเสื้อ
  const flat = new THREE.PlaneGeometry(w * 1.1, h, 26, 26).toNonIndexed(), p = flat.attributes.position, uv = flat.attributes.uv, keep = [], kuv = [], outline = s.getPoints(10);
  const inside = (x, y) => { let hit = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) { const u = outline[i], v = outline[j]; if ((u.y > y) !== (v.y > y) && x < (v.x - u.x) * (y - u.y) / (v.y - u.y) + u.x) hit = !hit; } return hit; };
  for (let i = 0; i < p.count; i += 3) {
    const cx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, cy = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    if (inside(cx, cy)) for (let k = i; k < i + 3; k += 1) { keep.push(p.getX(k), p.getY(k), 0); kuv.push(uv.getX(k), uv.getY(k)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(kuv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(keep.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  return g;
}

// ผ้าบนราว ขอบบนอยู่กับที่ ชายผ้าแกว่งมากที่สุด
export function hangLaundry(root, landscape, k, line) {
  const { half } = line, top = 2.72, wood = k.mat(0xd9b98c, 'wood');
  const items = [
    [-1.12, 1.1, 1.5, 0.34, 'bloom', ['#f1ebe0', '#5f86a3', '#d98a6c']], [0.1, 0.8, 1.05, 0.34, 'towel', ['#6f9a97', '#f1ebe0']], [1.12, 0.92, 0.84, 0.34, 'shirt', ['#e3a565', '#f6ead2', '#b8553c']],
    [0.95, 1.2, 1.4, -0.34, 'stripe', ['#efe3d2', '#c0604c', '#3f6076']], [-0.35, 0.92, 0.82, -0.34, 'shirt', ['#3f5a72', '#54718a', '#e8d5b3']], [-1.35, 0.72, 0.95, -0.34, 'check', ['#f3ede2', '#7a9a5c']],
  ];
  const holder = new THREE.Group(), clock = k.sway;
  holder.position.set(line.x, 0, line.z);
  holder.rotation.y = line.ry;
  root.add(holder);
  for (const [x, w, h, z, kind, colors] of items) {
    const isShirt = kind === 'shirt', geo = isShirt ? shirt(w, h) : new THREE.PlaneGeometry(w, h, 18, 22);
    const m = printed(landscape, isShirt ? 'stripe' : kind, colors, { side: THREE.DoubleSide });
    if (!m.userData.wind) {
      m.userData.wind = true;
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, { clock, uSun: landscape.shared.uSun, uSunC: landscape.shared.uSunC });
        s.vertexShader = `uniform float clock;\n${s.vertexShader
          .replace('#include <beginnormal_vertex>', `float hang = 1.0 - uv.y, wx = position.x * 6.5, g0 = clock * 1.25 + modelMatrix[3].x; float amp = 0.085 * hang * (0.6 + 0.4 * sin(clock * 0.37));
            vec3 objectNormal = normalize(vec3(-(cos(wx + g0) * 6.5 + 0.5 * cos(wx * 2.1 - g0 * 1.4) * 13.0) * amp, 0.0, 1.0));`)
          .replace('#include <begin_vertex>', `vec3 transformed = position; transformed.z += amp * (sin(wx + g0) + 0.5 * sin(wx * 2.1 - g0 * 1.4)) + 0.16 * hang * hang * sin(clock * 0.8 + modelMatrix[3].z);
            transformed.y += 0.02 * hang * sin(g0);`)}`;
        // ผ้าบาง แดดส่องจากหลังแล้วเรืองนิด ๆ
        s.fragmentShader = `uniform vec3 uSun, uSunC;\n${s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${NEAR_FADE}`).replace('#include <opaque_fragment>', 'vec3 sv = normalize((viewMatrix * vec4(uSun, 0.0)).xyz); outgoingLight += diffuseColor.rgb * uSunC * max(-dot(normal, sv), 0.0) * 0.11;\n#include <opaque_fragment>')}`;
      };
    }
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, top - 0.1 - h / 2 - 0.05 * (1 - Math.abs(x) / half), z);
    mesh.castShadow = mesh.receiveShadow = true;
    holder.add(mesh);
    k.at(line.x, 0, line.z, line.ry, () => { for (const s of [-0.4, 0.4]) k.box(0.022, 0.1, 0.035, wood, x + s * w * (isShirt ? 0.7 : 1), top - 0.1, z, { round: 0.005 }); });
  }
}

// ชายครุยรอบพรม
export function fringe(r, count) {
  const parts = Array.from({ length: count }, (_, i) => new THREE.PlaneGeometry(0.022, 0.12).rotateX(-Math.PI / 2).rotateY((i % 3 - 1) * 0.2).translate(0, 0, r + 0.05).rotateY((i / count) * Math.PI * 2));
  return mergeGeometries(parts);
}
