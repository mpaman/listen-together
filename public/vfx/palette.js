// สีประจำอาชีพของเอฟเฟกต์ชุดใหม่ · กลุ่มสีตรงกับสีอาชีพในหน้าเลือกอาชีพ ผู้เล่นจำของเดิมได้
// body = สีเนื้อ (ทึบ อ่านออกบนพื้นสว่าง) · deep = ขอบมืด · core = แกนสว่างเส้นเล็ก · accent = สีแทรก
import * as THREE from 'three';

const set = (o) => Object.fromEntries(Object.entries(o).map(([k, hex]) => [k, new THREE.Color(hex)]));

export const PAL = {
  sword: set({ body: 0x2f7dff, deep: 0x173a9e, core: 0xd9ecff, accent: 0xffc23d }),
  dagger: set({ body: 0x7a2ff0, deep: 0x1c0b33, core: 0xf0b8ff, accent: 0xff3fa4 }),
  hammer: set({ body: 0xff7414, deep: 0x7a2a08, core: 0xffe08a, accent: 0xffb52e }),
  bow: set({ body: 0x18b458, deep: 0x0a5a32, core: 0xe9ffb8, accent: 0xb6e02a }),
  staff: set({ body: 0xff2f74, deep: 0x7d1050, core: 0xffe3a6, accent: 0xffa02e }),
  ice: set({ body: 0x2aa8f2, deep: 0x1557a8, core: 0xe4fbff, accent: 0x9be8ff }),
  venom: set({ body: 0x74c011, deep: 0x2c5208, core: 0xf1ffa0, accent: 0xb4e833 }),
  steel: set({ body: 0x8fa6c4, deep: 0x44556e, core: 0xffffff, accent: 0xffd45e }),
};
export const EARTH = set({ rock: 0x8f857b, rockDark: 0x6a5f57, dust: 0x9c8f82, dustDark: 0x6e6259, snow: 0xf4f9ff });

// ชื่อท่าที่ server ส่งมาในเหตุการณ์โดนตี → ชุดสีของมัน
const BY_MOVE = {
  thrust: 'sword', storm: 'sword', parry: 'sword', backstab: 'dagger', knife: 'dagger', venom: 'venom', quake: 'hammer', leap: 'hammer', whirl: 'hammer',
  snipe: 'bow', volley: 'bow', trap: 'bow', meteor: 'staff', frost: 'ice', icegrip: 'ice',
};
export const paletteKey = (weapon) => (PAL[weapon] ? weapon : BY_MOVE[weapon] ?? 'steel');
const CLASS_OF = { ice: 'staff', venom: 'dagger', steel: 'sword' };
export const classOf = (weapon) => CLASS_OF[paletteKey(weapon)] ?? paletteKey(weapon);
