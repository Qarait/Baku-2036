import { $, escapeHtml, createFormatters } from './format.mjs';
import { createPanel } from './panel.mjs';
import { createSearch } from './search.mjs';
import { createDealChecker } from './deal-checker.mjs';
import { createShortlist } from './shortlist.mjs';
import { createScenarioView } from './scenario-view.mjs';
import { createPlanner } from './planner.mjs';
import { createPlayback } from './playback.mjs';

// Bind DOM events once. The tool contents are replaced and rebound together on redraw.
export function createInterface(state, display, preferences, actions) {
  const { mobileViewport, coarsePointer, reducedMotion, isMobileViewport } = display;
  const { selectZone, selectPlace, setYear, setLanguage, toggleLayer, toggleShortlist, syncMapGestures } = actions;
  const format = createFormatters(state);
  const { atlasCopy, tr } = format;
  const { renderPanel, syncChecklist } = createPanel(state, format, {
    preferences,
    toggleShortlist,
    showTool: (id, zoneId) => {
      if (id === 'accordion-deal') selectBriefZone(zoneId);
      showTool(id);
    },
    isMobileViewport,
    updateMapKey
  });
  const { searchName, searchPlaces, closeSearch, renderSearchResults, handleSearchKey, choosePlace } = createSearch(
    state,
    format,
    { selectZone, selectPlace, revealSelection }
  );
  const { renderDealChecker, wireDealChecker, selectBriefZone } = createDealChecker(state, format);
  const { renderShortlist, wireShortlist } = createShortlist(state, format, { preferences, toggleShortlist });
  const { renderScenarios, wireScenarios, showScenarioChange } = createScenarioView(state, format, {
    reducedMotion,
    setScenario: actions.setScenario
  });
  const { renderPlanner, wirePlanner, updatePlannerResults, updateSaveMatches } = createPlanner(state, format, actions);
  const {
    startCityStory,
    pauseCityStory,
    finishCityStory,
    startTour,
    finishTour,
    renderTourStop,
    renderCityStory,
    cityStoryCheckpointIndex,
    stopTimeMachine,
    toggleTimeMachine
  } = createPlayback(state, format, { reducedMotion, selectZone, setYear, setEngaged, resizeMap: actions.resizeMap });

  function renderDataFreshness() {
    const host = $('dataFreshness');
    const meta = state.data?.content?.meta;
    if (!host || !meta?.checked) return;
    const dates = meta.checked[state.lang] || meta.checked.en;
    const u = tr();
    host.textContent = [
      u.dataChecked + ' ' + dates.data,
      u.projectStatus + ' ' + dates.projectStatus,
      u.scenarioBaseline + ' ' + dates.scenarioBaseline,
      u.pricesUndated
    ].join(' · ');
    host.dataset.revision = meta.revision || '';
    host.hidden = false;
  }

  function renderDirectory() {
    const name = zone => (state.lang === 'tr' ? zone.nameTr : zone.nameEn);
    const zones = [...state.zones].sort((a, b) => name(a).localeCompare(name(b), state.lang));
    $('directoryTitle').textContent = tr().directoryTitle;
    $('areaDirectory').replaceChildren(
      ...zones.map(zone => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.area = zone.id;
        button.setAttribute('aria-controls', 'v2ZoneDrawer');
        const kind = document.createElement('small');
        kind.textContent = format.comparisonPropertyType(zone);
        button.append(kind, name(zone).replaceAll('·', ' · '));
        button.addEventListener('click', () => selectZone(zone.id));
        return button;
      })
    );
  }

  let statusKey = 'loading';
  function setMapStatus(kind, key) {
    statusKey = key;
    const message = tr()[key];
    const host = $('mapStatus');
    if (!host) return;
    host.classList.toggle('error', kind === 'error');
    host.dataset.status = kind;
    $('showMe').disabled = kind !== 'ready';
    host.textContent = message;
    const directory = kind === 'unavailable';
    $('mapShell').classList.toggle('has-directory', directory);
    $('mapFallback').hidden = !directory;
    $('showMe').hidden = directory;
    if (directory) {
      localizeNavigation();
      $('skipMap').textContent = state.lang === 'tr' ? 'Bölge bilgilerine geç' : 'Skip to area details';
      renderDirectory();
    }
    if (!$('searchResults').hidden) renderSearchResults($('placeSearch').value);
    if (kind === 'error') {
      const retry = document.createElement('button');
      retry.id = 'retryData';
      retry.type = 'button';
      retry.className = 'retry-data';
      retry.textContent = tr().retry || (state.lang === 'tr' ? 'Yeniden deneyin' : 'Retry');
      retry.addEventListener('click', actions.retry);
      host.append(' ', retry);
    }
  }

  function accordionShell(id, section, body) {
    return (
      '<button type="button" class="accordion-summary" aria-expanded="false" aria-controls="' +
      id +
      '-body">' +
      '<span><strong class="accordion-title">' +
      escapeHtml(section.title) +
      '</strong><span class="accordion-description">' +
      escapeHtml(section.description) +
      '</span></span>' +
      '<span class="accordion-chevron" aria-hidden="true">⌄</span></button>' +
      '<div id="' +
      id +
      '-body" class="accordion-body">' +
      body +
      '</div>'
    );
  }

  function renderHowTo() {
    const how = atlasCopy().howTo;
    if (!$('v2HowTo') || !how) return;
    const video = how.video || {};
    const videoHref = 'how-to.html?lang=' + (state.lang === 'tr' ? 'tr' : 'en');
    const videoLabel =
      video.linkLabel || (state.lang === 'tr' ? 'Haritayı nasıl kullanacağınızı izle' : 'Watch how to use the map');
    const videoLink = $('howToVideoLink');
    if (videoLink) {
      videoLink.setAttribute('href', videoHref);
      const videoLabelNode = $('howToVideoLabel');
      videoLink.setAttribute('aria-label', videoLabel);
      if (videoLabelNode) videoLabelNode.textContent = state.lang === 'tr' ? 'Video · 20 sn' : 'Video · 20 sec';
    }
    $('v2HowTo').innerHTML =
      '<h2 id="howToTitle">' +
      escapeHtml(how.title) +
      '</h2><div><p>' +
      escapeHtml(how.intro) +
      '</p><div class="howto-steps">' +
      (how.steps || [])
        .map(
          (step, index) =>
            '<div class="howto-step"><b>' + (index + 1) + '</b><span>' + escapeHtml(step) + '</span></div>'
        )
        .join('') +
      '</div></div>';
  }

  function renderTimeMachine() {
    const content = atlasCopy();
    const ui = content.ui || {};
    const story = format.timelineText(state.year, ui.tmY?.[String(state.year)] || '');
    const playLabel = state.timeTimer ? content.labels.pause || 'Pause' : content.labels.play || 'Play the decade';
    return (
      '<div class="tool-grid"><div class="tool-card"><h3>' +
      escapeHtml(ui.tmTitle || 'Time machine') +
      '</h3><p>' +
      escapeHtml(content.sections.time.whatThisMeans) +
      '</p><div class="year-track"><output id="timeYearOutput">' +
      state.year +
      '</output><input id="timeYear" type="range" min="2026" max="2036" step="1" value="' +
      state.year +
      '" aria-label="' +
      (state.lang === 'tr' ? 'Zaman çizelgesi yılı' : 'Timeline year') +
      '"></div><div class="tool-actions"><button type="button" class="primary-action" id="timePlay">' +
      escapeHtml(playLabel) +
      '</button><button type="button" class="secondary-action" id="zoneTourStart">' +
      escapeHtml(ui.tourBtn || '') +
      '</button></div></div><div class="year-story" id="timeStory"><strong>' +
      state.year +
      '</strong>' +
      escapeHtml(story) +
      '</div></div>'
    );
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

  function evidenceLegend() {
    return (
      '<div class="evidence-legend"><strong>' +
      escapeHtml(tr().evidenceLegend || 'How sure is this?') +
      '</strong><span><i class="legend-line operational"></i>' +
      escapeHtml(tr().builtLegend || 'Already built') +
      '</span><span><i class="legend-line contracted"></i>' +
      escapeHtml(tr().contractedLegend || 'Being built now') +
      '</span><span><i class="legend-line programmed"></i>' +
      escapeHtml(tr().programmedLegend || 'Government plan') +
      '</span><span><i class="legend-line private-plan"></i>' +
      escapeHtml(tr().privateLegend || 'Company promise') +
      '</span></div>'
    );
  }

  function renderSources() {
    const content = atlasCopy();
    const labels = content.labels || {};
    const sourceSection = content.sections.sources || {};
    const priceSources =
      '<section class="market-methodology"><h3>' +
      escapeHtml(sourceSection.marketTitle) +
      '</h3><p>' +
      escapeHtml(sourceSection.marketBody) +
      '</p></section>';
    const methodology =
      '<section class="scenario-methodology"><h3>' +
      escapeHtml(sourceSection.scenarioMethodTitle || 'How the scenario calculation works') +
      '</h3><p>' +
      escapeHtml(
        sourceSection.scenarioMethodBody ||
          'Each case applies price shocks to the whole terminal value. The result is illustrative.'
      ) +
      '</p></section>';
    return (
      '<div class="source-list">' +
      evidenceLegend() +
      '<p><strong>' +
      escapeHtml(labels.geography || 'Geography') +
      ':</strong> ' +
      escapeHtml(
        labels.geographyNote ||
          'Baku and Absheron rayon polygons, local PMTiles basemap, and the offline place gazetteer in data/.'
      ) +
      '</p><p><strong>' +
      escapeHtml(labels.projects || 'Projects') +
      ':</strong> ' +
      escapeHtml(
        labels.projectsNote ||
          'Built, funded, planned, and scenario-only labels are kept separate in the shared zone briefs. Planned lines and sensitivities must be verified before any purchase.'
      ) +
      '</p><p><strong>' +
      escapeHtml(labels.howToReadCircles || 'How to read the circles') +
      ':</strong> ' +
      escapeHtml(sourceSection.whatThisMeans) +
      '</p>' +
      priceSources +
      methodology +
      '<div class="disclaimer-box">' +
      escapeHtml(content.disclaimer) +
      '</div></div>'
    );
  }

  function localizeNavigation() {
    const turkish = state.lang === 'tr';
    const names = turkish
      ? { map: 'Harita', scenarios: 'Senaryo', planner: 'Bütçe', shortlist: 'Liste', deal: 'Fiyat' }
      : { map: 'Map', scenarios: 'Scenarios', planner: 'Budget', shortlist: 'Shortlist', deal: 'Check price' };
    if (state.mapUnavailable) names.map = turkish ? 'Bölgeler' : 'Areas';
    $('atlasNav').setAttribute('aria-label', turkish ? 'Harita ve araçlar' : 'Map and tools');
    $('atlasNav')
      .querySelectorAll('[data-tool]')
      .forEach(button => {
        button.querySelector('span').textContent = names[button.dataset.tool];
      });
    const mapActions = turkish
      ? { 'zoom-in': 'Yakınlaştır', 'zoom-out': 'Uzaklaştır', reset: 'Tüm bölgeleri göster' }
      : { 'zoom-in': 'Zoom in', 'zoom-out': 'Zoom out', reset: 'Show all Baku and Absheron' };
    $('mapToolbar').setAttribute('aria-label', turkish ? 'Harita kontrolleri' : 'Map controls');
    $('mapToolbar')
      .querySelectorAll('[data-action]')
      .forEach(button => {
        button.title = mapActions[button.dataset.action];
        button.setAttribute('aria-label', button.title);
      });
    $('langEn')?.setAttribute('aria-pressed', String(!turkish));
    $('langTr')?.setAttribute('aria-pressed', String(turkish));
    $('v2Map').setAttribute(
      'aria-label',
      turkish ? 'Etkileşimli Bakü ve Abşeron haritası' : 'Interactive Baku and Absheron map'
    );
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

  function renderToolGroupLabels() {
    const labels = atlasCopy().labels || {};
    const groups = {
      understand: labels.toolUnderstand || 'Understand',
      plan: labels.toolPlan || 'Plan',
      verify: labels.toolVerify || 'Verify'
    };
    Object.entries(groups).forEach(([group, label]) => {
      const heading = document.querySelector('[data-tool-group="' + group + '"]');
      if (heading) heading.textContent = label;
    });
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

  function wireContent() {
    document
      .querySelectorAll('.accordion-summary')
      .forEach(button => button.addEventListener('click', () => setAccordion(button.closest('.v2-accordion').id)));
    $('timeYear')?.addEventListener('input', event => {
      stopTimeMachine();
      pauseCityStory();
      setYear(event.target.value);
    });
    $('timePlay')?.addEventListener('click', toggleTimeMachine);
    $('zoneTourStart')?.addEventListener('click', startTour);
    wireScenarios();
    wirePlanner();
    wireDealChecker();
    wireShortlist();
  }

  function renderLanguage() {
    const lang = state.lang;
    const u = tr();
    document.documentElement.lang = lang === 'tr' ? 'tr' : 'en';
    closeSearch();
    $('searchResults').setAttribute('aria-label', lang === 'tr' ? 'Arama sonuçları' : 'Search results');
    const selectedSpot = state.selected?.explicitZone;
    if (selectedSpot && [selectedSpot.nameEn, selectedSpot.nameTr].includes($('placeSearch').value)) {
      $('placeSearch').value = searchName(selectedSpot);
    }
    $('appTitle').textContent = u.title;
    $('appSubtitle').textContent = u.subtitle;
    $('showMe').textContent = lang === 'tr' ? 'Harita turu · 1 dk' : 'Map tour · 1 min';
    $('showMe').setAttribute('aria-label', u.showMe);
    $('placeSearch').placeholder = u.search;
    $('searchLabel').textContent = u.searchLabel;
    $('yearLabel').textContent = u.year;
    $('skipMap').textContent = u.skip;
    $('layersToggle').textContent = u.layers || (state.lang === 'tr' ? 'Katmanlar' : 'Layers');
    localizeNavigation();
    updateMapKey();
    const status = $('mapStatus').dataset.status;
    if (status) setMapStatus(status, statusKey);
    $('clearSelection').textContent = u.clear;
    $('langEn')?.classList.toggle('active', lang === 'en');
    $('langTr')?.classList.toggle('active', lang === 'tr');
    document.querySelector('[data-layer="admin"]').textContent = u.rayons;
    document.querySelector('[data-layer="investments"]').textContent = u.areas;
    document.querySelector('[data-layer="metro"]').textContent = u.metro;
    document.querySelector('[data-layer="heat"]').textContent = u.heat;
    document.querySelectorAll('[data-layer]').forEach(button => {
      const active = Boolean(state[button.dataset.layer]);
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (state.cityStory.active) renderCityStory();
    if ($('tourOverlay')) renderTourStop();
    renderDataFreshness();
  }

  function renderYear() {
    const value = state.year;
    $('yearSelect').value = String(value);
    if ($('timeYear')) $('timeYear').value = String(value);
    if ($('timeYearOutput')) $('timeYearOutput').textContent = String(value);
    if ($('timeStory'))
      $('timeStory').innerHTML =
        '<strong>' +
        value +
        '</strong>' +
        escapeHtml(format.timelineText(value, atlasCopy().ui?.tmY?.[String(value)] || ''));
    if (state.cityStory.active) {
      const checkpointIndex = cityStoryCheckpointIndex(value);
      if (checkpointIndex >= 0) state.cityStory.index = checkpointIndex;
      renderCityStory();
    }
  }

  function renderLayer(layer) {
    const button = document.querySelector(`[data-layer="${layer}"]`);
    button.classList.toggle('active', state[layer]);
    button.setAttribute('aria-pressed', String(state[layer]));
    updateMapKey();
  }

  function updateMapKey() {
    const langTr = state.lang === 'tr';
    const key = (id, active, text) => {
      $(id).parentElement.hidden = !active;
      $(id).textContent = text;
    };
    key('rayonLegend', state.admin, tr().rayonBoundary);
    key(
      'areaLegend',
      state.investments,
      langTr
        ? 'Editoryal değerlendirme · Turuncu güçlü aday, mavi oturmuş, yeşil yeni yükselen. Boyut yıla ve senaryoya bağlıdır.'
        : 'Editorial ratings · Orange for high conviction, blue for established, green for frontier. Size varies by year and scenario.'
    );
    key('metroLegend', state.metro, tr().metroLegend);
    key(
      'heatLegend',
      state.heat,
      langTr
        ? 'Fiyat değişimi · Kırmızı düşüş, gri yatay, mavi ve yeşil artış'
        : 'Price change · Red for loss, gray for flat, blue to green for gains'
    );
    key(
      'ringLegend',
      state.selected,
      langTr ? 'Seçilen noktaya 2, 5 ve 10 km uzaklık' : 'Rings at 2, 5 and 10 km from your selection'
    );
    $('eventsLegend').textContent = langTr
      ? 'Küçük turuncu noktalar · Dolu olanlar seçilen yıla kadar, boş olanlar daha sonraki senaryo olaylarını gösterir.'
      : 'Small orange dots mark scenario events. Filled dots are through the selected year. Outlined dots are later.';
  }

  function setEngaged(value = true) {
    state.engaged = Boolean(value);
    document.body.classList.toggle('engaged', state.engaged);
    document
      .querySelectorAll('.quiet-controls')
      .forEach(element => element.classList.toggle('is-visible', state.engaged));
  }

  function toggleLayerMenu(force) {
    setEngaged(true);
    const button = $('layersToggle');
    const menu = $('layerMenu');
    if (!button || !menu) return;
    const open = typeof force === 'boolean' ? force : !menu.classList.contains('open');
    menu.classList.toggle('open', open);
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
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
    $('skipMap').addEventListener('click', event => {
      event.preventDefault();
      revealSelection();
    });
    $('browseZones').addEventListener('change', event => selectZone(event.target.value));
    coarsePointer.addEventListener('change', syncMapGestures);
    mobileViewport.addEventListener('change', () => {
      syncMapGestures();
      if (state.ready && state.selected) {
        state.drawerCollapsed = Boolean(state.selected.zone) && isMobileViewport();
        renderPanel();
      }
      actions.resizeMap();
    });
    $('showMe')?.addEventListener('click', startCityStory);
    $('layersToggle')?.addEventListener('click', () => toggleLayerMenu());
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
    document
      .querySelectorAll('.quiet-controls')
      .forEach(element => element.addEventListener('focusin', () => setEngaged(true)));
    $('langEn')?.addEventListener('click', () => {
      setEngaged(true);
      setLanguage('en');
    });
    $('langTr')?.addEventListener('click', () => {
      setEngaged(true);
      setLanguage('tr');
    });
    $('yearSelect').addEventListener('focus', () => setEngaged(true));
    $('yearSelect').addEventListener('change', event => {
      setEngaged(true);
      stopTimeMachine();
      pauseCityStory();
      setYear(event.target.value);
    });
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
    const clearSelection = () => {
      $('placeSearch').value = '';
      actions.clearSelection();
      $('v2ZoneDrawer').focus({ preventScroll: true });
    };
    const collapseDetails = () => {
      if (!state.selected) return;
      state.drawerCollapsed = true;
      renderPanel();
      $('showDetails').focus({ preventScroll: true });
    };
    const showDetails = () => {
      if (!state.selected) return;
      state.drawerCollapsed = false;
      renderPanel();
      $('collapseDetails').focus({ preventScroll: true });
    };
    const toggleEmptyPanel = () => {
      if (state.selected) return;
      state.emptyPanelCollapsed = !state.emptyPanelCollapsed;
      renderPanel();
      $('emptyPanelToggle').focus({ preventScroll: true });
    };
    $('clearSelection').addEventListener('click', clearSelection);
    $('closeDetails').addEventListener('click', clearSelection);
    $('collapseDetails').addEventListener('click', collapseDetails);
    $('showDetails').addEventListener('click', showDetails);
    $('emptyPanelToggle').addEventListener('click', toggleEmptyPanel);
    document.querySelectorAll('[data-action]').forEach(button =>
      button.addEventListener('click', () => {
        actions.navigate(button.dataset.action);
      })
    );
    document
      .querySelectorAll('[data-layer]')
      .forEach(button => button.addEventListener('click', () => toggleLayer(button.dataset.layer)));
    const dismissSearch = event => {
      if (!$('searchResults').hidden && !event.target.closest('.place-lookup')) closeSearch();
    };
    document.addEventListener('pointerdown', dismissSearch);
    document.addEventListener('click', dismissSearch);
    document.addEventListener('focusin', dismissSearch);
  }

  function setToolsEnabled(enabled) {
    $('v2Content').inert = !enabled;
    for (const button of $('atlasNav').querySelectorAll('[aria-controls]')) button.disabled = !enabled;
  }

  function resetDrawer(place) {
    if (!place && $('searchResults').hidden) $('placeSearch').value = '';
    $('v2ZoneDrawer').scrollTop = 0;
  }

  $('skipMap').href = location.pathname + '#v2ZoneDrawer';
  installControls();
  return {
    setMapStatus,
    setToolsEnabled,
    setEngaged,
    toggleLayerMenu,
    renderAllContent,
    renderPanel,
    syncChecklist,
    renderDataFreshness,
    renderLayer,
    renderShortlist,
    updatePlannerResults,
    updateSaveMatches,
    showScenarioChange,
    renderLanguage,
    renderYear,
    startTour,
    stopTimeMachine,
    finishTour,
    finishCityStory,
    pauseCityStory,
    revealSelection,
    resetDrawer,
    choosePlace,
    searchPlaces
  };
}
