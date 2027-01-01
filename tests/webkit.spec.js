const { test, expect } = require('@playwright/test');

async function waitForMap(page) {
  await expect(page.locator('#v2Map canvas')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#mapStatus')).toHaveText(/Click a location|Coğrafyayı|Məlumat almaq üçün/, { timeout: 30000 });
}

test('WebKit loads the map without browser errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`http ${response.status()}: ${response.url()}`); });
  await page.goto('./?cache=webkit-map#lang=en');
  await waitForMap(page);
  expect(errors).toEqual([]);
});

test('WebKit fits Turkish property examples on mobile and restores the draft after a scenario change', async ({ page }) => {
  await page.goto('./tr/?cache=webkit-examples#z=mohammadi');
  await waitForMap(page);
  const deal = page.locator('#accordion-deal .accordion-summary');
  await deal.click();
  await expect(page.locator('#dealReference')).toContainText('$15–$35 / m²');
  await page.locator('#sampleMonth').fill('2025-09');
  const prices = page.locator('[data-unit-price]');
  for (const [i, p] of ['25', '20', '19'].entries()) await prices.nth(i).fill(p);
  await expect(page.locator('#sampleSummary')).toContainText('Medyan $20 / m²');
  await page.locator('#accordion-scenarios .accordion-summary').click();
  await page.locator('#scenarioMarket').selectOption('crash');
  await deal.click();
  await expect(page.locator('#sampleSummary')).toContainText('Medyan $20 / m²');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('WebKit allows page scrolling to start over the mobile map', async ({ page }) => {
  await page.goto('./?cache=webkit-mobile-map-scroll#y=2026&lang=en');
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

test('WebKit can reach the map controls before tapping and open the selected place', async ({ page }) => {
  await page.goto('./?cache=webkit-map-engagement#y=2026&lang=en');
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

test('WebKit loads all fixed language entry points without asset errors', async ({ page }) => {
  for (const entry of [
    { path: './en/', hash: '#lang=tr', lang: 'en', legend: 'District borders' },
    { path: './tr/', hash: '#lang=en', lang: 'tr', legend: 'İlçe sınırları' },
    { path: './az/', hash: '#lang=tr', lang: 'az', legend: 'Rayon sərhədləri' }
  ]) {
    const errors = [];
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()}: ${response.url()}`);
    });
    await page.goto(`${entry.path}?cache=webkit-fixed-${entry.lang}${entry.hash}`);
    await waitForMap(page);
    await expect(page.locator('html')).toHaveAttribute('lang', entry.lang);
    await expect(page.locator('#rayonLegend')).toHaveText(entry.legend);
    await expect(page.locator('.language-switch')).toHaveCount(0);
    expect(errors).toEqual([]);
  }
});

test('WebKit loads the silent how-to walkthrough in all languages', async ({ page }) => {
  for (const entry of [
    { path: './how-to.html?lang=en', lang: 'en', title: 'How to use the map' },
    { path: './how-to.html?lang=tr', lang: 'tr', title: 'Harita nasıl kullanılır?' },
    { path: './how-to.html?lang=az', lang: 'az', title: 'Xəritədən necə istifadə etməli?' }
  ]) {
    const errors = [];
    page.on('response', response => {
      if (response.status() >= 400) errors.push(`${response.status()}: ${response.url()}`);
    });
    await page.goto(`${entry.path}&cache=webkit-howto-${entry.lang}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('lang', entry.lang);
    await expect(page.locator('#howToPageTitle')).toHaveText(entry.title);
    await expect(page.locator('#howToVideo')).toBeVisible();
    await expect.poll(() => page.locator('#howToVideo').evaluate(video => video.canPlayType('video/webm'))).toMatch(/probably|maybe/);
    await expect(page.locator('#howToVideo')).not.toHaveAttribute('autoplay', '');
    expect(errors).toEqual([]);
  }
});

test('WebKit keeps the bilingual drawer collapse flow usable', async ({ page }) => {
  await page.goto('./?cache=webkit-drawer#z=whitecity&y=2030&lang=tr');
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('White City / Xətai');
  await expect(page.locator('#nextAction')).toContainText('Bu yeri karşılaştırmadan önce kanıtları ve ana riski inceleyin.');
  await page.locator('#showDetails').click();
  await expect(page.locator('#zoneDetailContent')).toBeVisible();
  await page.locator('#collapseDetails').click();
  await expect(page.locator('#v2ZoneDrawer')).toHaveClass(/is-collapsed/);
  await expect(page.locator('#showDetails')).toHaveText('Kanıt ve riski incele');
  await page.locator('#showDetails').click();
  await expect(page.locator('#zoneBrief')).toBeVisible();
  await expect(page.locator('#nextAction')).toContainText('Bu yeri karşılaştırmadan önce kanıtları ve ana riski inceleyin.');
  await page.locator('#langTr').focus();
  await expect(page.locator('body')).toHaveClass(/engaged/);
  await page.locator('#langEn').click();
  await expect(page.locator('#closeDetails')).toHaveText('Close');
  await page.locator('#closeDetails').click();
  await expect(page.locator('#panelTitle')).toHaveText('Tap a circle to see what’s coming');
});

test('WebKit keeps the 390px safe-area and touch layout usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?cache=webkit-mobile#z=whitecity&y=2026&lang=en');
  await waitForMap(page);
  await page.locator('#layersToggle').evaluate(element => element.click());
  await expect(page.locator('#layerMenu')).toHaveClass(/open/);
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(viewport).toContain('viewport-fit=cover');
  const selectors = [
    '.search-box', '#langEn', '#langTr', '.map-button:not(.layer-button):not(#layersToggle)', '#layersToggle',
    '.layer-menu .layer-button', '#collapseDetails', '#closeDetails', '.drawer-action', '#clearSelection', '.howto-video-link'
  ];
  const sizes = await page.locator(selectors.join(', ')).evaluateAll(elements => elements
    .filter(element => !element.hidden && element.offsetParent !== null && getComputedStyle(element).display !== 'none' && getComputedStyle(element).visibility !== 'hidden')
    .map(element => {
      const box = element.getBoundingClientRect();
      return { id: element.id || element.className, width: Math.round(box.width), height: Math.round(box.height) };
    }));
  expect(sizes.filter(size => size.width < 44 || size.height < 44)).toEqual([]);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBeTruthy();
});

test('WebKit presents shortlist comparison by criterion without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem('baku2036-v2-shortlist', JSON.stringify({ whitecity: true, yasamal: true, narimanov: true })));
  await page.goto('./?cache=webkit-shortlist-comparison#lang=en');
  await waitForMap(page);
  await page.locator('#accordion-shortlist .accordion-summary').click();
  const comparison = page.locator('#shortlistComparison');
  await expect(comparison).toBeVisible();
  await expect(comparison.locator('.comparison-desktop')).toBeHidden();
  await expect(comparison.locator('.comparison-mobile')).toBeVisible();
  await expect(comparison.locator('.comparison-mobile [data-comparison-criterion]')).toHaveCount(7);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBeTruthy();
});

test('WebKit converts land units without losing a valuation and clears it on a size edit', async ({ page }) => {
  await page.goto('./tr/#z=bilgah&market=flat');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealUnit').selectOption('sot');
  await page.locator('#dealArea').fill('0.4');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealValue').fill('55000');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('$1.500 / m²');
  await page.locator('#dealUnit').selectOption('m2');
  await expect(page.locator('#dealArea')).toHaveValue('40');
  await expect(page.locator('#dealValue')).toHaveValue('55000');
  await page.locator('#dealArea').fill('45');
  await expect(page.locator('#dealValue')).toHaveValue('');
  await expect(page.locator('#dealSizeNotice')).toBeVisible();
  await page.locator('#dealZone').selectOption('whitecity');
  await expect(page.locator('#dealArea')).not.toHaveAccessibleDescription(/sot/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('Azerbaijani mobile controls fit and calculate land prices in sot', async ({page}) => {
  await page.setViewportSize({width: 360, height: 780});
  await page.goto('./#z=bilgah&lang=az');
  await waitForMap(page);
  await expect(page.locator('#langAz')).toBeInViewport();
  await expect(page.locator('#stationMetricLabel')).toContainText('metro');
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealUnit').selectOption('sot');
  await page.locator('#dealArea').pressSequentially('0,4');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText(/1[.\s]500 \$ \/ m²/);
  await expect(page.locator('#dealReset')).toHaveText('Yeni elan');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('WebKit keeps Turkish decimal keystrokes and consistent sot verdicts on mobile', async ({ page }) => {
  await page.goto('./tr/#z=bilgah');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealUnit').selectOption('sot');
  await page.locator('#dealArea').pressSequentially('0,4');
  await page.locator('#dealPrice').fill('60000');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealResult')).toContainText('$1.500 / m²');
  await page.locator('#dealArea').fill('2,3');
  await page.locator('#dealPrice').fill('414000');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealNetProfit')).toHaveText('$155.250');
  await page.locator('#dealUnit').selectOption('m2');
  await expect(page.locator('#dealArea')).toHaveValue('230');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealNetProfit')).toHaveText('$155.250');
});

test('WebKit can find a metro station on an Azerbaijani phone and reopen its link', async ({ page }) => {
  await page.goto('./az/');
  await waitForMap(page);
  await page.locator('#placeSearch').fill('İçərişəhər');
  const station = page.locator('#searchResults [role=option]').first();
  await expect(station).toContainText('Metro stansiyası');
  await station.click();
  await expect(page.locator('#stationMetric')).toHaveText('İçərişəhər · 0 m');
  await page.reload();
  await waitForMap(page);
  await expect(page.locator('#panelTitle')).toHaveText('İçərişəhər');
  await expect(page.locator('#stationMetric')).toHaveText('İçərişəhər · 0 m');
});

test('phone calculator keeps Azerbaijani amounts and currencies on one line', async ({ page }) => {
  await page.goto('./az/#z=bilgah');
  await waitForMap(page);
  await page.locator('[data-tool=deal]').click();
  await page.locator('#dealPrice').fill('414000');
  await page.locator('#dealArea').fill('230');
  await page.locator('#dealCheck').click();
  await expect(page.locator('#dealRealProfit')).toHaveText('155.250 $');
  for (const width of [320, 360, 375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const rows = await page.locator('.deal-cashflows dd').evaluateAll(nodes => nodes.map(el => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return new Set([...r.getClientRects()].map(rect => Math.round(rect.top))).size;
    }));
    expect(rows).toEqual([1, 1, 1, 1, 1, 1]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
