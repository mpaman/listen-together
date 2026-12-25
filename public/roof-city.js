// เมืองรอบดาดฟ้า: ตึกบนผังถนนจริง หน้าต่างมองเข้าไปเห็นห้อง ถนนมีรถ ต้นไม้ และไฟทาง
// ทุกอย่างอยู่ไกลเกินเดินถึง จึงเป็นภาพล้วน ไม่มีตัวชน · วาดเป็นชุด (instanced) ทั้งเมืองใช้คำสั่งวาดราวสิบครั้ง
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './lounge-terrain.js';

export const STREET = -18;
// เส้นกลางถนน: แนวเหนือใต้ที่ x = 19 + 38i แนวออกตกที่ z = -26 + 42j (รถไฟฟ้าวิ่งเหนือถนน z -26)
const GRID = { x: 19, px: 38, z: -26, pz: 42, halfX: 4.5, halfZ: 6, walk: 2 };
const REACH = 200;
const VIEW_AXIS = `vec3 toCam = normalize(cameraPosition - vW);`;

const HASH = `
  float ch(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }`;

// ผนังตึก 4 แบบ: 0 ตึกแถวก่ออิฐ 1 กระจกทั้งแผ่น 2 คอนโดมีระเบียง 3 สำนักงานหน้าต่างแถบยาว
const FACADE_COLOR = `
  float glassK = 0.0, glowK = 0.0; vec3 glow = vec3(0.0);
  {
    vec3 n = vN; float roofK = step(0.5, abs(n.y)), side = step(0.5, abs(n.x));
    float W = mix(vSize.x, vSize.z, side), along = mix(vB.x * sign(n.z), -vB.z * sign(n.x), side) + W * 0.5, up = vB.y + vSize.y * 0.5;
    vec4 grime = texture2D(tNoise, vec2(along + vInfo.y * 90.0, up) * 0.035), fine = texture2D(tNoise, vec2(along, up) * 0.21 + vInfo.y);
    if (roofK > 0.5){
      vec4 g = texture2D(tNoise, vW.xz * 0.06 + vInfo.y), f = texture2D(tNoise, vW.xz * 0.5);
      diffuseColor.rgb = mix(vec3(0.30, 0.29, 0.275), vec3(0.42, 0.40, 0.37), g.r) * (0.75 + f.g * 0.45);
      vec2 e = vSize.xz * 0.5 - abs(vB.xz); diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 1.6, min(e.x, e.y)));
    } else {
      float kind = vInfo.x, fh = kind == 0.0 ? 3.4 : 3.1, want = kind == 1.0 ? 1.7 : kind == 2.0 ? 3.9 : kind == 3.0 ? 2.3 : 2.5;
      float cw = W / max(1.0, floor(W / want)); vec2 q = vec2(along / cw, up / fh), cell = floor(q), f = fract(q), fw = max(fwidth(q), vec2(0.0001));
      vec4 r = kind == 1.0 ? vec4(0.03, 0.97, 0.05, 0.95) : kind == 2.0 ? vec4(0.08, 0.92, 0.10, 0.82) : kind == 3.0 ? vec4(0.02, 0.98, 0.30, 0.82) : vec4(0.24, 0.76, 0.24, 0.80);
      vec2 a = smoothstep(r.xz - fw, r.xz + fw, f) * (1.0 - smoothstep(r.yw - fw, r.yw + fw, f)); float win = a.x * a.y;
      // ไกลจนหน้าต่างเล็กกว่าพิกเซลแล้ว ใช้ค่าเฉลี่ยแทน ไม่งั้นตึกระยิบ
      float far = smoothstep(0.35, 0.9, max(fw.x, fw.y)); win = mix(win, (r.y - r.x) * (r.w - r.z), far);
      vec3 wall = diffuseColor.rgb * (0.62 + grime.r * 0.55) * (0.88 + fine.g * 0.24);
      wall *= mix(0.72, 1.0, smoothstep(0.0, 5.0, up)) * mix(1.0, 0.78, smoothstep(0.52, 0.62, grime.g) * 0.8);
      if (kind == 0.0){ // ก้อนอิฐ คิ้วปูน และขอบหน้าต่าง
        vec2 b = vec2(along * 4.0, up * 9.0); b.x += mod(floor(b.y), 2.0) * 0.5; vec2 bf = fract(b), be = smoothstep(vec2(0.0), vec2(0.08, 0.16), bf); float near = 1.0 - smoothstep(0.12, 0.5, fwidth(b.y));
        wall *= mix(1.0, mix(1.25, 0.86 + ch(floor(b)) * 0.26, be.x * be.y), near * step(0.35, vInfo.y));
        float trim = smoothstep(0.045, 0.02, min(abs(f.y - r.z + 0.03), abs(f.y - r.w - 0.03))) * smoothstep(r.x - 0.07, r.x - 0.05, f.x) * smoothstep(r.y + 0.07, r.y + 0.05, f.x); wall = mix(wall, vec3(0.66, 0.62, 0.55), trim * (1.0 - far) * 0.8);
      }
      if (kind == 2.0){ // พื้นระเบียงยื่นกับราวกันตก
        float slab = smoothstep(0.07, 0.05, f.y), rail = step(0.07, f.y) * smoothstep(0.40, 0.385, f.y) * a.x; wall = mix(wall, vec3(0.72, 0.70, 0.66), slab * (1.0 - far));
        win *= 1.0 - rail * 0.45; wall *= 1.0 - smoothstep(0.90, 1.0, f.y) * 0.35;
      }
      float edge = kind == 1.0 ? 0.05 : 0.09, id = ch(cell + vInfo.y * 57.0), id2 = ch(cell * 1.7 + vInfo.y * 31.0);
      // กรอบบานและเสากลางบาน
      vec2 wf = clamp((f - r.xz) / (r.yw - r.xz), 0.0, 1.0); float frame = max(smoothstep(edge * 0.55, 0.0, min(min(wf.x, 1.0 - wf.x), min(wf.y, 1.0 - wf.y))), kind == 1.0 ? 0.0 : smoothstep(0.03, 0.012, abs(wf.x - 0.5))) * (1.0 - far);
      // ยิงเส้นสายตาผ่านกระจกเข้าไปในห้องกล่อง ๆ จึงเห็นผนัง ฝ้า และพื้นห้องเลื่อนตามมุมมอง
      vec3 paint = mix(vec3(0.75, 0.66, 0.54), vec3(0.58, 0.68, 0.74), id2), rc = paint * 0.5;
      if (uRich > 0.5){ // เครื่องช้าใช้ห้องสีเรียบ ไม่ยิงเส้นสายตา
      ${VIEW_AXIS} vec3 tang = mix(vec3(sign(n.z), 0.0, 0.0), vec3(0.0, 0.0, -sign(n.x)), side); vec3 d = -vec3(dot(toCam, tang), toCam.y, -dot(toCam, n));
      d.z = max(dot(toCam, n), 0.02); d.xy = mix(d.xy, vec2(d.x < 0.0 ? -0.001 : 0.001, d.y < 0.0 ? -0.001 : 0.001), step(abs(d.xy), vec2(0.001))); vec3 room = vec3(cw, fh, 4.5), o = vec3(f.x * cw, f.y * fh, 0.0);
      vec3 tt = vec3(((d.x > 0.0 ? room.x : 0.0) - o.x) / d.x, ((d.y > 0.0 ? room.y : 0.0) - o.y) / d.y, room.z / d.z); float th = min(min(tt.x, tt.y), tt.z); vec3 hit = o + d * th;
      rc = paint * (th == tt.z ? 0.75 : th == tt.x ? 0.55 : d.y > 0.0 ? 0.95 : 0.32); if (th == tt.z){ vec2 pic = abs(hit.xy / room.xy - vec2(0.3 + id * 0.4, 0.55)); rc *= 1.0 - 0.55 * step(pic.x, 0.13) * step(pic.y, 0.14); if (hit.y < room.y * (0.24 + id2 * 0.1)) rc *= 0.4; }
      rc *= 1.0 - 0.45 * hit.z / room.z; float curtain = step(0.62, id2) * step(abs(wf.x - 0.5), 0.5) * step(0.5 - (id2 - 0.62) * 1.2, abs(wf.x - 0.5)); rc = mix(rc, vec3(0.80, 0.73, 0.62) * (0.7 + 0.3 * sin(wf.x * 60.0)), curtain); float blind = step(0.8, id) * step(1.0 - fract(id * 9.0) * 0.8, wf.y); rc = mix(rc, vec3(0.75, 0.73, 0.68) * (0.75 + 0.25 * sin(wf.y * 80.0)), blind); rc = mix(rc, paint * 0.55, far); }
      float lit = step(id, vInfo.z) , warm = ch(cell + 9.1); vec3 bulb = mix(vec3(1.0, 0.63, 0.30), warm > 0.8 ? vec3(0.62, 0.82, 1.0) : vec3(1.0, 0.80, 0.52), warm);
      glow = rc * bulb * mix(lit, vInfo.z, far) * (0.8 + id2 * 0.9) * uNight; glassK = win * (1.0 - frame);
      diffuseColor.rgb = mix(wall, mix(rc * 0.16, vec3(0.05, 0.07, 0.085), 0.55), glassK); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.13, 0.135), win * frame);
      diffuseColor.rgb *= 1.0 - glassK * 0.55 * smoothstep(0.75, 1.0, wf.y) * (1.0 - far); glowK = glassK;
      if (vW.y < ${(STREET + 4.2).toFixed(1)} && kind != 1.0){ // ชั้นล่างเป็นร้าน มีป้ายไฟ
        float shop = floor(along / 5.0), hue = ch(vec2(shop, vInfo.y * 77.0)); vec3 sign_ = hue < 0.28 ? vec3(0.62, 0.16, 0.10) : hue < 0.5 ? vec3(0.08, 0.30, 0.30) : hue < 0.72 ? vec3(0.78, 0.50, 0.16) : hue < 0.88 ? vec3(0.12, 0.20, 0.40) : vec3(0.70, 0.62, 0.50); sign_ *= 0.75 + 0.5 * smoothstep(0.62, 0.68, texture2D(tNoise, vec2(along * 0.35, up * 0.5)).r); float board = smoothstep(2.9, 2.95, up) * smoothstep(3.8, 3.75, up); float pane = smoothstep(0.3, 0.35, up) * smoothstep(2.7, 2.65, up) * smoothstep(0.05, 0.08, abs(fract(along / 2.5) - 0.5) * -1.0 + 0.5);
        diffuseColor.rgb = mix(wall, sign_, board); glassK = pane; glowK = 1.0; glow = (sign_ * board * 1.3 + vec3(1.0, 0.76, 0.46) * pane * 0.9) * uNight; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.10, 0.11), pane);
      }
    }
  }`;

