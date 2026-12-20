export const TRANSPORTS = {
  plane: {
    side: { height: 0.012, distance: 0.105, desktop: 144, mobile: 94, space: false },
    option: '기록대로', marker: 'Flight', tone: 'plane', scale: 0.92,
    aliases: ['flight', 'air', 'airplane', 'aircraft'],
    label: '비행기', status: 'In flight', metricA: 'Cruise alt', metricB: 'Air speed'
  },
  starship: {
    side: { height: 0.024, distance: 0.154, desktop: 152, mobile: 106, space: true },
    option: '스타십', marker: 'Starship', tone: 'starship', scale: 0.58,
    aliases: ['spacex', 'space-x', 'rocket', 'spacecraft', 'spaceship'],
    label: '스타십', status: 'Launch-ready', metricA: 'Orbit arc', metricB: 'Boost speed'
  },
  ship: {
    side: { height: 0, distance: 0.135, desktop: 124, mobile: 86, space: false },
    option: '배', marker: 'Voyage', tone: 'ship', scale: 0.94,
    aliases: ['boat', 'ferry', 'cruise'],
    label: '배', status: 'At sea', metricA: 'Harbor arrival', metricB: 'Route speed'
  },
  train: {
    side: { height: 0, distance: 0.135, desktop: 58, mobile: 46, space: false },
    option: '기차', marker: 'Rail', tone: 'ground', scale: 0.94,
    aliases: ['rail'],
    label: '기차', status: 'On rail', metricA: 'Track leg', metricB: 'Rail pace'
  },
  ground: {
    side: { height: 0, distance: 0.135, desktop: 58, mobile: 46, space: false },
    option: '자동차', marker: 'Drive', tone: 'ground', scale: 0.94,
    aliases: ['car', 'bus', 'drive', 'road'],
    label: '자동차', status: 'On route', metricA: 'Road leg', metricB: 'Drive pace'
  },
  ufo: {
    side: { height: 0.018, distance: 0.136, desktop: 79, mobile: 60, space: true },
    option: 'UFO', marker: 'UFO', tone: 'plane', scale: 0.86,
    aliases: [],
    label: 'UFO', status: 'Cruising', metricA: 'Altitude', metricB: 'Speed'
  },
  hero: {
    side: { height: 0.014, distance: 0.12, desktop: 80, mobile: 59, space: false },
    option: '히어로', marker: 'Hero', tone: 'plane', scale: 0.82,
    aliases: [],
    label: '히어로', status: 'Cruising', metricA: 'Altitude', metricB: 'Speed'
  },
  comet: {
    side: { height: 0.026, distance: 0.165, desktop: 86, mobile: 63, space: true },
    option: '혜성', marker: 'Comet', tone: 'plane', scale: 0.76,
    aliases: [],
    label: '혜성', status: 'Cruising', metricA: 'Altitude', metricB: 'Speed'
  },
};

const modes = new Map();
for (const [mode, config] of Object.entries(TRANSPORTS)) {
  for (const alias of [mode, ...config.aliases]) {
    if (modes.has(alias)) throw new Error(`Duplicate transport alias: ${alias}`);
    modes.set(alias, mode);
  }
}

// The default plane setting follows each recorded leg. Other modes override it.
export function normalizeTransport(event, selection = 'plane') {
  const selected = String(selection || 'plane').trim().toLowerCase();
  const raw = selected === 'plane' ? event?.transport : selected;
  return modes.get(String(raw ?? '').trim().toLowerCase()) ?? 'plane';
}
