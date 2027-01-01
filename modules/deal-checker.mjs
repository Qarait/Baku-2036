import { decimalText, localizeDecimals, readDecimal } from './decimal.mjs';
import { localizedName, languageIndex } from './language.mjs';
import { $, escapeHtml } from './format.mjs';
import { DEAL_COST_FIELDS, compareSample, evaluateDeal } from './valuation.mjs';
import { scenarioGrowth } from './simulation.mjs';
import { AZN_PER_USD, aznUnit, aznRange, districtPrices, rateNote } from './price-evidence.mjs';

// Shift the decimal point before converting back to a number. In particular,
// 2.3 sot must give the same 230 m² for a quote, an example and a unit switch.
function convertLandArea(value, targetUnit) {
  const [digits, exponent = '0'] = String(value).split('e');
  return Number(digits + 'e' + (Number(exponent) + (targetUnit === 'sot' ? -2 : 2)));
}

export function createDealChecker(state, format) {
  const {
    atlasCopy,
    formatMoney,
    formatUnitPrice,
    formatScenarioPercent,
    marketRange,
    marketContext,
    comparisonPropertyType,
    scenarioOptionLabel
  } = format;

  // A new map pick takes precedence over a manually chosen area. Other
  // redraws (including language and scenario changes) keep the listing.
  const dealDraft = { selection: null, zoneId: '', price: '', area: '', unit: 'm2', value: '', costs: {}, checked: false };
  const costsByZone = new Map();

  function squareMetres() {
    const field = readDecimal($('dealArea'));
    if (!field.valid) return NaN;
    return dealDraft.unit === 'sot' ? convertLandArea(field.number, 'm2') : field.number;
  }

  function convertArea(unit) {
    if (unit === dealDraft.unit) return;
    if (dealDraft.area) {
      const converted = convertLandArea(dealDraft.area, unit);
      dealDraft.area = Number.isFinite(converted) ? String(converted) : '';
    }
    dealDraft.unit = unit;
  }

  function syncAreaFields() {
    const land = state.zones.find(zone => zone.id === dealDraft.zoneId)?.kind === 'land';
    const sot = dealDraft.unit === 'sot';
    const { labels = {}, ui = {} } = atlasCopy();
    const area = $('dealArea');
    $('dealUnitGroup').hidden = !land;
    $('dealUnit').value = dealDraft.unit;
    area.min = sot ? '0.01' : '1';
    area.value = decimalText(area, dealDraft.area);
    area.placeholder = sot ? decimalText(area, 0.4) : labels.sizeExample || '70';
    $('dealSizeLabel').textContent = sot ? format.tr().sizeSot : labels.size || ui.dArea || 'Size (m²)';
    $('dealAreaHint').hidden = !land;
    if (land) area.setAttribute('aria-describedby', 'dealAreaHint');
    else area.removeAttribute('aria-describedby');
    updateAreaHint();
  }

  function updateAreaHint() {
    const hint = $('dealAreaHint');
    if (hint.hidden) return;
    const metres = squareMetres();
    const equivalent = dealDraft.unit === 'sot' && Number.isFinite(metres) && metres >= 1
      ? decimalText($('dealArea'), readDecimal($('dealArea')).number) + ' sot = ' +
        format.formatNumber(metres, { maximumFractionDigits: 10 }) + ' m²'
      : '1 sot = 100 m²';
    hint.textContent = format.tr().landOnly + ' · ' + equivalent;
  }

  function selectDealZone(zoneId) {
    if (zoneId === dealDraft.zoneId) return;
    costsByZone.set(dealDraft.zoneId, dealDraft.costs);
    dealDraft.zoneId = zoneId;
    convertArea('m2');
    dealDraft.value = '';
    dealDraft.costs = costsByZone.get(zoneId) ?? {};
    dealDraft.checked = false;
  }

  function warnAboutCost(key, focus = false) {
    $('dealCosts').open = true;
    $('dealResult').innerHTML = '<p class="inline-warning" id="costWarning">' +
      escapeHtml(format.tr().invalidCosts) + '</p>';
    if (focus) $('deal' + key).focus();
  }

  function updateCostSummary(restore = false) {
    const active = [];
    let invalidKey;
    for (const { key, max } of DEAL_COST_FIELDS) {
      const input = $('deal' + key);
      const parsed = dealDraft.costs[key];
      const invalid = parsed?.valid === false;
      if (restore) input.value = invalid ? parsed.raw : decimalText(input, parsed?.value ?? '0');
      input.setAttribute('aria-invalid', String(invalid));
      if (invalid) {
        invalidKey ??= key;
        input.setAttribute('aria-describedby', 'dealResult');
        continue;
      }
      input.removeAttribute('aria-describedby');
      if (!parsed?.number) continue;
      const name = input.labels[0].textContent.replace(/ \(.+\)$/, '');
      const amount = max ? decimalText(input, parsed.value) + '%' : formatUnitPrice(parsed.number);
      active.push(name + ' ' + amount);
    }
    $('dealCostSummary').textContent = active.join(' · ');
    $('dealCostSummary').hidden = !active.length;
    if (invalidKey && (restore || $('costWarning'))) warnAboutCost(invalidKey);
    else if (!invalidKey) $('costWarning')?.remove();
  }

  function renderDealCosts() {
    const summary = format.tr().costSummary;
    const note = format.tr().costNote;
    const labels = {
      Inflation: ['Annual USD inflation (%)', 'Yıllık USD enflasyonu (%)', 'ABŞ dolları üzrə illik inflyasiya (%)'],
      Yield: ['Gross annual rental yield (%)', 'Yıllık brüt kira getirisi (%)', 'İllik kirayə gəlirliliyi, xərclər çıxılmadan (%)'],
      Vacancy: ['Vacancy (%)', 'Boş kalma oranı (%)', 'Əmlakın boş qaldığı müddət (%)'],
      Maintenance: ['Annual maintenance ($)', 'Yıllık bakım ($)', 'İllik saxlanma xərci ($)'],
      Taxes: ['Annual property tax ($)', 'Yıllık emlak vergisi ($)', 'İllik əmlak vergisi ($)'],
      Renovation: ['One-time renovation ($)', 'Tek seferlik tadilat ($)', 'Birdəfəlik təmir xərci ($)'],
      PurchaseCosts: ['Purchase fees ($)', 'Alım masrafları ($)', 'Alış xərcləri ($)'],
      Discount: ['Quick-sale discount (%)', 'Hızlı satış indirimi (%)', 'Təcili satış endirimi (%)'],
      SellingCosts: ['Selling fees (%)', 'Satış masrafları (%)', 'Satış xərcləri (%)']
    };
    const fields = DEAL_COST_FIELDS.map(
      ({ key, max }) =>
        '<label>' +
        labels[key][languageIndex(state.lang)] +
        '<input id="deal' +
        key +
        '" data-cost="' +
        key +
        '" type="text" lang="' + state.lang + '" inputmode="decimal" step="any" min="0"' +
        (max ? ' max="' + max + '"' : '') +
        '></label>'
    ).join('');
    return (
      '<details id="dealCosts"' +
      ($('dealCosts')?.open ? ' open' : '') +
      '><summary>' +
      summary +
      '</summary><p>' +
      note +
      '</p><div class="deal-cost-grid">' +
      fields +
      '</div></details><p class="tool-note" id="dealCostSummary" hidden></p>'
    );
  }

  function renderDealCashFlows(flows, costs) {
    const rows = [
      ['Upfront', 'Initial outlay in 2026', '2026 başlangıç maliyeti', '2026-cı ildə çəkilən ilkin xərc', flows.upfront],
      [
        'AnnualCash',
        'Annual rent after vacancy and costs',
        'Boş kalma ve giderler sonrası yıllık kira',
        'Boş qalan aylar və xərclər nəzərə alınmaqla illik kirayə gəliri',
        flows.annualCash
      ],
      ['Sale', 'Nominal sale estimate in 2036', '2036 tahmini nominal satış fiyatı', '2036-cı ildə təxmini nominal satış qiyməti', flows.sale],
      ['NetSale', 'Net sale proceeds', 'Net satış geliri', 'Satışdan qalan xalis məbləğ', flows.netSale],
      ['NetProfit', 'Net cash profit or loss', 'Net nakit kâr veya zarar', 'Xalis mənfəət və ya zərər', flows.netProfit],
      [
        'RealProfit',
        'Inflation-adjusted profit or loss (2026 USD)',
        'Enflasyondan arındırılmış kâr veya zarar (2026 USD)',
        'İnflyasiya nəzərə alınmaqla mənfəət və ya zərər (2026-cı ilin dolları ilə)',
        flows.realProfit
      ]
    ]
      .filter(([, , , , value]) => value !== undefined)
      .map(([key, en, tr, az, value]) => {
        const amount = Math.round(Math.abs(value));
        const sign = value < 0 && amount ? '-' : '';
        return (
          '<div><dt>' +
          ({ en, tr, az })[state.lang] +
          '</dt><dd id="deal' +
          key +
          '">' +
          sign +
          formatMoney(amount) +
          '</dd></div>'
        );
      })
      .join('');
    if (flows.sale === undefined) return '<dl class="deal-cashflows">' + rows + '</dl>';
    const note = Object.values(costs).every(value => value === 0)
      ? format.tr().noCosts
      : format.tr().inflationNote;
    return '<dl class="deal-cashflows">' + rows + '</dl><p>' + note + '</p>';
  }

  function dealZonePrompt() {
    return format.tr().chooseArea;
  }

  // A buyer's examples live in memory for this page only. Asking and sale
  // prices are separate samples, even when they describe the same zone.
  const samples = new Map();

  function renderDealReferences() {
    const zone = state.zones.find(item => item.id === $('dealZone').value);
    const reference = $('dealReference');
    const comparison = $('buyerComparison');
    const useMap = $('dealUseMap');
    const mapZone = state.selectedZone;
    useMap.hidden = !mapZone || mapZone.id === zone?.id;
    useMap.textContent = useMap.hidden ? '' :
      format.tr().useMapArea + ' · ' + localizedName(mapZone, state.lang);
    reference.hidden = !zone;
    comparison.hidden = !zone || !['apt', 'land'].includes(zone.kind);
    reference.innerHTML = zone
      ? '<strong>' +
        escapeHtml(atlasCopy().labels.currentPrice) +
        ' · ' +
        escapeHtml(marketRange(zone)) +
        '</strong> · ' +
        escapeHtml(comparisonPropertyType(zone)) +
        (zone.med ? '<div class="converted-range">≈ ' +
          aznRange(format, zone.med.map(price => price * AZN_PER_USD)) + '</div>' : '') +
        marketContext() +
        (districtPrices(zone, state.lang, format) || (zone.med ? rateNote(format) : ''))
      : '';
    comparison.innerHTML = '';
    if (comparison.hidden) return;

    if (!samples.has(zone.id)) samples.set(zone.id, { basis: 'asking', currency: 'USD', asking: {}, sale: {} });
    const group = samples.get(zone.id);
    const sample = group[group.basis][group.currency] ??= {};
    const basis = format.tr().sampleBasis;
    const help = format.tr().sampleHelp;
    const privacy = format.tr().samplePrivacy;
    const fields = Array.from(
      { length: 6 },
      (_, i) =>
        '<label>' +
        format.tr().propertyNumber +
        (i + 1) +
        '<input type="number" inputmode="decimal" autocomplete="off" min="0.01" step="0.01" data-unit-price="' +
        i +
        '" value="' +
        escapeHtml(sample[i] || '') +
        '"></label>'
    ).join('');
    const month = new Date().toISOString().slice(0, 7);
    comparison.innerHTML =
      '<h3>' +
      format.tr().compareExamples +
      '</h3>' +
      '<p><strong>' +
      escapeHtml(localizedName(zone, state.lang)) +
      ' · ' +
      escapeHtml(comparisonPropertyType(zone)) +
      '</strong></p><p>' +
      help +
      '</p>' +
      '<div class="sample-controls"><label>' +
      format.tr().priceType +
      '<select id="sampleBasis"><option value="asking">' +
      basis[0] +
      '</option><option value="sale">' +
      basis[1] +
      '</option></select></label>' +
      '<label>' +
      format.tr().priceMonth +
      '<input type="month" id="sampleMonth" max="' +
      month +
      '" placeholder="YYYY-MM" autocomplete="off" value="' +
      escapeHtml(sample.month || '') +
      '"></label></div>' +
      '<label>' + format.tr().sampleCurrency +
      '<select id="sampleCurrency"><option>USD</option><option>AZN</option></select></label>' +
      '<fieldset><legend>' +
      format.tr().unitPrices +
      ' (' + group.currency + ' / m²)</legend><div class="sample-grid">' +
      fields +
      '</div></fieldset>' +
      '<div id="sampleSummary" role="status"></div><p>' +
      privacy +
      '</p>';
    localizeDecimals(comparison, state.lang);
    $('sampleCurrency').value = group.currency;
    $('sampleCurrency').addEventListener('change', event => {
      group.currency = event.target.value;
      renderDealReferences();
      $('sampleCurrency').focus({ preventScroll: true });
    });
    $('sampleBasis').value = group.basis;
    $('sampleBasis').addEventListener('change', event => {
      group.basis = event.target.value;
      renderDealReferences();
      $('sampleBasis').focus({ preventScroll: true });
    });
    $('sampleMonth').addEventListener('input', event => {
      sample.month = event.target.value;
      updateSampleSummary();
    });
    comparison.querySelectorAll('[data-unit-price]').forEach(input =>
      input.addEventListener('input', () => {
        sample[input.dataset.unitPrice] = readDecimal(input).value;
        updateSampleSummary();
      })
    );
    updateSampleSummary();
  }

  function updateSampleSummary() {
    const summary = $('sampleSummary');
    if (!summary) return;
    const month = $('sampleMonth');
    const inAZN = $('sampleCurrency').value === 'AZN';
    const inputs = Array.from($('buyerComparison').querySelectorAll('[data-unit-price]'));
    const prices = inputs
      .map(readDecimal)
      .filter(input => input.value !== '' || !input.valid)
      .map(input => (input.valid ? input.number : NaN));
    const sample = compareSample({
      prices,
      month: month.validity.valid ? month.value : '',
      maxMonth: month.max,
      price: readDecimal($('dealPrice')).number * (inAZN ? AZN_PER_USD : 1),
      area: squareMetres()
    });
    if (sample.error === 'price') {
      summary.textContent = format.tr().samplePriceError.replace('__CURRENCY__', inAZN ? 'AZN' : 'USD');
      return;
    }
    if (sample.error === 'count') {
      summary.textContent = format.tr().sampleCountError;
      return;
    }
    if (sample.error === 'month') {
      summary.textContent = format.tr().sampleMonthError;
      return;
    }
    const basis = $('sampleBasis').selectedOptions[0].textContent;
    const zone = state.zones.find(item => item.id === dealDraft.zoneId);
    const context = [localizedName(zone, state.lang), basis, month.value, sample.count + format.tr().examples].join(' · ');
    const bounds = [sample.min, sample.max];
    const median = inAZN ? aznUnit(format, sample.median) : formatUnitPrice(sample.median);
    const range = inAZN ? aznRange(format, bounds) : format.priceRange(bounds);
    const converted = inAZN
      ? formatUnitPrice(sample.median / AZN_PER_USD) + ' / m² · ' +
        format.priceRange(bounds.map(n => n / AZN_PER_USD))
      : aznUnit(format, sample.median * AZN_PER_USD) + ' / m² · ' +
        aznRange(format, bounds.map(n => n * AZN_PER_USD));
    const difference = sample.differencePct === null ? null : formatScenarioPercent(sample.differencePct, true);
    const note = format.tr().sampleLimit;
    summary.innerHTML =
      '<span>' +
      escapeHtml(context) +
      '</span><strong>' +
      format.tr().median +
      median +
      ' / m²</strong><span>' +
      range +
      '</span><span>≈ ' + converted + '</span>' + rateNote(format) +
      (difference
        ? '<b>' + format.tr().medianDifference + difference + '</b>'
        : '') +
      '<span>' +
      note +
      '</span>';
  }

  function renderDealChecker() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    if (dealDraft.selection !== state.selected) {
      dealDraft.selection = state.selected;
      selectDealZone(state.selectedZone?.id || '');
      dealDraft.checked = false;
    }
    const prompt =
      dealDraft.zoneId === '' ? '<option value="" selected disabled>' + escapeHtml(dealZonePrompt()) + '</option>' : '';
    const zoneOptions =
      prompt +
      state.zones
        .map(
          zone =>
            '<option value="' +
            escapeHtml(zone.id) +
            '"' +
            (zone.id === dealDraft.zoneId ? ' selected' : '') +
            '>' +
            escapeHtml(localizedName(zone, state.lang)) +
            '</option>'
        )
        .join('');
    return (
      '<div class="tool-grid"><div class="tool-card"><h3>' +
      escapeHtml(ui.dealT || content.sections.deal.title) +
      '</h3><p>' +
      escapeHtml(ui.dealSub || content.sections.deal.description) +
      '</p>' +
      '<label>' +
      escapeHtml(ui.dZone || 'Area') +
      '<select id="dealZone">' +
      zoneOptions +
      '</select></label>' +
      '<button type="button" class="secondary-action" id="dealUseMap" hidden></button>' +
      '<div id="dealReference"></div>' +
      '<label>' +
      escapeHtml(labels.price || ui.dPrice || 'Asking price (USD)') +
      '<input id="dealPrice" value="' +
      escapeHtml(dealDraft.price) +
      '" type="number" step="any" min="0" inputmode="decimal" placeholder="' +
      escapeHtml(labels.priceExample || 'e.g. 85000') +
      '"></label>' +
      '<div class="deal-size"><label><span id="dealSizeLabel"></span>' +
      '<input id="dealArea" type="number" step="any" inputmode="decimal"></label>' +
      '<div id="dealUnitGroup" hidden><label>' + format.tr().areaUnit +
      '<select id="dealUnit"><option value="m2">m²</option><option value="sot">sot</option></select>' +
      '</label></div></div>' +
      '<p id="dealAreaHint" hidden></p><p id="dealSizeNotice" role="status" hidden></p>' +
      '<label>' +
      format.tr().independentValue +
      '<input id="dealValue" type="number" min="0.01" step="any" inputmode="decimal" aria-describedby="dealValueHint" value="' +
      escapeHtml(dealDraft.value) +
      '"></label><p id="dealValueHint">' +
      format.tr().independentHelp +
      '</p>' +
      renderDealCosts() +
      '<div class="tool-actions"><button type="button" class="primary-action" id="dealCheck">' +
      escapeHtml(labels.check || ui.dGo || 'Check it') +
      '</button><button type="button" class="secondary-action" id="dealReset">' +
      format.tr().newListing + '</button></div>' +
      '<div id="dealResult" class="tool-result" aria-live="polite"></div></div>' +
      '<div class="tool-card"><section id="buyerComparison"></section><h3>' +
      escapeHtml(labels.howToRead || 'How to read it') +
      '</h3><p>' +
      escapeHtml(content.sections.deal.whatThisMeans) +
      '</p><div class="tool-note">' +
      escapeHtml(ui.dCaveat || labels.noAdvice) +
      '</div></div></div>'
    );
  }

  function editDeal(event) {
    const key = event.target.dataset.cost;
    // Keep malformed text separate from a deliberately empty cost. Only an
    // edit can validate it again, even if the next locale would accept it.
    if (key) dealDraft.costs[key] = { ...readDecimal(event.target), raw: event.target.value };
    const notice = $('dealSizeNotice');
    if (event.target.id === 'dealArea' && dealDraft.value && dealDraft.area &&
        Number(dealDraft.area) !== readDecimal(event.target).number) {
      $('dealValue').value = '';
      notice.textContent = format.tr().sizeChanged;
      notice.hidden = false;
    }
    if (event.target.id === 'dealValue' || event.target.id === 'dealZone') notice.hidden = true;
    if (event.target.id === 'dealUnit') {
      convertArea(event.target.value);
      syncAreaFields();
    }
    if (event.target.id === 'dealZone') {
      selectDealZone($('dealZone').value);
      syncAreaFields();
      $('dealValue').value = dealDraft.value;
    }
    if (event.target.id === 'dealArea') updateAreaHint();
    dealDraft.price = readDecimal($('dealPrice')).value;
    dealDraft.area = readDecimal($('dealArea')).value;
    dealDraft.value = readDecimal($('dealValue')).value;
    dealDraft.checked = false;
    if (!$('costWarning') || event.target.id === 'dealZone') $('dealResult').textContent = '';
    if (key || event.target.id === 'dealZone') updateCostSummary(event.target.id === 'dealZone');
    if (event.target.id === 'dealZone') renderDealReferences();
    else updateSampleSummary();
  }

  function checkDeal() {
    const output = $('dealResult');
    const zone = state.zones.find(item => item.id === $('dealZone')?.value);
    const price = readDecimal($('dealPrice')).number;
    const area = squareMetres();
    const ui = atlasCopy().ui || {};
    if (!output) return;
    if (zone && readDecimal($('dealArea')).belowMinimum) {
      const message = format.tr().minArea;
      output.innerHTML = '<p class="inline-warning">' + message +
        (zone.kind === 'land' ? ' 1 m² = ' + decimalText($('dealArea'), 0.01) + ' sot.' : '') + '</p>';
      $('dealArea').focus();
      return;
    }
    const costs = {};
    for (const { key } of DEAL_COST_FIELDS) {
      const field = dealDraft.costs[key];
      costs[key] = field?.valid === false ? NaN : Number(field?.value ?? 0);
    }
    const growth = zone ? scenarioGrowth(zone, state.scenarios) : null;
    const field = $('dealValue');
    const valuation = readDecimal(field);
    const startingValue = !valuation.valid ? NaN : valuation.value === '' ? null : valuation.number;
    const result = zone && evaluateDeal({ price, area, growth, range: zone.med, costs, startingValue });
    if (!zone || result.error === 'input') {
      const message = zone ? ui.dNeed || 'Please fill in the price and the size.' : dealZonePrompt();
      output.innerHTML = '<p class="inline-warning">' + escapeHtml(message) + '</p>';
      return;
    }
    if (result.error === 'startingValue') {
      field.focus();
      const warning =
        format.tr().invalidValue;
      output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
      return;
    }
    if (result.error === 'cost') {
      warnAboutCost(result.field, true);
      return;
    }
    if (result.error === 'overflow') {
      const warning =
        format.tr().amountTooLarge;
      output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
      return;
    }
    dealDraft.checked = true;
    const { perM2, flows } = result;
    const verdict = { below: ui.dGood, within: ui.dFair, above: ui.dHigh }[result.verdict] ?? marketRange(zone);
    const market = scenarioOptionLabel(ui, 'market', state.scenarios.market);
    const basis = result.needsValue
      ? format.tr().valueRequired
      : startingValue !== null
        ? format.tr().valueUsed +
          formatUnitPrice(startingValue) +
          '.'
        : format.tr().assumedValue;
    const projection =
      growth === null
        ? format.noGrowthLabel(zone) + '. ' + format.noGrowthNote(zone)
        : formatScenarioPercent(growth, true) + ' USD';
    output.innerHTML =
      '<div class="year-story"><p class="listing-area">' + format.tr().listingArea + ' · ' +
      escapeHtml(localizedName(zone, state.lang)) + '</p><strong>' +
      escapeHtml(formatUnitPrice(perM2) + ' / m²') +
      '</strong><div class="converted-range">≈ ' + aznUnit(format, perM2 * AZN_PER_USD) + ' / m²</div>' +
      escapeHtml(verdict) +
      '<p id="dealScenario">' +
      escapeHtml(market) +
      ' · 2026–2036 · ' +
      escapeHtml(projection) +
      '</p>' +
      (growth === null ? '' : '<p id="dealBasis">' + escapeHtml(basis) + '</p>') +
      renderDealCashFlows(flows, result.costs) +
      '</div>';
  }

  // A brief is an explicit area choice even if the map selection hasn't
  // changed. Opening the tool from the navigation keeps the manual draft.
  function selectBriefZone(zoneId) {
    if (zoneId === dealDraft.zoneId) return;
    selectDealZone(zoneId);
    clearListing();
  }

  function clearListing() {
    costsByZone.delete(dealDraft.zoneId);
    Object.assign(dealDraft, { price: '', area: '', value: '', unit: 'm2', costs: {}, checked: false });
    $('accordion-deal-body').innerHTML = renderDealChecker();
    wireDealChecker();
  }

  function wireDealChecker() {
    localizeDecimals($('accordion-deal-body'), state.lang);
    syncAreaFields();
    $('dealReset').addEventListener('click', () => {
      clearListing();
      $('dealPrice').focus();
    });
    $('dealUnit').addEventListener('change', editDeal);
    $('dealUseMap').addEventListener('click', () => {
      if (!state.selectedZone) return;
      const area = $('dealZone');
      area.value = state.selectedZone.id;
      area.dispatchEvent(new Event('change', { bubbles: true }));
      area.focus({ preventScroll: true });
    });
    $('dealZone')?.addEventListener('change', editDeal);
    $('dealPrice')?.addEventListener('input', editDeal);
    $('dealArea')?.addEventListener('input', editDeal);
    $('dealValue')?.addEventListener('input', editDeal);
    $('dealCosts')?.addEventListener('input', editDeal);
    $('dealCheck')?.addEventListener('click', checkDeal);
    updateCostSummary(true);
    renderDealReferences();
    if (dealDraft.checked) checkDeal();
  }

  return { renderDealChecker, wireDealChecker, selectBriefZone };
}
