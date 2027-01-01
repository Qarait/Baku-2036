import { $, escapeHtml } from './format.mjs';
import { MARKET_CASES, SCENARIO_MODIFIERS, scenarioBreakdown, scenarioGrowth } from './simulation.mjs';
import { SCENARIO_ANIMATION_DURATION } from './display.mjs';

export function createScenarioView(state, format, { reducedMotion, setScenario }) {
  const { atlasCopy, formatScenarioPercent, formatScenarioDelta, scenarioOptionLabel } = format;

  let animationFrame = null;
  const SCENARIO_FIELDS = {
    market: 'scenarioMarket',
    oil: 'scenarioOil',
    infra: 'scenarioInfra',
    cur: 'scenarioCurrency'
  };

  function replaceScenarioTokens(template, tokens) {
    return Object.entries(tokens).reduce(
      (text, [token, value]) => text.split('__' + token + '__').join(value),
      template
    );
  }

  function scenarioGroupLabel(ui, group) {
    if (group === 'market') return state.lang === 'tr' ? 'Piyasa senaryosu' : 'Market case';
    return group === 'oil'
      ? ui.scOil || 'Oil money'
      : group === 'infra'
        ? ui.scInfra || 'Metro & roads'
        : ui.scCur || 'Manat';
  }

  function scenarioControls(ui, current) {
    return Object.entries(SCENARIO_FIELDS)
      .map(([group, id]) => {
        const choices = group === 'market' ? MARKET_CASES : SCENARIO_MODIFIERS[group];
        const options = Object.keys(choices)
          .map(key => {
            const name = scenarioOptionLabel(ui, group, key);
            return (
              '<option value="' +
              key +
              '"' +
              (current[group] === key ? ' selected' : '') +
              '>' +
              escapeHtml(name) +
              '</option>'
            );
          })
          .join('');
        return (
          '<label>' +
          escapeHtml(scenarioGroupLabel(ui, group)) +
          '<select id="' +
          id +
          '">' +
          options +
          '</select></label>'
        );
      })
      .join('');
  }

  function renderCaseComparison(zone, current, ui) {
    if (!zone) return '';
    const turkish = state.lang === 'tr';
    const results = Object.keys(MARKET_CASES)
      .map(market => ({
        market,
        value: scenarioGrowth(zone, { ...current, market })
      }))
      .filter(row => row.value !== null)
      .sort((a, b) => a.value - b.value);
    const scale = Math.max(1, ...results.map(row => Math.abs(row.value)));
    const rows = results
      .map(({ market, value }) => {
        const width = (Math.abs(value) / scale) * 50;
        const active = market === current.market ? ' aria-current="true"' : '';
        return (
          '<li data-market="' +
          market +
          '"' +
          active +
          '><span>' +
          escapeHtml(scenarioOptionLabel(ui, 'market', market)) +
          '</span><span class="case-track" aria-hidden="true"><i class="' +
          (value < 0 ? 'loss' : 'gain') +
          '" style="width:' +
          width +
          '%"></i></span>' +
          '<strong>' +
          formatScenarioPercent(value, true) +
          '</strong></li>'
        );
      })
      .join('');
    const heading = turkish ? '2036 fiyat değişimi (USD)' : '2036 price change in USD';
    const note = turkish
      ? 'Her satırda aynı petrol, altyapı ve döviz ayarları kullanılır.'
      : 'Each case uses the same oil, infrastructure and currency settings.';
    return '<div class="case-comparison"><h4>' + heading + '</h4><ul>' + rows + '</ul><p>' + note + '</p></div>';
  }

  function scenarioChangeExplanation(change) {
    if (!change) return '';
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const template =
      labels.scenarioChangeExplanation ||
      (state.lang === 'tr'
        ? '__GROUP__ değeri __FROM__ seçeneğinden __TO__ seçeneğine değişti; örnek sonuç __DELTA__ oynadı. Başlangıç varsayımı ve kanıt defteri değişmedi.'
        : '__GROUP__ changed from __FROM__ to __TO__; the illustrative result moved __DELTA__. The baseline and evidence ledger are unchanged.');
    return replaceScenarioTokens(template, {
      GROUP: scenarioGroupLabel(ui, change.group),
      FROM: scenarioOptionLabel(ui, change.group, change.previousOption),
      TO: scenarioOptionLabel(ui, change.group, change.nextOption),
      DELTA: formatScenarioDelta(change.to - change.from)
    });
  }

  function renderScenarios() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const current = state.scenarios;
    const selectedZone = state.selectedZone;
    const breakdown = selectedZone ? scenarioBreakdown(selectedZone, current) : null;
    const scenarioName = selectedZone ? (state.lang === 'tr' ? selectedZone.nameTr : selectedZone.nameEn) : '';
    const scenarioResult = breakdown?.roundedGrowth;
    const turkish = state.lang === 'tr';
    const annual = breakdown?.annualGrowth ?? 0;
    const activeChange =
      state.scenarioAnimation && selectedZone && state.scenarioAnimation.zoneId === selectedZone.id
        ? state.scenarioAnimation
        : null;
    const scenarioOutput = breakdown
      ? scenarioName +
        ': ' +
        formatScenarioPercent(scenarioResult) +
        ' ' +
        (labels.scenarioOutput || 'illustrative growth sensitivity')
      : selectedZone
        ? scenarioName + ' · ' + format.noGrowthLabel(selectedZone)
        : labels.noData;
    const scenarioOutputHtml = breakdown
      ? '<span aria-hidden="true">' +
        escapeHtml(scenarioName) +
        ': <span id="scenarioResultValue" aria-hidden="true">' +
        escapeHtml(formatScenarioPercent(scenarioResult)) +
        '</span> ' +
        escapeHtml(labels.scenarioOutput || 'illustrative growth sensitivity') +
        '</span><span class="sr-only">' +
        escapeHtml(scenarioOutput) +
        '</span>'
      : escapeHtml(scenarioOutput);
    const modifierRows = breakdown
      ? Object.entries(breakdown.modifiers)
          .map(
            ([group, item]) =>
              '<div class="scenario-modifier' +
              (activeChange?.group === group ? ' is-changed' : '') +
              '" data-scenario-group="' +
              escapeHtml(group) +
              '"><span>' +
              escapeHtml(scenarioGroupLabel(ui, group)) +
              ': ' +
              escapeHtml(scenarioOptionLabel(ui, group, item.option)) +
              '</span><strong>×' +
              item.multiplier.toFixed(2) +
              '</strong></div>'
          )
          .join('')
      : '';
    const changeHtml = activeChange
      ? '<p id="scenarioDelta" class="scenario-delta"><strong>' +
        escapeHtml(labels.scenarioDelta || (state.lang === 'tr' ? 'Değişim' : 'Change')) +
        ':</strong> ' +
        escapeHtml(formatScenarioDelta(activeChange.to - activeChange.from)) +
        '</p>' +
        '<p id="scenarioExplanation" class="scenario-explanation">' +
        escapeHtml(scenarioChangeExplanation(activeChange)) +
        '</p>'
      : '';
    const startingRow = breakdown
      ? '<div class="scenario-modifier' +
        (activeChange?.group === 'market' ? ' is-changed' : '') +
        '" data-scenario-group="market"><span>' +
        escapeHtml(scenarioOptionLabel(ui, 'market', breakdown.market)) +
        (turkish ? ' · çarpanlardan önce' : ' · before adjustments') +
        '</span><strong>' +
        formatScenarioPercent(breakdown.startingGrowth, true) +
        '</strong></div>'
      : '';
    const baselineHtml =
      breakdown?.baseGrowth != null
        ? '<p><strong>' +
          escapeHtml(labels.editorialBaseline || 'Editorial scenario baseline') +
          ':</strong> ' +
          formatScenarioPercent(breakdown.baseGrowth) +
          '</p>'
        : '';
    const breakdownHtml = breakdown
      ? '<div id="scenarioBreakdown"' +
        (baselineHtml ? ' data-scenario-base="' + breakdown.baseGrowth + '"' : '') +
        ' data-scenario-result="' +
        breakdown.roundedGrowth +
        '">' +
        baselineHtml +
        startingRow +
        '<div><strong>' +
        escapeHtml(labels.activeModifiers || 'Sensitivity modifiers') +
        '</strong>' +
        modifierRows +
        '</div>' +
        '<p><strong>' +
        escapeHtml(labels.calculatedResult || 'Illustrative sensitivity result') +
        ':</strong> ' +
        formatScenarioPercent(breakdown.roundedGrowth) +
        '</p>' +
        '<p><strong>' +
        (turkish ? 'Yıllık bileşik değişim (2026–2036)' : 'Annualized change (2026–2036)') +
        '</strong> ' +
        formatScenarioPercent(annual, true) +
        '</p>' +
        changeHtml +
        '<p>' +
        escapeHtml(labels.roundingRule || 'Rounded to the nearest 0.1 percentage point') +
        '</p>' +
        '<div class="tool-note">' +
        escapeHtml(
          labels.scenarioMethodWarning ||
            'This calculation uses an editorial zone baseline and fixed sensitivity multipliers. It is not trained on property transactions and is not a valuation or forecast.'
        ) +
        '</div></div>'
      : '';
    return (
      '<div class="tool-grid"><div class="tool-card"><h3>' +
      escapeHtml(content.sections.scenarios.title) +
      '</h3><p>' +
      escapeHtml(content.sections.scenarios.whatThisMeans) +
      '</p>' +
      scenarioControls(ui, current) +
      '<p id="transportSchedule" class="tool-note">' +
      escapeHtml(format.transportSchedule()) +
      '</p>' +
      (selectedZone && !breakdown
        ? '<p class="tool-note">' + escapeHtml(format.noGrowthNote(selectedZone)) + '</p>'
        : '') +
      renderCaseComparison(selectedZone, current, ui) +
      '</div>' +
      '<div class="tool-card"><h3>' +
      escapeHtml(labels.sensitivity || 'Sensitivity, not a forecast') +
      '</h3><p id="scenarioOutput" aria-live="polite" aria-atomic="true">' +
      scenarioOutputHtml +
      '</p>' +
      breakdownHtml +
      '<div class="tool-note">' +
      escapeHtml(ui.scNoteWeak || labels.noAdvice) +
      '</div></div></div>'
    );
  }

  function animateScenarioResult(change) {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    const result = $('scenarioResultValue');
    if (!result || !change) return;
    const finish = () => {
      result.textContent = formatScenarioPercent(change.to);
      result.classList.remove('is-animating');
      result.removeAttribute('data-animating');
    };
    if (reducedMotion || change.from === change.to) {
      finish();
      return;
    }
    result.textContent = formatScenarioPercent(change.from);
    result.classList.add('is-animating');
    result.dataset.animating = 'true';
    const startedAt = performance.now();
    const frame = now => {
      const progress = Math.min(1, (now - startedAt) / SCENARIO_ANIMATION_DURATION);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = change.from + (change.to - change.from) * eased;
      result.textContent = formatScenarioPercent(value);
      if (progress < 1 && result.isConnected) animationFrame = requestAnimationFrame(frame);
      else {
        animationFrame = null;
        finish();
      }
    };
    animationFrame = requestAnimationFrame(frame);
  }

  function wireScenarios() {
    for (const [group, id] of Object.entries(SCENARIO_FIELDS)) {
      $(id)?.addEventListener('change', event => setScenario(group, event.target.value));
    }
  }

  function showScenarioChange(key) {
    animateScenarioResult(state.scenarioAnimation);
    $(SCENARIO_FIELDS[key])?.focus({ preventScroll: true });
  }

  return { wireScenarios, renderScenarios, showScenarioChange };
}
