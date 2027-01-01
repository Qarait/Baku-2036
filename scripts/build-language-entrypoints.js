const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
const { languages, copy } = require('../modules/language.mjs');
const content = require('../data/content.json');

// Include the translated first paint and metadata in each fixed edition.
function localizeShell(html, lang) {
  if (lang === 'en') return html;
  const strings = copy[lang];
  const translations = new Map();
  for (const group of ['', 'navigation', 'mapActions']) {
    const from = group ? copy.en[group] : copy.en;
    const to = group ? strings[group] : strings;
    for (const [key, text] of Object.entries(from)) {
      if (typeof text === 'string') translations.set(text, to[key]);
    }
  }
  const { labels } = content[lang];
  translations.set('Metro routes', strings.metroLegend);
  translations.set('Nearest metro (straight line)', strings.nearestMetro);
  translations.set('Clear selection', strings.clear);
  translations.set('Browse areas', strings.investmentAreas);
  translations.set('Understand', labels.toolUnderstand);
  translations.set('Plan', labels.toolPlan);
  translations.set('Verify', labels.toolVerify);
  translations.set('How sure is this?', strings.evidenceLegend);
  translations.set('Investment spots', strings.areas);
  translations.set('Check price', strings.navigation.deal);
  const text = value => (translations.get(value) ?? value)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  return html
    .replace(/(aria-label|placeholder|content)="([^"]+)"/g, (match, attr, value) =>
      translations.has(value) ? attr + '="' + text(value) + '"' : match)
    .replace(/>([^<>]+)</g, (match, value) => translations.has(value) ? '>' + text(value) + '<' : match);
}

function render(language, label) {
  return localizeShell(source, language)
    .replace('<html lang="en">', `<html lang="${language}">`)
    .replace('<head>', '<head>\n  <base href="../">')
    .replace('<script type="module" src=', `<script>window.__BakuFixedLanguage = '${language}';</script>\n  <script type="module" src=`)
    .replace('how-to.html?lang=en', `how-to.html?lang=${language}`)
    .replace(/\n        <div class="language-switch"[\s\S]*?\n        <\/div>/, `\n        <span class="language-lock" id="languageLock">${label}</span>`);
}

for (const [language, label] of Object.entries(languages)) {
  const outputDirectory = path.join(root, language);
  const outputPath = path.join(outputDirectory, 'index.html');
  const rendered = render(language, label);
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, 'utf8').replace(/\r\n/g, '\n') : null;
    if (current !== rendered) {
      console.error(`${language}/index.html is stale; run node scripts/build-language-entrypoints.js`);
      process.exitCode = 1;
    }
    continue;
  }
  fs.mkdirSync(outputDirectory, { recursive: true });
  fs.writeFileSync(outputPath, rendered);
}
