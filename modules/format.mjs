import { copy } from './language.mjs';
import { scenarioGrowth, scenarioBaseGrowth, TRANSPORT_DELAY_YEARS } from './simulation.mjs';

export const $ = id => document.getElementById(id);
export function escapeHtml(value) {
  return String(value).replace(
    /[&<>'"]/g,
    character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]
  );
}

// Some WebViews provide incomplete Azerbaijani locale data (e.g. “M11” for November).
// Keep the local decimal comma, thousands separator and month names in those browsers.
const azNumberLocale = (1234.5).toLocaleString('az-AZ') === '1.234,5' ? 'az-AZ' : 'de-DE';
const azMonths = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'
];

export function createFormatters(state) {
  function formatNumber(value, options) {
    return value.toLocaleString(state.lang === 'az' ? azNumberLocale : state.lang, options);
  }

  function formatDate(iso) {
    const date = new Date(iso);
    if (!Number.isFinite(date.valueOf())) return iso;
    if (state.lang === 'az') {
      return [date.getUTCDate(), azMonths[date.getUTCMonth()], date.getUTCFullYear()].join(' ');
    }
    return date.toLocaleDateString(state.lang === 'tr' ? 'tr-TR' : 'en-GB', {
      timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function formatMonth(iso) {
    const date = new Date(iso + '-01T00:00:00Z');
    if (state.lang === 'az') return azMonths[date.getUTCMonth()] + ' ' + date.getUTCFullYear();
    return date.toLocaleDateString(state.lang === 'tr' ? 'tr-TR' : 'en-GB', {
      timeZone: 'UTC', month: 'long', year: 'numeric'
    });
  }

  function scenarioNumber(value) {
    return formatNumber(Math.abs(value), { maximumFractionDigits: 1 });
  }

  const tr = () => copy[state.lang];

  function stationLabel(place) {
    if (place?.type !== 'metro-station') return '';
    return place.status === 'planned'
      ? tr().plannedStation.replace('__YEAR__', place.builtYear)
      : tr().metroStation;
  }

  function atlasCopy() {
    return state.data?.content?.[state.lang] || { ui: copy[state.lang], labels: {} };
  }

  function transportSchedule() {
    if (state.scenarios.infra === 'late') {
      return tr().delayedTransport.replace("__YEARS__", TRANSPORT_DELAY_YEARS);
    }
    if (state.scenarios.infra === 'cancelled') {
      return tr().transportCancelled;
    }
    return tr().transportOnTime;
  }

  function timelineText(year, original) {
    if (state.scenarios.infra === 'on') return original;
    const events = state.events.filter(event => event.y === year);
    if (
      !events.some(event => event.transport) &&
      !atlasCopy().events?.some(event => event.transport && event.y === year)
    ) {
      return original;
    }
    return [transportSchedule(), ...events.map(event => event[state.lang])].join(' · ');
  }

  function statusLabel(status) {
    const labels = atlasCopy().labels || {};
    if (status === 'done') return labels.built || 'Built / underway';
    if (status === 'fund') return labels.funded || 'Funded / committed';
    if (status === 'plan') return labels.planned || 'Planned';
    return labels.scenario || 'Scenario only';
  }

  function evidenceStatusLabel(status) {
    const labels = atlasCopy().labels || {};
    const fallback = tr().evidenceStatus;
    return fallback[status] || labels[status] || status;
  }

  function scenarioOptionLabel(ui, group, option) {
    if (group === 'market') {
      const names = tr().marketCases;
      return names[option];
    }
    if (option === 'cancelled') return tr().cancelled;
    const keys = {
      oil: { norm: 'scNorm', bad: 'scBad', good: 'scGood' },
      infra: { on: 'scOn', late: 'scLate' },
      cur: { stable: 'scStable', weak: 'scWeak' }
    };
    return ui[keys[group][option]] || option;
  }

  function noGrowthLabel(zone) {
    if (zone.kind === 'apt') return tr().noApartmentEstimate;
    return tr().noLandEstimate;
  }

  function noGrowthNote(zone) {
    if (state.lang === 'az') {
      const type = zone.growthKind === 'land' ? 'torpağa' : 'mənzillərə';
      return 'Bu ərazidə artım fərziyyəsi yalnız ' + type +
        ' aiddir. Satış qiymətini hesablamaq üçün “Sabit bazar”, “Təklif artıqlığı” və ya “Kəskin eniş” ssenarisini seçin.';
    }
    if (state.lang === 'tr') {
      const type = zone.growthKind === 'land' ? 'arsa' : 'daire';
      return (
        'Bu bölgedeki artış varsayımı yalnızca ' +
        type +
        ' için geçerli. Satış tutarını hesaplamak için Yatay, Arz fazlası veya Sert düşüş senaryosunu seçin.'
      );
    }
    const type = zone.growthKind === 'land' ? 'land' : 'apartments';
    return (
      'The growth assumption here applies only to ' +
      type +
      '. Choose Flat, Oversupply or Crash in Scenarios to estimate a sale price.'
    );
  }

  function scenarioProjection(zone) {
    const growth = scenarioGrowth(zone, state.scenarios);
    if (growth === null) return noGrowthLabel(zone);
    const original = state.scenarios.market === 'upside' && growth === scenarioBaseGrowth(zone);
    const qualifier = original ? (zone[state.lang] || zone.en).proj : '';
    return formatScenarioPercent(growth, true) + ' ' + (qualifier || tr().scenarioQualifier);
  }

  function formatScenarioPercent(value, signed = false) {
    const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
    const number = scenarioNumber(value);
    return sign + (state.lang === 'tr' ? '%' + number : number + '%');
  }

  function formatScenarioDelta(value) {
    const labels = atlasCopy().labels || {};
    const unit = labels.scenarioPercentagePoints || tr().percentagePoints;
    const sign = value < 0 ? '−' : value > 0 ? '+' : '';
    return sign + scenarioNumber(value) + ' ' + unit;
  }

  function formatMoney(value) {
    return formatUnitPrice(Math.round(Number(value) || 0));
  }

  function formatUnitPrice(value, minimumFractionDigits = 0) {
    const price = formatNumber(value, { minimumFractionDigits, maximumFractionDigits: 2 });
    return state.lang === 'az' ? price + ' $' : '$' + price;
  }

  function priceRange(bounds) {
    if (state.lang === 'az') {
      return bounds.map(value => formatNumber(value, { maximumFractionDigits: 2 })).join('–') + ' $ / m²';
    }
    return bounds.map(value => formatUnitPrice(value)).join('–') + ' / m²';
  }

  function marketRange(zone) {
    if (!zone.med) return tr().noRange;
    return priceRange(zone.med);
  }

  function marketContext() {
    const note = tr().marketNote;
    return '<p class="market-context">' + note + '</p>';
  }

  function comparisonPropertyType(zone) {
    const labels = atlasCopy().labels || {};
    if (!['apt', 'land'].includes(zone.kind)) return tr().typeUnknown;
    return zone.kind === 'land'
      ? labels.comparisonLand || tr().land
      : labels.comparisonApartment || tr().apartment;
  }

  function zoneEvidenceStrength(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.evidence) ? zone.evidence : [];
    if (!items.length) return labels.noEvidence || tr().noEvidence;
    const confidence = items.every(item => item.confidence === 'high')
      ? 'high'
      : items.some(item => item.confidence === 'low')
        ? 'low'
        : 'medium';
    const sourceWord = labels.sourceCount || tr().sourceCount;
    return items.length + ' ' + sourceWord + ' · ' + (labels[confidence] || confidence);
  }

  return {
    tr,
    stationLabel,
    atlasCopy,
    transportSchedule,
    timelineText,
    statusLabel,
    evidenceStatusLabel,
    scenarioOptionLabel,
    scenarioProjection,
    noGrowthLabel,
    noGrowthNote,
    formatScenarioPercent,
    formatScenarioDelta,
    formatNumber,
    formatDate,
    formatMonth,
    priceRange,
    formatMoney,
    formatUnitPrice,
    marketRange,
    marketContext,
    comparisonPropertyType,
    zoneEvidenceStrength
  };
}
