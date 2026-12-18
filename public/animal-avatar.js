// รูปโปรไฟล์เป็นหน้าสัตว์แทนตัวอักษรตัวแรก — สุ่มจากชื่อแบบตายตัว (ชื่อเดิมได้สัตว์เดิมทุกเครื่อง ไม่ต้องเก็บที่ server)
// วาดเองเป็น SVG แบบ comic แบน: ขอบหมึก ไม่มี gradient/เงา ให้เข้ากับธีม · ไม่ใช้ emoji เพราะแต่ละเครื่องหน้าตาไม่เหมือนกัน

const INK = '#15182a';
const LINE = `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"`;
const eyes = (y = 18, dx = 3.6, r = 1.4) => `<circle cx="${16 - dx}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${16 + dx}" cy="${y}" r="${r}" fill="${INK}"/>`;

// viewBox 32×32 วางกลางที่ (16, 18) · ตัวกรอบวงกลมของ .avatar ตัดส่วนเกินเอง
export const ANIMALS = [
  {
    name: 'แมว',
    svg: `<path d="M7.5 15 9 4.5l6 6M24.5 15 23 4.5l-6 6" fill="#c9c4bd" ${LINE}/>
      <circle cx="16" cy="18" r="9.5" fill="#c9c4bd" ${LINE}/>${eyes()}
      <path d="M14.8 21h2.4L16 22.4z" fill="#f08a9c"/>
      <path d="M5 20.5h5M5.5 23l4.5-1.2M27 20.5h-5M26.5 23 22 21.8" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>`,
  },
  {
    name: 'หมา',
    svg: `<circle cx="16" cy="18" r="9.5" fill="#e2b27a" ${LINE}/>
      <ellipse cx="7.5" cy="16" rx="3.2" ry="6.5" transform="rotate(18 7.5 16)" fill="#8a5a35" ${LINE}/>
      <ellipse cx="24.5" cy="16" rx="3.2" ry="6.5" transform="rotate(-18 24.5 16)" fill="#8a5a35" ${LINE}/>
      ${eyes(17)}<ellipse cx="16" cy="22.5" rx="4.5" ry="3.3" fill="#fff6ea" ${LINE}/>
      <ellipse cx="16" cy="21.2" rx="1.8" ry="1.2" fill="${INK}"/>`,
  },
  {
    name: 'หมี',
    svg: `<circle cx="8.5" cy="10.5" r="3.6" fill="#a5714a" ${LINE}/><circle cx="23.5" cy="10.5" r="3.6" fill="#a5714a" ${LINE}/>
      <circle cx="16" cy="18" r="9.5" fill="#a5714a" ${LINE}/>${eyes(16.5)}
      <ellipse cx="16" cy="22" rx="4.4" ry="3.4" fill="#ead2b0" ${LINE}/>
      <ellipse cx="16" cy="20.8" rx="1.7" ry="1.1" fill="${INK}"/>`,
  },
  {
    name: 'กระต่าย',
    svg: `<ellipse cx="11.5" cy="8" rx="2.8" ry="7.5" fill="#f7f2ea" ${LINE}/><ellipse cx="20.5" cy="8" rx="2.8" ry="7.5" fill="#f7f2ea" ${LINE}/>
      <ellipse cx="11.5" cy="8.5" rx="1.1" ry="5" fill="#f4a7b4"/><ellipse cx="20.5" cy="8.5" rx="1.1" ry="5" fill="#f4a7b4"/>
      <circle cx="16" cy="21" r="8.5" fill="#f7f2ea" ${LINE}/>${eyes(20.5, 3.4)}
      <path d="M14.9 23.5h2.2L16 24.7z" fill="#f08a9c"/>`,
  },
  {
    name: 'จิ้งจอก',
    svg: `<path d="M7 14 8 4l7.5 6.5M25 14 24 4l-7.5 6.5" fill="#ef7d3c" ${LINE}/>
      <path d="M8.5 6.5 9 10M23.5 6.5 23 10" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="16" cy="18" r="9.5" fill="#ef7d3c" ${LINE}/>
      <path d="M7 19q4.5-.5 9 7.5 4.5-8 9-7.5-1 6.5-9 8.5-8-2-9-8.5z" fill="#fff6ea"/>${eyes(17)}
      <ellipse cx="16" cy="23.3" rx="1.5" ry="1" fill="${INK}"/>`,
  },
  {
    name: 'แพนด้า',
    svg: `<circle cx="8.5" cy="10.5" r="3.6" fill="${INK}"/><circle cx="23.5" cy="10.5" r="3.6" fill="${INK}"/>
      <circle cx="16" cy="18" r="9.5" fill="#fbfaf7" ${LINE}/>
      <ellipse cx="12" cy="17.5" rx="2.4" ry="3.2" transform="rotate(30 12 17.5)" fill="${INK}"/>
      <ellipse cx="20" cy="17.5" rx="2.4" ry="3.2" transform="rotate(-30 20 17.5)" fill="${INK}"/>
      <circle cx="12.3" cy="17.3" r="0.9" fill="#fff"/><circle cx="19.7" cy="17.3" r="0.9" fill="#fff"/>
      <ellipse cx="16" cy="22" rx="1.6" ry="1.1" fill="${INK}"/>`,
  },
  {
    name: 'กบ',
    svg: `<circle cx="10" cy="11.5" r="4" fill="#7cc46a" ${LINE}/><circle cx="22" cy="11.5" r="4" fill="#7cc46a" ${LINE}/>
      <ellipse cx="16" cy="20" rx="11" ry="8" fill="#7cc46a" ${LINE}/>
      <circle cx="10" cy="11.5" r="2.2" fill="#fff"/><circle cx="22" cy="11.5" r="2.2" fill="#fff"/>
      <circle cx="10.3" cy="11.8" r="1.2" fill="${INK}"/><circle cx="21.7" cy="11.8" r="1.2" fill="${INK}"/>
      <path d="M10 21.5q6 5 12 0" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="8" cy="19.5" r="1.4" fill="#f4a7b4"/><circle cx="24" cy="19.5" r="1.4" fill="#f4a7b4"/>`,
  },
  {
    name: 'นกฮูก',
    svg: `<path d="M7 12 8 4.5l5 5M25 12l-1-7.5-5 5" fill="#9b7653" ${LINE}/>
      <ellipse cx="16" cy="19" rx="10" ry="10" fill="#9b7653" ${LINE}/>
      <circle cx="11.8" cy="16.5" r="4" fill="#fff6ea" ${LINE}/><circle cx="20.2" cy="16.5" r="4" fill="#fff6ea" ${LINE}/>
      <circle cx="11.8" cy="16.8" r="1.8" fill="${INK}"/><circle cx="20.2" cy="16.8" r="1.8" fill="${INK}"/>
      <path d="M14.4 20.5h3.2L16 23.5z" fill="#f2a541" ${LINE}/>`,
  },
  {
    name: 'หมู',
    svg: `<path d="M7.5 13 7 6l6 4M24.5 13 25 6l-6 4" fill="#f4a7b4" ${LINE}/>
      <circle cx="16" cy="18" r="9.5" fill="#f4a7b4" ${LINE}/>${eyes(16)}
      <ellipse cx="16" cy="21.5" rx="4" ry="3" fill="#f08a9c" ${LINE}/>
      <ellipse cx="14.6" cy="21.5" rx="0.8" ry="1.1" fill="${INK}"/><ellipse cx="17.4" cy="21.5" rx="0.8" ry="1.1" fill="${INK}"/>`,
  },
  {
    name: 'เพนกวิน',
    svg: `<circle cx="16" cy="18" r="10" fill="#2b2f45" ${LINE}/>
      <circle cx="12.8" cy="19.5" r="4.2" fill="#fbfaf7"/><circle cx="19.2" cy="19.5" r="4.2" fill="#fbfaf7"/>
      <ellipse cx="16" cy="23" rx="4" ry="3" fill="#fbfaf7"/>
      ${eyes(18.8, 3, 1.3)}<path d="M13.6 21.6h4.8L16 24.6z" fill="#f2a541" ${LINE}/>
      <circle cx="10" cy="22.5" r="1.2" fill="#f4a7b4"/><circle cx="22" cy="22.5" r="1.2" fill="#f4a7b4"/>`,
  },
  {
    name: 'หนู',
    svg: `<circle cx="8" cy="11" r="5" fill="#b8b2ad" ${LINE}/><circle cx="24" cy="11" r="5" fill="#b8b2ad" ${LINE}/>
      <circle cx="8" cy="11" r="2.8" fill="#f4a7b4"/><circle cx="24" cy="11" r="2.8" fill="#f4a7b4"/>
      <circle cx="16" cy="19" r="8.5" fill="#b8b2ad" ${LINE}/>${eyes(18, 3.2)}
      <circle cx="16" cy="22" r="1.3" fill="#f08a9c"/>
      <path d="M6 21h5M6.5 23.5l4.5-1.3M26 21h-5M25.5 23.5 21 22.2" stroke="${INK}" stroke-width="1" stroke-linecap="round"/>`,
  },
  {
    name: 'เสือ',
    svg: `<circle cx="8.5" cy="10.5" r="3.4" fill="#f5a03a" ${LINE}/><circle cx="23.5" cy="10.5" r="3.4" fill="#f5a03a" ${LINE}/>
      <circle cx="16" cy="18" r="9.5" fill="#f5a03a" ${LINE}/>
      <path d="M16 9v3.5M13 9.6l.8 2.6M19 9.6l-.8 2.6M6.8 16.5h2.6M6.8 19.5h2.2M25.2 16.5h-2.6M25.2 19.5H23" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>
      ${eyes(17)}<ellipse cx="16" cy="22.3" rx="4.2" ry="3" fill="#fff6ea" ${LINE}/>
      <ellipse cx="16" cy="21" rx="1.5" ry="1" fill="${INK}"/>`,
  },
];

