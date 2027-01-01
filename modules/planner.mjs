import { localizedName } from './language.mjs';
import { $, escapeHtml } from './format.mjs';
import { budgetMatches, plannerBudgetValue } from './state.mjs';
import { plannerEstimate } from './valuation.mjs';
import { decimalText, readDecimal } from './decimal.mjs';

export function createPlanner(state, format, { selectZone, setBudget, setProfile, refreshPlanner, updateShortlist }) {
  const { atlasCopy, marketRange, formatMoney } = format;
  const filters = state.plannerFilters;
  const invalidDrafts = {};

  function plannerBuyingText(zone, budget) {
    const content = atlasCopy();
    const labels = content.labels || {};
    const estimate = plannerEstimate(zone, budget, filters.minArea);
    if (estimate.status === 'tooSmall')
      return format.tr().sizePrice + ' · ' + format.formatUnitPrice(estimate.needed);
    if (estimate.status === 'missingRange') return marketRange(zone);
    if (estimate.status === 'missingEntry')
      return format.tr().entryUnknown;
    if (estimate.status === 'belowEntry')
      return (labels.plannerBelowEntry || 'Below rough entry point') + ' (' + formatMoney(zone.mint) + ')';
    if (estimate.unit === 'sot') {
      const ui = content.ui || {};
      // Round once so both displayed units describe exactly the same plot.
      const metres = Number((estimate.size * 100).toFixed(filters.minArea ? 2 : 0));
      return String(ui.plannerLandEstimate || 'Land only. Roughly __N__ sot (__M__ m²).')
        .replace('__N__', format.formatNumber(metres / 100, { maximumFractionDigits: 4 }))
        .replace('__M__', format.formatNumber(metres));
    }
    return String(labels.plannerAreaEstimate || 'About __N__ m² at the rough midpoint')
      .replace('__N__', format.formatNumber(estimate.size, { maximumFractionDigits: 2 }));
  }

  function plannerListHtml(budget, candidateZones) {
    return candidateZones
      .map(zone => {
        const name = localizedName(zone, state.lang);
        const reference = zone.med ? escapeHtml(marketRange(zone)) + '<br>' : '';
        const action = state.mapUnavailable
          ? format.tr().viewArea
          : format.tr().viewMap;
        return (
          '<button type="button" class="zone-result" data-pick-zone="' +
          escapeHtml(zone.id) +
          '"><strong>' +
          escapeHtml(name) +
          '<span>' +
          action +
          ' ↗</span></strong><small>' +
          reference +
          escapeHtml(plannerBuyingText(zone, budget)) +
          '</small></button>'
        );
      })
      .join('');
  }

  function plannerOutOfReachHtml(budget, { outOfReach, unknown }) {
    const ui = atlasCopy().ui || {};
    const title = state.profile
      ? ui.plannerAboveBudget || 'Profile matches above this budget'
      : ui.plannerAboveBudgetAny || 'Other zones above this budget';
    const group = (id, heading, items) =>
      items.length
        ? '<div id="' +
          id +
          '" class="planner-unreachable"><h4>' +
          escapeHtml(heading) +
          '</h4><div class="zone-result-list">' +
          plannerListHtml(budget, items) +
          '</div></div>'
        : '';
    return (
      group('plannerOutOfReach', title, outOfReach) +
      group(
        'plannerUnknown',
        format.tr().budgetUnknown,
        unknown
      )
    );
  }

  function renderPlanner() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const t = format.tr();
    const profiles = content.profiles || {};
    const profileLabels = {
      safe: ui.pr1T || 'Safer and easier to rent',
      patient: ui.pr2T || 'Patient land buyer',
      summer: ui.pr3T || 'Summer and investment',
      rent: ui.pr4T || 'Monthly rental income'
    };
    return (
      '<div class="tool-grid"><div class="tool-card"><h3>' +
      escapeHtml(ui.planT || content.sections.planner.title) +
      '</h3><p>' +
      escapeHtml(ui.planL || content.sections.planner.description) +
      '</p><label>' + t.kindLabel +
      '<select id="plannerKind">' +
      ['', 'apt', 'house', 'land'].map((value, index) =>
        '<option value="' + value + '">' + t.kindOptions[index] + '</option>'
      ).join('') +
      '</select></label><label>' +
      t.minimumSize + '<input id="plannerMinArea" type="text" inputmode="decimal" lang="' + state.lang +
      '" min="1" step="0.01" aria-describedby="plannerNotice" placeholder="' + t.optionalSize + '"></label>' +
      '<label>' +
      escapeHtml(labels.budget || 'My budget (USD)') +
      '<output id="budgetOutput" for="budgetRange budgetExact"></output>' +
      '<input id="budgetRange" type="range" min="5000" max="200000" step="5000" aria-label="' +
      escapeHtml(labels.budget || 'My budget') +
      '"></label><label>' + t.exactBudget +
      '<input id="budgetExact" type="text" inputmode="decimal" lang="' + state.lang +
      '" min="0.01" step="0.01" aria-describedby="plannerHelp plannerNotice"></label>' +
      '<p id="plannerHelp">' + t.budgetHelp + '</p><label>' +
      escapeHtml(labels.profile || 'Buyer profile') +
      '<select id="profileSelect"><option value="">' +
      escapeHtml(labels.noProfile || 'No profile') +
      '</option>' +
      Object.keys(profiles)
        .map(
          key =>
            '<option value="' +
            key +
            '"' +
            (state.profile === key ? ' selected' : '') +
            '>' +
            escapeHtml(profileLabels[key]) +
            '</option>'
        )
        .join('') +
      '</select></label><p class="tool-note">' +
      format.tr().profileHelp +
      '</p><button type="button" id="saveProfileMatches" class="secondary-action" hidden></button><p class="tool-note">' +
      escapeHtml(ui.budNote || content.sections.planner.whatThisMeans) +
      '</p></div><div class="tool-card"><h3>' +
      escapeHtml(ui.plannerReachable || 'What this budget reaches') +
      '</h3><div id="plannerNotice" role="status"></div>' +
      '<div id="plannerResults" class="zone-result-list"></div><div id="plannerOutOfReachHost"></div></div></div>'
    );
  }

  function updateSaveMatches() {
    const button = $('saveProfileMatches');
    if (!button) return;
    const { reachable } = budgetMatches(state);
    button.hidden = !state.profile || !reachable.length;
    const saved = reachable.every(zone => state.shortlist[zone.id]);
    button.disabled = saved;
    button.textContent = saved
      ? format.tr().matchesSaved
      : format.tr().saveMatches;
  }

  function updatePlannerResults() {
    if (!$('plannerResults')) return;
    const budget = plannerBudgetValue(state);
    const matches = budgetMatches(state);
    const { minArea, kind } = filters;
    const t = format.tr();
    const valid = Number.isFinite(budget) && Number.isFinite(minArea);
    $('budgetOutput').textContent = Number.isFinite(budget)
      ? format.formatUnitPrice(budget, Number.isInteger(budget) ? 0 : 2) : '—';
    const slider = $('budgetRange');
    const amount = Number.isFinite(budget) ? budget : (state.plannerBudget ?? 50000);
    slider.max = String(Math.max(200000, Math.ceil(amount / 5000) * 5000));
    slider.value = String(amount);
    $('budgetExact').placeholder = String(state.plannerBudget ?? 50000);
    const notes = [];
    if (!valid) notes.push(t.budgetError);
    else {
      if (kind === 'house') notes.push(t.houseUnavailable);
      else if (!matches.reachable.length) notes.push(t.noMatches);
      else if (state.profile === 'summer' && !kind) notes.push(t.plotReminder);
      if (minArea) {
        const size = format.formatNumber(minArea) + ' m²' +
          (kind === 'land' ? ' (' + format.formatNumber(minArea / 100, { maximumFractionDigits: 4 }) + ' sot)' : '');
        notes.push(size + ' · ' + t.budgetLimit + ' · ' + format.formatUnitPrice(budget / minArea) + ' / m²');
      }
    }
    $('plannerNotice').innerHTML = notes.map(note => '<p class="tool-note">' + escapeHtml(note) + '</p>').join('');
    $('plannerResults').innerHTML = plannerListHtml(budget, matches.reachable);
    $('plannerOutOfReachHost').innerHTML = plannerOutOfReachHtml(budget, matches);
    updateSaveMatches();
  }

  function wireAmount(id, key, empty) {
    const input = $(id);
    const invalid = Number.isNaN(filters[key]);
    input.value = invalid ? invalidDrafts[key] : filters[key] === empty ? '' : decimalText(input, filters[key]);
    input.setAttribute('aria-invalid', String(invalid));
    input.addEventListener('input', () => {
      const parsed = readDecimal(input);
      const valid = parsed.valid && (parsed.value === '' || parsed.number <= Number.MAX_SAFE_INTEGER / 100);
      invalidDrafts[key] = valid ? '' : input.value;
      filters[key] = valid ? (parsed.value === '' ? empty : parsed.number) : NaN;
      input.setAttribute('aria-invalid', String(!valid));
      refreshPlanner();
    });
  }

  function wirePlanner() {
    wireAmount('budgetExact', 'exact', null);
    wireAmount('plannerMinArea', 'minArea', 0);
    $('plannerKind').value = filters.kind;
    $('plannerKind').addEventListener('change', event => {
      filters.kind = event.target.value;
      refreshPlanner();
    });
    updatePlannerResults();
    $('saveProfileMatches')?.addEventListener('click', () => {
      if (state.profile)
        updateShortlist(Object.fromEntries(budgetMatches(state).reachable.map(zone => [zone.id, true])));
    });
    $('budgetRange').addEventListener('input', event => {
      $('budgetExact').value = '';
      $('budgetExact').setAttribute('aria-invalid', 'false');
      setBudget(event.target.value);
    });
    $('profileSelect')?.addEventListener('change', event => setProfile(event.target.value));
    $('accordion-planner-body')?.addEventListener('click', event => {
      const pick = event.target.closest('[data-pick-zone]');
      if (pick) selectZone(pick.dataset.pickZone);
    });
  }

  return { renderPlanner, wirePlanner, updatePlannerResults, updateSaveMatches };
}
