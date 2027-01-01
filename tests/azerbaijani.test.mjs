import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { copy } from '../modules/language.mjs';
import { parseAzerbaijaniNumber, readDecimal } from '../modules/decimal.mjs';
import { readHash, viewHash } from '../modules/preferences.mjs';
import { createFormatters } from '../modules/format.mjs';
import { cityEventProperties } from '../modules/simulation.mjs';

const data = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url)));
const content = data('content');
const zones = data('zones');

test('Azerbaijani links preserve the selected area, year and scenario', () => {
  const hash = '#z=whitecity&lang=az&y=2032&infra=late';
  const state = readHash(hash);
  assert.equal(state.lang, 'az');
  assert.deepEqual(readHash(viewHash(state)), state);
  assert.equal(readHash(hash, 'tr').lang, 'tr');
  assert.equal(readHash('#lang=en', 'az').lang, 'az');
});

test('Azerbaijani includes every tool, event and profile with the same underlying assumptions', () => {
  function compare(ref, value, path) {
    if (typeof ref === 'string') {
      assert.ok(typeof value === 'string' && (!ref.trim() || value.trim()), path);
      assert.deepEqual(value.match(/__[A-Z_]+__/g)?.sort(), ref.match(/__[A-Z_]+__/g)?.sort(), path);
    } else if (ref !== null && typeof ref === 'object') {
      if (Array.isArray(ref)) assert.equal(value?.length, ref.length, path);
      for (const key of Object.keys(ref)) compare(ref[key], value?.[key], path + '.' + key);
    } else assert.equal(value, ref, path);
  }
  compare(copy.en, copy.az, 'interface');
  compare(content.en, content.az, 'az');
  assert.deepEqual(content.az.profiles, content.en.profiles);
  for (const [i, event] of content.az.events.entries()) {
    assert.deepEqual(event, content.en.events[i]);
    assert.equal(cityEventProperties(event, 2030, 'az').label, event.az);
    assert.ok(event.az && event.az !== event.en && event.az !== event.tr);
  }
  assert.equal(content.meta.checked.az.data, 'avqust 2026');
});

test('Every area has Azerbaijani due diligence, project notes and evidence without changes to IDs', () => {
  for (const zone of zones) {
    assert.ok(zone.nameAz, zone.id);
    for (const field of ['now','proj','thesis','risk','act']) {
      if (zone.en[field]) assert.ok(zone.az[field] && zone.az[field] !== zone.en[field], zone.id + '.' + field);
    }
    assert.equal(zone.dd.az.length, zone.dd.en.length);
    assert.deepEqual(zone.az.inv.map(row => row.slice(2)), zone.en.inv.map(row => row.slice(2)));
    for (const field of ['reasons', 'localPlaces', 'scenarioFactors']) {
      for (const item of zone[field] || []) assert.ok(item.az, zone.id + '.' + field);
    }
    for (const item of zone.evidence) assert.ok(item.claimAz && item.investmentMeaningAz && item.sourceAz, item.id);
    assert.ok(zone.officialPlan.az && zone.officialPlan.cautionAz);
  }
  for (const place of [...data('metro').stations, ...data('places')]) assert.ok(place.nameAz, place.id);
});

test('Azerbaijani labels and decimal conventions are independent of Turkish', () => {
  const f = createFormatters({lang:'az', scenarios:{infra:'late'}, data:{content}});
  assert.equal(f.formatScenarioPercent(12.5, true), '+12,5%');
  assert.match(f.transportSchedule(), /il gecikir/);
  assert.equal(f.scenarioOptionLabel({}, 'market', 'guarded'), 'Ehtiyatlı');
  assert.equal(f.tr().administrative, 'Rayon');
  assert.equal(f.formatUnitPrice(12.5), '12,5 $');
});

test('Azerbaijani numeric inputs preserve decimals and enforce the same price and area limits', () => {
  for (const [raw, expected] of [
    ['0,4', 0.4], ['0.4', 0.4], [',4', 0.4], ['60.000,50', 60000.5],
    ['60 000,50', 60000.5], ['1.200.000', 1200000], ['-1,25', -1.25]
  ]) assert.equal(parseAzerbaijaniNumber(raw), expected);
  for (const raw of ['1,,5', '0,4,5', '60 00', '1.2,3', '1e5', '']) {
    assert.ok(Number.isNaN(parseAzerbaijaniNumber(raw)), raw);
  }
  const input = { type: 'text', step: '0.01', min: '0.01', max: '100' };
  for (const value of ['-1', '0,001', '0', '100,01', '0,555']) {
    assert.equal(readDecimal({...input, value}).valid, false, value);
  }
  assert.equal(readDecimal({...input, value: '99,99'}).number, 99.99);
});
