import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PUBLIC = new URL('../public/', import.meta.url);
const { icons } = JSON.parse(readFileSync(new URL('manifest.webmanifest', PUBLIC), 'utf8'));

// Chrome 144 ขึ้นไปดูแค่ที่อยู่ไฟล์ ไม่เปิดดูรูป เปลี่ยนรูปโดยใช้ที่อยู่เดิมแล้วแอปที่ติดตั้งไว้จะค้างไอคอนเก่าตลอด
test('ไอคอนแอป: ที่อยู่ต้องเปลี่ยนตามเนื้อรูป แอปที่ติดตั้งแล้วจึงรู้ว่ามีไอคอนใหม่', () => {
  for (const { src } of icons) {
    const url = new URL(src, 'https://x');
    const hash = createHash('sha256').update(readFileSync(new URL(`.${url.pathname}`, PUBLIC))).digest('hex').slice(0, 8);
    assert.equal(url.searchParams.get('v'), hash, `${url.pathname} ต้องเป็น ?v=${hash}`);
  }
});
