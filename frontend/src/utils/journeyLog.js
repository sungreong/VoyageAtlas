import { calculateDistance } from '../utils.js';

export function indexTrips(trips) {
  return trips.map(trip => {
    const events = [...(trip.events || [])].sort((a, b) => Date.parse(a.start_datetime) - Date.parse(b.start_datetime));
    const cities = [];
    let distance = 0;
    for (const event of events) {
      for (const name of [event.from_name, event.to_name]) {
        if (name && name !== cities.at(-1)) cities.push(name);
      }
      distance += calculateDistance(event.from_lat, event.from_lng, event.to_lat, event.to_lng);
    }
    const start = events[0]?.start_datetime || trip.created_at;
    const end = events.at(-1)?.start_datetime || start;
    const title = trip.title || `여행 ${trip.id}`;
    const dates = events.length ? events.map(e => e.start_datetime?.slice(0, 10)) : [start?.slice(0, 10)];
    return {
      ...trip, title, events, distance, legs: events.length,
      start: Date.parse(start) || 0, created: Date.parse(trip.created_at) || 0,
      route: cities.join(' → ') || '등록한 경로 없음',
      period: [...new Set([start, end].filter(Boolean).map(d => d.slice(0, 10).replaceAll('-', '.')))].join(' – '),
      search: [title, ...cities, ...dates, ...(trip.journal?.tags || []).map(tag => '#'+tag),
        ...(trip.journal?.companions || []), trip.note, ...events.map(e => e.note)].join(' ').toLowerCase()
    };
  });
}

export function searchTrips(rows, query, sort, ascending) {
  const terms = query.trim().toLowerCase().replace(/(\d)\.(?=\d)/g, '$1-').split(/\s+/);
  return rows.filter(row => terms.every(term => row.search.includes(term))).sort((a, b) => {
    const diff = sort === 'title' ? a.title.localeCompare(b.title, 'ko') : a[sort] - b[sort];
    return (ascending ? 1 : -1) * diff;
  });
}
