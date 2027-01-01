import { isLanguage } from './modules/language.mjs';
import { createState, resolveLocation } from './modules/state.mjs';
import { loadData } from './modules/validation.mjs';
import { createPreferences, readHash, viewHash } from './modules/preferences.mjs';
import { distanceKm, distanceRing, nearestStation, activeMetroStations } from './modules/geography.mjs';
import {
  SCENARIO_DEFAULTS,
  cityEventProperties,
  scenarioOption,
  scenarioBreakdown,
  scenarioGrowth,
  citySimulationSnapshot
} from './modules/simulation.mjs';
import { createMapRenderer } from './modules/map.mjs';
import { createInterface } from './modules/interface.mjs';
import { readDisplay } from './modules/display.mjs';

const fixedLanguage = window.__BakuFixedLanguage;
// Fixed editions take precedence over the map link, then any guide return query.
function initialHash() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const queryLanguage = new URLSearchParams(location.search).get('lang');
  if (!hash.has('lang') && isLanguage(queryLanguage)) hash.set('lang', queryLanguage);
  return hash.toString();
}
const state = createState(initialHash(), fixedLanguage);
const preferences = createPreferences();
const display = readDisplay(query => window.matchMedia(query));

const map = createMapRenderer(state, display, {
  onLoaded: activateMap,
  onVisible: () => ui.setMapStatus('map-visible', 'mapVisible'),
  onFailure: () => {
    state.ready = false;
    ui.finishCityStory();
    ui.setMapStatus('error', 'error');
  },
  onClick(lngLat, point) {
    ui.setEngaged();
    identifyLocation(lngLat, point);
  }
});

const ui = createInterface(state, display, preferences, {
  selectZone,
  selectPlace,
  clearSelection,
  setLanguage,
  setYear,
  setScenario,
  toggleLayer,
  setBudget,
  refreshPlanner,
  setProfile,
  toggleShortlist,
  updateShortlist,
  retry: boot,
  resizeMap: map.resize,
  syncMapGestures: map.syncMapGestures,
  navigate: map.navigate
});

function updateHash() {
  history.replaceState(null, '', location.pathname + location.search + viewHash(state));
}

// Apply the same committed state to all affected views. Keep live inputs mounted
// when a change only affects the timeline or map layers.
function refresh({ layers = false, selection = false, tools = true } = {}) {
  if (layers) map.updateLayers();
  if (selection) map.updateSelectionGeometry();
  if (state.ready) ui.renderPanel();
  if (tools && state.data) ui.renderAllContent();
  updateHash();
}

function identifyLocation(lngLat, point, options = {}) {
  if (!state.ready) return;
  ui.pauseCityStory();
  const coords = [Number(lngLat.lng), Number(lngLat.lat)];
  state.selected = resolveLocation(state, coords, options.pinHit ?? map.hitTest(point), options);
  state.drawerCollapsed = Boolean(state.selected.zone) && display.isMobileViewport();
  ui.resetDrawer(options.place);
  refresh({ selection: true });
  map.keepPinVisible(coords, point);
}

function clearSelection() {
  ui.pauseCityStory();
  state.selected = null;
  refresh({ selection: true });
}

function selectZone(id, announce = true) {
  const zone = state.zones.find(item => item.id === id);
  if (!zone || !state.ready) return;
  map.flyTo(zone.coords, 11);
  identifyLocation({ lng: zone.coords[0], lat: zone.coords[1] }, null, { zone });
  if (announce) ui.revealSelection();
}

function selectPlace(place) {
  map.flyTo(place.coords, 12);
  identifyLocation({ lng: place.coords[0], lat: place.coords[1] }, null, { place });
}

function setLanguage(lang) {
  lang = fixedLanguage || lang;
  if (!isLanguage(lang)) return;
  state.lang = lang;
  map.syncMapGestures();
  ui.renderLanguage();
  refresh({ layers: true });
}

function setYear(year) {
  const value = Number(year);
  if (!Number.isInteger(value) || value < 2026 || value > 2036) return;
  state.year = value;
  if (state.selected)
    state.selected.station = nearestStation(state.selected.coords, state.metroNetwork.stations, value);
  ui.renderYear();
  refresh({ layers: true, tools: false });
}

