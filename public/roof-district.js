// หน่วยเป็นเมตร จุดกำเนิดอยู่กลางดาดฟ้า +X ไปอโศกตามสุขุมวิท -Z ข้ามไปฝั่งสุขุมวิทเลขคี่
// อ้างอิงหมุด Times Square 13.7377647, 100.558792 และแนวถนนใน Google Maps
// https://www.timessquare.co.th/ · JLL ระบุ 27 ชั้น จึงประเมินความสูงรวมชั้นห้างและงานระบบราว 96 ม.
export const STREET = -96;
export const SUKHUMVIT = -45;
export const ASOK = 324;
export const STATION = 196;
export const REACH = 510;
export const SLOPE = 0.45;
export const DISTRICT_YAW = 0.47;
export const RAIL = { y: STREET + 14, z: SUKHUMVIT };
export const CAR = 21.8;
export const CARS = 4;
export const HALF_TRAIN = CAR * CARS / 2;
export const asokX = (z) => ASOK + (z - SUKHUMVIT) * SLOPE;

// ซอยเข้าจากสุขุมวิทฝั่งเดียวตามเลขคู่/คี่ ด้านที่ลึกเข้าไปในซอยย่อเป็นเส้นตรง
export const SOIS = [
  { id: 10, x: -159, side: 1 }, { id: 12, x: -66, side: 1 },
  { id: 14, x: 183, side: 1 }, { id: 15, x: -91, side: -1 },
  { id: 17, x: 23, side: -1 }, { id: 19, x: 112, side: -1 },
  { id: 23, x: 470, side: -1 },
];
export const soiX = (soi, z) => soi.x + (z - SUKHUMVIT) * (soi.side > 0 ? 0.31 : SLOPE);

// ความสูงยอดจาก The Skyscraper Center (อาคาร 11139, 28589, 3025 และ 2531) ที่เหลือประมาณจากภาพและชั้น
export const LANDMARKS = {
  times: { x: 0, z: 0, h: -STREET },
  westin: { x: 39, z: -117, h: 92 },
  sheraton: { x: 62, z: 25, h: 121 },
  terminal: { x: 163, z: -130, h: 177.4 },
  ashton: { x: 104, z: -260, h: 193 },
  interchange: { x: 381, z: -115, h: 165 },
  exchange: { x: 395, z: 21, h: 175 },
  sofitel: { x: -187, z: -98, h: 132 },
  hilton: { x: 245, z: -345, h: 112 },
};

// จอดตรงกึ่งกลางชานชาลา ใช้ช่วงเร่งและเบรกแบบความเร่งคงที่เพื่อไม่ให้หัวขบวนกระตุก
const SPEED = 16;
const BRAKE = 8;
const DWELL = 13;
const RUN = (REACH + HALF_TRAIN + STATION) / SPEED + BRAKE / 2;
export const PERIOD = RUN * 2 + DWELL;
export function trainCenter(seconds, direction) {
  const t = (seconds + RUN) % PERIOD - RUN;
  const away = Math.max(-t, t - DWELL, 0);
  const distance = away < BRAKE ? SPEED * away * away / (2 * BRAKE) : SPEED * (away - BRAKE / 2);
  return STATION + direction * Math.sign(t) * distance;
}
