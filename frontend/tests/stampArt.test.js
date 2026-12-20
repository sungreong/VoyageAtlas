import test from 'node:test';
import assert from 'node:assert/strict';
import { countries } from '../src/utils/passport.js';
import { landmarks } from '../src/utils/stampLandmarks.js';
import { sceneNames, scenePaths } from '../src/utils/stampScenes.js';

test('every passport code has one distinct drawing and a searchable caption', () => {
  const art = new Set();
  for (const {code} of countries) {
    assert.notEqual(Boolean(landmarks[code]), Boolean(scenePaths[code]), code);
    const paths = landmarks[code] ? [landmarks[code][1]] : scenePaths[code];
    assert.ok(paths.every(path => path?.startsWith('M')),code);
    assert.ok(landmarks[code]?.[0] || sceneNames[code]?.split(' · ').every(Boolean),code);
    art.add(paths.join('|'));
  }
  assert.equal(art.size,countries.length);
  assert.equal(Object.keys(landmarks).length + Object.keys(scenePaths).length, countries.length);
});
