const { test, expect } = require('@playwright/test');

const dataFiles = [
  'admin-absheron-5dp.geojson',
  'metro.json',
  'places.json',
  'zones.json',
  'content.json'
];

async function waitForMap(page) {
  await expect(page.locator('#v2Map canvas')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#mapStatus')).toHaveText(/Click a location|Coğrafyayı|Məlumat almaq üçün/, { timeout: 30000 });
}

async function clickCenteredPin(page) {
  await page.waitForLoadState('networkidle');
  const map = await page.locator('#v2Map').boundingBox();
  const drawer = await page.locator('#v2ZoneDrawer').boundingBox();
  await page.mouse.click((map.x + drawer.x) / 2, map.y + map.height / 2);
}

async function engage(page) {
  await page.locator('#langTr').focus();
  await expect(page.locator('body')).toHaveClass(/engaged/);
}

test.beforeEach(async ({ page }) => {
  const browserErrors = [];
  page.on('pageerror', error => browserErrors.push(`pageerror: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push(`console: ${message.text()}`);
  });
  page.on('response', response => { if (response.status() >= 400) browserErrors.push(`http ${response.status()}: ${response.url()}`); });
  page.on('close', () => { page.__browserErrors = browserErrors; });
  page.__browserErrors = browserErrors;
});

test.afterEach(async ({ page }) => {
  expect(page.__browserErrors, page.__browserErrors?.join('\n')).toEqual([]);
});

test('root loads a rendered map and tour starts without browser errors', async ({ page }) => {
  await page.goto('./?cache=e2e-root');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await expect(page.locator('#cityStory')).toBeVisible();
  await expect(page).toHaveTitle(/understand property geography/);
  await expect(page.locator('#v2Map')).toHaveAttribute('aria-label', /Interactive Baku/);
});

test('contextual guidance follows readiness, selection, and clear states', async ({ page }) => {
  await page.goto('./?cache=e2e-contextual-guidance#lang=en');
  await expect(page.locator('#nextAction')).toBeHidden();
  await waitForMap(page);

  const guidance = page.locator('#nextAction');
  await expect(guidance).toBeVisible();
  await expect(guidance).toHaveAttribute('role', 'note');
  await expect(guidance).not.toHaveAttribute('aria-live', /.+/);
  await expect(guidance).toHaveAttribute('data-state', 'choose');
  await expect(guidance).toContainText('Search for a place or tap the map.');

  await page.evaluate(() => window.identifyLocation({ lng: 49.877, lat: 40.383 }, null));
  await expect(guidance).toHaveAttribute('data-state', 'selected');
  await expect(guidance).toContainText('Review the evidence and main risk');

  await page.locator('#closeDetails').click();
  await expect(guidance).toHaveAttribute('data-state', 'choose');
  await expect(guidance).toContainText('Search for a place or tap the map.');
});

test('contextual guidance is localized and remains visible in the mobile concise panel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-contextual-guidance-mobile#z=whitecity&y=2030&lang=en');
  await waitForMap(page);

  const guidance = page.locator('#nextAction');
  await expect(page.locator('#v2ZoneDrawer')).toHaveClass(/is-collapsed/);
  await expect(guidance).toBeVisible();
  await expect(guidance).toHaveAttribute('data-state', 'selected');
  await expect(page.locator('#zoneQuickSummary')).toBeVisible();
  await expect(page.locator('#showDetails')).toHaveText('Review evidence and risk');

  await page.locator('#langTr').evaluate(button => button.click());
  await expect(guidance).toHaveAttribute('data-state', 'selected');
  await expect(guidance).toContainText('kanıtları ve ana riski');
  await expect(page.locator('#showDetails')).toHaveText('Kanıt ve riski incele');
});

test('mobile intro exposes the how-to video before the map', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-howto-top');
  await waitForMap(page);
  const link = page.locator('.brand #howToVideoLink');
  await expect(link).toBeVisible();
  const positions = await page.evaluate(() => {
    const linkBox = document.querySelector('.brand #howToVideoLink')?.getBoundingClientRect();
    const mapBox = document.querySelector('#v2Map')?.getBoundingClientRect();
    return { linkBottom: linkBox?.bottom || 0, mapTop: mapBox?.top || 0 };
  });
  expect(positions.linkBottom).toBeLessThanOrEqual(positions.mapTop);
});

test('basemap attribution is visible and links to the OSM copyright page', async ({ page }) => {
  await page.goto('./?cache=e2e-attribution');
  await waitForMap(page);
  const control = page.locator('.maplibregl-ctrl-attrib-inner');
  await expect(control).toContainText('OpenStreetMap contributors');
  await expect(control.locator('a[href="https://www.openstreetmap.org/copyright"]')).toHaveCount(1);
  await expect(page.locator('#attributionNote')).toContainText('Geofabrik');
  await expect(page.locator('#attributionNote a[href="https://www.openstreetmap.org/copyright"]')).toHaveCount(1);
});

test('one-minute tour runs through its stops and exits', async ({ page }) => {
  await page.goto('./?cache=e2e-tour');
  await waitForMap(page);
  await page.locator('#accordion-time .accordion-summary').click();
  await expect(page.locator('#zoneTourStart')).toBeVisible();
  await page.locator('#zoneTourStart').click();
  await expect(page.locator('#tourOverlay')).toBeVisible();
  for (let stop = 0; stop < 5; stop += 1) {
    await page.locator('#tourOverlay [data-tour-next]').click();
  }
  await expect(page.locator('#tourOverlay')).toHaveCount(0);
});

test('tour modal contains keyboard focus and restores the launcher', async ({ page }) => {
  await page.goto('./?cache=e2e-tour-keyboard');
  await waitForMap(page);
  await page.locator('#accordion-time .accordion-summary').click();
  const launcher = page.locator('#zoneTourStart');
  await launcher.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(/White City/i);
  const next = dialog.locator('[data-tour-next]');
  const close = dialog.locator('[data-tour-close]');
  await expect(next).toBeFocused();

  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(next).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(launcher).toBeFocused();
});

test('Show me starts the Baku-wide city story', async ({ page }) => {
  await page.goto('./?cache=e2e-city-story');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await expect(page.locator('#cityStory')).toBeVisible();
  await expect(page.locator('#cityStory')).toHaveAttribute('data-year', '2026');
  await expect(page.locator('#cityStoryCaption')).toContainText('Start here');
});

test('city story can pause, continue, skip, and finish', async ({ page }) => {
  await page.goto('./?cache=e2e-city-controls');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await page.locator('#cityStoryPause').click();
  await expect(page.locator('#cityStoryPause')).toHaveText('Continue');
  await page.locator('#cityStoryPause').click();
  await expect(page.locator('#cityStoryPause')).toHaveText('Pause');
  await page.locator('#cityStorySkip').click();
  await expect(page.locator('#cityStory')).toHaveAttribute('data-year', '2028');
  await page.locator('#cityStoryFinish').click();
  await expect(page.locator('#cityStory')).toHaveCount(0);
  await expect(page.locator('#yearSelect')).toHaveValue('2028');
});

test('dragging the year updates the city story caption and map snapshot', async ({ page }) => {
  await page.goto('./?cache=e2e-city-manual#y=2026&lang=en');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await page.locator('#yearSelect').selectOption('2033');
  await expect(page.locator('#cityStory')).toHaveAttribute('data-year', '2033');
  await expect(page.locator('#cityStoryCaption')).toContainText('story spreads');
});

test('city story controls and caption switch to Turkish', async ({ page }) => {
  await page.goto('./?cache=e2e-city-tr#y=2026&lang=en');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await page.locator('#langTr').click();
  await expect(page.locator('#cityStoryPause')).toHaveText('Duraklat');
  await expect(page.locator('#cityStoryCaption')).toContainText('Buradan başlayın');
});

test('time machine wraps from 2036 and resets its button to Play', async ({ page }) => {
  await page.goto('./?cache=e2e-time-wrap#y=2036&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-time .accordion-summary').click();
  await expect(page.locator('#timeYear')).toHaveValue('2036');
  await page.locator('#timePlay').click();
  await expect(page.locator('#timeYear')).toHaveValue('2026', { timeout: 5000 });
  await expect(page.locator('#timePlay')).toHaveText('Play the decade');
});

test('time machine, city story, and tour playback cannot run concurrently', async ({ page }) => {
  await page.goto('./?cache=e2e-playback-exclusive#y=2026&lang=en');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await expect(page.locator('#cityStory')).toBeVisible();
  await page.locator('#accordion-time .accordion-summary').click();
  await page.locator('#timePlay').click();
  await expect(page.locator('#cityStory')).toHaveCount(0);
  await expect(page.locator('#timePlay')).toHaveText('Pause');
  await page.locator('#zoneTourStart').click();
  await expect(page.locator('#tourOverlay')).toBeVisible();
  await expect(page.locator('#timePlay')).toHaveText('Play the decade');
});

test('city simulation data failure is visible and retryable', async ({ page }) => {
  let failContent = true;
  await page.route('**/data/content.json*', route => failContent ? route.fulfill({ status: 503, body: 'temporary failure' }) : route.continue());
  await page.goto('./?cache=e2e-city-error#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText('couldn’t load');
  await expect(page.locator('#mapStatus')).toContainText('refresh');
  await expect(page.locator('#retryData')).toBeVisible();
  failContent = false;
  await page.locator('#retryData').click();
  await expect(page.locator('#mapStatus')).toContainText('Click a location', { timeout: 30000 });
  page.__browserErrors = [];
});

test('missing MapLibre reports a retryable map error instead of loading forever', async ({ page }) => {
  let failRuntime = true;
  await page.route('**/vendor/maplibre-gl.mjs*', route => failRuntime
    ? route.fulfill({ status: 200, contentType: 'text/javascript', body: 'throw new Error("simulated missing MapLibre");' })
    : route.continue());
  await page.goto('./?cache=e2e-maplibre-missing#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/, { timeout: 15000 });
  await expect(page.locator('#mapStatus')).toContainText('couldn’t load');
  await expect(page.locator('#retryData')).toBeVisible();
  await expect(page.locator('#mapStatus')).not.toContainText('Loading map data');
  failRuntime = false;
  page.__browserErrors = [];
  await page.locator('#retryData').click();
  await expect(page.locator('#mapStatus')).toContainText('Click a location', { timeout: 30000 });
  page.__browserErrors = [];
});

test('slow MapLibre download remains loading and becomes ready after five seconds', async ({ page }) => {
  let delayed = false;
  await page.route('**/vendor/maplibre-gl.mjs*', async route => {
    if (!delayed) {
      delayed = true;
      await new Promise(resolve => setTimeout(resolve, 6500));
    }
    await route.continue();
  });
  await page.goto('./?cache=e2e-maplibre-slow#lang=en');
  await page.waitForTimeout(5500);
  await expect(page.locator('#mapStatus')).not.toHaveClass(/error/);
  await expect(page.locator('#retryData')).toHaveCount(0);
  await expect(page.locator('#mapStatus')).toContainText('Click a location', { timeout: 30000 });
});

test('missing PMTiles reports a retryable map error instead of loading forever', async ({ page }) => {
  await page.route('**/vendor/pmtiles.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await page.goto('./?cache=e2e-pmtiles-missing#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/, { timeout: 15000 });
  await expect(page.locator('#mapStatus')).toContainText('couldn’t load');
  await expect(page.locator('#retryData')).toBeVisible();
  await expect(page.locator('#mapStatus')).not.toContainText('Loading map data');
  page.__browserErrors = [];
});

test('mobile map reports visible progress while a basemap range is delayed', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let delayFirstRange = true;
  await page.route('**/assets/baku-absheron.pmtiles*', async route => {
    if (delayFirstRange) {
      delayFirstRange = false;
      await new Promise(resolve => setTimeout(resolve, 8000));
    }
    await route.continue();
  });
  await page.goto('./?cache=e2e-map-visible-progress#lang=en');
  await expect(page.locator('#v2Map canvas')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#mapStatus')).toHaveAttribute('data-status', 'map-visible');
  await expect(page.locator('#mapStatus')).not.toContainText('Loading map data');
  await expect(page.locator('#mapStatus')).toContainText(/details/i);
  await expect(page.locator('#mapStatus')).toContainText('Click a location', { timeout: 30000 });
});

test('basemap becomes visible before overlay data finishes loading', async ({ page }) => {
  let releaseZones;
  let zonesRequestSeenResolve;
  const zonesRequestSeen = new Promise(resolve => { zonesRequestSeenResolve = resolve; });
  const zonesGate = new Promise(resolve => { releaseZones = resolve; });
  await page.route('**/data/zones.json*', async route => {
    zonesRequestSeenResolve();
    await zonesGate;
    await route.continue();
  });
  await page.goto('./?cache=e2e-progressive-overlays#lang=en');
  await zonesRequestSeen;

  await expect(page.locator('#v2Map canvas')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#mapStatus')).toHaveAttribute('data-status', 'map-visible');
  await expect(page.locator('#mapStatus')).toContainText('loading details');

  releaseZones();
  await expect(page.locator('#mapStatus')).toContainText('Click a location', { timeout: 30000 });
});

test('PMTiles basemap failure reports an error instead of ready', async ({ page }) => {
  let failBasemap = true;
  await page.route('**/assets/baku-absheron.pmtiles*', route => failBasemap ? route.fulfill({ status: 503, body: 'temporary basemap failure' }) : route.continue());
  await page.goto('./?cache=e2e-pmtiles-failure#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/, { timeout: 30000 });
  await expect(page.locator('#mapStatus')).toContainText('couldn’t load');
  await expect(page.locator('#retryData')).toBeVisible();
  await expect(page.locator('#mapStatus')).not.toContainText('Click a location');
  failBasemap = false;
  page.__browserErrors = [];
  await page.locator('#retryData').click();
  await expect(page.locator('#mapStatus')).toContainText('Click a location', { timeout: 30000 });
});

test('deep-linked zone remains selectable after the city story finishes', async ({ page }) => {
  await page.goto('./?cache=e2e-city-regression#z=whitecity&y=2030&lang=tr');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Göster (1 dakika)' }).click();
  await page.locator('#cityStoryFinish').click();
  await expect(page.locator('#panelTitle')).toHaveText('White City / Xətai');
  await expect(page.locator('#yearSelect')).toHaveValue('2030');
  await expect(page.locator('#rayonLegend')).toHaveText('İlçe sınırları');
});

test('city snapshot changes with the selected year', async ({ page }) => {
  await page.goto('./?cache=e2e-city-snapshot#y=2026&lang=en');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  const story = page.locator('#cityStory');
  await expect(story).toHaveAttribute('data-year', '2026');
  const firstActive = await story.getAttribute('data-active-events');
  const firstFuture = await story.getAttribute('data-future-events');
  const firstBuiltLines = await story.getAttribute('data-built-lines');
  const firstPlannedLines = await story.getAttribute('data-planned-lines');
  await page.locator('#cityStorySkip').click();
  await page.locator('#cityStorySkip').click();
  await expect(story).toHaveAttribute('data-year', '2030');
  const laterActive = await story.getAttribute('data-active-events');
  const laterFuture = await story.getAttribute('data-future-events');
  const laterBuiltLines = await story.getAttribute('data-built-lines');
  const laterPlannedLines = await story.getAttribute('data-planned-lines');
  expect(laterActive).not.toBe(firstActive);
  expect(laterFuture).not.toBe(firstFuture);
  expect(laterBuiltLines).not.toBe(firstBuiltLines);
  expect(laterPlannedLines).not.toBe(firstPlannedLines);
  await expect(page.locator('#cityStoryCaption')).not.toBeEmpty();
});

test('city event selection shows a localized event label in the panel', async ({ page }) => {
  await page.goto('./?cache=e2e-city-event#y=2026&lang=en');
  await waitForMap(page);
  await page.evaluate(() => window.identifyLocation({ lng: 49.807, lat: 40.397 }, null, { includeNearbyEvent: true }));
  await expect(page.locator('#panelIntro')).toContainText('opens');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#panelIntro')).toContainText('açılıyor');
});

test('city snapshot includes project and evidence status counts', async ({ page }) => {
  await page.goto('./?cache=e2e-city-snapshot-status#y=2026&lang=en');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  const story = page.locator('#cityStory');
  await expect(story).toHaveAttribute('data-funded-projects', /[1-9]\d*/);
  await expect(story).toHaveAttribute('data-planned-projects', /[1-9]\d*/);
  await expect(story).toHaveAttribute('data-programmed-evidence', /[1-9]\d*/);
  await expect(page.locator('#cityStoryProjectSummary')).toContainText('Planned');
  await expect(page.locator('#cityStoryEvidenceSummary')).toContainText('Government plan');
});
test('year control advances the selected map year', async ({ page }) => {
  await page.goto('./?cache=e2e-year#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#yearSelect').selectOption('2030');
  await expect(page.locator('#yearSelect')).toHaveValue('2030');
  await expect(page).toHaveURL(/#z=whitecity&y=2030&lang=en/);
  await expect(page.locator('#panelIntro')).toContainText('2030');
});

test('search preserves a distant place without attributing another zone’s prices', async ({ page }) => {
  await page.goto('./?cache=e2e-coverage#z=whitecity&lang=en');
  await waitForMap(page);
  await engage(page);
  const search = page.locator('#placeSearch');
  await search.fill('Cheyildagh');
  await search.press('Enter');
  await expect(page.locator('#panelTitle')).toHaveText('Cheyildagh');
  await expect(page.locator('#coordinateMetric')).toHaveText('40.2819, 49.2777');
  await expect(page.locator('#nextActionText')).toContainText('No investment spot within 2 km');
  await expect(page.locator('#zoneBrief')).toBeHidden();
  await expect(page.locator('#dealZone')).toHaveValue('');
  await expect(page).toHaveURL(/#place=idda-2889&/);
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#coordinateMetric')).toHaveText('40.2819, 49.2777');
  await expect(page.locator('#zoneMetric')).toHaveText('No nearby spot');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#panelTitle')).toHaveText('Çeyildağ');
  await expect(page.locator('#nextActionText')).toContainText('2 km içinde');
  await page.locator('#closeDetails').click();
  await expect(page).not.toHaveURL(/place=|z=/);
  await expect(search).toHaveValue('');
});

test('nearby pins keep their own coordinates and the two kilometre cutoff', async ({ page }) => {
  await page.goto('./?cache=e2e-coverage-pin#lang=en');
  await waitForMap(page);
  await page.evaluate(() => window.identifyLocation({ lng: 49.898, lat: 40.383 }, null));
  await expect(page.locator('#zoneMetric')).toHaveText('White City / Khatai · 1.8 km');
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#coordinateMetric')).toHaveText('40.3830, 49.8980');
  await page.evaluate(() => window.identifyLocation({ lng: 49.902, lat: 40.383 }, null));
  await expect(page.locator('#zoneMetric')).toHaveText('No nearby spot');
});

test('growth layers use price growth and year progress', async ({ page }) => {
  await page.goto('./?cache=e2e-growth-layer&testHooks=1#y=2026&lang=en');
  await waitForMap(page);

  const atBaseline = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
  const baselineInvestment = id => atBaseline.investments.find(feature => feature.id === id);
  const baselineHeat = id => atBaseline.heat.find(feature => feature.id === id);

  expect(baselineInvestment('whitecity')).toMatchObject({ growthPct: 35, radius: 15, yearProgress: 0 });
  expect(baselineHeat('bilgah').growthPct).toBe(37.5);
  expect(baselineHeat('bilgah').radius).toBeGreaterThan(baselineHeat('sabail').radius);
  expect(baselineHeat('bilgah').color).not.toBe(baselineHeat('sabail').color);

  await page.locator('#yearSelect').selectOption('2036');
  const at2036 = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
  const futureInvestment = id => at2036.investments.find(feature => feature.id === id);

  expect(futureInvestment('whitecity').yearProgress).toBe(1);
  expect(futureInvestment('whitecity').radius).toBeGreaterThan(baselineInvestment('whitecity').radius);
  expect(futureInvestment('bilgah').radius / baselineInvestment('bilgah').radius)
    .toBeGreaterThan(futureInvestment('sabail').radius / baselineInvestment('sabail').radius);
});

test('deep-linked zone refreshes the scenario tool with its selected output', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-selection#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await expect(page.locator('#scenarioOutput')).toContainText('White City');
  await expect(page.locator('#scenarioOutput')).not.toContainText('Start by choosing a place');
});

test('mobile scenario changes explain the delta and update the selected investment circle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-scenario-animation&testHooks=1#z=whitecity&y=2036&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  const before = await page.evaluate(async () => (await window.__V3TestHooks.getLayerFeatures()).investments.find(feature => feature.id === 'whitecity'));

  await expect(page.locator('#scenarioResultValue')).toHaveText('35%');
  await page.locator('#scenarioOil').selectOption('bad');
  await expect(page.locator('#scenarioDelta')).toContainText('−27 percentage points');
  await expect(page.locator('.scenario-modifier[data-scenario-group="oil"]')).toHaveClass(/is-changed/);
  await expect(page.locator('#scenarioExplanation')).toContainText('Oil money');
  await expect(page.locator('#scenarioExplanation')).toContainText('−27 percentage points');
  await expect(page.locator('#scenarioResultValue')).toHaveText('8%');

  const after = await page.evaluate(async () => (await window.__V3TestHooks.getLayerFeatures()).investments.find(feature => feature.id === 'whitecity'));
  expect(after.radius).toBeLessThan(before.radius);
  await expect(page.locator('#zoneQuickSummary')).toContainText('+8%');
  await page.locator('#showDetails').click();
  await expect(page.locator('.brief-metrics')).toContainText('+8%');
  await page.locator('#scenarioOil').selectOption('norm');
  await page.locator('#scenarioInfra').selectOption('late');
  await expect(page.locator('#scenarioResultValue')).toHaveText('−2.8%');
  await expect(page.locator('.brief-metrics')).toContainText('−2.8%');
  const layers = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
  const selected = layers.investments.find(z => z.id === 'whitecity');
  expect(selected.scenarioGrowth).toBe(-2.8);
  expect(selected.radius).toBeCloseTo(14.58);
  expect(layers.heat.find(z => z.id === 'whitecity').growthPct).toBe(-2.8);
});

test('reduced motion keeps the scenario result final and announces only that final value', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?cache=e2e-scenario-reduced-motion#z=whitecity&y=2036&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioOil').selectOption('bad');

  await expect(page.locator('#scenarioResultValue')).toHaveText('8%');
  await expect(page.locator('#scenarioResultValue')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#scenarioResultValue')).not.toHaveAttribute('data-animating');
  await expect(page.locator('#scenarioOutput > span').first()).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('#scenarioOutput')).toHaveAttribute('aria-live', 'polite');
  await expect(page.locator('#scenarioOutput .sr-only')).toContainText('White City / Khatai: 8%');
});

test('data freshness and year slider explanation are clear in both languages', async ({ page }) => {
  await page.goto('./?cache=e2e-clarity#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('#dataFreshness')).toContainText('Map checked');
  await expect(page.locator('#dataFreshness')).toContainText('Prices undated');
  await expect(page.locator('#dataFreshness')).toContainText('Scenario baseline');
  await page.locator('#accordion-time .accordion-summary').click();
  await expect(page.locator('.year-slider-hint')).toContainText('circles grow');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#dataFreshness')).toContainText('Harita kontrolü');
  await expect(page.locator('#dataFreshness')).toContainText('Fiyat tarihi bilinmiyor');
  await expect(page.locator('.year-slider-hint')).toContainText('daireler');
});

test('clear JSON-load error message tells visitors to refresh', async ({ page }) => {
  await page.route('**/data/zones.json*', route => route.fulfill({ status: 503, body: 'temporary failure' }));
  await page.goto('./?cache=e2e-data-error#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText('couldn’t load');
  await expect(page.locator('#mapStatus')).toContainText('refresh');
  await page.goto('./?cache=e2e-data-error-tr#lang=tr');
  await expect(page.locator('#mapStatus')).toContainText('yenileyin');
  page.__browserErrors = [];
});
test('zone selection shows JSON-backed content and proof cards', async ({ page }) => {
  await page.goto('./?cache=e2e-zone#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('#zoneBrief')).toBeVisible();
  await expect(page.locator('#zoneBrief')).toContainText('$2,500–$4,000 / m²');
  await expect(page.locator('#zoneBrief')).toContainText('+35% scenario');
  await expect(page.locator('#zoneBrief')).toContainText('How sure is this?');
  await expect(page.locator('#zoneBrief')).toContainText('Project sources');
  await expect(page.locator('#zoneBrief')).toContainText('price change comes from the assumptions');
});

test('zone details show evidence-linked qualitative factors without changing scenario output', async ({ page }) => {
  await page.goto('./?cache=e2e-release2-factors#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  const scenarioOutputBefore = await page.locator('#scenarioOutput').textContent();
  if (await page.locator('#showDetails').isVisible()) await page.locator('#showDetails').click();

  await expect(page.locator('#factorLedger')).toContainText('What supports or weakens this scenario?');
  await expect(page.locator('.factor-card[data-factor-role="dependency"]')).toContainText('AIIB / Baku Metro expansion framework');
  await expect(page.locator('.factor-card[data-factor-role="support"]')).toContainText('AtkinsRéalis / Baku White City project');
  await expect(page.locator('#scenarioOutput')).toHaveText(scenarioOutputBefore);

  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#factorLedger')).toContainText('Bu senaryoyu ne destekler veya zayıflatır?');
  await expect(page.locator('.factor-card[data-factor-role="dependency"]')).toContainText('Resmî bir plan veya program');
  await expect(page.locator('.factor-card[data-factor-role="support"]')).toContainText('Adı belirtilen bir yenileme');
});

test('market-context factors stay visibly unknown instead of implying a local price lead', async ({ page }) => {
  for (const zoneId of ['narimanov', 'sabail']) {
    await page.goto(`./?cache=e2e-release2-unknown-${zoneId}#z=${zoneId}&y=2026&lang=en`);
    await waitForMap(page);
    await expect(page.locator('#factorLedger')).toContainText('Evidence gap');
    await expect(page.locator('.evidence-status')).toHaveText('Citywide report · 2026-05-01');
    await expect(page.locator('.factor-card[data-factor-role="unknown"]')).toContainText('citywide context');
    await expect(page.locator('.factor-card[data-factor-role="unknown"]')).not.toContainText('fastest-rising');
  }
});

test('fixed Turkish entry point renders the factor ledger in Turkish', async ({ page }) => {
  await page.goto('./tr/?cache=e2e-release2-fixed-tr#z=whitecity&y=2026');
  await waitForMap(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expect(page.locator('#factorLedger')).toContainText('Bu senaryoyu ne destekler veya zayıflatır?');
  await expect(page.locator('.factor-card[data-factor-role="dependency"]')).toContainText('Resmî bir plan veya program');
});

test('zone details can be closed and reopened', async ({ page }) => {
  await page.goto('./?cache=e2e-zone-close#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('#closeDetails')).toBeVisible();
  await expect(page.locator('#closeDetails')).toHaveText('Close');
  await page.locator('#closeDetails').click();
  await expect(page.locator('#zoneBrief')).toBeHidden();
  await expect(page.locator('#panelGrid')).toBeHidden();
  await expect(page.locator('#closeDetails')).toBeHidden();
  await expect(page.locator('#panelTitle')).toHaveText('Tap a circle to see what’s coming');
  await page.goto('./?cache=e2e-zone-reopen#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('#zoneBrief')).toBeVisible();
  await expect(page.locator('#closeDetails')).toHaveText('Close');
});

test('selected drawer can collapse, reopen, and close in both languages', async ({ page }) => {
  await page.goto('./?cache=e2e-drawer-collapse#z=whitecity&y=2030&lang=tr');
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('White City / Xətai');
  await expect(page.locator('#closeDetails')).toHaveText('Kapat');
  await page.locator('#collapseDetails').click();
  await expect(page.locator('#v2ZoneDrawer')).toHaveClass(/is-collapsed/);
  await expect(page.locator('#zoneBrief')).toBeHidden();
  await expect(page.locator('#panelTitle')).toHaveText('White City / Xətai');
  await expect(page.locator('#showDetails')).toHaveText('Kanıt ve riski incele');
  await page.locator('#showDetails').click();
  await expect(page.locator('#v2ZoneDrawer')).not.toHaveClass(/is-collapsed/);
  await expect(page.locator('#zoneBrief')).toBeVisible();
  await engage(page);
  await page.locator('#langEn').click();
  await expect(page.locator('#closeDetails')).toHaveText('Close');
  await page.locator('#collapseDetails').click();
  await expect(page.locator('#showDetails')).toHaveText('Review evidence and risk');
  await page.locator('#showDetails').click();
  await expect(page.locator('#zoneBrief')).toBeVisible();
  await page.locator('#closeDetails').click();
  await expect(page.locator('#panelTitle')).toHaveText('Tap a circle to see what’s coming');
});

test('mobile selected place starts concise and can reveal full details', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-mobile-summary#z=whitecity&y=2030&lang=en');
  await waitForMap(page);

  await expect(page.locator('#v2ZoneDrawer')).toHaveClass(/is-collapsed/);
  await expect(page.locator('#zoneQuickSummary')).toBeVisible();
  await expect(page.locator('#zoneQuickSummary')).toContainText('Illustrative price');
  await expect(page.locator('#zoneQuickSummary')).toContainText('$2,500–$4,000 / m²');
  await expect(page.locator('#zoneQuickSummary')).toContainText('Price change under this scenario');
  await expect(page.locator('#zoneQuickSummary')).toContainText('+35%');
  await expect(page.locator('#zoneQuickSummary')).toContainText('Main risk');
  await expect(page.locator('#zoneQuickSummary')).toContainText('Evidence strength');
  await expect(page.locator('#panelDetailsTitle')).toBeHidden();
  await expect(page.locator('#panelGrid')).toBeHidden();
  await expect(page.locator('#zoneDetailContent')).toBeHidden();
  await expect(page.locator('#showDetails')).toHaveText('Review evidence and risk');
  await expect(page.locator('#closeDetails')).toHaveText('Close');

  await page.locator('#showDetails').click();
  await expect(page.locator('#v2ZoneDrawer')).not.toHaveClass(/is-collapsed/);
  await expect(page.locator('#panelDetailsTitle')).toHaveText('Location details');
  await expect(page.locator('#panelGrid .metric')).toHaveCount(6);
  await expect(page.locator('#zoneDetailContent')).toBeVisible();
  await expect(page.locator('.evidence-section')).toBeVisible();
  await expect(page.locator('#zoneDetailContent')).toContainText('What could go wrong?');
});

test('zone source insight switches to Turkish', async ({ page }) => {
  await page.goto('./?cache=e2e-zone-insight#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#zoneBrief')).toContainText('Kaynaklar çevrede');
  await expect(page.locator('#zoneBrief')).toContainText('varsayımlara dayanır');
});

test('EN and TR switch visible map language', async ({ page }) => {
  await page.goto('./?cache=e2e-language');
  await waitForMap(page);
  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#rayonLegend')).toHaveText('İlçe sınırları');
  await expect(page.locator('#stationMetricLabel')).toContainText('kuş uçuşu');
  await page.locator('#langEn').click();
  await expect(page.locator('#rayonLegend')).toHaveText('District borders');
});

test('fixed language entry points stay separated', async ({ page }) => {
  await page.goto('./en/?cache=e2e-fixed-en#lang=tr');
  await waitForMap(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#rayonLegend')).toHaveText('District borders');
  await expect(page.locator('.language-switch')).toHaveCount(0);
  await expect(page.locator('#howToVideoLink')).toHaveAttribute('href', 'how-to.html?lang=en');
  await expect(page.locator('#howToVideoLink').evaluate(link => link.href)).resolves.toMatch(/\/how-to\.html\?lang=en$/);

  await page.goto('./tr/?cache=e2e-fixed-tr#lang=en');
  await waitForMap(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expect(page.locator('#rayonLegend')).toHaveText('İlçe sınırları');
  await expect(page.locator('.language-switch')).toHaveCount(0);
  await expect(page.locator('#howToVideoLink')).toHaveAttribute('href', 'how-to.html?lang=tr');
  await expect(page.locator('#howToVideoLink').evaluate(link => link.href)).resolves.toMatch(/\/how-to\.html\?lang=tr$/);
});

test('Turkish tools keep planner, scenario, shortlist, and source copy localized', async ({ page }) => {
  await page.goto('./tr/?cache=e2e-turkish-tools#z=whitecity&y=2026');
  await waitForMap(page);

  await page.locator('#accordion-scenarios .accordion-summary').click();
  const scenarios = page.locator('#accordion-scenarios');
  await expect(scenarios).toContainText('örnek fiyat değişimi');
  await expect(scenarios).not.toContainText('illustrative price change');

  await page.locator('#accordion-planner .accordion-summary').click();
  const planner = page.locator('#accordion-planner');
  await expect(planner).toContainText('Alıcı profili');
  await expect(planner).toContainText('Bu bütçeyle ulaşılabilenler');
  await expect(planner).not.toContainText('Buyer profile');
  await expect(planner).not.toContainText('About ');
  await expect(planner).not.toContainText('Below rough entry point');

  await page.locator('#accordion-deal .accordion-summary').click();
  await expect(page.locator('#accordion-deal')).toContainText('Nasıl okunur?');
  await expect(page.locator('#accordion-deal')).not.toContainText('How to read it');

  await page.locator('#zoneBrief [data-zone-star]').click();
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const shortlist = page.locator('#accordion-shortlist');
  await expect(shortlist).toContainText('Toplam');
  await expect(shortlist).toContainText('Tutar');
  await expect(shortlist).not.toContainText('Total:');
  await expect(shortlist).not.toContainText('Amount');

  await page.locator('#accordion-sources .accordion-summary').click();
  const sources = page.locator('#accordion-sources');
  await expect(sources).toContainText('Coğrafya');
  await expect(sources).toContainText('Projeler');
  await expect(sources).toContainText('Daireleri nasıl okumalı?');
  await expect(sources).not.toContainText('Geography');
  await expect(sources).not.toContainText('How to read the circles');
});

test('Turkish investment timelines preserve the meaning of their English counterparts', async ({ request }) => {
  const response = await request.get('./data/zones.json');
  const zones = await response.json();
  const byId = Object.fromEntries(zones.map(zone => [zone.id, zone]));
  expect(byId.whitecity.tr.inv[0][1]).toBe('Yeşil Hat Y14–Y17 istasyonları resmî genişleme programında; tasarım çalışmaları sürüyor ve açılış yaklaşık 2030 için hedefleniyor');
  expect(byId.mardakan.tr.inv[1][1]).toBe('Planlanan demiryolu restorasyonu ve bölgesel merkez yönelimi, kuzeydoğuya erişim durumunu güçlendiriyor');
  expect(byId.mardakan.tr.inv[2][1]).toBe('Çevre metro hattı konsepti uzun vadeli; yakın vadeli bir taahhüt olarak kullanılmamalı');
  expect(byId.hovsan.tr.inv[2][1]).toBe('Demiryolu restorasyonu veya yol programının teyidi, pratik giriş tetikleyicisidir');
  expect(byId.zikh.tr.inv[0][1]).toBe('Doğu kıyısındaki lojistik ve bağlantı iyileştirmeleri bir tezdir; ölçülmüş bir göç rakamı değildir');
});

test('English tool copy preserves punctuation and square-metre units', async ({ request }) => {
  const response = await request.get('./data/content.json');
  const content = await response.json();
  expect(content.en.sections.time.title).toBe('Watch the decade: 2026–2036');
  expect(content.en.sections.deal.description).toBe('Enter the asking price and size to compare the listing’s price per m² with an illustrative range.');
  expect(content.en.sections.deal.whatThisMeans).toBe('A low price can reflect the property’s condition, location or legal status.');
  expect(content.en.sections.sources.description).toBe('Understand where the map comes from and what it can—and cannot—tell you.');
  expect(content.en.labels.size).toBe('Size (m²)');
});

test('silent how-to walkthrough attachment opens a localized video page', async ({ page }) => {
  await page.goto('./?cache=e2e-howto-video');
  await waitForMap(page);
  const link = page.locator('#howToVideoLink');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener');
  await expect(link).toHaveAttribute('href', 'how-to.html?lang=en');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(link).toHaveAttribute('href', 'how-to.html?lang=tr');

  await page.goto('./how-to.html?lang=tr');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expect(page.locator('#howToPageTitle')).toHaveText('Harita nasıl kullanılır?');
  const video = page.locator('#howToVideo');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('controls', '');
  await expect(video).toHaveAttribute('playsinline', '');
  await expect(video).toHaveAttribute('preload', 'metadata');
  await expect(video).not.toHaveAttribute('autoplay', '');
  await expect(video.locator('track')).toHaveCount(0);
  const duration = await video.evaluate(element => new Promise((resolve, reject) => {
    const finish = () => Number.isFinite(element.duration) && element.duration > 0 ? resolve(element.duration) : reject(new Error('video duration is not available'));
    if (element.readyState >= 1) finish();
    else {
      element.addEventListener('loadedmetadata', finish, { once: true });
      element.addEventListener('error', () => reject(new Error('video failed to load')), { once: true });
    }
  }));
  expect(duration).toBeLessThanOrEqual(20);
});

test('deal checker returns a verdict', async ({ page }) => {
  await page.goto('./?cache=e2e-deal#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-deal .accordion-summary').click();
  await page.locator('#dealPrice').fill('200000');
  await page.locator('#dealArea').fill('70');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).not.toBeEmpty();
  await expect(page.locator('#dealResult')).toContainText(/rough|price|range|deal/i);
});

test('deal checker removes stale results when the listing or zone changes', async ({ page }) => {
  await page.goto('./?cache=e2e-deal-edit#z=whitecity&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-deal .accordion-summary').click();
  const result = page.locator('#dealResult');
  await page.locator('#dealPrice').fill('200000');
  await page.locator('#dealArea').fill('70');
  await page.locator('#dealCheck').click();
  await expect(result).toContainText('$270,000');
  await page.locator('#dealZone').selectOption('yasamal');
  await expect(result).toBeEmpty();
  await page.locator('#dealValue').fill('200000');
  await page.locator('#dealCheck').click();
  await expect(result).toContainText('$265,000');
  await page.locator('#dealValue').fill('');
  await page.locator('#dealPrice').fill('40000');
  await expect(result).toBeEmpty();
  await page.locator('#dealCheck').click();
  await expect(result).toContainText('$53,000');
  await page.locator('#dealArea').fill('80');
  await expect(result).toBeEmpty();
});

test('deal checker keeps the manual area and recalculates across scenario and language changes', async ({ page }) => {
  await page.goto('./?cache=e2e-deal-draft#z=whitecity&lang=en');
  await waitForMap(page);
  const toggle = page.locator('#accordion-deal .accordion-summary');
  await toggle.click();
  await page.locator('#dealZone').selectOption('zikh');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('$79,500');
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioOil').selectOption('bad');
  await toggle.click();
  await expect(page.locator('#dealResult')).toContainText('$63,600');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#dealZone')).toHaveValue('zikh');
  await expect(page.locator('#dealPrice')).toHaveValue('60000');
  await expect(page.locator('#dealArea')).toHaveValue('100');
  await expect(page.locator('#dealResult')).toContainText('$63.600');
  await page.evaluate(() => window.identifyLocation({ lng: 49.755, lat: 40.455 }, null));
  await expect(page.locator('#dealZone')).toHaveValue('khirdalan');
  await expect(page.locator('#dealResult')).toBeEmpty();
});

test('deal checker requires an explicit area for a location outside the mapped zones', async ({ page }) => {
  await page.goto('./?cache=e2e-deal-uncovered#z=whitecity&lang=en');
  await waitForMap(page);
  await page.evaluate(() => window.identifyLocation({ lng: 49.20, lat: 40.70 }, null));
  await page.locator('#accordion-deal .accordion-summary').click();
  await expect(page.locator('#dealZone')).toHaveValue('');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toHaveText('Choose an area');
  await page.locator('#dealZone').selectOption('zikh');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('$79,500');
});

test('deep link opens the correct zone, year, and language', async ({ page }) => {
  await page.goto('./?cache=e2e-deep-link#z=whitecity&y=2030&lang=tr');
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('White City / Xətai');
  await expect(page.locator('#panelIntro')).toContainText('2030');
  await expect(page.locator('#yearSelect')).toHaveValue('2030');
  await expect(page.locator('#rayonLegend')).toHaveText('İlçe sınırları');
  await expect(page).toHaveURL(/#z=whitecity&y=2030&lang=tr/);
});

test('all five runtime data files load as JSON', async ({ request }) => {
  for (const file of dataFiles) {
    const response = await request.get(`./data/${file}`);
    expect(response.ok(), `${file} status ${response.status()}`).toBeTruthy();
    await expect(response.json(), `${file} must contain valid JSON`).resolves.toBeTruthy();
  }
});

test('city simulation content has five bilingual checkpoints and controls', async ({ request }) => {
  const response = await request.get('./data/content.json');
  const content = await response.json();
  const years = ['2026', '2028', '2030', '2033', '2036'];
  for (const language of ['en', 'tr']) {
    expect(Object.keys(content[language].simulation.checkpoints)).toEqual(years);
    for (const year of years) expect(content[language].simulation.checkpoints[year]).not.toBe('');
    for (const key of ['pause', 'resume', 'skip', 'finish', 'progress']) {
      expect(content[language].simulation.controls[key]).not.toBe('');
    }
  }
});

test('Mohammadi and Narimanov proof copy stays within its cited evidence', async ({ request }) => {
  const [contentResponse, zonesResponse] = await Promise.all([
    request.get('./data/content.json'),
    request.get('./data/zones.json')
  ]);
  const content = await contentResponse.json();
  const zones = await zonesResponse.json();
  const narimanov = zones.find(zone => zone.id === 'narimanov');
  const mohammadi = zones.find(zone => zone.id === 'mohammadi');
  const visibleCopy = [
    content.en.ui.proof.mohammadi,
    content.en.ui.proof.narimanov,
    content.en.ui.tour.mohammadi,
    content.tr.ui.proof.mohammadi,
    content.tr.ui.proof.narimanov,
    content.tr.ui.tour.mohammadi,
    narimanov.en.thesis,
    narimanov.tr.thesis,
    mohammadi.en.thesis,
    mohammadi.tr.thesis,
    mohammadi.en.inv[0][1],
    mohammadi.tr.inv[0][1],
    mohammadi.inv[0][1]
  ].join(' ');

  expect(visibleCopy).not.toMatch(/more than anywhere|prices jumped|\+20%|fastest in the city|led the entire city|repriced sharply|repriced it/i);
  expect(visibleCopy).not.toMatch(/her yerden çok|%20 arttı|şehrin en hızlısı|herkesten çok|kəskin bahalaşdı|pahalandıran|fiyatlar fırladı/i);
  expect(content.en.ui.proof.mohammadi).toContain('not a measured result');
  expect(content.en.ui.proof.narimanov).toContain('not proof of a city-leading 20% rise');
  expect(content.tr.ui.proof.mohammadi).toContain('ölçülmüş bir sonuç değil');
  expect(content.tr.ui.proof.narimanov).toContain('şehir lideri %20 artışı kanıtlamaz');
});

test('all zones declare explicit scenario growth values', async ({ request }) => {
  const response = await request.get('./data/zones.json');
  const zones = await response.json();
  expect(zones).toHaveLength(16);
  for (const zone of zones) expect(zone.growthPct, `${zone.id} must declare growthPct`).toEqual(expect.any(Number));
  expect(Object.fromEntries(zones.map(zone => [zone.id, zone.growthPct]))).toMatchObject({ zikh: 130, mohammadi: 150, alat: 120 });
});

test('affected evidence cards use durable official source documents', async ({ request }) => {
  const response = await request.get('./data/zones.json');
  const zones = await response.json();
  const evidenceByZone = Object.fromEntries(zones.map(zone => [zone.id, zone.evidence[0]]));
  const metroExpansion = 'https://www.aiib.org/en/projects/details/2025/_download/Azerbaijan/Baku-Metro-ESMPF-281125-to-Disclose.pdf';
  const stateProgramme = 'https://static.president.az/upload/Files/2025/01/31/4f32a6bd6ffc6b39efcfb5153e868c88_5073315.pdf';
  expect(evidenceByZone.whitecity.url).toBe(metroExpansion);
  expect(evidenceByZone.khojasan.url).toBe(metroExpansion);
  for (const zoneId of ['yasamal', 'hovsan']) expect(evidenceByZone[zoneId].url).toBe(stateProgramme);
  for (const zoneId of ['whitecity', 'yasamal', 'khojasan', 'hovsan']) {
    expect(evidenceByZone[zoneId].url).not.toMatch(/metro\.gov\.az|ayna\.gov\.az/);
  }
});

test('scenario calculator uses the explicit growth value for Zikh', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-growth#z=zikh&y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('Zikh (Zığ)');
  await expect(page.locator('#zoneBrief')).toContainText('+32.5% scenario');
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioOil').selectOption('bad');
  await expect(page.locator('#scenarioOutput')).toContainText('Zikh (Zığ): 6%');
  await page.locator('#scenarioOil').selectOption('norm');
  await page.locator('#scenarioMarket').selectOption('upside');
  await expect(page.locator('#scenarioResultValue')).toHaveText('130%');
  await expect(page.locator('#zoneBrief')).toContainText('+130% tracks Hovsan');
});

test('weak manat scenario changes the illustrative USD sensitivity', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-currency#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await expect(page.locator('#scenarioOutput')).toContainText('White City / Khatai: 35%');
  await page.locator('#scenarioCurrency').selectOption('weak');
  await expect(page.locator('#scenarioOutput')).toContainText('White City / Khatai: 8%');
  await expect(page.locator('#scenarioOutput')).not.toContainText('White City / Khatai: 35%');
  await expect(page.locator('#accordion-scenarios .tool-card:nth-child(2) > .tool-note')).toContainText('20% illustrative USD-value adjustment');
  await page.locator('#scenarioCurrency').selectOption('stable');
  await expect(page.locator('#scenarioOutput')).toContainText('White City / Khatai: 35%');
});

test('scenario breakdown exposes the editorial baseline and exact fixed modifiers', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-breakdown&testHooks=1#z=whitecity&y=2026&lang=en');
  await waitForMap(page);

  const breakdown = await page.evaluate(() => window.__V3TestHooks.getScenarioBreakdown('whitecity', {
    oil: 'bad',
    infra: 'late',
    cur: 'weak'
  }));

  expect(breakdown.market).toBe('guarded');
  expect(breakdown.baseGrowth).toBe(140);
  expect(breakdown.startingGrowth).toBe(35);
  expect(breakdown.modifiers).toEqual({
    oil: { option: 'bad', multiplier: 0.8 },
    infra: { option: 'late', multiplier: 0.72 },
    cur: { option: 'weak', multiplier: 0.8 }
  });
  expect(breakdown.rawGrowth).toBeCloseTo(-37.792, 6);
  expect(breakdown.roundedGrowth).toBe(-37.8);
  expect(breakdown.roundingIncrement).toBe(0.1);
});

test('flat and falling markets agree across the brief, calculator, shortlist, map and listing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?cache=e2e-scenario-markets&testHooks=1#z=whitecity&y=2036&lang=en');
  await waitForMap(page);
  await page.locator('#zoneBrief [data-zone-star]').click();
  await page.locator('#accordion-deal .accordion-summary').click();
  await page.locator('#dealPrice').fill('200000');
  await page.locator('#dealArea').fill('70');
  await page.locator('#dealCheck').click();
  await page.locator('#accordion-scenarios .accordion-summary').click();
  const comparison = page.locator('.comparison-desktop [data-comparison-criterion="sensitivity"] [data-zone-id="whitecity"]');
  for (const [market, growth, change, value] of [
    ['flat', 0, '0%', '$200,000'],
    ['downturn', -20, '−20%', '$160,000'],
    ['crash', -40, '−40%', '$120,000']
  ]) {
    await page.locator('#scenarioMarket').selectOption(market);
    await expect(page.locator('#scenarioResultValue')).toHaveText(change);
    await expect(page.locator('.brief-metrics')).toContainText(change + ' scenario');
    await expect(page.locator('.brief-metrics')).not.toContainText('+' + change);
    await expect(comparison).toContainText(' · ' + change + ' ');
    await expect(page.locator('.case-comparison [aria-current="true"] strong')).toHaveText(change);
    await expect(page.locator('#dealSale')).toHaveText(value);
    const layers = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
    const investment = layers.investments.find(z => z.id === 'whitecity');
    expect(investment.scenarioGrowth).toBe(growth);
    expect(investment.radius).toBeCloseTo(15 * (1 + growth / 100));
    expect(layers.heat.find(z => z.id === 'whitecity').growthPct).toBe(growth);
  }
});

