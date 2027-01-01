const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('@playwright/test');

const root = path.resolve(__dirname, '..');
const port = 8124;
const baseUrl = `http://127.0.0.1:${port}`;
const recordingDir = path.join(root, 'assets', '.recording');
const outputPath = path.join(root, 'assets', 'how-to-use.webm');

function pause(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${baseUrl}/`);
      if (response.ok) return;
    } catch {}
    await pause(100);
  }
  throw new Error('The local recording server did not start.');
}

// Record the real Azerbaijani page once the tiles are ready, without a blank loading sequence.
async function recordAzerbaijani(browser) {
  const size = { width: 1200, height: 800 };
  const page = await browser.newPage({ viewport: size, locale: 'az-AZ', reducedMotion: 'reduce' });
  await page.goto(baseUrl + '/az/', { waitUntil: 'networkidle' });
  await page.locator('#mapStatus[data-status="ready"]').waitFor({ state: 'attached' });
  const file = path.join(root, 'assets', 'how-to-use-az.webm');
  await page.screencast.start({ path: file, size, quality: 94 });
  const caption = (step, text) => page.screencast.showOverlay(
    '<div style="position:fixed;bottom:46px;left:24px;color:#fff;background:#112b3e;border-radius:9px;' +
    'padding:14px 22px;font:600 20px/1.35 system-ui;box-shadow:0 3px 15px #0002">' +
    '<span style="color:#ffdb8e;margin-right:14px">' + step + ' / 3</span>' + text + '</div>'
  );
  const search = await caption(1, 'Maraqlandığınız yeri axtarın.');
  await pause(900);
  await page.locator('#placeSearch').pressSequentially('Ağ Şəhər', { delay: 135 });
  await pause(1250);
  await page.locator('.search-result').first().click();
  await search[Symbol.asyncDispose]();
  const area = await caption(2, 'İli seçin və ərazi barədə məlumatı oxuyun.');
  await pause(1000);
  await page.locator('#yearSelect').selectOption('2032');
  await pause(2200);
  await area[Symbol.asyncDispose]();
  await page.locator('[data-open-tool="accordion-deal"]').click();
  const offer = await caption(3, 'Elan qiymətini və sahəni daxil edib “Hesabla” düyməsinə basın.');
  await pause(750);
  await page.locator('#dealPrice').pressSequentially('210000', {delay: 115});
  await page.locator('#dealArea').pressSequentially('70', {delay: 180});
  await pause(1000);
  await offer[Symbol.asyncDispose]();
  await page.locator('#dealCheck').click();
  await page.locator('#dealResult').evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  await pause(2800);
  await page.screencast.stop();
  await page.close();
  console.log('Recorded ' + file);
}

async function record() {

  const server = spawn(process.execPath, [path.join(root, 'scripts', 'serve-static.js'), '--port', String(port)], {
    cwd: root,
    stdio: 'ignore'
  });
  let browser;
  try {
    await waitForServer();
    browser = await chromium.launch({ headless: true });
    if (process.argv.includes('--az')) {
      await recordAzerbaijani(browser);
      return;
    }
    fs.mkdirSync(recordingDir, { recursive: true });
    const context = await browser.newContext({
      viewport: { width: 1024, height: 640 },
      recordVideo: { dir: recordingDir, size: { width: 1024, height: 640 } }
    });
    const page = await context.newPage();
    const recording = page.video();

    await page.goto(`${baseUrl}/?record=how-to&lang=en`, { waitUntil: 'networkidle' });
    await page.locator('#mapStatus').waitFor({ state: 'visible', timeout: 30000 });
    await pause(900);

    await page.locator('#placeSearch').focus();
    await page.locator('#placeSearch').fill('White City');
    await pause(900);
    await page.locator('.search-result').first().focus();
    await page.locator('.search-result').first().click();
    await pause(1500);

    await page.locator('#collapseDetails').focus();
    await page.locator('#collapseDetails').click();
    await pause(1000);
    await page.locator('#showDetails').focus();
    await page.locator('#showDetails').click();
    await pause(1000);

    await page.locator('#accordion-sources').scrollIntoViewIfNeeded();
    await pause(700);
    await page.locator('#accordion-sources .accordion-summary').focus();
    await page.locator('#accordion-sources .accordion-summary').click();
    await pause(1300);

    await page.close();
    const generatedPath = await recording.path();
    await context.close();
    fs.copyFileSync(generatedPath, outputPath);
    const size = fs.statSync(outputPath).size;
    if (!size) throw new Error('The recorded video is empty.');
    fs.rmSync(recordingDir, { recursive: true, force: true });
    process.stdout.write(`Recorded ${outputPath} (${size} bytes)\n`);
  } finally {
    await browser?.close();
    if (!server.killed) server.kill();
  }
}

record().catch(error => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
