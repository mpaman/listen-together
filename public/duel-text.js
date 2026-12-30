// คำแนะนำสั้นๆ ของลานประลอง (Man ขอ 2026-11-30: ข้อความเดิมยาว ไม่อยากอ่าน)
// หลัก: บรรทัดละไม่กี่คำ ไม่มีตัวเลขตอนสู้ · ตัวเลขละเอียดอยู่ในการ์ดอาชีพใต้ "ดูตัวเลข" ที่เดียว
import { CHARGES, SKILLS, SLOTS, skillOf, WEAPONS } from './arena-rules.js';

// hit = กดตี · hold = กดตีค้าง
export const CLASS_LINES = {
  sword: { hit: 'ฟันกว้าง', hold: 'แทงพุ่ง' },
  dagger: { hit: 'แทงรัว', hold: 'ย่องแทง เลือดไหล' },
  hammer: { hit: 'ทุบเป็นวง', hold: 'ทุบรอบตัว มึน' },
  spear: { hit: 'จิ้มไกล', hold: 'แทงทะลุบล็อก' },
  bow: { hit: 'ยิงเร็ว', hold: 'ยิงแรง' },
  staff: { hit: 'ไฟลูกใหญ่', hold: 'ไฟยักษ์' },
  shield: { hit: 'กระแทกโล่', hold: 'ดันกระเด็น' },
};
// สกิล 1 ท่า = 1 คำบอก ใส่ช่องไหนก็ใช้คำเดียวกัน
export const SKILL_LINES = {
  bloodtrail: 'แทงแล้วพุ่งตามรอยเอง', blooddoll: 'เข็มโดนแล้วหุ่นลากตัวจริง',
  seesaw: 'วางกระดานให้ดีดคู่เอง',
  stillair: 'ศรค้างแล้วพุ่งใส่จุดเล็ง', windstag: 'ขี่กวางแล้วพุ่งปิดท้ายเอง',
  timedebt: 'พักแผลแล้วส่งคืนบางส่วน', timeloop: 'เรียกร่างอดีตช่วยยิง',
  riftwave: 'ส่งคลื่น สุดทางแตกเป็นสอง', riftburst: 'ระเบิดรอยแยกทุกรอย', parry: 'กดตอนเขาฟัน = สวนกลับ', riftstep: 'พุ่งฟันทะลุ โดน = คืนคูล', riftcut: 'ฟันข้ามลาน การ์ดแตก', daybreak: 'ดาบแสงปัก ทิ้งวงฟื้นเลือด', inkline: 'ลากหมึก กดซ้ำ = เส้นสอง', inkring: 'ขังในวงหมึก ข้ามเส้น = โดน', sakura: 'กลีบเกาะตัว แล้วบานระเบิด', inkworld: 'ฟันยิงเส้นหมึก กดซ้ำ = ตรา',
  shadow: 'เงาตีตาม กดซ้ำ = สลับที่', bloodrush: 'ฟันรัว 5 ครั้ง ดูดเลือด', bloodweb: 'ขึงใยตรึงแล้วรัด ติดพิษ', bloodfan: 'ซัดมีด ปักครบ 3 เลือดไหล', redmoon: 'หายตัว ฟันทั้งวง', nightline: 'พุ่งทะลุ เลือดน้อยโดนหนัก', shadowchain: 'ปาโซ่ เกี่ยวแล้วลากมาแทง', nightbeast: 'อสูรตะปบ ตาบอด แล้วงับ', bloodmoon: 'จันทร์แดง ตีแล้วเลือดไหล', deathmark: 'ฝังตรา เก็บดาเมจไว้ระเบิด',
  thrown: 'ค้อนไปกลับ โดนสองที = มึน', leap: 'กระโจนทุบมึน คลื่นหินตาม', faultline: 'หินผุดเป็นแนว ทำให้ลอย', eruption: 'ลาวาปะทุ เหยียบ = ติดไฟ', gravity: 'ทุ่มภูเขา หินแตกกระจาย', firewheel: 'หมุนค้อนไฟ ยิ่งโดนยิ่งแรง', rockwall: 'กำแพงสะท้อน กดซ้ำ = ดัน', titanhand: 'มือหินคว้า บีบ แล้วฟาด', voltleap: 'กระโจนทุบ ฟ้าผ่าตามคู่', thundergod: 'ค้อนยักษ์ทุบ ใช้ประจุเพิ่ม', stormpillar: 'ปักเสา ลากสายฟ้าผ่านคู่',
  cyclone: 'พายุดูดและเคลื่อนไปเรื่อย ๆ', trap: 'กับดักซ่อน แล้วรีบเดินออก', volley: 'ยิง 3 ดอก เด้งขอบลานได้', galepush: 'คลื่นลมผลัก ชนขอบ = มึน', skybeam: 'ลำแสงทะลุลาน ยิ่งไกลยิ่งแรง', stormbird: 'นกบินไปแล้วโฉบกลับ', huntmark: 'ติดตรา ยิงครบแล้วระเบิด', winddragon: 'มังกรพุ่งผ่าน แล้วดิ่งลง', windstep: 'ระเบิดลมดีดถอย ยิงพัด', starfall: 'ดาวตกทั้งวง ยิงโดนเรียกเพิ่ม', galeheart: 'เร่งตัวเอง วิ่งไวยิงไว', hawk: 'เหยี่ยวโฉบตามธนูที่โดน', winddrake: 'กดซ้ำ = สั่งมังกรเลี้ยว',
  blackhole: 'หลุมดำดูด กลืนลูกยิง', rewind: 'ย้อนที่เดิม คืนเลือด', orbit: 'ดาววนรอบตัว กดซ้ำ = เหวี่ยง', sandglass: 'ถ่วงให้ช้า ยืดคูลดาวน์คู่', timestop: 'หยุดเวลา ลากกลับที่เดิม', loom: 'ขึงกรงด้าย แตะเส้น = โดน', starjelly: 'แมงกะพรุน ยิงโดน = วาร์ปตาม', starchess: 'หมากยักษ์ตกทีละตัว',
  spikes: 'หอกผุดเป็นแนว', bash: 'พุ่งชน ทำให้มึน',
};