test('adverse shocks reduce all supported projections and never manufacture missing ones', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-adverse&testHooks=1#y=2036&lang=en&market=guarded&oil=bad&infra=late&cur=weak');
  await waitForMap(page);
  const layers = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
  expect(layers.investments).toHaveLength(16);
  expect(layers.heat).toHaveLength(15);
  for (const zone of layers.investments) {
    if (zone.id === 'khirdalan') {
      expect(zone.scenarioGrowth).toBeNull();
      expect(layers.heat.some(item => item.id === zone.id)).toBe(false);
      continue;
    }
    expect(zone.scenarioGrowth, zone.id).toBeLessThan(0);
    expect(zone.scenarioGrowth, zone.id).toBeGreaterThan(-100);
    expect(layers.heat.find(z => z.id === zone.id).growthPct).toBe(zone.scenarioGrowth);
  }
});

test('scenario selections load from and round-trip through the shareable hash', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-hash#z=whitecity&y=2026&lang=en&market=downturn&oil=bad&infra=late&cur=weak');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await expect(page.locator('#scenarioMarket')).toHaveValue('downturn');
  await expect(page.locator('#scenarioOil')).toHaveValue('bad');
  await expect(page.locator('#scenarioInfra')).toHaveValue('late');
  await expect(page.locator('#scenarioCurrency')).toHaveValue('weak');
  await expect(page.locator('#scenarioResultValue')).toHaveText('−63.1%');

  await page.locator('#scenarioMarket').selectOption('crash');
  await page.locator('#scenarioOil').selectOption('good');
  await page.locator('#scenarioInfra').selectOption('cancelled');
  await expect(page).toHaveURL(/market=crash/);
  await expect(page).toHaveURL(/oil=good/);
  await expect(page).toHaveURL(/infra=cancelled/);
  await expect(page).toHaveURL(/cur=weak/);
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#scenarioMarket')).toHaveValue('crash');
  await expect(page.locator('#scenarioInfra')).toHaveValue('cancelled');
  await expect(page.locator('#scenarioResultValue')).toHaveText('−66.9%');
});

