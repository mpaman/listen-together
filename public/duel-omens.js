// ท่าไหนเตือนตรงไหน นานเท่าไหร่ · ใช้ร่วมกันทั้งในลานและหน้าลองสกิล เห็นตรงกันเสมอ
// พื้นร้าวเรืองแสงแทนวงแดง (Man ขอ 2026-12-25): เขตคล้ำ = โดนตรงไหน · รอยลามจากขอบถึงกลาง = โดนตอนนั้น
import { BODY_RADIUS, loomLines } from './arena-rules.js';

// คืนรายการ { x, z, radius, ms, cls, wait?, strip? } · บวกรัศมีตัว เพราะ server นับว่าโดนตั้งแต่ขอบตัวแตะเขต
export function skillOmens(s, pos, { windup, ry, at, points = [], spots = [], lines = [], again, ms: until = windup }) {
  if (again && s.type === 'scroll') return at ? [{ x: at.x, z: at.z, radius: s.radius + BODY_RADIUS, ms: until, cls: s.cls }] : [];
  if (again && s.type !== 'ink') return []; // กดซ้ำสั่งของที่มีอยู่แล้ว ตัวท่าวาดทางของมันเอง
  const { cls, radius } = s;
  const warn = (p, r, ms, extra) => ({ x: p.x, z: p.z, radius: r + BODY_RADIUS, ms, cls, ...extra });
  const lane = (dir) => ({ strip: { ry: dir, length: s.length + BODY_RADIUS } });
  switch (s.type) {
    // วงที่ติดตัวคนเดินไปด้วยเตือนแค่ก่อนเริ่ม หลังจากนั้นดูจากไฟรอบตัว
    case 'seesaw': return [{ ...(at ?? pos), radius: s.radius, cls, ms: windup + s.warn, stone: true }];
    case 'stillair': return at ? [warn(at, radius, windup + s.readyMs + s.warn)] : [];
    case 'blooddoll': return [warn(pos, radius, windup, { strip: { ry, length: s.reach } })];
    case 'windstag': return [warn(pos, radius, windup, { strip: { ry, length: 2 } })];
    case 'bloodtrail': return [warn(pos, 0.3, windup, { strip: { ry, length: s.range } })];
    case 'timeloop': return [warn(pos, radius, windup)];
    case 'around': return [warn(pos, radius, windup)];
    // กระโจนถล่มมีแผ่นดินไหวตามอีกวง: เตือนต่อหลังลงพื้น
    case 'leap': return [warn(at, radius, windup), ...(s.quake ? [warn(at, s.quake.outer, windup + s.quake.wait, { wait: windup })] : [])];
    // ฝนดาว: เตือนทั้งวงก่อนดวงแรก แล้วเตือนดวงใหญ่อีกรอบ (ดวงเล็กแต่ละดวงมีวงของตัวเองในภาพท่า)
    case 'stars': {
      const last = windup + (s.count - 1) * s.every;
      return [warn(at, radius, windup), warn(at, s.finale.radius, last + s.finale.wait, { wait: last - 500 })];
    }
    case 'inkring': case 'pillar': return at ? [warn(at, radius, windup)] : [];
    case 'grab': return at ? [warn(at, radius, windup)] : [];
    // หมึกสาดตามเส้นที่ลากจริง · until = อีกกี่ ms จะสาด
    case 'ink': return lines.map(({ a, b }) => warn(a, s.width, until, { strip: { ry: Math.atan2(b.x - a.x, b.z - a.z), length: Math.hypot(b.x - a.x, b.z - a.z) } }));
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
