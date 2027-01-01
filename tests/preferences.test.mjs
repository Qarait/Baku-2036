import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreferences, readHash, viewHash } from '../modules/preferences.mjs';
import { createState, resolveLocation } from '../modules/state.mjs';

test('shared links preserve the pending destination, layers and scenario while data loads', () => {
  const settings = '&lang=tr&y=2036&heat=1&metro=0&admin=0&investments=0&market=crash&oil=bad&infra=late&cur=weak';
  for (const destination of ['z=whitecity', 'place=station', 'pin=49.85,40.4', 'pin=49.828,40.394&event=metro-b4']) {
    const hash = '#' + destination + settings;
    const state = createState(hash);
    assert.equal(state.selected, null);
    assert.deepEqual(readHash(viewHash(state)), readHash(hash));
    assert.equal(state.year, 2036);
    assert.deepEqual(state.scenarios, { market: 'crash', oil: 'bad', infra: 'late', cur: 'weak' });
    assert.deepEqual([state.heat, state.metro, state.admin, state.investments], [true, false, false, false]);
  }
});

test('a pin or searched place stays distinct from the nearby investment zone after selection', () => {
  const coords = [49.85, 40.4];
  const zone = { id: 'central', coords };
  const state = createState('#z=old');
  state.data = { zones: [zone], metro: { stations: [] }, admin: { features: [] } };
  state.selected = resolveLocation(state, coords);
  assert.equal(state.selected.zone.zone, zone);
  assert.deepEqual(readHash(viewHash(state)), readHash('#pin=49.85,40.4'));
  state.selected = resolveLocation(state, coords, {}, { place: { id: 'station' } });
  assert.deepEqual(readHash(viewHash(state)), readHash('#place=station'));
  state.selected = resolveLocation(state, coords, {}, { zone });
  assert.deepEqual(readHash(viewHash(state)), readHash('#z=central'));
});

test('invalid link values fall back to defaults and fixed-language pages override the hash', () => {
  const invalid = '#y=2036.5&lang=zz&pin=0,0&heat=yes&metro=no&market=constructor&infra=__proto__&cur=missing';
  assert.deepEqual(readHash(invalid), readHash(''));
  assert.equal(readHash('#lang=tr', 'en').lang, 'en');
  assert.equal(readHash('#pin=49.8,40.4,5').hashPoint, null);
  assert.equal(readHash('#event=metro-b4').hashEvent, null);
  assert.equal(readHash('#pin=49.8,40.4&event=%20').hashEvent, null);
});

test('each application instance owns its mutable state', () => {
  const first = createState('');
  const second = createState('');
  first.scenarios.oil = 'bad';
  first.shortlist.central = true;
  first.shortlistAmounts.central = 100000;
  first.cityStory.active = true;
  first.tourStops.pop();
  assert.equal(second.scenarios.oil, 'norm');
  assert.deepEqual(second.shortlist, {});
  assert.deepEqual(second.shortlistAmounts, {});
  assert.equal(second.cityStory.active, false);
  assert.equal(second.tourStops.length, first.tourStops.length + 1);
});

test('saved lists, amounts and individual checklist items survive reopening storage', async () => {
  const values = new Map();
  const getStorage = () => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  const first = createPreferences(getStorage);
  await first.saveShortlist({ whitecity: true });
  await first.saveAmounts({ whitecity: 125000 });
  first.setChecked('whitecity', 0, true);
  const second = createPreferences(getStorage);
  assert.deepEqual(second.load(), { shortlist: { whitecity: true }, shortlistAmounts: { whitecity: 125000 } });
  assert.equal(second.isChecked('whitecity', 0), true);
  assert.equal(second.isChecked('whitecity', 1), false);
  assert.equal(second.isChecked('bilgah', 0), false);
});

test('independent tabs update only the changed places and never restore stale items', async () => {
  const values = new Map();
  const storage = () => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  const a = createPreferences(storage);
  const b = createPreferences(storage);
  await Promise.all([a.saveShortlist({ whitecity: true }), b.saveShortlist({ yasamal: true })]);
  await Promise.all([a.saveAmounts({ whitecity: 0 }), b.saveAmounts({ yasamal: 21500 })]);
  assert.deepEqual(a.load().shortlist, { whitecity: true, yasamal: true });
  assert.deepEqual(b.load().shortlistAmounts, { whitecity: 0, yasamal: 21500 });
  await b.saveShortlist({ whitecity: null });
  await b.saveAmounts({ whitecity: null });
  await a.saveShortlist({ sabail: true });
  assert.deepEqual(b.load(), { shortlist: { yasamal: true, sabail: true }, shortlistAmounts: { yasamal: 21500 } });
});

test('corrupt values and inaccessible storage leave the application usable', async () => {
  const empty = { shortlist: {}, shortlistAmounts: {} };
  for (const value of ['{', '[]', 'false', 'null']) {
    assert.deepEqual(createPreferences(() => ({ getItem: () => value })).load(), empty);
  }
  const blocked = createPreferences(() => { throw new Error('Storage denied'); });
  assert.deepEqual(blocked.load(), empty);
  assert.equal(blocked.isChecked('central', 0), false);
  await blocked.saveShortlist({ central: true });
  assert.doesNotThrow(() => blocked.setChecked('central', 0, true));
  assert.equal(blocked.isChecked('central', 0), true);
  assert.deepEqual(blocked.load().shortlist, { central: true });
  blocked.setChecked('central', 0, false);
  assert.equal(blocked.isChecked('central', 0), false);
});

test('removing a saved area clears only its amount and ignores writes from an outdated tab', async () => {
  const values = new Map();
  const storage = () => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) });
  const a = createPreferences(storage);
  const b = createPreferences(storage);
  await a.saveShortlist({ whitecity: true, bilgah: true });
  await a.saveAmounts({ whitecity: 75000, bilgah: 20000 });
  await b.saveShortlist({ whitecity: null });
  assert.deepEqual(a.load().shortlistAmounts, { bilgah: 20000 });
  await a.saveAmounts({ whitecity: 80000 });
  await b.saveShortlist({ whitecity: true, bilgah: true });
  assert.deepEqual(a.load().shortlistAmounts, { bilgah: 20000 });
});