test('invalid scenario hash values fall back to guarded defaults', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-invalid#z=whitecity&y=2026&lang=en&market=unknown&oil=extreme&infra=never&cur=unknown');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await expect(page.locator('#scenarioMarket')).toHaveValue('guarded');
  await expect(page.locator('#scenarioOil')).toHaveValue('norm');
  await expect(page.locator('#scenarioInfra')).toHaveValue('on');
  await expect(page.locator('#scenarioCurrency')).toHaveValue('stable');
  await expect(page.locator('#scenarioResultValue')).toHaveText('35%');
});

test('legacy hashes without scenario fields use guarded defaults', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-legacy#z=whitecity&y=2026&lang=en&heat=0&metro=1');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await expect(page.locator('#scenarioMarket')).toHaveValue('guarded');
  await expect(page.locator('#scenarioOil')).toHaveValue('norm');
  await expect(page.locator('#scenarioInfra')).toHaveValue('on');
  await expect(page.locator('#scenarioCurrency')).toHaveValue('stable');
  await expect(page.locator('#scenarioResultValue')).toHaveText('35%');
});

test('fixed Turkish entry preserves scenario hash values while overriding language', async ({ page }) => {
  await page.goto('./tr/?cache=e2e-scenario-fixed-tr#z=whitecity&y=2026&lang=en&market=guarded&oil=bad&infra=late&cur=weak');
  await waitForMap(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await expect(page.locator('#scenarioMarket')).toHaveValue('guarded');
  await expect(page.locator('#scenarioOil')).toHaveValue('bad');
  await expect(page.locator('#scenarioInfra')).toHaveValue('late');
  await expect(page.locator('#scenarioCurrency')).toHaveValue('weak');
  await expect(page.locator('#scenarioResultValue')).toHaveText('−%37,8');
  await expect(page.locator('.brief-metrics')).toContainText('−%37,8');
});

test('scenario output explains its editorial baseline, modifiers, rounding, and limitation', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-explanation#z=whitecity&y=2026&lang=en&oil=bad&infra=late&cur=weak');
  await waitForMap(page);
  await page.locator('#accordion-scenarios .accordion-summary').click();
  const breakdown = page.locator('#scenarioBreakdown');
  await expect(breakdown).toHaveAttribute('data-scenario-base', '140');
  await expect(breakdown).toHaveAttribute('data-scenario-result', '-37.8');
  await expect(breakdown).toContainText('Editorial scenario baseline');
  await expect(breakdown.locator('[data-scenario-group="market"] strong')).toHaveText('+35%');
  await expect(breakdown).toContainText('−4.6%');
  await expect(page.locator('.case-comparison [data-market]')).toHaveCount(5);
  await expect(page.locator('.case-comparison [data-market="guarded"] strong')).toHaveText('−37.8%');
  await expect(page.locator('.case-comparison [data-market="flat"] strong')).toHaveText('−53.9%');
  await expect(breakdown).toContainText('×0.80');
  await expect(breakdown).toContainText('×0.72');
  await expect(breakdown).toContainText('Rounded to the nearest 0.1 percentage point');
  await expect(breakdown).toContainText('cannot provide a valuation or forecast');

  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#scenarioBreakdown')).toContainText('Editoryal senaryo başlangıcı');
  await expect(page.locator('#scenarioBreakdown')).toContainText('değerleme veya tahmin değildir');
});

test('sources disclose the scenario method in both languages', async ({ page }) => {
  await page.goto('./?cache=e2e-scenario-method#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-sources .accordion-summary').click();
  await expect(page.locator('.scenario-methodology')).toContainText('editorial growth assumption');
  await expect(page.locator('.scenario-methodology')).toContainText('whole 2036 price');
  await expect(page.locator('.scenario-methodology')).toContainText('not trained on property transactions');

  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('.scenario-methodology')).toContainText('editoryal bir büyüme varsayımı');
  await expect(page.locator('.scenario-methodology')).toContainText('2036 fiyatının tamamına');
});

test('Zikh deal checker uses the explicit scenario growth in its dollar output', async ({ page }) => {
  async function checkDeal(expected) {
    await page.locator('#accordion-deal .accordion-summary').click();
    await page.locator('#dealZone').selectOption('zikh');
    await page.locator('#dealPrice').fill('60000');
    await page.locator('#dealArea').fill('100');
    await page.locator('#dealCheck').click();
    await expect(page.locator('#dealResult')).toContainText(expected);
  }

  await page.goto('./?cache=e2e-zikh-deal#z=zikh&y=2026&lang=en');
  await waitForMap(page);
  await checkDeal('$79,500');

  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioOil').selectOption('bad');
  await checkDeal('$63,600');

  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioOil').selectOption('norm');
  await page.locator('#scenarioInfra').selectOption('late');
  await checkDeal('$57,240');
});

test('a valid seventeenth zone still hydrates the investment layer', async ({ page }) => {
  await page.route('**/data/zones.json*', async route => {
    const response = await route.fetch();
    const zones = await response.json();
    const testZone = JSON.parse(JSON.stringify(zones[0]));
    testZone.id = 'test-seventeenth-zone';
    testZone.coords = [49.81, 40.39];
    const evidenceIdMap = new Map(testZone.evidence.map((evidence, index) => [evidence.id, `test-seventeenth-zone.evidence-${index}`]));
    testZone.evidence.forEach((evidence, index) => { evidence.id = `test-seventeenth-zone.evidence-${index}`; });
    testZone.scenarioFactors = testZone.scenarioFactors.map((factor, index) => ({
      ...factor,
      id: `test-seventeenth-zone.factor-${index}`,
      evidenceIds: factor.evidenceIds.map(evidenceId => evidenceIdMap.get(evidenceId))
    }));
    zones.push(testZone);
    await route.fulfill({ json: zones });
  });
  await page.goto('./?cache=e2e-seventeenth-zone');
  await waitForMap(page);
  await page.locator('#accordion-deal .accordion-summary').click();
  await expect(page.locator('#dealZone')).toHaveValue('');
  await expect(page.locator('#dealZone option:enabled')).toHaveCount(17);
  await expect(page.locator('#buyerComparison')).toBeHidden();
});

test('an empty zone payload surfaces localized validation copy and logs its diagnostic', async ({ page }) => {
  const diagnostics = [];
  page.on('console', message => {
    if (message.type() === 'error') diagnostics.push(message.text());
  });
  await page.route('**/data/zones.json*', route => route.fulfill({ json: [] }));
  await page.goto('./?cache=e2e-empty-zones#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  expect(diagnostics.join('\n')).toContain('received 0');
  page.__browserErrors = [];

  await page.goto('./?cache=e2e-empty-zones-tr#lang=tr');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/doğrulayamadık/i);
  await expect(page.locator('#mapStatus')).not.toContainText('Zone data validation failed');
  page.__browserErrors = [];
});

test('malformed administrative data fails validation without blocking basemap startup', async ({ page }) => {
  await page.route('**/data/admin-absheron-5dp.geojson*', route => route.fulfill({ json: { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: null, properties: {} }] } }));
  await page.goto('./?cache=e2e-invalid-admin#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  await expect(page.locator('#v2Map canvas')).toBeVisible();
  await expect(page.locator('#retryData')).toBeVisible();
  page.__browserErrors = [];
});

