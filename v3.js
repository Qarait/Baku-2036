(function () {
  'use strict';

  const CENTRE = [49.841, 40.373];
  // Match unmarked points only within the innermost distance ring.
  const NEARBY_ZONE_KM = 2;
  const AIRPORT = [50.046, 40.467];
  const PMTILES_URL = 'pmtiles://assets/baku-absheron.pmtiles';
  const COLORS = { hot: '#bd5b2d', frontier: '#137b66', established: '#2e6b9e' };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SCENARIO_ANIMATION_DURATION = 420;
  const fixedLanguage = window.__BakuFixedLanguage === 'tr' || window.__BakuFixedLanguage === 'en' ? window.__BakuFixedLanguage : null;

  const copy = {
    en: {
      title: 'Understand Baku property',
      subtitle: 'Explore what could change in Baku and test both gains and losses.',
      search: 'Search a place\u2026',
      searchLabel: 'Search Baku and Absheron places', showMe: '\u25b6 Show me (1 minute)',
      year: 'Map year',
      dataChecked: 'Map checked', projectStatus: 'Projects checked', scenarioBaseline: 'Scenario baseline', pricesUndated: 'Prices undated',
      skip: 'Skip map', layers: 'Layers',
      rayons: 'District borders', areas: 'Investment spots', metro: 'Metro', heat: 'Price changes by area',
      rayonBoundary: 'District borders', approxArea: 'Investment spots', metroLegend: 'Mapped stations · Baku 2036 scenario routes (dashed until their scenario year)', evidenceLegend: 'How sure is this?', builtLegend: 'Already built', contractedLegend: 'Being built now', programmedLegend: 'Government plan', privateLegend: 'Company promise',
      kicker: 'SELECTED PLACE',
      emptyTitle: 'Tap a circle to see what’s coming',
      emptyIntro: 'Or tap anywhere to find out where you are.',
      guidanceChooseLabel: 'Start here', guidanceChooseText: 'Search for a place or tap the map.',
      guidanceSelectedLabel: 'Next', guidanceSelectedText: 'Review the evidence and main risk before comparing this place.',
      administrative: 'District', investment: 'Investment spot', nearestMetro: 'Nearest metro (straight line)', centralBaku: 'Central Baku', airport: 'Airport', coordinates: 'Coordinates',
      outsideCoverage: 'No investment spot within ' + NEARBY_ZONE_KM + ' km. Select a map circle to see its prices and risks.',
      unknownDistrict: 'District unavailable',
      noRayon: 'That’s the sea', noZone: 'No nearby spot', noMetro: 'No station nearby',
      rayonNote: 'District borders show official administrative geography. Investment spots are approximate, not property boundaries.',
      clear: 'Clear', closeDetails: 'Close', collapseDetails: 'Hide details', hidePanel: 'Hide panel', showPanel: 'Show panel', showDetails: 'Review evidence and risk', showDetailsFor: 'Review evidence and risk for', locationDetails: 'Location details', loading: 'Loading map data\u2026', mapVisible: 'Map is visible; loading details\u2026', ready: 'Click a location to identify its geography', error: 'We couldn\u2019t load the map data. Please refresh and try again.', validation: 'We couldn\u2019t validate the map data. Please refresh and try again.', retry: 'Retry', searchEmpty: 'No local place matched that search.'
    },
    tr: {
      title: 'Bakü gayrimenkulünü anlayın',
      subtitle: 'Bakü’de nelerin değişebileceğini inceleyin, kazanç ve kayıp senaryolarını deneyin.',
      search: 'Bir yer aray\u0131n\u2026',
      searchLabel: 'Bak\u00fc ve Ab\u015feron yerlerini aray\u0131n', showMe: '\u25b6 Göster (1 dakika)',
      year: 'Harita yılı',
      dataChecked: 'Harita kontrolü', projectStatus: 'Proje kontrolü', scenarioBaseline: 'Senaryo başlangıcı', pricesUndated: 'Fiyat tarihi bilinmiyor',
      skip: 'Haritay\u0131 ge\u00e7', layers: 'Katmanlar',
      rayons: 'İlçe sınırları', areas: 'Yatırım noktaları', metro: 'Metro', heat: 'Bölgelere göre fiyat değişimi',
      rayonBoundary: 'İlçe sınırları', approxArea: 'Yatırım noktaları', metroLegend: 'Haritalanan istasyonlar · Bakü 2036 senaryo hatları (senaryo yılına kadar kesik)', evidenceLegend: 'Ne kadar emin olabiliriz?', builtLegend: 'Zaten yapıldı', contractedLegend: 'Şimdi yapılıyor', programmedLegend: 'Devlet planı', privateLegend: 'Şirket sözü',
      kicker: 'SE\u00c7\u0130LEN YER',
      emptyTitle: 'Bir daireye dokunarak ne olacağını görün',
      emptyIntro: 'Ya da nerede olduğunuzu öğrenmek için haritada herhangi bir yere dokunun.',
      guidanceChooseLabel: 'Buradan başlayın', guidanceChooseText: 'Bir yer arayın veya haritaya dokunun.',
      guidanceSelectedLabel: 'Sıradaki adım', guidanceSelectedText: 'Bu yeri karşılaştırmadan önce kanıtları ve ana riski inceleyin.',
      administrative: 'İlçe', investment: 'Yatırım noktası', nearestMetro: 'En yakın metro (kuş uçuşu)', centralBaku: 'Bakü merkezi', airport: 'Havalimanı', coordinates: 'Koordinatlar',
      outsideCoverage: NEARBY_ZONE_KM + ' km içinde yatırım noktası yok. Fiyatları ve riskleri görmek için haritada bir daire seçin.',
      unknownDistrict: 'İlçe bilgisi yok',
      noRayon: 'Burası deniz', noZone: 'Yakında yatırım noktası yok', noMetro: 'Yakında istasyon yok',
      rayonNote: 'İlçe sınırları resmi idari coğrafyayı gösterir. Yatırım noktaları yaklaşık alanlardır; mülk sınırı değildir.',
      clear: 'Temizle', closeDetails: 'Kapat', collapseDetails: 'Ayrıntıları gizle', hidePanel: 'Paneli gizle', showPanel: 'Paneli göster', showDetails: 'Kanıt ve riski incele', showDetailsFor: 'Kanıt ve riski incele:', locationDetails: 'Konum ayrıntıları', loading: 'Harita verileri y\u00fckleniyor\u2026', mapVisible: 'Harita görünür; ayrıntılar yükleniyor\u2026', ready: 'Co\u011frafyay\u0131 tan\u0131mlamak i\u00e7in bir yere t\u0131klay\u0131n', error: 'Harita verilerini y\u00fckleyemedik. L\u00fctfen sayfay\u0131 yenileyin ve tekrar deneyin.', validation: 'Harita verilerini do\u011frulayamad\u0131k. L\u00fctfen sayfay\u0131 yenileyin ve tekrar deneyin.', retry: 'Yeniden deneyin', searchEmpty: 'Yerel gazetteer e\u015fle\u015fme bulamad\u0131.'
    }
  };
  const zones = [];

  function zoneValidationError(message) {
    const error = new Error('Zone data validation failed: ' + message);
    error.code = 'zone-data-validation';
    return error;
  }

  function validateScenarioFactors(atlasZones) {
    const evidenceIds = new Set();
    atlasZones.forEach((zone, zoneIndex) => {
      if (!Array.isArray(zone.evidence) || !zone.evidence.length) throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' has no evidence');
      zone.evidence.forEach((evidence, evidenceIndex) => {
        const evidenceId = typeof evidence?.id === 'string' ? evidence.id.trim() : '';
        if (!evidenceId) throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' evidence ' + evidenceIndex + ' has a missing id');
        if (evidenceIds.has(evidenceId)) throw zoneValidationError('duplicate evidence id ' + evidenceId);
        evidenceIds.add(evidenceId);
      });
    });
    const allowedRoles = new Set(['support', 'risk', 'dependency', 'unknown']);
    atlasZones.forEach((zone, zoneIndex) => {
      if (!Array.isArray(zone.scenarioFactors) || !zone.scenarioFactors.length) throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' has no scenarioFactors');
      const factorIds = new Set();
      zone.scenarioFactors.forEach((factor, factorIndex) => {
        const factorId = typeof factor?.id === 'string' ? factor.id.trim() : '';
        if (!factorId) throw zoneValidationError('zone ' + (zone.id || zoneIndex) + ' factor ' + factorIndex + ' has a missing id');
        if (factorIds.has(factorId)) throw zoneValidationError('zone ' + zone.id + ' has duplicate factor id ' + factorId);
        factorIds.add(factorId);
        if (!allowedRoles.has(factor.role)) throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has invalid role ' + factor.role);
        if (!Array.isArray(factor.evidenceIds) || !factor.evidenceIds.length) throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has no evidenceIds');
        factor.evidenceIds.forEach(evidenceId => {
          if (typeof evidenceId !== 'string' || !evidenceIds.has(evidenceId.trim())) throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' references unknown evidence ' + evidenceId);
        });
        if (typeof factor.en !== 'string' || !factor.en.trim()) throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has no English statement');
        if (typeof factor.tr !== 'string' || !factor.tr.trim()) throw zoneValidationError('zone ' + zone.id + ' factor ' + factorId + ' has no Turkish statement');
      });
    });
  }

  // These are editorial USD/m² bounds. Missing prices should disable only the
  // affected comparisons, leaving the map and the buyer's own inputs usable.
  function validPrice(value) {
    return Number.isFinite(value) && value > 0 && value <= Number.MAX_SAFE_INTEGER;
  }

  function zonePriceRange(zone) {
    const bounds = zone.med;
    if (!['apt', 'land'].includes(zone.kind) || !Array.isArray(bounds) ||
        bounds.length !== 2 || !bounds.every(validPrice) || bounds[0] > bounds[1]) return null;
    return bounds;
  }

  function hydrateZones(atlasZones) {
    if (!Array.isArray(atlasZones)) throw zoneValidationError('expected an array');
    if (!atlasZones.length) throw zoneValidationError('expected at least 1 zone; received 0');
    validateScenarioFactors(atlasZones);
    const ids = new Set();
    const hydrated = atlasZones.map((zone, index) => {
      const id = typeof zone?.id === 'string' ? zone.id.trim() : '';
      if (!id) throw zoneValidationError('zone ' + index + ' has a missing id');
      if (ids.has(id)) throw zoneValidationError('duplicate id ' + id);
      ids.add(id);
      const coords = zone.coords;
      if (!Array.isArray(coords) || coords.length < 2 || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) throw zoneValidationError('zone ' + id + ' has invalid coordinates');
      if (!Number.isFinite(zone.growthPct)) throw zoneValidationError('zone ' + id + ' has invalid growthPct');
      return {
        ...zone,
        id,
        med: zonePriceRange(zone),
        mint: validPrice(zone.mint) ? zone.mint : null,
        tier: zone.tier === 'est' ? 'established' : (zone.tier === 'fr' ? 'frontier' : zone.tier),
        coords: [coords[0], coords[1]],
        radius: Number(zone.radius) || 10
      };
    });
    zones.length = 0;
    zones.push(...hydrated);
  }

  function dataValidationError(dataset, message) {
    const error = new Error(dataset + ' data validation failed: ' + message);
    error.code = 'data-validation';
    return error;
  }

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function validateCoordinatePair(coords, dataset, label) {
    if (!Array.isArray(coords) || coords.length < 2 || typeof coords[0] !== 'number' || !Number.isFinite(coords[0]) || coords[0] < -180 || coords[0] > 180 || typeof coords[1] !== 'number' || !Number.isFinite(coords[1]) || coords[1] < -90 || coords[1] > 90) {
      throw dataValidationError(dataset, label + ' has invalid coordinates');
    }
  }

  function validateLineCoordinates(coords, dataset, label) {
    if (!Array.isArray(coords) || coords.length < 2) throw dataValidationError(dataset, label + ' needs at least 2 coordinate pairs');
    coords.forEach((pair, index) => validateCoordinatePair(pair, dataset, label + '[' + index + ']'));
  }

  function validateRing(ring, dataset, label) {
    if (!Array.isArray(ring) || ring.length < 4) throw dataValidationError(dataset, label + ' needs at least 4 coordinates');
    ring.forEach((pair, index) => validateCoordinatePair(pair, dataset, label + '[' + index + ']'));
    const first = ring[0]; const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) throw dataValidationError(dataset, label + ' must be closed');
  }

  function validatePolygonCoordinates(coordinates, dataset, label) {
    if (!Array.isArray(coordinates) || !coordinates.length) throw dataValidationError(dataset, label + ' needs at least 1 ring');
    coordinates.forEach((ring, index) => validateRing(ring, dataset, label + '[' + index + ']'));
  }

  function validateAdminData(admin) {
    const dataset = 'Administrative';
    if (!isObject(admin) || admin.type !== 'FeatureCollection' || !Array.isArray(admin.features) || !admin.features.length) throw dataValidationError(dataset, 'expected a non-empty FeatureCollection');
    admin.features.forEach((feature, index) => {
      if (!isObject(feature) || feature.type !== 'Feature' || !isObject(feature.properties) || typeof feature.properties.nameEn !== 'string' || !feature.properties.nameEn.trim()) throw dataValidationError(dataset, 'feature ' + index + ' has invalid properties');
      const geometry = feature.geometry;
      if (!isObject(geometry) || !['Polygon', 'MultiPolygon'].includes(geometry.type) || !Array.isArray(geometry.coordinates) || !geometry.coordinates.length) throw dataValidationError(dataset, 'feature ' + index + ' has invalid geometry');
      if (geometry.type === 'Polygon') validatePolygonCoordinates(geometry.coordinates, dataset, 'feature ' + index + '.coordinates');
      else geometry.coordinates.forEach((polygon, polygonIndex) => validatePolygonCoordinates(polygon, dataset, 'feature ' + index + '.coordinates[' + polygonIndex + ']'));
    });
  }

  function validateIdentifiedRecords(records, dataset, label, validator) {
    if (!Array.isArray(records) || !records.length) throw dataValidationError(dataset, 'expected a non-empty ' + label + ' array');
    const ids = new Set();
    records.forEach((record, index) => {
      if (!isObject(record) || typeof record.id !== 'string' || !record.id.trim()) throw dataValidationError(dataset, label + ' ' + index + ' has a missing id');
      if (ids.has(record.id)) throw dataValidationError(dataset, 'duplicate ' + label + ' id ' + record.id);
      ids.add(record.id);
      validator(record, index);
    });
  }

  function validateMetroData(metro) {
    const dataset = 'Metro';
    if (!isObject(metro)) throw dataValidationError(dataset, 'expected an object');
    validateIdentifiedRecords(metro.lines, dataset, 'line', (line, index) => {
      if (typeof line.line !== 'string' || typeof line.color !== 'string' || !['built', 'planned'].includes(line.status) || !Number.isInteger(line.builtYear)) throw dataValidationError(dataset, 'line ' + index + ' has invalid metadata');
      validateLineCoordinates(line.coordinates, dataset, 'line ' + index + '.coordinates');
    });
    validateIdentifiedRecords(metro.stations, dataset, 'station', (station, index) => {
      if (typeof station.nameEn !== 'string' || typeof station.nameTr !== 'string' || typeof station.line !== 'string' || typeof station.color !== 'string' || typeof station.source !== 'string' || !['built', 'planned'].includes(station.status) || !Number.isInteger(station.builtYear)) throw dataValidationError(dataset, 'station ' + index + ' has invalid metadata');
      validateCoordinatePair(station.coords, dataset, 'station ' + index + '.coords');
    });
  }

  function validatePlacesData(places) {
    const dataset = 'Places';
    validateIdentifiedRecords(places, dataset, 'place', (place, index) => {
      if (typeof place.nameEn !== 'string' || typeof place.nameTr !== 'string' || typeof place.type !== 'string' || typeof place.source !== 'string') throw dataValidationError(dataset, 'place ' + index + ' has invalid metadata');
      validateCoordinatePair(place.coords, dataset, 'place ' + index + '.coords');
    });
  }

  function atlasCopy() {
    return state.data?.content?.[state.lang] || { ui: copy[state.lang], labels: {} };
  }

  function activePlannerProfile() {
    const profile = state.profile ? (atlasCopy().profiles || {})[state.profile] : null;
    return profile && Array.isArray(profile.zones) ? profile : null;
  }

  function plannerBudgetValue() {
    return state.plannerBudget == null ? 50000 : Number(state.plannerBudget) || 50000;
  }

  function plannerZones() {
    const profile = activePlannerProfile();
    return profile ? zones.filter(zone => profile.zones.includes(zone.id)) : zones;
  }

  function hasBudgetData(zone) {
    return zone.med !== null && zone.mint !== null;
  }

  function plannerReachableZones(budget) {
    return plannerZones().filter(zone => hasBudgetData(zone) && zone.mint <= budget);
  }

  function plannerOutOfReachZones(budget) {
    return plannerZones().filter(zone => hasBudgetData(zone) && zone.mint > budget);
  }

  function renderDataFreshness() {
    const host = $('dataFreshness');
    const meta = state.data?.content?.meta;
    if (!host || !meta?.checked) return;
    const dates = meta.checked[state.lang] || meta.checked.en;
    const u = tr();
    host.textContent = [u.dataChecked + ' ' + dates.data, u.projectStatus + ' ' + dates.projectStatus, u.scenarioBaseline + ' ' + dates.scenarioBaseline, u.pricesUndated].join(' · ');
    host.dataset.revision = meta.revision || '';
    host.hidden = false;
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
    const fallback = state.lang === 'tr' ? { operational: 'Zaten yapıldı', contracted: 'Şimdi yapılıyor', programmed: 'Devlet planı', 'private-plan': 'Şirket sözü', concept: 'Uzun vadeli fikir' } : { operational: 'Already built', contracted: 'Being built now', programmed: 'Government plan', 'private-plan': 'Company promise', concept: 'Long-range idea' };
    return fallback[status] || labels[status] || status;
  }

  function isCitywideMarketReport(zone, item) {
    return zone.scenarioFactors.some(factor => factor.id === 'market-context-only' && factor.evidenceIds.includes(item.id));
  }

  function renderEvidence(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.evidence) ? zone.evidence : [];
    const safeUrl = item => /^https?:\/\//i.test(String(item.url || '')) ? item.url : '#';
    const localized = item => state.lang === 'tr' ? (item.claimTr || item.claim) : item.claim;
    const localizedMeaning = item => state.lang === 'tr' ? (item.investmentMeaningTr || item.investmentMeaning) : item.investmentMeaning;
    const status = item => isCitywideMarketReport(zone, item)
      ? (state.lang === 'tr' ? 'Şehir geneli raporu' : 'Citywide report') + ' · ' + item.sourceDate
      : evidenceStatusLabel(item.status);
    const cards = items.map(item => '<article class="evidence-card evidence-' + escapeHtml(item.status) + '">' +
      '<div class="evidence-card-head"><span class="evidence-status">' + escapeHtml(status(item)) + '</span><span class="evidence-confidence">' + escapeHtml((labels.confidence || 'Confidence') + ': ' + (labels[item.confidence] || item.confidence)) + '</span></div>' +
      '<p class="evidence-claim">' + escapeHtml(localized(item)) + '</p>' +
      '<p class="evidence-meaning"><strong>' + escapeHtml(labels.investmentMeaning || 'What it may mean for property') + '</strong> ' + escapeHtml(localizedMeaning(item)) + '</p>' +
      '<div class="evidence-meta"><span>' + escapeHtml(item.source) + '</span><span>' + escapeHtml((labels.checked || 'Checked') + ' ' + item.checkedAt) + '</span><a href="' + escapeHtml(safeUrl(item)) + '" target="_blank" rel="noopener">' + escapeHtml(labels.readSource || 'Read source') + '</a></div>' +
      '</article>').join('');
    return '<div class="brief-section evidence-section"><div class="evidence-title-row"><h4>' + escapeHtml(tr().evidenceLegend || 'How sure is this?') + '</h4><span>' + escapeHtml(labels.evidenceHint || 'What is real, who says it, and what it may mean.') + '</span></div>' + cards + '</div>';
  }

  function renderScenarioFactors(zone) {
    const labels = atlasCopy().labels || {};
    const factors = Array.isArray(zone.scenarioFactors) ? zone.scenarioFactors : [];
    if (!factors.length) return '';
    const roleLabels = {
      support: labels.factorSupport || (state.lang === 'tr' ? 'Destek' : 'Support'),
      risk: labels.factorRisk || (state.lang === 'tr' ? 'Risk' : 'Risk'),
      dependency: labels.factorDependency || (state.lang === 'tr' ? 'Bağımlılık' : 'Dependency'),
      unknown: labels.factorUnknown || (state.lang === 'tr' ? 'Kanıt boşluğu' : 'Evidence gap')
    };
    const evidenceById = new Map(zones.flatMap(item => (Array.isArray(item.evidence) ? item.evidence : []).map(item => [item.id, item])));
    const cards = factors.map(factor => {
      const statement = state.lang === 'tr' ? (factor.tr || factor.en) : factor.en;
      const evidenceLinks = factor.evidenceIds.map(evidenceId => evidenceById.get(evidenceId)).filter(Boolean).map(evidence => {
        const url = /^https?:\/\//i.test(String(evidence.url || '')) ? evidence.url : '#';
        return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(evidence.source) + '</a>';
      }).join(' · ');
      return '<article class="factor-card factor-' + escapeHtml(factor.role) + '" data-factor-role="' + escapeHtml(factor.role) + '">' +
        '<div class="factor-card-head"><span class="factor-role">' + escapeHtml(roleLabels[factor.role] || factor.role) + '</span></div>' +
        '<p class="factor-statement">' + escapeHtml(statement) + '</p>' +
        '<div class="factor-evidence"><span>' + escapeHtml(labels.factorEvidence || (state.lang === 'tr' ? 'Kanıt' : 'Evidence')) + '</span> ' + evidenceLinks + '</div>' +
        '</article>';
    }).join('');
    return '<section id="factorLedger" class="brief-section factor-ledger" aria-labelledby="factorLedgerTitle"><div class="factor-ledger-title"><h4 id="factorLedgerTitle">' + escapeHtml(labels.factorLedger || (state.lang === 'tr' ? 'Bu senaryoyu ne destekler veya zayıflatır?' : 'What supports or weakens this scenario?')) + '</h4></div>' + cards + '</section>';
  }

  function localPlaceStatusLabel(status) {
    const labels = atlasCopy().labels || {};
    return status === 'open' ? (labels.localOpen || 'Open') : (labels.localBuilding || 'Being built');
  }

  function renderLocalPlaces(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.localPlaces) ? zone.localPlaces : [];
    if (!items.length) return '';
    const cards = items.map(item => '<article class="local-place-card local-place-' + escapeHtml(item.status) + '">' +
      '<div class="local-place-head"><strong>' + escapeHtml(state.lang === 'tr' ? item.nameTr : item.nameEn) + '</strong><span>' + escapeHtml(localPlaceStatusLabel(item.status)) + '</span></div>' +
      '<p>' + escapeHtml(state.lang === 'tr' ? item.tr : item.en) + '</p></article>').join('');
    return '<div class="brief-section local-places-section"><h4>' + escapeHtml(labels.localPlaces || 'New places nearby') + '</h4><div class="local-place-list">' + cards + '</div></div>';
  }

  function readLocalObject(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch (error) { return {}; }
  }

  function writeLocalObject(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) {}
  }

  function loadLocalState() {
    state.shortlist = readLocalObject('baku2036-v2-shortlist');
    state.shortlistAmounts = readLocalObject('baku2036-v2-shortlist-amounts');
  }

  function toggleShortlist(zoneId) {
    if (!zones.some(zone => zone.id === zoneId)) return;
    if (state.shortlist[zoneId]) delete state.shortlist[zoneId];
    else state.shortlist[zoneId] = true;
    writeLocalObject('baku2036-v2-shortlist', state.shortlist);
    if (state.selected?.zone?.zone?.id === zoneId) renderPanel();
    renderShortlist();
  }

  // Total change over the decade, before applying any price shocks.
  // Only the upside and guarded cases use the original editorial percentages.
  const MARKET_CASES = Object.freeze({
    guarded: growth => growth / 4,
    flat: () => 0,
    downturn: () => -20,
    crash: () => -40,
    upside: growth => growth
  });
  const SCENARIO_FIELDS = { market: 'scenarioMarket', oil: 'scenarioOil', infra: 'scenarioInfra', cur: 'scenarioCurrency' };
  const SCENARIO_DEFAULTS = Object.freeze({ market: 'guarded', oil: 'norm', infra: 'on', cur: 'stable' });
  const SCENARIO_MODIFIERS = Object.freeze({
    oil: Object.freeze({ norm: 1, bad: 0.8, good: 1.15 }),
    infra: Object.freeze({ on: 1, late: 0.72, cancelled: 0.60 }),
    cur: Object.freeze({ stable: 1, weak: 0.8 })
  });
  const SCENARIO_ROUNDING_INCREMENT = 0.1;

  function scenarioBaseGrowth(zone) {
    const growthPct = Number(zone?.growthPct);
    if (!Number.isFinite(growthPct)) throw new Error('Zone is missing numeric growthPct: ' + (zone?.id || 'unknown'));
    return growthPct;
  }

  function scenarioProjection(zone) {
    const growth = scenarioGrowth(zone);
    const original = state.scenarios.market === 'upside' && growth === scenarioBaseGrowth(zone);
    const qualifier = original ? (zone[state.lang] || zone.en).proj : '';
    return formatScenarioPercent(growth, true) + ' ' + (qualifier || (state.lang === 'tr' ? 'senaryo' : 'scenario'));
  }

  function scenarioOption(group, requested) {
    const options = group === 'market' ? MARKET_CASES : SCENARIO_MODIFIERS[group];
    return Object.hasOwn(options, requested) ? requested : SCENARIO_DEFAULTS[group];
  }

  function scenarioBreakdown(zone, scenarios = {}) {
    const baseGrowth = scenarioBaseGrowth(zone);
    const market = scenarioOption('market', scenarios.market);
    const startingGrowth = MARKET_CASES[market](baseGrowth);
    const modifiers = {};
    // A weaker currency affects the whole USD sale price, including principal.
    let terminalValue = 100 + startingGrowth;
    for (const [group, factors] of Object.entries(SCENARIO_MODIFIERS)) {
      const option = scenarioOption(group, scenarios[group]);
      const multiplier = factors[option];
      modifiers[group] = { option, multiplier };
      terminalValue *= multiplier;
    }
    const rawGrowth = terminalValue - 100;
    // Remove floating point noise at half-tenths and round ties away from zero.
    const tenths = Math.round(Math.abs(rawGrowth) / SCENARIO_ROUNDING_INCREMENT + 1e-9);
    const roundedGrowth = tenths ? Math.sign(rawGrowth) * tenths / 10 : 0;
    return { baseGrowth, startingGrowth, market, modifiers, rawGrowth, roundedGrowth, roundingIncrement: SCENARIO_ROUNDING_INCREMENT };
  }

  function scenarioGrowth(zone) {
    return scenarioBreakdown(zone, state.scenarios).roundedGrowth;
  }

  function scenarioNumber(value) {
    return Math.abs(value).toLocaleString(state.lang, { maximumFractionDigits: 1 });
  }

  function formatScenarioPercent(value, signed = false) {
    const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
    const number = scenarioNumber(value);
    return sign + (state.lang === 'tr' ? '%' + number : number + '%');
  }

  function formatScenarioDelta(value) {
    const labels = atlasCopy().labels || {};
    const unit = labels.scenarioPercentagePoints || (state.lang === 'tr' ? 'yüzde puan' : 'percentage points');
    const sign = value < 0 ? '−' : value > 0 ? '+' : '';
    return sign + scenarioNumber(value) + ' ' + unit;
  }

  function replaceScenarioTokens(template, tokens) {
    return Object.entries(tokens).reduce((text, [token, value]) => text.split('__' + token + '__').join(value), template);
  }

  function scenarioChangeExplanation(change) {
    if (!change) return '';
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const template = labels.scenarioChangeExplanation || (state.lang === 'tr'
      ? '__GROUP__ değeri __FROM__ seçeneğinden __TO__ seçeneğine değişti; örnek sonuç __DELTA__ oynadı. Başlangıç varsayımı ve kanıt defteri değişmedi.'
      : '__GROUP__ changed from __FROM__ to __TO__; the illustrative result moved __DELTA__. The baseline and evidence ledger are unchanged.');
    return replaceScenarioTokens(template, {
      GROUP: scenarioGroupLabel(ui, change.group),
      FROM: scenarioOptionLabel(ui, change.group, change.previousOption),
      TO: scenarioOptionLabel(ui, change.group, change.nextOption),
      DELTA: formatScenarioDelta(change.to - change.from)
    });
  }

  function animateScenarioResult(change) {
    if (state.scenarioAnimationFrame) cancelAnimationFrame(state.scenarioAnimationFrame);
    state.scenarioAnimationFrame = null;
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
      if (progress < 1 && result.isConnected) state.scenarioAnimationFrame = requestAnimationFrame(frame);
      else { state.scenarioAnimationFrame = null; finish(); }
    };
    state.scenarioAnimationFrame = requestAnimationFrame(frame);
  }


  const state = {
    lang: 'en', year: 2026, admin: true, investments: true, metro: true, heat: false,
    selected: null, data: null, map: null, mapReady: false, overlaysReady: false, ready: false, dataError: false, content: null, controlsInstalled: false, mapRuntimeTimer: null, drawerCollapsed: false, emptyPanelCollapsed: false, shortlist: {}, shortlistAmounts: {}, profile: null, plannerBudget: null, scenarios: { ...SCENARIO_DEFAULTS }, openAccordion: null, timeTimer: null, engaged: false, cityStory: { active: false, paused: false, index: 0, timer: null }, tourIndex: 0, tourStops: ['whitecity', 'mohammadi', 'bilgah', 'sumgayit', 'hovsan'], tourReturnFocusId: null, scenarioAnimation: null, scenarioAnimationFrame: null
  };

  const $ = id => document.getElementById(id);
  const tr = () => copy[state.lang];
  const mobileViewport = window.matchMedia('(max-width: 760px)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  const isMobileViewport = () => mobileViewport.matches;
  function renderNextAction() {
    const host = $('nextAction');
    if (!host) return;
    if (!state.ready) {
      host.hidden = true;
      return;
    }
    const ui = tr();
    const selected = Boolean(state.selected);
    host.hidden = false;
    host.dataset.state = selected ? 'selected' : 'choose';
    $('nextActionLabel').textContent = selected ? ui.guidanceSelectedLabel : ui.guidanceChooseLabel;
    $('nextActionText').textContent = !selected ? ui.guidanceChooseText :
      state.selected.zone ? ui.guidanceSelectedText : ui.outsideCoverage;
  }
  function setMapStatus(kind, message) {
    const host = $('mapStatus');
    if (!host) return;
    host.classList.toggle('error', kind === 'error');
    host.dataset.status = kind;
    $('showMe').disabled = kind !== 'ready';
    host.textContent = message;
    if (!$('searchResults').hidden) renderSearchResults($('placeSearch').value);
    if (kind === 'error') {
      const retry = document.createElement('button');
      retry.id = 'retryData'; retry.type = 'button'; retry.className = 'retry-data';
      retry.textContent = tr().retry || (state.lang === 'tr' ? 'Yeniden deneyin' : 'Retry');
      retry.addEventListener('click', boot);
      host.append(' ', retry);
    }
  }
  function reportMapFailure() {
    state.mapReady = false;
    state.overlaysReady = false;
    state.ready = false;
    finishCityStory();
    setMapStatus('error', tr().error);
  }
  const featureCollection = features => ({ type: 'FeatureCollection', features });
  const pointFeature = (coords, properties) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: coords }, properties: properties || {} });
  const lineFeature = (coords, properties) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: properties || {} });

  function distanceKm(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b[1] - a[1]) * rad;
    const dLon = (b[0] - a[0]) * rad;
    const lat1 = a[1] * rad;
    const lat2 = b[1] * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }

  function distanceRing(center, radiusKm, steps = 72) {
    const latRad = center[1] * Math.PI / 180;
    const dLat = radiusKm / 111.32;
    const dLon = radiusKm / (111.32 * Math.max(.2, Math.cos(latRad)));
    const coordinates = [];
    for (let i = 0; i <= steps; i += 1) {
      const angle = (i / steps) * Math.PI * 2;
      coordinates.push([center[0] + dLon * Math.cos(angle), center[1] + dLat * Math.sin(angle)]);
    }
    return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [coordinates] }, properties: { radiusKm } };
  }

  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map(v => Math.round(255 * v).toString(16).padStart(2, '0')).join('');
  }

  function yearProgress(year = state.year) {
    return Math.max(0, Math.min(1, (Number(year) - 2026) / 10));
  }

  function investmentFeatures() {
    const profile = activePlannerProfile();
    const budget = state.plannerBudget == null ? null : plannerBudgetValue();
    const progress = yearProgress();
    return zones.map(z => {
      const growth = scenarioGrowth(z);
      return pointFeature(z.coords, {
        id: z.id,
        label: (state.lang === 'tr' ? z.nameTr : z.nameEn).replace(/[\u2013\u2014]/g, '-'),
        tier: z.tier,
        color: COLORS[z.tier],
        growthPct: growth,
        scenarioGrowth: growth,
        yearProgress: progress,
        radius: Math.max(5, z.radius * (1 + progress * growth / 100)),
        scenarioOpacity: Math.max(.28, Math.min(.65, .22 + growth / 500)),
        dim: Boolean((profile && !profile.zones.includes(z.id)) || (budget !== null && (!hasBudgetData(z) || budget < z.mint)))
      });
    });
  }

  function heatFeatures() {
    const growth = zones.map(scenarioGrowth);
    const min = Math.min(...growth), max = Math.max(...growth);
    return zones.map((z, index) => {
      const growthPct = growth[index];
      const growthIndex = max === min ? 0.5 : (growthPct - min) / (max - min);
      return pointFeature(z.coords, {
        id: z.id,
        growthPct,
        growthIndex,
        radius: 28 + growthIndex * 28,
        color: growthPct === 0 ? '#68737a' : growthPct < 0
          ? hslToHex(8, 76, 38 + growthIndex * 20)
          : hslToHex(210 - growthIndex * 50, 70, 48)
      });
    });
  }

  const CITY_STORY_YEARS = [2026, 2028, 2030, 2033, 2036];
  const CITY_STORY_INTERVAL_MS = 12000;

  function cityCheckpointYears() {
    const checkpoints = atlasCopy().simulation?.checkpoints || {};
    return CITY_STORY_YEARS.filter(year => checkpoints[String(year)]);
  }

  function cityEventProperties(event, year) {
    return {
      year: event.y,
      phase: event.y <= year ? 'active' : 'future',
      label: state.lang === 'tr' ? event.tr : event.en,
      labelEn: event.en,
      labelTr: event.tr
    };
  }

  function cityEventFeatures(year) {
    return (atlasCopy().events || []).map(event => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: event.ll },
      properties: cityEventProperties(event, year)
    }));
  }

  function cityProjectEvidenceCounts() {
    const snapshot = {
      doneProjects: 0,
      fundedProjects: 0,
      plannedProjects: 0,
      operationalEvidence: 0,
      contractedEvidence: 0,
      programmedEvidence: 0,
      privatePlanEvidence: 0
    };
    for (const zone of state.data?.zones || []) {
      for (const project of zone.inv || []) {
        const status = project[2] || 'plan';
        if (status === 'done') snapshot.doneProjects += 1;
        else if (status === 'fund') snapshot.fundedProjects += 1;
        else if (status === 'plan') snapshot.plannedProjects += 1;
      }
      for (const item of zone.evidence || []) {
        if (isCitywideMarketReport(zone, item)) continue;
        if (item.status === 'operational') snapshot.operationalEvidence += 1;
        else if (item.status === 'contracted') snapshot.contractedEvidence += 1;
        else if (item.status === 'programmed') snapshot.programmedEvidence += 1;
        else if (item.status === 'private-plan') snapshot.privatePlanEvidence += 1;
      }
    }
    return snapshot;
  }

  function citySimulationSnapshot(year) {
    const metro = state.data?.metro || { lines: [], stations: [] };
    const lines = metro.lines || [];
    const stations = metroStations();
    const events = cityEventFeatures(year);
    return {
      year,
      activeEvents: events.filter(feature => feature.properties.phase === 'active').length,
      futureEvents: events.filter(feature => feature.properties.phase === 'future').length,
      builtLines: lines.filter(line => year >= line.builtYear).length,
      plannedLines: lines.filter(line => year < line.builtYear).length,
      builtStations: stations.filter(station => year >= station.builtYear).length,
      plannedStations: stations.filter(station => year < station.builtYear).length,
      ...cityProjectEvidenceCounts()
    };
  }

  function nearestCityEvent(coords) {
    let nearest = null;
    for (const event of atlasCopy().events || []) {
      const distance = distanceKm(coords, event.ll);
      if (!nearest || distance < nearest.distance) nearest = { event, distance };
    }
    return nearest ? { distance: nearest.distance, ...cityEventProperties(nearest.event, state.year) } : null;
  }

  function selectedCityEventLabel(event) {
    if (!event) return '';
    return state.lang === 'tr' ? (event.labelTr || event.label) : (event.labelEn || event.label);
  }

  function metroLineFeatures() {

    return (state.data?.metro.lines || []).map(line => lineFeature(line.coordinates, {
      id: line.id, line: line.line, color: line.color, built: state.year >= line.builtYear, status: line.status, source: line.source
    }));
  }

  function metroStationNameKey(station) {
    return String(station.nameEn || station.nameTr || '').trim().toLocaleLowerCase();
  }

  function metroStationKey(station) {
    const name = metroStationNameKey(station);
    const coords = (station.coords || []).map(value => Number(value).toFixed(6)).join(',');
    return name + '|' + coords;
  }

  function isScenarioMetroRecord(station) {
    return String(station.source || '').trim().toLocaleLowerCase() === 'baku 2036 scenario layer';
  }

  function isImportedMetroRecord(station) {
    return /^openstreetmap\b/i.test(String(station.source || '').trim());
  }

  function metroStations() {
    const stations = state.data?.metro?.stations || [];
    const scenarioNames = new Set(stations.filter(isScenarioMetroRecord).map(metroStationNameKey));
    const unique = new Map();
    for (const station of stations) {
      if (isImportedMetroRecord(station) && scenarioNames.has(metroStationNameKey(station))) continue;
      const key = metroStationKey(station);
      const existing = unique.get(key);
      if (!existing || (station.status === 'planned' && existing.status !== 'planned')) unique.set(key, station);
    }
    return [...unique.values()];
  }

  function activeMetroStations(year = state.year) {
    return metroStations().filter(station => Number(station.builtYear) <= year);
  }

  function metroStationFeatures() {
    return metroStations().map(station => pointFeature(station.coords, {
      id: station.id, label: state.lang === 'tr' ? station.nameTr : station.nameEn, line: isImportedMetroRecord(station) ? 'unclassified' : station.line,
      color: isImportedMetroRecord(station) ? '#64748b' : station.color, source: station.source, lineVerified: !isImportedMetroRecord(station),
      built: state.year >= station.builtYear, status: station.status
    }));
  }

  function ringArea(ring) {
    let area = 0;
    for (let i = 0; i < ring.length - 1; i += 1) area += (ring[i][0] * ring[i + 1][1]) - (ring[i + 1][0] * ring[i][1]);
    return Math.abs(area) / 2;
  }

  function ringCentroid(ring) {
    let area = 0; let x = 0; let y = 0;
    for (let i = 0; i < ring.length - 1; i += 1) {
      const cross = (ring[i][0] * ring[i + 1][1]) - (ring[i + 1][0] * ring[i][1]);
      area += cross; x += (ring[i][0] + ring[i + 1][0]) * cross; y += (ring[i][1] + ring[i + 1][1]) * cross;
    }
    if (!area) return ring[0];
    return [x / (3 * area), y / (3 * area)];
  }

  function adminLabelFeatures(admin) {
    const features = (admin?.features || []).map(feature => {
      const polygons = feature.geometry?.type === 'MultiPolygon' ? feature.geometry.coordinates : [feature.geometry?.coordinates];
      const outer = polygons.filter(polygon => Array.isArray(polygon?.[0]) && polygon[0].length > 2).sort((a, b) => ringArea(b[0]) - ringArea(a[0]))[0]?.[0];
      return outer ? pointFeature(ringCentroid(outer), { ...feature.properties }) : null;
    }).filter(Boolean);
    return featureCollection(features);
  }
  function updateSource(id, data) {
    const source = state.map && state.map.getSource(id);
    if (source) source.setData(data);
  }

  function updateLayers() {
    if (!state.ready) return;
    const visibility = (id, on) => { if (state.map.getLayer(id)) state.map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); };
    visibility('admin-fill', state.admin);
    visibility('admin-line', state.admin);
    visibility('admin-water-mask', state.admin);
    visibility('admin-ocean-mask', state.admin);
    visibility('admin-label', state.admin);
    state.map.setLayoutProperty('admin-label', 'text-field', state.lang === 'tr'
      ? ['coalesce', ['get', 'nameAz'], ['get', 'nameEn']] : ['get', 'nameEn']);
    visibility('investment-zones', state.investments);
    visibility('investment-labels', state.investments);
    visibility('metro-halo', state.metro);
    visibility('metro-lines', state.metro);
    visibility('metro-stations', state.metro);
    visibility('heat-layer', state.heat);
    updateSource('investment-zones', featureCollection(investmentFeatures()));
    updateSource('heat', featureCollection(heatFeatures()));
    updateSource('metro-lines', featureCollection(metroLineFeatures()));
    updateSource('metro-stations', featureCollection(metroStationFeatures()));
    updateSource('city-events', featureCollection(cityEventFeatures(state.year)));
  }

  function createStyle(data = null) {
    const empty = featureCollection([]);
    return {
      version: 8,
      name: 'Baku 2036 audience map',
      glyphs: 'assets/glyphs/{fontstack}/{range}.pbf',
      sources: {
        basemap: {
          type: 'vector',
          url: PMTILES_URL,
          attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://download.geofabrik.de/" target="_blank" rel="noopener">Geofabrik</a>'
        },
        admin: { type: 'geojson', data: data?.admin || empty },
        'admin-labels': { type: 'geojson', data: adminLabelFeatures(data?.admin) },
        'investment-zones': { type: 'geojson', data: featureCollection(investmentFeatures()) },
        heat: { type: 'geojson', data: featureCollection(heatFeatures()) },
        'metro-lines': { type: 'geojson', data: featureCollection(metroLineFeatures()) },
        'metro-stations': { type: 'geojson', data: featureCollection(metroStationFeatures()) },
        'city-events': { type: 'geojson', data: featureCollection(cityEventFeatures(state.year)) },
        rings: { type: 'geojson', data: featureCollection([]) },
        'click-point': { type: 'geojson', data: featureCollection([]) }
      },
      layers: [
        { id: 'background', type: 'background', paint: { 'background-color': '#e7e7df' } },
        { id: 'water', type: 'fill', source: 'basemap', 'source-layer': 'water_polygons', paint: { 'fill-color': '#c4dfe5', 'fill-opacity': .95 } },
        { id: 'ocean', type: 'fill', source: 'basemap', 'source-layer': 'ocean', paint: { 'fill-color': '#c4dfe5', 'fill-opacity': .85 } },
        { id: 'land', type: 'fill', source: 'basemap', 'source-layer': 'land', paint: { 'fill-color': '#e9e7df', 'fill-opacity': .7 } },
        { id: 'roads', type: 'fill', source: 'basemap', 'source-layer': 'street_polygons', paint: { 'fill-color': ['match', ['get', 'kind'], ['motorway', 'trunk'], '#c5a688', ['primary', 'secondary'], '#d7c8b4', '#dedbd1'], 'fill-opacity': .85 } },
        { id: 'street-lines', type: 'line', source: 'basemap', 'source-layer': 'streets', minzoom: 11, paint: { 'line-color': ['match', ['get', 'kind'], ['motorway', 'trunk'], '#aa755a', ['primary', 'secondary'], '#b9916d', '#b8b8b0'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, .5, 14, 2], 'line-opacity': .78 } },
        { id: 'buildings', type: 'fill', source: 'basemap', 'source-layer': 'buildings', minzoom: 12, paint: { 'fill-color': '#d2cec4', 'fill-outline-color': '#bcb6ac', 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 12, .12, 14, .65] } },
        { id: 'admin-fill', type: 'fill', source: 'admin', paint: { 'fill-color': ['case', ['==', ['get', 'scope'], 'context'], '#b5c6c8', '#c2d8d6'], 'fill-opacity': .12 } },
        { id: 'admin-line', type: 'line', source: 'admin', paint: { 'line-color': ['case', ['==', ['get', 'scope'], 'context'], '#799397', '#356a70'], 'line-width': ['interpolate', ['linear'], ['zoom'], 8, .8, 11, 1.7, 14, 2.4], 'line-opacity': .82, 'line-dasharray': [2, 1.4] } },
        { id: 'admin-water-mask', type: 'fill', source: 'basemap', 'source-layer': 'water_polygons', paint: { 'fill-color': '#c4dfe5', 'fill-opacity': .95 } },
        { id: 'admin-ocean-mask', type: 'fill', source: 'basemap', 'source-layer': 'ocean', paint: { 'fill-color': '#c4dfe5', 'fill-opacity': .85 } },
        { id: 'admin-label', type: 'symbol', source: 'admin-labels', layout: { 'text-field': ['get', 'nameEn'], 'text-font': ['noto_sans_bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 9, 11, 13], 'text-allow-overlap': false }, paint: { 'text-color': '#34565e', 'text-halo-color': '#f8f6ef', 'text-halo-width': 1.6 } },
        { id: 'metro-halo', type: 'line', source: 'metro-lines', paint: { 'line-color': '#fffdf8', 'line-width': 6, 'line-opacity': ['case', ['get', 'built'], .87, .42] } },
        { id: 'metro-lines', type: 'line', source: 'metro-lines', paint: { 'line-color': ['get', 'color'], 'line-width': ['case', ['get', 'built'], 3, 2.3], 'line-opacity': ['case', ['get', 'built'], 1, .65], 'line-dasharray': ['case', ['get', 'built'], ['literal', [1, 0]], ['literal', [2, 2]]] } },
        { id: 'metro-stations', type: 'circle', source: 'metro-stations', paint: { 'circle-radius': ['case', ['get', 'built'], 4, 3.2], 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fffdf8', 'circle-stroke-width': 1.2, 'circle-opacity': ['case', ['get', 'built'], 1, .62] } },
        { id: 'city-events-future', type: 'circle', source: 'city-events', filter: ['==', ['get', 'phase'], 'future'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4.2, 12, 6.8], 'circle-color': COLORS.hot, 'circle-opacity': .1, 'circle-stroke-color': COLORS.hot, 'circle-stroke-width': 1.4, 'circle-stroke-opacity': .42 } },
        { id: 'city-events-active', type: 'circle', source: 'city-events', filter: ['==', ['get', 'phase'], 'active'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 4.6, 12, 7.2], 'circle-color': COLORS.hot, 'circle-opacity': .86, 'circle-stroke-color': '#fffdf8', 'circle-stroke-width': 1.2, 'circle-stroke-opacity': .95 } },
        { id: 'heat-layer', type: 'circle', source: 'heat', layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, ['*', ['get', 'radius'], .45], 11, ['get', 'radius'], 14, ['*', ['get', 'radius'], 1.25]], 'circle-color': ['get', 'color'], 'circle-opacity': .24, 'circle-blur': .82 } },
        { id: 'investment-zones', type: 'circle', source: 'investment-zones', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, ['*', ['get', 'radius'], .55], 11, ['get', 'radius'], 14, ['*', ['get', 'radius'], 1.45]], 'circle-radius-transition': { duration: SCENARIO_ANIMATION_DURATION, delay: 0 }, 'circle-color': ['get', 'color'], 'circle-opacity': ['case', ['get', 'dim'], .12, ['get', 'scenarioOpacity']], 'circle-opacity-transition': { duration: SCENARIO_ANIMATION_DURATION, delay: 0 }, 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': 1.5, 'circle-stroke-opacity': ['case', ['get', 'dim'], .28, .9] } },
        { id: 'investment-labels', type: 'symbol', source: 'investment-zones', layout: { 'text-field': ['get', 'label'], 'text-font': ['noto_sans_bold'], 'text-size': 10, 'text-anchor': 'top', 'text-offset': [0, 1.2], 'text-allow-overlap': false }, paint: { 'text-color': '#27333c', 'text-opacity': ['case', ['get', 'dim'], .28, 1], 'text-halo-color': '#fffdf8', 'text-halo-width': 2, 'text-halo-blur': ['case', ['get', 'dim'], .4, 0] } },
        { id: 'rings', type: 'line', source: 'rings', paint: { 'line-color': '#214a69', 'line-width': 1.2, 'line-dasharray': [2, 2], 'line-opacity': .72 } },
        { id: 'click-point', type: 'circle', source: 'click-point', paint: { 'circle-radius': 6, 'circle-color': '#fffdf8', 'circle-stroke-color': '#183b58', 'circle-stroke-width': 2 } },
      ]
    };
  }

  function nearestStation(coords) {
    let nearest = null;
    for (const station of activeMetroStations()) {
      const distance = distanceKm(coords, station.coords);
      if (!nearest || distance < nearest.distance) nearest = { station, distance };
    }
    return nearest;
  }

  function nearestZone(coords) {
    let nearest = null;
    for (const zone of zones) {
      const distance = distanceKm(coords, zone.coords);
      if (!nearest || distance < nearest.distance) nearest = { zone, distance };
    }
    return nearest && nearest.distance <= NEARBY_ZONE_KM ? nearest : null;
  }

  function pointInRing(point, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const crosses = ((yi > point[1]) !== (yj > point[1])) && (point[0] < ((xj - xi) * (point[1] - yi)) / (yj - yi) + xi);
      if (crosses) inside = !inside;
    }
    return inside;
  }

  function pointInGeometry(point, geometry) {
    if (!geometry) return false;
    if (geometry.type === 'Polygon') return pointInRing(point, geometry.coordinates[0]) && !geometry.coordinates.slice(1).some(ring => pointInRing(point, ring));
    if (geometry.type === 'MultiPolygon') return geometry.coordinates.some(polygon => pointInGeometry(point, { type: 'Polygon', coordinates: polygon }));
    return false;
  }

  function findAdministrativeProperties(point) {
    const feature = state.data.admin.features.find(candidate => pointInGeometry(point, candidate.geometry));
    return feature ? feature.properties : null;
  }
  function identifyLocation(lngLat, point, options = {}) {
    if (!state.ready) return;
    pauseCityStory();
    state.drawerCollapsed = false;
    const coords = [Number(lngLat.lng), Number(lngLat.lat)];
    const waterHit = point ? state.map.queryRenderedFeatures(point, { layers: ['water', 'ocean'] }).length > 0 : false;
    const rendered = point ? state.map.queryRenderedFeatures(point, { layers: ['admin-fill', 'investment-zones', 'metro-stations', 'city-events-active', 'city-events-future'] }) : [];
    const adminFeature = rendered.find(f => f.layer.id === 'admin-fill');
    const zoneFeature = rendered.find(f => f.layer.id === 'investment-zones');
    const stationFeature = rendered.find(f => f.layer.id === 'metro-stations' && f.properties.built);
    const cityEventFeature = rendered.find(f => f.layer.id === 'city-events-active' || f.layer.id === 'city-events-future');
    const explicitZone = zoneFeature ? zones.find(z => z.id === zoneFeature.properties.id) : options.zone;
    const nearbyZone = explicitZone ? { zone: explicitZone, distance: distanceKm(coords, explicitZone.coords) } :
      waterHit ? null : nearestZone(coords);
    const station = stationFeature ? { station: metroStations().find(s => s.id === stationFeature.properties.id), distance: 0 } : nearestStation(coords);
    const event = cityEventFeature ? cityEventFeature.properties : (options.includeNearbyEvent ? nearestCityEvent(coords) : null);
    if (!options.place && $('searchResults').hidden) $('placeSearch').value = '';
    state.selected = { coords, place: options.place, explicitZone, admin: adminFeature?.properties || (waterHit ? null : findAdministrativeProperties(coords)), waterHit, zone: nearbyZone, station, event };
    state.drawerCollapsed = Boolean(nearbyZone) && isMobileViewport();
    $('v2ZoneDrawer').scrollTop = 0;
    renderPanel();
    // Opening the full drawer can cover a pin tapped below the empty panel.
    if (point && !isMobileViewport() && point.x + 12 > $('v2Map').clientWidth - state.map.getPadding().right) {
      state.map.panTo(coords, { duration: reducedMotion ? 0 : 300 });
    }
    if (state.data) renderAllContent();
    updateSelectionGeometry();
    updateHash();
  }

  function selectZone(id, announce = true) {
    const zone = zones.find(z => z.id === id);
    if (!zone || !state.ready) return;
    pauseCityStory();
    state.map.flyTo({ center: zone.coords, zoom: Math.max(11, state.map.getZoom()), duration: reducedMotion ? 0 : 700, essential: true });
    identifyLocation({ lng: zone.coords[0], lat: zone.coords[1] }, null, { zone });
    if (announce) revealSelection();
  }

  function updateSelectionGeometry() {
    if (!state.selected) {
      updateSource('rings', featureCollection([]));
      updateSource('click-point', featureCollection([]));
      return;
    }
    const coords = state.selected.coords;
    updateSource('rings', featureCollection([distanceRing(coords, NEARBY_ZONE_KM), distanceRing(coords, 5), distanceRing(coords, 10)]));
    updateSource('click-point', featureCollection([pointFeature(coords)]));
  }

  function formatDistance(value) { return value < 1 ? `${Math.round(value * 1000)} m` : `${value.toFixed(1)} km`; }

  function zoneEvidenceStrength(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.evidence) ? zone.evidence : [];
    if (!items.length) return labels.noEvidence || (state.lang === 'tr' ? 'Kaynak yok' : 'No sources attached');
    const confidence = items.every(item => item.confidence === 'high') ? 'high' : items.some(item => item.confidence === 'low') ? 'low' : 'medium';
    const sourceWord = labels.sourceCount || (state.lang === 'tr' ? 'kaynak' : 'sources');
    return items.length + ' ' + sourceWord + ' · ' + (labels[confidence] || confidence);
  }

  function marketRange(zone) {
    if (!zone.med) return state.lang === 'tr' ? 'Fiyat aralığı yok' : 'No price range';
    return zone.med.map(formatUnitPrice).join('–') + ' / m²';
  }

  function marketContext() {
    const note = state.lang === 'tr'
      ? 'Fiyat tarihi ve örnek sayısı bilinmiyor. Doğrulanmış yerel satış verisi yok.'
      : 'Price date and sample size unknown. No verified local sales data.';
    return '<p class="market-context">' + note + '</p>';
  }

  function renderZoneDrawer(zoneId) {
    const host = $('zoneBrief');
    // Keep one set of location facts for both standalone pins and area briefs.
    // Move them out of the old brief before replacing its contents.
    const facts = $('locationFacts');
    if (host.contains(facts)) host.before(facts);
    const zone = zones.find(item => item.id === zoneId);
    if (!zone || !state.selected) {
      host.hidden = true;
      host.replaceChildren();
      delete host.dataset.zoneId;
      return;
    }
    host.dataset.zoneId = zone.id;
    const language = state.lang;
    const detail = zone[language] || zone.en;
    const labels = atlasCopy().labels || {};
    const ui = atlasCopy().ui || {};
    const checklist = zone.dd?.[language] || [];
    const projects = Array.isArray(detail.inv) ? detail.inv : [];
    const projectHtml = projects.map(project => '<div class="brief-project" data-status="' + escapeHtml(project[2] || 'plan') + '"><time>' + escapeHtml(project[0]) + '</time><span><strong>' + escapeHtml(statusLabel(project[2])) + '</strong><br>' + escapeHtml(project[1]) + '</span></div>').join('');
    const checklistHtml = checklist.map((item, index) => {
      const key = 'baku2036-v2-checklist-' + zone.id + '-' + index;
      const checked = readLocalObject(key).done === true;
      return '<label class="zone-check"><input type="checkbox" data-check-key="' + escapeHtml(key) + '"' + (checked ? ' checked' : '') + '><span>' + escapeHtml(item) + '</span></label>';
    }).join('');
    const starred = Boolean(state.shortlist[zone.id]);
    const risk = detail.risk || zone.risk || (state.lang === 'tr' ? 'Ana risk belirtilmedi.' : 'Main risk not specified.');
    const caseName = scenarioOptionLabel(ui, 'market', state.scenarios.market);
    const price = escapeHtml(marketRange(zone));
    const yieldText = zone.kind === 'apt' && zone.yieldBasis === 'gross' && detail.yield
      ? detail.yield : (language === 'tr' ? 'Veri yok' : 'Unavailable');
    const scenarioInsight = '<p class="scenario-insight"><strong>' + escapeHtml(caseName) + ' · 2026–2036 USD</strong><br>' +
      escapeHtml(labels.scenarioInsight) + '</p>';
    const actions =
      '<div class="drawer-actions"><button type="button" class="drawer-action' + (starred ? ' starred' : '') + '" aria-pressed="' + starred + '" data-zone-star="' + escapeHtml(zone.id) + '">' + escapeHtml(starred ? (labels.remove || 'Remove from shortlist') : (labels.add || 'Add to shortlist')) + '</button>' +
      '<button type="button" class="drawer-action" data-open-tool="accordion-deal">' + escapeHtml(state.lang === 'tr' ? 'Fiyatı kontrol et' : 'Check price') + '</button></div>';
    const compactHtml =
      '<div id="zoneQuickSummary" class="zone-quick-summary" data-zone-id="' + escapeHtml(zone.id) + '" aria-label="' + escapeHtml(labels.quickSummary || (state.lang === 'tr' ? 'Kısa özet' : 'Quick summary')) + '">' +
        '<div class="quick-fact"><small>' + escapeHtml(labels.currentPrice) + '</small><strong>' + price + '</strong></div>' +
        '<div class="quick-fact"><small>' + escapeHtml(labels.possibleUpside || (state.lang === 'tr' ? 'Bu senaryoda olası artış' : 'Possible upside under this scenario')) + '</small><strong>' + escapeHtml(scenarioProjection(zone)) + '</strong></div>' +
        '<div class="quick-fact quick-fact-wide"><small>' + escapeHtml(labels.mainRisk || (state.lang === 'tr' ? 'Ana risk' : 'Main risk')) + '</small><p>' + escapeHtml(risk) + '</p></div>' +
        '<div class="quick-fact"><small>' + escapeHtml(labels.evidenceStrength || (state.lang === 'tr' ? 'Kanıt gücü' : 'Evidence strength')) + '</small><strong>' + escapeHtml(zoneEvidenceStrength(zone)) + '</strong></div>' +
      '</div>' +
      actions + marketContext() + scenarioInsight;
    const detailHtml =
      '<div id="zoneDetailContent" class="zone-detail-content" data-zone-id="' + escapeHtml(zone.id) + '">' +
      '<div class="brief-metrics"><div class="brief-metric"><small>' + escapeHtml(ui.entry || labels.currentPrice) + '</small><strong>' + price + '</strong></div>' +
      '<div class="brief-metric"><small>' + escapeHtml(ui.scen || (state.lang === 'tr' ? '2036 senaryosu' : '2036 scenario')) + '</small><strong>' + escapeHtml(scenarioProjection(zone)) + '</strong></div>' +
      '<div class="brief-metric"><small>' + escapeHtml(ui.yld) + '</small><strong>' + escapeHtml(yieldText) + '</strong></div></div>' +
      actions + marketContext() + scenarioInsight +
      '<div class="brief-section"><h4>' + escapeHtml(labels.whatHappening || 'What is happening?') + '</h4><div class="brief-projects">' + projectHtml + '</div></div>' +
      renderLocalPlaces(zone) +
      renderEvidence(zone) +
      renderScenarioFactors(zone) +
      '<div class="brief-section"><h4>' + escapeHtml(labels.whyMatters || 'Why this place matters') + '</h4><p>' + escapeHtml(detail.thesis || '') + '</p></div>' +
      '<div class="brief-section"><h4>' + escapeHtml(labels.riskQuestion || 'What could go wrong?') + '</h4><p>' + escapeHtml(risk) + '</p></div>' +
      '<div class="brief-section"><h4>' + escapeHtml(labels.nextStep || 'A sensible next step') + '</h4><p>' + escapeHtml(detail.act || zone.act || '') + '</p></div>' +
      '<div class="brief-section"><h4>' + escapeHtml(labels.checklist || 'Before you buy here') + '</h4><div class="brief-checklist">' + checklistHtml + '</div></div>' +
      '</div>';
    const zoneName = language === 'tr' ? zone.nameTr : zone.nameEn;
    const heading = $('panelTitle').textContent === zoneName
      ? (language === 'tr' ? 'Fiyat ve görünüm' : 'Price and outlook') : zoneName;
    host.innerHTML =
      '<div class="brief-head" data-zone-id="' + escapeHtml(zone.id) + '"><h3>' + escapeHtml(heading) + '</h3><span class="brief-tier">' + escapeHtml(comparisonPropertyType(zone)) + '</span></div>' +
      (state.drawerCollapsed && isMobileViewport() ? compactHtml : detailHtml);
    host.querySelector('.brief-section')?.before(facts);
    host.hidden = false;
    host.querySelector('[data-zone-star]')?.addEventListener('click', event => {
      toggleShortlist(event.currentTarget.dataset.zoneStar);
      host.querySelector('[data-zone-star]')?.focus({ preventScroll: true });
    });
    host.querySelector('[data-open-tool]')?.addEventListener('click', event => showTool(event.currentTarget.dataset.openTool));
    host.querySelectorAll('[data-check-key]').forEach(input => input.addEventListener('change', event => {
      writeLocalObject(event.currentTarget.dataset.checkKey, { done: event.currentTarget.checked });
    }));
  }

  function renderPanel() {
    const u = tr();
    const turkish = state.lang === 'tr';
    $('panelKicker').textContent = state.selected ? u.kicker : (turkish ? 'BAKÜ’YÜ KEŞFEDİN' : 'EXPLORE BAKU');
    $('selectionJump').hidden = !state.selected;
    $('areaPicker').hidden = Boolean(state.selected) || !state.ready;
    updateMapKey();
    $('closeDetails').textContent = u.closeDetails;
    $('collapseDetails').textContent = u.collapseDetails;
    $('showDetails').textContent = u.showDetails;
    $('emptyPanelToggle').textContent = state.emptyPanelCollapsed ? u.showPanel : u.hidePanel;
    $('emptyPanelToggle').setAttribute('aria-controls', 'panelContent');
    $('emptyPanelToggle').setAttribute('aria-expanded', String(!state.emptyPanelCollapsed));
    $('collapseDetails').setAttribute('aria-controls', 'zoneBrief');
    $('showDetails').setAttribute('aria-controls', 'zoneBrief');
    $('panelDetailsTitle').textContent = u.locationDetails;
    $('panelNote').textContent = u.rayonNote;
    renderNextAction();
    $('rayonMetricLabel').textContent = u.administrative;
    $('zoneMetricLabel').textContent = u.investment;
    $('stationMetricLabel').textContent = u.nearestMetro;
    $('centreMetricLabel').textContent = u.centralBaku;
    $('airportMetricLabel').textContent = u.airport;
    $('coordinateMetricLabel').textContent = u.coordinates;
    if (!state.selected) {
      state.drawerCollapsed = false;
      $('v2ZoneDrawer').classList.toggle('is-empty-collapsed', state.emptyPanelCollapsed);
      $('emptyPanelToggle').hidden = false;
      $('panelContent').hidden = state.emptyPanelCollapsed;
      $('v2ZoneDrawer').classList.remove('is-collapsed');
      delete $('v2ZoneDrawer').dataset.zoneId;
      $('panelTitle').textContent = u.emptyTitle;
      $('panelIntro').hidden = false;
      $('panelNote').hidden = false;
      $('panelIntro').textContent = u.emptyIntro;
      if (state.ready) {
        const name = zone => turkish ? zone.nameTr : zone.nameEn;
        const areas = [...zones].sort((a, b) => name(a).localeCompare(name(b), state.lang));
        $('browseLabel').textContent = turkish ? 'Yatırım bölgeleri' : 'Investment areas';
        const prompt = turkish ? areas.length + ' bölgeden birini seçin' : 'Browse all ' + areas.length + ' areas';
        const placeholder = new Option(prompt, '', true, true);
        placeholder.disabled = true;
        $('browseZones').replaceChildren(placeholder, ...areas.map(zone => new Option(name(zone), zone.id)));
      }
      $('panelGrid').hidden = true;
      $('panelDetailsTitle').hidden = true;
      $('clearSelection').hidden = true;
      $('collapseDetails').hidden = true;
      $('showDetails').hidden = true;
      $('closeDetails').hidden = true;
      $('collapseDetails').setAttribute('aria-expanded', 'true');
      $('showDetails').setAttribute('aria-expanded', 'false');
      renderZoneDrawer(null);
      return;
    }
    const selected = state.selected;
    state.emptyPanelCollapsed = false;
    $('emptyPanelToggle').hidden = true;
    $('panelContent').hidden = false;
    $('v2ZoneDrawer').classList.remove('is-empty-collapsed');
    const adminName = selected.admin ? (state.lang === 'tr' ? (selected.admin.nameAz || selected.admin.nameEn) : selected.admin.nameEn) :
      selected.waterHit ? u.noRayon : u.unknownDistrict;
    const zoneName = selected.zone?.zone ? (state.lang === 'tr' ? selected.zone.zone.nameTr : selected.zone.zone.nameEn) : u.noZone;
    const selectedZone = selected.zone?.zone || null;
    if (selectedZone) {
      $('v2ZoneDrawer').dataset.zoneId = selectedZone.id;
      $('showDetails').setAttribute('aria-label', (u.showDetailsFor || u.showDetails) + ' ' + zoneName);
    } else {
      delete $('v2ZoneDrawer').dataset.zoneId;
      $('showDetails').setAttribute('aria-label', u.showDetails);
    }
    const station = selected.station?.station;
    const stationName = station ? (state.lang === 'tr' ? station.nameTr : station.nameEn) + ' · ' + formatDistance(selected.station.distance) : u.noMetro;
    const placeName = selected.place && (state.lang === 'tr' ? selected.place.nameTr : selected.place.nameEn);
    $('panelTitle').textContent = placeName || zoneName;
    $('selectionJump').textContent = (turkish ? 'Ayrıntılar · ' : 'View · ') + (placeName || (selectedZone ? zoneName : adminName));
    if (placeName && $('searchResults').hidden) $('placeSearch').value = placeName;
    const eventLabel = selectedCityEventLabel(selected.event);
    $('panelIntro').textContent = [adminName, state.year, eventLabel].filter(Boolean).join(' · ');
    $('rayonMetric').textContent = adminName;
    $('zoneMetric').textContent = selected.zone ? zoneName + ' · ' + formatDistance(selected.zone.distance) : u.noZone;
    $('stationMetric').textContent = stationName;
    $('centreMetric').textContent = formatDistance(distanceKm(selected.coords, CENTRE));
    $('airportMetric').textContent = formatDistance(distanceKm(selected.coords, AIRPORT));
    $('coordinateMetric').textContent = selected.coords[1].toFixed(4) + ', ' + selected.coords[0].toFixed(4);
    $('panelDetailsTitle').hidden = false;
    $('panelGrid').hidden = false;
    $('clearSelection').hidden = false;
    const collapsed = state.drawerCollapsed;
    $('v2ZoneDrawer').classList.toggle('is-collapsed', collapsed);
    $('panelIntro').hidden = collapsed;
    $('panelDetailsTitle').hidden = collapsed;
    $('panelGrid').hidden = collapsed;
    $('panelNote').hidden = collapsed;
    $('clearSelection').hidden = collapsed;
    $('collapseDetails').hidden = collapsed || !selectedZone;
    $('showDetails').hidden = !collapsed;
    $('collapseDetails').setAttribute('aria-expanded', String(!collapsed));
    $('showDetails').setAttribute('aria-expanded', 'false');
    $('closeDetails').hidden = false;
    renderZoneDrawer(selected.zone?.zone?.id);
    $('zoneBrief').hidden = !selectedZone || (collapsed && !isMobileViewport());
  }

  const placeTypes = {
    'investment-zone': ['Investment spot', 'Yatırım noktası'], city: ['City', 'Şehir'], town: ['Town', 'Kasaba'],
    village: ['Village', 'Köy'], suburb: ['Suburb', 'Semt'], neighbourhood: ['Neighbourhood', 'Mahalle'],
    settlement: ['Settlement', 'Yerleşim'], hamlet: ['Hamlet', 'Mezra'], locality: ['Locality', 'Mevki'],
    square: ['Square', 'Meydan'], state: ['Region', 'Bölge'], center: ['City centre', 'Şehir merkezi'],
    airport: ['Airport', 'Havalimanı'], resort: ['Resort', 'Tatil beldesi'], port: ['Port', 'Liman']
  };
  const searchAliases = {
    whitecity: ['Ağ Şəhər', 'Ag Sheher', 'Xatai'], yasamal: ['Yeni Yasamal'],
    sabail: ['Sabayil'], airport: ['Havalimanı', 'Havaalanı'], alat: ['Alyat'],
    khirdalan: ['Xırdalan'], mardakan: ['Mərdəkan', 'Şüvəlan'], zikh: ['Zığ', 'Zigh']
  };
  const searchName = place => state.lang === 'tr' ? place.nameTr : place.nameEn;
  function searchType(place) {
    const names = placeTypes[place.type] || ['Place', 'Yer'];
    return names[state.lang === 'tr' ? 1 : 0];
  }
  function searchKey(value) {
    return String(value || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i').replace(/ə/g, 'e').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function searchPlaces(query) {
    const needle = searchKey(query);
    if (!needle || !state.ready) return [];
    // An atlas anchor and the zone at its exact coordinates are one result.
    // Retain the anchor's place link and leave nearby settlements independent.
    const places = [...state.data.places];
    for (const { id, coords, nameEn, nameTr } of zones) {
      const index = places.findIndex(place => place.type === 'investment-zone' && place.coords[0] === coords[0] && place.coords[1] === coords[1]);
      const anchor = places[index];
      const spot = { id: anchor?.id || id, type: 'investment-zone', zoneId: id, coords, nameEn, nameTr, anchor };
      if (anchor) places[index] = spot;
      else places.push(spot);
    }
    const matches = [];
    for (const place of places) {
      const names = [place.nameEn, place.nameTr];
      if (place.zoneId) names.push(place.zoneId, ...(searchAliases[place.zoneId] || []));
      if (place.anchor) names.push(place.anchor.nameEn, place.anchor.nameTr);
      const keys = names.map(searchKey);
      let score = -1;
      if (keys.includes(needle)) score = 0;
      else if (keys.some(key => key.startsWith(needle))) score = 1;
      else if (keys.some(key => key.includes(needle))) score = 2;
      else if (searchKey(searchType(place)).includes(needle)) score = 3;
      if (score >= 0) matches.push({ place, score });
    }
    return matches.sort((a, b) => a.score - b.score || Number(!!b.place.zoneId) - Number(!!a.place.zoneId) ||
      searchName(a.place).localeCompare(searchName(b.place), state.lang)).slice(0, 8).map(match => match.place);
  }

  function closeSearch() {
    $('searchResults').hidden = true;
    $('searchResults').replaceChildren();
    $('placeSearch').setAttribute('aria-expanded', 'false');
    $('placeSearch').removeAttribute('aria-activedescendant');
    $('searchStatus').textContent = '';
  }

  function renderSearchResults(query) {
    closeSearch();
    if (!query.trim()) return;
    const results = $('searchResults');
    const matches = searchPlaces(query);
    results.hidden = false;
    $('placeSearch').setAttribute('aria-expanded', 'true');
    if (!matches.length) {
      const message = !state.ready ? ($('mapStatus').dataset.status === 'error' ? tr().error : tr().loading) :
        (state.lang === 'tr' ? 'Aramanızla eşleşen yer bulunamadı.' : tr().searchEmpty);
      const empty = document.createElement('div');
      empty.className = 'search-result';
      empty.setAttribute('aria-hidden', 'true');
      empty.textContent = message;
      results.appendChild(empty);
      $('searchStatus').textContent = message;
      return;
    }
    $('searchStatus').textContent = state.lang === 'tr' ? matches.length + ' sonuç gösteriliyor.' :
      matches.length + (matches.length === 1 ? ' result shown.' : ' results shown.');
    matches.forEach((place, index) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'search-result'; button.setAttribute('role', 'option');
      button.tabIndex = -1;
      button.id = 'place-option-' + index;
      button.setAttribute('aria-selected', 'false');
      button.innerHTML = `<span><strong>${escapeHtml(searchName(place))}</strong><small>${escapeHtml(searchType(place))}</small></span><small>${place.coords[1].toFixed(3)}, ${place.coords[0].toFixed(3)}</small>`;
      button.addEventListener('mousedown', event => event.preventDefault());
      button.addEventListener('click', () => { choosePlace(place); });
      results.appendChild(button);
    });
  }

  function handleSearchKey(event) {
    if (event.isComposing) return;
    const input = event.currentTarget;
    const results = $('searchResults');
    if (event.key === 'Tab') { closeSearch(); return; }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeSearch();
      return;
    }
    const arrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (arrow && results.hidden) renderSearchResults(input.value);
    if (results.hidden || (!arrow && event.key !== 'Enter')) return;
    event.preventDefault();
    const options = Array.from(results.querySelectorAll('[role="option"]'));
    if (!options.length) return;
    const index = options.findIndex(option => option.getAttribute('aria-selected') === 'true');
    if (event.key === 'Enter') { (options[index] || options[0]).click(); return; }
    const next = event.key === 'ArrowDown' ? (index + 1) % options.length : (index <= 0 ? options.length : index) - 1;
    options[index]?.setAttribute('aria-selected', 'false');
    options[next].setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', options[next].id);
    options[next].scrollIntoView({ block: 'nearest' });
  }

  function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character])); }

  function choosePlace(place, focus = true) {
    // A deep link may finish loading after the visitor has started typing.
    const pendingQuery = !focus && !$('searchResults').hidden ? $('placeSearch').value : '';
    if (!pendingQuery) closeSearch();
    if (place.zoneId && !place.anchor) {
      selectZone(place.zoneId, false);
      $('placeSearch').value = searchName(place);
      if (focus) revealSelection();
      return;
    }
    place = place.anchor || place;
    state.map.flyTo({ center: place.coords, zoom: Math.max(12, state.map.getZoom()), duration: reducedMotion ? 0 : 700, essential: true });
    identifyLocation({ lng: place.coords[0], lat: place.coords[1] }, null, { place });
    $('placeSearch').value = pendingQuery || searchName(place);
    if (focus) revealSelection();
  }

  function accordionShell(id, section, body) {
    return '<button type="button" class="accordion-summary" aria-expanded="false" aria-controls="' + id + '-body">' +
      '<span><strong class="accordion-title">' + escapeHtml(section.title) + '</strong><span class="accordion-description">' + escapeHtml(section.description) + '</span></span>' +
      '<span class="accordion-chevron" aria-hidden="true">⌄</span></button>' +
      '<div id="' + id + '-body" class="accordion-body">' + body + '</div>';
  }

  function renderHowTo() {
    const how = atlasCopy().howTo;
    if (!$('v2HowTo') || !how) return;
    const video = how.video || {};
    const videoHref = 'how-to.html?lang=' + (state.lang === 'tr' ? 'tr' : 'en');
    const videoLabel = video.linkLabel || (state.lang === 'tr' ? 'Haritayı nasıl kullanacağınızı izle' : 'Watch how to use the map');
    const videoLink = $('howToVideoLink');
    if (videoLink) {
      videoLink.setAttribute('href', videoHref);
      const videoLabelNode = $('howToVideoLabel');
      videoLink.setAttribute('aria-label', videoLabel);
      if (videoLabelNode) videoLabelNode.textContent = state.lang === 'tr' ? 'Video · 20 sn' : 'Video · 20 sec';
    }
    $('v2HowTo').innerHTML = '<h2 id="howToTitle">' + escapeHtml(how.title) + '</h2><div><p>' + escapeHtml(how.intro) + '</p><div class="howto-steps">' +
      (how.steps || []).map((step, index) => '<div class="howto-step"><b>' + (index + 1) + '</b><span>' + escapeHtml(step) + '</span></div>').join('') + '</div></div>';
  }

  function renderTimeMachine() {
    const content = atlasCopy();
    const ui = content.ui || {};
    const story = ui.tmY?.[String(state.year)] || '';
    const playLabel = state.timeTimer ? (content.labels.pause || 'Pause') : (content.labels.play || 'Play the decade');
    return '<div class="tool-grid"><div class="tool-card"><h3>' + escapeHtml(ui.tmTitle || 'Time machine') + '</h3><p>' + escapeHtml(content.sections.time.whatThisMeans) + '</p><div class="year-track"><output id="timeYearOutput">' + state.year + '</output><input id="timeYear" type="range" min="2026" max="2036" step="1" value="' + state.year + '" aria-label="Timeline year"></div><div class="tool-actions"><button type="button" class="primary-action" id="timePlay">' + escapeHtml(playLabel) + '</button><button type="button" class="secondary-action" id="zoneTourStart">' + escapeHtml(ui.tourBtn || '') + '</button></div></div><div class="year-story" id="timeStory"><strong>' + state.year + '</strong>' + escapeHtml(story) + '</div></div>';
  }

  function renderYearSliderHint() {
    const input = $('timeYear');
    const existing = input?.parentElement?.querySelector('.year-slider-hint');
    if (!input || existing) return;
    const text = atlasCopy().sections.time.yearSliderHint;
    if (!text) return;
    const hint = document.createElement('p');
    hint.className = 'year-slider-hint';
    hint.textContent = text;
    input.parentElement.appendChild(hint);
  }

  function scenarioGroupLabel(ui, group) {
    if (group === 'market') return state.lang === 'tr' ? 'Piyasa senaryosu' : 'Market case';
    return group === 'oil' ? (ui.scOil || 'Oil money') : group === 'infra' ? (ui.scInfra || 'Metro & roads') : (ui.scCur || 'Manat');
  }

  function scenarioOptionLabel(ui, group, option) {
    const turkish = state.lang === 'tr';
    if (group === 'market') {
      const names = turkish
        ? { guarded: 'Temkinli', flat: 'Yatay', downturn: 'Arz fazlası', crash: 'Sert düşüş', upside: 'İyimser' }
        : { guarded: 'Cautious', flat: 'Flat', downturn: 'Oversupply', crash: 'Crash', upside: 'Upside' };
      return names[option];
    }
    if (option === 'cancelled') return turkish ? 'İptal edilir' : 'Cancelled';
    const keys = {
      oil: { norm: 'scNorm', bad: 'scBad', good: 'scGood' },
      infra: { on: 'scOn', late: 'scLate' },
      cur: { stable: 'scStable', weak: 'scWeak' }
    };
    return ui[keys[group][option]] || option;
  }

  function scenarioControls(ui, current) {
    return Object.entries(SCENARIO_FIELDS).map(([group, id]) => {
      const choices = group === 'market' ? MARKET_CASES : SCENARIO_MODIFIERS[group];
      const options = Object.keys(choices).map(key => {
        const name = scenarioOptionLabel(ui, group, key);
        return '<option value="' + key + '"' + (current[group] === key ? ' selected' : '') + '>' + escapeHtml(name) + '</option>';
      }).join('');
      return '<label>' + escapeHtml(scenarioGroupLabel(ui, group)) + '<select id="' + id + '">' + options + '</select></label>';
    }).join('');
  }

  function renderCaseComparison(zone, current, ui) {
    if (!zone) return '';
    const turkish = state.lang === 'tr';
    const results = Object.keys(MARKET_CASES).map(market => ({
      market, value: scenarioBreakdown(zone, { ...current, market }).roundedGrowth
    })).sort((a, b) => a.value - b.value);
    const scale = Math.max(1, ...results.map(row => Math.abs(row.value)));
    const rows = results.map(({ market, value }) => {
      const width = Math.abs(value) / scale * 50;
      const active = market === current.market ? ' aria-current="true"' : '';
      return '<li data-market="' + market + '"' + active + '><span>' + escapeHtml(scenarioOptionLabel(ui, 'market', market)) +
        '</span><span class="case-track" aria-hidden="true"><i class="' + (value < 0 ? 'loss' : 'gain') + '" style="width:' + width + '%"></i></span>' +
        '<strong>' + formatScenarioPercent(value, true) + '</strong></li>';
    }).join('');
    const heading = turkish ? '2036 fiyat değişimi (USD)' : '2036 price change in USD';
    const note = turkish ? 'Her satırda aynı petrol, altyapı ve döviz ayarları kullanılır.' : 'Each case uses the same oil, infrastructure and currency settings.';
    return '<div class="case-comparison"><h4>' + heading + '</h4><ul>' + rows + '</ul><p>' + note + '</p></div>';
  }

  function renderScenarios() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const current = state.scenarios;
    const selectedZone = state.selected?.zone?.zone;
    const breakdown = selectedZone ? scenarioBreakdown(selectedZone, current) : null;
    const scenarioName = selectedZone ? (state.lang === 'tr' ? selectedZone.nameTr : selectedZone.nameEn) : '';
    const scenarioResult = breakdown?.roundedGrowth;
    const turkish = state.lang === 'tr';
    const annual = breakdown ? (Math.pow(1 + scenarioResult / 100, 1 / 10) - 1) * 100 : 0;
    const activeChange = state.scenarioAnimation && selectedZone && state.scenarioAnimation.zoneId === selectedZone.id ? state.scenarioAnimation : null;
    const scenarioOutput = selectedZone ? scenarioName + ': ' + formatScenarioPercent(scenarioResult) + ' ' + (labels.scenarioOutput || 'illustrative growth sensitivity') : labels.noData;
    const scenarioOutputHtml = selectedZone
      ? '<span aria-hidden="true">' + escapeHtml(scenarioName) + ': <span id="scenarioResultValue" aria-hidden="true">' + escapeHtml(formatScenarioPercent(scenarioResult)) + '</span> ' + escapeHtml(labels.scenarioOutput || 'illustrative growth sensitivity') + '</span><span class="sr-only">' + escapeHtml(scenarioOutput) + '</span>'
      : escapeHtml(scenarioOutput);
    const modifierRows = breakdown ? Object.entries(breakdown.modifiers).map(([group, item]) =>
      '<div class="scenario-modifier' + (activeChange?.group === group ? ' is-changed' : '') + '" data-scenario-group="' + escapeHtml(group) + '"><span>' + escapeHtml(scenarioGroupLabel(ui, group)) + ': ' + escapeHtml(scenarioOptionLabel(ui, group, item.option)) + '</span><strong>×' + item.multiplier.toFixed(2) + '</strong></div>'
    ).join('') : '';
    const changeHtml = activeChange
      ? '<p id="scenarioDelta" class="scenario-delta"><strong>' + escapeHtml(labels.scenarioDelta || (state.lang === 'tr' ? 'Değişim' : 'Change')) + ':</strong> ' + escapeHtml(formatScenarioDelta(activeChange.to - activeChange.from)) + '</p>' +
        '<p id="scenarioExplanation" class="scenario-explanation">' + escapeHtml(scenarioChangeExplanation(activeChange)) + '</p>'
      : '';
    const startingRow = breakdown ? '<div class="scenario-modifier' + (activeChange?.group === 'market' ? ' is-changed' : '') + '" data-scenario-group="market"><span>' +
      escapeHtml(scenarioOptionLabel(ui, 'market', breakdown.market)) + (turkish ? ' · çarpanlardan önce' : ' · before adjustments') +
      '</span><strong>' + formatScenarioPercent(breakdown.startingGrowth, true) + '</strong></div>' : '';
    const breakdownHtml = breakdown
      ? '<div id="scenarioBreakdown" data-scenario-base="' + breakdown.baseGrowth + '" data-scenario-result="' + breakdown.roundedGrowth + '">' +
        '<p><strong>' + escapeHtml(labels.editorialBaseline || 'Editorial scenario baseline') + ':</strong> ' + formatScenarioPercent(breakdown.baseGrowth) + '</p>' + startingRow +
        '<div><strong>' + escapeHtml(labels.activeModifiers || 'Sensitivity modifiers') + '</strong>' + modifierRows + '</div>' +
        '<p><strong>' + escapeHtml(labels.calculatedResult || 'Illustrative sensitivity result') + ':</strong> ' + formatScenarioPercent(breakdown.roundedGrowth) + '</p>' +
        '<p><strong>' + (turkish ? 'Yıllık bileşik değişim (2026–2036)' : 'Annualized change (2026–2036)') + '</strong> ' + formatScenarioPercent(annual, true) + '</p>' +
        changeHtml +
        '<p>' + escapeHtml(labels.roundingRule || 'Rounded to the nearest 0.1 percentage point') + '</p>' +
        '<div class="tool-note">' + escapeHtml(labels.scenarioMethodWarning || 'This calculation uses an editorial zone baseline and fixed sensitivity multipliers. It is not trained on property transactions and is not a valuation or forecast.') + '</div></div>'
      : '';
    return '<div class="tool-grid"><div class="tool-card"><h3>' + escapeHtml(content.sections.scenarios.title) + '</h3><p>' + escapeHtml(content.sections.scenarios.whatThisMeans) + '</p>' +
      scenarioControls(ui, current) + renderCaseComparison(selectedZone, current, ui) + '</div>' +
      '<div class="tool-card"><h3>' + escapeHtml(labels.sensitivity || 'Sensitivity, not a forecast') + '</h3><p id="scenarioOutput" aria-live="polite" aria-atomic="true">' + scenarioOutputHtml + '</p>' + breakdownHtml + '<div class="tool-note">' + escapeHtml(ui.scNoteWeak || labels.noAdvice) + '</div></div></div>';
  }

  function plannerBuyingText(zone, budget) {
    const content = atlasCopy();
    const labels = content.labels || {};
    if (!zone.med) return marketRange(zone);
    if (!zone.mint) return state.lang === 'tr' ? 'Giriş tutarı bilinmiyor' : 'Entry cost unknown';
    if (budget < zone.mint) return (labels.plannerBelowEntry || 'Below rough entry point') + ' (' + formatMoney(zone.mint) + ')';
    const mid = (zone.med[0] + zone.med[1]) / 2;
    if (zone.kind === 'land') {
      const ui = atlasCopy().ui || {};
      return String(ui.plannerLandEstimate || 'Roughly __N__ sot at a rough midpoint estimate; not a guaranteed purchasable plot').replace('__N__', (budget / (mid * 100)).toFixed(1));
    }
    return String(labels.plannerAreaEstimate || 'About __N__ m² at the rough midpoint').replace('__N__', Math.max(1, Math.round(budget / mid)));
  }

  function formatMoney(value) {
    return '$' + Math.round(Number(value) || 0).toLocaleString(state.lang === 'tr' ? 'tr-TR' : 'en-US');
  }

  function formatUnitPrice(value) {
    return '$' + value.toLocaleString(state.lang, { maximumFractionDigits: 2 });
  }

  function plannerListHtml(budget, candidateZones = plannerReachableZones(budget)) {
    return candidateZones.slice().sort((a, b) => (a.mint ?? Infinity) - (b.mint ?? Infinity)).map(zone => {
      const name = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
      const reference = zone.med ? escapeHtml(marketRange(zone)) + '<br>' : '';
      const action = state.lang === 'tr' ? 'Haritada göster' : 'View on map';
      return '<button type="button" class="zone-result" data-pick-zone="' + escapeHtml(zone.id) + '"><strong>' +
        escapeHtml(name) + '<span>' + action + ' ↗</span></strong><small>' + reference +
        escapeHtml(plannerBuyingText(zone, budget)) + '</small></button>';
    }).join('');
  }

  function plannerOutOfReachHtml(budget) {
    const outOfReach = plannerOutOfReachZones(budget);
    const unknown = plannerZones().filter(zone => !hasBudgetData(zone));
    const ui = atlasCopy().ui || {};
    const title = state.profile ? (ui.plannerAboveBudget || 'Profile matches above this budget') : (ui.plannerAboveBudgetAny || 'Other zones above this budget');
    const group = (id, heading, items) => items.length
      ? '<div id="' + id + '" class="planner-unreachable"><h4>' + escapeHtml(heading) + '</h4><div class="zone-result-list">' + plannerListHtml(budget, items) + '</div></div>'
      : '';
    return group('plannerOutOfReach', title, outOfReach) +
      group('plannerUnknown', state.lang === 'tr' ? 'Bütçe karşılaştırması için veri yetersiz' : 'Insufficient data for a budget comparison', unknown);
  }

  function renderPlanner() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    const budget = plannerBudgetValue();
    const profiles = content.profiles || {};
    const profileLabels = { safe: ui.pr1T || 'Safer and easier to rent', patient: ui.pr2T || 'Patient land buyer', summer: ui.pr3T || 'Summer and investment', rent: ui.pr4T || 'Monthly rental income' };
    return '<div class="tool-grid"><div class="tool-card"><h3>' + escapeHtml(ui.planT || content.sections.planner.title) + '</h3><p>' + escapeHtml(ui.planL || content.sections.planner.description) + '</p><label>' + escapeHtml(labels.budget || 'My budget (USD)') + '<output id="budgetOutput">' + formatMoney(budget) + '</output><input id="budgetRange" type="range" min="5000" max="200000" step="5000" value="' + budget + '" aria-label="' + escapeHtml(labels.budget || 'My budget') + '"></label><label>' + escapeHtml(labels.profile || 'Buyer profile') + '<select id="profileSelect"><option value="">' + escapeHtml(labels.noProfile || 'No profile') + '</option>' + Object.keys(profiles).map(key => '<option value="' + key + '"' + (state.profile === key ? ' selected' : '') + '>' + escapeHtml(profileLabels[key]) + '</option>').join('') + '</select></label><p class="tool-note">' + escapeHtml(ui.budNote || content.sections.planner.whatThisMeans) + '</p></div><div class="tool-card"><h3>' + escapeHtml(ui.plannerReachable || 'What this budget reaches') + '</h3><div id="plannerResults" class="zone-result-list">' + plannerListHtml(budget) + '</div><div id="plannerOutOfReachHost">' + plannerOutOfReachHtml(budget) + '</div></div></div>';
  }

  // A new map pick takes precedence over a manually chosen area. Other
  // redraws (including language and scenario changes) keep the listing.
  const dealDraft = { selection: null, zoneId: '', price: '', area: '', costs: {}, checked: false };

  const DEAL_COST_FIELDS = [
    ['Inflation', 'Annual USD inflation (%)', 'Yıllık USD enflasyonu (%)', 100],
    ['Yield', 'Gross annual rental yield (%)', 'Yıllık brüt kira getirisi (%)', 100],
    ['Vacancy', 'Vacancy (%)', 'Boş kalma oranı (%)', 100],
    ['Maintenance', 'Annual maintenance ($)', 'Yıllık bakım ($)'],
    ['Taxes', 'Annual property tax ($)', 'Yıllık emlak vergisi ($)'],
    ['Renovation', 'One-time renovation ($)', 'Tek seferlik tadilat ($)'],
    ['PurchaseCosts', 'Purchase fees ($)', 'Alım masrafları ($)'],
    ['Discount', 'Quick-sale discount (%)', 'Hızlı satış indirimi (%)', 100],
    ['SellingCosts', 'Selling fees (%)', 'Satış masrafları (%)', 100]
  ];

  function renderDealCosts() {
    const turkish = state.lang === 'tr';
    const summary = turkish ? 'Kira, giderler ve enflasyon (isteğe bağlı)' : 'Rent, costs and inflation (optional)';
    const note = turkish
      ? '2026’da peşin alım varsayılır. Boş alanlar sıfır sayılır. Brüt kira, alım fiyatı üzerinden hesaplanır. Kira ve yıllık giderler USD olarak sabit kalır. Satış masrafları, indirimli satış fiyatı üzerinden hesaplanır.'
      : 'Assume a cash purchase in 2026. Blank fields count as zero. Gross rent is based on the purchase price. Rent and annual costs stay flat in USD. Selling fees apply after the quick-sale discount.';
    const fields = DEAL_COST_FIELDS.map(([key, en, tr, max]) =>
      '<label>' + (turkish ? tr : en) + '<input id="deal' + key + '" data-cost="' + key + '" type="number" inputmode="decimal" step="any" min="0"' +
      (max ? ' max="' + max + '"' : '') + ' value="' + escapeHtml(dealDraft.costs[key] ?? '0') + '"></label>'
    ).join('');
    return '<details id="dealCosts"' + ($('dealCosts')?.open ? ' open' : '') + '><summary>' + summary + '</summary><p>' + note + '</p><div class="deal-cost-grid">' + fields + '</div></details>';
  }

  function dealCashFlows(price, growth, costs) {
    const upfront = price + costs.PurchaseCosts + costs.Renovation;
    const annualCash = price * (costs.Yield / 100) * (1 - costs.Vacancy / 100) - costs.Maintenance - costs.Taxes;
    const sale = price * (1 + growth / 100);
    const netSale = sale * (1 - costs.Discount / 100) * (1 - costs.SellingCosts / 100);
    const years = 2036 - 2026;
    const netProfit = netSale + years * annualCash - upfront;
    let realProfit = -upfront;
    for (let year = 1; year <= years; year++) {
      const cashFlow = annualCash + (year === years ? netSale : 0);
      realProfit += cashFlow / (1 + costs.Inflation / 100) ** year;
    }
    return { upfront, annualCash, sale, netSale, netProfit, realProfit };
  }

  function renderDealCashFlows(flows, costs) {
    const turkish = state.lang === 'tr';
    const rows = [
      ['Upfront', 'Initial outlay in 2026', '2026 başlangıç maliyeti', flows.upfront],
      ['AnnualCash', 'Annual rent after vacancy and costs', 'Boş kalma ve giderler sonrası yıllık kira', flows.annualCash],
      ['Sale', 'Nominal sale estimate in 2036', '2036 tahmini nominal satış fiyatı', flows.sale],
      ['NetSale', 'Net sale proceeds', 'Net satış geliri', flows.netSale],
      ['NetProfit', 'Net cash profit or loss', 'Net nakit kâr veya zarar', flows.netProfit],
      ['RealProfit', 'Inflation-adjusted profit or loss (2026 USD)', 'Enflasyondan arındırılmış kâr veya zarar (2026 USD)', flows.realProfit]
    ].map(([key, en, tr, value]) => {
      const amount = Math.round(Math.abs(value));
      const sign = value < 0 && amount ? '-' : '';
      return '<div><dt>' + (turkish ? tr : en) + '</dt><dd id="deal' + key + '">' + sign + formatMoney(amount) + '</dd></div>';
    }).join('');
    const note = Object.values(costs).every(value => value === 0)
      ? (turkish ? 'Kira, gider, satış indirimi ve enflasyon sıfır varsayıldı.' : 'This assumes zero rent, costs, sale discount and inflation.')
      : (turkish
        ? '2027–2036 arasındaki her yıl sonu nakit akışı ve 2036 net satış geliri enflasyona göre 2026 dolarına çevrilir. Başlangıç maliyeti düşülür.'
        : 'The inflation adjustment converts each year-end cash flow from 2027 to 2036 and the net sale proceeds into 2026 dollars, then subtracts the initial outlay.');
    return '<dl class="deal-cashflows">' + rows + '</dl><p>' + note + '</p>';
  }

  function dealZonePrompt() {
    return state.lang === 'tr' ? 'Bir bölge seçin' : 'Choose an area';
  }

  // A buyer's examples live in memory for this page only. Asking and sale
  // prices are separate samples, even when they describe the same zone.
  const samples = new Map();

  function renderDealReferences() {
    const zone = zones.find(item => item.id === $('dealZone').value);
    const reference = $('dealReference');
    const comparison = $('buyerComparison');
    const turkish = state.lang === 'tr';
    reference.hidden = !zone;
    comparison.hidden = !zone || !['apt', 'land'].includes(zone.kind);
    reference.innerHTML = zone
      ? '<strong>' + escapeHtml(atlasCopy().labels.currentPrice) + ' · ' + escapeHtml(marketRange(zone)) + '</strong> · ' + escapeHtml(comparisonPropertyType(zone)) + marketContext()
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
    const fields = Array.from({ length: 6 }, (_, i) =>
      '<label>' + (turkish ? 'Mülk ' : 'Property ') + (i + 1) + '<input type="number" inputmode="decimal" autocomplete="off" min="0.01" step="0.01" data-unit-price="' + i +
      '" value="' + escapeHtml(sample[i] || '') + '"></label>').join('');
    const month = new Date().toISOString().slice(0, 7);
    comparison.innerHTML = '<h3>' + (turkish ? 'Kendi emsallerinizi karşılaştırın' : 'Compare your own examples') + '</h3>' +
      '<p><strong>' + escapeHtml(turkish ? zone.nameTr : zone.nameEn) + ' · ' + escapeHtml(comparisonPropertyType(zone)) + '</strong></p><p>' + help + '</p>' +
      '<div class="sample-controls"><label>' + (turkish ? 'Fiyat türü' : 'Price type') +
      '<select id="sampleBasis"><option value="asking">' + basis[0] + '</option><option value="sale">' + basis[1] + '</option></select></label>' +
      '<label>' + (turkish ? 'Fiyat ayı' : 'Price month') + '<input type="month" id="sampleMonth" max="' + month +
      '" placeholder="YYYY-MM" autocomplete="off" value="' + escapeHtml(sample.month || '') + '"></label></div>' +
      '<fieldset><legend>' + (turkish ? 'Birim fiyatlar' : 'Unit prices') + ' (USD / m²)</legend><div class="sample-grid">' + fields + '</div></fieldset>' +
      '<div id="sampleSummary" role="status"></div><p>' + privacy + '</p>';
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
    comparison.querySelectorAll('[data-unit-price]').forEach(input => input.addEventListener('input', () => {
      sample[input.dataset.unitPrice] = input.value;
      updateSampleSummary();
    }));
    updateSampleSummary();
  }

  function updateSampleSummary() {
    const summary = $('sampleSummary');
    if (!summary) return;
    const turkish = state.lang === 'tr';
    const month = $('sampleMonth');
    const inputs = Array.from($('buyerComparison').querySelectorAll('[data-unit-price]'));
    const sample = inputs.filter(input => input.value !== '').map(input => input.valueAsNumber);
    if (inputs.some(input => !input.validity.valid) || !sample.every(validPrice)) {
      summary.textContent = turkish ? 'Pozitif USD tutarlarını en fazla iki ondalık basamakla girin.' : 'Use positive USD prices with up to two decimal places.';
      return;
    }
    if (sample.length < 3) {
      summary.textContent = turkish ? 'Medyan için en az 3 fiyat girin.' : 'Enter at least 3 prices for a sample median.';
      return;
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month.value) || month.value > month.max || !month.validity.valid) {
      summary.textContent = turkish ? 'Bu ayı veya geçmiş bir ayı seçin (YYYY-MM).' : 'Select this month or a past month (YYYY-MM).';
      return;
    }
    sample.sort((a, b) => a - b);
    const midpoint = Math.floor(sample.length / 2);
    const median = sample.length % 2 ? sample[midpoint] : (sample[midpoint - 1] + sample[midpoint]) / 2;
    const price = $('dealPrice').valueAsNumber;
    const area = $('dealArea').valueAsNumber;
    const unitAsk = validPrice(price) && validPrice(area) ? price / area : null;
    const basis = $('sampleBasis').selectedOptions[0].textContent;
    const context = [basis, month.value, sample.length + (turkish ? ' emsal' : ' examples')].join(' · ');
    const range = formatUnitPrice(sample[0]) + '–' + formatUnitPrice(sample.at(-1)) + ' / m²';
    const difference = validPrice(unitAsk) ? formatScenarioPercent(100 * (unitAsk / median - 1), true) : null;
    const note = turkish ? 'Bu küçük örneklem bölgeyi temsil etmeyebilir.' : 'This small sample may not represent the area.';
    summary.innerHTML = '<span>' + escapeHtml(context) + '</span><strong>' + (turkish ? 'Medyan ' : 'Median ') +
      formatUnitPrice(median) + ' / m²</strong><span>' + range + '</span>' +
      (difference ? '<b>' + (turkish ? 'İlanınızın medyandan farkı ' : 'Your asking price vs. median ') + difference + '</b>' : '') +
      '<span>' + note + '</span>';
  }

  function renderDealChecker() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const ui = content.ui || {};
    if (dealDraft.selection !== state.selected) {
      dealDraft.selection = state.selected;
      if (state.selected) {
        dealDraft.zoneId = state.selected.zone?.zone?.id || '';
        dealDraft.checked = false;
      }
    }
    const prompt = dealDraft.zoneId === '' ? '<option value="" selected disabled>' + escapeHtml(dealZonePrompt()) + '</option>' : '';
    const zoneOptions = prompt + zones.map(zone => '<option value="' + escapeHtml(zone.id) + '"' + (zone.id === dealDraft.zoneId ? ' selected' : '') + '>' + escapeHtml(state.lang === 'tr' ? zone.nameTr : zone.nameEn) + '</option>').join('');
    return '<div class="tool-grid"><div class="tool-card"><h3>' + escapeHtml(ui.dealT || content.sections.deal.title) + '</h3><p>' + escapeHtml(ui.dealSub || content.sections.deal.description) + '</p>' +
      '<label>' + escapeHtml(ui.dZone || 'Area') + '<select id="dealZone">' + zoneOptions + '</select></label>' +
      '<div id="dealReference"></div>' +
      '<label>' + escapeHtml(labels.price || ui.dPrice || 'Asking price (USD)') + '<input id="dealPrice" value="' + escapeHtml(dealDraft.price) + '" type="number" step="any" min="0" inputmode="decimal" placeholder="' + escapeHtml(labels.priceExample || 'e.g. 85000') + '"></label>' +
      '<label>' + escapeHtml(labels.size || ui.dArea || 'Size (m²)') + '<input id="dealArea" value="' + escapeHtml(dealDraft.area) + '" type="number" step="any" min="1" inputmode="decimal" placeholder="' + escapeHtml(labels.sizeExample || 'e.g. 70') + '"></label>' +
      renderDealCosts() +
      '<div class="tool-actions"><button type="button" class="primary-action" id="dealCheck">' + escapeHtml(labels.check || ui.dGo || 'Check it') + '</button></div>' +
      '<div id="dealResult" class="tool-result" aria-live="polite"></div></div>' +
      '<div class="tool-card"><section id="buyerComparison"></section><h3>' + escapeHtml(labels.howToRead || 'How to read it') + '</h3><p>' + escapeHtml(content.sections.deal.whatThisMeans) + '</p><div class="tool-note">' + escapeHtml(ui.dCaveat || labels.noAdvice) + '</div></div></div>';
  }

  function editDeal(event) {
    const key = event.target.dataset.cost;
    if (key) dealDraft.costs[key] = event.target.value;
    dealDraft.zoneId = $('dealZone').value;
    dealDraft.price = $('dealPrice').value;
    dealDraft.area = $('dealArea').value;
    dealDraft.checked = false;
    $('dealResult').textContent = '';
    if (event.target.id === 'dealZone') renderDealReferences();
    else updateSampleSummary();
  }

  function checkDeal() {
    const output = $('dealResult');
    const zone = zones.find(item => item.id === $('dealZone')?.value);
    const price = Number($('dealPrice')?.value);
    const area = Number($('dealArea')?.value);
    const ui = atlasCopy().ui || {};
    if (!output) return;
    if (!zone || !price || !area || price <= 0 || area <= 0) {
      const message = zone ? (ui.dNeed || 'Please fill in the price and the size.') : dealZonePrompt();
      output.innerHTML = '<p class="inline-warning">' + escapeHtml(message) + '</p>';
      return;
    }
    const costs = {};
    for (const [key] of DEAL_COST_FIELDS) {
      const field = $('deal' + key);
      if (!field.validity.valid) {
        $('dealCosts').open = true;
        field.focus();
        const warning = state.lang === 'tr'
          ? 'Yüzdeler 0 ile 100 arasında olmalı. Giderler negatif olamaz.'
          : 'Use percentages from 0 to 100 and nonnegative dollar amounts.';
        output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
        return;
      }
      costs[key] = Number(field.value);
    }
    const growth = scenarioGrowth(zone);
    const flows = dealCashFlows(price, growth, costs);
    const perM2 = price / area;
    if (![perM2, ...Object.values(flows)].every(value => Math.abs(value) <= Number.MAX_SAFE_INTEGER)) {
      const warning = state.lang === 'tr' ? 'Bu tutarlar hesaplama için çok büyük.' : 'These amounts are too large to calculate reliably.';
      output.innerHTML = '<p class="inline-warning">' + warning + '</p>';
      return;
    }
    dealDraft.checked = true;
    const range = zone.med;
    let verdict = marketRange(zone);
    if (range) {
      verdict = ui.dFair;
      if (perM2 < range[0]) verdict = ui.dGood;
      if (perM2 > range[1]) verdict = ui.dHigh;
    }
    const market = scenarioOptionLabel(ui, 'market', state.scenarios.market);
    output.innerHTML = '<div class="year-story"><strong>' + escapeHtml(formatUnitPrice(perM2) + ' / m²') + '</strong>' + escapeHtml(verdict) +
      '<p id="dealScenario">' + escapeHtml(market) + ' · 2026–2036 · ' + formatScenarioPercent(growth, true) + ' USD</p>' +
      renderDealCashFlows(flows, costs) + '</div>';
  }

  function comparisonPropertyType(zone) {
    const labels = atlasCopy().labels || {};
    if (!['apt', 'land'].includes(zone.kind)) return state.lang === 'tr' ? 'Tür bilinmiyor' : 'Type unknown';
    return zone.kind === 'land'
      ? (labels.comparisonLand || (state.lang === 'tr' ? 'Arsa' : 'Land'))
      : (labels.comparisonApartment || (state.lang === 'tr' ? 'Daire' : 'Apartment'));
  }

  function comparisonDependency(zone) {
    const labels = atlasCopy().labels || {};
    const factors = Array.isArray(zone.scenarioFactors) ? zone.scenarioFactors.filter(factor => factor.role === 'dependency') : [];
    return factors.length
      ? factors.map(factor => state.lang === 'tr' ? (factor.tr || factor.en) : factor.en).join(' · ')
      : (labels.comparisonNoDependency || (state.lang === 'tr' ? 'Kanıt defterinde adlandırılmış bağımlılık yok.' : 'No named dependency in the evidence ledger.'));
  }

  function comparisonSensitivity(zone) {
    const labels = atlasCopy().labels || {};
    const current = formatScenarioPercent(scenarioGrowth(zone));
    const market = scenarioOptionLabel(atlasCopy().ui, 'market', state.scenarios.market);
    const output = labels.scenarioOutput || (state.lang === 'tr' ? 'örnek büyüme duyarlılığı' : 'illustrative growth sensitivity');
    return market + ' · ' + current + ' ' + output;
  }

  function comparisonFields(zone) {
    const content = atlasCopy();
    const labels = content.labels || {};
    const detail = zone[state.lang] || zone.en;
    return [
      ['entry', labels.comparisonEntry || labels.currentPrice, marketRange(zone)],
      ['type', labels.comparisonType || (state.lang === 'tr' ? 'Mülk türü' : 'Property type'), comparisonPropertyType(zone)],
      ['opportunity', labels.comparisonOpportunity || (state.lang === 'tr' ? 'Ana fırsat' : 'Main opportunity'), detail.thesis || detail.act || '—'],
      ['risk', labels.comparisonRisk || (state.lang === 'tr' ? 'Ana risk' : 'Main risk'), detail.risk || zone.risk || '—'],
      ['evidence', labels.comparisonEvidence || (state.lang === 'tr' ? 'Kanıt durumu' : 'Evidence status'), zoneEvidenceStrength(zone)],
      ['dependency', labels.comparisonDependency || (state.lang === 'tr' ? 'Kritik bağımlılık' : 'Critical dependency'), comparisonDependency(zone)],
      ['sensitivity', labels.comparisonSensitivity || (state.lang === 'tr' ? 'Senaryo duyarlılığı' : 'Scenario sensitivity'), comparisonSensitivity(zone)]
    ];
  }

  function comparisonPlaceHtml(zone, mobile = false) {
    const content = atlasCopy();
    const name = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
    const amount = Number(state.shortlistAmounts[zone.id]);
    const remove = state.lang === 'tr' ? 'Kaldır' : 'Remove';
    const label = (content.labels.amount || 'Amount') + ' (USD)';
    return '<div class="' + (mobile ? 'comparison-mobile-place' : 'comparison-place') + '" data-zone-id="' + escapeHtml(zone.id) + '">' +
      '<strong>' + escapeHtml(name) + '</strong><label>' + escapeHtml(label) + '<span class="sr-only"> · ' + escapeHtml(name) + '</span>' +
      '<input type="number" inputmode="decimal" min="0" step="0.01" data-shortlist-amount="' + escapeHtml(zone.id) + '" value="' + (Number.isFinite(amount) && amount >= 0 ? amount : '') + '"></label>' +
      '<button type="button" class="text-button" data-shortlist-remove="' + escapeHtml(zone.id) + '">' + remove + '<span class="sr-only"> · ' + escapeHtml(name) + '</span></button></div>';
  }

  function renderShortlist(totalOnly = false) {
    const body = $('accordion-shortlist-body');
    if (!body) return;
    const content = atlasCopy();
    const ids = Object.keys(state.shortlist).filter(id => zones.some(zone => zone.id === id));
    $('savedCount').textContent = String(ids.length);
    $('savedCount').hidden = !ids.length;
    if (!ids.length) {
      state.shortlistPage = 1;
      const help = state.lang === 'tr' ? 'Kısa listeniz boş. Haritadan bir yer seçip “Kısa listeye ekle” düğmesine basın.' : 'Your shortlist is empty. Select a place on the map and choose “Add to shortlist”.';
      body.innerHTML = '<div class="shortlist-empty" tabindex="-1">' + help + '</div>';
      return;
    }
    const total = ids.reduce((sum, id) => {
      const amount = Number(state.shortlistAmounts[id]);
      return sum + (Number.isFinite(amount) && amount > 0 ? amount : 0);
    }, 0);
    if (totalOnly) {
      $('shortlistTotal').textContent = formatUnitPrice(total);
      return;
    }
    const pageSize = 3;
    const pageCount = Math.ceil(ids.length / pageSize);
    state.shortlistPage = Math.min(state.shortlistPage || 1, pageCount);
    const start = (state.shortlistPage - 1) * pageSize;
    const comparisonZones = ids.slice(start, start + pageSize).map(id => zones.find(zone => zone.id === id));
    const fields = comparisonZones[0] ? comparisonFields(comparisonZones[0]).map(field => ({ key: field[0], label: field[1] })) : [];
    const desktopHeader = '<div class="comparison-row comparison-header"><span class="comparison-label" aria-hidden="true"></span>' + comparisonZones.map(zone => comparisonPlaceHtml(zone)).join('') + '</div>';
    const desktopRows = fields.map(field => '<div class="comparison-row" data-comparison-criterion="' + escapeHtml(field.key) + '"><strong class="comparison-label">' + escapeHtml(field.label) + '</strong>' + comparisonZones.map(zone => {
      const value = comparisonFields(zone).find(item => item[0] === field.key)?.[2] || '—';
      return '<div class="comparison-value" data-zone-id="' + escapeHtml(zone.id) + '">' + escapeHtml(value) + '</div>';
    }).join('') + '</div>').join('');
    const mobileRows = fields.map(field => '<section class="comparison-criterion" data-comparison-criterion="' + escapeHtml(field.key) + '"><h4>' + escapeHtml(field.label) + '</h4><div class="comparison-values">' + comparisonZones.map(zone => {
      const name = state.lang === 'tr' ? zone.nameTr : zone.nameEn;
      const value = comparisonFields(zone).find(item => item[0] === field.key)?.[2] || '—';
      return '<div class="comparison-value" data-zone-id="' + escapeHtml(zone.id) + '"><strong>' + escapeHtml(name) + '</strong><span>' + escapeHtml(value) + '</span></div>';
    }).join('') + '</div></section>').join('');
    const turkish = state.lang === 'tr';
    const count = ids.length + (turkish ? ' yer' : ids.length === 1 ? ' place' : ' places');
    const summary = '<p class="shortlist-summary"><span>' + escapeHtml(content.labels.saved) + ' · ' + count + '</span>' +
      '<strong>' + escapeHtml(content.labels.total) + ' <output id="shortlistTotal">' + formatUnitPrice(total) + '</output></strong></p>';
    const pager = pageCount > 1 ? '<div class="shortlist-pages">' +
      '<button type="button" class="secondary-action" data-shortlist-page="-1" aria-controls="shortlistComparison" aria-describedby="shortlistPageInfo"' + (start ? '' : ' disabled') + '>' + (turkish ? 'Önceki' : 'Previous') + '</button>' +
      '<span id="shortlistPageInfo">' + (turkish ? 'Sayfa ' : 'Page ') + state.shortlistPage + ' / ' + pageCount + '</span>' +
      '<button type="button" class="secondary-action" data-shortlist-page="1" aria-controls="shortlistComparison" aria-describedby="shortlistPageInfo"' + (state.shortlistPage === pageCount ? ' disabled' : '') + '>' + (turkish ? 'Sonraki' : 'Next') + '</button></div>' : '';
    body.innerHTML = '<div class="tool-card">' + summary + '<p class="comparison-intro">' + escapeHtml(content.labels.comparisonIntro) + '</p>' + pager +
      '<div id="shortlistComparison" class="shortlist-comparison" style="--comparison-count:' + comparisonZones.length + '"><div class="comparison-desktop" role="table">' + desktopHeader + desktopRows +
      '</div><div class="comparison-mobile"><div class="comparison-mobile-places">' + comparisonZones.map(zone => comparisonPlaceHtml(zone, true)).join('') + '</div>' + mobileRows + '</div></div>' +
      '<div class="tool-note">' + escapeHtml(content.labels.noAdvice || 'Not financial advice') + '</div></div>';
  }

  function evidenceLegend() {
    const labels = atlasCopy().labels || {};
    return '<div class="evidence-legend"><strong>' + escapeHtml(tr().evidenceLegend || 'How sure is this?') + '</strong><span><i class="legend-line operational"></i>' + escapeHtml(tr().builtLegend || 'Already built') + '</span><span><i class="legend-line contracted"></i>' + escapeHtml(tr().contractedLegend || 'Being built now') + '</span><span><i class="legend-line programmed"></i>' + escapeHtml(tr().programmedLegend || 'Government plan') + '</span><span><i class="legend-line private-plan"></i>' + escapeHtml(tr().privateLegend || 'Company promise') + '</span></div>';
  }

  function renderSources() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const sourceSection = content.sections.sources || {};
    const priceSources = '<section class="market-methodology"><h3>' + escapeHtml(sourceSection.marketTitle) + '</h3><p>' + escapeHtml(sourceSection.marketBody) + '</p></section>';
    const methodology = '<section class="scenario-methodology"><h3>' + escapeHtml(sourceSection.scenarioMethodTitle || 'How the scenario calculation works') + '</h3><p>' + escapeHtml(sourceSection.scenarioMethodBody || 'Each case applies price shocks to the whole terminal value. The result is illustrative.') + '</p></section>';
    return '<div class="source-list">' + evidenceLegend() + '<p><strong>' + escapeHtml(labels.geography || 'Geography') + ':</strong> ' + escapeHtml(labels.geographyNote || 'Baku and Absheron rayon polygons, local PMTiles basemap, and the offline place gazetteer in data/.') + '</p><p><strong>' + escapeHtml(labels.projects || 'Projects') + ':</strong> ' + escapeHtml(labels.projectsNote || 'Built, funded, planned, and scenario-only labels are kept separate in the shared zone briefs. Planned lines and sensitivities must be verified before any purchase.') + '</p><p><strong>' + escapeHtml(labels.howToReadCircles || 'How to read the circles') + ':</strong> ' + escapeHtml(sourceSection.whatThisMeans) + '</p>' + priceSources + methodology + '<div class="disclaimer-box">' + escapeHtml(content.disclaimer) + '</div></div>';
  }

  function localizeNavigation() {
    const turkish = state.lang === 'tr';
    const names = turkish
      ? { map: 'Harita', scenarios: 'Senaryo', planner: 'Bütçe', shortlist: 'Liste', deal: 'Fiyat' }
      : { map: 'Map', scenarios: 'Scenarios', planner: 'Budget', shortlist: 'Shortlist', deal: 'Check price' };
    $('atlasNav').setAttribute('aria-label', turkish ? 'Harita ve araçlar' : 'Map and tools');
    $('atlasNav').querySelectorAll('[data-tool]').forEach(button => {
      button.querySelector('span').textContent = names[button.dataset.tool];
    });
    const mapActions = turkish
      ? { 'zoom-in': 'Yakınlaştır', 'zoom-out': 'Uzaklaştır', reset: 'Tüm bölgeleri göster' }
      : { 'zoom-in': 'Zoom in', 'zoom-out': 'Zoom out', reset: 'Show all Baku and Absheron' };
    $('mapToolbar').setAttribute('aria-label', turkish ? 'Harita kontrolleri' : 'Map controls');
    $('mapToolbar').querySelectorAll('[data-action]').forEach(button => {
      button.title = mapActions[button.dataset.action];
      button.setAttribute('aria-label', button.title);
    });
    $('langEn')?.setAttribute('aria-pressed', String(!turkish));
    $('langTr')?.setAttribute('aria-pressed', String(turkish));
    $('v2Map').setAttribute('aria-label', turkish ? 'Etkileşimli Bakü ve Abşeron haritası' : 'Interactive Baku and Absheron map');
    $('v2Content').setAttribute('aria-label', turkish ? 'Bakü 2036 araçları' : 'Baku 2036 tools');
  }

  function showTool(id) {
    const target = $(id);
    if (!target?.querySelector('.accordion-summary')) return;
    setAccordion(id, true);
    target.querySelector('.accordion-summary').focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function revealSelection() {
    const panel = $('v2ZoneDrawer');
    panel.scrollTop = 0;
    panel.focus({ preventScroll: true });
    if (isMobileViewport() || panel.getBoundingClientRect().top < $('atlasNav').getBoundingClientRect().bottom) {
      panel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function syncNavigation() {
    const onMap = $('mapShell').getBoundingClientRect().bottom > $('atlasNav').getBoundingClientRect().bottom;
    const activeTool = onMap ? 'map' : state.openAccordion?.replace('accordion-', '');
    for (const button of $('atlasNav').querySelectorAll('[data-tool]')) {
      if (button.dataset.tool === activeTool) button.setAttribute('aria-current', 'location');
      else button.removeAttribute('aria-current');
    }
  }

  function setAccordion(sectionId, forceOpen = false) {
    const target = sectionId ? document.getElementById(sectionId) : null;
    document.querySelectorAll('.v2-accordion').forEach(article => {
      const open = Boolean(target && article === target && (forceOpen || !article.classList.contains('open')));
      article.classList.toggle('open', open);
      const button = article.querySelector('.accordion-summary');
      if (button) button.setAttribute('aria-expanded', String(open));
    });
    state.openAccordion = target && target.classList.contains('open') ? sectionId : null;
    syncNavigation();
  }

  function updatePlannerResults() {
    const budget = plannerBudgetValue();
    if ($('budgetOutput')) $('budgetOutput').textContent = formatMoney(budget);
    if ($('budgetRange')) $('budgetRange').value = String(budget);
    if ($('plannerResults')) $('plannerResults').innerHTML = plannerListHtml(budget);
    if ($('plannerOutOfReachHost')) $('plannerOutOfReachHost').innerHTML = plannerOutOfReachHtml(budget);
    updateLayers();
  }

  function setBudget(value) {
    const budget = Math.max(5000, Math.min(200000, Number(value) || 50000));
    state.plannerBudget = budget;
    updatePlannerResults();
  }

  function setProfile(value) {
    const profiles = atlasCopy().profiles || {};
    const profile = value ? profiles[value] : null;
    if (value && (!profile || !Array.isArray(profile.zones))) return;
    state.profile = value || null;
    state.plannerBudget = profile ? Math.max(5000, Math.min(200000, Number(profile.bud) || 50000)) : null;
    if (profile) {
      profile.zones.forEach(id => { state.shortlist[id] = true; });
      writeLocalObject('baku2036-v2-shortlist', state.shortlist);
      if (profile.zones.includes(state.selected?.zone?.zone?.id)) renderPanel();
      renderShortlist();
    }
    updatePlannerResults();
  }

  function setScenario(key, value) {
    if (!Object.hasOwn(SCENARIO_DEFAULTS, key)) return;
    const nextOption = scenarioOption(key, value);
    const previousOption = state.scenarios[key];
    const zone = state.selected?.zone?.zone;
    const before = zone ? scenarioBreakdown(zone, state.scenarios) : null;
    state.scenarios[key] = nextOption;
    const after = zone ? scenarioBreakdown(zone, state.scenarios) : null;
    state.scenarioAnimation = zone && previousOption !== nextOption ? { zoneId: zone.id, group: key, previousOption, nextOption, from: before.roundedGrowth, to: after.roundedGrowth } : null;
    updateHash();
    updateLayers();
    renderAllContent();
    renderPanel();
    animateScenarioResult(state.scenarioAnimation);
    $(SCENARIO_FIELDS[key])?.focus({ preventScroll: true });
  }

  function stopTimeMachine() {
    if (state.timeTimer) {
      clearInterval(state.timeTimer);
      state.timeTimer = null;
    }
    const button = $('timePlay');
    if (button) button.textContent = atlasCopy().labels.play || 'Play the decade';
  }

  function toggleTimeMachine() {
    const button = $('timePlay');
    if (state.timeTimer) {
      stopTimeMachine();
      return;
    }
    finishCityStory();
    finishTour();
    if (button) button.textContent = atlasCopy().labels.pause || 'Pause';
    state.timeTimer = setInterval(() => {
      const next = state.year >= 2036 ? 2026 : state.year + 1;
      setYear(next);
      if (next === 2026) stopTimeMachine();
    }, reducedMotion ? 1100 : 760);
  }

  function wireContent() {
    document.querySelectorAll('.accordion-summary').forEach(button => button.addEventListener('click', () => setAccordion(button.closest('.v2-accordion').id)));
    $('timeYear')?.addEventListener('input', event => { stopTimeMachine(); pauseCityStory(); setYear(event.target.value); });
    $('timePlay')?.addEventListener('click', toggleTimeMachine);
    $('zoneTourStart')?.addEventListener('click', startTour);
    for (const [group, id] of Object.entries(SCENARIO_FIELDS)) {
      $(id)?.addEventListener('change', event => setScenario(group, event.target.value));
    }
    $('budgetRange')?.addEventListener('input', event => setBudget(event.target.value));
    $('profileSelect')?.addEventListener('change', event => setProfile(event.target.value));
    $('accordion-planner-body')?.addEventListener('click', event => {
      const pick = event.target.closest('[data-pick-zone]');
      if (pick) selectZone(pick.dataset.pickZone);
    });
    $('dealZone')?.addEventListener('change', editDeal);
    $('dealPrice')?.addEventListener('input', editDeal);
    $('dealArea')?.addEventListener('input', editDeal);
    $('dealCosts')?.addEventListener('input', editDeal);
    $('dealCheck')?.addEventListener('click', checkDeal);
    renderDealReferences();
    if (dealDraft.checked) checkDeal();
    const shortlist = $('accordion-shortlist-body');
    shortlist?.addEventListener('input', event => {
      const input = event.target;
      const zoneId = input.dataset.shortlistAmount;
      if (!zoneId || !input.validity.valid) return;
      if (input.value === '') delete state.shortlistAmounts[zoneId];
      else state.shortlistAmounts[zoneId] = input.valueAsNumber;
      writeLocalObject('baku2036-v2-shortlist-amounts', state.shortlistAmounts);
      shortlist.querySelectorAll('[data-shortlist-amount]').forEach(other => {
        if (other !== input && other.dataset.shortlistAmount === zoneId) other.value = input.value;
      });
      renderShortlist(true);
    });
    shortlist?.addEventListener('change', event => {
      const input = event.target;
      const zoneId = input.dataset.shortlistAmount;
      if (zoneId && !input.validity.valid) input.value = state.shortlistAmounts[zoneId] ?? '';
    });
    shortlist?.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.shortlistPage) {
        state.shortlistPage += Number(button.dataset.shortlistPage);
        renderShortlist();
        const sameDirection = shortlist.querySelector('[data-shortlist-page="' + button.dataset.shortlistPage + '"]:enabled');
        (sameDirection || shortlist.querySelector('[data-shortlist-page]:enabled')).focus();
      } else if (button.dataset.shortlistRemove) {
        const selector = button.closest('.comparison-mobile') ? '.comparison-mobile [data-shortlist-remove]' : '.comparison-desktop [data-shortlist-remove]';
        const position = Array.from(shortlist.querySelectorAll(selector)).indexOf(button);
        toggleShortlist(button.dataset.shortlistRemove);
        const remaining = shortlist.querySelectorAll(selector);
        (remaining[Math.min(position, remaining.length - 1)] || shortlist.querySelector('.shortlist-empty')).focus();
      }
    });
  }

  function renderToolGroupLabels() {
    const labels = atlasCopy().labels || {};
    const groups = {
      understand: labels.toolUnderstand || 'Understand',
      plan: labels.toolPlan || 'Plan',
      verify: labels.toolVerify || 'Verify'
    };
    Object.entries(groups).forEach(([group, label]) => { const heading = document.querySelector('[data-tool-group="' + group + '"]'); if (heading) heading.textContent = label; });
  }

  function renderAllContent() {
    const preserveAccordion = state.openAccordion || document.querySelector('.v2-accordion.open')?.id || null;
    renderHowTo();
    const content = atlasCopy();
    const sections = content.sections;
    renderToolGroupLabels();
    const articles = [
      ['accordion-time', sections.time, renderTimeMachine()],
      ['accordion-scenarios', sections.scenarios, renderScenarios()],
      ['accordion-planner', sections.planner, renderPlanner()],
      ['accordion-deal', sections.deal, renderDealChecker()],
      ['accordion-shortlist', sections.shortlist, ''],
      ['accordion-sources', sections.sources, renderSources()]
    ];
    articles.forEach(item => {
      const article = $(item[0]);
      if (article) article.innerHTML = accordionShell(item[0], item[1], item[2]);
    });
    renderShortlist();
    renderYearSliderHint();
    wireContent();
    if (preserveAccordion) setAccordion(preserveAccordion, true);
  }
  function updateHash() {
    const params = new URLSearchParams();
    // Keep a searched place or dropped pin distinct from its nearest investment spot.
    const selected = state.selected;
    if (selected?.place) params.set('place', selected.place.id);
    else if (selected?.explicitZone) params.set('z', selected.explicitZone.id);
    else if (selected) params.set('pin', selected.coords.join(','));
    else if (state.hashPlace) params.set('place', state.hashPlace);
    else if (state.hashPoint) params.set('pin', state.hashPoint.join(','));
    else if (state.hashZone) params.set('z', state.hashZone);
    params.set('y', String(state.year)); params.set('lang', state.lang); params.set('heat', state.heat ? '1' : '0'); params.set('metro', state.metro ? '1' : '0');
    if (!state.admin) params.set('admin', '0');
    if (!state.investments) params.set('investments', '0');
    for (const key of Object.keys(SCENARIO_DEFAULTS)) params.set(key, state.scenarios[key]);
    history.replaceState(null, '', `${location.pathname}${location.search}#${params.toString()}`);
  }

  function readHash() {
    const raw = location.hash.replace(/^#/, '');
    const params = new URLSearchParams(raw);
    if (fixedLanguage) state.lang = fixedLanguage;
    else if (params.get('lang') === 'tr' || params.get('lang') === 'en') state.lang = params.get('lang');
    const year = Number(params.get('y')); if (Number.isInteger(year) && year >= 2026 && year <= 2036) state.year = year;
    if (params.get('heat') === '1' || params.get('heat') === '0') state.heat = params.get('heat') === '1';
    if (params.get('metro') === '1' || params.get('metro') === '0') state.metro = params.get('metro') === '1';
    state.admin = params.get('admin') !== '0';
    state.investments = params.get('investments') !== '0';
    for (const key of Object.keys(SCENARIO_DEFAULTS)) state.scenarios[key] = scenarioOption(key, params.get(key));
    state.hashZone = params.get('z');
    state.hashPlace = params.get('place');
    const point = params.get('pin')?.split(',').map(Number);
    if (point?.length === 2 && point[0] >= 49.20 && point[0] <= 50.75 && point[1] >= 39.85 && point[1] <= 40.75) {
      state.hashPoint = point;
    }
  }

  function setLanguage(lang) {
    if (fixedLanguage) lang = fixedLanguage;
    if (!copy[lang]) return;
    state.lang = lang;
    syncMapGestures();
    const u = tr();
    document.documentElement.lang = lang === 'tr' ? 'tr' : 'en';
    closeSearch();
    $('searchResults').setAttribute('aria-label', lang === 'tr' ? 'Arama sonuçları' : 'Search results');
    const selectedSpot = state.selected?.explicitZone;
    if (selectedSpot && [selectedSpot.nameEn, selectedSpot.nameTr].includes($('placeSearch').value)) {
      $('placeSearch').value = searchName(selectedSpot);
    }
    $('appTitle').textContent = u.title; $('appSubtitle').textContent = u.subtitle; $('showMe').textContent = lang === 'tr' ? 'Harita turu · 1 dk' : 'Map tour · 1 min';
    $('showMe').setAttribute('aria-label', u.showMe);
    $('placeSearch').placeholder = u.search; $('searchLabel').textContent = u.searchLabel; $('yearLabel').textContent = u.year; $('skipMap').textContent = u.skip; $('layersToggle').textContent = u.layers || (state.lang === 'tr' ? 'Katmanlar' : 'Layers');
    localizeNavigation();
    updateMapKey();
    if (state.ready) setMapStatus('ready', u.ready);
    $('clearSelection').textContent = u.clear;
    $('langEn')?.classList.toggle('active', lang === 'en'); $('langTr')?.classList.toggle('active', lang === 'tr');
    document.querySelector('[data-layer="admin"]').textContent = u.rayons; document.querySelector('[data-layer="investments"]').textContent = u.areas; document.querySelector('[data-layer="metro"]').textContent = u.metro; document.querySelector('[data-layer="heat"]').textContent = u.heat;
    document.querySelectorAll('[data-layer]').forEach(button => {
      const active = Boolean(state[button.dataset.layer]);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (state.ready) { updateLayers(); renderPanel(); }
    if ($('mapStatus')?.dataset.status === 'map-visible') setMapStatus('map-visible', u.mapVisible);
    if (state.data) renderAllContent();
    if (state.cityStory.active) renderCityStory();
    if ($('tourOverlay')) renderTourStop();
    renderDataFreshness();
    updateHash();
  }

  function setYear(year) {
    const value = Number(year); if (!Number.isInteger(value) || value < 2026 || value > 2036) return;
    state.year = value;
    if (state.selected) state.selected.station = nearestStation(state.selected.coords);
    $('yearSelect').value = String(value);
    updateLayers();
    renderPanel();
    if ($('timeYear')) $('timeYear').value = String(value);
    if ($('timeYearOutput')) $('timeYearOutput').textContent = String(value);
    if ($('timeStory')) $('timeStory').innerHTML = '<strong>' + value + '</strong>' + escapeHtml(atlasCopy().ui?.tmY?.[String(value)] || '');
    if (state.cityStory.active) {
      const checkpointIndex = cityStoryCheckpointIndex(value);
      if (checkpointIndex >= 0) state.cityStory.index = checkpointIndex;
      renderCityStory();
    }
    updateHash();
  }

  function toggleLayer(layer) {
    if (!['admin', 'investments', 'metro', 'heat'].includes(layer)) return;
    state[layer] = !state[layer];
    const button = document.querySelector(`[data-layer="${layer}"]`); button.classList.toggle('active', state[layer]); button.setAttribute('aria-pressed', String(state[layer]));
    updateLayers(); updateMapKey(); updateHash();
  }

  function updateMapKey() {
    const langTr = state.lang === 'tr';
    const key = (id, active, text) => {
      $(id).parentElement.hidden = !active;
      $(id).textContent = text;
    };
    key('rayonLegend', state.admin, tr().rayonBoundary);
    key('areaLegend', state.investments, langTr
      ? 'Editoryal değerlendirme · Turuncu güçlü aday, mavi oturmuş, yeşil yeni yükselen. Boyut yıla ve senaryoya bağlıdır.'
      : 'Editorial ratings · Orange for high conviction, blue for established, green for frontier. Size varies by year and scenario.');
    key('metroLegend', state.metro, tr().metroLegend);
    key('heatLegend', state.heat, langTr
      ? 'Fiyat değişimi · Kırmızı düşüş, gri yatay, mavi ve yeşil artış'
      : 'Price change · Red for loss, gray for flat, blue to green for gains');
    key('ringLegend', state.selected, langTr ? 'Seçilen noktaya 2, 5 ve 10 km uzaklık' : 'Rings at 2, 5 and 10 km from your selection');
    $('eventsLegend').textContent = langTr
      ? 'Küçük turuncu noktalar · Dolu olanlar seçilen yıla kadar, boş olanlar daha sonraki senaryo olaylarını gösterir.'
      : 'Small orange dots mark scenario events. Filled dots are through the selected year. Outlined dots are later.';
  }

  function setEngaged(value = true) {
    state.engaged = Boolean(value);
    document.body.classList.toggle('engaged', state.engaged);
    document.querySelectorAll('.quiet-controls').forEach(element => element.classList.toggle('is-visible', state.engaged));
  }

  function toggleLayerMenu(force) {
    setEngaged(true);
    const button = $('layersToggle'); const menu = $('layerMenu');
    if (!button || !menu) return;
    const open = typeof force === 'boolean' ? force : !menu.classList.contains('open');
    menu.classList.toggle('open', open); menu.hidden = !open; button.setAttribute('aria-expanded', String(open));
  }

  function cityStoryCheckpointIndex(year) {
    const years = cityCheckpointYears();
    if (!years.length) return -1;
    let index = 0;
    for (let i = 0; i < years.length; i += 1) {
      if (years[i] <= year) index = i;
    }
    return index;
  }

  function cityStoryCaption(year) {
    const years = cityCheckpointYears();
    if (!years.length) return '';
    const checkpointYear = years[Math.max(0, cityStoryCheckpointIndex(year))];
    return atlasCopy().simulation?.checkpoints?.[String(checkpointYear)] || '';
  }

  function cityStoryProjectSummaryText(snapshot) {
    const labels = atlasCopy().labels || {};
    return (labels.whatHappening || 'What is happening?') + ': ' + [
      snapshot.doneProjects + ' ' + statusLabel('done'),
      snapshot.fundedProjects + ' ' + statusLabel('fund'),
      snapshot.plannedProjects + ' ' + statusLabel('plan')
    ].join(' · ');
  }

  function cityStoryEvidenceSummaryText(snapshot) {
    return (tr().evidenceLegend || 'How sure is this?') + ': ' + [
      snapshot.operationalEvidence + ' ' + evidenceStatusLabel('operational'),
      snapshot.contractedEvidence + ' ' + evidenceStatusLabel('contracted'),
      snapshot.programmedEvidence + ' ' + evidenceStatusLabel('programmed'),
      snapshot.privatePlanEvidence + ' ' + evidenceStatusLabel('private-plan')
    ].join(' · ');
  }

  function renderCityStory() {
    const host = $('cityStoryHost');
    if (!host) return;
    if (!state.cityStory.active) {
      host.innerHTML = '';
      return;
    }
    const controls = atlasCopy().simulation?.controls || {};
    const snapshot = citySimulationSnapshot(state.year);
    host.innerHTML = "<section id='cityStory' class='city-story' role='region' aria-live='polite' aria-label='" + escapeHtml(controls.progress || 'City story year') + "'" +
      " data-year='" + snapshot.year + "'" +
      " data-active-events='" + snapshot.activeEvents + "'" +
      " data-future-events='" + snapshot.futureEvents + "'" +
      " data-built-lines='" + snapshot.builtLines + "'" +
      " data-planned-lines='" + snapshot.plannedLines + "'" +
      " data-built-stations='" + snapshot.builtStations + "'" +
      " data-planned-stations='" + snapshot.plannedStations + "'" +
      " data-done-projects='" + snapshot.doneProjects + "'" +
      " data-funded-projects='" + snapshot.fundedProjects + "'" +
      " data-planned-projects='" + snapshot.plannedProjects + "'" +
      " data-operational-evidence='" + snapshot.operationalEvidence + "'" +
      " data-contracted-evidence='" + snapshot.contractedEvidence + "'" +
      " data-programmed-evidence='" + snapshot.programmedEvidence + "'" +
      " data-private-plan-evidence='" + snapshot.privatePlanEvidence + "'>" +
      "<div class='city-story-head'><span class='city-story-kicker'>" + escapeHtml(controls.progress || 'City story year') + "</span><strong class='city-story-year'>" + snapshot.year + "</strong></div>" +
      "<p id='cityStoryCaption'>" + escapeHtml(cityStoryCaption(snapshot.year)) + "</p>" +
      "<p class='city-story-summary' id='cityStoryProjectSummary'>" + escapeHtml(cityStoryProjectSummaryText(snapshot)) + "</p>" +
      "<p class='city-story-summary' id='cityStoryEvidenceSummary'>" + escapeHtml(cityStoryEvidenceSummaryText(snapshot)) + "</p>" +
      "<div class='city-story-actions'><button type='button' class='secondary-action' id='cityStoryPause' aria-pressed='" + String(!state.cityStory.paused) + "'>" + escapeHtml((state.cityStory.paused ? controls.resume : controls.pause) || '') + "</button><button type='button' class='secondary-action' id='cityStorySkip'>" + escapeHtml(controls.skip || '') + "</button><button type='button' class='primary-action' id='cityStoryFinish'>" + escapeHtml(controls.finish || '') + "</button></div>" +
      "</section>";
    $('cityStoryPause')?.addEventListener('click', () => state.cityStory.paused ? resumeCityStory() : pauseCityStory());
    $('cityStorySkip')?.addEventListener('click', skipCityStory);
    $('cityStoryFinish')?.addEventListener('click', finishCityStory);
  }

  function clearCityStoryTimer() {
    if (state.cityStory.timer) {
      clearTimeout(state.cityStory.timer);
      state.cityStory.timer = null;
    }
  }

  function scheduleCityStoryTimer() {
    clearCityStoryTimer();
    if (!state.cityStory.active || state.cityStory.paused) return;
    const years = cityCheckpointYears();
    if (state.cityStory.index >= years.length - 1) return;
    state.cityStory.timer = setTimeout(() => {
      state.cityStory.timer = null;
      skipCityStory();
    }, CITY_STORY_INTERVAL_MS);
  }

  function startCityStory() {
    if (!state.data) return;
    stopTimeMachine();
    finishTour();
    finishCityStory();
    setEngaged(true);
    const years = cityCheckpointYears();
    state.cityStory.active = years.length > 0;
    state.cityStory.paused = false;
    state.cityStory.index = Math.max(0, cityStoryCheckpointIndex(state.year));
    if (years.length) {
      setYear(years[state.cityStory.index]);
      renderCityStory();
      scheduleCityStoryTimer();
    }
  }

  function pauseCityStory() {
    if (!state.cityStory.active) return;
    clearCityStoryTimer();
    state.cityStory.paused = true;
    renderCityStory();
  }

  function resumeCityStory() {
    if (!state.cityStory.active) return;
    state.cityStory.paused = false;
    scheduleCityStoryTimer();
    renderCityStory();
  }

  function skipCityStory() {
    const years = cityCheckpointYears();
    if (!years.length) return;
    clearCityStoryTimer();
    state.cityStory.index = Math.min(state.cityStory.index + 1, years.length - 1);
    setYear(years[state.cityStory.index]);
    state.cityStory.paused = state.cityStory.index >= years.length - 1;
    renderCityStory();
    scheduleCityStoryTimer();
  }

  function finishCityStory() {
    clearCityStoryTimer();
    state.cityStory.active = false;
    state.cityStory.paused = false;
    state.cityStory.index = 0;
    renderCityStory();
    if (state.map) state.map.resize();
  }

  function renderTourStop() {
    const ui = atlasCopy().ui || {}; const stopId = state.tourStops[state.tourIndex];
    const zone = zones.find(item => item.id === stopId); if (zone) selectZone(stopId, false);
    const overlay = $('tourOverlay'); if (!overlay) return;
    const name = zone ? (state.lang === 'tr' ? zone.nameTr : zone.nameEn) : '';
    const story = ui.tour?.[stopId] || '';
    const last = state.tourIndex >= state.tourStops.length - 1;
    overlay.innerHTML = '<div class="tour-card"><div class="tour-kicker">' + escapeHtml(ui.tourStop || 'Stop') + ' ' + (state.tourIndex + 1) + ' / ' + state.tourStops.length + '</div><h2 id="tourTitle">' + escapeHtml(name) + '</h2><p>' + escapeHtml(story) + '</p><button type="button" class="primary-action" data-tour-next>' + escapeHtml(last ? (ui.tourEnd || 'Explore the map') : 'Next') + '</button><button type="button" class="tour-close" data-tour-close>' + escapeHtml(ui.tourExit || 'Close tour') + '</button></div>';
    const nextButton = overlay.querySelector('[data-tour-next]');
    nextButton?.addEventListener('click', () => { if (last) finishTour(); else { state.tourIndex += 1; renderTourStop(); } });
    overlay.querySelector('[data-tour-close]')?.addEventListener('click', finishTour);
    nextButton?.focus({ preventScroll: true });
  }

  function trapTourFocus(event) {
    if (event.key !== 'Tab') return;
    const overlay = $('tourOverlay');
    if (!overlay) return;
    const focusable = [...overlay.querySelectorAll('button:not([disabled])')];
    if (!focusable.length) return;
    const first = focusable[0]; const last = focusable[focusable.length - 1];
    if (!overlay.contains(document.activeElement)) {
      event.preventDefault();
      first.focus({ preventScroll: true });
      return;
    }
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }

  function startTour() {
    if (!state.data) return;
    state.tourReturnFocusId = document.activeElement?.id || 'zoneTourStart';
    stopTimeMachine(); finishCityStory(); setEngaged(true); state.tourIndex = 0;
    let overlay = $('tourOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'tourOverlay';
      overlay.className = 'tour-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'tourTitle');
      overlay.addEventListener('keydown', trapTourFocus);
      document.body.appendChild(overlay);
    }
    renderTourStop();
  }

  function finishTour() {
    const returnFocusId = state.tourReturnFocusId;
    $('tourOverlay')?.remove();
    state.tourReturnFocusId = null;
    const returnTarget = returnFocusId ? $(returnFocusId) : null;
    if (returnTarget) returnTarget.focus({ preventScroll: true });
    if (state.map) state.map.resize();
  }

  function installControls() {
    let mapObserver;
    new ResizeObserver(() => {
      mapObserver?.disconnect();
      mapObserver = new IntersectionObserver(syncNavigation, {
        rootMargin: '-' + $('atlasNav').offsetHeight + 'px 0px 0px'
      });
      mapObserver.observe($('mapShell'));
    }).observe($('atlasNav'));
    $('atlasNav').addEventListener('click', event => {
      const button = event.target.closest('[data-tool]');
      if (!button) return;
      if (button.dataset.tool === 'map') {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
        $('mapShell').focus({ preventScroll: true });
      } else {
        showTool('accordion-' + button.dataset.tool);
      }
    });
    $('selectionJump').addEventListener('click', revealSelection);
    $('browseZones').addEventListener('change', event => selectZone(event.target.value));
    coarsePointer.addEventListener('change', syncMapGestures);
    mobileViewport.addEventListener('change', () => {
      syncMapGestures();
      if (state.ready && state.selected) {
        state.drawerCollapsed = Boolean(state.selected.zone) && isMobileViewport();
        renderPanel();
      }
      state.map?.resize();
    });
    $('showMe')?.addEventListener('click', startCityStory); $('layersToggle')?.addEventListener('click', () => toggleLayerMenu());
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (!$('layerMenu').hidden) {
        toggleLayerMenu(false);
        $('layersToggle').focus({ preventScroll: true });
      } else {
        finishCityStory();
        finishTour();
      }
    });
    const closeLayersOutside = event => {
      if (!$('layerMenu').hidden && !$('mapToolbar').contains(event.target)) toggleLayerMenu(false);
    };
    document.addEventListener('pointerdown', closeLayersOutside);
    document.addEventListener('focusin', closeLayersOutside);
    document.querySelectorAll('.quiet-controls').forEach(element => element.addEventListener('focusin', () => setEngaged(true)));
    $('langEn')?.addEventListener('click', () => { setEngaged(true); setLanguage('en'); }); $('langTr')?.addEventListener('click', () => { setEngaged(true); setLanguage('tr'); });
    $('yearSelect').addEventListener('focus', () => setEngaged(true)); $('yearSelect').addEventListener('change', event => { setEngaged(true); stopTimeMachine(); pauseCityStory(); setYear(event.target.value); });
    $('placeSearch').addEventListener('focus', () => setEngaged(true));
    $('placeSearch').addEventListener('input', event => {
      if (state.timeTimer) stopTimeMachine();
      pauseCityStory();
      renderSearchResults(event.target.value);
    });
    $('placeSearch').addEventListener('click', event => {
      if ($('searchResults').hidden) renderSearchResults(event.target.value);
    });
    $('placeSearch').addEventListener('keydown', handleSearchKey);
    const clearSelection = () => { pauseCityStory(); state.selected = null; $('placeSearch').value = ''; renderPanel(); if (state.data) renderAllContent(); updateSelectionGeometry(); updateHash(); $('v2ZoneDrawer').focus({ preventScroll: true }); };
    const collapseDetails = () => { if (!state.selected) return; state.drawerCollapsed = true; renderPanel(); $('showDetails').focus({ preventScroll: true }); };
    const showDetails = () => { if (!state.selected) return; state.drawerCollapsed = false; renderPanel(); $('collapseDetails').focus({ preventScroll: true }); };
    const toggleEmptyPanel = () => { if (state.selected) return; state.emptyPanelCollapsed = !state.emptyPanelCollapsed; renderPanel(); $('emptyPanelToggle').focus({ preventScroll: true }); };
    $('clearSelection').addEventListener('click', clearSelection); $('closeDetails').addEventListener('click', clearSelection); $('collapseDetails').addEventListener('click', collapseDetails); $('showDetails').addEventListener('click', showDetails);
    $('emptyPanelToggle').addEventListener('click', toggleEmptyPanel);
    document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => {
      if (!state.map) return;
      const action = button.dataset.action;
      if (action === 'zoom-in') state.map.zoomIn({ duration: reducedMotion ? 0 : 220 });
      if (action === 'zoom-out') state.map.zoomOut({ duration: reducedMotion ? 0 : 220 });
      if (action === 'reset') showAllZones(reducedMotion ? 0 : 500);
    }));
    document.querySelectorAll('[data-layer]').forEach(button => button.addEventListener('click', () => toggleLayer(button.dataset.layer)));
    const dismissSearch = event => {
      if (!$('searchResults').hidden && !event.target.closest('.place-lookup')) closeSearch();
    };
    document.addEventListener('pointerdown', dismissSearch);
    document.addEventListener('click', dismissSearch);
    document.addEventListener('focusin', dismissSearch);
  }

  function syncMapGestures() {
    const gestures = state.map?.cooperativeGestures;
    if (!gestures) return;
    const active = isMobileViewport() || coarsePointer.matches;
    if (active && !gestures.isEnabled()) gestures.enable();
    if (!active && gestures.isEnabled()) gestures.disable();
    // MapLibre constructs the help overlay each time cooperative gestures are enabled.
    const help = $('v2Map').querySelector('.maplibregl-mobile-message');
    if (help) help.textContent = state.lang === 'tr'
      ? 'Haritayı hareket ettirmek için iki parmağınızı kullanın'
      : 'Use two fingers to move the map';
  }

  // Persistent padding keeps all camera operations centered in the unobscured map.
  function syncMapPadding(map) {
    const rect = $('v2Map').getBoundingClientRect();
    const panel = $('v2ZoneDrawer').getBoundingClientRect();
    const right = isMobileViewport() ? 0 : Math.max(0, Math.round(rect.right - panel.left));
    if (map.getPadding().right !== right) map.setPadding({ right });
  }

  let showingAllZones = false;
  function showAllZones(duration = 0) {
    if (!state.ready) return;
    const lngs = zones.map(zone => zone.coords[0]);
    const lats = zones.map(zone => zone.coords[1]);
    const bounds = [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
    const rect = $('v2Map').getBoundingClientRect();
    const toolbarBottom = $('layersToggle').getBoundingClientRect().bottom - rect.top;
    const padding = {
      top: Math.min(rect.height / 3, Math.max(32, toolbarBottom + 25)),
      right: 30, bottom: isMobileViewport() ? 84 : 58, left: 30
    };
    state.map.fitBounds(bounds, { padding, duration, linear: true }, { overview: true });
    showingAllZones = true;
  }

  function installMap(maplibregl) {
    const runtimeReady = window.pmtiles && typeof window.pmtiles.Protocol === 'function' && maplibregl && typeof maplibregl.Map === 'function' && typeof maplibregl.addProtocol === 'function';
    if (!runtimeReady || state.map) {
      if (!runtimeReady) reportMapFailure();
      return;
    }
    state.mapReady = false;
    state.overlaysReady = false;
    state.ready = false;
    const protocol = new window.pmtiles.Protocol(); maplibregl.addProtocol('pmtiles', protocol.tile);
    const map = new maplibregl.Map({
      container: 'v2Map', style: createStyle(), center: [49.86, 40.42], zoom: 9.6,
      minZoom: 6, maxZoom: 15.4, dragRotate: false, pitchWithRotate: false,
      cooperativeGestures: isMobileViewport() || coarsePointer.matches,
      attributionControl: { compact: true }
    });
    state.map = map;
    syncMapGestures();
    syncMapPadding(map);
    // Resize an overview to fit. Keep the current center and zoom after exploring.
    map.on('movestart', event => { if (event.originalEvent) showingAllZones = false; });
    map.on('zoomstart', event => { if (!event.overview) showingAllZones = false; });
    map.on('resize', () => {
      syncMapPadding(map);
      if (showingAllZones && !state.selected) showAllZones();
    });
    let mapFailed = false;
    const isBasemapFailure = event => {
      const detail = event?.error || event;
      const status = Number(detail?.status || detail?.statusCode);
      const sourceId = event?.sourceId || event?.source?.id || detail?.sourceId;
      const message = String(detail?.message || detail || '').toLowerCase();
      return sourceId === 'basemap' || status >= 500 || /pmtiles|baku-absheron|bad response code|range request/.test(message);
    };
    const handleMapFailure = event => {
      if (mapFailed || state.map !== map) return;
      mapFailed = true;
      state.map = null;
      reportMapFailure();
      if (event?.error) console.warn('Baku v2 map error', event.error);
      try { map.remove(); } catch (error) { console.warn('Baku v2 map cleanup failed', error); }
    };
    map.on('error', event => {
      if (!state.ready || isBasemapFailure(event)) handleMapFailure(event);
    });
    let mapVisible = false;
    map.on('render', () => {
      if (mapFailed || state.ready || state.dataError || mapVisible) return;
      mapVisible = true;
      setMapStatus('map-visible', tr().mapVisible);
    });
    map.on('load', () => {
      if (mapFailed || state.map !== map) return;
      state.mapReady = true;
      map.on('click', event => { setEngaged(true); identifyLocation(event.lngLat, event.point); });
      ['investment-zones', 'metro-stations', 'admin-fill', 'city-events-active', 'city-events-future'].forEach(layer => { map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; }); });
      if (state.data) installOverlayData();
    });
  }

  function installOverlayData() {
    if (!state.map || !state.mapReady || !state.data || state.overlaysReady) return;
    updateSource('admin', state.data.admin);
    updateSource('admin-labels', adminLabelFeatures(state.data.admin));
    updateSource('investment-zones', featureCollection(investmentFeatures()));
    updateSource('heat', featureCollection(heatFeatures()));
    updateSource('metro-lines', featureCollection(metroLineFeatures()));
    updateSource('metro-stations', featureCollection(metroStationFeatures()));
    updateSource('city-events', featureCollection(cityEventFeatures(state.year)));
    state.overlaysReady = true;
    state.ready = true;
    setMapStatus('ready', tr().ready);
    $('yearSelect').value = String(state.year);
    updateLayers();
    renderPanel();
    const place = state.data.places.find(item => item.id === state.hashPlace);
    if (place) choosePlace(place, false);
    else if (state.hashPoint) {
      const [lng, lat] = state.hashPoint;
      state.map.jumpTo({ center: state.hashPoint, zoom: 12 });
      identifyLocation({ lng, lat }, null);
    } else if (state.hashZone) selectZone(state.hashZone, false);
    else showAllZones();
    state.hashPlace = state.hashPoint = state.hashZone = null;
    updateHash();
  }

  function waitForMapRuntime() {
    const maplibregl = window.__V3MapLibre;
    if (maplibregl) {
      installMap(maplibregl);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error) => {
        if (settled) return;
        settled = true;
        if (state.mapRuntimeTimer) clearTimeout(state.mapRuntimeTimer);
        state.mapRuntimeTimer = null;
        window.removeEventListener('v3-maplibre-ready', onMapLibreReady);
        window.removeEventListener('v3-maplibre-error', onMapLibreError);
        if (error) reject(error); else resolve();
      };
      const runtimeError = () => Object.assign(new Error('MapLibre runtime unavailable'), { code: 'map-runtime' });
      const onMapLibreReady = () => {
        if (window.__V3MapLibre) {
          installMap(window.__V3MapLibre);
          finish();
        } else finish(runtimeError());
      };
      const onMapLibreError = () => {
        reportMapFailure();
        finish(runtimeError());
      };
      window.addEventListener('v3-maplibre-ready', onMapLibreReady, { once: true });
      window.addEventListener('v3-maplibre-error', onMapLibreError, { once: true });
      if (!window.__V3MapLibreLoading && typeof window.__V3LoadMapLibre === 'function') window.__V3LoadMapLibre();
      state.mapRuntimeTimer = setTimeout(() => {
        if (window.__V3MapLibre) {
          installMap(window.__V3MapLibre);
          finish();
        } else {
          reportMapFailure();
          finish(runtimeError());
        }
      }, 30000);
    });
  }

  async function loadData() {
    const [admin, metro, places, zonesData, content] = await Promise.all(['data/admin-absheron-5dp.geojson', 'data/metro.json', 'data/places.json', 'data/zones.json?rev=price-sources-1', 'data/content.json?rev=price-sources-1'].map(path => fetch(path).then(response => { if (!response.ok) throw new Error(path); return response.json(); })));
    validateAdminData(admin);
    validateMetroData(metro);
    validatePlacesData(places);
    hydrateZones(zonesData);
    const data = { admin, metro, places, zones: zonesData, content };
    if (state.hashZone && !zones.some(zone => zone.id === state.hashZone)) state.hashZone = null;
    return data;
  }

  function commitData(data) {
    state.data = data;
    renderDataFreshness();
    loadLocalState();
    renderAllContent();
    for (const button of $('atlasNav').querySelectorAll('[aria-controls]')) button.disabled = false;
    installOverlayData();
  }

  async function boot() {
    if ($('skipMap')) $('skipMap').href = `${location.pathname}#v2ZoneDrawer`;
    readHash();
    if (!state.controlsInstalled) { installControls(); state.controlsInstalled = true; }
    if (!state.map) { state.data = null; zones.length = 0; }
    state.dataError = false;
    state.overlaysReady = false;
    state.ready = false;
    renderNextAction();
    for (const button of $('atlasNav').querySelectorAll('[aria-controls]')) button.disabled = true;
    setLanguage(state.lang); setMapStatus('loading', tr().loading);
    try {
      const [data] = await Promise.all([loadData(), waitForMapRuntime()]);
      commitData(data);
    } catch (error) {
      if (error?.code === 'map-runtime') return;
      state.dataError = true;
      console.error(error); finishCityStory(); setMapStatus('error', ['zone-data-validation', 'data-validation'].includes(error?.code) ? tr().validation : tr().error);
    }
  }

  window.distanceKm = distanceKm;
  window.distanceRing = distanceRing;
  window.identifyLocation = identifyLocation;
  window.searchPlaces = searchPlaces;
  window.setYear = setYear;
  window.setLang = setLanguage;
  window.startTour = startTour;
  window.toggleLayerMenu = toggleLayerMenu;
  if (new URLSearchParams(location.search).get('testHooks') === '1') {
    window.__V3TestHooks = {
      getMapView: () => ({
        zoom: state.map.getZoom(),
        zones: zones.map(({ id, coords }) => {
          const { x, y } = state.map.project(coords);
          return { id, x, y };
        })
      }),
      getLayerFeatures: async () => ({
        investments: (await state.map.getSource('investment-zones').getData()).features.map(feature => feature.properties),
        heat: (await state.map.getSource('heat').getData()).features.map(feature => feature.properties)
      }),
      getMetroFeatures: (year = state.year) => ({
        stations: metroStationFeatures().map(feature => feature.properties),
        activeStations: activeMetroStations(year).map(station => ({ id: station.id, nameEn: station.nameEn, builtYear: station.builtYear, source: station.source, line: station.line, color: station.color })),
        lines: metroLineFeatures().map(feature => feature.properties),
        story: citySimulationSnapshot(year)
      }),
      getScenarioBreakdown: (zoneId, scenarios) => {
        const zone = zones.find(item => item.id === zoneId);
        if (!zone) throw new Error('Unknown zone: ' + zoneId);
        return scenarioBreakdown(zone, scenarios);
      }
    };
  }
  boot();
})();
