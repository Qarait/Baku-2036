import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEAL_COST_FIELDS, compareSample, dealCashFlows, evaluateDeal,
  hasBudgetData, plannerEstimate, plannerGroups
} from '../modules/valuation.mjs';

const apartment = { id: 'apt', kind: 'apt', med: [1500, 2500], mint: 50000 };
const land = { id: 'land', kind: 'land', med: [15, 35], mint: 5000 };

test('the planner includes the entry threshold and sorts a profile without reordering source zones', () => {
  const costly = { ...apartment, id: 'costly', mint: 50001 };
  const unknown = { ...land, id: 'unpriced', med: null };
  const zones = Object.freeze([apartment, unknown, costly, land]);
  assert.deepEqual(plannerGroups(zones, 50000), {
    reachable: [land, apartment], outOfReach: [costly], unknown: [unknown]
  });
  assert.deepEqual(plannerGroups(zones, 50000, ['land', 'costly']), {
    reachable: [land], outOfReach: [costly], unknown: []
  });
  assert.deepEqual(plannerGroups(zones, 50000, []), { reachable: [], outOfReach: [], unknown: [] });
});

test('a missing entry cost or invalid price range cannot imply affordability', () => {
  for (const med of [null, [0, 1000], [2000, 1000], [1000]]) {
    const zone = { ...apartment, med };
    assert.equal(hasBudgetData(zone), false);
    assert.deepEqual(plannerEstimate(zone, 50000), { status: 'missingRange' });
  }
  assert.equal(hasBudgetData({ ...land, mint: null }), false);
  assert.deepEqual(plannerEstimate({ ...land, mint: null }, 50000), { status: 'missingEntry' });
  assert.deepEqual(plannerEstimate(apartment, 49999), { status: 'belowEntry' });
});

test('midpoint estimates round apartments to whole square metres and convert land to sot', () => {
  assert.deepEqual(plannerEstimate(apartment, 51000), { status: 'reachable', unit: 'm²', size: 26 });
  assert.equal(plannerEstimate({ ...apartment, mint: 100 }, 100).size, 1);
  assert.deepEqual(plannerEstimate(land, 5500), { status: 'reachable', unit: 'sot', size: 2.2 });
});

const sample = {
  prices: Object.freeze([3000, 1999.50, 2500]), month: '2025-02', maxMonth: '2025-02',
  price: 210000, area: 70
};

test('comparison uses numeric order, odd and even medians, and the actual asking price per m²', () => {
  const result = compareSample(sample);
  assert.equal(result.count, 3);
  assert.equal(result.min, 1999.50);
  assert.equal(result.max, 3000);
  assert.equal(result.median, 2500);
  assert.ok(Math.abs(result.differencePct - 20) < 1e-10);
  const even = compareSample({ ...sample, prices: [...sample.prices, 2700], price: 182000 });
  assert.equal(even.median, 2600);
  assert.equal(even.differencePct, 0);
  const below = compareSample({ ...sample, prices: [10, 3, 100], price: 350 });
  assert.equal(below.differencePct, -50);
});

test('the sample remains useful without a valid asking price or area', () => {
  for (const incomplete of [{ price: NaN }, { area: 0 }, { area: Number.MIN_VALUE }]) {
    const result = compareSample({ ...sample, ...incomplete });
    assert.equal(result.median, 2500);
    assert.equal(result.differencePct, null);
  }
});

