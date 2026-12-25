// บรรยากาศของฉากตอนออกท่า: หรี่ไฟ สีซีด เฟรมปะทะ ไฟวาบ และร่างเงาที่เป็นโมเดลตัวละครจริง
// ที่นี่เก็บแค่ "อยากให้ฉากเป็นแบบไหน" · คนวาด (lounge.js / หน้าลองสกิล / แล็บ) เอา mood() ไปใช้ตอนวาดแต่ละเฟรม
import * as THREE from 'three';

const LIGHT_K = 0.4;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// เงาตัวดำ เรืองเฉพาะขอบ จะได้อ่านออกว่าเป็นเงา ไม่ใช่ผู้เล่นอีกคน
// ใช้ exp2/log2 แทนยกกำลังตรง ๆ: ฐานติดลบให้ NaN แล้วแสงฟุ้งทำจอดำ
const RIM = 'totalEmissiveRadiance *= .10 + 3.2 * exp2(2.2 * log2(max(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 1e-4)));';
function shadeMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0x050308, transparent: true, opacity: 0.8 });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', RIM); };
  m.customProgramCacheKey = () => 'ghost-rim';
  return m;
}

// makeAvatar = ตัวสร้างโมเดล (createAvatar ของเกม) · ไม่ส่งมา = ไม่มีร่างเงา ท่าจะใช้เงาแบบแผ่นแทน
export function createVfxStage(scene, core, { makeAvatar = null, light = true } = {}) {
  // ไฟดวงเดียววางไว้ตลอด ปรับแค่ความแรง · เพิ่ม/ลบไฟกลางเกมทำให้วัสดุทั้งฉากคอมไพล์ใหม่ ภาพกระตุก
  const lamp = light ? new THREE.PointLight(0xffffff, 0, 14, 1.6) : null;
  if (lamp) scene.add(lamp);
  const flash = { at: 0, life: 0, power: 0 };
  const state = { dim: 1, grey: 0, impact: 0, split: 0, color: new THREE.Color() };
  let wants = []; // คำขอหรี่/ซีดที่ยังไม่หมดเวลา · หลายท่าซ้อนกัน = เอาอันที่แรงสุด
  const ghosts = new Map(); // คนออกท่า → ร่างเงาของเขา
  let warming = 0;

  const want = (name, value, sec, rate) => wants.push({ name, value, until: core.clock() + sec, rate });
  function pick(name, rest, best) {
    const mine = wants.filter((w) => w.name === name);
    return mine.length ? best(...mine.map((w) => w.value)) : rest;
  }

  // ---------- ร่างเงา ----------
  function makeGhost(kind, look) {
    const av = makeAvatar(look);
    av.root.visible = false;
    scene.add(av.root);
    av.setArenaClass(kind, 0);
    av.setHeld(kind);
    return { av, mat: shadeMaterial(), t: 1, life: 0, tail: 0, ready: false };
  }
  const isReady = (g) => {
    g.ready ||= Boolean(g.av.debugModel?.());
    return g.ready;
  };
  function dropGhosts(e) {
    for (const g of ghosts.get(e)?.list ?? []) {
      scene.remove(g.av.root);
      g.av.dispose?.();
      g.mat.dispose();
    }
    ghosts.delete(e);
  }
  // เตรียมไว้ตั้งแต่เข้าลาน โมเดลโหลดไม่ทันตอนกดท่า · list = [{ e, kind, look, count }]
  function cast(list) {
    if (!makeAvatar) return;
    for (const e of [...ghosts.keys()]) {
      const next = list.find((x) => x.e === e);
      const now = ghosts.get(e);
      if (!next || next.kind !== now.kind || next.count !== now.list.length) dropGhosts(e);
    }
    for (const { e, kind, look, count } of list) {
      if (!ghosts.has(e)) ghosts.set(e, { kind, turn: 0, list: Array.from({ length: count }, () => makeGhost(kind, look)) });
    }
    warming = 2;
  }
  // โมเดลสร้างชิ้นชุดใหม่ตอนเริ่มท่า สีจริงจะโผล่กลับมา จึงต้องทาทับทุกเฟรมหลังอัปเดต
  const paint = (g) => g.av.root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = g.mat;
    o.castShadow = false;
  });
  // คืน { end() } · null = ยังไม่มีโมเดลให้ใช้ (ผู้เรียกวาดเงาแบบแผ่นแทน)
  function ghost(e, { x, y = 0, z, ry = 0, anim, sec = 0.5, hitAt, life = 0.6, lit = [1, 0.1, 0.2], glow = 0.8, move }) {
    const mine = ghosts.get(e);
    const g = mine?.list[mine.turn % mine.list.length];
    if (!g || !isReady(g)) return null;
    mine.turn += 1;
    g.mat.emissive.setRGB(...lit).multiplyScalar(glow);
    g.av.root.position.set(x, y, z);
    g.av.root.rotation.y = ry;
    g.av.stop();
    if (anim) g.av.play(anim, { sec, hitAt });
    const run = Symbol('run');
    Object.assign(g, { t: 0, life, tail: 0, move, run });
    return {
      end(tail = 0.15) {
        // ตัวเดิมอาจถูกหยิบไปใช้เป็นเงาอันใหม่แล้ว ห้ามไปดับอันใหม่
        if (g.run === run && g.t < g.life) g.life = Math.min(g.life, g.t + tail);
      },
    };
  }
  function stepGhosts(dt) {
    for (const { list } of ghosts.values()) for (const g of list) {
      g.t += dt;
      const on = g.t < g.life;
      g.av.root.visible = on || (warming > 0 && isReady(g));
      if (!g.av.root.visible) continue;
      g.mat.opacity = on ? 0.85 * Math.min(1, (g.life - g.t) / Math.min(0.25, g.life * 0.4)) * Math.min(1, g.t * 14) : 0;
      if (g.move) {
        const [x, y, z] = g.move(g.t / g.life);
        g.av.root.position.set(x, y, z);
      }
      g.av.update(dt, { speed: 0 });
      paint(g);
    }
  }

  return {
    cast,
    ready: () => [...ghosts.values()].every(({ list }) => list.every(isReady)),
    ghost,
    // หรี่ฉากเหลือกี่ส่วน นานกี่วินาที แล้วสว่างกลับเอง
    dim: (to, sec, rate = 6) => want('dim', to, sec, rate),
    grey: (to, sec) => want('grey', to, sec, 9),
    // แรงปะทะของท่า · impact = ภาพสองสีหนึ่งจังหวะ ใช้เฉพาะทีปิดของไม้ตาย
    hit(power, lit, impact = false) {
      if (core.calm()) return;
      state.split = Math.max(state.split, power * 0.02);
      if (!impact) return;
      state.impact = 0.07;
      state.color.setRGB(...lit);
    },
    light(x, y, z, lit, power, life = 0.4) {
      if (!lamp) return;
      const left = flash.life ? flash.power * Math.max(0, 1 - (core.clock() - flash.at) / flash.life) : 0;
      if (power * LIGHT_K < left) return; // วาบที่แรงกว่ายังไม่จาง อย่าแย่งไฟดวงเดียวกัน
      lamp.color.setRGB(...lit);
      lamp.position.set(x + 0.7, y + 0.9, z - 0.9);
      Object.assign(flash, { at: core.clock(), life, power: power * LIGHT_K });
    },
    mood: () => state,
    update(dt) {
      const now = core.clock();
      wants = wants.filter((w) => w.until > now);
      const dimTo = pick('dim', 1, Math.min);
      const fast = Math.max(3, ...wants.filter((w) => w.name === 'dim').map((w) => w.rate));
      state.dim += (dimTo - state.dim) * ease(fast, dt);
      if (state.dim > 0.995 && dimTo === 1) state.dim = 1;
      state.grey += (pick('grey', 0, Math.max) - state.grey) * ease(9, dt);
      if (state.grey < 0.004) state.grey = 0;
      state.impact = Math.max(0, state.impact - dt);
      state.split *= Math.exp(-7 * dt);
      if (state.split < 1e-4) state.split = 0;
      if (lamp) {
        const k = flash.life ? (now - flash.at) / flash.life : 1;
        lamp.intensity = k < 1 ? flash.power * (1 - k) ** 1.5 : 0;
      }
      stepGhosts(dt);
      if (warming > 0 && [...ghosts.values()].every(({ list }) => list.every(isReady))) warming -= 1;
    },
    clear() {
      wants = [];
      Object.assign(state, { dim: 1, grey: 0, impact: 0, split: 0 });
      Object.assign(flash, { at: 0, life: 0, power: 0 });
      if (lamp) lamp.intensity = 0;
      for (const { list } of ghosts.values()) for (const g of list) Object.assign(g, { t: 1, life: 0 });
      for (const { list } of ghosts.values()) for (const g of list) g.av.root.visible = false;
    },
    dispose() {
      for (const e of [...ghosts.keys()]) dropGhosts(e);
      if (lamp) scene.remove(lamp);
    },
  };
}
