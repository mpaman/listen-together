// ชุดเดิม: ตอนนี้เกมเรียกเฉพาะอาชีพที่พักไว้ (หอก โล่) · ห้าอาชีพที่เปิดใช้อยู่ใน vfx/ ผ่าน duel-vfx.js
// ลำดับภาพของแต่ละท่า: สะสมพลัง → ออกท่า → ร่องรอย (แค่ภาพ · โดนไม่โดน server ตัดสิน)
// ขนาดทุกอย่างมาจากค่าจริงใน arena-rules.js (range/arc/radius) ภาพจึงบอกระยะตามที่โดนจริง
// แสงวาบถี่ๆ รบกวนคนไวต่อแสง → วาบใหญ่มีแค่ครั้งเดียวต่อท่า ท่าหลายจังหวะ (หมุนค้อน) ใช้ลม/ฝุ่นแทน
import { BODY_RADIUS } from './arena-rules.js';

const rad = (deg) => (deg * Math.PI) / 180;
const ahead = (entry, ry, d) => ({ x: entry.pos.x + Math.sin(ry) * d, z: entry.pos.z + Math.cos(ry) * d });
const CHEST = 0.95;

// สีประจำท่า: [แสงหลัก, แสงรอง]
export const SKILL_HEX = {
  sword: 0xbfe3ff, dagger: 0xb98cff, spear: 0xffd84a, hammer: 0xff8a3c, bow: 0x6dffa8, staff: 0xff6a3c, shield: 0x63c7ff, fists: 0xffe27a, frost: 0x8fe3ff,
};

const VENOM_HEX = 0x9dff5a;

