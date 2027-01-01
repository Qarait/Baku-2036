import { escapeHtml } from './format.mjs';
import { localizedName } from './language.mjs';

// Published aggregates and the reference FX rate are display context only.
// Keep them independent of the editorial bounds, scenario and planner inputs.
const report = {
  area: 'narimanov',
  kind: 'apt',
  period: '2026-11',
  checkedAt: '2027-01-01',
  url: 'https://aqp.gov.az/storage/documents/cec9fbc2-54fa-4c8e-840f-7efc39f1a06f.pdf#page=3',
  askingMedianAZN: { oldBuild: 3133.3, newBuild: 3304.5 }
};

export const AZN_PER_USD = 1.7;
const rateDate = '2026-11-30';
const rateSource = 'https://www.cbar.az/currencies/30.11.2026.xml';

export function aznUnit(format, value) {
  return format.formatNumber(value, { maximumFractionDigits: 2 }) + ' AZN';
}

export function aznRange(format, prices) {
  return prices.map(n => format.formatNumber(n, { maximumFractionDigits: 2 })).join('–') + ' AZN / m²';
}

export function rateNote(format) {
  const rate = format.formatNumber(AZN_PER_USD, { minimumFractionDigits: 2 });
  return '<span class="exchange-rate">' + format.tr().rateLabel + ' · ' +
    '<a href="' + rateSource + '" target="_blank" rel="noopener">' +
    format.formatDate(rateDate) + '</a> · <span class="rate-value">1 USD = ' + rate + ' AZN</span></span>';
}

export function districtPrices(zone, lang, format) {
  if (zone.id !== report.area || zone.kind !== report.kind) return '';
  const t = format.tr();
  const labels = format.atlasCopy().labels;
  const rows = Object.entries(report.askingMedianAZN).map(([category, value]) =>
    '<div><dt>' + t[category] + '</dt><dd>' + aznUnit(format, value) +
    ' <span>≈ ' + format.formatUnitPrice(value / AZN_PER_USD) + '</span></dd></div>'
  ).join('');
  return (
    '<section class="district-prices"><h4>' + escapeHtml(localizedName(zone, lang)) +
    ' · ' + format.formatMonth(report.period) + '</h4>' +
    '<p>' + t.askingMedians + ' / m²</p><dl>' + rows + '</dl>' +
    '<p>' + t.noStats + ' ' + t.noSales + '</p>' +
    '<div class="source-row"><a href="' + report.url + '" target="_blank" rel="noopener">' +
    t.marketSource + '</a><span>' + escapeHtml(labels.checked) + ' ' +
    format.formatDate(report.checkedAt) + '</span></div>' + rateNote(format) + '</section>'
  );
}
