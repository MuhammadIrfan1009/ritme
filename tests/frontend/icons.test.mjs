import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ICON_PATHS } from '../../frontend/js/components/icons.js';

const EXPECTED_ICON_NAMES = [
  'home',
  'list',
  'sun',
  'cal',
  'check',
  'chart',
  'gear',
  'search',
  'plus',
  'spark',
  'clock',
  'flag',
  'play',
];

describe('icons.js', () => {
  it('exposes exactly the 13 Calm Focus icon paths', () => {
    const actualKeys = Object.keys(ICON_PATHS).sort();
    const expectedKeys = [...EXPECTED_ICON_NAMES].sort();
    assert.deepEqual(actualKeys, expectedKeys);
  });

  it('has non-empty SVG path strings for every icon', () => {
    for (const name of EXPECTED_ICON_NAMES) {
      assert.equal(typeof ICON_PATHS[name], 'string');
      assert.ok(ICON_PATHS[name].trim().length > 0, `Icon ${name} path should not be empty`);
    }
  });

  it('does not use innerHTML in icons.js', () => {
    const src = readFileSync(resolve('frontend/js/components/icons.js'), 'utf8');
    assert.equal(src.includes('innerHTML'), false);
  });
});
