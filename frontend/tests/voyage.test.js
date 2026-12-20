import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVoyageService } from '../src/api/voyageService.js';
import { createHttpAdapters } from '../src/api/voyageAdapters.js';
import { TRANSPORTS, normalizeTransport } from '../src/config/transports.js';

test('all modes round-trip and an explicit override takes precedence', () => {
  for (const mode of Object.keys(TRANSPORTS)) {
    assert.equal(normalizeTransport({ transport: mode }), mode);
  }
  assert.equal(normalizeTransport({ transport: 'Ferry' }, 'plane'), 'ship');
  assert.equal(normalizeTransport({ transport: 'rail' }, 'ground'), 'ground');
  assert.equal(normalizeTransport({ transport: 'unknown' }), 'plane');
});

test('an offline trip list does not clear available events', async () => {
  const voyage = createVoyageService({
    journeys: {
      listEvents: async () => [],
      listTrips: async () => { throw new Error('offline'); }
    }
  });
  assert.deepEqual(await voyage.load(), { events: [], trips: null });
});

test('a partial media failure does not repeat trip creation or skip later uploads', async () => {
  const calls = [];
  const voyage = createVoyageService({
    journeys: { create: async () => { calls.push('create'); return [8, 9]; } },
    media: { upload: async id => {
      calls.push(id);
      if (id === 8) throw new Error('offline');
    } }
  });
  const result = await voyage.register({}, [['a'], ['b'], ['unmapped']]);
  assert.deepEqual(result, { firstId: 8, failed: [1, 3] });
  assert.deepEqual(calls, ['create', 8, 9]);
});

test('creation failure prevents uploads', async () => {
  let uploaded = false;
  const service = createVoyageService({
    journeys: { create: async () => { throw new Error('rejected'); } },
    media: { upload: async () => { uploaded = true; } }
  });
  await assert.rejects(service.register({}, [['photo']]), /rejected/);
  assert.equal(uploaded, false);
});

test('HTTP adapter maps the draft to the existing FastAPI contract', async () => {
  const { journeys } = createHttpAdapters({
    async post(path, payload) {
      assert.equal(path, '/events/simple');
      assert.deepEqual(payload, {
        title: 'Test', start_city: 'A', start_lat: 0, start_lng: 1, start_date: '2026-01-01T09:00:00Z',
        legs: [{ city_name: 'B', transport: 'train', lat: 2, lng: 0, arrival_date: '2026-01-01T12:00:00Z' }]
      });
      return { data: { event_ids: [17] } };
    }
  });
  assert.deepEqual(await journeys.create({
    title: 'Test', origin: { name: 'A', lat: 0, lng: 1 }, departure: '2026-01-01T09:00:00Z',
    stops: [{ name: 'B', transport: 'train', lat: 2, lng: 0, arrival: '2026-01-01T12:00:00Z' }]
  }), [17]);
});

test('place adapter forwards cancellation and rejects invalid coordinates', async () => {
  const { signal } = new AbortController();
  const { places } = createHttpAdapters({
    async get(path, options) {
      assert.equal(path, '/geocode');
      assert.equal(options.signal, signal);
      return { data: options.params.q ? { lat: 91, lng: 0 } : options.params };
    }
  });
  await assert.rejects(places.search('missing', signal), /Invalid geocoder/);
  assert.deepEqual(await places.reverse(0, 0, signal), { lat: 0, lng: 0 });
});

test('CSV and JSON use the correct import endpoints and export respects selection', async () => {
  const calls = [];
  const { transfer } = createHttpAdapters({
    post: async (url, data) => { calls.push([url, data]); return { data: { imported_events: 1 } }; },
    get: async (url, config) => { calls.push([url, config]); return { data: 'csv' }; }
  });
  const file = new Blob(['a,b']);
  file.name = 'trips.CSV';
  await transfer.importFile(file);
  await transfer.importFile({ name: 'trips.json', text: async () => '{"trips":[]}' });
  assert.equal(calls[0][0], '/data/csv');
  assert.equal(await calls[0][1].get('file').text(), 'a,b');
  assert.deepEqual(calls[1], ['/events/import', { trips: [] }]);
  await assert.rejects(transfer.download({ ids: [] }));
  assert.equal(await transfer.download({ format: 'csv', detail: 'basic', ids: [3, 7] }), 'csv');
  assert.equal(calls[2][1].params.trip_ids, '3,7');
});

test('management and favorites can be replaced without the HTTP client', async () => {
  const service = createVoyageService({
    management: { updateEvent: async (id, fields) => ({ id, ...fields }) },
    favorites: { list: async () => ['Seoul'] }
  });
  assert.deepEqual(await service.management.updateEvent(4, { transport: 'car' }), { id: 4, transport: 'car' });
  assert.deepEqual(await service.favorites.list(), ['Seoul']);
});