// keys = ชื่อปุ่มจริงของเครื่องนี้ { hit, q, r, v } · skills = ชุดที่ใส่มา (ไม่ส่ง = ชุดเริ่มต้น) · คืน [[ปุ่ม, คำ], …]
export function classRows(kind, keys, skills) {
  const line = CLASS_LINES[kind];
  if (!line) return [];
  return [[keys.hit, line.hit], ['ค้าง', line.hold], ...SLOTS.map((slot) => [keys[slot], SKILL_LINES[skillOf({ cls: kind, skills }, slot)]]).filter(([, text]) => text)];
}

// ---------- คำเตือนตอนพลาด: ขึ้นอย่างละครั้งต่อแมตช์ ----------
// key = ชื่อ action ใน keybinds ที่โชว์เป็นปุ่มนำหน้า (null = ไม่มีปุ่ม)
export const MISS_TIPS = {
  whiff: { key: 'skill', text: 'กดตอนเขากำลังฟัน' },
  ownTrap: { key: null, text: 'วางกับดักแล้วรีบเดินออก' },
  trap: { key: 'jump', text: 'กระโดดข้ามกับดักได้' },
  jump: { key: 'jump', text: 'ท่านี้กระโดดหลบได้' },
  omen: { key: 'roll', text: 'ลายที่พื้นลามเต็มเมื่อไหร่ โดนตอนนั้น' },
  cells: { key: null, text: 'ก้าวออกจากช่องที่สว่าง' },
  early: { key: null, text: 'ค้างปุ่มตีให้นานกว่านี้' },
};
// เราโดนตีแบบนี้ ควรเตือนข้อไหน (null = ไม่ต้อง)
export function missTipForHit(ev, myId) {
  if (ev.target !== myId || ev.blocked) return null;
  if (ev.weapon === 'trap') return ev.by === myId ? 'ownTrap' : 'trap';
  const spec = SKILLS[ev.weapon] ?? CHARGES[ev.weapon] ?? WEAPONS[ev.weapon];
  if (['area', 'strip', 'burst', 'loom', 'grab', 'ink', 'stars', 'pillar', 'hawk', 'drake'].includes(spec?.type)) return 'omen';
  if (spec?.type === 'chess') return 'cells';
  return spec?.ground || spec?.type === 'slam' ? 'jump' : null;
}

// ---------- นับว่าเล่นอาชีพนี้ไปกี่ครั้ง ----------
export const TIP_TIMES = 3; // เล่นครบเท่านี้ = รู้แล้ว ไม่ต้องขึ้นอีก
const KEY = 'duel-tip-seen';
// เปิดคำสอนกลับ = อยากเห็นใหม่ → นับใหม่
export function resetTips(storage) {
  try {
    (storage ?? globalThis.localStorage).removeItem(KEY);
  } catch {
    // เก็บไม่ได้อยู่แล้ว = ขึ้นทุกครั้งอยู่แล้ว
  }
}
// ปุ่มตีที่จะบอกผู้เล่น: จอสัมผัส = ปุ่มบนจอ · ไม่ล็อกเมาส์ (Mac/trackpad) = คีย์บอร์ด เพราะนิ้วใช้ลากกล้องอยู่
export function hitLabel({ touch, drag, swapped, key }) {
  if (touch) return 'ตี';
  if (drag) return key;
  return swapped ? 'คลิกขวา' : 'คลิก';
}
// คืน true = ยังควรขึ้น (และนับครั้งนี้ไปแล้ว) · เก็บไม่ได้ (โหมดส่วนตัว) = ขึ้นตามปกติ
export function shouldTip(kind, storage) {
  try {
    const store = storage ?? globalThis.localStorage;
    const parsed = JSON.parse(store.getItem(KEY) ?? '{}');
    const seen = parsed && typeof parsed === 'object' ? parsed : {};
    const n = Number(seen[kind]) || 0;
    if (n >= TIP_TIMES) return false;
    store.setItem(KEY, JSON.stringify({ ...seen, [kind]: n + 1 }));
    return true;
  } catch {
    return true;
  }
}
