import test from 'node:test';
import assert from 'node:assert/strict';
import { indexTrips, searchTrips } from '../src/utils/journeyLog.js';

const outbound = {
  from_name: '서울', to_name: '제주', from_lat: 37.56, from_lng: 126.98,
  to_lat: 33.5, to_lng: 126.53, start_datetime: '2025-04-01T08:00:00'
};
const inbound = {
  ...outbound, from_name: '제주', to_name: '서울', from_lat: 33.5, from_lng: 126.53,
  to_lat: 37.56, to_lng: 126.98, start_datetime: '2025-04-03T08:00:00'
};
const trip = { id: 1, title: 'Spring 휴가', events: [inbound, outbound] };

test('return trips show the intermediate stop without changing API order', () => {
  const [row] = indexTrips([trip]);
  assert.equal(row.route, '서울 → 제주 → 서울');
  assert.equal(row.period, '2025.04.01 – 2025.04.03');
  assert.ok(row.distance > 800 && row.distance < 1000);
  assert.equal(trip.events[0], inbound);
});

test('search combines words, locations and dates across legs', () => {
  const rows = indexTrips([trip]);
  assert.equal(searchTrips(rows, ' SPRING 제주 2025.04.03 ', 'start', false).length, 1);
  assert.equal(searchTrips(rows, '제주 2025-04-01', 'start', false).length, 1);
  assert.equal(searchTrips(rows, '제주 부산', 'start', false).length, 0);
});

test('empty trips remain searchable and sorting does not change the index', () => {
  const rows = indexTrips([trip, { id: 2, created_at: '2026-01-01' }]);
  assert.equal(searchTrips(rows, '2026', 'start', false)[0].legs, 0);
  assert.equal(searchTrips(rows, '', 'start', false)[0].id, 2);
  assert.equal(searchTrips(rows, '', 'start', true)[0].id, 1);
  assert.equal(rows[0].id, 1);
});
