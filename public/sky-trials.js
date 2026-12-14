import { climbs, islandAt, islands } from './sky-land.js';

// นับจากศูนย์เหมือนเส้นทางหลัก เวลาจำกัดเริ่มเมื่อลงเท้าครั้งแรกเท่านั้น
export const heatLimits = new Map([[6, 3200], [7, 2800], [11, 2600], [12, 2400], [16, 2250], [19, 2050], [21, 2100], [22, 1900], [24, 1750]]);
export const springs = [10, 18, 23];
export const pulses = new Map([
  [21, {period: 3250, open: 1050}],
  [24, {period: 2950, open: 820}],
]);

export function landingLocked(index, age) {
  const pulse = pulses.get(index);
  return Boolean(pulse && gatePhase(pulse, age).locked);
}
export const shutters = climbs.slice(1).map(c => ({
  index: c.index - 1, x: c.x, z: (c.start+c.end)/2, y: (c.bottom+c.top)/2,
  period: c.index === 14 ? 4100 : 3500, open: c.index === 14 ? 1850 : 1380,
}));

export function jumpSpeed(index, normal) {
  return springs.includes(index) ? 13.6 : normal;
}

export function bridgeZ(ms) {
  return -14 + .45 * Math.sin(ms * Math.PI / 1350);
}

export function gatePhase(gate, ms) {
  const phase = ms % gate.period;
  const closed = gate.period - gate.open;
  return phase < closed ? { locked: true, left: closed-phase } : { locked: false, left: gate.period-phase };
}

export function trapHit(index, pos, elapsed, age) {
  if (index === 3 && Math.abs(pos.x-.15) < 1 && Math.abs(pos.z-bridgeZ(elapsed)) < .36
      && pos.y < 2.06 && pos.y > .8) return 'ชนคานแดง';
  const limit = heatLimits.get(index);
  if (limit && age >= limit && pos.y <= islands[index].y + .08
      && islandAt(pos.x,pos.z) === index) return 'แท่นร้อนเกินไป';
  const gate = shutters.find(g => g.index === index);
  if (gate && Math.abs(pos.y-gate.y) < .42 && Math.abs(pos.z-gate.z) < .54
      && Math.abs(pos.x-gate.x) < .7 && gatePhase(gate,age).locked) return 'ชนประตู';
  return '';
}

export function obstacleHint(index, age, pos) {
  if (index === 3) return 'กระโดดข้ามคานแดง';
  const pulse = pulses.get(index+1);
  if (pulse) {
    const {locked,left} = gatePhase(pulse,age);
    const hint = springs.includes(index) ? 'สปริง' : 'แท่นถัดไป';
    return hint + (locked ? ' · เปิดใน ' : ' · ลงได้อีก ')+(left/1000).toFixed(1)+' วิ';
  }
  if (springs.includes(index)) return 'สปริง · กระโดดจากกลางแท่น';
  const limit = heatLimits.get(index);
  if (limit) return 'แท่นร้อน · โดดใน '+(Math.max(0,limit-age)/1000).toFixed(1)+' วิ';
  const gate = shutters.find(g => g.index === index);
  if (!gate) return '';
  if (pos.y > gate.y+.42) return 'ผ่านแล้ว · ปีนต่อ';
  const {locked,left} = gatePhase(gate,age);
  return (locked ? 'เปิดใน ' : 'ปิดใน ')+(left/1000).toFixed(1)+' วิ';
}
