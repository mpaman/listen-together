// node tools/vfx-lab/measure.mjs (ต้องเปิด server.mjs ไว้ก่อน) · พิมพ์ตารางเทียบต้นทุน
import { openPage } from './cdp.mjs';

const rows = [];
for (const cls of process.argv[2]?.split(',') ?? ['sword', 'hammer', 'staff']) {
  for (const set of ['none', 'old', 'new']) {
    const page = await openPage('http://127.0.0.1:3188/lab/shot.html?idle'); // หน้าเปล่าที่มี importmap
    try {
      rows.push(await page.run(`const { measure } = await import('/lab/measure.js'); return measure({ set: '${set}', cls: '${cls}' });`));
    } finally {
      await page.close();
    }
  }
}
console.table(rows);
