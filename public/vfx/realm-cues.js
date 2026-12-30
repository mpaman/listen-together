// ไม้ตายแต่ละท่ากางฉากเมื่อไหร่ นานเท่าไหร่ · ตัวเลขมาจากกติกาของท่านั้นเสมอ ฉากจึงหุบพร้อมกับตอนที่ท่าหมดฤทธิ์
import { SKILLS } from '../arena-rules.js';

const sec = (ms) => ms / 1000;
const TAIL = 700; // ค้างให้เห็นผลหลังทีปิดก่อนหุบ
const last = (s) => s.hits?.at(-1).at ?? 0;
// อยู่ถึงกี่ ms นับจากกดปุ่ม
const UNTIL = {
  blooddoll: s => s.windup + s.life + 300, windstag: s => s.windup + s.life + 350, timeloop: s => s.windup + s.life + 510,
  bloodmoon: (s) => s.windup + s.life + 350,
  inkworld: (s) => s.windup + s.life,
  hawk: (s) => s.windup + s.life,
  winddrake: (s) => s.windup + s.life,
  stormpillar: (s) => s.windup + s.life,
  deathmark: (s) => s.windup + s.wait + TAIL,
  titanhand: (s) => s.slamAt + TAIL,
  timestop: (s) => s.windup + s.undo.boom + TAIL,
  loom: (s) => s.windup + s.strands * s.every + s.snap.wait + TAIL,
  starchess: (s) => s.falls.at(-1) + TAIL,
};
// ช่วงที่ server บอกว่าท่าจบก่อนเวลา → หุบฉากในอีกกี่วินาที
const END = { 'blooddoll.end': 0.25, 'windstag.end': 0.32, 'timeloop.end': 0.51, 'hawk.hawkEnd': 0, 'winddrake.drakeEnd': 0, 'stormpillar.pillarEnd': 0.5, 'deathmark.pop': 1 };

export function createRealmCues(realms) {
  return {
    skill(e, key, s, ry, ex = {}) {
      if (!realms.has(key)) return;
      if (ex.again) {
        if (key === 'windstag') realms.close(key, e, sec(s.dashMs + 320));
        if (key === 'inkworld') realms.close(key, e, sec(SKILLS.inkworld.seal.wait + TAIL));
        return;
      }
      const wait = key === 'blooddoll' ? s.windup : s.windup * 0.35; // เริ่มกางระหว่างง้าง เต็มพอดีตอนท่าออก
      const until = (UNTIL[key] ?? ((x) => x.windup + last(x) + TAIL))({ ...SKILLS[key], ...s });
      realms.open(key, e, { ry, wait: sec(wait), sec: sec(until - wait) });
    },
    art(key, step, e) {
      const wait = END[`${key}.${step}`];
      if (wait !== undefined) realms.close(key, e, wait);
    },
  };
}
