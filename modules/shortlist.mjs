import { $, escapeHtml } from './format.mjs';
import { scenarioGrowth } from './simulation.mjs';

export function createShortlist(state, format, { preferences, toggleShortlist }) {
  const {
    atlasCopy,
    formatScenarioPercent,
    scenarioOptionLabel,
    zoneEvidenceStrength,
    marketRange,
    comparisonPropertyType,
    formatUnitPrice
  } = format;

  function comparisonDependency(zone) {
    const labels = atlasCopy().labels || {};
    const factors = Array.isArray(zone.scenarioFactors)
      ? zone.scenarioFactors.filter(factor => factor.role === 'dependency')
      : [];
    return factors.length
      ? factors.map(factor => (state.lang === 'tr' ? factor.tr || factor.en : factor.en)).join(' · ')
      : labels.comparisonNoDependency ||
          (state.lang === 'tr'
            ? 'Kanıt defterinde adlandırılmış bağımlılık yok.'
            : 'No named dependency in the evidence ledger.');
  }

  function comparisonSensitivity(zone) {
    const labels = atlasCopy().labels || {};
    const growth = scenarioGrowth(zone, state.scenarios);
    const market = scenarioOptionLabel(atlasCopy().ui, 'market', state.scenarios.market);
    if (growth === null) return market + ' · ' + format.noGrowthLabel(zone);
    const current = formatScenarioPercent(growth);
    const output =
      labels.scenarioOutput || (state.lang === 'tr' ? 'örnek büyüme duyarlılığı' : 'illustrative growth sensitivity');
    return market + ' · ' + current + ' ' + output;
  }

  function comparisonFields(zone) {
    const content = atlasCopy();
    const labels = content.labels || {};
    const detail = zone[state.lang] || zone.en;
    return [
      ['entry', labels.comparisonEntry || labels.currentPrice, marketRange(zone)],
      [
        'type',
        labels.comparisonType || (state.lang === 'tr' ? 'Mülk türü' : 'Property type'),
        comparisonPropertyType(zone)
      ],
      [
        'opportunity',
        labels.comparisonOpportunity || (state.lang === 'tr' ? 'Ana fırsat' : 'Main opportunity'),
        detail.thesis || detail.act || '—'
      ],
      [
        'risk',
        labels.comparisonRisk || (state.lang === 'tr' ? 'Ana risk' : 'Main risk'),
        detail.risk || zone.risk || '—'
      ],
      [
        'evidence',
        labels.comparisonEvidence || (state.lang === 'tr' ? 'Kanıt durumu' : 'Evidence status'),
        zoneEvidenceStrength(zone)
      ],
      [
        'dependency',
        labels.comparisonDependency || (state.lang === 'tr' ? 'Kritik bağımlılık' : 'Critical dependency'),
        comparisonDependency(zone)
      ],
      [
        'sensitivity',
        labels.comparisonSensitivity || (state.lang === 'tr' ? 'Senaryo duyarlılığı' : 'Scenario sensitivity'),
        comparisonSensitivity(zone)
      ]
    ];
  }

  function comparisonPlaceHtml(zone, mobile = false) {
    const content = atlasCopy();
    const name = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
    const amount = Number(state.shortlistAmounts[zone.id]);
    const remove = state.lang === 'tr' ? 'Kaldır' : 'Remove';
    const label = (content.labels.amount || 'Amount') + ' (USD)';
    return (
      '<div class="' +
      (mobile ? 'comparison-mobile-place' : 'comparison-place') +
      '" data-zone-id="' +
      escapeHtml(zone.id) +
      '">' +
      '<strong>' +
      escapeHtml(name) +
      '</strong><label>' +
      escapeHtml(label) +
      '<span class="sr-only"> · ' +
      escapeHtml(name) +
      '</span>' +
      '<input type="number" inputmode="decimal" min="0" step="0.01" data-shortlist-amount="' +
      escapeHtml(zone.id) +
      '" value="' +
      (Number.isFinite(amount) && amount >= 0 ? amount : '') +
      '"></label>' +
      '<button type="button" class="text-button" data-shortlist-remove="' +
      escapeHtml(zone.id) +
      '">' +
      remove +
      '<span class="sr-only"> · ' +
      escapeHtml(name) +
      '</span></button></div>'
    );
  }

  function renderShortlist(totalOnly = false) {
    const body = $('accordion-shortlist-body');
    if (!body) return;
    const content = atlasCopy();
    const ids = Object.keys(state.shortlist).filter(id => state.zones.some(zone => zone.id === id));
    $('savedCount').textContent = String(ids.length);
    $('savedCount').hidden = !ids.length;
    if (!ids.length) {
      state.shortlistPage = 1;
      const help =
        state.lang === 'tr'
          ? 'Kısa listeniz boş. Bir bölge seçip “Kısa listeye ekle” düğmesine basın.'
          : 'Your shortlist is empty. Select an area and choose “Add to shortlist”.';
      body.innerHTML = '<div class="shortlist-empty" tabindex="-1">' + help + '</div>';
      return;
    }
    const total = ids.reduce((sum, id) => {
      const amount = Number(state.shortlistAmounts[id]);
      return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
    }, 0);
    if (totalOnly && $('shortlistTotal')) {
      body.querySelectorAll('[data-shortlist-amount]').forEach(input => {
        const value = state.shortlistAmounts[input.dataset.shortlistAmount] ?? '';
        if (input.value === String(value)) return;
        if (input !== document.activeElement) input.value = value;
        else if (input.validity.valid && (input.value === '' || input.valueAsNumber !== value)) {
          // A tab can keep its focused input while another tab edits the same
          // amount. Preserve a live edit only until the user leaves the field.
          input.dataset.reconcile = 'true';
          if (!document.hasFocus()) reconcileAmount(input);
        }
      });
      $('shortlistTotal').textContent = formatUnitPrice(total);
      return;
    }
    const pageSize = 3;
    const pageCount = Math.ceil(ids.length / pageSize);
    state.shortlistPage = Math.min(state.shortlistPage || 1, pageCount);
    const start = (state.shortlistPage - 1) * pageSize;
    const comparisonZones = ids.slice(start, start + pageSize).map(id => state.zones.find(zone => zone.id === id));
    const fields = comparisonZones[0]
      ? comparisonFields(comparisonZones[0]).map(field => ({ key: field[0], label: field[1] }))
      : [];
    const desktopHeader =
      '<div class="comparison-row comparison-header"><span class="comparison-label" aria-hidden="true"></span>' +
      comparisonZones.map(zone => comparisonPlaceHtml(zone)).join('') +
      '</div>';
    const desktopRows = fields
      .map(
        field =>
          '<div class="comparison-row" data-comparison-criterion="' +
          escapeHtml(field.key) +
          '"><strong class="comparison-label">' +
          escapeHtml(field.label) +
          '</strong>' +
          comparisonZones
            .map(zone => {
              const value = comparisonFields(zone).find(item => item[0] === field.key)?.[2] || '—';
              return (
                '<div class="comparison-value" data-zone-id="' +
                escapeHtml(zone.id) +
                '">' +
                escapeHtml(value) +
                '</div>'
              );
            })
            .join('') +
          '</div>'
      )
      .join('');
    const mobileRows = fields
      .map(
        field =>
          '<section class="comparison-criterion" data-comparison-criterion="' +
          escapeHtml(field.key) +
          '"><h4>' +
          escapeHtml(field.label) +
          '</h4><div class="comparison-values">' +
          comparisonZones
            .map(zone => {
              const name = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
              const value = comparisonFields(zone).find(item => item[0] === field.key)?.[2] || '—';
              return (
                '<div class="comparison-value" data-zone-id="' +
                escapeHtml(zone.id) +
                '"><strong>' +
                escapeHtml(name) +
                '</strong><span>' +
                escapeHtml(value) +
                '</span></div>'
              );
            })
            .join('') +
          '</div></section>'
      )
      .join('');
    const turkish = state.lang === 'tr';
    const count = ids.length + (turkish ? ' yer' : ids.length === 1 ? ' place' : ' places');
    const summary =
      '<p class="shortlist-summary"><span>' +
      escapeHtml(content.labels.saved) +
      ' · ' +
      count +
      '</span>' +
      '<strong>' +
      escapeHtml(content.labels.total) +
      ' <output id="shortlistTotal">' +
      formatUnitPrice(total) +
      '</output></strong></p><p id="shortlistUpdate" class="tool-note" role="status" hidden></p>';
    const pager =
      pageCount > 1
        ? '<div class="shortlist-pages">' +
          '<button type="button" class="secondary-action" data-shortlist-page="-1" aria-controls="shortlistComparison" aria-describedby="shortlistPageInfo"' +
          (start ? '' : ' disabled') +
          '>' +
          (turkish ? 'Önceki' : 'Previous') +
          '</button>' +
          '<span id="shortlistPageInfo">' +
          (turkish ? 'Sayfa ' : 'Page ') +
          state.shortlistPage +
          ' / ' +
          pageCount +
          '</span>' +
          '<button type="button" class="secondary-action" data-shortlist-page="1" aria-controls="shortlistComparison" aria-describedby="shortlistPageInfo"' +
          (state.shortlistPage === pageCount ? ' disabled' : '') +
          '>' +
          (turkish ? 'Sonraki' : 'Next') +
          '</button></div>'
        : '';
    body.innerHTML =
      '<div class="tool-card">' +
      summary +
      '<p class="comparison-intro">' +
      escapeHtml(content.labels.comparisonIntro) +
      '</p>' +
      pager +
      '<div id="shortlistComparison" class="shortlist-comparison" style="--comparison-count:' +
      comparisonZones.length +
      '"><div class="comparison-desktop" role="table">' +
      desktopHeader +
      desktopRows +
      '</div><div class="comparison-mobile"><div class="comparison-mobile-places">' +
      comparisonZones.map(zone => comparisonPlaceHtml(zone, true)).join('') +
      '</div>' +
      mobileRows +
      '</div></div>' +
      '<div class="tool-note">' +
      escapeHtml(content.labels.noAdvice || 'Not financial advice') +
      '</div></div>';
  }

  function reconcileAmount(input) {
    if (!input.dataset.reconcile) return;
    delete input.dataset.reconcile;
    const id = input.dataset.shortlistAmount;
    const value = state.shortlistAmounts[id] ?? '';
    if (input.value === String(value)) return;
    input.value = value;
    const notice = $('shortlistUpdate');
    const zone = state.zones.find(item => item.id === id);
    notice.textContent =
      state.lang === 'tr'
        ? zone.nameTr + ' için diğer sekmede kaydedilen son tutar gösteriliyor.'
        : 'Showing the latest amount saved in another tab for ' + zone.nameEn + '.';
    notice.hidden = false;
  }

  function wireShortlist() {
    const shortlist = $('accordion-shortlist-body');
    shortlist?.addEventListener('focusout', event => reconcileAmount(event.target));
    shortlist?.addEventListener('input', async event => {
      const input = event.target;
      const zoneId = input.dataset.shortlistAmount;
      if (!zoneId || !input.validity.valid) return;
      delete input.dataset.reconcile;
      $('shortlistUpdate').hidden = true;
      const value = input.value === '' ? null : input.valueAsNumber;
      state.shortlistAmounts = await preferences.saveAmounts({ [zoneId]: value });
      renderShortlist(true);
    });
    shortlist?.addEventListener('change', event => {
      const input = event.target;
      const zoneId = input.dataset.shortlistAmount;
      if (zoneId && !input.validity.valid) input.value = state.shortlistAmounts[zoneId] ?? '';
    });
    shortlist?.addEventListener('click', async event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.shortlistPage) {
        state.shortlistPage += Number(button.dataset.shortlistPage);
        renderShortlist();
        const sameDirection = shortlist.querySelector(
          '[data-shortlist-page="' + button.dataset.shortlistPage + '"]:enabled'
        );
        (sameDirection || shortlist.querySelector('[data-shortlist-page]:enabled')).focus();
      } else if (button.dataset.shortlistRemove) {
        const selector = button.closest('.comparison-mobile')
          ? '.comparison-mobile [data-shortlist-remove]'
          : '.comparison-desktop [data-shortlist-remove]';
        const position = Array.from(shortlist.querySelectorAll(selector)).indexOf(button);
        await toggleShortlist(button.dataset.shortlistRemove, false);
        const remaining = shortlist.querySelectorAll(selector);
        (remaining[Math.min(position, remaining.length - 1)] || shortlist.querySelector('.shortlist-empty'))?.focus();
      }
    });
  }

  return { renderShortlist, wireShortlist };
}