function facadeMaterial(landscape, night, rich) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.88 });
  m.userData.env = 0.75;
  landscape.shine(m);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNight: night, uRich: rich, tNoise: landscape.shared.tNoise });
    s.vertexShader = `attribute vec3 aInfo; varying vec3 vB, vW; flat varying vec3 vN, vSize, vInfo; // ค่าคงที่ต่อตึกห้ามเกลี่ย เลขสุ่มจะแกว่งจนหน้าต่างเป็นเม็ด\n${s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSize = vec3(instanceMatrix[0].x, instanceMatrix[1].y, instanceMatrix[2].z); vB = position * vSize; vN = normal; vInfo = aInfo; vW = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;`)}`;
    s.fragmentShader = `varying vec3 vB, vW; flat varying vec3 vN, vSize, vInfo; uniform float uNight, uRich; uniform sampler2D tNoise; ${HASH}\n${s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FACADE_COLOR}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.07, glassK);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow * glowK;')
      // กระจกสะท้อนฟ้าแรงขึ้นตอนมองเฉียง
      .replace('#include <opaque_fragment>', `#ifdef USE_ENVMAP
        outgoingLight += getIBLRadiance(normalize(vViewPosition), normal, 0.08) * glassK * (0.18 + 0.82 * pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0));
      #endif
      #include <opaque_fragment>`)}`;
  };
  return m;
}

// ---------- ผังตึก ----------
const TONES = [[0xb9785a, 0xc99f7c, 0xd8c3a2, 0xa8604a, 0xe0d2bd], [0x6f8794, 0x7f959c, 0x5f7480], [0xe4ddd2, 0xd6cabb, 0xc9d0cf, 0xe8d3bc], [0xcfc6b8, 0xb7bcbc, 0xd9cdb9, 0xa9a59d]];
function planBuildings(rand) {
  const boxes = [], tops = [];
  const box = (x, z, y0, w, h, d, kind, tone, lit, seed) => boxes.push({ x, y: y0 + h / 2, z, w, h, d, kind, tone, lit, seed });
  function building(x, z, w, d, dist) {
    const downtown = Math.exp(-(((x + 70) / 60) ** 2) - ((z + 105) / 55) ** 2) + 0.7 * Math.exp(-(((x - 95) / 40) ** 2) - ((z + 60) / 50) ** 2);
    const near = dist < 48;
    let h = near ? 8 + rand() * 9 : 9 + rand() * 13 + downtown * (14 + rand() * 38) + (rand() > 0.9 ? 12 + rand() * 12 : 0);
    if (z > 20) h = Math.min(h, 20 + rand() * 8);
    let kind = 0;
    if (h > 30) kind = rand() > 0.4 ? 1 : 3;
    else if (h > 15) kind = [2, 3, 2, 0][Math.floor(rand() * 4)];
    const tone = TONES[kind][Math.floor(rand() * TONES[kind].length)], lit = 0.2 + rand() * 0.35, seed = rand();
    box(x, z, STREET, w, h, d, kind, tone, lit, seed);
    let top = STREET + h, tw = w, td = d;
    if (h > 24) for (let i = 0; i < (h > 40 ? 3 : 1); i += 1) { // ตึกสูงสอบเข้าเป็นชั้น เส้นขอบฟ้าจึงไม่เป็นกล่องเรียง
      const up = 4 + rand() * 8;
      tw *= 0.74; td *= 0.74;
      box(x, z, top, tw, up, td, kind, tone, lit, seed);
      top += up;
    }
    tops.push({ x, z, y: top, w: tw, d: td, dist, h });
  }
  for (let i = -5; i <= 5; i += 1) for (let j = -5; j <= 5; j += 1) {
    const cx = i * GRID.px, cz = GRID.z + GRID.pz / 2 + j * GRID.pz, dist = Math.hypot(cx, cz), w = GRID.px - 13.5, d = GRID.pz - 16.5;
    if ((i === 0 && j === 0) || dist > REACH) continue;
    if (i === 1 && j === 0) continue; // ข้างตึกเราเป็นสวนสาธารณะ เปิดมุมมองให้เห็นฟ้า
    const style = rand();
    if (style > 0.82 && dist > 60) building(cx, cz, w * 0.8, d * 0.75, dist);
    else for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const bw = w / 2 - 0.3 - rand() * 1.6, bd = d / 2 - 0.3 - rand() * 2;
      building(cx + sx * w / 4, cz + sz * d / 4, bw, bd, Math.hypot(cx + sx * w / 4, cz + sz * d / 4));
    }
  }
  return { boxes, tops };
}

const dummy = new THREE.Object3D(), tint = new THREE.Color();
function instanced(root, geo, material, items, { cast = false, receive = false } = {}) {
  const mesh = new THREE.InstancedMesh(geo, material, items.length);
  items.forEach((t, i) => {
    dummy.position.set(t.x, t.y, t.z);
    dummy.rotation.set(0, t.ry ?? 0, 0);
    dummy.scale.set(t.w ?? t.s ?? 1, t.h ?? t.s ?? 1, t.d ?? t.s ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (t.color !== undefined) mesh.setColorAt(i, tint.set(t.color));
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  mesh.frustumCulled = false;
  root.add(mesh);
  return mesh;
}

// ---------- ของบนหลังคาตึกข้าง ๆ ----------
function rooftops(root, tops, rand, landscape) {
  const walls = [], units = [], tanks = [], poles = [], beacons = [], green = [];
  for (const { x, z, y, w, d, dist, h } of tops) {
    if (dist < 130) for (const [ww, dd, px, pz] of [[w, 0.3, 0, d / 2 - 0.15], [w, 0.3, 0, 0.15 - d / 2], [0.3, d, w / 2 - 0.15, 0], [0.3, d, 0.15 - w / 2, 0]]) walls.push({ x: x + px, y: y + 0.4, z: z + pz, w: ww, h: 0.8, d: dd, color: 0xb9b2a6 });
    if (dist < 110) {
      units.push({ x: x + (rand() - 0.5) * w * 0.5, y: y + 1.2, z: z + (rand() - 0.5) * d * 0.5, w: 2.4, h: 2.4, d: 2.6, color: 0xc9c0b2 });
      for (let i = 0; i < 4; i += 1) units.push({ x: x + (rand() - 0.5) * (w - 2), y: y + 0.45, z: z + (rand() - 0.5) * (d - 2), w: 1 + rand() * 0.8, h: 0.9, d: 0.8, color: [0xdedbd5, 0xb8bcbd, 0x8f9596][i % 3] });
      if (rand() > 0.45) tanks.push({ x: x + (rand() - 0.5) * (w - 3), y: y + 1.5, z: z + (rand() - 0.5) * (d - 3), w: 1, h: 1, d: 1, color: rand() > 0.5 ? 0xbcc4c8 : 0x5a86a8 });
      if (rand() > 0.55) for (let i = 0; i < 5; i += 1) green.push({ x: x + (rand() - 0.5) * (w - 1.6), y: y + 0.1, z: z + (rand() - 0.5) * (d - 1.6), s: 0.5 + rand() * 0.6, ry: rand() * 6 });
    }
    if (rand() > 0.6 || h > 34) {
      const tall = h > 34 ? 9 : 3;
      poles.push({ x, y: y + tall / 2, z, w: h > 34 ? 2.4 : 1, h: tall, d: h > 34 ? 2.4 : 1 });
      if (h > 26) beacons.push({ x, y: y + tall + 0.2, z });
    }
  }
  const metal = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  landscape.shine(metal);
  instanced(root, new THREE.BoxGeometry(1, 1, 1), metal, [...walls, ...units]);
  instanced(root, new THREE.CylinderGeometry(0.9, 0.9, 2.6, 16), metal, tanks);
  instanced(root, new THREE.CylinderGeometry(0.03, 0.08, 1, 6), new THREE.MeshStandardMaterial({ color: 0x55585a }), poles);
  const red = new THREE.MeshBasicMaterial({ color: 0xff3a24 });
  instanced(root, new THREE.SphereGeometry(0.35, 8, 6), red, beacons);
  return { green, red };
}

// ---------- ป้ายไฟ ----------
const SIGNS = [['ฟังเพลง', '#ff5a4d'], ['กาแฟ', '#ffb35c'], ['โรงแรม', '#5cc8ff'], ['ก๋วยเตี๋ยว', '#ffd84d'], ['แผ่นเสียง', '#ff77b0'], ['โรงหนัง', '#8dff9a'], ['ดอกไม้', '#ff9ad5'], ['ราตรีสวัสดิ์', '#b79bff']];
function signs(root, tops, night) {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 }), g = canvas.getContext('2d');
  SIGNS.forEach(([text, color], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 128;
    g.fillStyle = '#14100f';
    g.fillRect(x, y, 512, 128);
    g.strokeStyle = color;
    g.lineWidth = 5;
    g.strokeRect(x + 10, y + 10, 492, 108);
    g.font = '700 74px "Kanit", "IBM Plex Sans Thai", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 16;
    g.fillText(text, x + 256, y + 68, 460);
    g.shadowBlur = 0;
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, roughness: 0.5 }), frame = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.6, metalness: 0.5 });
  const parts = [], legs = [];
  const close = tops.filter((t) => t.dist > 26 && t.dist < 95 && t.y < 16).sort((a, b) => a.dist - b.dist).filter((_, i) => i % 3 === 0).slice(0, 10);
  close.forEach((t, i) => {
    const geo = new THREE.PlaneGeometry(7.2, 1.8), uv = geo.attributes.uv, k = i % 8, ry = Math.atan2(-t.x, -t.z);
    for (let v = 0; v < 4; v += 1) uv.setXY(v, (uv.getX(v) + (k % 2)) / 2, 1 - (Math.floor(k / 2) + 1 - uv.getY(v)) / 4);
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(t.x, t.y + 3, t.z);
    parts.push(geo.translate(0, 0, 0.12).applyMatrix4(m));
    legs.push(new THREE.BoxGeometry(7.4, 2, 0.16).applyMatrix4(m));
    for (const s of [-2.8, 0, 2.8]) legs.push(new THREE.BoxGeometry(0.14, 2.6, 0.14).translate(s, -1.8, -0.1).applyMatrix4(m), new THREE.BoxGeometry(0.1, 3.4, 0.1).rotateX(0.62).translate(s, -1.6, -1).applyMatrix4(m));
  });
  root.add(new THREE.Mesh(mergeGeometries(parts), face), new THREE.Mesh(mergeGeometries(legs), frame));
  return () => { face.emissiveIntensity = 0.1 + night.value * 1.5; };
}

// ---------- ถนน ----------
function ground(root, landscape, night) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  landscape.shine(m);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNight: night, tNoise: landscape.shared.tNoise });
    s.vertexShader = `varying vec3 vW;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;')}`;
    s.fragmentShader = `varying vec3 vW; uniform float uNight; uniform sampler2D tNoise; ${HASH}\n${s.fragmentShader
      .replace('#include <color_fragment>', `
        vec2 per = vec2(${GRID.px}.0, ${GRID.pz}.0), rel = mod(vW.xz - vec2(${GRID.x}.0, ${GRID.z}.0) + per * 0.5, per) - per * 0.5, ad = abs(rel), hw = vec2(${GRID.halfX}, ${GRID.halfZ}.0), block = floor((vW.xz - vec2(${GRID.x}.0, ${GRID.z}.0)) / per);
        vec2 fw = fwidth(vW.xz); vec4 big = texture2D(tNoise, vW.xz * 0.02), fine = texture2D(tNoise, vW.xz * 0.3); vec2 inside = step(ad, hw); float road = max(inside.x, inside.y), cross_ = inside.x * inside.y, walk = max(step(ad.x, hw.x + 2.0), step(ad.y, hw.y + 2.0)) * (1.0 - road);
        vec3 asphalt = vec3(0.115, 0.117, 0.122) * (0.72 + big.r * 0.45 + fine.g * 0.3); asphalt = mix(asphalt, vec3(0.075), smoothstep(0.60, 0.64, big.g) * 0.6);
        // เส้นกลาง เส้นขอบ และทางม้าลายก่อนถึงแยก
        float ns = inside.x * (1.0 - inside.y), ew = inside.y * (1.0 - inside.x), blur = 0.06;
        float dashX = smoothstep(0.10 + fw.x, 0.10, ad.x) * step(0.5, fract(vW.z / 5.0)), dashZ = smoothstep(0.10 + fw.y, 0.10, abs(ad.y - 2.7)) * step(0.5, fract(vW.x / 5.0)) + smoothstep(0.09 + fw.y, 0.09, abs(ad.y - 0.18));
        float line = ns * max(dashX, smoothstep(0.08 + fw.x, 0.08, abs(ad.x - 4.2))) + ew * max(dashZ, smoothstep(0.08 + fw.y, 0.08, abs(ad.y - 5.7)));
        float zn = ns * step(ad.y, hw.y + 4.0) * step(hw.y + 1.0, ad.y) * step(0.5, fract(vW.x / 1.1)), ze = ew * step(ad.x, hw.x + 4.0) * step(hw.x + 1.0, ad.x) * step(0.5, fract(vW.z / 1.1));
        vec3 c = mix(asphalt, vec3(0.62, 0.61, 0.57) * (0.7 + fine.r * 0.4), clamp(max(line, max(zn, ze)), 0.0, 1.0) * 0.8);
        vec2 slab = abs(fract(vW.xz / 1.2) - 0.5); vec3 pave = vec3(0.42, 0.40, 0.375) * (0.8 + fine.r * 0.35) * (1.0 - 0.3 * smoothstep(0.46, 0.49, max(slab.x, slab.y)) * (1.0 - smoothstep(0.2, 0.8, fw.x))); c = mix(c, pave, walk);
        float lot = (1.0 - road) * (1.0 - walk); vec3 yard = mix(vec3(0.33, 0.315, 0.29), vec3(0.085, 0.135, 0.045), step(0.72, ch(block + 3.0))) * (0.75 + big.r * 0.4 + fine.g * 0.3);
        if (block == vec2(0.0)) { yard = mix(vec3(0.10, 0.165, 0.05), vec3(0.16, 0.22, 0.075), big.r) * (0.7 + fine.g * 0.7); vec2 pc = vW.xz - vec2(38.0, -5.0); float path = min(abs(length(pc) - 6.0), abs(abs(pc.x) - abs(pc.y)) + step(length(pc), 6.0) * 9.0); yard = mix(yard, vec3(0.45, 0.40, 0.33), smoothstep(1.0, 0.8, path)); yard = mix(yard, vec3(0.05, 0.11, 0.12), smoothstep(3.1, 2.9, length(pc))); }
        c = mix(c, yard, lot); diffuseColor.rgb = c;
        // วงแสงใต้ไฟทาง ตรงตำแหน่งเดียวกับเสาจริง
        vec2 lp = vec2(ad.x - hw.x - 0.9, mod(vW.z, 14.0) - 7.0), lq = vec2(mod(vW.x, 14.0) - 7.0, ad.y - hw.y - 0.9); float pool = exp(-dot(lp, lp) * 0.045) + exp(-dot(lq, lq) * 0.045);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (c + 0.03) * vec3(1.0, 0.64, 0.32) * pool * uNight * 2.2;')}`;
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2.6, REACH * 2.6).rotateX(-Math.PI / 2), m);
  mesh.position.y = STREET;
  root.add(mesh);
}