test('malformed metro data fails validation without blocking basemap startup', async ({ page }) => {
  await page.route('**/data/metro.json*', route => route.fulfill({ json: { lines: [], stations: [] } }));
  await page.goto('./?cache=e2e-invalid-metro#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  await expect(page.locator('#v2Map canvas')).toBeVisible();
  await expect(page.locator('#retryData')).toBeVisible();
  page.__browserErrors = [];
});

test('malformed place data fails validation without blocking basemap startup', async ({ page }) => {
  await page.route('**/data/places.json*', route => route.fulfill({ json: [{ id: 'broken-place', nameEn: 'Broken place', nameTr: 'Broken place', type: 'town', coords: ['not-a-number', 40.4], source: 'test' }] }));
  await page.goto('./?cache=e2e-invalid-places#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  await expect(page.locator('#v2Map canvas')).toBeVisible();
  await expect(page.locator('#retryData')).toBeVisible();
  page.__browserErrors = [];
});

test('unresolved qualitative factor references fail validation without blocking basemap startup', async ({ page }) => {
  await page.route('**/data/zones.json*', async route => {
    const response = await route.fetch();
    const zones = await response.json();
    zones[0].scenarioFactors[0].evidenceIds = ['missing-evidence-id'];
    await route.fulfill({ json: zones });
  });
  await page.goto('./?cache=e2e-invalid-factor-reference#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  await expect(page.locator('#v2Map canvas')).toBeVisible();
  page.__browserErrors = [];
});

test('duplicate qualitative evidence IDs fail validation without blocking basemap startup', async ({ page }) => {
  await page.route('**/data/zones.json*', async route => {
    const response = await route.fetch();
    const zones = await response.json();
    zones[1].evidence[0].id = zones[0].evidence[0].id;
    await route.fulfill({ json: zones });
  });
  await page.goto('./?cache=e2e-invalid-factor-evidence-id#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  await expect(page.locator('#v2Map canvas')).toBeVisible();
  page.__browserErrors = [];
});

test('invalid qualitative factor roles fail validation without blocking basemap startup', async ({ page }) => {
  await page.route('**/data/zones.json*', async route => {
    const response = await route.fetch();
    const zones = await response.json();
    zones[0].scenarioFactors[0].role = 'forecast';
    await route.fulfill({ json: zones });
  });
  await page.goto('./?cache=e2e-invalid-factor-role#lang=en');
  await expect(page.locator('#mapStatus')).toHaveClass(/error/);
  await expect(page.locator('#mapStatus')).toContainText(/validate the map data/i);
  await expect(page.locator('#v2Map canvas')).toBeVisible();
  page.__browserErrors = [];
});

test('Turkish entry fallback remains valid UTF-8 when content omits it', async ({ page }) => {
  await page.route('**/data/content.json*', async route => {
    const response = await route.fetch();
    const content = await response.json();
    delete content.tr.ui.entry;
    await route.fulfill({ json: content });
  });
  await page.goto('./?cache=e2e-tr-entry-fallback#z=whitecity&lang=tr');
  await waitForMap(page);
  await expect(page.locator('#zoneBrief')).toContainText('Örnek fiyat');
  await expect(page.locator('#zoneBrief')).not.toContainText('Bug?nk? giri?');
});

test('city snapshot exposes the current project and evidence status totals', async ({ page }) => {
  await page.goto('./?cache=e2e-city-status-totals#y=2026&lang=en');
  await waitForMap(page);
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  const story = page.locator('#cityStory');
  await expect(story).toHaveAttribute('data-done-projects', '5');
  await expect(story).toHaveAttribute('data-funded-projects', '4');
  await expect(story).toHaveAttribute('data-planned-projects', '12');
  // The two references to the AQP market report are not built projects.
  await expect(story).toHaveAttribute('data-operational-evidence', '7');
  await expect(story).toHaveAttribute('data-contracted-evidence', '2');
  await expect(story).toHaveAttribute('data-programmed-evidence', '6');
  await expect(story).toHaveAttribute('data-private-plan-evidence', '2');
});

test('selected city-event labels remain visible in English and Turkish', async ({ page }) => {
  await page.goto('./?cache=e2e-city-event-label#pin=49.8282314,40.3937251&y=2026&lang=en');
  await waitForMap(page);
  await clickCenteredPin(page);
  await expect(page.locator('#panelIntro')).toContainText('Map year 2026 · Planned for 2027');
  await expect(page.locator('#panelIntro')).toContainText('Metro B-4 station (Purple Line) opens');
  await page.locator('#yearSelect').selectOption('2027');
  await expect(page.locator('#panelIntro')).toContainText('Map year 2027 · Scenario year 2027');
  await page.locator('#yearSelect').selectOption('2030');
  await page.locator('#langTr').evaluate(button => button.click());
  await expect(page.locator('#panelIntro')).toContainText('Harita yılı 2030 · Senaryo yılı 2027');
  await expect(page.locator('#panelIntro')).toContainText('Metro B-4 istasyonu (Mor Hat) açılıyor');
  await page.locator('#yearSelect').selectOption('2026');
  await expect(page.locator('#panelIntro')).toContainText('Harita yılı 2026 · 2027 için planlandı');
});

test('metro story, station sources, and route labels stay consistent', async ({ page }) => {
  await page.goto('./?cache=e2e-metro-consistency&testHooks=1#y=2026&lang=en');
  await waitForMap(page);
  const sourceData = await page.evaluate(async () => {
    const [metro, content] = await Promise.all([
      fetch('data/metro.json').then(response => response.json()),
      fetch('data/content.json').then(response => response.json())
    ]);
    return {
      metro,
      b4Event: content.en.events.find(event => event.en.includes('Metro B-4'))
    };
  });
  const plannedB4 = sourceData.metro.stations.find(station => station.id === 'plan-b-4');
  expect(sourceData.b4Event.y).toBe(plannedB4.builtYear);
  expect(sourceData.b4Event.ll).toEqual(plannedB4.coords);
  expect(sourceData.metro.lines.every(line => line.status === 'planned' && line.source === 'Baku 2036 scenario layer')).toBeTruthy();
  await expect(page.locator('#metroLegend')).toContainText('scenario');

  const metro = await page.evaluate(() => window.__V3TestHooks.getMetroFeatures(2026));
  expect(metro.activeStations.some(station => station.id === 'plan-b-4')).toBeFalsy();
  const imported = metro.stations.find(station => station.id.startsWith('osm-'));
  expect(imported.line).toBe('unclassified');
  expect(imported.color).toBe('#64748b');
  const planned = metro.stations.find(station => station.id === 'plan-b-4');
  expect(planned.color).toBe('#7d3c98');
  expect(metro.lines.every(line => line.status === 'planned' && line.source === 'Baku 2036 scenario layer')).toBeTruthy();
});

test('click-to-identify returns a district and metro distance', async ({ page }) => {
  await page.goto('./?cache=e2e-identify#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  const map = page.locator('#v2Map canvas');
  const box = await map.boundingBox();
  await map.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(page.locator('#rayonMetric')).not.toHaveText('—');
  await expect(page.locator('#stationMetric')).toHaveText(/\d+(\.\d+)?\s*(m|km)/);
});

test('essential controls work from the first screen and a tap links to place details', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-map-engagement#y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('body')).not.toHaveClass(/engaged/);

  for (const id of ['placeSearch', 'yearSelect', 'langTr', 'layersToggle']) {
    const control = page.locator('#' + id);
    await expect(control).toBeInViewport();
    await control.click({ trial: true });
  }
  await expect(page.locator('body')).not.toHaveClass(/engaged/);
  const map = page.locator('#v2Map canvas');
  const box = await map.boundingBox();
  await map.click({ position: { x: box.width / 2, y: box.height / 2 } });

  await expect(page.locator('body')).toHaveClass(/engaged/);
  const jump = page.locator('#selectionJump');
  await expect(jump).toBeInViewport();
  const credits = await page.locator('.maplibregl-ctrl-attrib').boundingBox();
  const boxJump = await jump.boundingBox();
  expect(boxJump.y + boxJump.height).toBeLessThanOrEqual(credits.y);
  await jump.click();
  await expect(page.locator('#v2ZoneDrawer')).toBeFocused();
  await expect(page.locator('#panelTitle')).toBeInViewport();
  await page.locator('[data-tool="map"]').click();
  await page.locator('#placeSearch').click();
  await expect(page.locator('#placeSearch')).toBeFocused();
  await page.locator('#layersToggle').click();
  await expect(page.locator('#layerMenu')).toHaveClass(/open/);
});

test('nearest metro and year snapshots exclude future duplicate stations', async ({ page }) => {
  await page.goto('./?cache=e2e-metro-timeline#y=2026&lang=en');
  await waitForMap(page);
  await page.evaluate(() => window.identifyLocation({ lng: 49.94, lat: 40.47 }, null));
  await expect(page.locator('#stationMetric')).toHaveText('Koroğlu metro stansiyası · 5.8 km');

  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  const story = page.locator('#cityStory');
  await expect(story).toHaveAttribute('data-built-stations', '27');
  await expect(story).toHaveAttribute('data-planned-stations', '7');
  await page.locator('#cityStoryFinish').click();
  await page.locator('#yearSelect').selectOption('2030');
  await page.getByRole('button', { name: '▶ Show me (1 minute)' }).click();
  await expect(page.locator('#cityStory')).toHaveAttribute('data-built-stations', '32');
  await expect(page.locator('#cityStory')).toHaveAttribute('data-planned-stations', '2');
});

test('nearest metro follows the year selector and timeline without reselecting the zone', async ({ page }) => {
  await page.goto('./?cache=e2e-metro-change#z=airport&y=2036&lang=en');
  await waitForMap(page);
  const station = page.locator('#stationMetric');
  await expect(station).toHaveText('Circular North · 1.1 km · scenario 2033');

  await page.locator('#yearSelect').selectOption('2032');
  await expect(station).toHaveText('Qara Qarayev · 6.9 km');

  await page.locator('#accordion-time .accordion-summary').click();
  await page.locator('#timeYear').press('ArrowRight');
  await expect(page.locator('#yearSelect')).toHaveValue('2033');
  await expect(station).toHaveText('Circular North · 1.1 km · scenario 2033');
});

test('buyer profile separates unaffordable matches from reachable planner results', async ({ page }) => {
  await page.goto('./?cache=e2e-buyer-profile#z=whitecity&lang=en');
  await waitForMap(page);
  await page.locator('[data-zone-star="whitecity"]').click();
  await expect(page.locator('#savedCount')).toHaveText('1');
  await page.locator('#accordion-planner .accordion-summary').click();
  await page.locator('#budgetRange').press('End');
  for (const profile of ['patient', 'summer', 'rent', 'safe', '']) {
    await page.locator('#profileSelect').selectOption(profile);
    await expect(page.locator('#savedCount')).toHaveText('1');
  }
  await expect(page.locator('#budgetOutput')).toHaveText('$200,000');
  await page.locator('#profileSelect').selectOption('safe');
  await expect(page.locator('#budgetOutput')).toHaveText('$25,000');
  await expect(page.locator('#budgetRange')).toHaveValue('25000');
  await expect(page.locator('#plannerResults .zone-result')).toHaveCount(2);
  await expect(page.locator('#plannerResults')).toContainText('Lokbatan');
  await expect(page.locator('#plannerResults')).toContainText('Khirdalan');
  await expect(page.locator('#plannerResults')).not.toContainText('Khojasan');
  await expect(page.locator('#plannerOutOfReach')).toContainText('Khojasan');
  await expect(page.locator('#plannerOutOfReach')).toContainText('$40,000');
  await expect(page.locator('#plannerResults')).not.toContainText('White City');
  await expect(page.locator('#savedCount')).toHaveText('1');
  await page.locator('#saveProfileMatches').click();
  await expect(page.locator('#saveProfileMatches')).toBeDisabled();
  await expect(page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('baku2036-v2-shortlist') || '{}')).sort())).resolves.toEqual(['khirdalan', 'lokbatan', 'whitecity']);
  await page.locator('#budgetRange').press('ArrowRight');
  await page.locator('#profileSelect').selectOption('');
  await expect(page.locator('#budgetRange')).toHaveValue('30000');
  await expect(page.locator('#saveProfileMatches')).toBeHidden();
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const comparison = page.locator('#shortlistComparison');
  await expect(comparison).toBeVisible();
  await expect(comparison.locator('.comparison-desktop .comparison-place')).toHaveCount(3);
  for (const place of ['Lokbatan', 'Khirdalan', 'White City']) {
    await expect(comparison).toContainText(place);
  }
  const amount = comparison.locator('.comparison-desktop [data-shortlist-amount="lokbatan"]');
  await amount.fill('12500');
  await amount.blur();
  await expect(page.locator('#accordion-shortlist-body')).toContainText('$12,500');
});

test('land planner output explains its rough midpoint estimate', async ({ page }) => {
  await page.goto('./?cache=e2e-buyer-profile-land#lang=en');
  await waitForMap(page);
  await page.locator('#accordion-planner .accordion-summary').click();
  await page.locator('#profileSelect').selectOption('summer');
  await expect(page.locator('#plannerResults')).toContainText('Roughly 0.6 sot');
  await expect(page.locator('#plannerResults')).toContainText('0.43 sot (43 m²)');
  await expect(page.locator('#plannerResults')).toContainText('Land only');
  await expect(page.locator('#plannerResults')).toContainText('rough midpoint estimate');
  await expect(page.locator('#plannerResults')).toContainText('not a guaranteed purchasable plot');
});

test('360px toolbar stays on one row and collapses to Layers', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./?cache=e2e-mobile');
  await waitForMap(page);
  await engage(page);
  await expect(page.locator('#layersToggle')).toBeVisible();
  await expect(page.locator('#layerMenu')).toBeHidden();
  const layout = await page.locator('#mapToolbar').evaluate(element => {
    const style = getComputedStyle(element);
    return { flexWrap: style.flexWrap, width: element.getBoundingClientRect().width, scrollWidth: element.scrollWidth };
  });
  expect(layout.flexWrap).toBe('nowrap');
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.width + 1);
});

test('mobile scrolling can start over the map', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-mobile-map-scroll#y=2026&lang=en');
  await waitForMap(page);
  const canvasContainer = page.locator('#v2Map .maplibregl-canvas-container');
  await expect(canvasContainer).toHaveClass(/maplibregl-cooperative-gestures/);
  await expect.poll(() => canvasContainer.evaluate(element => getComputedStyle(element).touchAction)).toBe('pan-x pan-y');
  await page.evaluate(() => window.scrollTo(0, 0));
  const mapBox = await page.locator('#v2Map').boundingBox();
  expect(mapBox).not.toBeNull();
  await page.mouse.move(mapBox.x + (mapBox.width / 2), mapBox.y + (mapBox.height / 2));
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test('mobile map gesture guidance follows the selected language', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-mobile-map-guidance#y=2026&lang=tr');
  await waitForMap(page);
  await expect(page.locator('.maplibregl-cooperative-gesture-screen')).toContainText('Haritayı hareket ettirmek için iki parmağınızı kullanın');
});

test('mobile zone details use one page scroll and reach their final action', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('./?cache=e2e-mobile-scroll#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await expect(page.locator('#zoneBrief')).toBeVisible();
  await expect(page.locator('#zoneQuickSummary')).toBeVisible();
  await page.locator('#showDetails').click();
  await expect(page.locator('#zoneDetailContent')).toBeVisible();
  const layout = await page.locator('#v2ZoneDrawer').evaluate(element => {
    const drawer = element.getBoundingClientRect();
    const stageElement = document.querySelector('.map-stage');
    const stage = stageElement?.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      hasStage: Boolean(stageElement),
      position: style.position,
      overflowY: style.overflowY,
      drawerTop: drawer.top,
      stageBottom: stage?.bottom || 0,
      documentHeight: document.documentElement.scrollHeight,
      viewportHeight: window.innerHeight
    };
  });
  expect(layout.hasStage).toBeTruthy();
  expect(layout.position).toBe('relative');
  expect(layout.overflowY).toBe('visible');
  expect(layout.drawerTop).toBeGreaterThanOrEqual(layout.stageBottom);
  await page.locator('#clearSelection').scrollIntoViewIfNeeded();
  await expect(page.locator('#clearSelection')).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY > 0)).toBeTruthy();
});

test('mobile controls expose 44px touch targets', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-touch-targets#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#layersToggle').evaluate(element => element.click());
  await expect(page.locator('#layerMenu')).toHaveClass(/open/);
  const selectors = [
    '.search-box', '.search-result', '#langEn', '#langTr', '#langAz', '.map-button:not(.layer-button):not(#layersToggle)', '#layersToggle',
    '.layer-menu .layer-button', '#collapseDetails', '#closeDetails', '.drawer-action', '#clearSelection',
    '.show-me', '.primary-action', '.secondary-action', '.city-story-actions button', '.tour-close', '#timeYear', '.howto-video-link'
  ];
  const sizes = await page.locator(selectors.join(', ')).evaluateAll(elements => elements
    .filter(element => !element.hidden && element.offsetParent !== null && getComputedStyle(element).display !== 'none' && getComputedStyle(element).visibility !== 'hidden')
    .map(element => {
      const box = element.getBoundingClientRect();
      return { id: element.id || element.className, width: Math.round(box.width), height: Math.round(box.height) };
    }));
  const undersized = sizes.filter(size => size.width < 44 || size.height < 44);
  expect(undersized, JSON.stringify(sizes)).toEqual([]);
});

test('mobile metadata remains readable without enlarging primary headings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-mobile-type#z=whitecity&y=2026&lang=tr');
  await waitForMap(page);
  await page.locator('#showDetails').click();
  await expect(page.locator('#zoneDetailContent')).toBeVisible();
  const sizes = await page.evaluate(() => {
    const read = selector => Number.parseFloat(getComputedStyle(document.querySelector(selector)).fontSize);
    return {
      metricLabel: read('.metric span'),
      drawerMetricLabel: read('.brief-metric small'),
      drawerTier: read('.brief-tier'),
      evidenceMeta: read('.evidence-card-head'),
      mapLegend: read('.map-legend'),
      dataFreshness: read('.data-freshness'),
      panelTitle: read('#panelTitle'),
      drawerTitle: read('.brief-head h3')
    };
  });
  expect(sizes).toMatchObject({
    metricLabel: 10,
    drawerMetricLabel: 10,
    drawerTier: 10,
    evidenceMeta: 10,
    mapLegend: 11,
    dataFreshness: 10,
    panelTitle: 22,
    drawerTitle: 19
  });
});
test('review action keeps the concise summary and evidence tied to the selected place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-release-b-handoff#z=whitecity&y=2030&lang=en');
  await waitForMap(page);

  const drawer = page.locator('#v2ZoneDrawer');
  const review = page.locator('#showDetails');
  await expect(drawer).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(page.locator('#zoneBrief')).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(page.locator('#zoneQuickSummary')).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(review).toHaveText('Review evidence and risk');
  await expect(review).toHaveAttribute('aria-controls', 'zoneBrief');
  await expect(review).toHaveAttribute('aria-expanded', 'false');
  await expect(review).toHaveAttribute('aria-label', 'Review evidence and risk for White City / Khatai');
  const reviewHeight = await review.evaluate(element => element.getBoundingClientRect().height);
  expect(reviewHeight).toBeGreaterThanOrEqual(44);
  const buttonAfterSummary = await page.evaluate(() => {
    const summary = document.querySelector('#zoneBrief');
    const button = document.querySelector('#showDetails');
    return Boolean(summary && button && (summary.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(buttonAfterSummary).toBe(true);

  await review.click();
  await expect(review).toBeHidden();
  await expect(page.locator('#collapseDetails')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#zoneDetailContent')).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(page.locator('#zoneDetailContent')).toContainText('What could go wrong?');
  await expect(page.locator('.evidence-section')).toBeVisible();

  const bilgahCoords = await page.evaluate(async () => {
    const zones = await fetch('data/zones.json').then(response => response.json());
    return zones.find(zone => zone.id === 'bilgah').coords;
  });
  await page.evaluate(coords => window.identifyLocation({ lng: coords[0], lat: coords[1] }, null), bilgahCoords);
  await expect(drawer).toHaveAttribute('data-zone-id', 'bilgah');
  await expect(page.locator('#zoneBrief')).toHaveAttribute('data-zone-id', 'bilgah');
  await expect(page.locator('#zoneQuickSummary')).toHaveAttribute('data-zone-id', 'bilgah');
  await expect(page.locator('#panelTitle')).toHaveText('Bilgah / Sea Breeze');

  await page.locator('#showDetails').click();
  await expect(page.locator('#zoneDetailContent')).toHaveAttribute('data-zone-id', 'bilgah');
});

test('empty selected-place panel collapses and expands on desktop and mobile', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto('./?cache=e2e-empty-panel-toggle');
    await waitForMap(page);

    const toggle = page.locator('#emptyPanelToggle');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-controls', 'panelContent');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#panelContent')).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#panelContent')).toBeHidden();
    await expect(page.locator('#v2Map canvas')).toBeVisible();

    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#panelContent')).toBeVisible();
  }
});

