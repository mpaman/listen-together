import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const schedule = html.match(/<script id="seasonal-themes" type="application\/json">([\s\S]*?)<\/script>/)[1];
const initialTheme = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const controller = readFileSync(new URL('../public/theme.js', import.meta.url), 'utf8')
  .replace('export function createThemeToggle', 'function createThemeToggle');

const start = Date.parse('2026-12-01T00:00:00+07:00');
const end = Date.parse('2027-01-01T00:00:00+07:00');

function themeSession(initialTime, saved = {}) {
  let now = initialTime;
  let scheduled;
  let click;
  const storage = new Map(Object.entries(saved));
  const dataset = {};
  const media = { matches: false, addEventListener() {} };
  const context = vm.createContext({
    Date: { now: () => now, parse: Date.parse },
    localStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
    matchMedia: () => media,
    window: { matchMedia: () => media },
    document: {
      documentElement: { dataset },
      getElementById: () => ({ textContent: schedule }),
      querySelector: () => null,
      addEventListener() {},
    },
    setTimeout(callback, delay) { scheduled = { callback, delay }; },
    clearTimeout() {},
    button: {
      dataset: {},
      setAttribute() {},
      addEventListener(event, handler) { click = handler; },
    },
  });
  vm.runInContext(initialTheme, context);
  const initial = { ...dataset };
  vm.runInContext(controller + '\ncreateThemeToggle(button);', context);
  return {
    dataset, initial, storage, click: () => click(),
    reachBoundary() {
      now += scheduled.delay;
      scheduled.callback();
    },
  };
}

test('เทศกาลเปลี่ยนแค่ฉากในเกม หน้าเว็บยังเป็นธีมที่ผู้ใช้เลือก', () => {
  for (const [time, scene] of [[start - 1, ''], [start, 'snow'], [end - 1, 'snow'], [end, '']]) {
    for (const [saved, theme] of [[{}, 'light'], [{ 'listen-together:theme': 'dark' }, 'dark']]) {
      const session = themeSession(time, saved);
      assert.deepEqual(session.initial, { theme, sceneTheme: scene });
      assert.deepEqual(session.dataset, session.initial);
    }
  }
});

test('แท็บที่เปิดค้างข้ามวันสิ้นสุด หิมะหยุดเอง ธีมไม่เปลี่ยน', () => {
  const session = themeSession(end - 1, { 'listen-together:theme': 'dark' });
  session.reachBoundary();
  assert.deepEqual(session.dataset, { theme: 'dark', sceneTheme: '' });
});

test('กดสลับวน ตามเครื่อง สว่าง มืด และจำไว้', () => {
  const session = themeSession(start);
  const seen = [1, 2, 3].map(() => {
    session.click();
    return session.storage.get('listen-together:theme');
  });
  assert.deepEqual(seen, ['light', 'dark', 'system']);
  assert.equal(session.dataset.sceneTheme, 'snow');
});