test('sample validation gives price errors precedence over count and month errors', () => {
  for (const value of [0, -1, NaN, Infinity, 1.001, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(compareSample({ prices: [value] }).error, 'price');
  }
  assert.equal(compareSample({ prices: [0.01, 1.15] }).error, 'count');
  for (const month of ['', '2025-2', '2024-00', '2024-13', '2025-03']) {
    assert.equal(compareSample({ ...sample, month }).error, 'month');
  }
  assert.equal(compareSample({ ...sample, month: '2024-12' }).median, 2500);
});

const costs = Object.freeze({
  Inflation: 3, Yield: 5, Vacancy: 20, Maintenance: 800, Taxes: 200,
  PurchaseCosts: 1000, Renovation: 5000, Discount: 10, SellingCosts: 5
});

test('discounted sale fees and ten years of rent can produce a nominal gain and real loss', () => {
  const flat = dealCashFlows(100000, 0, costs);
  assert.equal(flat.upfront, 106000);
  assert.equal(flat.annualCash, 3000);
  assert.equal(flat.sale, 100000);
  assert.equal(flat.netSale, 85500);
  assert.equal(flat.netProfit, 9500);
  const presentValueOfRent = 3000 * (1 - 1.03 ** -10) / 0.03;
  const expected = presentValueOfRent + 85500 / 1.03 ** 10 - 106000;
  assert.ok(Math.abs(flat.realProfit - expected) < 1e-7);
  assert.equal(Math.round(flat.realProfit), -16789);
  const crash = dealCashFlows(100000, -40, costs);
  assert.equal(crash.sale, 60000);
  assert.equal(crash.netProfit, -24700);
});

test('absent optional costs default to zero, and full vacancy still incurs annual expenses', () => {
  assert.deepEqual(dealCashFlows(100000, 35), {
    upfront: 100000, annualCash: 0, sale: 135000, netSale: 135000, netProfit: 35000, realProfit: 35000
  });
  assert.equal(dealCashFlows(100000, 0, { ...costs, Vacancy: 100 }).annualCash, -1000);
});

const listing = { price: 2500, area: 100, growth: 0, range: land.med };

test('an above-range asking price cannot set its own projected resale value', () => {
  const offer = { price: 600000, area: 100, range: [2500, 4000], growth: 35 };
  const missing = evaluateDeal({ ...offer, costs: { Yield: 2 } });
  assert.equal(missing.needsValue, true);
  assert.equal(missing.perM2, 6000);
  assert.deepEqual(missing.flows, { upfront: 600000, annualCash: 12000 });
  for (const price of [300000, 400000, 600000]) {
    const result = evaluateDeal({ ...offer, price, startingValue: 300000 });
    assert.equal(result.needsValue, false);
    assert.equal(result.flows.sale, 405000);
    assert.equal(result.flows.netProfit, 405000 - price);
    assert.equal(result.flows.realProfit, 405000 - price);
  }
  for (const startingValue of [0, -1, Infinity, NaN, '300000']) {
    assert.equal(evaluateDeal({ ...offer, startingValue }).error, 'startingValue');
  }
  const noGrowth = evaluateDeal({ ...offer, growth: null, startingValue: 300000 });
  assert.deepEqual(noGrowth.flows, { upfront: 600000, annualCash: 0 });
});

test('a missing growth assumption leaves the price comparison and rental income available', () => {
  const result = evaluateDeal({ price: 55000, area: 100, growth: null, range: [400, 700], costs: { Yield: 6 } });
  assert.equal(result.verdict, 'within');
  assert.equal(result.perM2, 550);
  assert.deepEqual(result.flows, { upfront: 55000, annualCash: 3300 });
});

test('both range endpoints are inclusive and a missing range leaves cash flows available', () => {
  for (const [perM2, verdict] of [[14.99, 'below'], [15, 'within'], [35, 'within'], [35.01, 'above']]) {
    const result = evaluateDeal({ ...listing, price: perM2 * 100 });
    assert.equal(result.verdict, verdict);
    assert.equal(result.perM2, perM2);
  }
  const unpriced = evaluateDeal({ ...listing, range: null });
  assert.equal(unpriced.verdict, null);
  assert.equal(unpriced.flows.sale, listing.price);
  assert.equal(unpriced.perM2, 25);
});

test('percentage bounds and nonnegative dollar inputs identify the first invalid cost', () => {
  const percentages = DEAL_COST_FIELDS.filter(field => field.max).map(field => field.key);
  assert.deepEqual(percentages, ['Inflation', 'Yield', 'Vacancy', 'Discount', 'SellingCosts']);
  for (const { key, max } of DEAL_COST_FIELDS) {
    const evaluate = value => evaluateDeal({ ...listing, costs: { [key]: value } });
    for (const value of [-1, NaN, Infinity]) assert.deepEqual(evaluate(value), { error: 'cost', field: key });
    assert.equal(evaluate(max ?? 5000).error, undefined);
    if (max) assert.deepEqual(evaluate(max + 0.01), { error: 'cost', field: key });
  }
  assert.deepEqual(evaluateDeal({ ...listing, costs: { Taxes: -1, Inflation: 101 } }), { error: 'cost', field: 'Inflation' });
});

test('invalid inputs and unsafe intermediate results cannot produce a listing verdict', () => {
  for (const value of [0, -1, NaN, Infinity]) {
    assert.deepEqual(evaluateDeal({ ...listing, price: value }), { error: 'input' });
    assert.deepEqual(evaluateDeal({ ...listing, area: value }), { error: 'input' });
  }
  assert.deepEqual(evaluateDeal({ ...listing, area: Number.MIN_VALUE }), { error: 'input' });
  assert.deepEqual(evaluateDeal({ ...listing, costs: { Taxes: 1e15 } }), { error: 'overflow' });
  assert.deepEqual(evaluateDeal({ ...listing, growth: NaN }), { error: 'overflow' });
});

test('the minimum area applies to both the listing and the comparison sample', () => {
  assert.deepEqual(evaluateDeal({ price: 60000, area: 0.4, growth: 0 }), { error: 'input' });
  assert.equal(compareSample({ ...sample, area: 0.4 }).differencePct, null);
  assert.equal(evaluateDeal({ price: 60000, area: 1, growth: 0 }).perM2, 60000);
});

test('a fractional area at either price boundary stays inside without masking a one-cent difference', () => {
  // Independent checks for 80.07 × 1800 and 80.01 × 1000.
  for (const [area, price, verdict] of [
    [80.07, 144126, 'within'], [80.07, 144126.01, 'above'], [80.07, 144125.99, 'within'],
    [80.01, 80010, 'within'], [80.01, 80009.99, 'below'], [80.01, 80010.01, 'within']
  ]) {
    const deal = evaluateDeal({ area, price, range: [1000, 1800], growth: 37.5 });
    assert.equal(deal.verdict, verdict, String(price));
    assert.equal(deal.needsValue, verdict === 'above');
  }
});

test('minimum size and property type constrain profiles and never turn bare land into a house', () => {
  const areas = [apartment, land];
  const group = (kind, minArea, budget) => plannerGroups(areas, budget, undefined, { kind, minArea });
  assert.deepEqual(group('house', 60, 750000), { reachable: [], outOfReach: [], unknown: [] });
  assert.deepEqual(group('land', 400, 10000).reachable, [land]);
  assert.deepEqual(group('land', 400, 9999.99).outOfReach, [land]);
  assert.deepEqual(group('apt', 125.25, 250500).reachable, [apartment]);
  assert.deepEqual(group('apt', 125.25, 250499.99).reachable, []);
  assert.equal(plannerEstimate(apartment, 250500, 125.25).size, 125.25);
  assert.deepEqual(plannerEstimate(apartment, 250499.99, 125.25), { status: 'tooSmall', needed: 250500 });
  assert.deepEqual(group('apt', 2, 20000).outOfReach, [apartment]);
  assert.deepEqual(plannerGroups(areas, 400000, ['land'], { kind: 'apt' }).reachable, []);
  assert.deepEqual(group('land', -1, 15000).reachable, []);
});