function toggleLayer(layer) {
  if (!['admin', 'investments', 'metro', 'heat'].includes(layer)) return;
  state[layer] = !state[layer];
  map.updateLayers();
  ui.renderLayer(layer);
  updateHash();
}

function setScenario(key, value) {
  if (!Object.hasOwn(SCENARIO_DEFAULTS, key)) return;
  const nextOption = scenarioOption(key, value);
  const previousOption = state.scenarios[key];
  const zone = state.selectedZone;
  const next = { ...state.scenarios, [key]: nextOption };
  const from = zone && scenarioGrowth(zone, state.scenarios);
  const to = zone && scenarioGrowth(zone, next);
  state.scenarioAnimation =
    zone && previousOption !== nextOption && from !== null && to !== null
      ? {
          zoneId: zone.id,
          group: key,
          previousOption,
          nextOption,
          from,
          to
        }
      : null;
  state.scenarios = next;
  if (key === 'infra') {
    if (state.selected) {
      if (state.selected.place?.type === 'metro-station') {
        // Reschedule the selected station too. When cancelled, keep its
        // location as a pin without implying the station is still planned.
        const place = state.places.find(item => item.id === state.selected.place.id);
        if (place) state.selected.place = place;
        else {
          state.selected = resolveLocation(state, state.selected.coords);
          ui.resetDrawer();
        }
      }
      state.selected.station = nearestStation(state.selected.coords, state.metroNetwork.stations, state.year);
      const event = state.events.find(item => item.id === state.selected.event?.id);
      state.selected.event = event ? cityEventProperties(event, state.year, state.lang) : null;
    }
    ui.renderYear();
  }
  refresh({ layers: true });
  ui.showScenarioChange(key);
}

function syncShortlist() {
  if (!state.data) return;
  const { shortlist, shortlistAmounts } = preferences.load();
  const selected = state.selectedZone?.id;
  const starChanged = selected && state.shortlist[selected] !== shortlist[selected];
  const listChanged = state.zones.some(zone => state.shortlist[zone.id] !== shortlist[zone.id]);
  state.shortlist = shortlist;
  state.shortlistAmounts = shortlistAmounts;
  if (starChanged) ui.renderPanel();
  ui.renderShortlist(!listChanged);
  if (listChanged) ui.updateSaveMatches();
}

window.addEventListener('storage', event => {
  if (preferences.affectsShortlist(event.key)) syncShortlist();
  if (preferences.affectsChecklist(event.key, state.selectedZone?.id)) ui.syncChecklist();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  syncShortlist();
  ui.syncChecklist();
});

async function updateShortlist(changes) {
  await preferences.saveShortlist(changes);
  syncShortlist();
}

function toggleShortlist(zoneId, add) {
  if (!state.zones.some(zone => zone.id === zoneId)) return;
  return updateShortlist({ [zoneId]: add ? true : null });
}

function refreshPlanner() {
  ui.updatePlannerResults();
  map.updateLayers();
}

function setBudget(value) {
  state.manualBudget = state.plannerBudget = Number(value);
  state.plannerFilters.exact = null;
  refreshPlanner();
}

function setProfile(value) {
  if (!state.data) return;
  const profile = value ? state.data.content[state.lang].profiles?.[value] : null;
  if (value && !Array.isArray(profile?.zones)) return;
  state.profile = value || null;
  state.plannerBudget = profile?.bud ?? state.manualBudget;
  refreshPlanner();
}

