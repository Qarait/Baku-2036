import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  citySimulationSnapshot, nearestCityEvent, scenarioBreakdown, scenarioGrowth, scenarioEvents, scenarioMetro, yearProgress
} from '../modules/simulation.mjs';

const load = name => JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
const zones = load('zones');
const metro = load('metro');
const { events } = load('content').en;
const zone = id => zones.find(item => item.id === id);

test('market cases preserve the editorial upside and default to a quarter of it', () => {
  const whiteCity = zone('whitecity');
  assert.equal(scenarioGrowth(whiteCity), 35);
  for (const [market, growth] of Object.entries({ guarded: 35, flat: 0, downturn: -20, crash: -40, upside: 140 })) {
    assert.equal(scenarioGrowth(whiteCity, { market }), growth, market);
  }
  assert.throws(() => scenarioGrowth({ id: 'missing' }), /growthPct/);
});

test('land and apartment assumptions stay separate in both directions', () => {
  const apartment = zone('khirdalan');
  assert.equal(apartment.growthKind, 'land');
  assert.equal(apartment.kind, 'apt');
  for (const area of [apartment, { ...apartment, kind: 'land', growthKind: 'apt' }]) {
    assert.equal(scenarioGrowth(area), null);
    assert.equal(scenarioGrowth(area, { market: 'upside', oil: 'good' }), null);
    assert.equal(scenarioGrowth(area, { market: 'flat' }), 0);
    assert.equal(scenarioGrowth(area, { market: 'downturn' }), -20);
    assert.equal(scenarioGrowth(area, { market: 'crash' }), -40);
  }
  assert.equal(scenarioGrowth({ ...apartment, kind: 'land' }, { market: 'upside' }), 130);
});

test('price shocks compound on the entire terminal value before rounding', () => {
  const result = scenarioBreakdown(zone('whitecity'), { oil: 'bad', infra: 'late', cur: 'weak' });
  assert.equal(result.startingGrowth, 35);
  assert.ok(Math.abs(result.rawGrowth - (-37.792)) < 1e-9);
  assert.equal(result.roundedGrowth, -37.8);
  assert.equal(scenarioGrowth(zone('whitecity'), { market: 'flat', cur: 'weak' }), -20);
});

test('half tenths round away from zero despite floating point noise', () => {
  // 137.5 × 1.15 × 0.72 gives 113.85. The second terminal value is 72.45.
  assert.equal(scenarioGrowth(zone('bilgah'), { oil: 'good', infra: 'late' }), 13.9);
  assert.equal(scenarioGrowth(zone('narimanov'), { oil: 'good', infra: 'cancelled', cur: 'weak' }), -27.6);
  assert.equal(scenarioGrowth(zone('narimanov'), { infra: 'cancelled' }), -21.3);
});

test('city snapshots count each station once and activate events, stations and routes by year', () => {
  const snapshot = year => {
    const s = citySimulationSnapshot({ zones, metro }, events, year);
    return [s.activeEvents, s.futureEvents, s.builtStations, s.plannedStations, s.builtLines, s.plannedLines];
  };
  assert.deepEqual(snapshot(2026), [2, 9, 27, 7, 0, 4]);
  assert.deepEqual(snapshot(2030), [9, 2, 32, 2, 1, 3]);
  assert.deepEqual(snapshot(2036), [11, 0, 34, 0, 4, 0]);
  assert.deepEqual([2025, 2031, 2037].map(yearProgress), [0, 0.5, 1]);
});

test('transport changes leave existing stations and unrelated events intact in both languages', () => {
  assert.equal(new Set(events.map(item => item.id)).size, events.length);
  assert.ok(events.every(item => /^[a-z0-9-]+$/.test(item.id)));
  assert.deepEqual(load('content').tr.events, events);
  const late = scenarioMetro(metro, 'late');
  const laterEvents = scenarioEvents(events, 'late');
  assert.deepEqual(late.lines.map(item => item.builtYear), [2033, 2034, 2036, 2038]);
  assert.equal(laterEvents.find(item => item.id === 'metro-b4').y, 2030);
  assert.equal(laterEvents.find(item => item.id === 'airport-city').y, 2029);
  assert.equal(citySimulationSnapshot({ metro: late }, laterEvents, 2030).builtStations, 28);
  const cancelled = scenarioMetro(metro, 'cancelled');
  const remaining = scenarioEvents(events, 'cancelled');
  assert.equal(remaining.length, 5);
  assert.ok(remaining.every(item => !item.transport));
  assert.equal(cancelled.stations.length, 27);
  assert.equal(cancelled.lines.length, 0);
  assert.equal(citySimulationSnapshot({ metro: cancelled }, remaining, 2036).builtStations, 27);
  assert.deepEqual(metro, load('metro'));
  assert.deepEqual(events, load('content').en.events);
});

test('the closest city event changes phase in its own year and uses the selected language', () => {
  const event = events.find(item => item.y === 2033);
  const before = nearestCityEvent(event.ll, events, 2032, 'en');
  assert.equal(before.phase, 'future');
  assert.equal(before.label, event.en);
  const after = nearestCityEvent(event.ll, events, 2033, 'tr');
  assert.equal(after.phase, 'active');
  assert.equal(after.label, event.tr);
  assert.equal(after.distance, 0);
  assert.equal(nearestCityEvent(event.ll, [], 2033, 'en'), null);
});

test('the project register counts a shared project once and never counts notes', () => {
  const statuses = new Map();
  for (const zone of zones) {
    assert.deepEqual(zone.inv, zone.en.inv);
    assert.deepEqual(zone.tr.inv.map(row => row.slice(2)), zone.inv.map(row => row.slice(2)));
    for (const [, , status, id] of zone.inv) {
      if (status === 'note') {
        assert.equal(id, undefined);
        continue;
      }
      assert.match(id, /^[a-z0-9-]+$/);
      assert.ok(['done', 'fund', 'plan'].includes(status));
      if (statuses.has(id)) assert.equal(statuses.get(id), status);
      statuses.set(id, status);
    }
  }
  const counts = citySimulationSnapshot({ zones, metro }, events, 2026);
  assert.equal(counts.doneProjects + counts.fundedProjects + counts.plannedProjects, statuses.size);
  const shared = citySimulationSnapshot({ zones: [zone('airport'), zone('mohammadi')] }, [], 2036);
  assert.equal(shared.doneProjects, 1);
  assert.equal(shared.plannedProjects, 0);
});

test('the Green Line route and event cover the same four planned stations', () => {
  const line = metro.lines.find(l => l.id === 'planned-green-east');
  const event = events.find(e => e.id === 'metro-y14-y17');
  for (const name of ['Y14', 'Y15', 'Y16', 'Y17']) {
    const stop = metro.stations.find(s => s.nameEn === name && s.status === 'planned');
    assert.ok(stop, name);
    assert.equal(stop.builtYear, event.y);
    assert.equal(stop.line, line.line);
    assert.ok(line.coordinates.some(([x, y]) => stop.coords[0] === x && stop.coords[1] === y), name);
  }
});

test('the completed northern road has one opening year across the timeline and project registers', () => {
  const road = events.find(e => e.id === 'beyukshor-pirshagi');
  assert.equal(road.y, 2024);
  for (const id of ['airport', 'mohammadi']) {
    for (const lang of ['en', 'tr']) {
      const period = zone(id)[lang].inv.find(row => row[3] === road.id)[0];
      assert.match(period, /2024$/);
    }
  }
});
