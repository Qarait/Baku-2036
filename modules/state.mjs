import { readHash } from './preferences.mjs';
import { distanceKm, findAdministrativeProperties, nearestStation, nearestZone, metroStations } from './geography.mjs';
import { plannerGroups } from './valuation.mjs';
import { nearestCityEvent } from './simulation.mjs';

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
      return this.data?.content[this.lang]?.events ?? [];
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
  return plannerGroups(state.zones, plannerBudgetValue(state), profile?.zones);
}

export function plannerBudgetValue(state) {
  return Number(state.plannerBudget) || 50000;
}

export function resolveLocation(state, coords, hit = {}, options = {}) {
  // At overview zoom a marker can cover a large part of the bay. A click
  // on water is a pin, never a selection of the marker or district below it.
  const waterHit = Boolean(hit.waterHit);
  const { zoneId, stationId, event, admin } = waterHit ? {} : hit;
  const explicitZone = zoneId ? state.zones.find(zone => zone.id === zoneId) : options.zone;
  // A raw coordinate needs a water check. Curated areas and gazetteer entries
  // have known locations and remain usable in the text-only directory.
  const unverifiedPin = state.mapUnavailable && !explicitZone && !options.place;
  const zone = explicitZone
    ? { zone: explicitZone, distance: distanceKm(coords, explicitZone.coords) }
    : waterHit || unverifiedPin
      ? null
      : nearestZone(coords, state.zones);
  const stations = state.data.metro.stations;
  const station = stationId ? metroStations(stations).find(item => item.id === stationId) : null;
  return {
    coords,
    place: options.place,
    explicitZone,
    waterHit,
    unverifiedPin,
    zone,
    admin: admin || (waterHit || unverifiedPin ? null : findAdministrativeProperties(coords, state.data.admin)),
    station: station ? { station, distance: 0 } : nearestStation(coords, stations, state.year),
    event: event || (options.includeNearbyEvent ? nearestCityEvent(coords, state.events, state.year, state.lang) : null)
  };
}
