import {
  NEARBY_ZONE_KM,
  adminLabelFeatures,
  distanceRing,
  featureCollection,
  pointFeature,
  lineFeature,
  metroStations,
  isImportedMetroRecord
} from './geography.mjs';
import { budgetMatches } from './state.mjs';
import { scenarioGrowth, cityEventProperties, yearProgress } from './simulation.mjs';
import { SCENARIO_ANIMATION_DURATION } from './display.mjs';

const PMTILES_URL = 'pmtiles://assets/baku-absheron.pmtiles';
const COLORS = { hot: '#bd5b2d', frontier: '#137b66', established: '#2e6b9e' };

function hslToHex(h, s, l) {
  s /= 100;
  l /= 100;
  const k = n => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map(v =>
        Math.round(255 * v)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
}

function createStyle() {
  const empty = featureCollection([]);
  return {
    version: 8,
    name: 'Baku 2036 audience map',
    glyphs: 'assets/glyphs/{fontstack}/{range}.pbf',
    sources: {
      basemap: {
        type: 'vector',
        url: PMTILES_URL,
        attribution:
          '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://download.geofabrik.de/" target="_blank" rel="noopener">Geofabrik</a>'
      },
      admin: { type: 'geojson', data: empty },
      'admin-labels': { type: 'geojson', data: empty },
      'investment-zones': { type: 'geojson', data: empty },
      heat: { type: 'geojson', data: empty },
      'metro-lines': { type: 'geojson', data: empty },
      'metro-stations': { type: 'geojson', data: empty },
      'city-events': { type: 'geojson', data: empty },
      rings: { type: 'geojson', data: empty },
      'click-point': { type: 'geojson', data: empty }
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': '#e7e7df' } },
      {
        id: 'water',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'water_polygons',
        paint: { 'fill-color': '#c4dfe5', 'fill-opacity': 0.95 }
      },
      {
        id: 'ocean',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'ocean',
        paint: { 'fill-color': '#c4dfe5', 'fill-opacity': 0.85 }
      },
      {
        id: 'land',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'land',
        paint: { 'fill-color': '#e9e7df', 'fill-opacity': 0.7 }
      },
      {
        id: 'roads',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'street_polygons',
        paint: {
          'fill-color': [
            'match',
            ['get', 'kind'],
            ['motorway', 'trunk'],
            '#c5a688',
            ['primary', 'secondary'],
            '#d7c8b4',
            '#dedbd1'
          ],
          'fill-opacity': 0.85
        }
      },
      {
        id: 'street-lines',
        type: 'line',
        source: 'basemap',
        'source-layer': 'streets',
        minzoom: 11,
        paint: {
          'line-color': [
            'match',
            ['get', 'kind'],
            ['motorway', 'trunk'],
            '#aa755a',
            ['primary', 'secondary'],
            '#b9916d',
            '#b8b8b0'
          ],
          'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 14, 2],
          'line-opacity': 0.78
        }
      },
      {
        id: 'buildings',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'buildings',
        minzoom: 12,
        paint: {
          'fill-color': '#d2cec4',
          'fill-outline-color': '#bcb6ac',
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12, 0.12, 14, 0.65]
        }
      },
      {
        id: 'admin-fill',
        type: 'fill',
        source: 'admin',
        paint: {
          'fill-color': ['case', ['==', ['get', 'scope'], 'context'], '#b5c6c8', '#c2d8d6'],
          'fill-opacity': 0.12
        }
      },
      {
        id: 'admin-line',
        type: 'line',
        source: 'admin',
        paint: {
          'line-color': ['case', ['==', ['get', 'scope'], 'context'], '#799397', '#356a70'],
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.8, 11, 1.7, 14, 2.4],
          'line-opacity': 0.82,
          'line-dasharray': [2, 1.4]
        }
      },
      {
        id: 'admin-water-mask',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'water_polygons',
        paint: { 'fill-color': '#c4dfe5', 'fill-opacity': 0.95 }
      },
      {
        id: 'admin-ocean-mask',
        type: 'fill',
        source: 'basemap',
        'source-layer': 'ocean',
        paint: { 'fill-color': '#c4dfe5', 'fill-opacity': 0.85 }
      },
      {
        id: 'admin-label',
        type: 'symbol',
        source: 'admin-labels',
        layout: {
          'text-field': ['get', 'nameEn'],
          'text-font': ['noto_sans_bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 8, 9, 11, 13],
          'text-allow-overlap': false
        },
        paint: { 'text-color': '#34565e', 'text-halo-color': '#f8f6ef', 'text-halo-width': 1.6 }
      },
      {
        id: 'metro-halo',
        type: 'line',
        source: 'metro-lines',
        paint: { 'line-color': '#fffdf8', 'line-width': 6, 'line-opacity': ['case', ['get', 'built'], 0.87, 0.42] }
      },
      {
        id: 'metro-lines',
        type: 'line',
        source: 'metro-lines',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['get', 'built'], 3, 2.3],
          'line-opacity': ['case', ['get', 'built'], 1, 0.65],
          'line-dasharray': ['case', ['get', 'built'], ['literal', [1, 0]], ['literal', [2, 2]]]
        }
      },
      {
        id: 'metro-stations',
        type: 'circle',
        source: 'metro-stations',
        paint: {
          'circle-radius': ['case', ['get', 'built'], 4, 3.2],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#fffdf8',
          'circle-stroke-width': 1.2,
          'circle-opacity': ['case', ['get', 'built'], 1, 0.62]
        }
      },
      {
        id: 'city-events-future',
        type: 'circle',
        source: 'city-events',
        filter: ['==', ['get', 'phase'], 'future'],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4.2, 12, 6.8],
          'circle-color': COLORS.hot,
          'circle-opacity': 0.1,
          'circle-stroke-color': COLORS.hot,
          'circle-stroke-width': 1.4,
          'circle-stroke-opacity': 0.42
        }
      },
      {
        id: 'city-events-active',
        type: 'circle',
        source: 'city-events',
        filter: ['==', ['get', 'phase'], 'active'],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4.6, 12, 7.2],
          'circle-color': COLORS.hot,
          'circle-opacity': 0.86,
          'circle-stroke-color': '#fffdf8',
          'circle-stroke-width': 1.2,
          'circle-stroke-opacity': 0.95
        }
      },
      {
        id: 'heat-layer',
        type: 'circle',
        source: 'heat',
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            8,
            ['*', ['get', 'radius'], 0.45],
            11,
            ['get', 'radius'],
            14,
            ['*', ['get', 'radius'], 1.25]
          ],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.24,
          'circle-blur': 0.82
        }
      },
      {
        id: 'investment-zones',
        type: 'circle',
        source: 'investment-zones',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            8,
            ['*', ['get', 'radius'], 0.55],
            11,
            ['get', 'radius'],
            14,
            ['*', ['get', 'radius'], 1.45]
          ],
          'circle-radius-transition': { duration: SCENARIO_ANIMATION_DURATION, delay: 0 },
          'circle-color': ['get', 'color'],
          'circle-opacity': ['case', ['get', 'dim'], 0.12, ['get', 'scenarioOpacity']],
          'circle-opacity-transition': { duration: SCENARIO_ANIMATION_DURATION, delay: 0 },
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 1.5,
          'circle-stroke-opacity': ['case', ['get', 'dim'], 0.28, 0.9]
        }
      },
      {
        id: 'investment-labels',
        type: 'symbol',
        source: 'investment-zones',
        layout: {
          'text-field': ['get', 'label'],
          'text-font': ['noto_sans_bold'],
          'text-size': 10,
          'text-anchor': 'top',
          'text-offset': [0, 1.2],
          'text-allow-overlap': false
        },
        paint: {
          'text-color': '#27333c',
          'text-opacity': ['case', ['get', 'dim'], 0.28, 1],
          'text-halo-color': '#fffdf8',
          'text-halo-width': 2,
          'text-halo-blur': ['case', ['get', 'dim'], 0.4, 0]
        }
      },
      {
        id: 'rings',
        type: 'line',
        source: 'rings',
        paint: { 'line-color': '#214a69', 'line-width': 1.2, 'line-dasharray': [2, 2], 'line-opacity': 0.72 }
      },
      {
        id: 'click-point',
        type: 'circle',
        source: 'click-point',
        paint: {
          'circle-radius': 6,
          'circle-color': '#fffdf8',
          'circle-stroke-color': '#183b58',
          'circle-stroke-width': 2
        }
      }
    ]
  };
}