function streetThings(root, landscape, night, rand) {
  const posts = [], trees = [];
  const lines = (at, gap, half) => Array.from({ length: 9 }, (_, i) => at + (i - 4) * gap).filter((v) => Math.abs(v) < 110).flatMap((v) => [v - half - 0.9, v + half + 0.9]);
  const crossing = (v, at, gap, half) => Math.abs(((v - at + gap / 2) % gap + gap) % gap - gap / 2) < half + 2.4;
  for (const x of lines(GRID.x, GRID.px, GRID.halfX)) for (let z = -105; z < 105; z += 7) {
    if (crossing(z, GRID.z, GRID.pz, GRID.halfZ)) continue;
    if (z % 14 === 0) trees.push({ x, y: STREET, z: z + rand(), s: 1.5 + rand() * 0.8, ry: rand() * 6 });
    else posts.push({ x, y: STREET, z, ry: 0 });
  }
  for (const z of lines(GRID.z, GRID.pz, GRID.halfZ)) for (let x = -105; x < 105; x += 7) {
    if (crossing(x, GRID.x, GRID.px, GRID.halfX)) continue;
    if (x % 14 === 0) trees.push({ x: x + rand(), y: STREET, z, s: 1.5 + rand() * 0.8, ry: rand() * 6 });
    else posts.push({ x, y: STREET, z, ry: Math.PI / 2 });
  }
  for (let i = 0; i < 26; i += 1) { // ต้นไม้ใหญ่ในสวนข้างตึก
    const a = rand() * 6.28, r = 7.5 + rand() * 4;
    trees.push({ x: 38 + Math.cos(a) * r, y: STREET, z: -5 + Math.sin(a) * r, s: 2 + rand() * 1.4, ry: a });
  }
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3d3f, roughness: 0.6 }), head = new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb469 });
  instanced(root, mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 5.4, 6).translate(0, 2.7, 0), new THREE.BoxGeometry(1.7, 0.08, 0.1).translate(0, 5.4, 0)]), iron, posts);
  instanced(root, mergeGeometries([-0.75, 0.75].map((x) => new THREE.BoxGeometry(0.42, 0.1, 0.2).translate(x, 5.32, 0))), head, posts);
  const puffs = [[0, 2.4, 0, 1], [0.7, 2.1, 0.2, 0.7], [-0.6, 2.2, -0.4, 0.75], [0.1, 2, 0.75, 0.65]].map(([x, y, z, r]) => ({ x, y, z, rx: r, ry: r * 0.8, rz: r, n: 26, size: 0.42 }));
  instanced(root, landscape.leaves(puffs, 8, { x: 0, y: 2.2, z: 0 }), landscape.leafCards('round', [0x1f3814, 0x486827, 0x8a9d49]), trees);
  instanced(root, new THREE.CylinderGeometry(0.07, 0.12, 1.9, 6).translate(0, 0.95, 0), new THREE.MeshStandardMaterial({ color: 0x4d3a2c, roughness: 1 }), trees);
  return () => { head.emissiveIntensity = night.value * 3; };
}

