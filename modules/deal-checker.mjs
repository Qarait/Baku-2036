import { $, escapeHtml } from './format.mjs';
import { DEAL_COST_FIELDS, compareSample, evaluateDeal } from './valuation.mjs';
import { scenarioGrowth } from './simulation.mjs';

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
    const field = $('dealArea');
    if (!field.validity.valid) return NaN;
    return field.valueAsNumber * (dealDraft.unit === 'sot' ? 100 : 1);
  }

  function convertArea(unit) {
    if (unit === dealDraft.unit) return;
    if (dealDraft.area) {
      const converted = Number(dealDraft.area) * (unit === 'sot' ? 0.01 : 100);
      dealDraft.area = Number.isFinite(converted) ? String(Number(converted.toPrecision(15))) : '';
    }
    dealDraft.unit = unit;
  }

  function syncAreaFields() {
    const land = state.zones.find(zone => zone.id === dealDraft.zoneId)?.kind === 'land';
    const sot = dealDraft.unit === 'sot';
    const turkish = state.lang === 'tr';
    const { labels = {}, ui = {} } = atlasCopy();
    const area = $('dealArea');
    $('dealUnitGroup').hidden = !land;
    $('dealUnit').value = dealDraft.unit;
    area.min = sot ? '0.01' : '1';
    area.value = dealDraft.area;
    area.placeholder = sot ? '0.4' : labels.sizeExample || '70';
    $('dealSizeLabel').textContent = sot ? (turkish ? 'Alan (sot)' : 'Size (sot)') : labels.size || ui.dArea || 'Size (m²)';
    $('dealAreaHint').hidden = !land;
    if (land) area.setAttribute('aria-describedby', 'dealAreaHint');
    else area.removeAttribute('aria-describedby');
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

  function updateCostSummary() {
    const active = [];
    for (const { key, max } of DEAL_COST_FIELDS) {
      const input = $('deal' + key);
      if (!input.validity.valid || !input.valueAsNumber) continue;
      const name = input.labels[0].textContent.replace(/ \(.+\)$/, '');
      const amount = max ? input.value + '%' : formatUnitPrice(input.valueAsNumber);
      active.push(name + ' ' + amount);
    }
    $('dealCostSummary').textContent = active.join(' · ');
    $('dealCostSummary').hidden = !active.length;
  }

  function renderDealCosts() {
    const turkish = state.lang === 'tr';
    const summary = turkish ? 'Kira, giderler ve enflasyon (isteğe bağlı)' : 'Rent, costs and inflation (optional)';
    const note = turkish
      ? '2026’da peşin alım varsayılır. Boş alanlar sıfır sayılır. Brüt kira, alım fiyatı üzerinden hesaplanır. Kira ve yıllık giderler USD olarak sabit kalır. Satış masrafları, indirimli satış fiyatı üzerinden hesaplanır.'
      : 'Assume a cash purchase in 2026. Blank fields count as zero. Gross rent is based on the purchase price. Rent and annual costs stay flat in USD. Selling fees apply after the quick-sale discount.';
    const labels = {
      Inflation: ['Annual USD inflation (%)', 'Yıllık USD enflasyonu (%)'],
      Yield: ['Gross annual rental yield (%)', 'Yıllık brüt kira getirisi (%)'],
      Vacancy: ['Vacancy (%)', 'Boş kalma oranı (%)'],
      Maintenance: ['Annual maintenance ($)', 'Yıllık bakım ($)'],
      Taxes: ['Annual property tax ($)', 'Yıllık emlak vergisi ($)'],
      Renovation: ['One-time renovation ($)', 'Tek seferlik tadilat ($)'],
      PurchaseCosts: ['Purchase fees ($)', 'Alım masrafları ($)'],
      Discount: ['Quick-sale discount (%)', 'Hızlı satış indirimi (%)'],
      SellingCosts: ['Selling fees (%)', 'Satış masrafları (%)']
    };
    const fields = DEAL_COST_FIELDS.map(
      ({ key, max }) =>
        '<label>' +
        labels[key][turkish ? 1 : 0] +
        '<input id="deal' +
        key +
        '" data-cost="' +
        key +
        '" type="number" inputmode="decimal" step="any" min="0"' +
        (max ? ' max="' + max + '"' : '') +
        ' value="' +
        escapeHtml(dealDraft.costs[key] ?? '0') +
        '"></label>'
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
    const turkish = state.lang === 'tr';
    const rows = [
      ['Upfront', 'Initial outlay in 2026', '2026 başlangıç maliyeti', flows.upfront],
      [
        'AnnualCash',
        'Annual rent after vacancy and costs',
        'Boş kalma ve giderler sonrası yıllık kira',
        flows.annualCash
      ],
      ['Sale', 'Nominal sale estimate in 2036', '2036 tahmini nominal satış fiyatı', flows.sale],
      ['NetSale', 'Net sale proceeds', 'Net satış geliri', flows.netSale],
      ['NetProfit', 'Net cash profit or loss', 'Net nakit kâr veya zarar', flows.netProfit],
      [
        'RealProfit',
        'Inflation-adjusted profit or loss (2026 USD)',
        'Enflasyondan arındırılmış kâr veya zarar (2026 USD)',
        flows.realProfit
      ]
    ]
      .filter(([, , , value]) => value !== undefined)
      .map(([key, en, tr, value]) => {
        const amount = Math.round(Math.abs(value));
        const sign = value < 0 && amount ? '-' : '';
        return (
          '<div><dt>' +
          (turkish ? tr : en) +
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
      ? turkish
        ? 'Kira, gider, satış indirimi ve enflasyon sıfır varsayıldı.'
        : 'This assumes zero rent, costs, sale discount and inflation.'
      : turkish
        ? '2027–2036 arasındaki her yıl sonu nakit akışı ve 2036 net satış geliri enflasyona göre 2026 dolarına çevrilir. Başlangıç maliyeti düşülür.'
        : 'The inflation adjustment converts each year-end cash flow from 2027 to 2036 and the net sale proceeds into 2026 dollars, then subtracts the initial outlay.';
    return '<dl class="deal-cashflows">' + rows + '</dl><p>' + note + '</p>';
  }

  function dealZonePrompt() {
    return state.lang === 'tr' ? 'Bir bölge seçin' : 'Choose an area';
  }

  // A buyer's examples live in memory for this page only. Asking and sale
  // prices are separate samples, even when they describe the same zone.
  const samples = new Map();

  function renderDealReferences() {
    const zone = state.zones.find(item => item.id === $('dealZone').value);
    const reference = $('dealReference');
    const comparison = $('buyerComparison');
    const turkish = state.lang === 'tr';
    reference.hidden = !zone;
    comparison.hidden = !zone || !['apt', 'land'].includes(zone.kind);
    reference.innerHTML = zone
      ? '<strong>' +
        escapeHtml(atlasCopy().labels.currentPrice) +
        ' · ' +
        escapeHtml(marketRange(zone)) +
        '</strong> · ' +
        escapeHtml(comparisonPropertyType(zone)) +
        marketContext()
      : '';
    comparison.innerHTML = '';
    if (comparison.hidden) return;

    if (!samples.has(zone.id)) samples.set(zone.id, { basis: 'asking', asking: {}, sale: {} });
    const group = samples.get(zone.id);
    const sample = group[group.basis];
    const basis = turkish ? ['İlan fiyatları', 'Gerçekleşen satışlar'] : ['Asking prices', 'Completed sales'];
    const help = turkish
      ? 'Aynı ay, konum ve türden 3–6 benzer mülk seçin. Her birini yalnızca bir kez girin. Net ve brüt alanları karıştırmayın.'
      : 'Use 3–6 similar properties from the same month, area and property type. Count each once and use a consistent floor or land area measure.';
    const privacy = turkish
      ? 'Bu bilgiler yalnızca bu sekmede kalır. Sayfa yenilenince silinir.'
      : 'These examples stay in this tab and clear on reload.';
    const fields = Array.from(
      { length: 6 },
      (_, i) =>
        '<label>' +
        (turkish ? 'Mülk ' : 'Property ') +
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
      (turkish ? 'Kendi emsallerinizi karşılaştırın' : 'Compare your own examples') +
      '</h3>' +
      '<p><strong>' +
      escapeHtml(turkish ? zone.nameTr : zone.nameEn) +
      ' · ' +
      escapeHtml(comparisonPropertyType(zone)) +
      '</strong></p><p>' +
      help +
      '</p>' +
      '<div class="sample-controls"><label>' +
      (turkish ? 'Fiyat türü' : 'Price type') +
      '<select id="sampleBasis"><option value="asking">' +
      basis[0] +
      '</option><option value="sale">' +
      basis[1] +
      '</option></select></label>' +
      '<label>' +
      (turkish ? 'Fiyat ayı' : 'Price month') +
      '<input type="month" id="sampleMonth" max="' +
      month +
      '" placeholder="YYYY-MM" autocomplete="off" value="' +
      escapeHtml(sample.month || '') +
      '"></label></div>' +
      '<fieldset><legend>' +
      (turkish ? 'Birim fiyatlar' : 'Unit prices') +
      ' (USD / m²)</legend><div class="sample-grid">' +
      fields +
      '</div></fieldset>' +
      '<div id="sampleSummary" role="status"></div><p>' +
      privacy +
      '</p>';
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
        sample[input.dataset.unitPrice] = input.value;
        updateSampleSummary();
      })
    );
    updateSampleSummary();
  }

  function updateSampleSummary() {
    const summary = $('sampleSummary');
    if (!summary) return;
    const turkish = state.lang === 'tr';
    const month = $('sampleMonth');
    const inputs = Array.from($('buyerComparison').querySelectorAll('[data-unit-price]'));
    const prices = inputs
      .filter(input => input.value !== '' || !input.validity.valid)
      .map(input => (input.validity.valid ? input.valueAsNumber : NaN));
    const sample = compareSample({
      prices,
      month: month.validity.valid ? month.value : '',
      maxMonth: month.max,
      price: $('dealPrice').valueAsNumber,
      area: squareMetres()
    });
    if (sample.error === 'price') {
      summary.textContent = turkish
        ? 'Pozitif USD tutarlarını en fazla iki ondalık basamakla girin.'
        : 'Use positive USD prices with up to two decimal places.';
      return;
    }
    if (sample.error === 'count') {
      summary.textContent = turkish
        ? 'Medyan için en az 3 fiyat girin.'
        : 'Enter at least 3 prices for a sample median.';
      return;
    }
    if (sample.error === 'month') {
      summary.textContent = turkish
        ? 'Bu ayı veya geçmiş bir ayı seçin (YYYY-MM).'
        : 'Select this month or a past month (YYYY-MM).';
      return;
    }
    const basis = $('sampleBasis').selectedOptions[0].textContent;
    const context = [basis, month.value, sample.count + (turkish ? ' emsal' : ' examples')].join(' · ');
    const range = formatUnitPrice(sample.min) + '–' + formatUnitPrice(sample.max) + ' / m²';
    const difference = sample.differencePct === null ? null : formatScenarioPercent(sample.differencePct, true);
    const note = turkish
      ? 'Bu küçük örneklem bölgeyi temsil etmeyebilir.'
      : 'This small sample may not represent the area.';
    summary.innerHTML =
      '<span>' +
      escapeHtml(context) +
      '</span><strong>' +
      (turkish ? 'Medyan ' : 'Median ') +
      formatUnitPrice(sample.median) +
      ' / m²</strong><span>' +
      range +
      '</span>' +
      (difference
        ? '<b>' + (turkish ? 'İlanınızın medyandan farkı ' : 'Your asking price vs. median ') + difference + '</b>'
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
            escapeHtml(state.lang === 'tr' ? zone.nameTr : zone.nameEn) +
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
      '<div id="dealUnitGroup" hidden><label>' + (state.lang === 'tr' ? 'Birim' : 'Unit') +
      '<select id="dealUnit"><option value="m2">m²</option><option value="sot">sot</option></select>' +
      '</label></div></div>' +
      '<p id="dealAreaHint" hidden>' + (state.lang === 'tr' ? 'Yalnızca arsa' : 'Land only') +
      ' · 1 sot = 100 m²</p><p id="dealSizeNotice" role="status" hidden></p>' +
      '<label>' +
      (state.lang === 'tr' ? 'Bağımsız 2026 değer tahmini (toplam USD)' : 'Independent 2026 value (total USD)') +
      '<input id="dealValue" type="number" min="0.01" step="any" inputmode="decimal" aria-describedby="dealValueHint" value="' +
      escapeHtml(dealDraft.value) +
      '"></label><p id="dealValueHint">' +
      (state.lang === 'tr'
        ? 'Satış tahmini bu değeri kullanır. Boş bırakırsanız ilan fiyatı kullanılır. Fiyat aralığın üzerindeyse ayrı bir değer gerekir.'
        : 'Resale uses this value. Leave blank to use the asking price. Above the illustrative range, enter a separate value for resale and profit.') +
      '</p>' +
      renderDealCosts() +
      '<div class="tool-actions"><button type="button" class="primary-action" id="dealCheck">' +
      escapeHtml(labels.check || ui.dGo || 'Check it') +
      '</button><button type="button" class="secondary-action" id="dealReset">' +
      (state.lang === 'tr' ? 'Yeni ilan' : 'New listing') + '</button></div>' +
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
    if (key) dealDraft.costs[key] = event.target.value;
    const notice = $('dealSizeNotice');
    if (event.target.id === 'dealArea' && dealDraft.value && dealDraft.area &&
        Number(dealDraft.area) !== event.target.valueAsNumber) {
      $('dealValue').value = '';
      notice.textContent = state.lang === 'tr'
        ? 'Alan değiştiği için önceki değer tahmini temizlendi. Kira ve giderleri kontrol edin.'
        : 'The size changed, so we cleared the previous valuation. Check rent and costs for this listing.';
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
      for (const field of DEAL_COST_FIELDS) $('deal' + field.key).value = dealDraft.costs[field.key] ?? '0';
    }
    if (key || event.target.id === 'dealZone') updateCostSummary();
    dealDraft.price = $('dealPrice').value;
    dealDraft.area = $('dealArea').value;
    dealDraft.value = $('dealValue').value;
    dealDraft.checked = false;
    $('dealResult').textContent = '';
    if (event.target.id === 'dealZone') renderDealReferences();
    else updateSampleSummary();
  }

  function checkDeal() {
    const output = $('dealResult');
    const zone = state.zones.find(item => item.id === $('dealZone')?.value);
    const price = Number($('dealPrice')?.value);
    const area = squareMetres();
    const ui = atlasCopy().ui || {};
    if (!output) return;
    if (zone && $('dealArea').validity.rangeUnderflow) {
      const message = state.lang === 'tr'
        ? 'En az 1 m² girin.'
        : 'Enter at least 1 m².';
      output.innerHTML = '<p class="inline-warning">' + message +
        (zone.kind === 'land' ? ' 1 m² = 0.01 sot.' : '') + '</p>';
      $('dealArea').focus();
      return;
    }
    const costs = {};
    for (const { key } of DEAL_COST_FIELDS) {
      const field = $('deal' + key);
      costs[key] = field.validity.valid ? Number(field.value) : NaN;
    }
    const growth = zone ? scenarioGrowth(zone, state.scenarios) : null;
    const field = $('dealValue');
    const startingValue = !field.validity.valid ? NaN : field.value === '' ? null : field.valueAsNumber;
    const result = zone && evaluateDeal({ price, area, growth, range: zone.med, costs, startingValue });
    if (!zone || result.error === 'input') {
      const message = zone ? ui.dNeed || 'Please fill in the price and the size.' : dealZonePrompt();
      output.innerHTML = '<p class="inline-warning">' + escapeHtml(message) + '</p>';
      return;
    }
    if (result.error === 'startingValue') {
      field.focus();
      const warning =
        state.lang === 'tr' ? 'Geçerli bir pozitif değer girin.' : 'Enter a valid positive starting value.';
      output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
      return;
    }
    if (result.error === 'cost') {
      $('dealCosts').open = true;
      $('deal' + result.field).focus();
      const warning =
        state.lang === 'tr'
          ? 'Yüzdeler 0 ile 100 arasında olmalı. Giderler negatif olamaz.'
          : 'Use percentages from 0 to 100 and nonnegative dollar amounts.';
      output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
      return;
    }
    if (result.error === 'overflow') {
      const warning =
        state.lang === 'tr'
          ? 'Bu tutarlar hesaplama için çok büyük.'
          : 'These amounts are too large to calculate reliably.';
      output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
      return;
    }
    dealDraft.checked = true;
    const { perM2, flows } = result;
    const verdict = { below: ui.dGood, within: ui.dFair, above: ui.dHigh }[result.verdict] ?? marketRange(zone);
    const market = scenarioOptionLabel(ui, 'market', state.scenarios.market);
    const turkish = state.lang === 'tr';
    const basis = result.needsValue
      ? turkish
        ? 'İlan fiyatı aralığın üzerinde. Satış ve kâr tahmini için bağımsız bir 2026 değeri girin.'
        : 'The asking price is above the range. Enter an independent 2026 value to estimate resale and profit.'
      : startingValue !== null
        ? (turkish ? 'Satış hesabında kullanılan bağımsız değer ' : 'Resale uses your independent value of ') +
          formatUnitPrice(startingValue) +
          '.'
        : turkish
          ? 'Satış hesabında ilan fiyatının 2026 değerine eşit olduğu varsayılır.'
          : 'Resale assumes the asking price equals the 2026 market value.';
    const projection =
      growth === null
        ? format.noGrowthLabel(zone) + '. ' + format.noGrowthNote(zone)
        : formatScenarioPercent(growth, true) + ' USD';
    output.innerHTML =
      '<div class="year-story"><strong>' +
      escapeHtml(formatUnitPrice(perM2) + ' / m²') +
      '</strong>' +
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
    syncAreaFields();
    $('dealReset').addEventListener('click', () => {
      clearListing();
      $('dealPrice').focus();
    });
    $('dealUnit').addEventListener('change', editDeal);
    $('dealZone')?.addEventListener('change', editDeal);
    $('dealPrice')?.addEventListener('input', editDeal);
    $('dealArea')?.addEventListener('input', editDeal);
    $('dealValue')?.addEventListener('input', editDeal);
    $('dealCosts')?.addEventListener('input', editDeal);
    $('dealCheck')?.addEventListener('click', checkDeal);
    updateCostSummary();
    renderDealReferences();
    if (dealDraft.checked) checkDeal();
  }

  return { renderDealChecker, wireDealChecker, selectBriefZone };
}
