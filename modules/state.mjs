import { readHash } from './preferences.mjs';
import {
  distanceKm,
  findAdministrativeProperties,
  metroStations,
  nearestStation,
  nearestZone,
  NEARBY_ZONE_KM
} from './geography.mjs';
import { plannerGroups } from './valuation.mjs';
import { cityEventProperties, nearestCityEvent, scenarioEvents, scenarioMetro } from './simulation.mjs';

// The loaded dataset is the only owner of the hydrated areas.
export function createState(hash, fixedLanguage) {
  return {
    ...readHash(hash, fixedLanguage),
    data: null,
    ready: false,
    mapUnavailable: false,
    dataError: false,
    get zones() {
      return this.data?.zones ?? [];
    },
    get events() {
      return scenarioEvents(this.data?.content?.[this.lang]?.events ?? [], this.scenarios.infra);
    },
    get metroNetwork() {
      return scenarioMetro(this.data?.metro, this.scenarios.infra);
    },
    get places() {
      // Search and shared links must use the same passenger stops as the map.
      // Prefix IDs so that station and gazetteer records stay distinct.
      const stops = metroStations(this.metroNetwork?.stations).map(station => ({
        ...station, id: 'metro-' + station.id, type: 'metro-station'
      }));
      return [...(this.data?.places ?? []), ...stops];
    },
    get selectedZone() {
      return this.selected?.zone?.zone ?? null;
    },
    selected: null,
    drawerCollapsed: false,
    emptyPanelCollapsed: false,
    shortlist: {},
    shortlistAmounts: {},
    shortlistPage: 1,
    profile: null,
    plannerBudget: null,
    manualBudget: null,
    plannerFilters: { kind: '', minArea: 0, exact: null },
    openAccordion: null,
    engaged: false,
    scenarioAnimation: null,
    timeTimer: null,
    cityStory: { active: false, paused: false, index: 0, timer: null },
    tourIndex: 0,
    tourStops: ['whitecity', 'mohammadi', 'bilgah', 'sumgayit', 'hovsan'],
    tourReturnFocusId: null
  };
}

export function budgetMatches(state) {
  const profile = state.data?.content[state.lang]?.profiles?.[state.profile];
  return plannerGroups(state.zones, plannerBudgetValue(state), profile?.zones, state.plannerFilters);
}

export function plannerBudgetValue(state) {
  return state.plannerFilters?.exact ?? state.plannerBudget ?? 50000;
}

export function hasPlannerFilters(state) {
  const filters = state.plannerFilters;
  return state.plannerBudget != null || !!filters &&
    (filters.exact !== null || filters.minArea !== 0 || !!filters.kind);
}

export function resolveLocation(state, coords, hit = {}, options = {}) {
  // At overview zoom a marker can cover a large part of the bay. A click
  // on water is a pin, never a selection of the marker or district below it.
  const waterHit = Boolean(hit.waterHit);
  // Overlapping symbols have a screen radius, not a geographic one. Only
  // directory selections and named area links request a specific zone.
  const admin = waterHit ? null : hit.admin;
  const explicitZone = waterHit ? null : options.zone;
  // A raw coordinate needs a water check. Curated areas and gazetteer entries
  // have known locations and remain usable in the text-only directory.
  const unverifiedPin = state.mapUnavailable && !explicitZone && !options.place;
  const zone = explicitZone
    ? { zone: explicitZone, distance: distanceKm(coords, explicitZone.coords) }
    : waterHit || unverifiedPin
      ? null
      : nearestZone(coords, state.zones);
  const stations = state.metroNetwork.stations;
  // Only an explicitly selected event belongs to a shared pin. Look it up
  // again so that a new timetable cannot leave a stale event on the map.
  let event = null;
  if (!waterHit && !unverifiedPin) {
    const id = options.eventId ?? hit.event?.id;
    const match = id && state.events.find(item => item.id === id);
    if (match && (!options.eventId || distanceKm(coords, match.ll) <= NEARBY_ZONE_KM)) {
      event = cityEventProperties(match, state.year, state.lang);
    } else if (options.includeNearbyEvent) {
      event = nearestCityEvent(coords, state.events, state.year, state.lang);
    }
  }
  return {
    coords,
    place: options.place,
    explicitZone,
    waterHit,
    unverifiedPin,
    zone,
    admin: admin || (waterHit || unverifiedPin ? null : findAdministrativeProperties(coords, state.data.admin)),
    station: nearestStation(coords, stations, state.year),
    event
  };
}