// สีพื้นวงกลม 8 สี โทน comic (สีอ่อนพอให้หน้าสัตว์ขอบหมึกเด่น และไม่ชนกันเองเวลาวางเรียง)
export const AVATAR_BG = ['#f6c445', '#7fd1ae', '#f28b7d', '#8fb0f5', '#d9a3e3', '#f5a35c', '#b5d86a', '#7ccfe0'];

// FNV-1a · seed คนละค่าให้สัตว์กับสีสุ่มแยกกัน (ไม่งั้นแมวจะได้สีเดิมทุกตัว)
function hashName(name, seed) {
  let hash = seed;
  for (const ch of String(name)) {
    hash ^= ch.codePointAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

export const animalIndex = (name) => hashName(name, 0x811c9dc5) % ANIMALS.length;
const colorIndex = (name) => hashName(name, 0x5bd1e995) % AVATAR_BG.length;

// หน้าตาเริ่มต้นจากชื่ออย่างเดียว — ใช้กับคนที่ไม่อยู่ในห้องแล้ว (เช่นชื่อ "เพิ่มโดย" ในคิว)
const lookFromName = (name) => ({ animal: animalIndex(name), color: colorIndex(name) });

// เดินไปช่องถัดไปจนเจอที่ยังว่าง · ถ้าเต็มทุกช่อง (คนเกินจำนวนแบบ) ยอมซ้ำที่ช่องเดิม
function firstFree(start, size, used) {
  for (let step = 0; step < size; step += 1) {
    const i = (start + step) % size;
    if (!used.has(i)) return i;
  }
  return start;
}

// แจกหน้าตาให้ทั้งห้องไม่ให้ซ้ำกัน: ไล่ตามลำดับรายชื่อ (คนเข้าก่อนได้ตัวที่ชอบก่อน) คนหลังที่ชนจะเลื่อนไปตัวถัดไป
// ชื่อซ้ำกัน = คนเดียวกันในสายตาคนดู ใช้หน้าตาเดียวกัน · ได้ไม่ซ้ำสัตว์ถึง 12 คน และไม่ซ้ำสีถึง 8 คน
export function assignLooks(names, chosen = new Map()) {
  const looks = new Map();
  const usedAnimals = new Set();
  const usedColors = new Set();
  // คนที่เลือกรูปเองได้ตามที่เลือกเสมอ คนที่เหลือค่อยเลี่ยงตัวที่ถูกจองไว้
  for (const name of names) {
    const own = chosen.get(name);
    if (!own) continue;
    usedAnimals.add(own.animal);
    usedColors.add(own.color);
    looks.set(name, own);
  }
  for (const name of names) {
    if (looks.has(name)) continue;
    const pref = lookFromName(name);
    const look = {
      animal: firstFree(pref.animal, ANIMALS.length, usedAnimals),
      color: firstFree(pref.color, AVATAR_BG.length, usedColors),
    };
    usedAnimals.add(look.animal);
    usedColors.add(look.color);
    looks.set(name, look);
  }
  return looks;
}

// หน้าตาที่ใช้จริง: ถ้าอยู่ในห้องใช้ค่าที่แจกแล้ว ไม่งั้นใช้ค่าจากชื่อ
let roomLooks = new Map();
export function setRoomLooks(names) {
  roomLooks = assignLooks(names, chosenLooks);
}

// รูปที่เจ้าของบัญชีตั้งเอง: "a:<สัตว์>:<สี>" หรือรูปที่อัปโหลด · เซิร์ฟเวอร์ตรวจรูปแบบแล้ว (server/face.js)
const photos = new Map();
const chosenLooks = new Map();
export const isPhoto = (face) => typeof face === 'string' && face.startsWith('data:image/jpeg;base64,');
export function setFace(name, face) {
  photos.delete(name);
  chosenLooks.delete(name);
  if (isPhoto(face)) photos.set(name, face);
  const [, animal, color] = /^a:(\d+):(\d+)$/.exec(face ?? '') ?? [];
  if (ANIMALS[animal] && AVATAR_BG[color]) chosenLooks.set(name, { animal: Number(animal), color: Number(color) });
}
export const photoOf = (name) => photos.get(name) ?? null;

export const lookOf = (name) => chosenLooks.get(name) ?? roomLooks.get(name) ?? lookFromName(name);
export const animalFor = (name) => ANIMALS[lookOf(name).animal];
export const colorFor = (name) => AVATAR_BG[lookOf(name).color];

// คืน markup SVG — เป็นข้อความคงที่ในไฟล์นี้ทั้งหมด ไม่มีชื่อผู้ใช้ปนเข้าไป จึงใส่ innerHTML ได้ปลอดภัย
export const animalSvg = (name) => animalSvgAt(lookOf(name).animal);
export function animalSvgAt(animal) {
  return `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${ANIMALS[animal].svg}</svg>`;
}
