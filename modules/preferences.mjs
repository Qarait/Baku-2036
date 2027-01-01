import { isLanguage } from './language.mjs';
import { SCENARIO_DEFAULTS, scenarioOption } from './simulation.mjs';

export function viewHash(state) {
  const params = new URLSearchParams();
  // Keep a searched place or dropped pin distinct from its nearest investment spot.
  const selected = state.selected;
  if (selected?.place) params.set('place', selected.place.id);
  else if (selected?.explicitZone && !selected.event?.id) params.set('z', selected.explicitZone.id);
  else if (selected) params.set('pin', selected.coords.join(','));
  else if (state.hashPlace) params.set('place', state.hashPlace);
  else if (state.hashPoint) params.set('pin', state.hashPoint.join(','));
  else if (state.hashZone) params.set('z', state.hashZone);
  const eventId = selected ? selected.event?.id : state.hashEvent;
  if (params.has('pin') && eventId) params.set('event', eventId);
  params.set('y', String(state.year));
  params.set('lang', state.lang);
  params.set('heat', state.heat ? '1' : '0');
  params.set('metro', state.metro ? '1' : '0');
  if (!state.admin) params.set('admin', '0');
  if (!state.investments) params.set('investments', '0');
  for (const key of Object.keys(SCENARIO_DEFAULTS)) params.set(key, state.scenarios[key]);
  return '#' + params.toString();
}

export function readHash(hash, fixedLanguage) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const state = { lang: 'en', year: 2026, heat: false, metro: true, scenarios: {}, hashPoint: null };
  if (isLanguage(fixedLanguage)) state.lang = fixedLanguage;
  else if (isLanguage(params.get('lang'))) state.lang = params.get('lang');
  const year = Number(params.get('y'));
  if (Number.isInteger(year) && year >= 2026 && year <= 2036) state.year = year;
  if (params.get('heat') === '1' || params.get('heat') === '0') state.heat = params.get('heat') === '1';
  if (params.get('metro') === '1' || params.get('metro') === '0') state.metro = params.get('metro') === '1';
  state.admin = params.get('admin') !== '0';
  state.investments = params.get('investments') !== '0';
  for (const key of Object.keys(SCENARIO_DEFAULTS)) state.scenarios[key] = scenarioOption(key, params.get(key));
  state.hashZone = params.get('z');
  state.hashPlace = params.get('place');
  const point = params.get('pin')?.split(',').map(Number);
  if (point?.length === 2 && point[0] >= 49.2 && point[0] <= 50.75 && point[1] >= 39.85 && point[1] <= 40.75) {
    state.hashPoint = point;
  }
  const eventId = params.get('event');
  state.hashEvent = state.hashPoint && /^[a-z0-9-]+$/.test(eventId || '') ? eventId : null;
  return state;
}

// Access to browser storage itself can throw in private browsing modes.
export function createPreferences(getStorage = () => globalThis.localStorage) {
  const unsaved = new Map();
  const saved = 'baku2036-v2-shortlist';
  const amounts = 'baku2036-v2-shortlist-amounts';
  const checklist = (zone, index) => 'baku2036-v2-checklist-' + zone + '-' + index;

  function read(key) {
    if (unsaved.has(key)) return unsaved.get(key);
    try {
      const value = JSON.parse(getStorage().getItem(key));
      if (value && typeof value === 'object' && !Array.isArray(value)) return value;
    } catch {
      // A corrupt or unavailable preference should not prevent startup.
    }
    return {};
  }

  function write(key, value) {
    try {
      getStorage().setItem(key, JSON.stringify(value));
      unsaved.delete(key);
    } catch {
      // Retain changes for this tab across drawer redraws and data retries.
      unsaved.set(key, value);
    }
  }

  // Membership and amounts share a lock. A late edit from another tab
  // must not resurrect an amount after its area has been removed.
  async function patch(key, changes) {
    const apply = () => {
      const list = { ...read(saved) };
      const allocations = { ...read(amounts) };
      const current = key === saved ? list : allocations;
      let cleared = false;
      for (const [id, value] of Object.entries(changes)) {
        if (key === amounts && !list[id] && value !== null) continue;
        // New entries can still have orphan amounts from older releases.
        if (key === saved && (!list[id] || value === null) && Object.hasOwn(allocations, id)) {
          delete allocations[id];
          cleared = true;
        }
        if (value === null) delete current[id];
        else current[id] = value;
      }
      if (cleared) write(amounts, allocations);
      write(key, current);
      return current;
    };
    try {
      const locks = globalThis.navigator?.locks;
      if (locks) return await locks.request(saved, apply);
    } catch {
      // Some private contexts reject lock requests. Merge the latest values
      // synchronously in that case, retaining the in-memory fallback above.
    }
    return apply();
  }

  return {
    load: () => ({ shortlist: read(saved), shortlistAmounts: read(amounts) }),
    affectsShortlist: key => key === null || key === saved || key === amounts,
    affectsChecklist: (key, zone) => Boolean(zone) && (key === null || key.startsWith(checklist(zone, ''))),
    saveShortlist: changes => patch(saved, changes),
    saveAmounts: changes => patch(amounts, changes),
    isChecked: (zone, index) => read(checklist(zone, index)).done === true,
    setChecked: (zone, index, done) => write(checklist(zone, index), { done })
  };
}