// The basemap and the datasets can finish in either order. Resolve a deep link
// only after both are ready, and only once per successful load.
async function activateMap() {
  if ((!map.loaded && !state.mapUnavailable) || !state.data || state.ready) return;
  const place = state.hashPlace && state.places.find(item => item.id === state.hashPlace);
  const point = state.hashPoint;
  const eventId = state.hashEvent;
  const zone = state.zones.find(item => item.id === state.hashZone);
  const pinHit = point && !place ? await map.restorePin(point) : null;
  if ((!map.loaded && !state.mapUnavailable) || point !== state.hashPoint || state.ready) return;
  map.setBoundaries(state.data.admin);
  state.ready = true;
  if (state.mapUnavailable) ui.setMapStatus('unavailable', 'mapUnavailable');
  else ui.setMapStatus('ready', 'ready');
  ui.renderYear();
  map.updateLayers();
  state.hashPlace = state.hashPoint = state.hashZone = state.hashEvent = null;
  if (place) ui.choosePlace(place, false);
  else if (point) identifyLocation({ lng: point[0], lat: point[1] }, null, { pinHit, eventId });
  else if (zone) selectZone(zone.id, false);
  else {
    refresh({ selection: true });
    map.showAllZones();
  }
}

// Reuse the initial link resolver for pasted fragments and Back/Forward.
// Our own replaceState calls do not dispatch hashchange.
window.addEventListener('hashchange', () => {
  ui.stopTimeMachine();
  if (state.cityStory.active) ui.finishCityStory();
  if (state.tourReturnFocusId) ui.finishTour();
  Object.assign(state, readHash(initialHash(), fixedLanguage));
  state.selected = null;
  state.scenarioAnimation = null;
  state.ready = false;
  map.syncMapGestures();
  ui.renderLanguage();
  ui.resetDrawer();
  ui.renderYear();
  if (state.dataError || !state.data || (!map.loaded && !state.mapUnavailable)) return;
  ui.setMapStatus('loading', 'loading');
  map.updateSelectionGeometry();
  ui.renderPanel();
  activateMap();
});

let loadAttempt = 0;
async function boot() {
  const attempt = ++loadAttempt;
  // A later tile failure can occur long after the initial link was consumed.
  // Resolve the current URL against the new data instead of retaining stale objects.
  if (attempt > 1) {
    Object.assign(state, readHash(initialHash(), fixedLanguage));
    state.selected = null;
  }
  state.data = null;
  state.dataError = false;
  state.ready = false;
  ui.renderPanel();
  ui.setToolsEnabled(false);
  setLanguage(state.lang);
  ui.setMapStatus('loading', 'loading');
  try {
    const [data] = await Promise.all([loadData(), map.start()]);
    if (attempt !== loadAttempt) return;
    state.data = data;
    Object.assign(state, preferences.load());
    ui.renderDataFreshness();
    ui.renderAllContent();
    ui.setToolsEnabled(true);
    activateMap();
  } catch (error) {
    if (attempt !== loadAttempt || error?.code === 'map-runtime') return;
    state.dataError = true;
    console.error(error);
    ui.finishCityStory();
    const invalid = ['zone-data-validation', 'data-validation'].includes(error?.code);
    ui.setMapStatus('error', invalid ? 'validation' : 'error');
  }
}

// Preserve the existing external controls and opt-in browser diagnostics.
Object.assign(window, {
  distanceKm,
  distanceRing,
  identifyLocation,
  searchPlaces: ui.searchPlaces,
  setYear,
  setLang: setLanguage,
  startTour: ui.startTour,
  toggleLayerMenu: ui.toggleLayerMenu
});
if (new URLSearchParams(location.search).get('testHooks') === '1') {
  window.__V3TestHooks = {
    getMapView: map.inspectView,
    getLayerFeatures: map.inspectLayers,
    getMetroFeatures: (year = state.year) => ({
      stations: map.metroStationFeatures(year).map(feature => feature.properties),
      activeStations: activeMetroStations(state.metroNetwork.stations, year).map(
        ({ id, nameEn, builtYear, source, line, color }) => ({ id, nameEn, builtYear, source, line, color })
      ),
      lines: map.metroLineFeatures(year).map(feature => feature.properties),
      story: citySimulationSnapshot({ zones: state.zones, metro: state.metroNetwork }, state.events, year)
    }),
    getScenarioBreakdown(zoneId, scenarios) {
      const zone = state.zones.find(item => item.id === zoneId);
      if (!zone) throw new Error('Unknown zone: ' + zoneId);
      return scenarioBreakdown(zone, scenarios);
    }
  };
}
boot();