// Both circle layers use the same zone order, current assumptions and rounding.
// The initial overview is unfiltered until the user chooses a budget or profile.
export function buildZoneLayers(state) {
  const reachable = state.plannerBudget == null ? null : new Set(budgetMatches(state).reachable);
  const progress = yearProgress(state.year);
  const projections = state.zones.map(zone => scenarioGrowth(zone, state.scenarios));
  const available = projections.filter(Number.isFinite);
  const min = Math.min(...available);
  const max = Math.max(...available);
  const investments = [];
  const heat = [];
  state.zones.forEach((zone, index) => {
    const growth = projections[index];
    const label = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
    investments.push(
      pointFeature(zone.coords, {
        id: zone.id,
        label: label.replace(/[\u2013\u2014]/g, '-'),
        tier: zone.tier,
        color: COLORS[zone.tier],
        growthPct: growth,
        scenarioGrowth: growth,
        yearProgress: progress,
        radius: growth === null ? zone.radius : Math.max(5, zone.radius * (1 + (progress * growth) / 100)),
        scenarioOpacity: growth === null ? 0.28 : Math.max(0.28, Math.min(0.65, 0.22 + growth / 500)),
        dim: reachable !== null && !reachable.has(zone)
      })
    );
    if (growth === null) return;
    const growthIndex = max === min ? 0.5 : (growth - min) / (max - min);
    heat.push(
      pointFeature(zone.coords, {
        id: zone.id,
        growthPct: growth,
        growthIndex,
        radius: 28 + growthIndex * 28,
        color:
          growth === 0
            ? '#68737a'
            : growth < 0
              ? hslToHex(8, 76, 38 + growthIndex * 20)
              : hslToHex(210 - growthIndex * 50, 70, 48)
      })
    );
  });
  return { investments, heat };
}

