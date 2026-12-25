// ท่าไหนเตือนตรงไหน นานเท่าไหร่ · ใช้ร่วมกันทั้งในลานและหน้าลองสกิล เห็นตรงกันเสมอ
// พื้นร้าวเรืองแสงแทนวงแดง (Man ขอ 2026-12-25): เขตคล้ำ = โดนตรงไหน · รอยลามจากขอบถึงกลาง = โดนตอนนั้น
import { BODY_RADIUS, loomLines } from './arena-rules.js';

// คืนรายการ { x, z, radius, ms, cls, wait?, strip? } · บวกรัศมีตัว เพราะ server นับว่าโดนตั้งแต่ขอบตัวแตะเขต
export function skillOmens(s, pos, { windup, ry, at, points = [], spots = [] }) {
  const { cls, radius } = s;
  const warn = (p, r, ms, extra) => ({ x: p.x, z: p.z, radius: r + BODY_RADIUS, ms, cls, ...extra });
  const lane = (dir) => ({ strip: { ry: dir, length: s.length + BODY_RADIUS } });
  switch (s.type) {
    // วงที่ติดตัวคนเดินไปด้วยเตือนแค่ก่อนเริ่ม หลังจากนั้นดูจากไฟรอบตัว
    case 'around': return [warn(pos, radius, windup)];
    case 'leap': return [warn(at, radius, windup)];
    case 'line': return points.map((p, i) => warn(p, radius, windup + i * s.every));
    case 'burst': return spots.map((p, i) => warn(p, radius, windup + i * s.every));
    case 'loom': return loomLines(at, ry, s).map((l, i) => warn(l, radius, windup + i * s.every, { ...lane(l.ry), wait: i ? windup + (i - 2) * s.every : 0 }));
    case 'strip': case 'area': {
      // ท่าหลายจังหวะ: เตือนรอบแรกถึงทีแรก แล้วเตือนอีกรอบถึงทีปิด (ทีแรงสุด)
      const lay = s.type === 'strip' ? lane(ry) : {};
      const [first, last] = [s.hits?.[0] ?? { at: 0 }, s.hits?.at(-1) ?? { at: 0 }];
      return [
        warn(at, first.radius ?? radius, windup + first.at, lay),
        // ทีแรกตรึงแล้วเดินหนีไม่ได้อยู่ดี ไม่ต้องเตือนซ้ำทับลายของท่า
        ...(last.at > first.at && !first.root ? [warn(at, last.radius ?? radius, windup + last.at, { ...lay, wait: windup + first.at })] : []),
      ];
    }
    default: return [];
  }
}
