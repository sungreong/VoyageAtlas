/**
 * @param {object} adapters
 * @param {{listEvents: Function, listTrips: Function, create: Function}} adapters.journeys
 * @param {{upload: Function, remove: Function}} adapters.media
 * @param {object} adapters.management
 * @param {object} adapters.favorites
 * @param {object} adapters.transfer
 * @param {{search: Function, reverse: Function}} adapters.places
 */
export function createVoyageService({ journeys, media, places, management, favorites, transfer }) {
  return {
    places, media, management, favorites, transfer,
    listTrips: () => journeys.listTrips(),
    async load() {
      const [events, trips] = await Promise.allSettled([
        journeys.listEvents(), journeys.listTrips()
      ]);
      // Preserve the difference between an unavailable list and an empty one.
      return { events: events.value ?? null, trips: trips.value ?? null };
    },
    async register(draft, attachments = []) {
      const eventIds = await journeys.create(draft);
      const failed = [];
      for (const [index, files] of attachments.entries()) {
        if (!files?.length) continue;
        const id = eventIds[index];
        try {
          if (id == null) throw new Error('Missing event ID');
          await media.upload(id, files);
        } catch {
          // The trip already exists. Continue with the other legs.
          failed.push(index + 1);
        }
      }
      return { firstId: eventIds[0], failed };
    }
  };
}
