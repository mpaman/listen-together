// เมืองรอบดาดฟ้า: ตึกบนผังถนนจริง หน้าต่างมองเข้าไปเห็นห้อง ถนนมีรถ ต้นไม้ และไฟทาง
// ทุกอย่างอยู่ไกลเกินเดินถึง จึงเป็นภาพล้วน ไม่มีตัวชน · วาดเป็นชุด (instanced) ทั้งเมืองใช้คำสั่งวาดราวสิบครั้ง
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './lounge-terrain.js';

import { ASOK, DISTRICT_YAW, REACH, STATION, SOIS, STREET, SUKHUMVIT, SLOPE, asokX, soiX } from './roof-district.js';
import { curtainWalls, districtSigns } from './roof-facades.js';
import { distantCity, structuralMaterial } from './roof-structure.js';
import { landmarks } from './roof-landmarks.js';

const VIEW_AXIS = `vec3 toCam = normalize((cameraPosition - vW) * mat3(modelMatrix));`;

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
    s.fragmentShader = `varying vec3 vB, vW; flat varying vec3 vN, vSize, vInfo; uniform float uNight, uRich; uniform mat4 modelMatrix; uniform sampler2D tNoise; ${HASH}\n${s.fragmentShader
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
// อาคารแวดล้อมที่ไม่มีข้อมูลรายหลังใช้ผังประจำที่ เว้นเขตราง ถนน และที่ดินของตึกหลัก
function inLandmark(x,z,margin) {
  const lots = [
    [0,0,36,36], [65,20,37,48], [38,-116,49,55], [166,-126,69,64],
    [100,-260,32,39], [381,-115,58,57], [395,21,39,37],
    [-187,-98,24,31], [245,-345,34,36], [-114,3,35,42],
  ];
  return lots.some(([a,b,w,d]) => Math.abs(x-a)<w+margin && Math.abs(z-b)<d+margin);
}

function planBuildings(rand) {
  const boxes = [], tops = [];
  function lot(x,z,size) {
    const half = size / 2, dist = Math.hypot(x,z), cross = z-SUKHUMVIT;
    if (dist > REACH || Math.abs(cross)<half+16 || Math.abs(x-asokX(z))<half*1.4+17) return;
    if (SOIS.some(s => cross*s.side>0 && Math.abs(x-soiX(s,z))<half*1.3+4)) return;
    if (inLandmark(x,z,half)) return;
    const high = dist>165 && rand() < (dist>310 ? 0.39 : 0.17);
    const kind = high ? (rand() > 0.53 ? 1 : 2) : (rand() > 0.6 ? 0 : 3);
    const tone = TONES[kind][Math.floor(rand()*TONES[kind].length)];
    let w = size*(0.71+rand()*0.25), d = size*(0.74+rand()*0.22);
    const h = high ? 53 + rand()*111 : 9 + Math.floor(rand()*6)*3.3;
    const seed = rand(), lit = 0.2+rand()*0.36;
    boxes.push({x,y:STREET+h/2,z,w,h,d,kind,tone,seed,lit});
    let y = STREET+h;
    if (high) {
      w*=0.71;
      d*=0.71;
      boxes.push({x,y:y+3,z,w,h:6,d,kind,tone,seed,lit});
      y+=6;
    }
    tops.push({x,z,y,w,d,h,dist});
  }
  for (let x=-490; x<=490; x+=35) for (let z=-490; z<=490; z+=35) {
    if (Math.hypot(x,z)>255) lot(x,z,34);
    else for (const i of [-8.75,8.75]) for (const j of [-8.75,8.75]) lot(x+i,z+j,17);
  }
  // แนวถนนไกลออกไปเห็นกลุ่มอาคารซ้อนชั้นหลังแยก
  for (const z of [-87,-121,-164,-221,-244,12,72]) {
    const h = 79 + rand()*72;
    boxes.push({x:465,y:STREET+h/2,z,w:34,h,d:23,kind:2,tone:0xa7b6be,seed:rand(),lit:0.35});
  }
  // เมืองไกลใช้เพียงเงาอาคารและแถบไฟหลายระยะ เพื่อไม่ให้เห็นขอบพื้นเป็นเส้นตรง
  for (let i=0; i<132; i++) {
    const a = i*2.4, radius = 397+rand()*88;
    const x = radius*Math.sin(a), z = radius*Math.cos(a);
    if (Math.abs(z-SUKHUMVIT)<32 || Math.abs(x-asokX(z))<33 || inLandmark(x,z,16)) continue;
    const h = 86+rand()*106;
    boxes.push({x,y:STREET+h/2,z,w:14+rand()*18,h,d:22,kind:i%2+1,tone:0x88959f,seed:rand(),lit:0.4});
  }
  // ให้เมืองต่อเนื่องตามแนวรางไปถึงระยะหมอกโดยไม่ขวางช่องทางวิ่ง
  for (const [x,z,h,w,d] of [[345,-13,64,16,20],[373,-15,47,20,21],[425,-15,94,22,25],
    [454,-21,133,23,15],[487,-23,97,18,16],[465,-68,156,34,15],[499,-71,108,24,18],
    [514,-61,119,13,11],[522,-30,142,19,14],[548,-26,108,28,12]]) {
    boxes.push({x,y:STREET+h/2,z,w,d,h,kind:3,tone:0x798490,seed:rand(),lit:.43});
  }
  for (let i=0;i<9;i++) {
    const h = 9.2+3.4*(i%3);
    boxes.push({x:199+i*8.4,y:STREET+h*.5,z:-21,w:8.16,d:13,h,kind:0,tone:TONES[0][i%5],seed:rand(),lit:.51});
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
  mesh.computeBoundingSphere();
  root.add(mesh);
  return mesh;
}

// ---------- ของบนหลังคาตึกข้าง ๆ ----------
function rooftops(root, tops, rand, landscape) {
  const walls = [], units = [], tanks = [], poles = [], beacons = [], green = [];
  for (const { x, z, y, w, d, dist, h } of tops) {
    if (dist < 230) for (const [ww, dd, px, pz] of [[w, 0.3, 0, d / 2 - 0.15], [w, 0.3, 0, 0.15 - d / 2], [0.3, d, w / 2 - 0.15, 0], [0.3, d, 0.15 - w / 2, 0]]) walls.push({ x: x + px, y: y + 0.4, z: z + pz, w: ww, h: 0.8, d: dd, color: 0xb9b2a6 });
    if (dist < 218) {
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

// ผิวถนนคำนวณในพิกัดท้องถิ่นเดียวกับราง รถ และเสาไฟ แม้หมุนย่านทั้งย่านเข้าหากล้อง
function ground(root, landscape, night) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  landscape.shine(m);
  const streets = SOIS.map((s) => {
    const dx = soiX(s,SUKHUMVIT+1)-s.x;
    return `if (q.y * ${s.side.toFixed(1)} > 0.0) soi = min(soi, abs(q.x - (${s.x.toFixed(1)} + q.y * ${dx.toFixed(3)})));`;
  }).join('\n');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uNight: night, tNoise: landscape.shared.tNoise });
    s.vertexShader = 'varying vec2 vRoad;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = position.xz;');
    s.fragmentShader = `varying vec2 vRoad; uniform float uNight; uniform sampler2D tNoise;\n` + s.fragmentShader
      .replace('#include <color_fragment>', `
        vec2 q = vRoad - vec2(0.0,${SUKHUMVIT.toFixed(1)});
        float side = q.x - ${ASOK.toFixed(1)} - q.y * ${SLOPE}, soi = 900.0;
        ${streets}
        vec2 ad = abs(vec2(side,q.y));
        float af = min(ad.x,ad.y), rd = min(af-12.0,soi-3.3);
        vec3 noise = texture2D(tNoise,vRoad*0.016).rgb;
        vec3 c = mix(vec3(0.15,0.15,0.135),vec3(0.08,0.135,0.06),smoothstep(0.47,0.57,noise.r));
        c *= 0.77+0.48*noise.g;
        if (rd<2.8) c = vec3(0.38,0.36,0.32)*(0.89+noise.b*0.24);
        if (rd<0.0) {
          c = vec3(0.069,0.078,0.086)*(0.8+0.32*noise.r);
          if (af<12.0 && max(ad.x,ad.y)>13.0) {
            float along = ad.y<ad.x ? q.x : q.y;
            float band = abs(fract((af-1.3)/3.5+0.5)-0.5)*3.5;
            float line = (1.0-smoothstep(0.08,0.16+fwidth(af),band))*step(0.48,fract(along*0.16));
            float crossing = step(max(ad.x,ad.y),18.0)*step(0.48,fract(af*0.77));
            c = mix(c,vec3(0.69),0.62*max(line,crossing));
            if (af < 1.3 || af>11.64) c = vec3(0.64,0.39,0.05);
            if (af < 1.06) c = vec3(0.145,0.158,0.13);
          }
        }
        vec2 v = vec2(abs(q.y)-12.8,mod(q.x+10.0,20.0)-10.0);
        float pool = exp(-dot(v,v)*0.035);
        // เงาทอดใต้สถานีและทางเดินแยกตัวรางออกจากพื้นถนน โดยไม่กินพื้นที่แผนที่เงาของผู้เล่น
        float canopy = (1.-smoothstep(7.,12.,abs(q.y-1.5)))*(1.-smoothstep(50.,61.,abs(q.x-${STATION.toFixed(1)})));
        float track = (1.-smoothstep(3.8,7.2,abs(q.y-1.8)));
        float plaza = length(max(abs(vRoad-vec2(171.,-127.))-vec2(60.,57.),0.));
        if (plaza<9. && rd>0.) {
          vec2 joints = abs(fract(vRoad*.71)-.5);
          float cracks = smoothstep(.0,.035,min(joints.x,joints.y));
          c = vec3(.37,.344,.30)*(.74+.23*cracks)*(.68+.47*noise.b);
        }
        float shadow = smoothstep(.0,12.,plaza);
        c *= (.43+.57*shadow)*(1.-.51*max(canopy,track));
        float lane = abs(fract((af-1.3)/3.5)-.5);
        if (rd<0.) c *= (.87+.22*texture2D(tNoise,vRoad*vec2(.08,.9)).g)*(.92+.08*smoothstep(.0,.09,abs(lane-.23)));
        diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(0.37,0.21,0.09)*pool*uNight;');
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1200,1200).rotateX(-Math.PI/2),m);
  mesh.position.y = STREET;
  root.add(mesh);
}