// ---------- รถบนถนน ----------
const PAINT = [0xf2f0ea, 0x1d1f22, 0xb9bec2, 0xd8579a, 0x2f8f57, 0xf0c22e, 0x8f1f1c, 0x27476e, 0xe8761e];
function traffic(root, night, rand) {
  const colored = (geo, color) => {
    const c = new THREE.Color(color), g = geo.toNonIndexed();
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c.toArray()).flat(), 3));
    return g;
  };
  const shell = new THREE.BoxGeometry(3.1, 0.62, 1.66, 1, 1, 1), p = shell.attributes.position;
  for (let i = 0; i < p.count; i += 1) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.62, p.getY(i), p.getZ(i) * 0.84);
  shell.computeVertexNormals();
  const parts = [colored(new THREE.BoxGeometry(4.3, 0.62, 1.8).translate(0, 0.62, 0), 0xffffff), colored(shell.clone().translate(-0.2, 1.22, 0), 0x10151a), colored(new THREE.BoxGeometry(1.8, 0.05, 1.36).translate(-0.2, 1.55, 0), 0xffffff)];
  for (const x of [-1.35, 1.35]) for (const z of [-0.85, 0.85]) parts.push(colored(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 10).rotateX(Math.PI / 2).translate(x, 0.33, z), 0x15151a));
  const lampParts = [];
  for (const z of [-0.62, 0.62]) lampParts.push(colored(new THREE.BoxGeometry(0.06, 0.18, 0.36).translate(2.17, 0.68, z), 0xfff1cf), colored(new THREE.BoxGeometry(0.06, 0.16, 0.36).translate(-2.17, 0.72, z), 0xff2a18));
  const count = 84, body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25 }), light = new THREE.MeshBasicMaterial({ vertexColors: true });
  const cars = new THREE.InstancedMesh(mergeGeometries(parts), body, count), lamps = new THREE.InstancedMesh(mergeGeometries(lampParts), light, count);
  lamps.instanceMatrix = cars.instanceMatrix; // ไฟติดรถคันเดิม ใช้ตำแหน่งชุดเดียวกัน
  const beam = new THREE.MeshBasicMaterial({ color: 0xffdf9e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const beams = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(2.6, 1, 1.2).translate(4.6, 0.06, 0), beam, count);
  beams.instanceMatrix = cars.instanceMatrix;
  const plan = Array.from({ length: count }, (_, i) => {
    const ew = i % 5 < 3, dir = i % 2 ? 1 : -1, row = Math.floor(rand() * 4) - 1;
    cars.setColorAt(i, tint.set(PAINT[Math.floor(rand() * PAINT.length)]));
    const line = ew ? GRID.z + (row - (row === 2 ? 2 : 0)) * GRID.pz : GRID.x + (row - 1) * GRID.px, lane = ew ? [1.4, 4.2][Math.floor(rand() * 2)] : 2.2;
    return { ew, dir, line: line + (ew ? 1 : -1) * dir * lane, from: rand() * REACH * 2, speed: 5 + (ew ? lane : 0) * 0.8 };
  });
  for (const m of [cars, lamps, beams]) { m.frustumCulled = false; root.add(m); }
  return (time) => {
    plan.forEach(({ ew, dir, line, from, speed }, i) => {
      const along = ((from + time * speed) % (REACH * 2) - REACH) * dir;
      dummy.scale.setScalar(1);
      dummy.position.set(ew ? along : line, STREET, ew ? line : along);
      dummy.rotation.set(0, ew ? (dir > 0 ? 0 : Math.PI) : -dir * Math.PI / 2, 0);
      dummy.updateMatrix();
      cars.setMatrixAt(i, dummy.matrix);
    });
    cars.instanceMatrix.needsUpdate = true;
    light.color.setScalar(0.35 + night.value * 2.2);
    beam.opacity = night.value * 0.16;
  };
}

