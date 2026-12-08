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

test('Christmas starts on December 1 and ends on January 1 in Bangkok', () => {
  for (const [time, theme, scene] of [[start - 1, 'light', ''], [start, 'christmas', 'snow'],
    [end - 1, 'christmas', 'snow'], [end, 'light', '']]) {
    const session = themeSession(time);
    assert.equal(session.initial.theme, theme);
    assert.equal(session.initial.sceneTheme, scene);
    assert.deepEqual(session.dataset, session.initial);
  }
});

test('a tab left open restores the saved theme and clears the snow at expiry', () => {
  const session = themeSession(end - 1, { 'listen-together:theme': 'dark' });
  assert.equal(session.initial.theme, 'christmas');
  assert.equal(session.dataset.theme, 'christmas');
  session.click();
  assert.deepEqual(session.dataset, { theme: 'light', sceneTheme: '' });
  session.reachBoundary();
  assert.deepEqual(session.dataset, { theme: 'dark', sceneTheme: '' });
});

test('an explicit seasonal choice survives reload without changing the usual preference', () => {
  const base = { 'listen-together:theme': 'dark' };
  const session = themeSession(start, base);
  session.click();
  assert.equal(session.dataset.theme, 'light');
  const reloaded = themeSession(start, Object.fromEntries(session.storage));
  assert.deepEqual(reloaded.initial, { theme: 'light', sceneTheme: '' });
  assert.deepEqual(reloaded.dataset, reloaded.initial);
  assert.equal(session.storage.get('listen-together:theme'), 'dark');
});
