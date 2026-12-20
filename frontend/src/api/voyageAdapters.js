import { createManagementAdapters } from './managementAdapters.js';

// The only HTTP mapping used by globe loading, registration and media uploads.
export function createHttpAdapters(client) {
  async function list(path) {
    const { data } = await client.get(path, { timeout: 12000 });
    if (!Array.isArray(data)) throw new TypeError(`Expected an array from ${path}`);
    return data;
  }

  async function lookup(params, signal) {
    const { data } = await client.get('/geocode', { params, signal, timeout: 8000 });
    if (!Number.isFinite(data?.lat) || !Number.isFinite(data?.lng) ||
        Math.abs(data.lat) > 90 || Math.abs(data.lng) > 180) {
      throw new TypeError('Invalid geocoder coordinates');
    }
    return data;
  }

  return {
    ...createManagementAdapters(client),
    places: {
      search: (q, signal) => lookup({ q }, signal),
      reverse: (lat, lng, signal) => lookup({ lat, lng }, signal)
    },
    journeys: {
      listEvents: () => list('/events/'),
      listTrips: () => list('/events/trips'),
      async create({ title, origin, departure, stops, journal }) {
        const { data } = await client.post('/events/simple', {
          title, ...(journal && { journal }),
          start_city: origin.name,
          start_lat: origin.lat,
          start_lng: origin.lng,
          start_date: departure,
          legs: stops.map(({ name, arrival, timing, lat, lng, transport = 'plane' }) => ({
            city_name: name, arrival_date: arrival, lat, lng, transport, ...(timing && { timing })
          }))
        }, { timeout: 30000 });
        // A missing ID is not evidence that the server rolled back the trip.
        return Array.isArray(data?.event_ids) ? data.event_ids : [];
      }
    },
    media: {
      favorite: (id, favorite) => client.patch(`/events/media/${id}`, { favorite }),
      remove: id => client.delete(`/events/media/${id}`),
      async upload(eventId, files, onUploadProgress) {
        const body = new FormData();
        for (const file of files) body.append('files', file);
        const { data } = await client.post(`/events/${eventId}/media`, body, { timeout: 120000, ...(onUploadProgress && { onUploadProgress }) });
        return data;
      }
    }
  };
}
