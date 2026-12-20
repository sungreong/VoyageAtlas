import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadBatches } from '../src/utils/mediaSelection.js';

const photo = (mb = 1, state = 'ready', type = 'image/jpeg') =>
  ({ state, file: { size: mb * 1048576, type } });

test('upload in order, at most four photos and eight MiB per batch', () => {
  const items = [photo(5), photo(3), photo(), photo(), photo(), photo(), photo(), photo(9), photo(1,'ready','video/mp4'), photo()];
  const groups = uploadBatches(items);
  assert.deepEqual(groups.map(g => g.length), [2,4,1,1,1,1]);
  assert.deepEqual(groups.flat(), items);
});

test('skip completed files and isolate retries and small selections', () => {
  const retry = photo(1,'failed');
  const done = photo(1,'done');
  const a = photo(), b = photo(), c = photo();
  assert.deepEqual(uploadBatches([done,a,b,retry,c]), [[a,b],[retry],[c]]);
  assert.deepEqual(uploadBatches([a,b]), [[a],[b]]);
  assert.deepEqual(uploadBatches([done]), []);
});
