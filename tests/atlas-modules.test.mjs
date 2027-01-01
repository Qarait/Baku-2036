import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createState, budgetMatches, resolveLocation } from '../modules/state.mjs';
import { loadData } from '../modules/validation.mjs';
import { buildZoneLayers } from '../modules/map.mjs';
import { scenarioBreakdown } from '../modules/simulation.mjs';
import { evaluateDeal } from '../modules/valuation.mjs';
import { createFormatters } from '../modules/format.mjs';
import { createSearch } from '../modules/search.mjs';
import { viewHash } from '../modules/preferences.mjs';

// Exercise the same public boundaries as the browser, with local files in place
// of fetch. No document, map canvas, global state or local storage is needed.
const data = await loadData(async path => ({
  ok: true,
  json: async () => JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8'))
}));

function atlas(hash = '') {
  const state = createState(hash);
  state.data = data;
  return state;
}

test('the brief, map layers and cash flows use the same scenario for every area', () => {
  const state = atlas('#y=2036');
  const format = createFormatters(state);
  for (const market of ['guarded', 'flat', 'downturn', 'crash', 'upside']) {
    state.scenarios = { ...state.scenarios, market };
    const { investments, heat } = buildZoneLayers(state);
    assert.equal(investments.length, data.zones.length);
    const usesBaseline = ['guarded', 'upside'].includes(market);
    assert.equal(heat.length, data.zones.length - (usesBaseline ? 1 : 0));
    for (const [i, zone] of data.zones.entries()) {
      const result = scenarioBreakdown(zone, state.scenarios);
      const marker = investments[i].properties;
      assert.equal(marker.id, zone.id);
      const overlay = heat.find(feature => feature.properties.id === zone.id);
      if (usesBaseline && zone.id === 'khirdalan') {
        assert.equal(result, null);
        assert.equal(marker.growthPct, null);
        assert.equal(marker.radius, zone.radius);
        assert.equal(overlay, undefined);
        assert.equal(format.scenarioProjection(zone), 'No apartment estimate');
        continue;
      }
      const { roundedGrowth } = result;
      assert.equal(marker.growthPct, roundedGrowth);
      assert.equal(overlay.properties.growthPct, roundedGrowth);
      assert.equal(marker.radius, Math.max(5, zone.radius * (1 + roundedGrowth / 100)));
      assert.ok(format.scenarioProjection(zone).startsWith(format.formatScenarioPercent(roundedGrowth, true)));
      const deal = evaluateDeal({ price: 100000, startingValue: 100000, area: 50, growth: roundedGrowth, range: zone.med });
      assert.ok(Math.abs(deal.flows.netProfit - roundedGrowth * 1000) < 1e-6);
    }
  }
});

test('the same budget and profile drive both map emphasis and planner results', () => {
  const state = atlas();
  assert.ok(buildZoneLayers(state).investments.every(feature => !feature.properties.dim));
  state.profile = 'safe';
  state.plannerBudget = 25000;
  const reachable = () => budgetMatches(state).reachable.map(zone => zone.id).sort();
  const highlighted = () => buildZoneLayers(state).investments
    .filter(feature => !feature.properties.dim).map(feature => feature.properties.id).sort();
  assert.deepEqual(reachable(), ['khirdalan', 'lokbatan']);
  assert.deepEqual(highlighted(), reachable());
  state.lang = 'tr';
  state.plannerBudget = 40000;
  assert.ok(reachable().includes('khojasan'));
  assert.deepEqual(highlighted(), reachable());
});

test('translating a selected area keeps its ID, data record and link destination', () => {
  const state = atlas();
  const area = state.zones.find(zone => zone.id === 'whitecity');
  state.selected = resolveLocation(state, area.coords, {}, { zone: area });
  const names = { en: 'White City / Khatai', tr: 'White City / Xətai', az: 'Ağ Şəhər / Xətai' };
  for (const lang of Object.keys(names)) {
    state.lang = lang;
    const spot = buildZoneLayers(state).investments.find(feature => feature.properties.id === area.id);
    assert.equal(spot.properties.label, names[lang]);
    assert.equal(state.selectedZone, area);
    assert.equal(createState(viewHash(state)).hashZone, area.id);
  }
});

