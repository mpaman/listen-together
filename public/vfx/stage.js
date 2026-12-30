// บรรยากาศของฉากตอนออกท่า: หรี่ไฟ สีซีด เฟรมปะทะ ไฟวาบ และร่างเงาที่เป็นโมเดลตัวละครจริง
// ที่นี่เก็บแค่ "อยากให้ฉากเป็นแบบไหน" · คนวาด (lounge.js / หน้าลองสกิล / แล็บ) เอา mood() ไปใช้ตอนวาดแต่ละเฟรม
import * as THREE from 'three';
import { createModels } from './models.js';
import { createRealms } from './realm.js';

const LIGHT_K = 0.4;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);

// เงาจริง (Man ขอ 2026-12-26): ดำสนิท ขอบลุกเป็นเปลวเงา ท่อนล่างแตกเป็นควันละลายลงพื้น ไม่ใช่โมเดลทาสีดำ
// ใช้ exp2/log2 แทนยกกำลังตรง ๆ: ฐานติดลบให้ NaN แล้วแสงฟุ้งทำจอดำ
const NOISE = `varying vec3 vGhost;uniform float uGhostT,uGhostY,uEcho;float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const RIM = `float edge=1.-abs(dot(normalize(normal),normalize(vViewPosition)));float wisp=gn(vGhost*vec3(3.2,1.7,3.2)-vec3(0.,uGhostT*1.9,0.))*.7+gn(vGhost*7.-vec3(0.,uGhostT*3.4,0.))*.3;
float tall=vGhost.y-uGhostY;if(uEcho<.5&&wisp>.22+smoothstep(-.05,.6,tall)*.85+(1.-edge)*.2)discard;
if(uEcho>.5){
  float rim=clamp(edge,0.,1.);
  diffuseColor.rgb=totalEmissiveRadiance*.64;
  totalEmissiveRadiance*=.17+rim*rim*1.45+.09*wisp;
}else{
  diffuseColor.rgb*=.4;totalEmissiveRadiance*=1.1*exp2(4.5*log2(max(edge,1e-4)))*smoothstep(.3,.75,wisp);
}`;
function shadeMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: 0x020103, transparent: true, opacity: 0.8 });
  const uniforms = { uEcho: { value: 0 }, uGhostT: { value: 0 }, uGhostY: { value: 0 } };
  m.userData.ghost = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = `varying vec3 vGhost;\n${s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvGhost=(modelMatrix*vec4(transformed,1.)).xyz;')}`;
    s.fragmentShader = `${NOISE}\n${s.fragmentShader.replace('#include <emissivemap_fragment>', RIM)}`;
  };
  m.customProgramCacheKey = () => 'ghost-smoke';
  return m;
}

