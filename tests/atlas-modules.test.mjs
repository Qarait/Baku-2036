import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createState, budgetMatches, resolveLocation } from '../modules/state.mjs';
import { loadData } from '../modules/validation.mjs';
import { buildZoneLayers } from '../modules/map.mjs';
import { scenarioBreakdown } from '../modules/simulation.mjs';
import { evaluateDeal } from '../modules/valuation.mjs';
import { createFormatters } from '../modules/format.mjs';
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
    assert.equal(heat.length, data.zones.length);
    for (const [i, zone] of data.zones.entries()) {
      const { roundedGrowth } = scenarioBreakdown(zone, state.scenarios);
      const marker = investments[i].properties;
      assert.equal(marker.id, zone.id);
      assert.equal(heat[i].properties.id, zone.id);
      assert.equal(marker.growthPct, roundedGrowth);
      assert.equal(heat[i].properties.growthPct, roundedGrowth);
      assert.equal(marker.radius, Math.max(5, zone.radius * (1 + roundedGrowth / 100)));
      assert.ok(format.scenarioProjection(zone).startsWith(format.formatScenarioPercent(roundedGrowth, true)));
      const deal = evaluateDeal({ price: 100000, area: 50, growth: roundedGrowth, range: zone.med });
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
  state.selected = resolveLocation(state, area.coords, { zoneId: area.id });
  for (const lang of ['en', 'tr']) {
    state.lang = lang;
    const spot = buildZoneLayers(state).investments.find(feature => feature.properties.id === area.id);
    assert.equal(spot.properties.label, lang === 'tr' ? 'White City / Xətai' : 'White City / Khatai');
    assert.equal(state.selectedZone, area);
    assert.equal(createState(viewHash(state)).hashZone, area.id);
  }
});
