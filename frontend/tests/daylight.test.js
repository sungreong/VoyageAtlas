import { buildTiming, travelInstant, travelInterval } from '../src/utils/journeyTime.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateSunPosition, solarPhase } from '../src/utils/globeDateTime.js';

test('UTC midday illuminates Greenwich, six hours earlier illuminates the east', () => {
  const noon = calculateSunPosition(new Date('2026-03-20T12:00:00Z'));
  const morning = calculateSunPosition(new Date('2026-03-20T06:00:00Z'));
  assert.ok(Math.abs(noon.lat) < 2 && Math.abs(noon.lng) < 3);
  assert.ok(Math.abs(morning.lng - 90) < 3);
});

test('tilt switches hemispheres and longitude wraps at midnight', () => {
  for (const year of [2024, 2026]) {
    const summer = calculateSunPosition(new Date(year + '-06-21T00:00:00Z'));
    const winter = calculateSunPosition(new Date(year + '-12-21T00:00:00Z'));
    assert.ok(summer.lat > 23 && winter.lat < -23);
    assert.ok(Math.abs(summer.lng) > 177 && Math.abs(summer.lng) <= 180);
  }
});

test('interpolate overnight travel, respecting offsets and date-only entries', () => {
  const timing = { departure_at: '2026-01-01T22:00:00+09:00', arrival_at: '2026-01-02T06:00:00+09:00' };
  const interval = travelInterval({ timing });
  assert.equal(travelInstant(interval, .5), Date.UTC(2026, 0, 1, 17));
  assert.equal(travelInstant(interval, 1), interval.end);
  assert.equal(travelInterval({ timing: {}, start_datetime: timing.departure_at }).start, undefined);
  assert.equal(travelInterval({ start_datetime: timing.departure_at }).start, interval.start);
  assert.equal(buildTiming('2026-01-01', { departure: '05:00', arrival: '05:00' }), null);
  const overnight = buildTiming('2026-01-01', { departure: '23:00', arrival: '03:00' });
  assert.equal(Date.parse(overnight.arrival_at) - Date.parse(overnight.departure_at), 4 * 3600000);
});

test('phase follows the traveler across the dawn and dusk boundaries', () => {
  const phases = [-150, -96, -85, 0, 85, 96, 150].map(lng =>
    solarPhase({ lat: 0, lng }, { lat: 0, lng: 0 }));
  assert.deepEqual(phases, ['밤', '새벽', '일출 무렵', '낮', '해 질 무렵', '황혼', '밤']);
});