// MapLibre emits its GPU initialization error inside the constructor, before
// the map's error handler can be registered. Probe the same context first.
function supportsWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { depth: true, stencil: true, alpha: true });
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function createMapRenderer(state, display, { onLoaded, onFailure, onClick, onVisible }) {
  const { reducedMotion, isMobileViewport, coarsePointer } = display;
  const $ = id => document.getElementById(id);
  let instance = null;
  let loaded = false;
  let attempt = 0;

  function cityEventFeatures(year) {
    return state.events.map(event => pointFeature(event.ll, cityEventProperties(event, year, state.lang)));
  }

  function metroLineFeatures(year = state.year) {
    return (state.metroNetwork?.lines || []).map(line =>
      lineFeature(line.coordinates, {
        id: line.id,
        line: line.line,
        color: line.color,
        built: year >= line.builtYear,
        status: line.status,
        source: line.source
      })
    );
  }

  function metroStationFeatures(year = state.year) {
    return metroStations(state.metroNetwork.stations).map(station =>
      pointFeature(station.coords, {
        id: station.id,
        label: state.lang === 'tr' ? station.nameTr : station.nameEn,
        line: isImportedMetroRecord(station) ? 'unclassified' : station.line,
        color: isImportedMetroRecord(station) ? '#64748b' : station.color,
        source: station.source,
        lineVerified: !isImportedMetroRecord(station),
        built: year >= station.builtYear,
        status: station.status
      })
    );
  }

  function updateSource(id, data) {
    const source = instance && instance.getSource(id);
    if (source) source.setData(data);
  }

  function updateLayers() {
    if (!instance || !state.ready) return;
    const visibility = (id, on) => {
      if (instance.getLayer(id)) instance.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    };
    visibility('admin-fill', state.admin);
    visibility('admin-line', state.admin);
    visibility('admin-water-mask', state.admin);
    visibility('admin-ocean-mask', state.admin);
    visibility('admin-label', state.admin);
    instance.setLayoutProperty(
      'admin-label',
      'text-field',
      state.lang === 'tr' ? ['coalesce', ['get', 'nameAz'], ['get', 'nameEn']] : ['get', 'nameEn']
    );
    visibility('investment-zones', state.investments);
    visibility('investment-labels', state.investments);
    visibility('metro-halo', state.metro);
    visibility('metro-lines', state.metro);
    visibility('metro-stations', state.metro);
    visibility('heat-layer', state.heat);
    const { investments, heat } = buildZoneLayers(state);
    updateSource('investment-zones', featureCollection(investments));
    updateSource('heat', featureCollection(heat));
    updateSource('metro-lines', featureCollection(metroLineFeatures()));
    updateSource('metro-stations', featureCollection(metroStationFeatures()));
    updateSource('city-events', featureCollection(cityEventFeatures(state.year)));
  }

  function updateSelectionGeometry() {
    if (!instance) return;
    if (!state.selected) {
      updateSource('rings', featureCollection([]));
      updateSource('click-point', featureCollection([]));
      return;
    }
    const coords = state.selected.coords;
    updateSource(
      'rings',
      featureCollection([distanceRing(coords, NEARBY_ZONE_KM), distanceRing(coords, 5), distanceRing(coords, 10)])
    );
    updateSource('click-point', featureCollection([pointFeature(coords)]));
  }

  function syncMapGestures() {
    const gestures = instance?.cooperativeGestures;
    if (!gestures) return;
    const active = isMobileViewport() || coarsePointer.matches;
    if (active && !gestures.isEnabled()) gestures.enable();
    if (!active && gestures.isEnabled()) gestures.disable();
    // MapLibre constructs the help overlay each time cooperative gestures are enabled.
    const help = $('v2Map').querySelector('.maplibregl-mobile-message');
    if (help)
      help.textContent =
        state.lang === 'tr'
          ? 'Haritayı hareket ettirmek için iki parmağınızı kullanın'
          : 'Use two fingers to move the map';
  }

  function syncMapPadding(map) {
    const rect = $('v2Map').getBoundingClientRect();
    const panel = $('v2ZoneDrawer').getBoundingClientRect();
    const right = isMobileViewport() ? 0 : Math.max(0, Math.round(rect.right - panel.left));
    if (map.getPadding().right !== right) map.setPadding({ right });
  }

  let showingAllZones = false;

  function showAllZones(duration = 0) {
    if (!instance || !state.ready) return;
    const lngs = state.zones.map(zone => zone.coords[0]);
    const lats = state.zones.map(zone => zone.coords[1]);
    const bounds = [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)]
    ];
    const rect = $('v2Map').getBoundingClientRect();
    const toolbarBottom = $('layersToggle').getBoundingClientRect().bottom - rect.top;
    const padding = {
      top: Math.min(rect.height / 3, Math.max(32, toolbarBottom + 25)),
      right: 30,
      bottom: isMobileViewport() ? 84 : 58,
      left: 30
    };
    instance.fitBounds(bounds, { padding, duration, linear: true }, { overview: true });
    showingAllZones = true;
  }

  function installMap(maplibregl) {
    const runtimeReady =
      window.pmtiles &&
      typeof window.pmtiles.Protocol === 'function' &&
      maplibregl &&
      typeof maplibregl.Map === 'function' &&
      typeof maplibregl.addProtocol === 'function';
    if (!runtimeReady || instance) {
      if (!runtimeReady) onFailure();
      return;
    }
    loaded = false;
    const protocol = new window.pmtiles.Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);
    const map = new maplibregl.Map({
      container: 'v2Map',
      style: createStyle(),
      center: [49.86, 40.42],
      zoom: 9.6,
      minZoom: 6,
      maxZoom: 15.4,
      dragRotate: false,
      pitchWithRotate: false,
      cooperativeGestures: isMobileViewport() || coarsePointer.matches,
      attributionControl: { compact: true }
    });
    instance = map;
    syncMapGestures();
    syncMapPadding(map);
    // Resize an overview to fit. Keep the current center and zoom after exploring.
    map.on('movestart', event => {
      if (event.originalEvent) showingAllZones = false;
    });
    map.on('zoomstart', event => {
      if (!event.overview) showingAllZones = false;
    });
    map.on('resize', () => {
      syncMapPadding(map);
      if (showingAllZones && !state.selected) showAllZones();
    });
    let mapFailed = false;
    const isBasemapFailure = event => {
      const detail = event?.error || event;
      const status = Number(detail?.status || detail?.statusCode);
      const sourceId = event?.sourceId || event?.source?.id || detail?.sourceId;
      const message = String(detail?.message || detail || '').toLowerCase();
      return (
        sourceId === 'basemap' || status >= 500 || /pmtiles|baku-absheron|bad response code|range request/.test(message)
      );
    };
    const handleMapFailure = event => {
      if (mapFailed || instance !== map) return;
      mapFailed = true;
      instance = null;
      loaded = false;
      onFailure();
      if (event?.error) console.warn('Baku map error', event.error);
      try {
        map.remove();
      } catch (error) {
        console.warn('Baku map cleanup failed', error);
      }
    };
    map.on('error', event => {
      if (!state.ready || isBasemapFailure(event)) handleMapFailure(event);
    });
    let mapVisible = false;
    map.on('render', () => {
      if (mapFailed || state.ready || state.dataError || mapVisible) return;
      mapVisible = true;
      onVisible();
    });
    map.on('load', () => {
      if (mapFailed || instance !== map) return;
      loaded = true;
      map.on('click', event => onClick(event.lngLat, event.point));
      ['investment-zones', 'metro-stations', 'admin-fill', 'city-events-active', 'city-events-future'].forEach(
        layer => {
          map.on('mouseenter', layer, () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', layer, () => {
            map.getCanvas().style.cursor = '';
          });
        }
      );
      onLoaded();
    });
  }

  // Keep the runtime optional during module evaluation so a failed download is retryable.
  async function start() {
    if (instance) return;
    state.mapUnavailable = !supportsWebGL2();
    if (state.mapUnavailable) return;
    const url = new URL('../vendor/maplibre-gl.mjs', import.meta.url);
    if (attempt) url.searchParams.set('retry', String(attempt));
    const request = ++attempt;
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('MapLibre timed out')), 30000);
      });
      const runtime = await Promise.race([import(url.href), timeout]);
      // A failed dataset can trigger a retry while an earlier import is pending.
      if (request === attempt) installMap(runtime);
    } catch (error) {
      if (request !== attempt) return;
      onFailure();
      throw Object.assign(error, { code: 'map-runtime' });
    } finally {
      clearTimeout(timer);
    }
  }

  function setBoundaries(admin) {
    if (!instance) return;
    updateSource('admin', admin);
    updateSource('admin-labels', adminLabelFeatures(admin));
  }

  function overWater(point) {
    return instance.queryRenderedFeatures(point, { layers: ['water', 'ocean'] }).length > 0;
  }

  // A saved coordinate is a pin, not a click on any marker that happens to
  // cover it at this zoom. Wait for the destination tiles before testing water.
  async function restorePin(center) {
    const map = instance;
    if (!map) return null;
    map.jumpTo({ center, zoom: 12 });
    await map.once('idle');
    if (map !== instance) return null;
    return { waterHit: overWater(map.project(center)) };
  }

  function hitTest(point) {
    if (!instance || !point) return {};
    const features = instance.queryRenderedFeatures(point, {
      layers: ['admin-fill', 'investment-zones', 'metro-stations', 'city-events-active', 'city-events-future']
    });
    const feature = id => features.find(f => f.layer.id === id)?.properties;
    return {
      waterHit: overWater(point),
      zoneId: feature('investment-zones')?.id,
      stationId: features.find(f => f.layer.id === 'metro-stations' && f.properties.built)?.properties.id,
      admin: feature('admin-fill'),
      event: features.find(f => f.layer.id.startsWith('city-events-'))?.properties
    };
  }

  function keepPinVisible(coords, point) {
    if (!instance) return;
    if (point && !isMobileViewport() && point.x + 12 > $('v2Map').clientWidth - instance.getPadding().right) {
      instance.panTo(coords, { duration: reducedMotion ? 0 : 300 });
    }
  }

  function flyTo(center, minZoom) {
    if (!instance) return;
    instance.flyTo({
      center,
      zoom: Math.max(minZoom, instance.getZoom()),
      duration: reducedMotion ? 0 : 700,
      essential: true
    });
  }

  function navigate(action) {
    if (!instance) return;
    if (action === 'zoom-in') instance.zoomIn({ duration: reducedMotion ? 0 : 220 });
    if (action === 'zoom-out') instance.zoomOut({ duration: reducedMotion ? 0 : 220 });
    if (action === 'reset') showAllZones(reducedMotion ? 0 : 500);
  }

  function inspectView() {
    if (!instance) return null;
    return {
      zoom: instance.getZoom(),
      zones: state.zones.map(({ id, coords }) => {
        const { x, y } = instance.project(coords);
        return { id, x, y };
      })
    };
  }

  async function inspectLayers() {
    if (!instance) return { investments: [], heat: [] };
    const properties = async id => (await instance.getSource(id).getData()).features.map(feature => feature.properties);
    return { investments: await properties('investment-zones'), heat: await properties('heat') };
  }

  return {
    start,
    get loaded() {
      return loaded;
    },
    setBoundaries,
    updateLayers,
    updateSelectionGeometry,
    syncMapGestures,
    showAllZones,
    navigate,
    flyTo,
    hitTest,
    keepPinVisible,
    restorePin,
    resize: () => instance?.resize(),
    inspectView,
    inspectLayers,
    metroLineFeatures,
    metroStationFeatures
  };
}
