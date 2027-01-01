import { $, escapeHtml } from './format.mjs';
import { distanceKm, CENTRE, AIRPORT } from './geography.mjs';
import { isCitywideMarketReport, isProjectEntry, scenarioGrowth } from './simulation.mjs';

export function createPanel(state, format, { preferences, toggleShortlist, showTool, isMobileViewport, updateMapKey }) {
  const {
    atlasCopy,
    tr,
    statusLabel,
    evidenceStatusLabel,
    zoneEvidenceStrength,
    scenarioOptionLabel,
    scenarioProjection,
    marketRange,
    marketContext,
    comparisonPropertyType
  } = format;

  function renderEvidence(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.evidence) ? zone.evidence : [];
    const safeUrl = item => (/^https?:\/\//i.test(String(item.url || '')) ? item.url : '#');
    const localized = item => (state.lang === 'tr' ? item.claimTr || item.claim : item.claim);
    const localizedMeaning = item =>
      state.lang === 'tr' ? item.investmentMeaningTr || item.investmentMeaning : item.investmentMeaning;
    const status = item =>
      isCitywideMarketReport(zone, item)
        ? (state.lang === 'tr' ? 'Şehir geneli raporu' : 'Citywide report') + ' · ' + item.sourceDate
        : evidenceStatusLabel(item.status);
    const cards = items
      .map(
        item =>
          '<article class="evidence-card evidence-' +
          escapeHtml(item.status) +
          '">' +
          '<div class="evidence-card-head"><span class="evidence-status">' +
          escapeHtml(status(item)) +
          '</span><span class="evidence-confidence">' +
          escapeHtml((labels.confidence || 'Confidence') + ': ' + (labels[item.confidence] || item.confidence)) +
          '</span></div>' +
          '<p class="evidence-claim">' +
          escapeHtml(localized(item)) +
          '</p>' +
          '<p class="evidence-meaning"><strong>' +
          escapeHtml(labels.investmentMeaning || 'What it may mean for property') +
          '</strong> ' +
          escapeHtml(localizedMeaning(item)) +
          '</p>' +
          '<div class="evidence-meta"><span>' +
          escapeHtml(item.source) +
          '</span><span>' +
          escapeHtml((labels.checked || 'Checked') + ' ' + item.checkedAt) +
          '</span><a href="' +
          escapeHtml(safeUrl(item)) +
          '" target="_blank" rel="noopener">' +
          escapeHtml(labels.readSource || 'Read source') +
          '</a></div>' +
          '</article>'
      )
      .join('');
    return (
      '<div class="brief-section evidence-section"><div class="evidence-title-row"><h4>' +
      escapeHtml(tr().evidenceLegend || 'How sure is this?') +
      '</h4><span>' +
      escapeHtml(labels.evidenceHint || 'What is real, who says it, and what it may mean.') +
      '</span></div>' +
      cards +
      '</div>'
    );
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
    const evidenceById = new Map(
      state.zones.flatMap(area => (Array.isArray(area.evidence) ? area.evidence : []).map(item => [item.id, item]))
    );
    const cards = factors
      .map(factor => {
        const statement = state.lang === 'tr' ? factor.tr || factor.en : factor.en;
        const evidenceLinks = factor.evidenceIds
          .map(evidenceId => evidenceById.get(evidenceId))
          .filter(Boolean)
          .map(evidence => {
            const url = /^https?:\/\//i.test(String(evidence.url || '')) ? evidence.url : '#';
            return (
              '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(evidence.source) + '</a>'
            );
          })
          .join(' · ');
        return (
          '<article class="factor-card factor-' +
          escapeHtml(factor.role) +
          '" data-factor-role="' +
          escapeHtml(factor.role) +
          '">' +
          '<div class="factor-card-head"><span class="factor-role">' +
          escapeHtml(roleLabels[factor.role] || factor.role) +
          '</span></div>' +
          '<p class="factor-statement">' +
          escapeHtml(statement) +
          '</p>' +
          '<div class="factor-evidence"><span>' +
          escapeHtml(labels.factorEvidence || (state.lang === 'tr' ? 'Kanıt' : 'Evidence')) +
          '</span> ' +
          evidenceLinks +
          '</div>' +
          '</article>'
        );
      })
      .join('');
    return (
      '<section id="factorLedger" class="brief-section factor-ledger" aria-labelledby="factorLedgerTitle"><div class="factor-ledger-title"><h4 id="factorLedgerTitle">' +
      escapeHtml(
        labels.factorLedger ||
          (state.lang === 'tr'
            ? 'Bu senaryoyu ne destekler veya zayıflatır?'
            : 'What supports or weakens this scenario?')
      ) +
      '</h4></div>' +
      cards +
      '</section>'
    );
  }

  function localPlaceStatusLabel(status) {
    const labels = atlasCopy().labels || {};
    return status === 'open' ? labels.localOpen || 'Open' : labels.localBuilding || 'Being built';
  }

  function renderLocalPlaces(zone) {
    const labels = atlasCopy().labels || {};
    const items = Array.isArray(zone.localPlaces) ? zone.localPlaces : [];
    if (!items.length) return '';
    const cards = items
      .map(
        item =>
          '<article class="local-place-card local-place-' +
          escapeHtml(item.status) +
          '">' +
          '<div class="local-place-head"><strong>' +
          escapeHtml(state.lang === 'tr' ? item.nameTr : item.nameEn) +
          '</strong><span>' +
          escapeHtml(localPlaceStatusLabel(item.status)) +
          '</span></div>' +
          '<p>' +
          escapeHtml(state.lang === 'tr' ? item.tr : item.en) +
          '</p></article>'
      )
      .join('');
    return (
      '<div class="brief-section local-places-section"><h4>' +
      escapeHtml(labels.localPlaces || 'New places nearby') +
      '</h4><div class="local-place-list">' +
      cards +
      '</div></div>'
    );
  }

  function renderNextAction() {
    const host = $('nextAction');
    if (!host) return;
    if (!state.ready || (state.mapUnavailable && !state.selected)) {
      host.hidden = true;
      return;
    }
    const ui = tr();
    const selected = Boolean(state.selected);
    host.hidden = false;
    host.dataset.state = selected ? 'selected' : 'choose';
    $('nextActionLabel').textContent = selected ? ui.guidanceSelectedLabel : ui.guidanceChooseLabel;
    $('nextActionText').textContent = !selected
      ? ui.guidanceChooseText
      : state.selected.zone
        ? ui.guidanceSelectedText
        : state.mapUnavailable
          ? ui.directoryPrompt
          : ui.outsideCoverage;
  }

  function selectedCityEventLabel(event) {
    if (!event) return '';
    const turkish = state.lang === 'tr';
    const label = turkish ? event.labelTr || event.label : event.labelEn || event.label;
    if (event.openingDate) {
      const date = new Date(event.openingDate).toLocaleDateString(turkish ? 'tr-TR' : 'en-GB', {
        timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'
      });
      return date + ' · ' + label;
    }
    const schedule =
      event.year > state.year
        ? turkish
          ? event.year + ' için planlandı'
          : 'Planned for ' + event.year
        : (turkish ? 'Senaryo yılı ' : 'Scenario year ') + event.year;
    return schedule + ' · ' + label;
  }

  function formatDistance(value) {
    return value < 1 ? `${Math.round(value * 1000)} m` : `${value.toFixed(1)} km`;
  }

  function renderZoneDrawer(zoneId) {
    const host = $('zoneBrief');
    // Keep one set of location facts for both standalone pins and area briefs.
    // Move them out of the old brief before replacing its contents.
    const facts = $('locationFacts');
    if (host.contains(facts)) host.before(facts);
    const zone = state.zones.find(item => item.id === zoneId);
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
    const projectHtml = projects
      .filter(isProjectEntry)
      .map(
        project =>
          '<div class="brief-project" data-status="' +
          escapeHtml(project[2] || 'plan') +
          '"><time>' +
          escapeHtml(project[0]) +
          '</time><span><strong>' +
          escapeHtml(statusLabel(project[2])) +
          '</strong><br>' +
          escapeHtml(project[1]) +
          '</span></div>'
      )
      .join('');
    const notes = projects.filter(row => !isProjectEntry(row));
    const notesHtml = notes.length
      ? '<div class="brief-section brief-notes"><h4>' +
        (language === 'tr' ? 'Bölge notları ve kontroller' : 'Area notes and checks') +
        '</h4>' +
        notes.map(([period, text]) => '<p>' + escapeHtml(period) + ' · ' + escapeHtml(text) + '</p>').join('') +
        '</div>'
      : '';
    const checklistHtml = checklist
      .map((item, index) => {
        const checked = preferences.isChecked(zone.id, index);
        return (
          '<label class="zone-check"><input type="checkbox" data-check-key="' +
          index +
          '"' +
          (checked ? ' checked' : '') +
          '><span>' +
          escapeHtml(item) +
          '</span></label>'
        );
      })
      .join('');
    const starred = Boolean(state.shortlist[zone.id]);
    const risk =
      detail.risk || zone.risk || (state.lang === 'tr' ? 'Ana risk belirtilmedi.' : 'Main risk not specified.');
    const caseName = scenarioOptionLabel(ui, 'market', state.scenarios.market);
    const price = escapeHtml(marketRange(zone));
    const yieldText =
      zone.kind === 'apt' && zone.yieldBasis === 'gross' && detail.yield
        ? detail.yield
        : language === 'tr'
          ? 'Veri yok'
          : 'Unavailable';
    const scenarioInsight =
      '<p class="scenario-insight"><strong>' +
      escapeHtml(caseName) +
      ' · 2026–2036 USD</strong><br>' +
      escapeHtml(scenarioGrowth(zone, state.scenarios) === null ? format.noGrowthNote(zone) : labels.scenarioInsight) +
      '</p>';
    const actions =
      '<div class="drawer-actions"><button type="button" class="drawer-action' +
      (starred ? ' starred' : '') +
      '" aria-pressed="' +
      starred +
      '" data-zone-star="' +
      escapeHtml(zone.id) +
      '">' +
      escapeHtml(starred ? labels.remove || 'Remove from shortlist' : labels.add || 'Add to shortlist') +
      '</button>' +
      '<button type="button" class="drawer-action" data-open-tool="accordion-deal">' +
      escapeHtml(state.lang === 'tr' ? 'Fiyatı kontrol et' : 'Check price') +
      '</button></div>';
    const compactHtml =
      '<div id="zoneQuickSummary" class="zone-quick-summary" data-zone-id="' +
      escapeHtml(zone.id) +
      '" aria-label="' +
      escapeHtml(labels.quickSummary || (state.lang === 'tr' ? 'Kısa özet' : 'Quick summary')) +
      '">' +
      '<div class="quick-fact"><small>' +
      escapeHtml(labels.currentPrice) +
      '</small><strong>' +
      price +
      '</strong></div>' +
      '<div class="quick-fact"><small>' +
      escapeHtml(
        labels.possibleUpside ||
          (state.lang === 'tr' ? 'Bu senaryoda olası artış' : 'Possible upside under this scenario')
      ) +
      '</small><strong>' +
      escapeHtml(scenarioProjection(zone)) +
      '</strong></div>' +
      '<div class="quick-fact quick-fact-wide"><small>' +
      escapeHtml(labels.mainRisk || (state.lang === 'tr' ? 'Ana risk' : 'Main risk')) +
      '</small><p>' +
      escapeHtml(risk) +
      '</p></div>' +
      '<div class="quick-fact"><small>' +
      escapeHtml(labels.evidenceStrength || (state.lang === 'tr' ? 'Kanıt gücü' : 'Evidence strength')) +
      '</small><strong>' +
      escapeHtml(zoneEvidenceStrength(zone)) +
      '</strong></div>' +
      '</div>' +
      actions +
      marketContext() +
      scenarioInsight;
    const detailHtml =
      '<div id="zoneDetailContent" class="zone-detail-content" data-zone-id="' +
      escapeHtml(zone.id) +
      '">' +
      '<div class="brief-metrics"><div class="brief-metric"><small>' +
      escapeHtml(ui.entry || labels.currentPrice) +
      '</small><strong>' +
      price +
      '</strong></div>' +
      '<div class="brief-metric"><small>' +
      escapeHtml(ui.scen || (state.lang === 'tr' ? '2036 senaryosu' : '2036 scenario')) +
      '</small><strong>' +
      escapeHtml(scenarioProjection(zone)) +
      '</strong></div>' +
      '<div class="brief-metric"><small>' +
      escapeHtml(ui.yld) +
      '</small><strong>' +
      escapeHtml(yieldText) +
      '</strong></div></div>' +
      actions +
      marketContext() +
      scenarioInsight +
      '<div class="brief-section"><h4>' +
      escapeHtml(labels.whatHappening || 'What is happening?') +
      '</h4><div class="brief-projects">' +
      projectHtml +
      '</div></div>' +
      notesHtml +
      renderLocalPlaces(zone) +
      renderEvidence(zone) +
      renderScenarioFactors(zone) +
      '<div class="brief-section"><h4>' +
      escapeHtml(labels.whyMatters || 'Why this place matters') +
      '</h4><p>' +
      escapeHtml(detail.thesis || '') +
      '</p></div>' +
      '<div class="brief-section"><h4>' +
      escapeHtml(labels.riskQuestion || 'What could go wrong?') +
      '</h4><p>' +
      escapeHtml(risk) +
      '</p></div>' +
      '<div class="brief-section"><h4>' +
      escapeHtml(labels.nextStep || 'A sensible next step') +
      '</h4><p>' +
      escapeHtml(detail.act || zone.act || '') +
      '</p></div>' +
      '<div class="brief-section"><h4>' +
      escapeHtml(labels.checklist || 'Before you buy here') +
      '</h4><div class="brief-checklist">' +
      checklistHtml +
      '</div></div>' +
      '</div>';
    const zoneName = language === 'tr' ? zone.nameTr : zone.nameEn;
    const heading =
      $('panelTitle').textContent === zoneName
        ? language === 'tr'
          ? 'Fiyat ve görünüm'
          : 'Price and outlook'
        : zoneName;
    host.innerHTML =
      '<div class="brief-head" data-zone-id="' +
      escapeHtml(zone.id) +
      '"><h3>' +
      escapeHtml(heading) +
      '</h3><span class="brief-tier">' +
      escapeHtml(comparisonPropertyType(zone)) +
      '</span></div>' +
      (state.drawerCollapsed && isMobileViewport() ? compactHtml : detailHtml);
    host.querySelector('.brief-section')?.before(facts);
    host.hidden = false;
    host.querySelector('[data-zone-star]')?.addEventListener('click', async event => {
      await toggleShortlist(event.currentTarget.dataset.zoneStar, !starred);
      host.querySelector('[data-zone-star]')?.focus({ preventScroll: true });
    });
    host
      .querySelector('[data-open-tool]')
      ?.addEventListener('click', event => showTool(event.currentTarget.dataset.openTool, zone.id));
    host.querySelectorAll('[data-check-key]').forEach(input =>
      input.addEventListener('change', event => {
        preferences.setChecked(zone.id, event.currentTarget.dataset.checkKey, event.currentTarget.checked);
      })
    );
  }

  function renderPanel() {
    const u = tr();
    const turkish = state.lang === 'tr';
    $('panelKicker').textContent = state.selected ? u.kicker : turkish ? 'BAKÜ’YÜ KEŞFEDİN' : 'EXPLORE BAKU';
    $('selectionJump').hidden = !state.selected || state.mapUnavailable;
    if (state.mapUnavailable) {
      for (const button of $('areaDirectory').children) {
        button.setAttribute('aria-pressed', String(state.selectedZone?.id === button.dataset.area));
      }
    }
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
      $('panelTitle').textContent = state.mapUnavailable
        ? turkish
          ? 'Bölge bilgileri'
          : 'Area details'
        : u.emptyTitle;
      $('panelIntro').hidden = false;
      $('panelNote').hidden = false;
      $('panelIntro').textContent = state.mapUnavailable ? u.directoryPrompt : u.emptyIntro;
      if (state.ready) {
        const name = zone => (turkish ? zone.nameTr : zone.nameEn);
        const areas = [...state.zones].sort((a, b) => name(a).localeCompare(name(b), state.lang));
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
    const adminName = selected.admin
      ? state.lang === 'tr'
        ? selected.admin.nameAz || selected.admin.nameEn
        : selected.admin.nameEn
      : selected.waterHit
        ? u.noRayon
        : u.unknownDistrict;
    const zoneName = selected.zone?.zone
      ? state.lang === 'tr'
        ? selected.zone.zone.nameTr
        : selected.zone.zone.nameEn
      : u.noZone;
    const selectedZone = selected.zone?.zone || null;
    if (selectedZone) {
      $('v2ZoneDrawer').dataset.zoneId = selectedZone.id;
      $('showDetails').setAttribute('aria-label', (u.showDetailsFor || u.showDetails) + ' ' + zoneName);
    } else {
      delete $('v2ZoneDrawer').dataset.zoneId;
      $('showDetails').setAttribute('aria-label', u.showDetails);
    }
    const station = selected.station?.station;
    const scenarioYear =
      station?.status === 'planned' ? (turkish ? ' · senaryo ' : ' · scenario ') + station.builtYear : '';
    const stationName = station
      ? (turkish ? station.nameTr : station.nameEn) + ' · ' + formatDistance(selected.station.distance) + scenarioYear
      : u.noMetro;
    const placeName = selected.place && (state.lang === 'tr' ? selected.place.nameTr : selected.place.nameEn);
    $('panelTitle').textContent = selected.unverifiedPin ? u.sharedPin : placeName || zoneName;
    $('selectionJump').textContent =
      (turkish ? 'Ayrıntılar · ' : 'View · ') + (placeName || (selectedZone ? zoneName : adminName));
    if (placeName && $('searchResults').hidden) $('placeSearch').value = placeName;
    const eventLabel = selectedCityEventLabel(selected.event);
    const mapYear = eventLabel ? u.year + ' ' + state.year : state.year;
    $('panelIntro').textContent = selected.unverifiedPin
      ? u.unverifiedPin
      : [adminName, mapYear, eventLabel].filter(Boolean).join(' · ');
    $('rayonMetric').textContent = adminName;
    $('zoneMetric').textContent = selected.unverifiedPin
      ? '—'
      : selected.zone
        ? zoneName + ' · ' + formatDistance(selected.zone.distance)
        : u.noZone;
    $('stationMetric').textContent = stationName;
    $('centreMetric').textContent = formatDistance(distanceKm(selected.coords, CENTRE));
    $('airportMetric').textContent = formatDistance(distanceKm(selected.coords, AIRPORT));
    $('coordinateMetric').textContent = selected.coords[1].toFixed(4) + ', ' + selected.coords[0].toFixed(4);
    $('panelDetailsTitle').hidden = false;
    $('panelGrid').hidden = false;
    $('clearSelection').hidden = false;
    const collapsed = state.drawerCollapsed;
    $('v2ZoneDrawer').classList.toggle('is-collapsed', collapsed);
    $('panelIntro').hidden = collapsed && !selected.event;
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

  function syncChecklist() {
    const host = $('zoneBrief');
    const zone = host.dataset.zoneId;
    if (!zone) return;
    for (const input of host.querySelectorAll('[data-check-key]')) {
      input.checked = preferences.isChecked(zone, input.dataset.checkKey);
    }
  }

  return { renderPanel, syncChecklist };
}
