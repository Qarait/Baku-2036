import { validPrice, zonePriceRange } from './validation.mjs';

export function hasBudgetData(zone) {
  return zonePriceRange(zone) !== null && validPrice(zone.mint);
}

function minimumBudget(zone, minArea = 0) {
  if (!hasBudgetData(zone)) return null;
  const [low, high] = zone.med;
  // Test the requested area before the display rounds the estimate to whole m².
  return Math.max(zone.mint, minArea * ((low + high) / 2));
}

function fitsBudget(needed, budget) {
  return needed - budget <= needed * Number.EPSILON;
}

export function plannerGroups(zones, budget, profileZoneIds, { kind, minArea = 0 } = {}) {
  const groups = { reachable: [], outOfReach: [], unknown: [] };
  if (!validPrice(budget) || !Number.isFinite(minArea) || minArea < 0) return groups;
  for (const zone of zones) {
    if (profileZoneIds && !profileZoneIds.includes(zone.id)) continue;
    if (kind && kind !== zone.kind) continue;
    const needed = minimumBudget(zone, minArea);
    if (needed === null) groups.unknown.push(zone);
    else if (fitsBudget(needed, budget)) groups.reachable.push(zone);
    else groups.outOfReach.push(zone);
  }
  for (const group of Object.values(groups)) {
    group.sort((a, b) => (minimumBudget(a, minArea) ?? Infinity) - (minimumBudget(b, minArea) ?? Infinity));
  }
  return groups;
}

export function plannerEstimate(zone, budget, minArea = 0) {
  const range = zonePriceRange(zone);
  if (!range) return { status: 'missingRange' };
  if (!validPrice(zone.mint)) return { status: 'missingEntry' };
  const needed = minimumBudget(zone, minArea);
  if (minArea && !fitsBudget(needed, budget)) return { status: 'tooSmall', needed };
  if (budget < zone.mint) return { status: 'belowEntry' };
  const midpoint = (range[0] + range[1]) / 2;
  // Both bounds are USD per square metre. One sot is 100 m².
  return zone.kind === 'land'
    ? { status: 'reachable', unit: 'sot', size: budget / (midpoint * 100) }
    : { status: 'reachable', unit: 'm²', size: Math.max(1, minArea ? budget / midpoint : Math.round(budget / midpoint)) };
}

// Prices come from a single month and price basis, selected by the caller.
// The caller supplies the cutoff month so the same inputs always give the same result.
export function compareSample({ prices, month, maxMonth, price, area }) {
  if (!prices.every(value => validPrice(value) && Number(value.toFixed(2)) === value)) {
    return { error: 'price' };
  }
  if (prices.length < 3) return { error: 'count' };
  const yearMonth = /^\d{4}-(0[1-9]|1[0-2])$/;
  if (!yearMonth.test(month) || !yearMonth.test(maxMonth) || month > maxMonth) return { error: 'month' };
  const sorted = [...prices].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  const unitAsk = validPrice(price) && validPrice(area) && area >= 1 ? price / area : null;
  const differencePct = validPrice(unitAsk) ? 100 * (unitAsk / median - 1) : null;
  return { median, min: sorted[0], max: sorted.at(-1), count: sorted.length, differencePct };
}

// Percentage inputs have an upper bound. Dollar amounts need only be nonnegative.
export const DEAL_COST_FIELDS = Object.freeze(
  [
    { key: 'Inflation', max: 100 },
    { key: 'Yield', max: 100 },
    { key: 'Vacancy', max: 100 },
    { key: 'Maintenance' },
    { key: 'Taxes' },
    { key: 'Renovation' },
    { key: 'PurchaseCosts' },
    { key: 'Discount', max: 100 },
    { key: 'SellingCosts', max: 100 }
  ].map(Object.freeze)
);

const zeroCosts = Object.fromEntries(DEAL_COST_FIELDS.map(({ key }) => [key, 0]));

// Growth is the cumulative percentage over 2026–2036. Annual rents and costs
// stay flat in nominal dollars. Sale proceeds arrive with the last year's rent.
export function dealCashFlows(price, growth, costs = {}, startingValue = price) {
  const terms = { ...zeroCosts, ...costs };
  const upfront = price + terms.PurchaseCosts + terms.Renovation;
  const annualCash = price * (terms.Yield / 100) * (1 - terms.Vacancy / 100) - terms.Maintenance - terms.Taxes;
  // Keep buyer-provided costs and rental income available without implicitly
  // treating a missing sale assumption as zero growth.
  if (growth === null) return { upfront, annualCash };
  const sale = startingValue * (1 + growth / 100);
  const netSale = sale * (1 - terms.Discount / 100) * (1 - terms.SellingCosts / 100);
  const years = 2036 - 2026;
  const netProfit = netSale + years * annualCash - upfront;
  let realProfit = -upfront;
  for (let year = 1; year <= years; year++) {
    const cashFlow = annualCash + (year === years ? netSale : 0);
    realProfit += cashFlow / (1 + terms.Inflation / 100) ** year;
  }
  return { upfront, annualCash, sale, netSale, netProfit, realProfit };
}

// A missing editorial range suppresses only the price comparison. The buyer
// can still provide a separate starting value for the resale projection.
export function evaluateDeal({ price, area, growth, range, costs = {}, startingValue = null }) {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(area) || area < 1) return { error: 'input' };
  if (startingValue !== null && !validPrice(startingValue)) return { error: 'startingValue' };
  const amounts = {};
  for (const { key, max } of DEAL_COST_FIELDS) {
    const amount = costs[key] ?? 0;
    if (!Number.isFinite(amount) || amount < 0 || amount > (max ?? Infinity)) {
      return { error: 'cost', field: key };
    }
    amounts[key] = amount;
  }
  const perM2 = price / area;
  let verdict = null;
  if (range) {
    // A decimal area can put an exact endpoint one floating-point step
    // outside the range. Allow only that noise, never round to display cents.
    const [low, high] = range;
    const below = low - perM2 > low * Number.EPSILON;
    const above = perM2 - high > high * Number.EPSILON;
    verdict = below ? 'below' : above ? 'above' : 'within';
  }
  // An above-range offer alone cannot justify the same premium at resale.
  const needsValue = growth !== null && verdict === 'above' && startingValue === null;
  const flows = dealCashFlows(price, needsValue ? null : growth, amounts, startingValue ?? price);
  if (![perM2, ...Object.values(flows)].every(value => Math.abs(value) <= Number.MAX_SAFE_INTEGER)) {
    return { error: 'overflow' };
  }
  return { perM2, verdict, flows, costs: amounts, needsValue };
}
