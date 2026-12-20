export const fileKey = file => [file.name, file.size, file.lastModified].join(':');

export function selectNewMedia(existing, files) {
  const keys = new Set(existing.map(fileKey));
  return Array.from(files).filter(file => {
    const key = fileKey(file);
    if (keys.has(key) || !file.size || !/^(image|video)\//.test(file.type)) return false;
    keys.add(key);
    return true;
  });
}


// Keep the original order for GPS-derived stops. Retry failed requests one file at a time.
export function uploadBatches(items) {
  const pending = items.filter(item => item.state !== 'done');
  const batches = [];
  const maxBytes = 8 * 1024 * 1024;
  let batch = [];
  let bytes = 0;
  for (const item of pending) {
    const { size, type } = item.file;
    if (pending.length < 4 || item.state !== 'ready' || !type.startsWith('image/') || size > maxBytes) {
      batches.push([item]);
      batch = [];
      bytes = 0;
      continue;
    }
    if (!batch.length || batch.length === 4 || bytes + size > maxBytes) {
      batch = [];
      batches.push(batch);
      bytes = 0;
    }
    batch.push(item);
    bytes += size;
  }
  return batches;
}
