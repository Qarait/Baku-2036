import { localizedField, localizedName } from './language.mjs';
import { $, escapeHtml } from './format.mjs';
import { districtPrices } from './price-evidence.mjs';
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
    const localized = item => (localizedField(item, 'claim', state.lang));
    const localizedMeaning = item =>
      localizedField(item, 'investmentMeaning', state.lang);
    const status = item =>
      isCitywideMarketReport(zone, item)
        ? tr().citywideReport + ' · ' + (state.lang === 'az' ? format.formatDate(item.sourceDate) : item.sourceDate)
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
          escapeHtml(localizedField(item, 'source', state.lang)) +
          '</span><span>' +
          escapeHtml((labels.checked || 'Checked') + ' ' + (state.lang === 'az' ? format.formatDate(item.checkedAt) : item.checkedAt)) +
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

  function renderOfficialPlan(zone) {
    const plan = zone.officialPlan;
    const source = plan?.source;
    if (plan?.planId !== 'baku-master-plan-2040' || !plan[state.lang] ||
        !/^https:\/\/arxkom\.gov\.az\//.test(source?.url) || !Array.isArray(source.pages) ||
        !source.pages.length || !source.pages.every(n => Number.isInteger(n) && n > 0 && n <= 226)) return '';
    const pages = source.pages;
    const consecutive = pages.length > 1 && pages.every((page, i) => page === pages[0] + i);
    const reference = consecutive ? pages[0] + '–' + pages.at(-1) : pages.join(', ');
    return (
      '<section class="brief-section official-plan"><h4>' + tr().planTitle + '</h4>' +
      '<p>' + escapeHtml(plan[state.lang]) + '</p><p>' +
      escapeHtml(localizedField(plan, 'caution', state.lang)) + '</p>' +
      '<div class="source-row"><span>' + tr().planPages + ' ' + reference + '</span>' +
      '<a target="_blank" rel="noopener" href="' + escapeHtml(source.url) + '">' +
      tr().openPlan + ' · ARXKOM</a></div></section>'
    );
  }

  function renderScenarioFactors(zone) {
    const labels = atlasCopy().labels || {};
    const factors = Array.isArray(zone.scenarioFactors) ? zone.scenarioFactors : [];
    if (!factors.length) return '';
    const roleLabels = {
      support: labels.factorSupport || tr().factorSupport,
      risk: labels.factorRisk || tr().factorRisk,
      dependency: labels.factorDependency || tr().factorDependency,
      unknown: labels.factorUnknown || tr().factorUnknown
    };
    const evidenceById = new Map(
      state.zones.flatMap(area => (Array.isArray(area.evidence) ? area.evidence : []).map(item => [item.id, item]))
    );
    const cards = factors
      .map(factor => {
        const statement = factor[state.lang] || factor.en;
        const evidenceLinks = factor.evidenceIds
          .map(evidenceId => evidenceById.get(evidenceId))
          .filter(Boolean)
          .map(evidence => {
            const url = /^https?:\/\//i.test(String(evidence.url || '')) ? evidence.url : '#';
            return (
              '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(localizedField(evidence, 'source', state.lang)) + '</a>'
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
          escapeHtml(labels.factorEvidence || tr().factorEvidence) +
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
          tr().factorLedger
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
          escapeHtml(localizedName(item, state.lang)) +
          '</strong><span>' +
          escapeHtml(localPlaceStatusLabel(item.status)) +
          '</span></div>' +
          '<p>' +
          escapeHtml(item[state.lang] || item.en) +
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
    const label = localizedField(event, 'label', state.lang) || event.label;
    if (event.openingDate) {
      const date = format.formatDate(event.openingDate);
      return date + ' · ' + label;
    }
    const schedule =
      event.year > state.year
        ? tr().plannedFor.replace('__YEAR__', event.year)
        : tr().scenarioYear + event.year;
    return schedule + ' · ' + label;
  }

  function formatDistance(value) {
    return value < 1 ? `${Math.round(value * 1000)} m` : (state.lang === 'az' ? value.toFixed(1).replace('.', ',') : value.toFixed(1)) + ' km';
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
        tr().areaNotes +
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
      detail.risk || zone.risk || tr().riskUnknown;
    const caseName = scenarioOptionLabel(ui, 'market', state.scenarios.market);
    const price = escapeHtml(marketRange(zone));
    const yieldText =
      zone.kind === 'apt' && zone.yieldBasis === 'gross' && detail.yield
        ? detail.yield
        : tr().unavailable;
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
      escapeHtml(tr().checkPrice) +
      '</button></div>';
    const compactHtml =
      '<div id="zoneQuickSummary" class="zone-quick-summary" data-zone-id="' +
      escapeHtml(zone.id) +
      '" aria-label="' +
      escapeHtml(labels.quickSummary || tr().quickSummary) +
      '">' +
      '<div class="quick-fact"><small>' +
      escapeHtml(labels.currentPrice) +
      '</small><strong>' +
      price +
      '</strong></div>' +
      '<div class="quick-fact"><small>' +
      escapeHtml(
        labels.possibleUpside ||
          tr().possibleGain
      ) +
      '</small><strong>' +
      escapeHtml(scenarioProjection(zone)) +
      '</strong></div>' +
      '<div class="quick-fact quick-fact-wide"><small>' +
      escapeHtml(labels.mainRisk || tr().mainRisk) +
      '</small><p>' +
      escapeHtml(risk) +
      '</p></div>' +
      '<div class="quick-fact"><small>' +
      escapeHtml(labels.evidenceStrength || tr().evidenceStrength) +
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
      escapeHtml(ui.scen || tr().scenario2036) +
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
      districtPrices(zone, state.lang, format) +
      '<div class="brief-section"><h4>' +
      escapeHtml(labels.whatHappening || 'What is happening?') +
      '</h4><div class="brief-projects">' +
      projectHtml +
      '</div></div>' +
      renderOfficialPlan(zone) +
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
    const zoneName = localizedName(zone, state.lang);
    const heading =
      $('panelTitle').textContent === zoneName
        ? tr().priceOutlook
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
    $('panelKicker').textContent = state.selected ? u.kicker : tr().exploreBaku;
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
        ? tr().areaDetails
        : u.emptyTitle;
      $('panelIntro').hidden = false;
      $('panelNote').hidden = false;
      $('panelIntro').textContent = state.mapUnavailable ? u.directoryPrompt : u.emptyIntro;
      if (state.ready) {
        const name = zone => localizedName(zone, state.lang);
        const areas = [...state.zones].sort((a, b) => name(a).localeCompare(name(b), state.lang));
        $('browseLabel').textContent = tr().investmentAreas;
        const prompt = tr().browseAll.replace('__COUNT__', areas.length);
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
      ? state.lang === 'en' ? selected.admin.nameEn : selected.admin.nameAz || selected.admin.nameEn
      : selected.waterHit
        ? u.noRayon
        : u.unknownDistrict;
    const zoneName = selected.zone?.zone
      ? localizedName(selected.zone.zone, state.lang)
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
      station?.status === 'planned' ? tr().stationScenario + station.builtYear : '';
    const stationName = station
      ? localizedName(station, state.lang) + ' · ' + formatDistance(selected.station.distance) + scenarioYear
      : u.noMetro;
    const placeName = selected.place && localizedName(selected.place, state.lang);
    $('panelTitle').textContent = selected.unverifiedPin ? u.sharedPin : placeName || zoneName;
    $('selectionJump').textContent =
      tr().viewPlace + (placeName || (selectedZone ? zoneName : adminName));
    if (placeName && $('searchResults').hidden) $('placeSearch').value = placeName;
    const eventLabel = selectedCityEventLabel(selected.event);
    const stationLabel = format.stationLabel(selected.place);
    const mapYear = eventLabel ? u.year + ' ' + state.year : state.year;
    $('panelIntro').textContent = selected.unverifiedPin
      ? u.unverifiedPin
      : [stationLabel, adminName, mapYear, eventLabel].filter(Boolean).join(' · ');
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
    $('panelIntro').hidden = collapsed && !selected.event && !stationLabel;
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