test('task groups keep the existing tools in Understand, Plan, Verify order', async ({ page }) => {
  await page.goto('./?cache=e2e-task-groups&lang=en');
  await waitForMap(page);

  const expectedIds = [
    'tool-group-understand', 'accordion-time', 'accordion-scenarios',
    'tool-group-plan', 'accordion-planner', 'accordion-shortlist',
    'tool-group-verify', 'accordion-deal', 'accordion-sources'
  ];
  await expect(page.locator('.tool-group-title')).toHaveCount(3);
  await expect(page.locator('#tool-group-understand')).toHaveText('Understand');
  await expect(page.locator('#tool-group-plan')).toHaveText('Plan');
  await expect(page.locator('#tool-group-verify')).toHaveText('Verify');
  expect(await page.locator('#v2Content > *').evaluateAll(elements => elements.map(element => element.id))).toEqual(expectedIds);

  await engage(page);
  await page.locator('#langTr').click();
  await expect(page.locator('#tool-group-understand')).toHaveText('Anlayın');
  await expect(page.locator('#tool-group-plan')).toHaveText('Planlayın');
  await expect(page.locator('#tool-group-verify')).toHaveText('Doğrulayın');
  expect(await page.locator('#v2Content > *').evaluateAll(elements => elements.map(element => element.id))).toEqual(expectedIds);
});
test('shortlist comparison shows the same seven decision facts for three places', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('baku2036-v2-shortlist', JSON.stringify({ whitecity: true, yasamal: true, narimanov: true })));
  await page.goto('./?cache=e2e-shortlist-comparison#lang=en');
  await waitForMap(page);
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const comparison = page.locator('#shortlistComparison');
  await expect(comparison).toBeVisible();
  await expect(comparison.locator('.comparison-desktop .comparison-place')).toHaveCount(3);
  await expect(comparison).toContainText('White City / Khatai');
  await expect(comparison).toContainText('Yasamal (New Yasamal)');
  await expect(comparison).toContainText('Narimanov');
  await expect(comparison.locator('.comparison-desktop [data-comparison-criterion]')).toHaveCount(7);
});

test('shortlist comparison becomes criterion-first without horizontal overflow on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('baku2036-v2-shortlist', JSON.stringify({ whitecity: true, yasamal: true, narimanov: true })));
  await page.goto('./?cache=e2e-shortlist-comparison-mobile#lang=en');
  await waitForMap(page);
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const comparison = page.locator('#shortlistComparison');
  await expect(comparison).toBeVisible();
  await expect(comparison.locator('.comparison-desktop')).toBeHidden();
  await expect(comparison.locator('.comparison-mobile')).toBeVisible();
  await expect(comparison.locator('.comparison-mobile [data-comparison-criterion]')).toHaveCount(7);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBeTruthy();
});

test('shortlist comparison uses localized criteria in Turkish', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('baku2036-v2-shortlist', JSON.stringify({ whitecity: true, yasamal: true, narimanov: true })));
  await page.goto('./tr/?cache=e2e-shortlist-comparison-tr#lang=tr');
  await waitForMap(page);
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const comparison = page.locator('#shortlistComparison');
  await expect(comparison).toBeVisible();
  await expect(page.locator('#accordion-shortlist')).toContainText('Aynı bilgileri kayıtlı en fazla üç yer için karşılaştırın');
  for (const label of ['Örnek fiyat aralığı', 'Mülk türü', 'Ana fırsat', 'Ana risk', 'Kanıt durumu', 'Kritik bağımlılık', 'Senaryo duyarlılığı']) await expect(comparison).toContainText(label);
  await expect(comparison).not.toContainText('Illustrative price range');
  await expect(comparison).not.toContainText('Main risk');
});

test('layer controls stay collapsed behind one Layers toggle on desktop and mobile', async ({ page }) => {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto(`./?cache=e2e-collapsible-layers-${viewport.width}`);
    await waitForMap(page);
    await engage(page);
    const toggle = page.locator('#layersToggle');
    const menu = page.locator('#layerMenu');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeVisible();
    await expect(menu.locator('.layer-button')).toHaveCount(4);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();
  }
});

test('cash purchase separates nominal profits from losses in real dollars and preserves cost inputs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-costs#z=whitecity&lang=en&market=flat');
  await waitForMap(page);
  const deal = page.locator('#accordion-deal .accordion-summary');
  await deal.click();
  await page.locator('#dealPrice').fill('100000');
  await page.locator('#dealArea').fill('50');
  await page.locator('#dealCosts summary').click();
  const inputs = { Inflation: 3, Yield: 5, Vacancy: 20, Maintenance: 800, Taxes: 200,
    PurchaseCosts: 1000, Renovation: 5000, Discount: 10, SellingCosts: 5 };
  for (const [key, value] of Object.entries(inputs)) await page.locator('#deal' + key).fill(String(value));
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealUpfront')).toHaveText('$106,000');
  await expect(page.locator('#dealScenario')).toHaveText('Flat · 2026–2036 · 0% USD');
  await expect(page.locator('#dealAnnualCash')).toHaveText('$3,000');
  await expect(page.locator('#dealNetSale')).toHaveText('$85,500');
  await expect(page.locator('#dealNetProfit')).toHaveText('$9,500');
  await expect(page.locator('#dealRealProfit')).toHaveText('-$16,789');
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioMarket').selectOption('crash');
  await deal.click();
  await expect(page.locator('#dealInflation')).toHaveValue('3');
  await expect(page.locator('#dealSale')).toHaveText('$60,000');
  await expect(page.locator('#dealScenario')).toHaveText('Crash · 2026–2036 · −40% USD');
  await expect(page.locator('#dealNetProfit')).toHaveText('-$24,700');
  await page.locator('#dealVacancy').fill('101');
  await expect(page.locator('#dealResult')).toBeEmpty();
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult .inline-warning')).toBeVisible();
  await page.locator('#dealVacancy').fill('100');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealAnnualCash')).toHaveText('-$1,000');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('Mohammadi shows one land price range in the brief and shortlist in both languages', async ({ page }) => {
  await page.goto('./?cache=e2e-market-range#z=mohammadi&lang=en');
  await waitForMap(page);
  await page.locator('#zoneBrief [data-zone-star]').click();
  await page.locator('#accordion-shortlist .accordion-summary').click();

  for (const language of ['en', 'tr']) {
    if (language === 'tr') {
      await engage(page);
      await page.locator('#langTr').click();
    }
    await expect(page.locator('html')).toHaveAttribute('lang', language);
    for (const selector of ['#zoneDetailContent', '#shortlistComparison']) {
      const section = page.locator(selector);
      await expect(section).toBeVisible();
      await expect(section).toContainText('$15–$35 / m²');
      await expect(section).not.toContainText(/20\s*[–-]\s*\$?25/);
    }
  }
});

test('the deal checker compares the asking price per m² against inclusive land range endpoints', async ({ page }) => {
  await page.goto('./?cache=e2e-market-endpoints#z=mohammadi&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-deal .accordion-summary').click();
  const reference = page.locator('#dealReference');
  await expect(reference).toContainText('$15–$35 / m²');
  await expect(reference).toContainText(/land/i);
  await page.locator('#dealArea').fill('100');
  for (const [perM2, position] of [[14, 'below'], [15, 'within'], [35, 'within'], [36, 'above']]) {
    await page.locator('#dealPrice').fill(String(perM2 * 100));
    await page.locator('#dealCheck').click();
    await expect(page.locator('#dealResult')).toContainText('$' + perM2 + ' / m²');
    await expect(page.locator('#dealResult')).toContainText(position + ' the');
  }
});

test('invalid or missing prices leave cash flows available without an invented range or budget match', async ({ page }) => {
  await page.route('**/data/zones.json*', async route => {
    const response = await route.fetch();
    const zones = await response.json();
    const whiteCity = zones.find(zone => zone.id === 'whitecity');
    whiteCity.med = [4000, 2500];
    delete whiteCity.mint;
    delete zones.find(zone => zone.id === 'yasamal').med;
    await route.fulfill({ response, json: zones });
  });
  await page.goto('./?cache=e2e-market-unknown#z=whitecity&lang=en&market=flat');
  await waitForMap(page);
  await page.locator('#accordion-deal .accordion-summary').click();
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').fill('100');
  for (const zoneId of ['whitecity', 'yasamal']) {
    await page.locator('#dealZone').selectOption(zoneId);
    await page.locator('#dealCheck').click();
    await expect(page.locator('#dealReference')).toContainText('No price range');
    await expect(page.locator('#dealResult')).not.toContainText(/(below|above|within) the/i);
    await expect(page.locator('#dealSale')).toHaveText('$60,000');
  }
  await page.locator('#accordion-planner .accordion-summary').click();
  await page.locator('#budgetRange').press('End');
  await expect(page.locator('#plannerResults')).not.toContainText('White City');
  await expect(page.locator('#plannerUnknown')).toContainText('White City');
});

test('buyer examples separate asking and sale samples by area and never change the scenario', async ({ page }) => {
  await page.goto('./?cache=e2e-comparables#z=whitecity&lang=en&market=flat');
  await waitForMap(page);
  await page.locator('#accordion-deal .accordion-summary').click();
  await page.locator('#dealPrice').fill('210000');
  await page.locator('#dealArea').fill('70');
  await page.locator('#dealCheck').click();
  const summary = page.locator('#sampleSummary');
  const prices = page.locator('[data-unit-price]');
  await prices.nth(0).fill('3000');
  await prices.nth(1).fill('1999.50');
  await expect(summary).toContainText('at least 3');
  await prices.nth(2).fill('2500');
  await expect(summary).toContainText('this month or a past month');
  await page.locator('#sampleMonth').fill('2025-02');
  await expect(summary).toContainText('Asking prices · 2025-02 · 3 examples');
  await expect(summary).toContainText('Median $2,500 / m²');
  await expect(summary).toContainText('+20%');
  await prices.nth(3).fill('0');
  await expect(summary).toContainText('positive USD');
  await prices.nth(3).fill('2700');
  await expect(summary).toContainText('Median $2,600 / m²');
  await page.locator('#sampleBasis').selectOption('sale');
  await expect(prices.first()).toHaveValue('');
  await expect(page.locator('#sampleMonth')).toHaveValue('');
  await expect(summary).not.toContainText('$2,600');
  await page.locator('#sampleMonth').fill('2025-03');
  for (const [i, p] of ['1700', '2200', '2600'].entries()) await prices.nth(i).fill(p);
  await expect(summary).toContainText('Completed sales · 2025-03 · 3 examples');
  await expect(summary).toContainText('Median $2,200');
  await expect(page.locator('#dealSale')).toHaveText('$210,000');
  await page.locator('#dealZone').selectOption('mohammadi');
  await expect(prices.first()).toHaveValue('');
  await page.locator('#dealZone').selectOption('whitecity');
  await expect(summary).toContainText('Median $2,200');
  await page.locator('#sampleBasis').selectOption('asking');
  await expect(summary).toContainText('Median $2,600');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(summary).toContainText('İlan fiyatları · 2025-02 · 4 emsal');
  await expect(summary).toContainText('Medyan $2.600');
  await page.locator('#dealPrice').fill('182000');
  await expect(summary).toContainText('farkı %0');
  expect(page.url()).not.toContain('1999.50');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain('1999.50');
  await page.reload();
  await waitForMap(page);
  await expect(prices.first()).toHaveValue('');
});

test('market sources distinguish review dates from pricing evidence and suppress bare land yields', async ({ page }) => {
  await page.goto('./?cache=e2e-price-source#z=bilgah&lang=en');
  await waitForMap(page);
  await expect(page.locator('.brief-metrics')).toContainText('Unavailable');
  await expect(page.locator('#zoneBrief .market-context')).toContainText('No verified local sales data');
  await page.locator('#accordion-sources .accordion-summary').click();
  const method = page.locator('.market-methodology');
  await expect(method).toContainText('no observation period or sample size');
  await expect(method).toContainText('asking prices from completed sales');
  await expect(method).toContainText('Baku-wide context');
  await engage(page);
  await page.locator('#langTr').click();
  await expect(method).toContainText('Fiyat aralıklarının kaynağı');
  await expect(page.locator('.brief-metrics')).toContainText('Veri yok');
});

test('the selected zone stays centered and gesture guidance follows the viewport and language', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-map-resize&testHooks=1#z=whitecity&lang=en');
  await waitForMap(page);
  const help = page.locator('#v2Map .maplibregl-mobile-message');
  await expect(help).toHaveText('Use two fingers to move the map');
  await expect(page.locator('#zoneQuickSummary')).toBeVisible();
  await page.locator('#langTr').click();
  await expect(help).toContainText('iki parmağınızı kullanın');
  await page.locator('[data-action="zoom-in"]').click();
  const zoom = await page.evaluate(() => window.__V3TestHooks.getMapView().zoom);

  await page.setViewportSize({ width: 1024, height: 600 });
  await expect(help).toHaveCount(0);
  await expect(page.locator('#zoneDetailContent')).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const rect = document.querySelector('#v2Map').getBoundingClientRect();
    const drawer = document.querySelector('#v2ZoneDrawer').getBoundingClientRect();
    const pin = window.__V3TestHooks.getMapView().zones.find(zone => zone.id === 'whitecity');
    return Math.abs(pin.x - (drawer.left - rect.left) / 2);
  })).toBeLessThan(2);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#zoneQuickSummary')).toBeVisible();
  await expect(help).toContainText('iki parmağınızı kullanın');
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'whitecity');
  expect(await page.evaluate(() => window.__V3TestHooks.getMapView().zoom)).toBeCloseTo(zoom);
});

test.describe('map overview on a touch screen', () => {
  test.use({ hasTouch: true });

  test('initial view and reset include all zone centers, including Alat, after rotation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('./?cache=e2e-touch-overview&testHooks=1#lang=en');
    await waitForMap(page);
    await expect(page.locator('#v2Map .maplibregl-ctrl-zoom-in')).toHaveCount(0);
    await expect(page.locator('#v2Map .maplibregl-ctrl-attrib')).toBeVisible();
    const visibleZones = () => page.evaluate(() => {
      const rect = document.querySelector('#v2Map').getBoundingClientRect();
      const drawer = document.querySelector('#v2ZoneDrawer').getBoundingClientRect();
      const right = drawer.top < rect.bottom ? drawer.left - rect.left : rect.width;
      const top = document.querySelector('#layersToggle').getBoundingClientRect().bottom - rect.top;
      return window.__V3TestHooks.getMapView().zones
        .filter(({ x, y }) => x > 0 && x < right && y > top && y < rect.height)
        .map(zone => zone.id);
    });
    await expect.poll(visibleZones).toHaveLength(16);
    expect(await visibleZones()).toContain('alat');

    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('#v2Map .maplibregl-canvas-container')).toHaveClass(/maplibregl-cooperative-gestures/);
    await expect.poll(visibleZones).toHaveLength(16);
    await page.locator('[data-action="zoom-in"]').click();
    await expect.poll(visibleZones).not.toHaveLength(16);
    await page.locator('[data-action="reset"]').click();
    await expect.poll(visibleZones).toHaveLength(16);
  });
});

test('search lets the keyboard choose a settlement separately from a matching investment spot', async ({ page }) => {
  await page.goto('./?cache=e2e-search-keyboard#lang=en');
  await waitForMap(page);
  const input = page.locator('#placeSearch');
  const list = page.locator('#searchResults');
  const options = list.getByRole('option');
  await input.click();
  await input.fill('Yasamal');
  await expect(input).toHaveAttribute('role', 'combobox');
  await expect(input).toHaveAttribute('aria-controls', 'searchResults');
  await expect(input).toHaveAttribute('aria-expanded', 'true');
  await expect(options.first()).toContainText('Investment spot');
  await expect(options.nth(1)).toContainText('Suburb');
  await input.press('ArrowDown');
  await input.press('ArrowDown');
  await expect(input).toBeFocused();
  await expect(input).toHaveAttribute('aria-activedescendant', await options.nth(1).getAttribute('id'));
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
  await input.press('ArrowUp');
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(page).toHaveURL(/#place=osm-1930089730&/);
  await expect(page.locator('#panelTitle')).toHaveText('Yasamal');
  await expect(input).toHaveAttribute('aria-expanded', 'false');
  await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/);
  await expect(list).toBeHidden();
  await expect(page.locator('#v2ZoneDrawer')).toBeFocused();
});

test('search handles dismissal, empty matches, and Turkish and Azerbaijani place names on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./tr/?cache=e2e-search-tr#y=2030');
  await waitForMap(page);
  const input = page.locator('#placeSearch');
  const list = page.locator('#searchResults');
  const status = page.locator('#searchStatus');
  const initial = page.url();
  await input.click();
  await input.fill('NƏRİMANOV');
  await expect(list).toHaveAttribute('aria-label', 'Arama sonuçları');
  await expect(list.getByRole('option').first()).toContainText('Nərimanov');
  await expect(list.getByRole('option').nth(1)).toContainText('Metro istasyonu');
  await expect(list).toContainText('Yatırım noktası');
  const searchBox = await input.boundingBox();
  const resultsBox = await list.boundingBox();
  expect(resultsBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height);
  await input.press('Escape');
  await expect(input).toBeFocused();
  await expect(list).toBeHidden();
  await input.press('Enter');
  await expect(page).toHaveURL(initial);
  await input.fill('zzzznoarea');
  await expect(status).toHaveText(/eşleşen yer bulunamadı/);
  await expect(list.getByRole('option')).toHaveCount(0);
  await input.press('Tab');
  await expect(list).toBeHidden();
  await expect(status).toBeEmpty();
  await input.fill('Ag Seher');
  await expect(list.getByRole('option')).toContainText('White City');
  await page.locator('#appTitle').click();
  await expect(list).toBeHidden();
  await input.fill('nerimanov');
  await list.getByRole('option').filter({ hasText: 'Yatırım noktası' }).click();
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'narimanov');
  await expect(page.locator('#panelTitle')).toHaveText('Nərimanov');
  await expect(page).toHaveURL(/#z=narimanov&y=2030&lang=tr/);
});

test('a query entered while loading is refreshed and all atlas areas are searchable', async ({ page }) => {
  let releaseZones;
  const gate = new Promise(resolve => { releaseZones = resolve; });
  await page.route('**/data/zones.json*', async route => {
    await gate;
    await route.continue();
  });
  await page.goto('./en/?cache=e2e-search-loading#place=idda-2889');
  const input = page.locator('#placeSearch');
  try {
    await input.fill('Xetai');
    await expect(page.locator('#searchStatus')).toContainText('Loading');
  } finally {
    releaseZones();
  }
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('Cheyildagh');
  await expect(input).toHaveValue('Xetai');
  await expect(page.locator('#searchResults').getByRole('option').first()).toContainText('White City');
  await expect(page.locator('#searchResults').getByRole('option').nth(1)).toContainText('Metro station');
  await input.press('Enter');
  await expect(page).toHaveURL(/#place=white-city&/);
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'whitecity');
  const missing = await page.evaluate(zones => zones.filter(zone => [zone.nameEn, zone.nameTr].some(
    name => !window.searchPlaces(name).some(place => place.zoneId === zone.id)
  )).map(zone => zone.id), require('../data/zones.json').map(({ id, nameEn, nameTr }) => ({ id, nameEn, nameTr })));
  expect(missing).toEqual([]);
});

