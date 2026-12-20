import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWeather, parseForecast, REFRESH_MS, RETRY_MS, STALE_MS } from '../server/weather.js';
import { hexOf, readWeather, rgb, skyState, sunAt, weatherIcon, weatherLabel } from '../public/sky-core.js';

const reply = (current) => async () => ({ ok: true, json: async () => ({ current }) });
const RAINY = { weather_code: 63, cloud_cover: 90, wind_speed_10m: 12, temperature_2m: 26.4 };
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
// เวลาไทยวันที่ 30 พ.ย. 2026
const thai = (h, m = 0) => Date.UTC(2026, 10, 30, h - 7, m);

test('parseForecast: แปลงค่า / ข้อมูลขาดหรือผิดชนิด = null', () => {
  assert.deepEqual(parseForecast({ current: RAINY }), { code: 63, cloud: 0.9, wind: 12, temp: 26.4 });
  assert.equal(parseForecast({}), null);
  assert.equal(parseForecast(null), null);
  assert.equal(parseForecast({ current: { weather_code: '63', cloud_cover: 10 } }), null);
  assert.equal(parseForecast({ current: { weather_code: 0, cloud_cover: 400 } }).cloud, 1);
  assert.equal(parseForecast({ current: { weather_code: 0, cloud_cover: 0 } }).temp, null);
});

test('createWeather: ดึงสำเร็จ → ครบรอบค่อยดึงใหม่', async () => {
  const w = createWeather({ fetchImpl: reply(RAINY) });
  assert.equal(w.view(0), null);
  assert.equal(w.isDue(0), true);
  assert.equal(await w.refresh(0), true);
  assert.equal(w.view(1).code, 63);
  assert.equal(w.isDue(REFRESH_MS - 1), false);
  assert.equal(w.isDue(REFRESH_MS), true);
});

test('createWeather: ดึงพลาด → ใช้ค่าเดิมต่อ ลองใหม่เร็ว พอเก่าเกินไปเลิกเชื่อ', async (t) => {
  t.mock.method(console, 'warn', () => {});
  let ok = true;
  const w = createWeather({ fetchImpl: async () => { if (!ok) throw new Error('ล่ม'); return reply(RAINY)(); } });
  await w.refresh(0);
  ok = false;
  assert.equal(await w.refresh(REFRESH_MS), false);
  assert.equal(w.view(REFRESH_MS).code, 63);
  assert.equal(w.isDue(REFRESH_MS + RETRY_MS), true);
  assert.equal(w.view(STALE_MS), null);
});

test('createWeather: HTTP error / JSON แปลก ไม่ throw · ระหว่างดึงไม่ดึงซ้ำ', async (t) => {
  t.mock.method(console, 'warn', () => {});
  assert.equal(await createWeather({ fetchImpl: async () => ({ ok: false, status: 429 }) }).refresh(0), false);
  assert.equal(await createWeather({ fetchImpl: reply({}) }).refresh(0), false);
  const w = createWeather({ fetchImpl: reply(RAINY) });
  const pending = w.refresh(0);
  assert.equal(w.isDue(0), false);
  await pending;
});

test('sunAt: ตรงกับเวลาขึ้น/ตกจริงของกรุงเทพฯ (ค่าจาก Open-Meteo 30 พ.ย. 2026)', () => {
  // ขอบบนดวงแตะขอบฟ้า = มุมเงย -0.83° · คลาดได้ 0.5° (~2 นาที)
  assert.ok(Math.abs(sunAt(1795994705_000).alt + 0.83) < 0.5, 'ขึ้น');
  assert.ok(Math.abs(sunAt(1796035687_000).alt + 0.83) < 0.5, 'ตก');
  assert.ok(sunAt(1795994705_000).east > 0.8, 'เช้าอยู่ตะวันออก');
  assert.ok(sunAt(1796035687_000).east < -0.8, 'เย็นอยู่ตะวันตก');
  assert.ok(sunAt(thai(12)).alt > 50);
  assert.ok(sunAt(thai(0)).alt < -50);
});

