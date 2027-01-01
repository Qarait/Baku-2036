import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  hydrateZones, isObject, loadData, validPrice, validateAdminData,
  validateMetroData, validatePlacesData, zonePriceRange
} from '../modules/validation.mjs';

const paths = [
  'data/admin-absheron-5dp.geojson', 'data/metro.json?rev=passenger-stops-1', 'data/places.json?rev=settlement-2',
  'data/zones.json?rev=projects-2', 'data/content.json?rev=price-sources-1'
];
const fixtures = Object.fromEntries(paths.map(path => [
  path, JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'))
]));
const [admin, metro, places, zones, content] = paths.map(path => fixtures[path]);

function fixtureFetch(overrides = {}) {
  const data = { ...fixtures, ...overrides };
  return async path => ({ ok: Object.hasOwn(data, path), json: async () => data[path] });
}

test('loadData reads the five atlas assets and returns hydrated zones without changing source data', async () => {
  const requests = [];
  const fetcher = fixtureFetch();
  const result = await loadData(path => {
    requests.push(path);
    return fetcher(path);
  });
  assert.deepEqual(requests, paths);
  assert.deepEqual(result, { admin, metro, places, zones: hydrateZones(zones), content });
  assert.notEqual(result.zones, zones);
  assert.notEqual(result.zones[0], zones[0]);
  assert.notEqual(result.zones[0].coords, zones[0].coords);
  assert.deepEqual(result.zones[0].inv, zones[0].inv);
  assert.equal(result.zones.find(zone => zone.id === 'sabail').tier, 'established');
  assert.equal(zones.find(zone => zone.id === 'sabail').tier, 'est');
  assert.equal(result.zones.find(zone => zone.id === 'khojasan').tier, 'frontier');
});

test('a failed load cannot replace a previous result or affect the next load', async () => {
  const first = await loadData(fixtureFetch());
  const snapshot = structuredClone(first.zones);
  const invalid = structuredClone(zones);
  invalid.at(-1).growthPct = 'missing';
  await assert.rejects(loadData(fixtureFetch({ [paths[3]]: invalid })), {
    code: 'zone-data-validation', message: /invalid growthPct/
  });
  await assert.rejects(loadData(fixtureFetch({ [paths[2]]: [] })), {
    code: 'data-validation', message: /Places.*non-empty place array/
  });
  const next = await loadData(fixtureFetch({ [paths[3]]: zones.slice(0, 1) }));
  assert.equal(next.zones.length, 1);
  assert.notEqual(next.zones, first.zones);
  assert.deepEqual(first.zones, snapshot);
});

test('loadData identifies an unavailable asset and never parses its response', async () => {
  const fetcher = fixtureFetch();
  const unavailable = path => path === paths[4] ? { ok: false } : fetcher(path);
  await assert.rejects(loadData(unavailable), { message: paths[4] });
});

test('invalid prices disable comparisons without invalidating the map zone', () => {
  assert.equal(validPrice(0.01), true);
  assert.equal(validPrice(Number.MAX_SAFE_INTEGER), true);
  for (const value of [0, -1, '500', null, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(validPrice(value), false);
  }
  assert.deepEqual(zonePriceRange({ kind: 'land', med: [12, 12] }), [12, 12]);
  assert.equal(zonePriceRange({ kind: 'other', med: [1, 2] }), null);
  for (const med of [null, [], [500], [500, 0], [700, 200], ['500', 700]]) {
    const [zone] = hydrateZones([{ ...zones[0], med, mint: -1, radius: 0 }]);
    assert.equal(zone.med, null);
    assert.equal(zone.mint, null);
    assert.equal(zone.radius, 10);
    assert.deepEqual(zone.coords, zones[0].coords);
  }
});

test('zone validation checks IDs, evidence references and bilingual factors', () => {
  assert.throws(() => hydrateZones([]), { code: 'zone-data-validation', message: /received 0/ });
  for (const [change, message] of [
    [(a, b) => { b.id = ' ' + a.id + ' '; }, /duplicate id/],
    [(a, b) => { b.evidence[0].id = a.evidence[0].id; }, /duplicate evidence id/],
    [a => { a.coords = [49, NaN]; }, /invalid coordinates/],
    [a => { a.growthKind = 'other'; }, /invalid growthKind/],
    [a => { a.scenarioFactors[0].role = 'invalid'; }, /invalid role/],
    [a => { a.scenarioFactors[0].evidenceIds = ['missing']; }, /unknown evidence/],
    [a => { a.scenarioFactors[0].tr = '  '; }, /no Turkish statement/]
  ]) {
    const sample = structuredClone(zones.slice(0, 2));
    change(...sample);
    assert.throws(() => hydrateZones(sample), { code: 'zone-data-validation', message });
  }
});

test('administrative boundaries require a closed ring for every polygon', () => {
  for (const type of ['Polygon', 'MultiPolygon']) {
    const feature = structuredClone(admin.features.find(item => item.geometry.type === type));
    const ring = type === 'Polygon' ? feature.geometry.coordinates[0] : feature.geometry.coordinates[0][0];
    ring[ring.length - 1] = [0, 0];
    assert.throws(() => validateAdminData({ type: 'FeatureCollection', features: [feature] }), {
      code: 'data-validation', message: /Administrative.*must be closed/
    });
  }
});

test('metro and place validators check geometry, unique identifiers and metadata', () => {
  assert.equal(isObject(metro), true);
  assert.equal(isObject(places), false);
  assert.equal(isObject(null), false);
  const badLine = { ...metro.lines[0], coordinates: [[49, 40]] };
  const badStation = { ...metro.stations[0], builtYear: '2030' };
  assert.throws(() => validateMetroData({ ...metro, lines: [badLine] }), {
    code: 'data-validation', message: /Metro.*at least 2 coordinate pairs/
  });
  assert.throws(() => validateMetroData({ ...metro, stations: [badStation] }), {
    code: 'data-validation', message: /Metro.*station 0 has invalid metadata/
  });
  assert.throws(() => validatePlacesData([places[0], places[0]]), {
    code: 'data-validation', message: /Places.*duplicate place id/
  });
  assert.throws(() => validatePlacesData([{ ...places[0], coords: [49, 91] }]), {
    code: 'data-validation', message: /Places.*invalid coordinates/
  });
});