// นกบินเป็นฝูงตอนกลางวัน กระพือใน shader
function birds(root, rand) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0, 0, -0.22, 0.75, 0, -0.1, 0, 0, 0.28, -0.75, 0, -0.1, 0, 0, -0.22], 3));
  const m = new THREE.MeshBasicMaterial({ color: 0x2c2f36, side: THREE.DoubleSide }), clock = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.clock = clock;
    s.vertexShader = `uniform float clock;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += abs(position.x) * (0.25 + 0.75 * sin(clock * 9.0 + instanceMatrix[3].x * 1.7 + instanceMatrix[3].z));')}`;
  };
  const mesh = instanced(root, g, m, Array.from({ length: 17 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.5 + rand(), y: rand() * 1.5, z: -Math.ceil(i / 2) * 1.3 + rand(), s: 0.8 + rand() * 0.4 })));
  mesh.userData.live = true;
  return (time, night) => {
    clock.value = time;
    const a = time * 0.05;
    mesh.position.set(Math.cos(a) * 62, 15 + Math.sin(time * 0.13) * 3, Math.sin(a) * 52);
    mesh.rotation.y = -a;
    mesh.visible = night < 0.7;
  };
}

export function buildCity(root, { landscape }) {
  const rand = rng(41), night = { value: 0 }, rich = { value: 1 }, { boxes, tops } = planBuildings(rand);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap((b) => [b.kind, b.seed, b.lit])), 3));
  instanced(root, geo, facadeMaterial(landscape, night, rich), boxes.map((b) => ({ ...b, color: b.tone })));
  ground(root, landscape, night);
  const { green, red } = rooftops(root, tops, rand, landscape);
  const puff = [{ x: 0, y: 0.5, z: 0, rx: 0.9, ry: 0.7, rz: 0.9, n: 40, size: 0.36 }];
  instanced(root, landscape.leaves(puff, 3), landscape.leafCards('round', [0x26381a, 0x556c2c, 0x98a352]), green);
  const each = [signs(root, tops, night), streetThings(root, landscape, night, rand), traffic(root, night, rand)], flock = birds(root, rand);
  return {
    quality(q) { rich.value = q.surface ? 1 : 0; },
    update(time, dark) {
      night.value = dark;
      for (const run of each) run(time);
      flock(time, dark);
      red.color.setRGB(0.25 + 2.4 * dark * (Math.sin(time * 2.4) > 0.2 ? 1 : 0.1), 0.06, 0.04); // ไฟเตือนเครื่องบินบนยอดตึกกะพริบช้า ๆ
    },
  };
}
