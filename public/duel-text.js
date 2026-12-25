// คำแนะนำสั้นๆ ของลานประลอง (Man ขอ 2026-11-30: ข้อความเดิมยาว ไม่อยากอ่าน)
// หลัก: บรรทัดละไม่กี่คำ ไม่มีตัวเลขตอนสู้ · ตัวเลขละเอียดอยู่ในการ์ดอาชีพใต้ "ดูตัวเลข" ที่เดียว
import { CHARGES, SKILLS, SLOTS, skillOf, STATUS_KINDS, WEAPONS } from './arena-rules.js';

// hit = กดตี · hold = กดตีค้าง
export const CLASS_LINES = {
  sword: { hit: 'ฟันกว้าง', hold: 'แทงพุ่ง' },
  dagger: { hit: 'แทงรัว', hold: 'แทงหลัง ×2' },
  hammer: { hit: 'ทุบเป็นวง', hold: 'ทุบรอบตัว มึน' },
  spear: { hit: 'จิ้มไกล', hold: 'แทงทะลุบล็อก' },
  bow: { hit: 'ยิงเร็ว', hold: 'ยิงแรง' },
  staff: { hit: 'ไฟลูกใหญ่', hold: 'ไฟยักษ์' },
  shield: { hit: 'กระแทกโล่', hold: 'ดันกระเด็น' },
};
// สกิล 1 ท่า = 1 คำบอก ใส่ช่องไหนก็ใช้คำเดียวกัน
export const SKILL_LINES = {
  riftwave: 'ส่งคลื่น ทิ้งรอยแยก', riftburst: 'ระเบิดรอยแยกทุกรอย', parry: 'กดตอนเขาฟัน = สวนกลับ', riftstep: 'พุ่งฟันทะลุตัวคู่', riftcut: 'ฟันเส้นเดียวข้ามลาน', daybreak: 'ดาบแสงปักลง แสงแผ่ออก',
  shadow: 'ส่งเงา กดซ้ำ = สลับที่', bloodrush: 'ฟันรัว 5 ครั้ง', bloodweb: 'ขึงใยตรึงแล้วรัด', bloodfan: 'ซัดมีดเลือด 5 เล่ม', redmoon: 'หายตัว ฟันทั้งวง', nightline: 'พุ่งทะลุ เงาฟันตาม',
  thrown: 'ค้อนไปแล้ววนกลับ', leap: 'กระโจนทุบ ทำให้ลอย', faultline: 'หินผุดเป็นแนว ทำให้ลอย', eruption: 'ลาวาปะทุใต้เท้าคู่', gravity: 'รวมหินทั้งลานทุ่มใส่', firewheel: 'หมุนค้อนไฟไล่คน',
  cyclone: 'พายุดูดเข้ากลาง', trap: 'วางกับดัก แล้วรีบเดินออก', volley: 'ยิง 3 ดอกเป็นพัด', galepush: 'คลื่นลมผลักกระเด็น', skybeam: 'ยิงลำแสงทะลุลาน', stormbird: 'นกบินไปแล้วโฉบกลับ',
  blackhole: 'หลุมดำดูดแล้วระเบิด', rewind: 'ย้อนที่เดิม คืนเลือด', orbit: 'ดาววนรอบตัว เดินชนได้', sandglass: 'ทรายถ่วงให้ช้าแล้วแตก', timestop: 'หยุดเวลา ฟันทั้งวง', loom: 'ด้ายทองฟันไขว้ 5 เส้น',
  spikes: 'หอกผุดเป็นแนว', bash: 'พุ่งชน ทำให้มึน',
};

