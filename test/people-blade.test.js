// อาวุธต้องไม่ทะลุหัวหรืออกของคนถือ ไม่ว่าท่าไหน (เคยมีใบมีดนักฆ่าพาดผ่านปากตอนแทง)
import assert from 'node:assert/strict';
import test from 'node:test';
import { bladeCheck } from '../tools/bodies/blade-check.mjs';

test('อาวุธทุกอาชีพไม่จมหัวหรืออกคนถือเกินผิว ในทุกท่า', async () => {
  const deep = (await bladeCheck()).filter((f) => f.head > .06 || f.chest > .06);
  assert.deepEqual(deep, []);
});