test('water always outranks overlapping rendered features and preserves the actual pin', () => {
  const state = atlas();
  const coords = [49.85, 40.36];
  state.selected = resolveLocation(state, coords, {
    waterHit: true, zoneId: 'sabail', admin: { nameEn: 'Sabail' }, stationId: data.metro.stations[0].id
  });
  assert.equal(state.selectedZone, null);
  assert.equal(state.selected.admin, null);
  assert.ok(state.selected.station.distance > 0);
  assert.deepEqual(createState(viewHash(state)).hashPoint, coords);
});

test('only a matching event at a verified land pin can be restored', () => {
  const state = atlas('#infra=late&y=2027');
  const eventId = 'metro-b4';
  const point = state.events.find(event => event.id === eventId).ll;
  const resolve = (coords = point, hit = {}) => resolveLocation(state, coords, hit, { eventId });
  state.selected = resolve();
  assert.equal(state.selected.event.year, 2030);
  assert.equal(createState(viewHash(state)).hashEvent, eventId);
  assert.equal(resolve(point, { waterHit: true }).event, null);
  assert.equal(resolve([49.845, 40.495]).event, null);
  assert.equal(resolveLocation(state, point).event, null);
  state.mapUnavailable = true;
  assert.equal(resolve().event, null);
  state.mapUnavailable = false;
  state.scenarios.infra = 'cancelled';
  assert.equal(resolve().event, null);
});

test('the Mohammadi anchor, its area and its namesake settlement share one location', () => {
  const state = atlas();
  const area = state.zones.find(zone => zone.id === 'mohammadi');
  for (const id of ['mohammadi', 'osm-1872317340']) {
    assert.deepEqual(area.coords, data.places.find(place => place.id === id).coords);
  }
  for (const id of ['idda-2915', 'osm-2064647688']) {
    const place = data.places.find(item => item.id === id);
    assert.equal(resolveLocation(state, place.coords, {}, { place }).zone, null);
  }
});

test('a marker drawn over the pin cannot replace the nearest area or set a false zero distance', () => {
  const state = atlas('#y=2036');
  const coords = [49.877, 40.384046];
  state.selected = resolveLocation(state, coords, { zoneId: 'narimanov', stationId: 'plan-y14' });
  assert.equal(state.selectedZone.id, 'whitecity');
  assert.deepEqual(createState(viewHash(state)).hashPoint, coords);
  assert.equal(Math.round(state.selected.station.distance * 1000), 421);
  assert.equal(resolveLocation(state, [49.6, 40.3], { zoneId: 'narimanov' }).zone, null);
});

test('search covers the passenger stations shown on the map and excludes facility and duplicate nodes', () => {
  const state = atlas('#lang=az');
  state.ready = true;
  const { searchPlaces } = createSearch(state, createFormatters(state), {});
  const stations = query => searchPlaces(query).filter(item => item.type === 'metro-station');
  for (const lang of ['en', 'tr', 'az']) {
    state.lang = lang;
    assert.deepEqual(searchPlaces('28 May')[0].coords, [49.8486359, 40.3798619]);
    for (const item of data.metro.stations) {
      if (item.facility || item.id === 'osm-5996343785') continue;
      const matches = stations(item.nameAz);
      assert.ok(matches.some(match => match.coords[0] === item.coords[0] && match.coords[1] === item.coords[1]), item.id);
    }
    assert.equal(stations('B-4').length, 1);
    assert.equal(stations('28 May').length, 1);
    assert.equal(stations('Dərnəgül').length, 1);
    assert.equal(stations('metro İçərişəhər').length, 1);
    assert.equal(stations('Icherisheher').length, 1);
  }
  state.scenarios.infra = 'late';
  assert.equal(stations('B-4')[0].builtYear, 2030);
  state.scenarios.infra = 'cancelled';
  assert.equal(stations('B-4').length, 0);
  assert.equal(stations('28 May')[0].status, 'built');
});