// ผลของสกิลที่อ่านจากตัวเลขในกติกาไม่ได้
const TAGS = {
  riftwave: ['ทิ้งรอยแยก'], riftburst: ['ต่อรอย', 'ต้องมีรอยแยก'], riftcut: ['สไลด์ออกข้าง'], shadow: ['สลับที่'], bloodrush: ['+3 ต่อตราเลือด', 'บล็อกได้'], redmoon: ['หายตัว'],
  thrown: ['โดนได้ 2 ครั้ง', 'ค้อนไม่อยู่ในมือ'], leap: ['พื้นแตก', 'กระโดดหลบได้'], cyclone: ['ดูด 1.2 วิ'], trap: ['โดนได้ทุกคน', 'กระโดดข้ามได้'],
  blackhole: ['ดูด 1.5 วิ', 'ขอบวงโดนครึ่ง'], rewind: ['คืนเลือดไม่เกิน 20'], timestop: ['วิ่งออกจากวงก่อนหน้าปัดเต็ม'], spikes: ['กระโดดหลบได้'], icegrip: ['กระโดดหลบได้'], parry: ['กันดาเมจ', 'ตีลูกยิงกลับ'], venom: ['บล็อกได้'],
  riftstep: ['พุ่ง 5 m', 'ทิ้งรอยแยก'], bloodfan: ['5 เล่ม', 'ใกล้ยิ่งแรง'], eruption: ['โดน 3 ระลอก'], galepush: ['ผลักไกล'], sandglass: ['เดินช้า', 'แล้วแตกซ้ำ'],
  daybreak: ['เดินออกจากวง'], bloodweb: ['โดน 2 จังหวะ'], nightline: ['สไลด์ออกข้าง'], faultline: ['กระโดดหลบได้'], gravity: ['ดูดเข้ากลาง', 'วิ่งออกจากวง'], firewheel: ['เดินได้เต็มที่', 'ถอยออกห่าง'],
  volley: ['โดนได้หลายดอก'], skybeam: ['สไลด์ออกข้าง'], stormbird: ['โดนได้ 2 ครั้ง', 'ยิงต่อได้'], orbit: ['ตีและเดินได้'], loom: ['เส้นไขว้คนละทิศ'],
};

// keys = ชื่อปุ่มจริงของเครื่องนี้ { hit, q, r, v } · skills = ชุดที่ใส่มา (ไม่ส่ง = ชุดเริ่มต้น) · คืน [[ปุ่ม, คำ], …]
export function classRows(kind, keys, skills) {
  const line = CLASS_LINES[kind];
  if (!line) return [];
  return [[keys.hit, line.hit], ['ค้าง', line.hold], ...SLOTS.map((slot) => [keys[slot], SKILL_LINES[skillOf({ cls: kind, skills }, slot)]]).filter(([, text]) => text)];
}

// ป้ายผลของสกิล: ดาเมจ → สถานะ (ดึงจากกติกา เปลี่ยนค่าแล้วป้ายตามเอง) → คำเสริม
export function skillChips(key) {
  const s = SKILLS[key];
  if (!s) return [];
  const dmg = s.dmg ?? s.counter;
  return [
    ...(dmg ? [{ text: `${dmg} ดาเมจ` }] : []),
    ...STATUS_KINDS.filter((kind) => s[kind] > 0).map((kind) => ({ kind, text: `${s[kind] / 1000} วิ` })),
    ...(TAGS[key] ?? []).map((text) => ({ text })),
  ];
}

// ---------- คำเตือนตอนพลาด: ขึ้นอย่างละครั้งต่อแมตช์ ----------
// key = ชื่อ action ใน keybinds ที่โชว์เป็นปุ่มนำหน้า (null = ไม่มีปุ่ม)
export const MISS_TIPS = {
  whiff: { key: 'skill', text: 'กดตอนเขากำลังฟัน' },
  ownTrap: { key: null, text: 'วางกับดักแล้วรีบเดินออก' },
  trap: { key: 'jump', text: 'กระโดดข้ามกับดักได้' },
  jump: { key: 'jump', text: 'ท่านี้กระโดดหลบได้' },
  omen: { key: 'roll', text: 'พื้นร้าวถึงกลางเมื่อไหร่ โดนตอนนั้น' },
  early: { key: null, text: 'ค้างปุ่มตีให้นานกว่านี้' },
};
// เราโดนตีแบบนี้ ควรเตือนข้อไหน (null = ไม่ต้อง)
export function missTipForHit(ev, myId) {
  if (ev.target !== myId || ev.blocked) return null;
  if (ev.weapon === 'trap') return ev.by === myId ? 'ownTrap' : 'trap';
  const spec = SKILLS[ev.weapon] ?? CHARGES[ev.weapon] ?? WEAPONS[ev.weapon];
  if (['area', 'strip', 'burst', 'loom'].includes(spec?.type)) return 'omen';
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