function streetThings(root, landscape, night, rand, crowns) {
  const posts = [], trees = [];
  const tree = (x,z) => trees.push({ x,y:STREET,z,s:1.45+rand()*1.3,ry:rand()*6 });
  for (const s of [-1,1]) {
    for (let x=-400; x<430; x+=10) {
      const z = SUKHUMVIT+s*12.8;
      if (Math.abs(x-asokX(z))<21 || SOIS.some(r => r.side===s && Math.abs(x-soiX(r,z))<5)) continue;
      if (x%20===0) posts.push({ x,y:STREET,z,ry:Math.PI/2 });
      else if (x<120 || x>265) tree(x,z+2*s);
    }
    for (let z=-350; z<300; z+=16) {
      if (Math.abs(z-SUKHUMVIT)<20) continue;
      tree(asokX(z)+s*17,z);
      posts.push({x:asokX(z)+s*14.5,y:STREET,z,ry:0});
    }
  }
  for(let x=93;x<295;x+=6.6) {
    tree(x,-60.3-.95*rand());
    if(x>147) tree(x,-30.5+rand()*.83);
  }
  for (let i=0; i<52; i++) {
    const x = 82+rand()*10;
    tree(x,-68-rand()*44);
  }
  for (let i=0; i<75; i++) tree(rand()*260-135,70+rand()*120);
  const iron = new THREE.MeshStandardMaterial({ color: 0x3a3d3f, roughness: 0.6 }), head = new THREE.MeshStandardMaterial({ color: 0xffe2b8, emissive: 0xffb469 });
  instanced(root, mergeGeometries([new THREE.CylinderGeometry(0.06, 0.1, 5.4, 6).translate(0, 2.7, 0), new THREE.BoxGeometry(1.7, 0.08, 0.1).translate(0, 5.4, 0)]), iron, posts);
  instanced(root, mergeGeometries([-0.75, 0.75].map((x) => new THREE.BoxGeometry(0.42, 0.1, 0.2).translate(x, 5.32, 0))), head, posts);
  const puffs = [[0, 2.4, 0, 1], [0.7, 2.1, 0.2, 0.7], [-0.6, 2.2, -0.4, 0.75], [0.1, 2, 0.75, 0.65]].map(([x, y, z, r]) => ({ x, y, z, rx: r, ry: r * 0.8, rz: r, n: 26, size: 0.42 }));
  // ปื้นเงาฟุ้งที่โคนต้นไม้ช่วยให้เห็นจุดสัมผัสพื้นแม้ลดระดับเงาของฉาก
  const shade = new THREE.MeshBasicMaterial({color:0x121e14,opacity:.61,transparent:true,depthWrite:false});
  shade.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec2 vShade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShade=position.xz;');
    s.fragmentShader = 'varying vec2 vShade;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=1.-smoothstep(.0,1.,dot(vShade,vShade));\n#include <opaque_fragment>');
  };
  const patches = [...trees,...crowns].map(t=>({...t,y:t.y-(t.h??0)+.065,w:(t.w??t.s)*1.7,d:(t.d??t.s)*1.4}));
  instanced(root,new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),shade,patches);
  instanced(root, landscape.leaves(puffs, 8, { x: 0, y: 2.2, z: 0 }), landscape.leafCards('round', [0x1f3814, 0x486827, 0x8a9d49]), trees);
  const canopy = puffs.map(p => ({...p, y:p.y-1.66, n:23, size:.51}));
  instanced(root, landscape.leaves(canopy, 13, {x:0,y:.55,z:0}, false),
    landscape.leafCards('round',[0x112718,0x436d30,0x98ac5d]), crowns);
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
  for (const s of [-1,1]) {
    parts.push(colored(new THREE.BoxGeometry(.09,.62,.068).translate(-.19,1.20,s*.77),0x333840));
    parts.push(colored(new THREE.BoxGeometry(.23,.12,.22).translate(.92,1.05,s*.92),0xafb0b4));
    parts.push(colored(new THREE.BoxGeometry(3.75,.067,.06).translate(0,.43,s*.90),0x303743));
  }
  parts.push(colored(new THREE.BoxGeometry(.065,.21,.85).translate(2.15,.59,0),0x1c2025));
  parts.push(colored(new THREE.BoxGeometry(.057,.14,.47).translate(-2.15,.59,0),0xc7c9c5));
  const lampParts = [];
  for (const z of [-0.62, 0.62]) lampParts.push(colored(new THREE.BoxGeometry(0.06, 0.18, 0.36).translate(2.17, 0.68, z), 0xfff1cf), colored(new THREE.BoxGeometry(0.06, 0.16, 0.36).translate(-2.17, 0.72, z), 0xff2a18));
  const count = 192, body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.25 }), light = new THREE.MeshBasicMaterial({ vertexColors: true });
  const cars = new THREE.InstancedMesh(mergeGeometries(parts), body, count), lamps = new THREE.InstancedMesh(mergeGeometries(lampParts), light, count);
  lamps.instanceMatrix = cars.instanceMatrix; // ไฟติดรถคันเดิม ใช้ตำแหน่งชุดเดียวกัน
  const beam = new THREE.MeshBasicMaterial({ color: 0xffdf9e, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const beams = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2).scale(2.6, 1, 1.2).translate(4.6, 0.06, 0), beam, count);
  beams.instanceMatrix = cars.instanceMatrix;
  const plan = Array.from({length:count}, (_,i) => {
    const ew = i%2===0, dir = i%4<2 ? 1 : -1;
    const lane = Math.floor(i/4)%3;
    const shift = (3+lane*3.5)*dir;
    cars.setColorAt(i,tint.set(PAINT[Math.floor(rand()*PAINT.length)]));
    const from = Math.floor(i/12)*62+rand()*37;
    const speed = 7+(2-lane)*1.9;
    const rotation = (dir<0 ? Math.PI : 0) - (ew ? 0 : Math.atan2(1,SLOPE));
    return {ew,dir,shift,from,speed,rotation};
  });
  for (const m of [cars, lamps, beams]) { m.frustumCulled = false; m.userData.live = true; root.add(m); }
  return (time) => {
    plan.forEach(({ew,dir,shift,from,speed,rotation},i) => {
      const along = ((from+time*speed)%992-496)*dir;
      dummy.scale.setScalar(1);
      dummy.position.set(ew ? along : asokX(along)+shift,STREET,ew ? SUKHUMVIT-shift : along);
      dummy.rotation.set(0,rotation,0);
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

export function buildCity(parent, { landscape }) {
  const root = new THREE.Group();
  root.rotation.y = DISTRICT_YAW;
  root.name = 'Asok';
  parent.add(root);
  const rand = rng(41), night = { value: 0 }, rich = { value: 1 }, { boxes, tops } = planBuildings(rand);
  distantCity(root,night);
  const walls = curtainWalls(root,night,landscape,rich);
  const {solids,lights,boards,poles,crowns} = landmarks(walls.wall);
  walls.finish();
  const trim = structuralMaterial(landscape);
  const glow = new THREE.MeshBasicMaterial();
  instanced(root,new THREE.BoxGeometry(),trim,solids);
  instanced(root,new THREE.CylinderGeometry(1,1,1,24),trim,poles);
  instanced(root,new THREE.BoxGeometry(),glow,lights);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap((b) => [b.kind, b.seed, b.lit])), 3));
  instanced(root, geo, facadeMaterial(landscape, night, rich), boxes.map((b) => ({ ...b, color: b.tone })));
  ground(root, landscape, night);
  const { green, red } = rooftops(root, tops, rand, landscape);
  const puff = [{ x: 0, y: 0.5, z: 0, rx: 0.9, ry: 0.7, rz: 0.9, n: 40, size: 0.36 }];
  instanced(root, landscape.leaves(puff, 3), landscape.leafCards('round', [0x26381a, 0x556c2c, 0x98a352]), green);
  const each = [districtSigns(root,night,boards), streetThings(root, landscape, night, rand, crowns), traffic(root, night, rand)], flock = birds(root, rand);
  return {
    root,
    quality(q) { rich.value = q.surface ? 1 : 0; },
    update(time, dark) {
      night.value = dark;
      glow.color.setScalar(0.85+dark*1.4);
      for (const run of each) run(time);
      flock(time, dark);
      red.color.setRGB(0.25 + 2.4 * dark * (Math.sin(time * 2.4) > 0.2 ? 1 : 0.1), 0.06, 0.04); // ไฟเตือนเครื่องบินบนยอดตึกกะพริบช้า ๆ
    },
  };
}
