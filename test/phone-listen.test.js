// ฟังบนมือถือ: พับจอแล้วต้องไม่ฝืนสั่งเล่น กลับมาแล้วเล่นต่อ
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRest } from '../public/phone-listen.js';

test('พับจอแล้วระบบหยุดเพลงให้ = พักรอจนกลับมา ไม่สั่งเล่นซ้ำ', () => {
  const rest = createRest({ touch: true });
  assert.equal(rest.check(true, 0), false);
  rest.hide(1000);
  assert.equal(rest.check(false, 1100), false);
  assert.equal(rest.check(true, 1500), true);
  assert.equal(rest.check(true, 600_000), true);
  rest.show();
  assert.equal(rest.check(true, 600_100), false);
});

test('คนกดหยุดเองจากหน้าจอล็อกหลังพับไปนานแล้ว ยังส่งเข้าห้องตามเดิม', () => {
  const rest = createRest({ touch: true });
  rest.hide(0);
  rest.check(false, 1000);
  assert.equal(rest.check(true, 30_000), false);
});

test('คอมสลับแท็บแล้วเพลงต้องเดินต่อ ไม่เข้าโหมดพัก', () => {
  const rest = createRest({ touch: false });
  rest.hide(0);
  assert.equal(rest.check(true, 100), false);
});

// เคยพังทั้งหน้าบนมือถือเพราะเรียกใช้แต่ลืม import เทสต์บนคอมมองไม่เห็น
test('app.js นำเข้าทุกตัวที่ใช้กับมือถือ', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const imported = [...source.matchAll(/^import \{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((name) => name.trim()));
  for (const name of ['registerServiceWorker', 'createRest', 'HIDE_PAUSE_MS']) assert.ok(imported.includes(name), name);
});
