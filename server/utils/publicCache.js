let cache = {
  sitePayload: null,
  eventsPayload: null,
  schedulePayload: null,
  updatedAt: 0,
};

const TTL_MS = 60 * 1000;

export function isCacheFresh() {
  return cache.sitePayload !== null && Date.now() - cache.updatedAt < TTL_MS;
}

export function getCachedSite() {
  return isCacheFresh() ? cache.sitePayload : null;
}

export function setCachedSite(payload) {
  cache = {
    sitePayload: payload,
    eventsPayload: { events: payload.events },
    schedulePayload: {
      schedule: payload.schedule.map(
        ({ id, title, time_label, venue, session_type, event_id, sort_order }) => ({
          id,
          title,
          time_label,
          venue,
          session_type,
          event_id,
          sort_order,
        })
      ),
    },
    updatedAt: Date.now(),
  };
}

export function getCachedEvents() {
  return isCacheFresh() ? cache.eventsPayload : null;
}

export function getCachedSchedule() {
  return isCacheFresh() ? cache.schedulePayload : null;
}

export function invalidatePublicCache() {
  cache = {
    sitePayload: null,
    eventsPayload: null,
    schedulePayload: null,
    updatedAt: 0,
  };
}
