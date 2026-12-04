// เอฟเฟกต์การ์ดในลานประลอง (Man 12-04): โล่แสงครึ่งวงหน้าตัวตอนยกการ์ด กว้างเท่ามุมที่กันได้จริง (BLOCK_ARC)
// คนเล่นจะเห็นว่ากันได้แค่ด้านหน้า โดนข้าง/หลังแล้วไม่งงว่าทำไมการ์ดไม่ช่วย
// โดนบล็อก = โล่กระเพื่อม · ปัดได้ = โล่แตกหายไปแป๊บ · ช่วงสวนได้ = ประกายทองที่มือถืออาวุธ
// หน้าตาแบบการ์ตูนหมึกให้เข้ากับทั้งเว็บ: สีแบน ขอบหมึกเข้ม ไม่ใช้แสงเรือง (Man ไม่ชอบ glow)
import * as THREE from 'three';
import { BLOCK_ARC } from './arena-rules.js';

const ARC = (BLOCK_ARC * Math.PI) / 180;
const R = 0.78; // รัศมีโล่จากกลางตัว
const H = 1.25; // ความสูงโล่
const BASE_Y = 0.35;
const FILL_HEX = 0x9fdcff;
const RIM_HEX = 0xffffff;
const INK_HEX = 0x181425;
const GOLD_HEX = 0xfee761;
const FADE_IN = 18; // ยกการ์ด = โล่ขึ้นเร็ว
const FADE_OUT = 10;
const RIPPLE_MS = 180;
const SHATTER_MS = 260; // ปัดได้แล้วโล่หายไปเท่านี้ก่อนกลับมา (ถ้ายังยกการ์ดอยู่)

// เส้นโค้งตามขอบโล่ที่ความสูง y (theta 0 = ด้านหน้าตัว +z แบบเดียวกับ CylinderGeometry)
function arcLine(y, r) {
  const pts = [];
  for (let i = 0; i <= 24; i += 1) {
    const a = -ARC / 2 + (ARC * i) / 24;
    pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}
// ใช้ร่วมทุกคน สร้างครั้งเดียว
const GEO = {
  fill: new THREE.CylinderGeometry(R, R, H, 24, 1, true, -ARC / 2, ARC).translate(0, BASE_Y + H / 2, 0),
  top: arcLine(BASE_Y + H, R),
  bottom: arcLine(BASE_Y, R),
  rim: arcLine(BASE_Y + H - 0.06, R - 0.01),
};

export function createGuardFx({ scene, fx, calm }) {
  const shields = new Map(); // id → { group, fill, rim, ink, k, rippleAt, brokenUntil, goldUntil }
  const hand = new THREE.Vector3();

  function make(id) {
    const fill = new THREE.MeshBasicMaterial({ color: FILL_HEX, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const rim = new THREE.LineBasicMaterial({ color: RIM_HEX, transparent: true, opacity: 0, toneMapped: false });
    const ink = new THREE.LineBasicMaterial({ color: INK_HEX, transparent: true, opacity: 0, toneMapped: false });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(GEO.fill, fill), new THREE.Line(GEO.top, ink), new THREE.Line(GEO.bottom, ink), new THREE.Line(GEO.rim, rim));
    group.visible = false;
    scene.add(group);
    const s = { group, fill, rim, ink, k: 0, rippleAt: -Infinity, brokenUntil: 0, goldUntil: 0, sparkIn: 0 };
    shields.set(id, s);
    return s;
  }

  // ทุกเฟรม: list = [{ id, entry, on }] คนในลานที่เราเห็น · on = ยกการ์ดอยู่ไหม
  function tick(dt, now, list) {
    const seen = new Set();
    for (const { id, entry, on } of list) {
      seen.add(id);
      const s = shields.get(id) ?? make(id);
      const want = on && now >= s.brokenUntil ? 1 : 0;
      const rate = want > s.k ? FADE_IN : FADE_OUT;
      s.k += (want - s.k) * Math.min(1, dt * rate);
      if (s.k < 0.01 && !want) s.k = 0;
      s.group.visible = s.k > 0;
      if (s.group.visible) place(s, entry, now);
      if (now < s.goldUntil) goldSparks(s, entry, dt);
    }
    for (const [id, s] of shields) if (!seen.has(id)) drop(id, s);
  }

  function place(s, entry, now) {
    // กระเพื่อม: ขยายออกแล้วหด + ทึบขึ้นแป๊บหนึ่ง (เครื่องที่ตั้งลดการเคลื่อนไหว = แค่ทึบขึ้น ไม่ขยาย)
    const r = Math.max(0, 1 - (now - s.rippleAt) / RIPPLE_MS);
    const pulse = calm() ? 0 : Math.sin(r * Math.PI) * 0.12;
    s.group.position.set(entry.pos.x, entry.viewY, entry.pos.z);
    s.group.rotation.y = entry.ry;
    s.group.scale.set(1 + pulse, 1, 1 + pulse);
    const gold = now < s.goldUntil;
    s.fill.color.setHex(gold ? GOLD_HEX : FILL_HEX);
    s.fill.opacity = s.k * (0.22 + r * 0.38);
    s.rim.opacity = s.k * (0.75 + r * 0.25);
    s.ink.opacity = s.k * 0.9;
  }

  // ช่วงสวนได้: ประกายทองเล็กๆ ที่มือถืออาวุธ (ปล่อยทีละนิดตลอดช่วง) · ไม่มีโมเดล = ที่อก
  function goldSparks(s, entry, dt) {
    s.sparkIn -= dt;
    if (s.sparkIn > 0) return;
    s.sparkIn = 0.05;
    if (!entry.av.handPos?.(hand)) hand.set(entry.pos.x, entry.viewY + 1.1, entry.pos.z);
    fx.spark(hand.x, hand.y, hand.z, { n: 3, speed: 1.6, hex: GOLD_HEX, size: 0.8, life: 0.3 });
  }

  function drop(id, s) {
    scene.remove(s.group);
    s.fill.dispose();
    s.rim.dispose();
    s.ink.dispose();
    shields.delete(id);
  }

  return {
    tick,
    // โดนบล็อก (ธรรมดา): โล่กระเพื่อม
    ripple: (id) => {
      const s = shields.get(id);
      if (s) s.rippleAt = performance.now();
    },
    // ปัดได้: โล่แตกหายทันที แล้วกลับมาเองถ้ายังยกการ์ดค้าง (เศษโล่ lounge-duel.js ยิงเอง)
    shatter: (id) => {
      const s = shields.get(id);
      if (!s) return;
      s.k = 0;
      s.group.visible = false;
      s.brokenUntil = performance.now() + SHATTER_MS;
    },
    // ช่วงสวนได้ ms (ของเราเท่านั้น คนอื่นไม่ต้องรู้)
    gold: (id, ms) => {
      const s = shields.get(id);
      if (s) s.goldUntil = performance.now() + ms;
    },
    clear: () => {
      for (const [id, s] of shields) drop(id, s);
    },
  };
}
