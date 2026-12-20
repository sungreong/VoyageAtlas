import test from 'node:test';
import assert from 'node:assert/strict';
import { selectNewMedia } from '../src/utils/mediaSelection.js';

const image = { name: 'seoul.jpg', type: 'image/jpeg', size: 20, lastModified: 1 };
const clip = { name: 'landing.mp4', type: 'video/mp4', size: 65, lastModified: 5 };

test('append valid selections without uploading duplicates again', () => {
  const current = [image];
  assert.deepEqual(selectNewMedia(current, [image, clip, {...clip}]), [clip]);
  assert.deepEqual(current, [image]);
  assert.ok(selectNewMedia(current, [{...image, lastModified: 2}]).length);
});

test('empty and non-media files stay out of the upload queue', () => {
  assert.deepEqual(selectNewMedia([], [{...image,size:0}, {...clip,type:'text/plain'}, image]), [image]);
});