test('skyState: กลางวันสว่างกว่าเย็น สว่างกว่ากลางคืน · กลางคืนมีดาว ไฟเสาติด', () => {
  const noon = skyState(thai(12), null);
  const dusk = skyState(thai(18, 10), null);
  const night = skyState(thai(23), null);
  assert.ok(lum(noon.low) > lum(dusk.low) && lum(dusk.low) > lum(night.low));
  assert.ok(noon.keyI > night.keyI && noon.ambI > night.ambI);
  assert.equal(noon.star, 0);
  assert.equal(noon.lamp, 0);
  assert.equal(night.star, 1);
  assert.equal(night.lamp, 1);
  assert.equal(night.moon, true);
  assert.equal(noon.moon, false);
});

test('skyState: สลับแดด/จันทร์ตอนแสงหลักอ่อนสุด ไล่ทั้งวันไม่กระโดด', () => {
  let prev = skyState(thai(0), null);
  for (let m = 1; m < 24 * 60; m += 1) {
    const cur = skyState(thai(0, m), null);
    assert.ok(Math.abs(cur.ambI - prev.ambI) < 0.05 && Math.abs(cur.keyI - prev.keyI) < 0.12, `นาที ${m}`);
    assert.ok(Math.abs(lum(cur.low) - lum(prev.low)) < 12, `สีนาที ${m}`);
    if (cur.moon !== prev.moon) assert.ok(cur.keyI < 0.12, `สลับตอนแสง ${cur.keyI}`);
    for (const c of [cur.top, cur.low, cur.amb, cur.key]) assert.ok(c.every((v) => v >= 0 && v <= 255));
    assert.ok(Math.abs(Math.hypot(...cur.disc) - 1) < 0.02, 'ทิศดวงยาว 1');
    prev = cur;
  }
});

test('skyState: ฝนทำให้ครึ้ม แดดอ่อน ดาวหาย หมอกใกล้ขึ้น · ไฟเสาติดตอนกลางวัน', () => {
  const clear = skyState(thai(12), { code: 0, cloud: 0, wind: 5 });
  const rain = skyState(thai(12), { code: 65, cloud: 1, wind: 20 });
  assert.equal(clear.rain, 0);
  assert.equal(rain.rain, 1);
  assert.ok(rain.keyI < clear.keyI * 0.5);
  assert.ok(lum(rain.top) < lum(clear.top));
  assert.ok(rain.fogFar < clear.fogFar);
  assert.ok(rain.lamp > clear.lamp);
  assert.equal(skyState(thai(23), { code: 3, cloud: 1, wind: 0 }).star, 0);
  // กลางคืนฝนตกต้องยังมืด ไม่กลายเป็นเทาสว่าง
  assert.ok(lum(skyState(thai(23), { code: 65, cloud: 1, wind: 0 }).low) < 50);
});

test('readWeather: รหัส WMO → ชนิด', () => {
  const kind = (code, cloud = 0) => readWeather({ code, cloud, wind: 0 }).kind;
  assert.equal(kind(0), 'clear');
  assert.equal(kind(2, 0.5), 'cloudy');
  assert.equal(kind(3, 1), 'overcast');
  assert.equal(kind(45), 'fog');
  assert.equal(kind(61), 'rain');
  assert.equal(kind(82), 'rain');
  assert.equal(kind(95), 'storm');
  assert.equal(kind(71, 1), 'overcast'); // หิมะ: ไม่มีในไทย = ครึ้ม
  assert.ok(readWeather({ code: 65, cloud: 0, wind: 0 }).cloud >= 0.9);
  assert.equal(readWeather(null).kind, null);
});

test('ป้ายและไอคอน', () => {
  assert.equal(weatherLabel('rain', 0.2), 'ฝนปรอย');
  assert.equal(weatherLabel('rain', 0.7), 'ฝนตก');
  assert.equal(weatherLabel(null), '');
  assert.equal(weatherIcon('clear', 40), 'sun');
  assert.equal(weatherIcon(null, -20), 'moon');
  assert.equal(weatherIcon('storm', 40), 'w-storm');
  assert.equal(hexOf(rgb(0x123456)), 0x123456);
});

test('หมอกลานตรงตามอากาศและข้างขึ้นข้างแรมเดินตามวันจริง', () => {
  for (const [code, near, far] of [[0, 40, 190], [65, 30, 110], [45, 10, 50]]) {
    const state = skyState(thai(12), { code, cloud: 0, wind: 0 });
    assert.deepEqual([state.fogNear, state.fogFar], [near, far]);
  }
  const phase = day => skyState(thai(0) + day * 86400000, null).phase;
  assert.ok(Math.cos(phase(15) - phase(0)) < -0.99);
});
