import { $, escapeHtml } from './format.mjs';
import { budgetMatches, plannerBudgetValue } from './state.mjs';
import { plannerEstimate } from './valuation.mjs';

export function createPlanner(state, format, { selectZone, setBudget, setProfile, updateShortlist }) {
  const { atlasCopy, marketRange, formatMoney } = format;

  function plannerBuyingText(zone, budget) {
    const content = atlasCopy();
    const labels = content.labels || {};
    const estimate = plannerEstimate(zone, budget);
    if (estimate.status === 'missingRange') return marketRange(zone);
    if (estimate.status === 'missingEntry')
      return state.lang === 'tr' ? 'Giriş tutarı bilinmiyor' : 'Entry cost unknown';
    if (estimate.status === 'belowEntry')
      return (labels.plannerBelowEntry || 'Below rough entry point') + ' (' + formatMoney(zone.mint) + ')';
    if (estimate.unit === 'sot') {
      const ui = content.ui || {};
      // Round once so both displayed units describe exactly the same plot.
      const metres = Math.round(estimate.size * 100);
      return String(ui.plannerLandEstimate || 'Land only. Roughly __N__ sot (__M__ m²).')
        .replace('__N__', (metres / 100).toLocaleString(state.lang))
        .replace('__M__', metres.toLocaleString(state.lang));
    }
    return String(labels.plannerAreaEstimate || 'About __N__ m² at the rough midpoint').replace('__N__', estimate.size);
  }

  function plannerListHtml(budget, candidateZones) {
    return candidateZones
      .map(zone => {
        const name = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
        const reference = zone.med ? escapeHtml(marketRange(zone)) + '<br>' : '';
        const action = state.mapUnavailable
          ? state.lang === 'tr'
            ? 'Bölgeyi incele'
            : 'View area'
          : state.lang === 'tr'
            ? 'Haritada göster'
            : 'View on map';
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
        state.lang === 'tr' ? 'Bütçe karşılaştırması için veri yetersiz' : 'Insufficient data for a budget comparison',
        unknown
      )
    );
  }

  function renderPlanner() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const budget = plannerBudgetValue(state);
    const matches = budgetMatches(state);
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
      '</p><label>' +
      escapeHtml(labels.budget || 'My budget (USD)') +
      '<output id="budgetOutput">' +
      formatMoney(budget) +
      '</output><input id="budgetRange" type="range" min="5000" max="200000" step="5000" value="' +
      budget +
      '" aria-label="' +
      escapeHtml(labels.budget || 'My budget') +
      '"></label><label>' +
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
      (state.lang === 'tr'
        ? 'Profil seçimi önerilen bütçeyi ve sonuçları değiştirir. Listenize otomatik olarak bölge eklenmez.'
        : 'Profiles suggest a budget and filter the results. Your shortlist changes only when you save an area.') +
      '</p><button type="button" id="saveProfileMatches" class="secondary-action" hidden></button><p class="tool-note">' +
      escapeHtml(ui.budNote || content.sections.planner.whatThisMeans) +
      '</p></div><div class="tool-card"><h3>' +
      escapeHtml(ui.plannerReachable || 'What this budget reaches') +
      '</h3><div id="plannerResults" class="zone-result-list">' +
      plannerListHtml(budget, matches.reachable) +
      '</div><div id="plannerOutOfReachHost">' +
      plannerOutOfReachHtml(budget, matches) +
      '</div></div></div>'
    );
  }

  function updateSaveMatches() {
    const button = $('saveProfileMatches');
    if (!button) return;
    const { reachable } = budgetMatches(state);
    button.hidden = !state.profile || !reachable.length;
    const saved = reachable.every(zone => state.shortlist[zone.id]);
    button.disabled = saved;
    const turkish = state.lang === 'tr';
    button.textContent = saved
      ? turkish
        ? 'Bütçenize uygun bölgeler listenizde'
        : 'All matches within budget saved'
      : turkish
        ? 'Bütçenize uygun bölgeleri kaydedin'
        : 'Save matches within budget';
  }

  function updatePlannerResults() {
    const budget = plannerBudgetValue(state);
    const matches = budgetMatches(state);
    if ($('budgetOutput')) $('budgetOutput').textContent = formatMoney(budget);
    if ($('budgetRange')) $('budgetRange').value = String(budget);
    if ($('plannerResults')) $('plannerResults').innerHTML = plannerListHtml(budget, matches.reachable);
    if ($('plannerOutOfReachHost')) $('plannerOutOfReachHost').innerHTML = plannerOutOfReachHtml(budget, matches);
    updateSaveMatches();
  }

  function wirePlanner() {
    updateSaveMatches();
    $('saveProfileMatches')?.addEventListener('click', () => {
      if (state.profile)
        updateShortlist(Object.fromEntries(budgetMatches(state).reachable.map(zone => [zone.id, true])));
    });
    $('budgetRange')?.addEventListener('input', event => setBudget(event.target.value));
    $('profileSelect')?.addEventListener('change', event => setProfile(event.target.value));
    $('accordion-planner-body')?.addEventListener('click', event => {
      const pick = event.target.closest('[data-pick-zone]');
      if (pick) selectZone(pick.dataset.pickZone);
    });
  }

  return { renderPlanner, wirePlanner, updatePlannerResults, updateSaveMatches };
}
