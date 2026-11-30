// สภาพอากาศกรุงเทพฯ จาก Open-Meteo (ฟรี ไม่ใช้ key · ใช้ส่วนตัวไม่เชิงพาณิชย์ · ข้อมูล CC BY 4.0 ให้เครดิตในหน้าวิธีเล่น)
// server ดึงที่เดียวแล้วแจกทุกห้อง → ทุกคนเห็นอากาศเดียวกัน และ IP ของผู้เล่นไม่ถูกส่งออกไปไหน
import { PLACE } from '../public/sky-core.js';

const TIMEOUT_MS = 8000;
export const REFRESH_MS = 15 * 60_000; // Open-Meteo อัปเดตค่าปัจจุบันทุก 15 นาที
export const RETRY_MS = 3 * 60_000; // ดึงพลาด ลองใหม่เร็วกว่าปกติ
export const STALE_MS = 90 * 60_000; // เก่ากว่านี้ไม่เชื่อแล้ว → กลับเป็นฟ้าปกติ (เวลายังตรง เพราะหน้าเว็บคิดเอง)
const URL_ = `https://api.open-meteo.com/v1/forecast?latitude=${PLACE.lat}&longitude=${PLACE.lon}&current=weather_code,cloud_cover,wind_speed_10m,temperature_2m`;

const num = (v, min, max) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : null);

// JSON → { code, cloud 0..1, wind km/h, temp °C } · ขาดรหัสอากาศ/เมฆ = null (ไม่เดา)
export function parseForecast(json) {
  const c = json?.current;
  const code = num(c?.weather_code, 0, 99);
  const cloud = num(c?.cloud_cover, 0, 100);
  if (code === null || cloud === null) return null;
  return { code: Math.round(code), cloud: cloud / 100, wind: num(c.wind_speed_10m, 0, 200) ?? 0, temp: num(c.temperature_2m, -50, 60) };
}

export function createWeather({ fetchImpl = fetch } = {}) {
  let data = null;
  let at = 0; // ดึงสำเร็จล่าสุด
  let nextAt = 0;
  let busy = false;

  return {
    // ค่าล่าสุดที่ยังเชื่อได้ หรือ null
    view: (now) => (data && now - at < STALE_MS ? data : null),
    isDue: (now) => !busy && now >= nextAt,
    async refresh(now) {
      busy = true;
      try {
        const res = await fetchImpl(URL_, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const next = parseForecast(await res.json());
        if (!next) throw new Error('รูปแบบข้อมูลไม่ตรงที่คาด');
        data = next;
        at = now;
        nextAt = now + REFRESH_MS;
        return true;
      } catch (err) {
        nextAt = now + RETRY_MS;
        console.warn('[weather]', err.message);
        return false;
      } finally {
        busy = false;
      }
    },
  };
}
