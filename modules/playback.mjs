import { $, escapeHtml } from './format.mjs';
import { citySimulationSnapshot } from './simulation.mjs';

export function createPlayback(state, format, { reducedMotion, selectZone, setYear, setEngaged, resizeMap }) {
  const { atlasCopy, tr, statusLabel, evidenceStatusLabel } = format;

  const CITY_STORY_YEARS = [2026, 2028, 2030, 2033, 2036];

  const CITY_STORY_INTERVAL_MS = 12000;

  function cityCheckpointYears() {
    const checkpoints = atlasCopy().simulation?.checkpoints || {};
    return CITY_STORY_YEARS.filter(year => checkpoints[String(year)]);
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
    state.timeTimer = setInterval(
      () => {
        const next = state.year >= 2036 ? 2026 : state.year + 1;
        setYear(next);
        if (next === 2026) stopTimeMachine();
      },
      reducedMotion ? 1100 : 760
    );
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
    return format.timelineText(checkpointYear, atlasCopy().simulation?.checkpoints?.[String(checkpointYear)] || '');
  }

  function cityStoryProjectSummaryText(snapshot) {
    const checked = state.data.content.meta?.checked?.[state.lang]?.projectStatus;
    const label = state.lang === 'tr' ? 'Proje durumu' : 'Project status';
    return (
      [label, checked].filter(Boolean).join(' · ') +
      ' — ' +
      [
        snapshot.doneProjects + ' ' + statusLabel('done'),
        snapshot.fundedProjects + ' ' + statusLabel('fund'),
        snapshot.plannedProjects + ' ' + statusLabel('plan')
      ].join(' · ')
    );
  }

  function cityStoryEvidenceSummaryText(snapshot) {
    return (
      (tr().evidenceLegend || 'How sure is this?') +
      ': ' +
      [
        snapshot.operationalEvidence + ' ' + evidenceStatusLabel('operational'),
        snapshot.contractedEvidence + ' ' + evidenceStatusLabel('contracted'),
        snapshot.programmedEvidence + ' ' + evidenceStatusLabel('programmed'),
        snapshot.privatePlanEvidence + ' ' + evidenceStatusLabel('private-plan')
      ].join(' · ')
    );
  }

  function renderCityStory() {
    const host = $('cityStoryHost');
    if (!host) return;
    if (!state.cityStory.active) {
      host.innerHTML = '';
      return;
    }
    const controls = atlasCopy().simulation?.controls || {};
    const snapshot = citySimulationSnapshot(
      { zones: state.zones, metro: state.metroNetwork },
      state.events,
      state.year
    );
    const focused = host.contains(document.activeElement) ? document.activeElement.id : null;
    const last = state.cityStory.index === cityCheckpointYears().length - 1;
    const playback = last
      ? "<button type='button' class='secondary-action' id='cityStoryRestart'>" +
        (state.lang === 'tr' ? 'Turu yeniden başlat' : 'Restart tour') +
        '</button>'
      : "<button type='button' class='secondary-action' id='cityStoryPause' aria-pressed='" +
        String(!state.cityStory.paused) +
        "'>" +
        escapeHtml((state.cityStory.paused ? controls.resume : controls.pause) || '') +
        "</button><button type='button' class='secondary-action' id='cityStorySkip'>" +
        escapeHtml(controls.skip || '') +
        '</button>';
    host.innerHTML =
      "<section id='cityStory' class='city-story' role='region' aria-live='polite' aria-label='" +
      escapeHtml(controls.progress || 'City story year') +
      "'" +
      " data-year='" +
      snapshot.year +
      "'" +
      " data-active-events='" +
      snapshot.activeEvents +
      "'" +
      " data-future-events='" +
      snapshot.futureEvents +
      "'" +
      " data-built-lines='" +
      snapshot.builtLines +
      "'" +
      " data-planned-lines='" +
      snapshot.plannedLines +
      "'" +
      " data-built-stations='" +
      snapshot.builtStations +
      "'" +
      " data-planned-stations='" +
      snapshot.plannedStations +
      "'" +
      " data-done-projects='" +
      snapshot.doneProjects +
      "'" +
      " data-funded-projects='" +
      snapshot.fundedProjects +
      "'" +
      " data-planned-projects='" +
      snapshot.plannedProjects +
      "'" +
      " data-operational-evidence='" +
      snapshot.operationalEvidence +
      "'" +
      " data-contracted-evidence='" +
      snapshot.contractedEvidence +
      "'" +
      " data-programmed-evidence='" +
      snapshot.programmedEvidence +
      "'" +
      " data-private-plan-evidence='" +
      snapshot.privatePlanEvidence +
      "'>" +
      "<div class='city-story-head'><span class='city-story-kicker'>" +
      escapeHtml(controls.progress || 'City story year') +
      "</span><strong class='city-story-year'>" +
      snapshot.year +
      '</strong></div>' +
      "<p id='cityStoryCaption'>" +
      escapeHtml(cityStoryCaption(snapshot.year)) +
      '</p>' +
      "<p class='city-story-summary' id='cityStoryProjectSummary'>" +
      escapeHtml(cityStoryProjectSummaryText(snapshot)) +
      '</p>' +
      "<p class='city-story-summary' id='cityStoryEvidenceSummary'>" +
      escapeHtml(cityStoryEvidenceSummaryText(snapshot)) +
      '</p>' +
      "<div class='city-story-actions'>" +
      playback +
      "<button type='button' class='primary-action' id='cityStoryFinish'>" +
      escapeHtml(controls.finish || '') +
      '</button></div>' +
      '</section>';
    $('cityStoryPause')?.addEventListener('click', () =>
      state.cityStory.paused ? resumeCityStory() : pauseCityStory()
    );
    $('cityStorySkip')?.addEventListener('click', skipCityStory);
    $('cityStoryRestart')?.addEventListener('click', startCityStory);
    $('cityStoryFinish')?.addEventListener('click', finishCityStory);
    if (focused) ($(focused) ?? $('cityStoryRestart') ?? $('cityStoryPause'))?.focus({ preventScroll: true });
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
    state.cityStory.index = state.year >= years.at(-1) ? 0 : Math.max(0, cityStoryCheckpointIndex(state.year));
    if (years.length) {
      setYear(years[state.cityStory.index]);
      scheduleCityStoryTimer();
      $('cityStoryPause')?.focus({ preventScroll: true });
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
    state.cityStory.paused = state.cityStory.index >= years.length - 1;
    setYear(years[state.cityStory.index]);
    scheduleCityStoryTimer();
  }

  function finishCityStory() {
    clearCityStoryTimer();
    if ($('cityStoryHost')?.contains(document.activeElement)) $('showMe')?.focus({ preventScroll: true });
    state.cityStory.active = false;
    state.cityStory.paused = false;
    state.cityStory.index = 0;
    renderCityStory();
    resizeMap();
  }

  function renderTourStop() {
    const ui = atlasCopy().ui || {};
    const stopId = state.tourStops[state.tourIndex];
    const zone = state.zones.find(item => item.id === stopId);
    if (zone) selectZone(stopId, false);
    const overlay = $('tourOverlay');
    if (!overlay) return;
    const name = zone ? (state.lang === 'tr' ? zone.nameTr : zone.nameEn) : '';
    const story = ui.tour?.[stopId] || '';
    const last = state.tourIndex >= state.tourStops.length - 1;
    overlay.innerHTML =
      '<div class="tour-card"><div class="tour-kicker">' +
      escapeHtml(ui.tourStop || 'Stop') +
      ' ' +
      (state.tourIndex + 1) +
      ' / ' +
      state.tourStops.length +
      '</div><h2 id="tourTitle">' +
      escapeHtml(name) +
      '</h2><p>' +
      escapeHtml(story) +
      '</p><button type="button" class="primary-action" data-tour-next>' +
      escapeHtml(last ? ui.tourEnd || 'Explore the map' : state.lang === 'tr' ? 'Sonraki' : 'Next') +
      '</button><button type="button" class="tour-close" data-tour-close>' +
      escapeHtml(ui.tourExit || 'Close tour') +
      '</button></div>';
    const nextButton = overlay.querySelector('[data-tour-next]');
    nextButton?.addEventListener('click', () => {
      if (last) finishTour();
      else {
        state.tourIndex += 1;
        renderTourStop();
      }
    });
    overlay.querySelector('[data-tour-close]')?.addEventListener('click', finishTour);
    nextButton?.focus({ preventScroll: true });
  }

  function trapTourFocus(event) {
    if (event.key !== 'Tab') return;
    const overlay = $('tourOverlay');
    if (!overlay) return;
    const focusable = [...overlay.querySelectorAll('button:not([disabled])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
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
    stopTimeMachine();
    finishCityStory();
    setEngaged(true);
    state.tourIndex = 0;
    let overlay = $('tourOverlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'tourOverlay';
      overlay.className = 'tour-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'tourTitle');
      overlay.addEventListener('keydown', trapTourFocus);
      overlay.addEventListener('click', event => {
        if (event.target === overlay) finishTour();
      });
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
    resizeMap();
  }

  return {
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
  };
}
