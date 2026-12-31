import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AIRPORT, CENTRE, NEARBY_ZONE_KM,
  activeMetroStations, adminLabelFeatures, distanceKm, distanceRing,
  featureCollection, findAdministrativeProperties, isImportedMetroRecord, lineFeature,
  metroStations, nearestStation, nearestZone, pointFeature, pointInGeometry
} from '../modules/geography.mjs';

test('distance uses longitude first and returns kilometres', () => {
  assert.equal(distanceKm(CENTRE, CENTRE), 0);
  assert.ok(Math.abs(distanceKm(CENTRE, AIRPORT) - 20.26) < 0.01);
  assert.equal(distanceKm(CENTRE, AIRPORT), distanceKm(AIRPORT, CENTRE));
});

test('selection rings are closed polygons at the requested distance around Baku', () => {
  for (const radius of [NEARBY_ZONE_KM, 5, 10]) {
    const ring = distanceRing(CENTRE, radius);
    assert.equal(ring.properties.radiusKm, radius);
    assert.equal(ring.geometry.type, 'Polygon');
    const [points] = ring.geometry.coordinates;
    assert.equal(points.length, 73);
    assert.deepEqual(points[0], points.at(-1));
    assert.ok(points.every(point => Math.abs(distanceKm(CENTRE, point) - radius) < 0.02));
    assert.equal(pointInGeometry(CENTRE, ring.geometry), true);
    assert.equal(pointInGeometry(AIRPORT, ring.geometry), false);
  }
});

test('unmarked locations only match the closest zone within 2 km', () => {
  const far = { coords: [49.841, 40.3911] };
  const near = { coords: [49.841, 40.3909] };
  const exact = { coords: CENTRE };
  assert.equal(NEARBY_ZONE_KM, 2);
  assert.equal(nearestZone(CENTRE, []), null);
  assert.equal(nearestZone(CENTRE, [far]), null);
  assert.equal(nearestZone(CENTRE, [far, near]).zone, near);
  assert.deepEqual(nearestZone(CENTRE, [near, exact]), { zone: exact, distance: 0 });
});

test('the scenario year determines when a station can become the nearest match', () => {
  const existing = { nameEn: 'Central', coords: CENTRE, builtYear: 2026, source: 'OpenStreetMap 2026' };
  const planned = {
    nameEn: 'Airport', coords: AIRPORT, builtYear: 2033, status: 'planned', source: 'Baku 2036 scenario layer'
  };
  const imported = { ...existing, nameEn: ' airport ', coords: [50.044, 40.467] };
  const stations = [imported, existing, planned];
  assert.equal(isImportedMetroRecord(existing), true);
  assert.equal(isImportedMetroRecord(planned), false);
  assert.deepEqual(metroStations(stations), [existing, planned]);
  assert.deepEqual(activeMetroStations(stations, 2032), [existing]);
  assert.deepEqual(activeMetroStations(stations, 2033), [existing, planned]);
  assert.equal(nearestStation(AIRPORT, stations, 2025), null);
  assert.deepEqual(nearestStation(AIRPORT, stations, 2032), {
    station: existing, distance: distanceKm(AIRPORT, CENTRE)
  });
  assert.deepEqual(nearestStation(AIRPORT, stations, 2033), { station: planned, distance: 0 });
});

test('station deduplication keeps distinct locations and prefers planned records at the same position', () => {
  const record = { nameTr: 'Merkez', coords: [49.8410001, 40.373], status: 'built' };
  const planned = { ...record, coords: CENTRE, status: 'planned' };
  const other = { ...record, coords: AIRPORT };
  assert.deepEqual(metroStations([record, planned, other]), [planned, other]);
  assert.deepEqual(metroStations([planned, record, other]), [planned, other]);
  assert.deepEqual(metroStations([]), []);
});

const mainland = [[0, 0], [0, 8], [8, 8], [8, 0], [0, 0]];
const hole = [[1, 1], [2, 1], [2, 2], [1, 2], [1, 1]];
const island = [[9, 0], [10, 0], [10, 1], [9, 1], [9, 0]];
const district = {
  type: 'Feature',
  geometry: { type: 'MultiPolygon', coordinates: [[island], [mainland, hole]] },
  properties: { nameEn: 'District' }
};

test('district lookup covers separate polygons and excludes holes', () => {
  const admin = featureCollection([district]);
  assert.deepEqual(findAdministrativeProperties([9.5, 0.5], admin), district.properties);
  assert.deepEqual(findAdministrativeProperties([4, 4], admin), district.properties);
  assert.equal(findAdministrativeProperties([1.5, 1.5], admin), null);
  assert.equal(findAdministrativeProperties([8.5, 0.5], admin), null);
  assert.equal(pointInGeometry([4, 4], null), false);
  assert.equal(pointInGeometry([4, 4], lineFeature(mainland).geometry), false);
});

test('district labels use the largest outer ring and tolerate degenerate or missing geometry', () => {
  const flat = { geometry: { type: 'Polygon', coordinates: [[[2, 0], [3, 0], [4, 0], [2, 0]]] } };
  const admin = featureCollection([district, flat, { geometry: null }]);
  assert.deepEqual(adminLabelFeatures(admin), featureCollection([
    pointFeature([4, 4], district.properties),
    pointFeature([2, 0])
  ]));
});
