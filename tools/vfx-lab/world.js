// ฉากของแล็บ 1 ชุด: พื้นลานตามแผนที่จริง แสงเท่าในเกม และคนสู้สองคน
import * as THREE from 'three';
import { createAvatar } from '/lounge-model.js';

// สีพื้นคัดมาจาก MAP_THEMES ใน lounge-duel.js · sky = ช่วงเวลาที่ทำให้เทียบพื้นมืด/สว่างได้
export const THEMES = {
  stone: { name: 'ลานหิน', tiles: [0x5a6988, 0x4a5675], center: 0xb55088, wall: 0x3a4466, sky: 0x26304a },
  ruins: { name: 'ซากปราสาท', tiles: [0xc28569, 0xb07258], center: 0xe4a672, wall: 0x8f563b, sky: 0xf0c9a0 },
  snow: { name: 'ทุ่งหิมะ', tiles: [0xe8f1ff, 0xd4e3f5], center: 0x8bd3e6, wall: 0x9badb7, sky: 0xcfe6f7 },
};
const LOOKS = [
  { v: 2, sex: 0, hair: 1, hairColor: 0, skin: 0, mood: 0, glasses: 0, fit: 0 },
  { v: 2, sex: 1, hair: 6, hairColor: 2, skin: 1, mood: 0, glasses: 0, fit: 0 },
];
const HOME = [{ x: 0, z: 0, ry: 0 }, { x: 0, z: 1.7, ry: Math.PI }];

function buildFloor(scene) {
  const n = 18;
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.97, 0.1, 0.97), new THREE.MeshLambertMaterial(), n * n);
  const wall = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.9, 0.5), new THREE.MeshLambertMaterial(), n * 4);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial());
  const m = new THREE.Matrix4();
  base.position.y = -0.06;
  tiles.receiveShadow = base.receiveShadow = true;
  let i = 0;
  for (let x = 0; x < n; x += 1) for (let z = 0; z < n; z += 1) tiles.setMatrixAt(i++, m.makeTranslation(x - 8.5, -0.05, z - 8.5));
  i = 0;
  for (let side = 0; side < 4; side += 1) for (let k = 0; k < n; k += 1) {
    m.makeRotationY((side * Math.PI) / 2).multiply(new THREE.Matrix4().makeTranslation(k - 8.5, 0.4, 9.3));
    wall.setMatrixAt(i++, m);
  }
  scene.add(tiles, wall, base);
  return (theme) => {
    const c = new THREE.Color();
    for (let x = 0; x < n; x += 1) for (let z = 0; z < n; z += 1) {
      const middle = Math.max(Math.abs(x - 8.5), Math.abs(z - 8.5)) < 1.6;
      tiles.setColorAt(x * n + z, c.setHex(middle ? theme.center : theme.tiles[(x + z) % 2]).multiplyScalar(0.92 + ((x * 7 + z * 13) % 5) * 0.03));
    }
    tiles.instanceColor.needsUpdate = true;
    wall.material.color.setHex(theme.wall);
    base.material.color.setHex(theme.tiles[1]);
    scene.background = new THREE.Color(theme.sky);
    scene.fog = new THREE.Fog(theme.sky, 26, 46);
  };
}

export function createWorld(makeSystem, clock) {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.2);
  sun.position.set(5, 11, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  scene.add(sun, new THREE.HemisphereLight(0xc7d6ff, 0x4a5a32, 1.5));
  const paint = buildFloor(scene);
  paint(THEMES.stone);

  // โครงเดียวกับ entry ใน lounge.js ที่ลานประลองใช้
  const actors = LOOKS.map((look, i) => {
    const av = createAvatar(look);
    scene.add(av.root);
    return { id: `f${i}`, pos: new THREE.Vector3(), ry: 0, viewY: 0, av, kind: null, motion: null, guard: false };
  });
  const system = makeSystem(scene);

  async function dress(kinds) {
    kinds.forEach((kind, i) => {
      const a = actors[i];
      if (a.kind === kind) return;
      a.kind = kind;
      a.av.setArenaClass(kind, i === 1 && kinds[0] === kinds[1] ? 6 : 0);
      a.av.setHeld(kind);
    });
    for (let i = 0; i < 300 && !actors.every((a) => a.av.debugModel()); i += 1) await new Promise((r) => setTimeout(r, 20));
    // ชุดกับอาวุธโหลดแยกไฟล์ รอให้ครบก่อนเริ่มเล่น ไม่งั้นภาพแรกมือเปล่า
    await Promise.all(actors.flatMap((a) => ['r', 'l'].flatMap((s) => a.av.debugModel().sockets[s].children.map((o) => o.userData.ready))));
    await new Promise((r) => setTimeout(r, 150));
  }
  // กับดักเป็นของกติกาเกม ทั้งสองชุดเห็นเหมือนกัน · วงเตือนนี้ใช้กับชุดเดิมเท่านั้น ชุดใหม่ใช้พื้นร้าว (vfx.omen)
  const marks = [];
  const markMat = new THREE.MeshBasicMaterial({ color: 0xe43b44, transparent: true, opacity: 0.8, depthWrite: false });
  const steel = new THREE.MeshLambertMaterial({ color: 0x7b8794, emissive: 0x23272f });
  function dropMark(m) {
    scene.remove(m);
    m.traverse((o) => o.geometry?.dispose());
  }
  function ring(x, z, radius, ms) {
    const m = new THREE.Mesh(new THREE.RingGeometry(radius - 0.13, radius, 40).rotateX(-Math.PI / 2), markMat);
    m.position.set(x, 0.04, z);
    scene.add(m);
    marks.push(m);
    clock.after(ms, () => dropMark(m));
  }
  function trap(x, z) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.045, 6, 22).rotateX(Math.PI / 2), steel));
    for (let i = 0; i < 10; i += 1) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 4), steel);
      t.position.set(Math.cos(i * 0.628) * 0.43, 0.14, Math.sin(i * 0.628) * 0.43);
      g.add(t);
    }
    g.position.set(x, 0.05, z);
    scene.add(g);
    marks.push(g);
  }
  function home(gap = 1.7) {
    actors.forEach((a, i) => {
      a.pos.set(HOME[i].x, 0, i ? gap : 0);
      a.ry = HOME[i].ry;
      a.viewY = 0;
      a.motion = null;
      a.guard = false;
      a.av.stop();
      a.av.setGuard(false);
      a.av.root.position.copy(a.pos);
      a.av.root.rotation.y = a.ry;
    });
    for (const m of marks.splice(0)) dropMark(m);
    system.clear();
  }
  function step(dt, animDt, now) {
    for (const a of actors) {
      const m = a.motion;
      if (m) {
        // คิดจากเวลาตรง ๆ ไม่บวกสะสม เลื่อนเวลาไปมาแล้วตำแหน่งตรงเดิม
        const k = Math.min(1, Math.max(0, (now - m.start) / m.ms));
        const e = m.ease ? m.ease(k) : k;
        a.pos.x = m.from.x + (m.to.x - m.from.x) * e;
        a.pos.z = m.from.z + (m.to.z - m.from.z) * e;
        if (m.y) a.viewY = m.y(k);
        a.pos.y = a.viewY;
        if (k >= 1) a.motion = null;
      }
      a.av.root.position.set(a.pos.x, a.viewY, a.pos.z);
      a.av.root.rotation.y = a.ry;
      a.av.update(animDt, { speed: 0 });
    }
    scene.updateMatrixWorld();
    system.update(dt, now, actors, animDt);
  }
  return { scene, actors, system, dress, home, step, ring, trap, setTheme: (key) => paint(THEMES[key]) };
}
