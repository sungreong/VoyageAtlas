export function buildTiming(date, { departure, arrival } = {}) {
  if (departure && departure === arrival) return null;
  const result = {};
  for (const [key, clock] of [['departure_at', departure], ['arrival_at', arrival]]) {
    if (!clock) continue;
    const local = new Date(`${date}T${clock}:00`);
    if (key === 'arrival_at' && departure && arrival < departure) local.setDate(local.getDate() + 1);
    if (!Number.isFinite(local.getTime()) || local.getHours() !== Number(clock.slice(0, 2))) return null;
    result[key] = local.toISOString();
  }
  return result;
}

export function travelInterval(event) {
  if (!event) return {};
  const timing = event.timing ?? {
    departure_at: event.departure_at || event.start_datetime,
    arrival_at: event.arrival_at || event.end_datetime
  };
  const start = Date.parse(timing.departure_at);
  const end = Date.parse(timing.arrival_at);
  if (end > start) return { start, end };
  return { start: Number.isFinite(start) ? start : Number.isFinite(end) ? end : undefined };
}

export function travelInstant({ start, end }, progress) {
  return end === undefined ? start : start + (end - start) * Math.max(0, Math.min(1, progress));
}

const clockFormat = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const formatClock = ms => clockFormat.format(ms);

export function timingLabel(event) {
  if (!event.timing) return '';
  const { start, end } = travelInterval(event);
  if (start === undefined) return '';
  if (end === undefined) return `${event.timing.departure_at ? '출발' : '도착'} ${formatClock(start)}`;
  const later = new Date(start).toDateString() !== new Date(end).toDateString();
  return `${formatClock(start)} → ${formatClock(end)}${later ? ' (다음 날)' : ''}`;
}