test('shortlist pages keep all amounts and synchronize removal with the drawer', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('baku2036-v2-shortlist', JSON.stringify({ whitecity: true, yasamal: true, narimanov: true, sabail: true }));
    localStorage.setItem('baku2036-v2-shortlist-amounts', JSON.stringify({ whitecity: 40000, sabail: 12000, alat: 5000 }));
  });
  await page.goto('./?cache=e2e-shortlist-pages#z=sabail&lang=en');
  await waitForMap(page);
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const saved = page.locator('#accordion-shortlist-body');
  const next = saved.getByRole('button', { name: 'Next', exact: true });
  const previous = saved.getByRole('button', { name: 'Previous', exact: true });
  await expect(saved.locator('.shortlist-summary')).toContainText('4 places');
  await expect(saved.locator('#shortlistTotal')).toHaveText('$52,000');
  await expect(previous).toBeDisabled();
  await next.press('Enter');
  await expect(saved.locator('#shortlistPageInfo')).toHaveText('Page 2 / 2');
  await expect(previous).toBeFocused();
  await expect(next).toBeDisabled();
  await expect(saved.locator('.comparison-desktop [data-comparison-criterion]')).toHaveCount(7);
  const amount = saved.locator('.comparison-desktop [data-shortlist-amount="sabail"]');
  await expect(amount).toHaveValue('12000');
  await amount.fill('15700.25');
  await expect(amount).toBeFocused();
  await expect(saved.locator('.comparison-mobile [data-shortlist-amount="sabail"]')).toHaveValue('15700.25');
  await expect(saved.locator('#shortlistTotal')).toHaveText('$55,700.25');
  await previous.click();
  await expect(saved.locator('.comparison-desktop [data-shortlist-amount="whitecity"]')).toHaveValue('40000');
  await next.click();
  await expect(amount).toHaveValue('15700.25');
  await saved.getByRole('button', { name: /Remove.*Sabail/ }).press('Enter');
  await expect(saved.locator('#shortlistPageInfo')).toHaveCount(0);
  await expect(saved.locator('#shortlistTotal')).toHaveText('$40,000');
  await expect(saved.locator('.comparison-desktop [data-shortlist-remove="whitecity"]')).toBeFocused();
  await expect(page.locator('#zoneBrief [data-zone-star="sabail"]')).toHaveText('Add to shortlist');
  await expect(page.evaluate(() => JSON.parse(localStorage.getItem('baku2036-v2-shortlist')))).resolves.toEqual({ whitecity: true, yasamal: true, narimanov: true });
});

test('mobile Turkish shortlist pages support editing, removal and empty-state focus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => localStorage.setItem('baku2036-v2-shortlist', JSON.stringify({ whitecity: true, yasamal: true, narimanov: true, sabail: true })));
  await page.goto('./tr/?cache=e2e-shortlist-mobile-pages#z=whitecity&lang=tr');
  await waitForMap(page);
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const saved = page.locator('#accordion-shortlist-body');
  await saved.getByRole('button', { name: 'Sonraki' }).click();
  await expect(saved.locator('#shortlistPageInfo')).toHaveText('Sayfa 2 / 2');
  await expect(saved.getByRole('button', { name: 'Önceki' })).toBeEnabled();
  await saved.locator('.comparison-mobile [data-shortlist-amount="sabail"]').fill('14000');
  await expect(saved.locator('.comparison-desktop [data-shortlist-amount="sabail"]')).toHaveValue('14000');
  await expect(saved.locator('#shortlistTotal')).toHaveText('$14.000');
  await expect(saved.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).resolves.toBe(true);
  for (const id of ['sabail', 'yasamal', 'narimanov', 'whitecity']) {
    const button = saved.locator('.comparison-mobile [data-shortlist-remove="' + id + '"]');
    await expect(button).toHaveAccessibleName(/Kaldır/);
    await button.click();
  }
  await expect(saved.locator('.shortlist-empty')).toBeFocused();
  await expect(saved.locator('.shortlist-empty')).toContainText('Kısa listeniz boş');
  await expect(page.evaluate(() => JSON.parse(localStorage.getItem('baku2036-v2-shortlist')))).resolves.toEqual({});
});

test('mobile shortcuts open the matching tool and return to the selected area without opening search', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?cache=e2e-direct-tools#lang=en');
  await waitForMap(page);
  const nav = page.locator('#atlasNav');
  const drawer = page.locator('#v2ZoneDrawer');
  await expect(page.locator('#browseZones option:enabled')).toHaveCount(16);
  await page.locator('#browseZones').selectOption('whitecity');
  await expect(drawer).toBeFocused();
  await expect(drawer).toHaveAttribute('data-zone-id', 'whitecity');
  const save = drawer.locator('[data-zone-star]');
  await expect(save).toBeInViewport();
  await save.click();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await expect(save).toBeFocused();
  await expect(nav.locator('#savedCount')).toHaveText('1');
  await drawer.locator('[data-open-tool]').click();
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  for (const tool of ['deal', 'scenarios', 'planner', 'shortlist']) {
    const shortcut = nav.locator('[data-tool="' + tool + '"]');
    if (tool !== 'deal') await shortcut.click();
    const summary = page.locator('#accordion-' + tool + ' .accordion-summary');
    await expect(summary).toBeFocused();
    await expect(summary).toHaveAttribute('aria-expanded', 'true');
    await expect(shortcut).toHaveAttribute('aria-current', 'location');
    const bar = await nav.boundingBox();
    expect((await summary.boundingBox()).y).toBeGreaterThanOrEqual(bar.y + bar.height);
  }
  await expect(page.locator('#shortlistComparison')).toContainText('White City / Khatai');
  await nav.locator('[data-tool="map"]').click();
  await expect(page.locator('#mapShell')).toBeFocused();
  await expect(nav.locator('[data-tool="map"]')).toHaveAttribute('aria-current', 'location');
  await expect(page.locator('#selectionJump')).toBeInViewport();
  await page.locator('#selectionJump').click();
  await expect(drawer).toBeFocused();
  await expect(save).toHaveAttribute('aria-pressed', 'true');
  await save.click();
  await expect(nav.locator('#savedCount')).toBeHidden();
  await page.locator('#closeDetails').click();
  await expect(page.locator('#browseZones')).toBeVisible();
});

test('the bilingual layer key follows visible overlays and the saved view restores hidden layers', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?cache=e2e-layer-key&testHooks=1#lang=en');
  await waitForMap(page);
  const toggle = page.locator('#layersToggle');
  const menu = page.locator('#layerMenu');
  await toggle.click();
  await expect(menu.locator('#heatLegend')).toBeHidden();
  await expect(menu.locator('#ringLegend')).toBeHidden();
  for (const layer of ['admin', 'investments', 'heat']) await menu.locator('[data-layer="' + layer + '"]').click();
  await expect(menu.locator('#heatLegend')).toBeVisible();
  await expect(menu.locator('#areaLegend')).toBeHidden();
  await expect(menu.locator('#rayonLegend')).toBeHidden();
  await expect(menu.locator('#eventsLegend')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(menu).toBeHidden();
  await toggle.click();
  await page.locator('#langTr').click();
  await expect(menu).toBeHidden();
  await expect(page.locator('#browseLabel')).toHaveText('Yatırım bölgeleri');
  await page.locator('#browseZones').selectOption('alat');
  await expect.poll(() => page.evaluate(() => {
    const rect = document.querySelector('#v2Map').getBoundingClientRect();
    const drawer = document.querySelector('#v2ZoneDrawer').getBoundingClientRect();
    const alat = window.__V3TestHooks.getMapView().zones.find(zone => zone.id === 'alat');
    return Math.abs(alat.x - (drawer.left - rect.left) / 2) + Math.abs(alat.y - rect.height / 2);
  })).toBeLessThan(2);
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'alat');
  await expect(page.locator('[data-tool="planner"]')).toHaveText('Bütçe');
  await toggle.click();
  await expect(menu.locator('[data-layer="admin"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(menu.locator('[data-layer="investments"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(menu.locator('#heatLegend')).toContainText('Fiyat değişimi');
  await expect(menu.locator('#ringLegend')).toContainText('2, 5 ve 10 km');
  const features = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
  expect(features.investments.find(zone => zone.id === 'whitecity').label).toBe('White City / Xətai');
});

test('budget results take a keyboard user to the area and preserve the selected profile', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./?cache=e2e-budget-to-map#lang=en');
  await waitForMap(page);
  const budget = page.locator('[data-tool="planner"]');
  await budget.click();
  await page.locator('#profileSelect').selectOption('safe');
  await page.locator('#plannerResults [data-pick-zone="khirdalan"]').press('Enter');
  await expect(page.locator('#v2ZoneDrawer')).toBeFocused();
  await expect(page.locator('#panelTitle')).toBeInViewport();
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'khirdalan');
  await expect(page.locator('#dealZone')).toHaveValue('khirdalan');
  await budget.click();
  await expect(page.locator('#profileSelect')).toHaveValue('safe');
  await expect(page.locator('#budgetRange')).toHaveValue('25000');
});

test('retry after a tile outage restores the selected area and keeps year changes while reloading', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let offline = false;
  await page.route('**/assets/baku-absheron.pmtiles*', route => offline
    ? route.fulfill({ status: 503, body: 'temporary outage' })
    : route.continue());
  await page.goto('./?cache=e2e-late-tile&testHooks=1#z=whitecity&y=2030&lang=en');
  await waitForMap(page);
  await page.waitForLoadState('networkidle');
  const pin = () => page.evaluate(() => window.__V3TestHooks.getMapView().zones.find(zone => zone.id === 'whitecity'));
  const before = await pin();
  offline = true;
  await page.locator('[data-action="reset"]').click();
  await expect(page.locator('#retryData')).toHaveText('Retry', { timeout: 15000 });
  await page.locator('#langTr').click();
  await expect(page.locator('#retryData')).toHaveText('Yeniden deneyin');
  await expect(page.locator('#mapStatus')).toContainText('yenileyin');
  expect(page.__browserErrors.filter(message => message.startsWith('pageerror:'))).toEqual([]);
  page.__browserErrors = []; // The simulated 503 and its browser diagnostic are expected.
  offline = false;
  await page.evaluate(() => {
    document.getElementById('retryData').click();
    window.setYear(2033);
  });
  await waitForMap(page);
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(page.locator('#yearSelect')).toHaveValue('2033');
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  await expect(page).toHaveURL(/#z=whitecity&y=2033&lang=tr/);
  const after = await pin();
  expect(after.x).toBeCloseTo(before.x, 1);
  expect(after.y).toBeCloseTo(before.y, 1);
});

test('a saved water pin never acquires apartment prices on reload', async ({ page }) => {
  await page.goto('./?cache=e2e-bay#pin=49.85,40.36&y=2026&lang=en&admin=0');
  await waitForMap(page);
  await clickCenteredPin(page);
  await expect(page.locator('#rayonMetric')).toHaveText('That’s the sea');
  const saved = page.url();
  expect(saved).toContain('#pin=');
  await page.reload();
  await waitForMap(page);
  await expect(page).toHaveURL(saved);
  await expect(page.locator('#rayonMetric')).toHaveText('That’s the sea');
  await expect(page.locator('#zoneMetric')).toHaveText('No nearby spot');
  await expect(page.locator('#zoneBrief')).toBeHidden();
  await expect(page.locator('#dealZone')).toHaveValue('');
  await page.goto('./tr/?cache=e2e-bay-tr#pin=49.883,40.372');
  await waitForMap(page);
  await expect(page.locator('#zoneBrief')).toBeHidden();
  await expect(page.locator('#dealZone')).toHaveValue('');
});

test('Khirdalan land growth is never applied to an apartment', async ({ page }) => {
  await page.goto('./?cache=e2e-apt&testHooks=1#z=khirdalan&lang=en&market=upside&y=2036&heat=1');
  await waitForMap(page);
  await expect(page.locator('#zoneBrief')).not.toContainText('+130%');
  await expect(page.locator('#zoneBrief')).toContainText('No apartment estimate');
  const layers = await page.evaluate(() => window.__V3TestHooks.getLayerFeatures());
  expect(layers.heat.some(item => item.id === 'khirdalan')).toBe(false);
  expect(layers.investments.find(item => item.id === 'khirdalan').growthPct).toBeNull();
  await page.locator('[data-zone-star="khirdalan"]').click();
  await page.locator('[data-tool="shortlist"]').click();
  await expect(page.locator('#shortlistComparison')).toContainText('No apartment estimate');
  await page.locator('[data-tool="deal"]').click();
  await page.locator('#dealPrice').fill('55000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealCosts summary').click();
  await page.locator('#dealYield').fill('6');
  await page.locator('#dealCheck').click();
  const result = page.locator('#dealResult');
  await expect(result).toContainText('$550 / m²');
  await expect(result).toContainText('within the illustrative range');
  await expect(result).toContainText('land');
  await expect(page.locator('#dealAnnualCash')).toHaveText('$3,300');
  await expect(page.locator('#dealSale, #dealNetProfit, #dealRealProfit')).toHaveCount(0);
  await page.locator('[data-tool="scenarios"]').click();
  await expect(page.locator('#scenarioOutput')).toContainText('No apartment estimate');
  await page.locator('#scenarioMarket').selectOption('flat');
  await expect(page.locator('#dealSale')).toHaveText('$55,000');
  await expect(page.locator('#scenarioResultValue')).toHaveText('0%');
  await page.locator('#scenarioMarket').selectOption('guarded');
  await expect(page.locator('#dealSale')).toHaveCount(0);
  await expect(page.locator('#scenarioResultValue')).toHaveCount(0);
  await page.locator('#langTr').click();
  await expect(page.locator('#zoneBrief')).toContainText('Daire için tahmin yok');
  await expect(result).toContainText('arsa');
  await expect(result).not.toContainText(/NaN|null|undefined/);
});

test('shortlist changes from two open tabs preserve saved places, amounts and removals', async ({ page, context }) => {
  const other = await context.newPage();
  await page.goto('./?cache=e2e-saved-first#z=whitecity&lang=en');
  await other.goto('./tr/?cache=e2e-saved-second#z=yasamal');
  await Promise.all([waitForMap(page), waitForMap(other)]);
  await Promise.all([page.locator('[data-zone-star="whitecity"]').click(), other.locator('[data-zone-star="yasamal"]').click()]);
  for (const tab of [page, other]) {
    await expect(tab.locator('#savedCount')).toHaveText('2');
    await tab.locator('[data-tool="shortlist"]').click();
  }
  const amount = (tab, id) => tab.locator('.comparison-desktop [data-shortlist-amount="' + id + '"]');
  await Promise.all([amount(page, 'whitecity').fill('321.25'), amount(other, 'yasamal').fill('500,12')]);
  await expect(amount(page, 'yasamal')).toHaveValue('500.12');
  await expect(amount(other, 'whitecity')).toHaveValue('321,25');
  await expect(page.locator('#shortlistTotal')).toHaveText('$821.37');
  await expect(other.locator('#shortlistTotal')).toHaveText('$821,37');
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#savedCount')).toHaveText('2');
  await expect(page.locator('#shortlistTotal')).toHaveText('$821.37');
  await other.locator('.comparison-desktop [data-shortlist-remove="whitecity"]').click();
  await expect(page.locator('[data-zone-star="whitecity"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#savedCount')).toHaveText('1');
  await expect(page.locator('#shortlistTotal')).toHaveText('$500.12');
  await other.close();
});

test('Mohammadi nearest metro and station markers exclude depots and standalone exits', async ({ page }) => {
  await page.goto('./?cache=e2e-passenger&testHooks=1#z=mohammadi&lang=en&y=2026');
  await waitForMap(page);
  await expect(page.locator('#stationMetric')).toHaveText('Koroğlu metro stansiyası · 9.6 km');
  const { stations, activeStations, story } = await page.evaluate(() => window.__V3TestHooks.getMetroFeatures());
  expect(stations.map(s => s.label).join('|')).not.toMatch(/depo|çıxış/i);
  expect(activeStations).toHaveLength(story.builtStations);
  expect(activeStations.map(s => s.nameEn)).toEqual(expect.arrayContaining(['28 May', 'Dərnəgül']));
  await page.locator('#langTr').click();
  await expect(page.locator('#stationMetric')).toHaveText('Koroğlu metro stansiyası · 9.6 km');
});

test('Skip map moves focus without replacing a shared view', async ({ page }) => {
  await page.goto('./?cache=e2e-skip#z=whitecity&lang=tr&y=2035&heat=1&market=crash');
  await waitForMap(page);
  const before = page.url();
  await page.locator('#skipMap').press('Enter');
  await expect(page.locator('#v2ZoneDrawer')).toBeFocused();
  await expect(page).toHaveURL(before);
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(page.locator('#yearSelect')).toHaveValue('2035');
  await expect(page).toHaveURL(before);
});

test('WebGL2 unavailable still allows browsing, search and price checks without pricing a raw pin', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args);
    };
  });
  await page.goto('./?cache=e2e-no-webgl#pin=49.85,40.36&lang=en&y=2030');
  const message = page.locator('#mapStatus');
  await expect(message).toContainText('WebGL2');
  await expect(message).toBeVisible();
  await expect(page.locator('#mapToolbar')).toBeHidden();
  await expect(page.locator('#dealZone')).toHaveValue('');
  await expect(page.locator('#panelIntro')).toContainText('unverified');
  await expect(page.locator('#mapFallback button')).toHaveCount(16);
  await page.locator('#mapFallback [data-area="whitecity"]').click();
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'whitecity');
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  await page.locator('#placeSearch').fill('Yasamal');
  await page.locator('#searchResults [role=option]').first().click();
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'yasamal');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.locator('#langTr').click();
  await expect(message).toContainText('Harita');
  await expect(page.locator('#mapFallback button')).toHaveCount(16);
  await expect(page.locator('#yearSelect')).toHaveValue('2030');
  await page.locator('[data-tool="deal"]').click();
  await page.locator('#dealPrice').fill('200000');
  await expect(page.locator('#dealZone')).toHaveValue('yasamal');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('the map tour restarts from 2036 and ends with usable controls on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=e2e-tour-end#y=2036&lang=en');
  await waitForMap(page);
  await page.locator('#showMe').click();
  await expect(page.locator('#cityStory')).toHaveAttribute('data-year', '2026');
  for (const year of [2028, 2030, 2033, 2036]) {
    await page.locator('#cityStorySkip').click();
    await expect(page.locator('#cityStory')).toHaveAttribute('data-year', String(year));
  }
  await expect(page.locator('#cityStoryPause')).toBeHidden();
  await expect(page.locator('#cityStorySkip')).toBeHidden();
  await expect(page.locator('#cityStoryRestart')).toHaveText('Restart tour');
  await page.locator('#langTr').click();
  await expect(page.locator('#cityStoryRestart')).toHaveText('Turu yeniden başlat');
  await page.locator('#cityStoryRestart').click();
  await expect(page.locator('#yearSelect')).toHaveValue('2026');
  await page.locator('#cityStoryPause').click();
  await expect(page.locator('#cityStoryPause')).toHaveText('Devam et');
  await page.locator('#cityStoryFinish').click();
  await expect(page.locator('#cityStory')).toHaveCount(0);
});

test('a water click wins over a nearby investment marker at overview zoom', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [settings, steps] of [['y=2026', 4], ['y=2036&market=upside&admin=0', 3]]) {
    await page.goto('./?cache=bay-overlap#pin=49.85,40.36&lang=en&' + settings);
    await waitForMap(page);
    for (let i = 0; i < steps; i++) {
      await page.locator('[data-action="zoom-out"]').click();
      await page.waitForLoadState('networkidle');
    }
    await clickCenteredPin(page);
    await expect(page.locator('#rayonMetric')).toHaveText('That’s the sea');
    await expect(page.locator('#zoneMetric')).toHaveText('No nearby spot');
    await expect(page.locator('#zoneBrief')).toBeHidden();
    await expect(page.locator('#dealZone')).toHaveValue('');
    await expect(page).toHaveURL(/#pin=/);
    const location = await page.locator('#coordinateMetric').textContent();
    await page.reload();
    await waitForMap(page);
    await expect(page.locator('#coordinateMetric')).toHaveText(location);
    await expect(page.locator('#dealZone')).toHaveValue('');
  }
});

