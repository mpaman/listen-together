// ปีนบันได: มือและเท้าต้องอยู่ตรงซี่จริงตลอดช่วงที่เกาะ ไม่ลื่นไปตามซี่
import assert from 'node:assert/strict';
import test from 'node:test';
import { climbPose } from '../public/lounge-motion-climb.js';
import { P } from '../public/lounge-motion-pose.js';
import { climbs, ladderGrip } from '../public/sky-land.js';

const [ladder] = climbs;

test('จุดที่มือกับเท้าเกาะ ตรงกับซี่บันไดเสมอ และมีจุดเกาะอย่างน้อยสองจุด', () => {
  for (let up = .3; up < 5; up += .037) {
    const pose = climbPose({ up, gap: ladder.gap, slope: ladder.slope });
    const onRung = [P.Ry, P.Ly, P.ry, P.ly].filter((at) => {
      const n = (up + pose[at] * .72) / ladder.gap;
      return Math.abs(n - Math.round(n)) < .01;
    });
    assert.ok(onRung.length >= 2, `สูง ${up.toFixed(2)} เกาะแค่ ${onRung.length} จุด`);
  }
});

test('ใช้ท่าปีนเฉพาะตอนพ้นพื้นและยังไม่ถึงปากบันได', () => {
  const at = (k) => ladderGrip(ladder.x, ladder.bottom + (ladder.top - ladder.bottom) * k, ladder.start + (ladder.end - ladder.start) * k);
  assert.equal(at(0), null);
  assert.ok(at(.5));
  assert.equal(at(1), null);
  assert.equal(ladderGrip(ladder.x + 5, ladder.bottom + 2, ladder.start), null);
});
