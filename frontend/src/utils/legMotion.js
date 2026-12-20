// Keep the recorder and player on the same five-second timeline.
// Integrate a trapezoidal speed profile so the moving portion ends at rest.
export function legMotion(elapsed, mode) {
  const t = Math.max(0, Math.min(1, (elapsed - .06) / .82));
  const ramp = mode === 'ship' ? .3 : mode === 'train' ? .23 : .18;
  const area = 1 - ramp;
  let progress = (t - ramp / 2) / area;
  if (t < ramp) progress = t * t / (2 * ramp * area);
  if (t > 1 - ramp) progress = 1 - (1 - t) ** 2 / (2 * ramp * area);
  return { progress, elapsed, stopped: elapsed >= .88 };
}

export function smoothRange(value, start, end) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function arrivalLabel(mode) {
  switch (mode) {
    case 'plane':
    case 'starship': return '착륙 완료';
    case 'ship': return '입항 완료';
    case 'train': return '정차 완료';
    default: return '도착 완료';
  }
}

// A previous sample preserves the final heading when no forward point remains.
export function legPosition(sample, progress) {
  const point = sample(progress);
  const backwards = progress > .996;
  const target = sample(progress + (backwards ? -.004 : .004));
  const [a, b] = backwards ? [target, point] : [point, target];
  const rad = Math.PI / 180;
  const delta = (b.lng - a.lng) * rad;
  const y = Math.sin(delta) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad)
    - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos(delta);
  return { ...point, backwards, targetLat: target.lat, targetLng: target.lng,
    targetAltitude: target.altitude, heading: (Math.atan2(y, x) / rad + 360) % 360 };
}
