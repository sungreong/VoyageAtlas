export const formatRouteDate = (dateValue) => {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }).format(date);
};

// Approximate solar declination and equation of time using the UTC fractional year.
export function calculateSunPosition(date = new Date()) {
  const day = 86400000;
  const year = date.getUTCFullYear();
  const jan = Date.UTC(year, 0, 1);
  const fraction = (date.getTime() - jan) / day;
  const minutes = (fraction % 1) * 1440;
  const a = 2 * Math.PI * (fraction - 0.5) * day / (Date.UTC(year + 1, 0, 1) - jan);
  const correction = 229.18 * (0.000075 + 0.001868 * Math.cos(a) - 0.032077 * Math.sin(a)
    - 0.014615 * Math.cos(2 * a) - 0.040849 * Math.sin(2 * a));
  const tilt = 0.006918 - 0.399912 * Math.cos(a) + 0.070257 * Math.sin(a)
    - 0.006758 * Math.cos(2 * a) + 0.000907 * Math.sin(2 * a)
    - 0.002697 * Math.cos(3 * a) + 0.00148 * Math.sin(3 * a);
  return { lat: tilt * 180 / Math.PI, lng: (720 - (minutes + correction) / 4) % 360 - 180 };
}

// Classify twilight at the moving vehicle, independent of the viewer's clock.
export function solarPhase({ lat, lng }, sun) {
  const rad = Math.PI / 180;
  const angle = (lng - sun.lng) * rad;
  const height = Math.sin(lat * rad) * Math.sin(sun.lat * rad)
    + Math.cos(lat * rad) * Math.cos(sun.lat * rad) * Math.cos(angle);
  const rising = Math.sin(angle) < 0;
  if (height < Math.sin(-12 * rad)) return '밤';
  if (height < 0) return rising ? '새벽' : '황혼';
  if (height < Math.sin(8 * rad)) return rising ? '일출 무렵' : '해 질 무렵';
  return '낮';
}