test('costs and apartment yield never carry into a different property area', async ({ page }) => {
  await page.goto('./?cache=rent-switch#z=whitecity&market=flat&lang=en');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealPrice').fill('300000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealCosts summary').click();
  await page.locator('#dealYield').fill('6');
  await page.locator('#dealCosts summary').click();
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealAnnualCash')).toHaveText('$18,000');
  await page.locator('[data-tool=map]').click();
  await page.locator('#placeSearch').fill('Bilgah');
  await page.locator('#placeSearch').press('Enter');
  await page.locator('[data-tool=deal]').click();
  await expect(page.locator('#dealZone')).toHaveValue('bilgah');
  await page.locator('#dealPrice').fill('120000');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealAnnualCash')).toHaveText('$0');
  await expect(page.locator('#dealNetProfit')).toHaveText('$0');
  await page.locator('#dealCosts summary').click();
  await page.locator('#dealTaxes').fill('900');
  await page.locator('#dealZone').selectOption('yasamal');
  await expect(page.locator('#dealTaxes')).toHaveValue('0');
  await page.locator('#dealZone').selectOption('whitecity');
  await expect(page.locator('#dealYield')).toHaveValue('6');
  await expect(page.locator('#dealTaxes')).toHaveValue('0');
});

test('Mohammadi covers both local settlement records and excludes Mehdiabad', async ({ page }) => {
  await page.goto('./?cache=mohammadi-search#z=mohammadi&lang=en');
  await waitForMap(page);
  await expect(page.locator('#coordinateMetric')).toHaveText('40.5060, 49.9020');
  const search = page.locator('#placeSearch');
  for (const [query, index] of [['Məhəmmədli', 0], ['Məhəmmədli', 1], ['Mammadli', 0]]) {
    await search.fill(query);
    await page.locator('#searchResults [role=option]').nth(index).click();
    await expect(page.locator('#dealZone')).toHaveValue('mohammadi');
    await expect(page.locator('#stationMetric')).toContainText('Koroğlu');
  }
  for (const index of [0, 1]) {
    await search.fill('Mehdiabad');
    await page.locator('#searchResults [role=option]').nth(index).click();
    await expect(page.locator('#dealZone')).toHaveValue('');
    await expect(page.locator('#zoneMetric')).toHaveText('No nearby spot');
  }
});

test('project counts separate buyer notes and remain dated across map years', async ({ page }) => {
  await page.goto('./?cache=source-notes#z=narimanov&lang=en');
  await waitForMap(page);
  await expect(page.locator('.brief-projects')).not.toContainText('undocumented');
  await expect(page.locator('.brief-notes')).toContainText('undocumented');
  await page.locator('#closeDetails').click();
  await page.locator('#browseZones').selectOption('sabail');
  await expect(page.locator('.brief-projects')).not.toContainText('Check local building restrictions');
  await expect(page.locator('.brief-notes')).toContainText('Check local building restrictions');
  await page.locator('#showMe').click();
  const summary = page.locator('#cityStoryProjectSummary');
  await expect(summary).toContainText('August 2026');
  const text = await summary.textContent();
  await page.locator('#yearSelect').selectOption('2036');
  await expect(summary).toHaveText(text);
  await page.locator('#langTr').click();
  await expect(summary).toContainText('Ağustos 2026');
  await expect(page.locator('.brief-notes')).not.toContainText('Check local building restrictions');
});

test('the same shortlist field reconciles a second tab edit on blur', async ({ page, context }) => {
  await page.goto('./?cache=conflict#z=whitecity&lang=en');
  await waitForMap(page);
  await page.locator('[data-zone-star="whitecity"]').click();
  await expect(page.locator('#savedCount')).toHaveText('1');
  await page.locator('[data-tool=shortlist]').click();
  const other = await context.newPage();
  await other.goto('./tr/?cache=conflict#z=whitecity');
  await waitForMap(other);
  await other.locator('[data-tool=shortlist]').click();
  const input = tab => tab.locator('.comparison-desktop [data-shortlist-amount=whitecity]');
  await page.bringToFront();
  await input(page).fill('30000');
  await expect(input(other)).toHaveValue('30000');
  await other.bringToFront();
  await input(other).fill('50000');
  await expect(page.locator('#shortlistTotal')).toHaveText('$50,000');
  await page.bringToFront();
  await page.keyboard.press('Tab');
  await expect(input(page)).toHaveValue('50000');
  await expect(page.locator('#shortlistUpdate')).toContainText('another tab');
  await expect(page.locator('#shortlistTotal')).toHaveText('$50,000');
  await expect(input(other)).toHaveValue('50000');
  await other.close();
});

test('cancelled and delayed transport change access, markers and timeline together', async ({ page }) => {
  await page.goto('./?cache=metro-scenarios&testHooks=1#pin=49.8282314,40.3937251&y=2027&lang=en');
  await waitForMap(page);
  const station = page.locator('#stationMetric');
  const metro = () => page.evaluate(() => window.__V3TestHooks.getMetroFeatures());
  await expect(station).toContainText('B-4 · 0 m');
  await expect(station).toContainText('scenario 2027');
  await page.locator('[data-tool=scenarios]').click();
  await page.locator('#scenarioInfra').selectOption('cancelled');
  await expect(station).toContainText('8 Noyabr');
  await expect(page.locator('#timeStory')).toContainText('excludes planned stations');
  const cancelled = await metro();
  expect(cancelled.stations.some(s => s.label === 'B-4')).toBe(false);
  expect(cancelled.lines).toHaveLength(0);
  expect(cancelled.story.builtStations).toBe(27);
  expect(cancelled.story.plannedStations).toBe(0);
  await page.locator('#scenarioInfra').selectOption('late');
  await expect(page.locator('#transportSchedule')).toContainText('3 years');
  await expect(station).toContainText('8 Noyabr');
  await page.locator('#yearSelect').selectOption('2030');
  await expect(station).toContainText('B-4 · 0 m');
  await expect(station).toContainText('scenario 2030');
  await expect(page.locator('#timeStory')).toContainText('Metro B-4');
  await expect(page.locator('#timeStory')).not.toContainText('White City');
  expect((await metro()).story.builtStations).toBe(28);
  await page.locator('#scenarioInfra').selectOption('on');
  expect((await metro()).story.builtStations).toBe(32);
  await page.goto('./tr/?cache=cancel-airport#z=airport&y=2033&infra=cancelled');
  await waitForMap(page);
  await expect(station).toContainText('Qara Qarayev');
});

test('a separate starting value makes the cost of overpaying visible', async ({ page }) => {
  await page.goto('./?cache=overpay#z=whitecity&lang=en');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealPrice').fill('600000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealBasis')).toContainText('asking price');
  await expect(page.locator('#dealSale, #dealNetProfit')).toHaveCount(0);
  await page.locator('#dealValue').fill('300000');
  await expect(page.locator('#dealResult')).toBeEmpty();
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealSale')).toHaveText('$405,000');
  await expect(page.locator('#dealNetProfit')).toHaveText('-$195,000');
  await expect(page.locator('#dealBasis')).toContainText('$300,000');
  await page.locator('#dealPrice').fill('300000');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealSale')).toHaveText('$405,000');
  await expect(page.locator('#dealNetProfit')).toHaveText('$105,000');
  await page.locator('#langTr').click();
  await expect(page.locator('#dealValue')).toHaveValue('300000');
  await expect(page.locator('#dealSale')).toHaveText('$405.000');
  await page.locator('#dealZone').selectOption('bilgah');
  await expect(page.locator('#dealValue')).toHaveValue('');
  await page.locator('#dealValue').fill('0');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult .inline-warning')).toBeVisible();
  await expect(page.locator('#dealSale')).toHaveCount(0);
});

test('an in-page shared link applies the full view and browser history', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=hash-view#z=whitecity&lang=en&y=2026');
  await waitForMap(page);
  await page.goto('./?cache=hash-view#z=khirdalan&lang=tr&y=2035&heat=1&admin=0&market=crash');
  await expect(page.locator('#v2ZoneDrawer')).toHaveAttribute('data-zone-id', 'khirdalan');
  await expect(page.locator('#dealZone')).toHaveValue('khirdalan');
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  await expect(page.locator('#yearSelect')).toHaveValue('2035');
  await expect(page.locator('#scenarioMarket')).toHaveValue('crash');
  await expect(page.locator('[data-layer=heat]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-layer=admin]')).toHaveAttribute('aria-pressed', 'false');
  await page.goBack();
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  await expect(page.locator('#yearSelect')).toHaveValue('2026');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.goForward();
  await expect(page.locator('#dealZone')).toHaveValue('khirdalan');
  await page.goto('./?cache=hash-view#y=2028&metro=0');
  await expect(page.locator('#dealZone')).toHaveValue('');
  await expect(page.locator('#yearSelect')).toHaveValue('2028');
  await expect(page.locator('[data-layer=metro]')).toHaveAttribute('aria-pressed', 'false');
  await page.goto('./?cache=hash-view#pin=49.85,40.36&y=2032');
  await expect(page.locator('#rayonMetric')).toHaveText('That’s the sea');
  await expect(page.locator('#dealZone')).toHaveValue('');
});

test('an event link restores its date without adding events to ordinary pins', async ({ page }) => {
  await page.goto('./?cache=share-event#pin=49.8282314,40.3937251&y=2026&lang=en');
  await waitForMap(page);
  const intro = page.locator('#panelIntro');
  await expect(intro).not.toContainText('B-4');
  await clickCenteredPin(page);
  await expect(intro).toContainText('Planned for 2027');
  await expect(page).toHaveURL(/event=metro-b4/);
  const url = page.url();
  await page.reload();
  await waitForMap(page);
  await expect(page).toHaveURL(url);
  await expect(intro).toContainText('Planned for 2027');
  await expect(intro).toContainText('Metro B-4');
  await page.locator('[data-tool=scenarios]').click();
  await page.locator('#scenarioInfra').selectOption('late');
  await expect(intro).toContainText('Planned for 2030');
  await page.locator('#langTr').click();
  await expect(intro).toContainText('2030 için planlandı');
  await page.locator('#scenarioInfra').selectOption('cancelled');
  await expect(intro).not.toContainText('açılıyor');
  await expect(page).not.toHaveURL(/event=metro-b4/);
  await page.goto('./?cache=share-event#pin=49.845,40.495&event=metro-b4');
  await expect(page.locator('#coordinateMetric')).toHaveText('40.4950, 49.8450');
  await expect(intro).not.toContainText('B-4');
});

async function clickOverviewPin(page, pin, height) {
  test.setTimeout(75000);
  await page.setViewportSize({ width: 1280, height });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#pin=' + pin + '&lang=en');
  await waitForMap(page);
  for (let i = 0; i < 4; i++) {
    await page.locator('[data-action="zoom-out"]').click();
    await page.waitForLoadState('networkidle');
  }
  await clickCenteredPin(page);
}

test('overview pin near White City uses the closest area before and after reload', async ({ page }) => {
  await clickOverviewPin(page, '49.877,40.383&y=2036&market=upside', 1060);
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  await expect(page.locator('#zoneBrief')).toContainText('+140%');
  await expect(page).toHaveURL(/#pin=/);
  const coords = await page.locator('#coordinateMetric').innerText();
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#coordinateMetric')).toHaveText(coords);
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
});

test('overview station symbol preserves the actual distance from the pin', async ({ page }) => {
  await clickOverviewPin(page, '49.8357,40.3937251&y=2027&investments=0', 990);
  const metric = page.locator('#stationMetric');
  await expect(metric).toHaveText(/B-4 · 6\d\d m · scenario 2027/);
  const before = await metric.innerText();
  await page.reload();
  await waitForMap(page);
  await expect(metric).toHaveText(before);
});

test('Airport zone and Circular North each have a land pin and independent distances', async ({ page }) => {
  const area = require('../data/zones.json').find(z => z.id === 'airport');
  const stop = require('../data/metro.json').stations.find(s => s.id === 'plan-circular-north');
  await page.goto('./#z=airport&lang=en&y=2033');
  await waitForMap(page);
  const station = page.locator('#stationMetric');
  const distance = await station.innerText();
  await page.goto('./?view=area#pin=' + area.coords + '&lang=en&y=2033');
  await waitForMap(page);
  await expect(page.locator('#rayonMetric')).toHaveText('Sabunchu');
  await expect(page.locator('#dealZone')).toHaveValue('airport');
  await expect(station).toHaveText(distance);
  expect(distance).toBe('Circular North · 1.1 km · scenario 2033');
  await page.goto('./?view=station#pin=' + stop.coords + '&lang=en&y=2033');
  await waitForMap(page);
  await expect(page.locator('#rayonMetric')).toHaveText('Sabunchu');
  await expect(station).toHaveText('Circular North · 0 m · scenario 2033');
});

test('Check price inside a brief reselects its area after a manual calculation', async ({ page }) => {
  await page.goto('./#z=whitecity&lang=en');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealZone').selectOption('bilgah');
  await page.locator('#dealPrice').fill('120000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealNetProfit')).toHaveText('$45,000');
  await page.locator('[data-tool=map]').click();
  await page.locator('[data-tool=deal]').click();
  await expect(page.locator('#dealZone')).toHaveValue('bilgah');
  await page.locator('[data-tool=map]').click();
  await page.locator('#zoneBrief [data-open-tool]').click();
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  await expect(page.locator('#dealResult')).toBeEmpty();
  await expect(page.locator('#dealPrice')).toHaveValue('');
  await expect(page.locator('#dealArea')).toHaveValue('');
});

test('changing listing size clears a previous valuation while a new offer keeps it', async ({ page }) => {
  await page.goto('./#z=whitecity&lang=en&market=guarded');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealPrice').fill('300000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#dealValue').fill('300000');
  await page.locator('#dealCheck').click();
  await page.locator('#dealPrice').fill('120000');
  await expect(page.locator('#dealValue')).toHaveValue('300000');
  await page.locator('#dealArea').fill('40');
  await expect(page.locator('#dealValue')).toHaveValue('');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealNetProfit')).toHaveText('$42,000');
  await page.locator('#dealCosts summary').click();
  await page.locator('#dealYield').fill('6');
  await page.locator('#dealTaxes').fill('900');
  await page.locator('#dealValue').fill('130000');
  await page.getByRole('button', { name: 'New listing' }).click();
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  for (const id of ['dealValue', 'dealPrice', 'dealArea']) await expect(page.locator('#' + id)).toHaveValue('');
  for (const id of ['dealYield', 'dealTaxes']) await expect(page.locator('#' + id)).toHaveValue('0');
  await expect(page.locator('#dealResult')).toBeEmpty();
});

test('a land offer uses the same area in sot and square metres and rejects undersized inputs', async ({ page }) => {
  await page.goto('./#z=bilgah&market=flat&lang=en');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').fill('0.4');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).not.toContainText('$150,000');
  await expect(page.locator('#dealResult .inline-warning')).toContainText('1 m²');
  await page.locator('#dealArea').fill('40');
  await page.locator('#dealUnit').selectOption('sot');
  await expect(page.locator('#dealArea')).toHaveValue('0.4');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('$1,500 / m²');
  await page.locator('#langTr').click();
  await expect(page.locator('#dealUnit')).toHaveValue('sot');
  await expect(page.locator('#dealResult')).toContainText('$1.500 / m²');
  await page.locator('#dealZone').selectOption('whitecity');
  await expect(page.locator('#dealUnit')).toBeHidden();
  await expect(page.locator('#dealArea')).toHaveValue('40');
});

test('checklist changes reach another open language tab without a redraw', async ({ page, context }) => {
  await page.goto('./#z=whitecity&lang=en');
  await waitForMap(page);
  const other = await context.newPage();
  await other.goto('./tr/#z=whitecity');
  await waitForMap(other);
  const deed = tab => tab.locator('#zoneBrief [data-check-key="0"]');
  await deed(page).check();
  await expect(deed(other)).toBeChecked();
  await deed(other).uncheck();
  await expect(deed(page)).not.toBeChecked();
  await other.close();
});

test('a removed shortlist allocation stays cleared on re-add after reload', async ({ page }) => {
  await page.goto('./#z=whitecity&lang=en');
  await waitForMap(page);
  const star = page.locator('#zoneBrief [data-zone-star]');
  const amount = page.locator('.comparison-desktop [data-shortlist-amount]');
  await star.click();
  await page.locator('[data-tool=shortlist]').click();
  await amount.fill('75000');
  await expect(page.locator('#shortlistTotal')).toHaveText('$75,000');
  await page.locator('.comparison-desktop [data-shortlist-remove]').click();
  await expect(page.locator('.shortlist-empty')).toBeVisible();
  await page.reload();
  await waitForMap(page);
  await star.click();
  await page.locator('[data-tool=shortlist]').click();
  await expect(amount).toHaveValue('');
  await expect(page.locator('#shortlistTotal')).toHaveText('$0');
});

test('the road event and Mohammadi project show the verified 2024 opening in both languages', async ({ page }) => {
  await page.goto('./#pin=49.85,40.47&event=beyukshor-pirshagi&y=2026&lang=en');
  await waitForMap(page);
  const intro = page.locator('#panelIntro');
  await expect(intro).toContainText('7 November 2024');
  await expect(intro).not.toContainText('Scenario year');
  await page.locator('#langTr').click();
  await expect(intro).toContainText('7 Kasım 2024');
  await page.goto('./tr/#z=mohammadi');
  await waitForMap(page);
  await expect(page.locator('.brief-projects time').first()).toHaveText('7 Kasım 2024');
});

test('Green Line coverage follows the opening scenario for all four stations', async ({ page }) => {
  await page.goto('./?testHooks=1#pin=49.9372571,40.37142&y=2030&lang=en');
  await waitForMap(page);
  const station = page.locator('#stationMetric');
  await expect(station).toHaveText('Y16 · 0 m · scenario 2030');
  const names = () => page.evaluate(() => window.__V3TestHooks.getMetroFeatures().activeStations
    .map(s => s.nameEn).filter(n => /^Y1[4-7]$/.test(n)).sort());
  expect(await names()).toEqual(['Y14', 'Y15', 'Y16', 'Y17']);
  await page.locator('[data-tool=scenarios]').click();
  await page.locator('#scenarioInfra').selectOption('late');
  expect(await names()).toEqual([]);
  await page.locator('#yearSelect').selectOption('2033');
  await expect(station).toHaveText('Y16 · 0 m · scenario 2033');
  await page.locator('#scenarioInfra').selectOption('cancelled');
  expect(await names()).toEqual([]);
  await expect(station).not.toContainText('Y16');
});

test('Khojasan passenger station and planned Y17 are distinct from the depot and existing red line', async ({ page }) => {
  await page.goto('./#pin=49.7789656,40.4211926&y=2026&lang=en');
  await waitForMap(page);
  const station = page.locator('#stationMetric');
  await expect(station).toHaveText('Khojasan · 0 m');
  await page.goto('./tr/#pin=49.9520678,40.3724161&y=2026');
  await waitForMap(page);
  await expect(station).toContainText('Həzi Aslanov');
  await page.locator('#yearSelect').selectOption('2030');
  await expect(station).toHaveText('Y17 · 0 m · senaryo 2030');
});

