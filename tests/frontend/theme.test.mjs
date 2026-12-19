import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { getPreference, resolveTheme } from '../../frontend/js/utils/theme.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const themeInitPath = path.resolve(__dirname, '../../frontend/js/theme-init.js');
const themeInitCode = fs.readFileSync(themeInitPath, 'utf8');

function runThemeInit({ storedValue, throwsOnRead = false, prefersDark = false }) {
  const dataset = {};
  let metaContent = null;
  const sandbox = {
    window: {
      localStorage: {
        getItem() {
          if (throwsOnRead) throw new Error('SecurityError');
          return storedValue;
        },
      },
      matchMedia() {
        return { matches: prefersDark };
      },
    },
    document: {
      documentElement: { dataset },
      querySelector(sel) {
        if (sel === 'meta[name="theme-color"]') {
          return {
            setAttribute(name, val) {
              if (name === 'content') metaContent = val;
            },
          };
        }
        return null;
      },
    },
  };

  vm.runInNewContext(themeInitCode, sandbox);
  return { theme: dataset.theme, metaContent };
}

test('resolveTheme: semua kombinasi preferensi dan prefers-color-scheme', () => {
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('dark', true), 'dark');
  assert.equal(resolveTheme('light', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('system', true), 'dark');
});

test('resolveTheme: nilai tidak valid jatuh ke system', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(null, false), 'light');
  assert.equal(resolveTheme('invalid', true), 'dark');
  assert.equal(resolveTheme('sepia', false), 'light');
});

test('getPreference: menangani nilai tidak valid dan localStorage melempar galat', () => {
  const prevWindow = globalThis.window;
  try {
    globalThis.window = {
      localStorage: {
        getItem() {
          throw new Error('PrivateModeError');
        },
      },
    };
    assert.equal(getPreference(), 'system');

    globalThis.window = {
      localStorage: {
        getItem() {
          return 'unknown-theme';
        },
      },
    };
    assert.equal(getPreference(), 'system');

    globalThis.window = {
      localStorage: {
        getItem() {
          return 'light';
        },
      },
    };
    assert.equal(getPreference(), 'light');
  } finally {
    globalThis.window = prevWindow;
  }
});

test('theme-init.js konsisten dengan resolveTheme di semua skenario', () => {
  const cases = [
    { storedValue: 'dark', prefersDark: false, expectedMeta: '#060708' },
    { storedValue: 'dark', prefersDark: true, expectedMeta: '#060708' },
    { storedValue: 'light', prefersDark: false, expectedMeta: '#E9E7E1' },
    { storedValue: 'light', prefersDark: true, expectedMeta: '#E9E7E1' },
    { storedValue: 'system', prefersDark: false, expectedMeta: '#E9E7E1' },
    { storedValue: 'system', prefersDark: true, expectedMeta: '#060708' },
    { storedValue: 'invalid', prefersDark: true, expectedMeta: '#060708' },
    { storedValue: null, prefersDark: false, expectedMeta: '#E9E7E1' },
    { storedValue: 'dark', throwsOnRead: true, prefersDark: true, expectedMeta: '#060708' },
    { storedValue: 'dark', throwsOnRead: true, prefersDark: false, expectedMeta: '#E9E7E1' },
  ];

  for (const c of cases) {
    const res = runThemeInit(c);
    const effectivePref = c.throwsOnRead ? 'system' : c.storedValue;
    const expectedTheme = resolveTheme(effectivePref, c.prefersDark);
    assert.equal(res.theme, expectedTheme);
    assert.equal(res.metaContent, c.expectedMeta);
  }
});