// sfx = createSkillFx · fx = อนุภาค voxel เดิม (ประกาย/ฝุ่น) · env = { alive() ยังวาดลานอยู่ไหม, shake(sec) }
export function createSkillShow(sfx, fx, env) {
  // ทำทีหลัง ms · ออกจากลานไปแล้วไม่ทำ
  const later = (ms, fn) => (ms <= 0 ? fn() : setTimeout(() => env.alive() && fn(), ms));
  const repeat = (ms, every, fn) => { for (let t = 0; t < ms; t += every) later(t, fn); };

  // ---------- ตีธรรมดา ----------
  // รอยฟันตามแนวอาวุธ · heavy = จังหวะปิดคอมโบ: สองชั้น + ลมกระชาก
  function swing(entry, spec, kind, ry, heavy, step = 0) {
    const hex = SKILL_HEX[kind] ?? 0xffffff;
    const y = entry.viewY + CHEST;
    if (spec.anim === 'stab') {
      thrustLine(entry, ry, spec.range, hex, heavy);
      return;
    }
    const arc = rad(spec.arc ?? 70) * 1.25;
    const tilt = { slash: 0.4, slice: -0.35, chop: 1.1, dchop: 0.9, dslice: -0.3 }[spec.anim] ?? 0.12;
    const flip = step === 1; // จังหวะ 2 กวาดสวนทาง
    sfx.slash(entry.pos.x, y, entry.pos.z, ry, { range: spec.range, arc, hex, tilt, flip, life: heavy ? 0.4 : 0.28, gain: heavy ? 1.1 : 0.85 });
    if (kind === 'dagger') sfx.slash(entry.pos.x, y - 0.1, entry.pos.z, ry, { range: spec.range * 0.85, arc, hex: 0xffffff, tilt: -tilt, flip: !flip, life: 0.26, gain: 0.5 });
    if (!heavy) return;
    const tip = ahead(entry, ry, spec.range * 0.85);
    sfx.flare(tip.x, y, tip.z, { hex, size: 1.5, life: 0.2, gain: 0.7 });
    fx.spark(tip.x, y, tip.z, { n: 14, speed: 7, hex, size: 1.1, life: 0.28 });
    sfx.fog(tip.x, 0.15, tip.z, { n: 6, speed: 1.6, up: 0.6, size: [0.4, 1.1], life: 0.5, hex: 0xd8d2c8, fade: 0.35 });
  }
  function thrustLine(entry, ry, len, hex, heavy) {
    const y = entry.viewY + CHEST;
    const at = ahead(entry, ry, 0.35);
    sfx.beam(at.x, y, at.z, ry, len, { hex, width: heavy ? 0.75 : 0.42, life: heavy ? 0.38 : 0.28 });
    const tip = ahead(entry, ry, len);
    if (heavy) sfx.wave(tip.x, y, tip.z, { hex, radius: 0.8, life: 0.3, ry });
    fx.spark(tip.x, y, tip.z, { n: heavy ? 12 : 5, speed: heavy ? 8 : 5, hex, life: 0.24 });
  }

  // ค้อนทุบพื้น (ตีธรรมดา): พื้นแตก + เศษหินเด้ง
  function slam(x, z, radius, heavy) {
    sfx.decal('crack', x, z, { hex: SKILL_HEX.hammer, radius: radius * 1.15, life: heavy ? 3.6 : 2.6 });
    sfx.wave(x, 0.06, z, { hex: 0xffd9b0, radius: radius * 1.2, life: 0.35 });
    sfx.wall(x, 0, z, { hex: 0xb98f6a, hex2: 0xffc890, radius: radius * 1.05, height: 0.7, life: 0.4 });
    sfx.fog(x, 0.1, z, { n: 12, speed: 3.6, up: 1, size: [0.5, 1.5], life: 0.8, hex: 0xb5a592, ringR: radius * 0.4 });
    rocks(x, z, radius, heavy ? 12 : 8);
    if (heavy) sfx.flare(x, 0.4, z, { hex: SKILL_HEX.hammer, size: 2.4, life: 0.24, gain: 0.7 });
    env.shake(heavy ? 0.2 : 0.12);
  }
  // เศษหินกระเด็น (ก้อน voxel มีน้ำหนัก ตกแล้วหายเอง)
  function rocks(x, z, spread, n) {
    fx.puff(x, 0.15, z, { n, spread: spread * 1.8, up: 4.2, hex: 0x8a8078, size: 1.1 });
  }
  function rockRing(x, z, r, n, h) {
    sfx.spikes('rock', Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const d = r * (0.75 + Math.random() * 0.25);
      return { x: x + Math.cos(a) * d, y: -0.08, z: z + Math.sin(a) * d, a, lean: 0.35 + Math.random() * 0.3, spin: Math.random() * 3, w: 0.22 + Math.random() * 0.22, h: h * (0.6 + Math.random() * 0.6), delay: d * 0.03 };
    }), { life: 1.3, hold: 0.45 });
  }

  // ---------- สกิล Q ----------
  const SKILL = {
    // สวนกลับ: เกราะแสงรอบตัวตลอดช่วงรับ
    parry(entry, s) {
      sfx.shield(entry, { hex: SKILL_HEX.sword, radius: 1.2, life: s.window / 1000 + 0.08 });
      sfx.decal('rune', entry.pos.x, entry.pos.z, { hex: SKILL_HEX.sword, radius: 1.1, life: s.window / 1000 + 0.2, at: entry, gain: 0.6 });
      repeat(s.window, 80, () => sfx.gather(entry.pos.x, entry.viewY + CHEST, entry.pos.z, { n: 4, radius: 1.3, hex: SKILL_HEX.sword, life: 0.25 }));
    },
    // กระโจนถล่ม: ฝุ่นตอนถีบตัว → ลงพื้นแตกเป็นวง หินแทงขึ้น (จุดลงมาจาก server/คำนวณร่วม)
    leap(entry, s, ry, windup, ms, ex) {
      sfx.fog(entry.pos.x, 0.12, entry.pos.z, { n: 12, speed: 2.8, up: 0.8, size: [0.5, 1.4], life: 0.7, hex: 0xb5a592, fade: 0.5 });
      rocks(entry.pos.x, entry.pos.z, 0.8, 5);
      repeat(windup, 40, () => sfx.burst({ x: entry.pos.x, y: entry.viewY + 0.9, z: entry.pos.z, n: 2, speed: 0.4, up: 0.1, size: [0.6, 0.1], life: 0.35, hex: SKILL_HEX.hammer, fade: 0.6, jitter: 0.5 }));
      later(windup, () => {
        const { x, z } = ex.at;
        const r = s.radius + BODY_RADIUS;
        slam(x, z, r, true);
        rockRing(x, z, r * 0.9, 12, 0.95);
        sfx.dome(x, 0, z, { hex: 0xffb27a, radius: r * 0.8, life: 0.35 });
        sfx.embers(x, 0.3, z, { n: 20, speed: 4, up: 4, hex: 0xffc861, hex2: 0xc2280c, g: 7, life: 1 });
        env.shake(0.35);
      });
    },
    // แนวหอกผุด: พื้นร้าวไล่ไปทีละจุด แล้วหอกหินแทงขึ้น
    spikes(entry, s, ry, windup, ms, ex) {
      repeat(windup, 60, () => sfx.gather(entry.pos.x, entry.viewY + 0.4, entry.pos.z, { n: 3, radius: 1.1, hex: SKILL_HEX.spear, life: 0.22 }));
      ex.points.forEach((p, i) => later(windup + i * s.every, () => {
        sfx.decal('crack', p.x, p.z, { hex: SKILL_HEX.spear, radius: s.radius * 1.2, life: 2.2 });
        sfx.spikes('rock', Array.from({ length: 7 }, (_, n) => {
          const mid = n === 6; // เล่มกลางสูงสุด ตั้งตรง
          const a = (n / 6) * Math.PI * 2;
          const d = mid ? 0 : s.radius * 0.55;
          return { x: p.x + Math.cos(a) * d, y: -0.1, z: p.z + Math.sin(a) * d, a: Math.PI / 2 - a, lean: mid ? 0 : 0.28, spin: n, w: mid ? 0.3 : 0.18, h: mid ? 2 : 1.2, delay: 0 };
        }), { life: 1.1, hold: 0.5 });
        sfx.wave(p.x, 0.06, p.z, { hex: SKILL_HEX.spear, radius: s.radius + BODY_RADIUS, life: 0.35 });
        fx.spark(p.x, 1, p.z, { n: 12, speed: 6, hex: 0xffe9a0, life: 0.3 });
        rocks(p.x, p.z, s.radius, 5);
        env.shake(0.12);
      }));
    },
    // มีดพิษ: ควันเขียวจากมือ แสงเขียวตามแนวปา
    venom(entry, s, ry, windup) {
      sfx.fog(entry.pos.x, entry.viewY + 0.7, entry.pos.z, { n: 6, speed: 0.8, up: 0.8, size: [0.4, 1], life: 0.5, hex: 0x2f6b1e, fade: 0.55 });
      later(windup, () => {
        const p = ahead(entry, ry, 0.5);
        sfx.beam(p.x, entry.viewY + 1, p.z, ry, 2.2, { hex: VENOM_HEX, width: 0.3, life: 0.26 });
        muzzle(entry, ry, VENOM_HEX, 1.2);
      });
    },
    // วางกับดัก: ประกายเหล็กที่เท้า (ตัวกับดักวาดใน lounge-duelfield.js)
    trap(entry, s, ry, windup) {
      later(windup, () => {
        fx.spark(entry.pos.x, 0.25, entry.pos.z, { n: 10, speed: 4, hex: 0xdfe8ff, life: 0.25 });
        sfx.wave(entry.pos.x, 0.06, entry.pos.z, { hex: SKILL_HEX.bow, radius: s.radius + 0.4, life: 0.35 });
      });
    },
    // น้ำแข็งเกาะขา: วงเวท → น้ำแข็งเลื้อยตามพื้นออกไปเป็นแฉก
    icegrip(entry, s, ry, windup) {
      SKILL.frost(entry, s, ry, windup);
      const { x, z } = entry.pos;
      later(windup, () => {
        const list = [];
        for (let arm = 0; arm < 6; arm += 1) {
          const a = (arm / 6) * Math.PI * 2;
          for (let i = 1; i <= 4; i += 1) {
            const d = ((s.radius + BODY_RADIUS) * i) / 4.4;
            list.push({ x: x + Math.cos(a) * d, y: -0.05, z: z + Math.sin(a) * d, a: Math.PI / 2 - a, lean: 0.5, spin: i, w: 0.16, h: 0.35 + i * 0.06, delay: i * 0.05 });
          }
        }
        sfx.spikes('ice', list, { life: 1.6, hold: 0.8 });
      });
    },
    bash(entry, s, ry, windup) {
      later(windup, () => {
        const p = ahead(entry, ry, 1);
        sfx.wave(p.x, entry.viewY + CHEST, p.z, { hex: SKILL_HEX.shield, radius: 1.4, life: 0.35, ry });
        sfx.flare(p.x, entry.viewY + CHEST, p.z, { hex: SKILL_HEX.shield, size: 2.4 });
      });
    },
    // หมุนค้อน: พายุหมุนเกาะตัว ฝุ่นวน เศษหิน จบด้วยแรงกระแทก
    whirl(entry, s, ry, windup, ms) {
      const r = s.radius + BODY_RADIUS;
      const spin = (n) => later(windup + n * 150, () => {
        sfx.slash(entry.pos.x, entry.viewY + 0.8, entry.pos.z, ry + n * 2.3, { range: r, arc: 4.6, hex: SKILL_HEX.hammer, life: 0.34, tilt: n % 2 ? 0.12 : -0.12, gain: 0.8, at: entry, dy: 0.65 + (n % 3) * 0.28 });
      });
      for (let n = 0; n < (ms - windup) / 150; n += 1) spin(n);
      repeat(ms, 60, () => {
        const a = performance.now() / 70;
        for (const o of [0, 2.1, 4.2]) {
          const x = entry.pos.x + Math.cos(a + o) * r * 0.9;
          const z = entry.pos.z + Math.sin(a + o) * r * 0.9;
          sfx.fog(x, 0.15, z, { n: 1, speed: 0.5, up: 1.4, size: [0.35, 1.1], life: 0.6, hex: 0xb5a592, fade: 0.4, dir: { x: -Math.sin(a + o), z: Math.cos(a + o) }, push: 4 });
        }
      });
      for (let i = 0; i < s.ticks; i += 1) {
        later(windup + i * s.every, () => {
          sfx.wave(entry.pos.x, entry.viewY + 0.06, entry.pos.z, { hex: 0xffb27a, radius: r, life: 0.3, gain: 0.7 });
          rocks(entry.pos.x, entry.pos.z, r * 0.8, 3);
        });
      }
      later(ms, () => slam(entry.pos.x, entry.pos.z, r * 0.8, true));
    },
    // กวาดหอก: เสี้ยวใหญ่ครึ่งวง 2 ชั้น + ลมกรีดพื้นตามแนว
    sweep(entry, s, ry, windup) {
      repeat(windup, 60, () => sfx.gather(entry.pos.x, entry.viewY + CHEST, entry.pos.z, { n: 3, radius: 1.5, hex: SKILL_HEX.spear, life: 0.22 }));
      later(windup, () => {
        const arc = rad(s.arc);
        const y = entry.viewY + 0.85;
        sfx.slash(entry.pos.x, y, entry.pos.z, ry, { range: s.range + 0.15, arc, hex: SKILL_HEX.spear, life: 0.62, gain: 1.15 });
        sfx.slash(entry.pos.x, y - 0.45, entry.pos.z, ry, { range: s.range + 0.35, arc, hex: 0xffffff, life: 0.42, gain: 0.45 });
        for (let i = 0; i <= 8; i += 1) {
          later(i * 18, () => {
            const p = ahead(entry, ry - arc / 2 + (arc * i) / 8, s.range * 0.9);
            sfx.fog(p.x, 0.12, p.z, { n: 2, speed: 0.6, up: 0.7, size: [0.3, 1], life: 0.6, hex: 0xd9cfae, fade: 0.4, dir: { x: Math.sin(ry), z: Math.cos(ry) }, push: 1.5 });
            fx.spark(p.x, y, p.z, { n: 2, speed: 5, hex: SKILL_HEX.spear, life: 0.25 });
          });
        }
        env.shake(0.12);
      });
    },
    // ยิงกระจาย: พลังเขียวไหลเข้าธนู แล้ววงลมแตกสามทาง
    volley(entry, s, ry, windup) {
      draw(entry, ry, windup, SKILL_HEX.bow);
      later(windup, () => {
        const y = entry.viewY + 1.05;
        for (let i = 0; i < s.count; i += 1) {
          const dir = ry + (i - (s.count - 1) / 2) * s.spread;
          const p = ahead(entry, dir, 0.9);
          sfx.wave(p.x, y, p.z, { hex: SKILL_HEX.bow, radius: 0.6, life: 0.3, ry: dir });
          sfx.beam(entry.pos.x + Math.sin(dir) * 0.5, y, entry.pos.z + Math.cos(dir) * 0.5, dir, 2.6, { hex: SKILL_HEX.bow, width: 0.22, life: 0.3 });
        }
        muzzle(entry, ry, SKILL_HEX.bow, 1.7);
      });
    },
    // วงน้ำแข็ง: วงเวท → น้ำแข็งแทงขึ้นเป็นวง + พื้นเป็นน้ำแข็ง + ไอเย็น
    frost(entry, s, ry, windup) {
      const { x, z } = entry.pos;
      const r = s.radius + BODY_RADIUS;
      sfx.decal('rune', x, z, { hex: SKILL_HEX.frost, radius: r, life: windup / 1000 + 0.6 });
      repeat(windup, 50, () => sfx.gather(x, entry.viewY + 0.6, z, { n: 5, radius: r, hex: 0xdff6ff, life: 0.2 }));
      later(windup, () => {
        sfx.flare(x, 0.8, z, { hex: SKILL_HEX.frost, size: 3.4, life: 0.28, gain: 0.8 });
        sfx.dome(x, 0, z, { hex: SKILL_HEX.frost, radius: r, life: 0.45 });
        sfx.wall(x, 0, z, { hex: 0x6cc9ff, hex2: 0xffffff, radius: r, height: 1.1, life: 0.55 });
        sfx.decal('frost', x, z, { hex: 0x7fd0f5, radius: r, life: 3 });
        const list = [];
        for (const [n, d0, h] of [[9, 0.55, 0.65], [15, 0.95, 1.05]]) {
          for (let i = 0; i < n; i += 1) {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.25;
            const d = r * d0 * (0.9 + Math.random() * 0.12);
            list.push({ x: x + Math.cos(a) * d, y: -0.05, z: z + Math.sin(a) * d, a: Math.PI / 2 - a, lean: 0.35 + Math.random() * 0.3, spin: Math.random() * 3, w: 0.2 + Math.random() * 0.22, h: h * (0.7 + Math.random() * 0.6), delay: d * 0.05 });
          }
        }
        sfx.spikes('ice', list, { life: 1.5, hold: 0.6 });
        sfx.fog(x, 0.2, z, { n: 18, speed: 2.6, up: 0.4, size: [0.6, 1.8], life: 1.2, hex: 0xe6f7ff, fade: 0.4, ringR: r * 0.4 });
        sfx.embers(x, 0.7, z, { n: 26, speed: 4.5, up: 3, hex: 0xffffff, hex2: 0x6cc9ff, g: 2.5, life: 1.1 });
        env.shake(0.15);
      });
    },
    // มีดบิน: ควันเงา + แสงม่วงวาบตามแนวปา
    knife(entry, s, ry, windup) {
      sfx.fog(entry.pos.x, entry.viewY + 0.6, entry.pos.z, { n: 6, speed: 0.8, up: 0.8, size: [0.4, 1], life: 0.5, hex: 0x3a2a55, fade: 0.5 });
      later(windup, () => {
        const p = ahead(entry, ry, 0.5);
        sfx.beam(p.x, entry.viewY + 1, p.z, ry, 2.2, { hex: SKILL_HEX.dagger, width: 0.3, life: 0.26 });
        muzzle(entry, ry, SKILL_HEX.dagger, 1.2);
      });
    },
  };
  // ex = ตำแหน่งในฉาก: at (จุดลงของกระโจน) / points (แนวหอก)
  function skill(entry, key, s, windup, ry, ms, ex) {
    SKILL[key]?.(entry, s, ry, windup, ms, ex);
  }
  // ง้างธนู/ร่าย: พลังไหลเข้าจุดปล่อย
  function draw(entry, ry, ms, hex) {
    repeat(ms, 45, () => {
      const p = ahead(entry, ry, 0.5);
      sfx.gather(p.x, entry.viewY + 1.05, p.z, { n: 4, radius: 1, hex, life: 0.2, size: 0.12 });
    });
  }
  function muzzle(entry, ry, hex, size) {
    const p = ahead(entry, ry, 0.7);
    sfx.flare(p.x, entry.viewY + 1.05, p.z, { hex, size, life: 0.2, gain: 0.8 });
    fx.spark(p.x, entry.viewY + 1.05, p.z, { n: 10, speed: 6, hex, life: 0.25 });
  }

  // ---------- ท่าชาร์จ ----------
  const CHARGE = {
    // แทงพุ่ง: เงาพุ่งตามทาง แล้วลำแสงคมยาว
    thrust(entry, c, ry, windup) {
      rush(entry, ry, windup, SKILL_HEX.sword);
      later(windup, () => {
        thrustLine(entry, ry, c.range, SKILL_HEX.sword, true);
        sfx.slash(entry.pos.x, entry.viewY + CHEST, entry.pos.z, ry, { range: c.range, arc: 1.1, hex: 0xffffff, tilt: 0.5, life: 0.35, gain: 0.6 });
        const p = ahead(entry, ry, c.range);
        sfx.flare(p.x, entry.viewY + CHEST, p.z, { hex: SKILL_HEX.sword, size: 2.6, life: 0.24, gain: 0.8 });
      });
    },
    // แทงหลัง: กลายเป็นเงา แล้วกากบาทม่วง
    backstab(entry, c, ry, windup) {
      sfx.fog(entry.pos.x, entry.viewY + 0.7, entry.pos.z, { n: 14, speed: 1.2, up: 0.8, size: [0.5, 1.4], life: 0.7, hex: 0x2c1f45, fade: 0.65 });
      rush(entry, ry, windup, SKILL_HEX.dagger);
      later(windup, () => {
        for (const tilt of [0.85, -0.85]) sfx.slash(entry.pos.x, entry.viewY + CHEST, entry.pos.z, ry, { range: c.range + 0.2, arc: 1.5, hex: SKILL_HEX.dagger, tilt, flip: tilt < 0, life: 0.38, gain: 1.1 });
        const p = ahead(entry, ry, c.range * 0.8);
        sfx.flare(p.x, entry.viewY + CHEST, p.z, { hex: SKILL_HEX.dagger, size: 2, life: 0.22, gain: 0.8 });
        sfx.embers(p.x, entry.viewY + CHEST, p.z, { n: 14, speed: 4, up: 1.5, hex: 0xd9b8ff, hex2: 0x5b2fa8 });
      });
    },
    // ทุบแผ่นดิน: พื้นแตกเรืองแสง หินแทงขึ้นเป็นวง กำแพงฝุ่น
    quake(entry, c, ry, windup) {
      repeat(windup, 50, () => sfx.gather(entry.pos.x, entry.viewY + 1.6, entry.pos.z, { n: 5, radius: 1.8, hex: SKILL_HEX.hammer, life: 0.2 }));
      later(windup, () => {
        const { x, z } = entry.pos;
        const r = c.radius + BODY_RADIUS;
        sfx.flare(x, 0.5, z, { hex: SKILL_HEX.hammer, size: 5, life: 0.32, gain: 0.8 });
        sfx.decal('crack', x, z, { hex: 0xff6a1f, radius: r * 1.15, life: 5 });
        sfx.dome(x, 0, z, { hex: 0xffb27a, radius: r * 0.9, life: 0.4 });
        sfx.wall(x, 0, z, { hex: 0x9c7a58, hex2: 0xffb060, radius: r * 1.1, height: 1.7, life: 0.7 });
        sfx.wave(x, 0.06, z, { hex: SKILL_HEX.hammer, radius: r, life: 0.45 });
        sfx.wave(x, 0.07, z, { hex: 0xffffff, radius: r * 0.65, life: 0.35, delay: 0.08 });
        rockRing(x, z, r * 0.92, 14, 1.1);
        rockRing(x, z, r * 0.5, 8, 0.7);
        sfx.fog(x, 0.15, z, { n: 24, speed: 5, up: 1.2, size: [0.7, 2.4], life: 1.3, hex: 0xa08f7a, fade: 0.6, ringR: r * 0.3 });
        sfx.embers(x, 0.3, z, { n: 34, speed: 5, up: 5, hex: 0xffc861, hex2: 0xc2280c, g: 7, life: 1.2 });
        rocks(x, z, r, 20);
        env.shake(0.4);
      });
    },
    // แทงทะลวง: ลำแสงยาว + วงลมเจาะอากาศเรียงตามทาง
    pierce(entry, c, ry, windup) {
      repeat(windup, 45, () => sfx.gather(entry.pos.x + Math.sin(ry) * 0.6, entry.viewY + CHEST, entry.pos.z + Math.cos(ry) * 0.6, { n: 5, radius: 1.3, hex: SKILL_HEX.spear, life: 0.18 }));
      later(windup, () => {
        const y = entry.viewY + CHEST;
        const at = ahead(entry, ry, 0.3);
        sfx.beam(at.x, y, at.z, ry, c.range + 0.4, { hex: SKILL_HEX.spear, width: 1.3, life: 0.5 });
        sfx.beam(at.x, y, at.z, ry, c.range + 0.4, { hex: 0xffffff, width: 0.35, life: 0.35 });
        for (let i = 1; i <= 4; i += 1) {
          const p = ahead(entry, ry, (c.range * i) / 4);
          sfx.wave(p.x, y, p.z, { hex: SKILL_HEX.spear, radius: 1.15 - i * 0.16, life: 0.38, ry, delay: i * 0.035 });
          sfx.fog(p.x, 0.12, p.z, { n: 3, speed: 1.4, up: 0.6, size: [0.3, 1], life: 0.6, hex: 0xd9cfae, fade: 0.4 });
        }
        const tip = ahead(entry, ry, c.range);
        sfx.flare(tip.x, y, tip.z, { hex: SKILL_HEX.spear, size: 2.6, life: 0.26, gain: 0.8 });
        fx.spark(tip.x, y, tip.z, { n: 22, speed: 9, hex: 0xffe9a0, size: 1.2, life: 0.32 });
        env.shake(0.15);
      });
    },
    push(entry, c, ry, windup) {
      SKILL.bash(entry, c, ry, windup);
    },
    // ธนูทะลวง: แรงดีดเป็นวงลมซ้อน
    snipe(entry, c, ry, windup) {
      draw(entry, ry, windup, SKILL_HEX.bow);
      later(windup, () => {
        const y = entry.viewY + 1.05;
        for (let i = 0; i < 3; i += 1) {
          const p = ahead(entry, ry, 0.7 + i * 1.1);
          sfx.wave(p.x, y, p.z, { hex: SKILL_HEX.bow, radius: 1 - i * 0.2, life: 0.4, ry, delay: i * 0.04 });
        }
        const p = ahead(entry, ry, 0.5);
        sfx.beam(p.x, y, p.z, ry, 5, { hex: SKILL_HEX.bow, width: 0.6, life: 0.4 });
        muzzle(entry, ry, SKILL_HEX.bow, 2.6);
        sfx.fog(entry.pos.x, 0.12, entry.pos.z, { n: 8, speed: 2, up: 0.5, size: [0.4, 1.2], life: 0.6, hex: 0xcfe6d2, fade: 0.35 });
      });
    },
    // อุกกาบาต: วงเวทไฟใต้เท้า เปลวไหลขึ้นมือ
    meteor(entry, c, ry, windup) {
      sfx.decal('rune', entry.pos.x, entry.pos.z, { hex: SKILL_HEX.staff, radius: 1.6, life: windup / 1000 + 0.7, at: entry });
      repeat(windup, 45, () => sfx.fire(entry.pos.x, 0.1, entry.pos.z, { n: 2, speed: 0.6, up: 3, size: [0.35, 0.1], life: 0.5, ringR: 1.2 }));
      later(windup, () => muzzle(entry, ry, SKILL_HEX.staff, 2.6));
    },
  };
  function charge(entry, key, c, windup, ry) {
    CHARGE[key]?.(entry, c, ry, windup);
  }
  // พุ่งตัว: เงา + ฝุ่นตามรอยเท้า
  function rush(entry, ry, ms, hex) {
    const back = { x: -Math.sin(ry), z: -Math.cos(ry) };
    repeat(ms, 25, () => {
      sfx.burst({ x: entry.pos.x, y: entry.viewY + 0.85, z: entry.pos.z, n: 3, speed: 0.4, up: 0.2, size: [0.75, 0.2], life: 0.3, hex, fade: 0.45, jitter: 0.5 });
      sfx.fog(entry.pos.x, 0.12, entry.pos.z, { n: 2, speed: 0.6, up: 0.5, size: [0.3, 0.9], life: 0.5, hex: 0xc9bfae, fade: 0.4, dir: back, push: 2 });
    });
    sfx.wave(entry.pos.x, entry.viewY + CHEST, entry.pos.z, { hex, radius: 1.1, life: 0.3, ry });
  }

  // กำลังสะสมแรง (เรียกทุกเฟรม): ละอองถูกดูดเข้าตัวถี่ขึ้นตามแรง · k = 0..1
  function chargingTick(entry, k, hex) {
    if (Math.random() < 0.3 + 0.6 * k) sfx.gather(entry.pos.x, entry.viewY + CHEST, entry.pos.z, { n: 1 + Math.round(k * 2), radius: 1.2 + k * 0.6, hex, life: 0.34 });
  }
  function chargeFull(entry, hex) {
    sfx.wave(entry.pos.x, entry.viewY + 0.06, entry.pos.z, { hex: 0xffffff, radius: 1.7, life: 0.35 });
    sfx.flare(entry.pos.x, entry.viewY + CHEST, entry.pos.z, { hex, size: 2, life: 0.22, gain: 0.6 });
  }

  // ---------- โดนตี ----------
  // ตีเข้า: รอยกรีดแสง + ประกายทิศที่แรงพุ่งไป · ท่าหนัก = วงกระแทก + ฝุ่นใต้เท้า
  function impact(entry, ev, heavy) {
    const y = entry.viewY + 1;
    const { x, z } = entry.pos;
    const hex = SKILL_HEX[ev.weapon] ?? { frost: SKILL_HEX.frost, quake: SKILL_HEX.hammer, whirl: SKILL_HEX.hammer, meteor: SKILL_HEX.staff, backstab: SKILL_HEX.dagger, knife: SKILL_HEX.dagger, snipe: SKILL_HEX.bow, volley: SKILL_HEX.bow, leap: SKILL_HEX.hammer, spikes: SKILL_HEX.spear, venom: VENOM_HEX, trap: 0xdfe8ff, icegrip: SKILL_HEX.frost, parry: SKILL_HEX.sword, pierce: SKILL_HEX.spear, sweep: SKILL_HEX.spear }[ev.weapon] ?? 0xfff1b0;
    const dir = { x: ev.kx ?? 0, z: ev.kz ?? 0 };
    const power = Math.min(1, (ev.dmg || 0) / 28);
    if (ev.weapon !== 'whirl') sfx.flare(x, y, z, { hex, size: 1.1 + power * 1.4, life: 0.16 + power * 0.08, gain: 0.6 });
    sfx.embers(x, y, z, { n: 5 + Math.round(power * 14), speed: 2 + power * 2, up: 2, hex: 0xfff1b0, hex2: hex, dir, push: 3 + power * 4, g: 6, life: 0.6 });
    if (heavy) {
      const ry = Math.atan2(dir.x, dir.z);
      sfx.wave(x, y, z, { hex, radius: 1.5, life: 0.35, ry });
      sfx.wave(x, entry.viewY + 0.06, z, { hex, radius: 1.8, life: 0.4 });
      sfx.fog(x, 0.15, z, { n: 10, speed: 2.4, up: 0.8, size: [0.4, 1.4], life: 0.7, hex: 0xc9bfae, fade: 0.45, dir, push: 2 });
    }
    // สถานะที่ติด (น้ำแข็ง/พิษ/ช้า…) วาดค้างบนตัวใน lounge-duelbody.js ตลอดเวลาที่ติดจริง · ตรงนี้แค่จังหวะที่เกาะ
    if (ev.root) sfx.decal('frost', x, z, { hex: ev.weapon === 'trap' ? 0xc0cbdc : 0x7fd0f5, radius: 0.9, life: ev.root / 1000 });
    if (ev.poison) sfx.fog(x, 0.9, z, { n: 10, speed: 1, up: 0.8, size: [0.4, 1.2], life: 0.9, hex: 0x3f8a22, fade: 0.6 });
    if (ev.launch) sfx.fog(x, 0.15, z, { n: 10, speed: 2.4, up: 1.6, size: [0.4, 1.4], life: 0.7, hex: 0xc9bfae, fade: 0.5 });
  }
  // สวนกลับสำเร็จ: เกราะแตกเป็นแสง + กากบาทคม
  function parried(entry) {
    const y = entry.viewY + 1;
    const p = ahead(entry, entry.ry, 0.5);
    sfx.flare(p.x, y, p.z, { hex: 0xffffff, size: 3.2, life: 0.28, gain: 0.8 });
    sfx.dome(entry.pos.x, entry.viewY, entry.pos.z, { hex: SKILL_HEX.sword, radius: 1.8, life: 0.35 });
    for (const tilt of [0.8, -0.8]) sfx.slash(entry.pos.x, y, entry.pos.z, entry.ry, { range: 2.1, arc: 1.7, hex: SKILL_HEX.sword, tilt, flip: tilt < 0, life: 0.4, gain: 1.1 });
    sfx.embers(p.x, y, p.z, { n: 20, speed: 5, up: 2, hex: 0xffffff, hex2: 0x5fb0ff });
  }

  // ตีลูกยิงกลับ: วาบเหล็กปัดออก + วงลมตามทิศที่ลูกกลับไป
  function reflected(entry, ry) {
    const p = ahead(entry, ry, 0.6);
    sfx.slash(entry.pos.x, entry.viewY + 1, entry.pos.z, ry, { range: 1.9, arc: 2, hex: 0xffffff, tilt: 0.5, life: 0.32, gain: 1 });
    sfx.wave(p.x, entry.viewY + 1, p.z, { hex: SKILL_HEX.sword, radius: 1.2, life: 0.32, ry });
    fx.spark(p.x, entry.viewY + 1, p.z, { n: 22, speed: 9, hex: 0xdff0ff, life: 0.3 });
  }

  // ---------- ลูกยิง ----------
  // หางลูกยิง (เรียกทุกเฟรมขณะลูกบิน) · s = { mesh, kind, big, vx, vz }
  function shotTick(s, dt) {
    const { x, y, z } = s.mesh.position;
    const sp = Math.hypot(s.vx, s.vz) || 1;
    const back = { x: -s.vx / sp, z: -s.vz / sp };
    s.trail = (s.trail ?? 0) + dt * (s.big ? 90 : 55);
    while (s.trail >= 1) {
      s.trail -= 1;
      const t = Math.random() * dt * sp; // เกลี่ยตามทางที่เพิ่งบินผ่าน ลูกเร็วหางไม่ขาดเป็นจุด
      const px = x + back.x * t;
      const pz = z + back.z * t;
      if (s.kind === 'staff') {
        const k = s.big ? 1.9 : 1;
        sfx.fire(px, y, pz, { n: 1, speed: 0.5 * k, up: 0.5, size: [0.55 * k, 0.08], life: 0.42, dir: back, push: 1.5, jitter: 0.25 * k, fade: 0.42, hex: 0xff9a3c });
        if (Math.random() < 0.3) sfx.fog(px, y + 0.1, pz, { n: 1, speed: 0.3, up: 0.9, size: [0.3 * k, 1 * k], life: 0.8, hex: 0x4a4038, fade: 0.35 });
        if (Math.random() < 0.15) sfx.embers(px, y, pz, { n: 1, speed: 1.2, up: 1, hex: 0xffc861, hex2: 0xc2280c });
      } else {
        const hex = (s.kind === 'knife' ? VENOM_HEX : SKILL_HEX.bow);
        sfx.burst({ x: px, y, z: pz, n: 1, speed: 0.1, up: 0.05, size: [s.big ? 0.34 : s.kind === 'knife' ? 0.28 : 0.18, 0.02], life: s.big ? 0.42 : 0.28, hex, fade: 0.9, jitter: 0.04 });
      }
    }
    if (s.big && s.kind !== 'staff') {
      // ธนูทะลวง: วงลมเจาะอากาศทุก 1.6 ม.
      s.ringAt = (s.ringAt ?? 0) + sp * dt;
      if (s.ringAt > 1.6) {
        s.ringAt = 0;
        sfx.wave(x, y, z, { hex: SKILL_HEX.bow, radius: 0.65, life: 0.32, ry: Math.atan2(s.vx, s.vz), gain: 0.7 });
      }
    }
  }
  function shotBurst(s) {
    const { x, y, z } = s.mesh.position;
    if (s.kind === 'staff') {
      const k = s.big ? 1.8 : 1;
      sfx.flare(x, y, z, { hex: 0xff8a3c, size: 2.2 * k, life: 0.26, gain: 0.55 });
      sfx.fire(x, y, z, { n: Math.round(22 * k), speed: 4.2 * k, up: 2, size: [0.8 * k, 0.15], life: 0.55, drag: 5, fade: 0.6, hex: 0xffa64a });
      sfx.fog(x, y, z, { n: Math.round(10 * k), speed: 2 * k, up: 1.6, size: [0.5 * k, 1.7 * k], life: 1.1, hex: 0x3f362f, fade: 0.5 });
      sfx.embers(x, y, z, { n: Math.round(18 * k), speed: 4 * k, up: 3, hex: 0xffc861, hex2: 0xc2280c, life: 1.1 });
      sfx.wave(x, 0.07, z, { hex: 0xff8a3c, radius: 1.5 * k, life: 0.4 });
      sfx.decal('scorch', x, z, { hex: 0xff5a1f, radius: 0.9 * k, life: 3.5 });
      if (s.big) {
        sfx.dome(x, 0, z, { hex: 0xff9a4a, radius: 2.4, life: 0.45 });
        sfx.wall(x, 0, z, { hex: 0xc2380c, hex2: 0xffc861, radius: 2.4, height: 1.5, life: 0.6 });
        sfx.decal('crack', x, z, { hex: 0xff6a1f, radius: 2.1, life: 4 });
        rockRing(x, z, 1.5, 9, 0.7);
        rocks(x, z, 2, 14);
        env.shake(0.3);
      }
      return;
    }
    const hex = (s.kind === 'knife' ? VENOM_HEX : SKILL_HEX.bow);
    sfx.flare(x, y, z, { hex, size: s.big ? 2.4 : 1, life: 0.18, gain: 0.7 });
    fx.spark(x, y, z, { n: s.big ? 18 : 7, speed: s.big ? 8 : 5, hex, life: 0.25 });
    if (s.big) sfx.wave(x, y, z, { hex, radius: 1.3, life: 0.35, ry: Math.atan2(s.vx, s.vz) });
  }
  // ร่าย/ง้างยิงธรรมดา (ธนู/คทา): พลังไหลเข้ามือก่อนปล่อย
  function shootWindup(entry, kind, windup, ry) {
    const hex = SKILL_HEX[kind] ?? 0xffffff;
    draw(entry, ry, windup, hex);
    if (kind === 'staff') sfx.decal('rune', entry.pos.x, entry.pos.z, { hex, radius: 0.9, life: windup / 1000 + 0.35, at: entry, gain: 0.6 });
    later(windup, () => muzzle(entry, ry, hex, kind === 'staff' ? 1.6 : 1));
  }

  return { swing, slam, skill, charge, chargingTick, chargeFull, impact, parried, reflected, shotTick, shotBurst, shootWindup };
}