// makeAvatar = ตัวสร้างโมเดล (createAvatar ของเกม) · ไม่ส่งมา = ไม่มีร่างเงา ท่าจะใช้เงาแบบแผ่นแทน
export function createVfxStage(scene, core, { makeAvatar = null, light = true } = {}) {
  // ไฟดวงเดียววางไว้ตลอด ปรับแค่ความแรง · เพิ่ม/ลบไฟกลางเกมทำให้วัสดุทั้งฉากคอมไพล์ใหม่ ภาพกระตุก
  const lamp = light ? new THREE.PointLight(0xffffff, 0, 14, 1.6) : null;
  if (lamp) scene.add(lamp);
  const flash = { at: 0, life: 0, power: 0 };
  const state = { dim: 1, grey: 0, impact: 0, split: 0, color: new THREE.Color(), tint: new THREE.Color(1, 1, 1), keep: 0 };
  let wants = []; // คำขอหรี่/ซีดที่ยังไม่หมดเวลา · หลายท่าซ้อนกัน = เอาอันที่แรงสุด
  const ghosts = new Map(); // คนออกท่า → ร่างเงาของเขา
  let warming = 0;
  const realms = createRealms(scene, core);
  const models = createModels(scene, core, () => state);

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
  function paintShadow(part, material) {
    // เก็บทรงปีกไว้ในเงา แต่ข้ามทั้งกลุ่มแสง เพราะปีกยังอ่าน uniforms ของวัสดุเดิมทุกเฟรม
    if (part.name === 'wing-aura' || part.isSprite || part.isPoints) {
      part.visible = false;
      return;
    }
    if (part.isMesh) {
      part.material = material;
      part.castShadow = false;
    }
    for (const child of part.children) paintShadow(child, material);
  }
  // คืน { end() } · null = ยังไม่มีโมเดลให้ใช้ (ผู้เรียกวาดเงาแบบแผ่นแทน)
  function ghost(e, { x, y = 0, z, ry = 0, anim, sec = 0.5, hitAt, life = 0.6, lit = [1, 0.1, 0.2], glow = 0.8, scale = 1, echo = false, move }) {
    const mine = ghosts.get(e);
    // เอาร่างที่ว่างก่อน เงาที่ยืนค้างอยู่จะได้ไม่ถูกท่าอื่นแย่งไปใช้
    const spare = mine?.list.filter((x) => x.t >= x.life) ?? [];
    const g = spare[0] ?? mine?.list[mine.turn % mine.list.length];
    if (!g || !isReady(g)) return null;
    mine.turn += 1;
    g.mat.userData.ghost.uEcho.value = echo ? 1 : 0;
    g.mat.emissive.setRGB(...lit).multiplyScalar(glow);
    g.av.root.position.set(x, y, z);
    g.av.root.scale.setScalar(scale);
    g.av.root.rotation.y = ry;
    g.av.stop();
    if (anim) g.av.play(anim, { sec, hitAt });
    const run = Symbol('run');
    Object.assign(g, { t: 0, life, tail: 0, move, run });
    return {
      // เงาออกท่าใหม่ทั้งที่ยังยืนอยู่ (เงาตีตามเจ้าของ)
      play(next, { sec: long = 0.5, hitAt: at, ry: face } = {}) {
        if (g.run !== run || g.t >= g.life) return;
        if (Number.isFinite(face)) g.av.root.rotation.y = face;
        g.av.play(next, { sec: long, hitAt: at });
      },
      end(tail = 0.15) {
        // ตัวเดิมอาจถูกหยิบไปใช้เป็นเงาอันใหม่แล้ว ห้ามไปดับอันใหม่
        if (g.run === run && g.t < g.life) g.life = Math.min(g.life, g.t + tail);
      },
    };
  }
  function stepGhosts(dt) {
    for (const [actor, { list }] of ghosts) for (const g of list) {
      g.t += dt;
      const on = g.t < g.life;
      g.av.root.visible = on || (warming > 0 && isReady(g));
      if (!g.av.root.visible) continue;
      g.mat.opacity = on ? 0.94 * Math.min(1, (g.life - g.t) / Math.min(0.25, g.life * 0.4)) * Math.min(1, g.t * 14) : 0;
      if (!on && actor.pos) {
        // ร่างที่จุดกำเนิดอยู่นอกกล้องสนาม จึงต้องยืมตำแหน่งเจ้าของเพื่อเตรียมวัสดุก่อนใช้
        g.av.root.position.copy(actor.pos);
      } else if (g.move) {
        const [x, y, z, ry] = g.move(g.t / g.life);
        g.av.root.position.set(x, y, z);
        if (Number.isFinite(ry)) g.av.root.rotation.y = ry;
      }
      g.av.update(dt, { speed: 0 });
      g.mat.userData.ghost.uGhostT.value = core.clock();
      g.mat.userData.ghost.uGhostY.value = g.av.root.position.y;
      paintShadow(g.av.root, g.mat);
    }
  }

  return {
    realms, // ฉากของไม้ตาย
    models, // โมเดล 3 มิติของท่า (มังกร มือหิน หมาก ฯลฯ)
    cast,
    warm() {
      warming = 3;
      realms.warm([], true);
    },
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
      realms.update();
      const { k, lit, grey, keep, tint } = realms.look;
      // ฉากของไม้ตายมีความมืดของตัวเองแล้ว ท่าจึงหรี่ลงได้ไม่เกินที่ฉากนั้นตั้งไว้ ไม่งั้นพื้นใหม่มืดจนไม่เห็นว่าเปลี่ยน
      const wish = pick('dim', 1, Math.min);
      const dimTo = k > 0 ? wish + (Math.max(wish, lit) - wish) * k : wish;
      state.tint.copy(tint);
      state.keep = keep;
      const fast = Math.max(3, ...wants.filter((w) => w.name === 'dim').map((w) => w.rate));
      state.dim += (dimTo - state.dim) * ease(fast, dt);
      if (state.dim > 0.995 && dimTo === 1) state.dim = 1;
      state.grey += (Math.max(grey, pick('grey', 0, Math.max)) - state.grey) * ease(9, dt);
      if (state.grey < 0.004) state.grey = 0;
      state.impact = Math.max(0, state.impact - dt);
      state.split *= Math.exp(-7 * dt);
      if (state.split < 1e-4) state.split = 0;
      if (lamp) {
        const k = flash.life ? (now - flash.at) / flash.life : 1;
        lamp.intensity = k < 1 ? flash.power * (1 - k) ** 1.5 : 0;
      }
      stepGhosts(dt);
      models.update();
      if (warming > 0 && [...ghosts.values()].every(({ list }) => list.every(isReady))) warming -= 1;
    },
    clear() {
      models.clear();
      realms.clear();
      wants = [];
      Object.assign(state, { dim: 1, grey: 0, impact: 0, split: 0, keep: 0 });
      state.tint.setRGB(1, 1, 1);
      Object.assign(flash, { at: 0, life: 0, power: 0 });
      if (lamp) lamp.intensity = 0;
      for (const { list } of ghosts.values()) for (const g of list) Object.assign(g, { t: 1, life: 0 });
      for (const { list } of ghosts.values()) for (const g of list) g.av.root.visible = false;
    },
    dispose() {
      models.dispose();
      realms.dispose();
      for (const e of [...ghosts.keys()]) dropGhosts(e);
      if (lamp) scene.remove(lamp);
    },
  };
}