test('Azerbaijani switches the current area, map labels, scenario and search without losing the listing', async ({ page }) => {
  await page.goto('./#z=whitecity&y=2032&lang=en&market=flat');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealPrice').fill('90000');
  await page.locator('#langAz').click({ timeout: 5000 });
  await expect(page.locator('html')).toHaveAttribute('lang', 'az');
  await expect(page.locator('#langAz')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#langEn')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#panelTitle')).toHaveText('Ağ Şəhər / Xətai');
  await expect(page.locator('#zoneBrief')).toContainText('çıxarış');
  await expect(page.locator('#zoneBrief .evidence-claim').first()).toContainText('Yaşıl xətt');
  await expect(page.locator('#dealPrice')).toHaveValue('90000');
  await expect(page.locator('#dealCheck')).toHaveText('Hesabla');
  await expect(page).toHaveURL(/z=whitecity&y=2032&lang=az.*market=flat/);
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#appTitle')).toContainText('Bakı');
  await page.locator('#placeSearch').fill('Ag Seher');
  await expect(page.getByRole('option').filter({hasText:'Ağ Şəhər / Xətai'}).first()).toBeVisible();
  await page.locator('#placeSearch').fill('Hava limanı');
  await expect(page.locator('#searchResults')).toContainText('Heydər Əliyev Beynəlxalq Hava Limanı');
  await page.locator('#langTr').click();
  await expect(page.locator('#panelTitle')).toHaveText('White City / Xətai');
});

test('Azerbaijani fixed page, guide and return link respect the language', async ({ page }) => {
  await page.goto('./az/#z=bilgah&lang=tr');
  await waitForMap(page);
  await expect(page.locator('#languageLock')).toHaveText('Azərbaycan dili');
  await expect(page.locator('html')).toHaveAttribute('lang','az');
  await expect(page.locator('#panelTitle')).toContainText('Bilgəh');
  await expect(page.locator('#howToVideoLink')).toHaveAttribute('href','how-to.html?lang=az');
  await page.goto('./how-to.html?lang=az');
  await expect(page.locator('#howToPageTitle')).toHaveText('Xəritədən necə istifadə etməli?');
  const guide = page.locator('#howToVideo');
  await expect.poll(() => guide.evaluate(video => video.currentSrc)).toContain('assets/how-to-use-az.webm');
  await expect.poll(() => guide.evaluate(video => video.duration)).toBeGreaterThan(0);
  await page.locator('#howToBack').click();
  await waitForMap(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'az');
});

test('Azerbaijani uses local decimals, transport dates and a readable three-button header', async ({page}) => {
  await page.setViewportSize({width: 320,height: 760});
  await page.goto('./?lang=az#pin=49.85,40.47&event=beyukshor-pirshagi&y=2026');
  await waitForMap(page);
  await expect(page.locator('#panelIntro')).toContainText('7 noyabr 2024');
  const title = await page.locator('#appTitle').boundingBox();
  const group = await page.locator('.language-switch').boundingBox();
  expect(title.x + title.width).toBeLessThanOrEqual(group.x);
  await expect(page.locator('#centreMetric')).toHaveText(/\d+,\d km/);
  await page.locator('[data-tool=planner]').click();
  await page.locator('#profileSelect').selectOption('summer');
  await expect(page.locator('#plannerResults')).toContainText('0,43 sot (43 m²)');
  await expect(page.locator('#budgetOutput')).toHaveText(/60[.\s]000 \$/);
  await expect(page.locator('#plannerResults')).not.toContainText('Land only');
  await page.locator('#langEn').click();
  await expect(page.locator('#panelIntro')).toContainText('7 November 2024');
  await page.locator('#langAz').click();
  await expect(page.locator('#panelIntro')).toContainText('7 noyabr 2024');
});

test('Azerbaijani accepts decimal commas in listings and savings even on English keyboards', async ({page}) => {
  await page.goto('./#z=bilgah&lang=az');
  await waitForMap(page);
  await page.locator('[data-zone-star]').click();
  await page.locator('[data-tool=shortlist]').click();
  const amount = page.locator('[data-shortlist-amount]:visible').first();
  await amount.pressSequentially('125,50');
  await expect(page.locator('#shortlistTotal')).toHaveText('125,5 $');
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealUnit').selectOption('sot');
  await page.locator('#dealArea').pressSequentially('0,4');
  await page.locator('#dealPrice').fill('60.000,00');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('1.500 $ / m²');
  await page.locator('#dealUnit').selectOption('m2');
  await expect(page.locator('#dealArea')).toHaveValue('40');
  await page.locator('#dealCosts > summary').click();
  await page.locator('#dealYield').fill('5,5');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealAnnualCash')).toHaveText('3.300 $');
  await page.locator('#langEn').click();
  await expect(page.locator('#dealPrice')).toHaveValue('60000');
  await expect(page.locator('#dealYield')).toHaveValue('5.5');
  await expect(page.locator('#dealAnnualCash')).toHaveText('$3,300');
});

test('Bilgəh range endpoints keep the same verdict and resale eligibility in sot and m²', async ({ page }) => {
  await page.goto('./az/#z=bilgah');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  const unit = page.locator('#dealUnit');
  await unit.selectOption('sot');
  await page.locator('#dealArea').fill('2,3');
  for (const [amount, verdict, blocked] of [
    ['414000', 'aralıqdadır', false], ['413999,99', 'aralıqdadır', false],
    ['414000,01', 'yuxarı həddini aşır', true], ['230000', 'aralıqdadır', false],
    ['229999,99', 'aşağı həddindən azdır', false]
  ]) {
    await page.locator('#dealPrice').fill(amount);
    await page.locator('#dealCheck').click();
    const result = page.locator('#dealResult');
    await expect(result).toContainText(verdict);
    await expect(page.locator('#dealNetProfit')).toHaveCount(blocked ? 0 : 1);
    const landResult = await result.innerText();
    await unit.selectOption('m2');
    await expect(page.locator('#dealArea')).toHaveValue('230');
    await page.locator('#dealCheck').click();
    await expect(result).toHaveText(landResult, { useInnerText: true });
    await unit.selectOption('sot');
    await expect(page.locator('#dealArea')).toHaveValue('2,3');
  }
});

test('Turkish decimal commas work for sot, cash flow, examples and saved amounts', async ({ page }) => {
  await page.goto('./#lang=tr&z=bilgah');
  await waitForMap(page);
  await page.locator('[data-zone-star]').click();
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealUnit').selectOption('sot');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').pressSequentially('0,4');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('$1.500 / m²');
  await expect(page.locator('#dealAreaHint')).toContainText('40 m²');
  await page.locator('#dealPrice').fill('60.000,00');
  await page.locator('#dealCosts summary').click();
  await page.locator('#dealYield').fill('5,5');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealAnnualCash')).toHaveText('$3.300');
  await page.locator('#sampleMonth').fill('2025-12');
  for (const [i, amount] of ['1450', '1.500,50', '1600'].entries()) {
    await page.locator('[data-unit-price]').nth(i).fill(amount);
  }
  await expect(page.locator('#sampleSummary')).toContainText('$1.500,5');
  await page.locator('#langEn').click();
  await expect(page.locator('#dealPrice')).toHaveValue('60000');
  await expect(page.locator('#dealArea')).toHaveValue('0.4');
  await expect(page.locator('#dealYield')).toHaveValue('5.5');
  await page.locator('#langTr').click();
  await expect(page.locator('#dealArea')).toHaveValue('0,4');
  await page.locator('[data-tool=shortlist]').click();
  await page.locator('[data-shortlist-amount]:visible').first().pressSequentially('125,50');
  await expect(page.locator('#shortlistTotal')).toHaveText('$125,5');
});

test('invalid cost drafts survive scenario and language changes until corrected or cleared', async ({ page }) => {
  await page.goto('./#lang=az&z=bilgah');
  await waitForMap(page);
  const deal = page.locator('[data-tool=deal]');
  const maintenance = page.locator('#dealMaintenance');
  const check = page.locator('#dealCheck');
  const error = page.locator('#dealResult .inline-warning');
  await deal.click();
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').fill('40');
  await page.locator('#dealCosts summary').click();
  await maintenance.fill('1,000.25');
  await check.click();
  await expect(error).toBeVisible();
  await page.locator('[data-tool=scenarios]').click();
  await page.locator('#scenarioMarket').selectOption('flat');
  await deal.click();
  await expect(maintenance).toHaveValue('1,000.25');
  await expect(maintenance).toHaveAttribute('aria-invalid', 'true');
  await expect(error).toBeVisible();
  await check.click();
  await expect(page.locator('#dealNetProfit')).toHaveCount(0);
  await page.locator('#langEn').click();
  await expect(maintenance).toHaveValue('1,000.25');
  await expect(error).toBeVisible();
  await check.click();
  await expect(maintenance).toBeFocused();
  await expect(page.locator('#dealNetProfit')).toHaveCount(0);
  await page.locator('#langAz').click();
  await page.locator('#dealZone').selectOption('yasamal');
  await expect(maintenance).toHaveValue('0');
  await page.locator('#dealZone').selectOption('bilgah');
  await expect(maintenance).toHaveValue('1,000.25');
  await maintenance.fill('1.000,25');
  await check.click();
  await expect(page.locator('#dealNetProfit')).toHaveText('-10.003 $');
  await maintenance.fill('');
  await check.click();
  await expect(page.locator('#dealNetProfit')).toHaveText('0 $');
});

test('metro search ranks 28 May station above settlements and restores the station link', async ({ page }) => {
  await page.goto('./#lang=az');
  await waitForMap(page);
  const search = page.locator('#placeSearch');
  const options = page.locator('#searchResults [role=option]');
  for (const [query, station] of [['Iceriseher', 'İçərişəhər'], ['Koroğlu', 'Koroğlu'], ['28 May', '28 May']]) {
    await search.fill(query);
    await expect(options.first()).toContainText(station);
    await expect(options.first()).toContainText('Metro stansiyası');
  }
  await expect(options).toHaveCount(3);
  await expect(options.nth(1)).toContainText('Yaşayış məntəqəsi');
  await search.press('Enter');
  await expect(page.locator('#stationMetric')).toHaveText('28 May · 0 m');
  await expect(page.locator('#coordinateMetric')).toHaveText('40.3799, 49.8486');
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('28 May');
  await expect(page.locator('#stationMetric')).toHaveText('28 May · 0 m');
  await page.locator('#langTr').click();
  await search.fill('28 May');
  await expect(options.first()).toContainText('Metro istasyonu');
  await options.nth(1).click();
  await expect(page).toHaveURL(/place=idda-4089/);
  await expect(page.locator('#coordinateMetric')).toHaveText('40.4605, 49.6397');
});

test('planned metro search follows delayed and cancelled routes without counting exits or depots', async ({ page }) => {
  await page.goto('./#lang=en&y=2030&infra=late');
  await waitForMap(page);
  const input = page.locator('#placeSearch');
  const list = page.locator('#searchResults [role=option]');
  await input.fill('B-4');
  await expect(list).toHaveCount(1);
  await expect(list).toContainText(/planned.*2030/i);
  await input.fill('Y14');
  await expect(list).toContainText(/planned.*2033/i);
  await input.press('Enter');
  await expect(page.locator('#panelIntro')).toContainText(/planned.*2033/i);
  await expect(page.locator('#stationMetric')).not.toContainText('Y14');
  await page.locator('#yearSelect').selectOption('2033');
  await expect(page.locator('#stationMetric')).toContainText('Y14 · 0 m');
  await page.locator('[data-tool=scenarios]').click();
  await page.locator('#scenarioInfra').selectOption('cancelled');
  await page.locator('[data-tool=map]').click();
  await expect(page.locator('#panelIntro')).not.toContainText(/planned.*2033/i);
  for (const query of ['B-4', 'Y14', 'Dərnəgül deposu', '28 May 2-ci çıxış']) {
    await input.fill(query);
    await expect(list).toHaveCount(0);
  }
  await input.fill('Koroglu metro');
  await expect(list.first()).toContainText('Metro station');
});

test('district asking medians show original AZN, dated USD conversion and missing sales separately', async ({ page }) => {
  await page.goto('./#z=narimanov&lang=en');
  await waitForMap(page);
  const prices = page.locator('#zoneBrief .district-prices');
  await expect(prices).toContainText('November 2026');
  await expect(prices).toContainText('3,133.3 AZN');
  await expect(prices).toContainText('$1,843.12');
  await expect(prices).toContainText('3,304.5 AZN');
  await expect(prices).toContainText('Sample size');
  await expect(prices).toContainText('Completed sales');
  await expect(prices.locator('a[href*="aqp.gov.az"]')).toHaveAttribute('href', /pdf#page=3$/);
  await expect(prices.locator('a[href*="cbar.az"]')).toContainText('30 November 2026');
  await page.locator('#langAz').click();
  await expect(prices).toContainText('3.304,5 AZN');
  await page.locator('#clearSelection').click();
  await page.locator('#browseZones').selectOption('bilgah');
  await expect(prices).toHaveCount(0);
});

test('local price examples keep AZN and USD, asking prices and sales independent', async ({ page }) => {
  await page.goto('./#z=narimanov&lang=en&market=flat');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await expect(page.locator('#dealReference')).toContainText('3,133.3 AZN');
  await page.locator('#dealPrice').fill('200000');
  await page.locator('#dealArea').fill('100');
  await page.locator('#sampleCurrency').selectOption('AZN');
  await page.locator('#sampleMonth').fill('2026-11');
  const examples = page.locator('[data-unit-price]');
  for (const [i, n] of ['3060', '3400', '3570'].entries()) await examples.nth(i).fill(n);
  const summary = page.locator('#sampleSummary');
  await expect(summary).toContainText('Asking prices · 2026-11 · 3 examples');
  await expect(summary).toContainText('Median 3,400 AZN / m²');
  await expect(summary).toContainText('3,060–3,570 AZN');
  await expect(summary).toContainText('$2,000');
  await expect(summary).toContainText('$1,800–$2,100');
  await expect(summary).toContainText('0%');
  await page.locator('#sampleBasis').selectOption('sale');
  await expect(examples.first()).toHaveValue('');
  await page.locator('#sampleBasis').selectOption('asking');
  await page.locator('#sampleCurrency').selectOption('USD');
  await expect(examples.first()).toHaveValue('');
  await page.locator('#sampleCurrency').selectOption('AZN');
  await page.locator('#langAz').click();
  await expect(examples.first()).toHaveValue('3060');
  await expect(summary).toContainText('3.400 AZN');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealSale')).toHaveText('200.000 $');
});

test('exact budgets and minimum plot sizes filter the map, results and saved matches together', async ({ page }) => {
  await page.goto('./?testHooks=1#lang=az&z=whitecity');
  await waitForMap(page);
  await page.locator('[data-tool=planner]').click();
  await page.locator('#profileSelect').selectOption('summer');
  await page.locator('#plannerKind').selectOption('house');
  const results = page.locator('#plannerResults');
  await expect(results.locator('.zone-result')).toHaveCount(0);
  await expect(page.locator('#plannerNotice')).toContainText('ev');
  await expect(page.locator('#saveProfileMatches')).toBeHidden();
  await page.locator('#plannerMinArea').fill('200');
  await expect(page.locator('#plannerNotice')).toContainText('300 $');
  await page.locator('#plannerKind').selectOption('land');
  await expect(results.locator('.zone-result')).toHaveCount(0);
  await expect(page.locator('#plannerOutOfReach')).toContainText('280.000 $');
  await page.locator('#budgetExact').fill('279.999,99');
  await expect(results.locator('.zone-result')).toHaveCount(2);
  await expect(results).not.toContainText('Bilgəh');
  const visibleZones = () => page.evaluate(async () =>
    (await window.__V3TestHooks.getLayerFeatures()).investments.filter(zone => !zone.dim).map(zone => zone.id).sort());
  await expect.poll(visibleZones).toEqual(['mardakan', 'novkhani']);
  await page.locator('#saveProfileMatches').click();
  await expect(page.locator('#savedCount')).toHaveText('2');
  await page.locator('#langEn').click();
  await expect(page.locator('#budgetExact')).toHaveValue('279999.99');
  await expect(page.locator('#plannerKind')).toHaveValue('land');
  await page.locator('#budgetExact').fill('280000');
  await expect(results.locator('.zone-result')).toHaveCount(3);
  await page.locator('#plannerMinArea').fill('-1');
  await expect(page.locator('#plannerMinArea')).toHaveAttribute('aria-invalid', 'true');
  await expect(results.locator('.zone-result')).toHaveCount(0);
  await page.locator('#plannerMinArea').fill('200');
  await page.locator('#profileSelect').selectOption('');
  await expect(page.locator('#budgetOutput')).toHaveText('$280,000');
  await page.locator('#plannerKind').selectOption('apt');
  await expect(results).toContainText('Khirdalan');
  await expect(results).not.toContainText('Bilgah');
});

test('different map and listing areas stay named with an explicit way to use the map area', async ({ page }) => {
  await page.goto('./#lang=az&z=whitecity');
  await waitForMap(page);
  const deal = page.locator('[data-tool=deal]');
  await deal.click();
  await page.locator('#dealZone').selectOption('bilgah');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealArea').fill('40');
  await page.locator('#dealCheck').click();
  await page.locator('[data-tool=scenarios]').click();
  await page.locator('#scenarioInfra').selectOption('cancelled');
  await expect(page.locator('#scenarioOutput')).toContainText('Ağ Şəhər');
  await expect(page.locator('#scenarioOutput')).toContainText('−19%');
  await deal.click();
  await expect(page.locator('#dealResult')).toContainText('Bilgəh');
  await expect(page.locator('#dealScenario')).toContainText('−17,5%');
  const useMap = page.locator('#dealUseMap');
  await expect(useMap).toContainText('Ağ Şəhər');
  await useMap.click();
  await expect(page.locator('#dealZone')).toHaveValue('whitecity');
  await expect(page.locator('#dealPrice')).toHaveValue('60000');
  await expect(page.locator('#dealResult')).toBeEmpty();
  await expect(useMap).toBeHidden();
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('Ağ Şəhər');
  await expect(page.locator('#dealScenario')).toContainText('−19%');
});

test('price map labels the fixed 2026–2036 scenario in every language and year', async ({ page }) => {
  await page.goto('./#lang=az&heat=1&y=2026');
  await waitForMap(page);
  for (const [language, year] of [['Az', '2026'], ['En', '2033'], ['Tr', '2036']]) {
    await page.locator('#lang' + language).click();
    await page.locator('#yearSelect').selectOption(year);
    await expect(page.locator('#heatPeriod')).toBeVisible();
    await expect(page.locator('#heatPeriod')).toContainText('2026–2036');
    await page.locator('#layersToggle').click();
    await expect(page.locator('#heatLegend')).toContainText('2026–2036');
    await expect(page.locator('[data-layer=heat]')).toContainText('2026–2036');
    await page.keyboard.press('Escape');
  }
  await page.locator('#layersToggle').click();
  await page.locator('[data-layer=heat]').click();
  await expect(page.locator('#heatPeriod')).toBeHidden();
});

test('each full area report links the 2040 Master Plan and shows a local caution', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#lang=az&z=whitecity');
  await waitForMap(page);
  const plan = page.locator('#zoneBrief .official-plan');
  await expect(plan).toContainText('2040');
  await expect(plan).toContainText('211–213');
  await expect(plan).toContainText('yaşıl dəhliz');
  const zones = require('../data/zones.json');
  for (const zone of zones) {
    await page.locator('#clearSelection').click();
    await page.locator('#browseZones').selectOption(zone.id);
    await expect(plan).toContainText(zone.officialPlan.cautionAz);
    await expect(plan).toContainText(String(zone.officialPlan.source.pages[0]));
    await expect(plan.locator('a').first()).toHaveAttribute('href', /^https:\/\/arxkom\.gov\.az\//);
  }
  await page.locator('#langTr').click();
  await expect(plan).toContainText('Serbest Ekonomi');
  await page.locator('#langEn').click();
  await expect(plan).toContainText('Free Economic Zone');
});
