import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const schedule = html.match(/<script id="seasonal-themes" type="application\/json">([\s\S]*?)<\/script>/)[1];
const initialTheme = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const controller = readFileSync(new URL('../public/theme.js', import.meta.url), 'utf8')
  .replace('export function createTheme', 'function createTheme');

const start = Date.parse('2026-12-01T00:00:00+07:00');
const end = Date.parse('2027-01-01T00:00:00+07:00');

function themeSession(initialTime, saved = {}) {
  let now = initialTime;
  let scheduled;
  const buttons = ['system', 'light', 'dark'].map((mode) => ({ dataset: { mode }, setAttribute(_name, value) { this.pressed = value; } }));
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
    buttons,
  });
  vm.runInContext(initialTheme, context);
  const initial = { ...dataset };
  vm.runInContext(controller + '\nvar theme = createTheme(buttons);', context);
  return {
    dataset, initial, storage, theme: () => context.theme, pressed: () => buttons.filter((b) => b.pressed === 'true').map((b) => b.dataset.mode),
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

test('เลือกธีมจากหน้าตั้งค่า จำไว้ และมีปุ่มเดียวที่ติดอยู่ · ค่าที่ไม่รู้จักไม่มีผล', () => {
  const session = themeSession(start);
  for (const mode of ['light', 'dark', 'system', 'neon']) {
    session.theme().preview(mode);
    session.theme().save();
    const now = mode === 'neon' ? 'system' : mode;
    assert.equal(session.storage.get('listen-together:theme'), now);
    assert.deepEqual(session.pressed(), [now]);
  }
  assert.equal(session.dataset.sceneTheme, 'snow');
});

test('ลองธีมแล้วไม่บันทึก กลับเป็นธีมเดิม', () => {
  const session = themeSession(start, { 'listen-together:theme': 'light' });
  session.theme().preview('dark');
  assert.equal(session.dataset.theme, 'dark');
  assert.equal(session.storage.get('listen-together:theme'), 'light');
  session.theme().reload();
  assert.equal(session.dataset.theme, 'light');
});
