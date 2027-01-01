import { distanceKm, metroStations } from './geography.mjs';

// Total change over the decade, before applying any price shocks.
// Only the upside and guarded cases use the original editorial percentages.
export const MARKET_CASES = Object.freeze({
  guarded: growth => growth === null ? null : growth / 4,
  flat: () => 0,
  downturn: () => -20,
  crash: () => -40,
  upside: growth => growth
});
export const SCENARIO_DEFAULTS = Object.freeze({ market: 'guarded', oil: 'norm', infra: 'on', cur: 'stable' });
export const SCENARIO_MODIFIERS = Object.freeze({
  oil: Object.freeze({ norm: 1, bad: 0.8, good: 1.15 }),
  infra: Object.freeze({ on: 1, late: 0.72, cancelled: 0.6 }),
  cur: Object.freeze({ stable: 1, weak: 0.8 })
});
const SCENARIO_ROUNDING_INCREMENT = 0.1;

export function scenarioBaseGrowth(zone) {
  const growthPct = Number(zone?.growthPct);
  if (!Number.isFinite(growthPct)) throw new Error('Zone is missing numeric growthPct: ' + (zone?.id || 'unknown'));
  // A land assumption cannot price an apartment (or vice versa). The fixed
  // stress cases can still run because they do not use the editorial rate.
  if (zone.growthKind && zone.growthKind !== zone.kind) return null;
  return growthPct;
}

export function scenarioOption(group, requested) {
  const options = group === 'market' ? MARKET_CASES : SCENARIO_MODIFIERS[group];
  return Object.hasOwn(options, requested) ? requested : SCENARIO_DEFAULTS[group];
}

export function scenarioBreakdown(zone, scenarios = {}) {
  const baseGrowth = scenarioBaseGrowth(zone);
  const market = scenarioOption('market', scenarios.market);
  const startingGrowth = MARKET_CASES[market](baseGrowth);
  if (startingGrowth === null) return null;
  const modifiers = {};
  // A weaker currency affects the whole USD sale price, including principal.
  let terminalValue = 100 + startingGrowth;
  for (const [group, factors] of Object.entries(SCENARIO_MODIFIERS)) {
    const option = scenarioOption(group, scenarios[group]);
    const multiplier = factors[option];
    modifiers[group] = { option, multiplier };
    terminalValue *= multiplier;
  }
  const rawGrowth = terminalValue - 100;
  // Remove floating point noise at half-tenths and round ties away from zero.
  const tenths = Math.round(Math.abs(rawGrowth) / SCENARIO_ROUNDING_INCREMENT + 1e-9);
  const roundedGrowth = tenths ? (Math.sign(rawGrowth) * tenths) / 10 : 0;
  const annualGrowth = (Math.pow(1 + roundedGrowth / 100, 1 / 10) - 1) * 100;
  return {
    baseGrowth,
    annualGrowth,
    startingGrowth,
    market,
    modifiers,
    rawGrowth,
    roundedGrowth,
    roundingIncrement: SCENARIO_ROUNDING_INCREMENT
  };
}

export function scenarioGrowth(zone, scenarios) {
  return scenarioBreakdown(zone, scenarios)?.roundedGrowth ?? null;
}

export function yearProgress(year) {
  return Math.max(0, Math.min(1, (Number(year) - 2026) / 10));
}

// The delay is a stress-test assumption, independent of project evidence.
export const TRANSPORT_DELAY_YEARS = 3;

function schedule(records, infra, planned, yearKey) {
  if (infra === 'cancelled') return records.filter(item => !planned(item));
  if (infra === 'late') return records.map(item =>
    planned(item) ? { ...item, [yearKey]: item[yearKey] + TRANSPORT_DELAY_YEARS } : item
  );
  return records;
}

export function scenarioMetro(metro, infra) {
  if (!metro || infra === 'on') return metro;
  const planned = item => item.status === 'planned';
  // Resolve duplicate OSM rows first. Removing planned rows first would
  // resurrect their duplicate station nodes as existing passenger stops.
  return {
    stations: schedule(metroStations(metro.stations), infra, planned, 'builtYear'),
    lines: schedule(metro.lines ?? [], infra, planned, 'builtYear')
  };
}

export function scenarioEvents(events, infra) {
  return schedule(events, infra, event => event.transport && event.y > 2026, 'y');
}

export function isCitywideMarketReport(zone, item) {
  return zone.scenarioFactors.some(
    factor => factor.id === 'market-context-only' && factor.evidenceIds.includes(item.id)
  );
}

export function cityEventProperties(event, year, lang) {
  return {
    id: event.id,
    year: event.y,
    openingDate: event.openingDate,
    phase: event.y <= year ? 'active' : 'future',
    label: event[lang] || event.en,
    labelEn: event.en,
    labelTr: event.tr,
    labelAz: event.az
  };
}

export function isProjectEntry(row) {
  return Boolean(row?.[3]) && ['done', 'fund', 'plan'].includes(row[2]);
}

function cityProjectEvidenceCounts(zones) {
  const snapshot = {
    doneProjects: 0,
    fundedProjects: 0,
    plannedProjects: 0,
    operationalEvidence: 0,
    contractedEvidence: 0,
    programmedEvidence: 0,
    privatePlanEvidence: 0
  };
  const projects = new Set();
  for (const zone of zones) {
    for (const project of zone.inv || []) {
      if (!isProjectEntry(project) || projects.has(project[3])) continue;
      projects.add(project[3]);
      const status = project[2];
      if (status === 'done') snapshot.doneProjects += 1;
      else if (status === 'fund') snapshot.fundedProjects += 1;
      else if (status === 'plan') snapshot.plannedProjects += 1;
    }
    for (const item of zone.evidence || []) {
      if (isCitywideMarketReport(zone, item)) continue;
      if (item.status === 'operational') snapshot.operationalEvidence += 1;
      else if (item.status === 'contracted') snapshot.contractedEvidence += 1;
      else if (item.status === 'programmed') snapshot.programmedEvidence += 1;
      else if (item.status === 'private-plan') snapshot.privatePlanEvidence += 1;
    }
  }
  return snapshot;
}

export function citySimulationSnapshot(data, events, year) {
  const metro = data?.metro || { lines: [], stations: [] };
  const lines = metro.lines || [];
  const stations = metroStations(metro.stations);
  return {
    year,
    activeEvents: events.filter(event => event.y <= year).length,
    futureEvents: events.filter(event => event.y > year).length,
    builtLines: lines.filter(line => year >= line.builtYear).length,
    plannedLines: lines.filter(line => year < line.builtYear).length,
    builtStations: stations.filter(station => year >= station.builtYear).length,
    plannedStations: stations.filter(station => year < station.builtYear).length,
    ...cityProjectEvidenceCounts(data?.zones || [])
  };
}

export function nearestCityEvent(coords, events, year, lang) {
  let nearest = null;
  for (const event of events) {
    const distance = distanceKm(coords, event.ll);
    if (!nearest || distance < nearest.distance) nearest = { event, distance };
  }
  return nearest ? { distance: nearest.distance, ...cityEventProperties(nearest.event, year, lang) } : null;
}
