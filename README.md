# Baku 2036 — Investment Atlas

Baku 2036 is an interactive investment atlas of Baku and the Absheron peninsula (EN/TR/AZ). The map uses MapLibre GL JS and a 9.4 MB PMTiles vector archive cropped to `49.20,39.85,50.75,40.75` (west, south, east, north), covering the atlas zones from Alat through Sumgayit and the Absheron coast.

Use the language switcher on the [main map](https://qarait.github.io/Baku-2036/) to keep the same selection and scenario in another language. Direct editions are available in [Azərbaycan dili](https://qarait.github.io/Baku-2036/az/), [English](https://qarait.github.io/Baku-2036/en/) and [Türkçe](https://qarait.github.io/Baku-2036/tr/).

The site is a static GitHub Pages app. MapLibre, PMTiles, the map style, glyph ranges, and the cropped vector archive are stored locally in the repository. No application server, database, or tracking is used. The original atlas is archived in `v1/`.

The vector source is Geofabrik's Shortbread extract of OpenStreetMap data. Map data is © OpenStreetMap contributors and © Geofabrik GmbH and is distributed under the Open Database License 1.0. Verify title (`çıxarış`), cadastral rayon, zoning, and infrastructure status before any purchase.

## Exploring the map

Search for a place, metro station or investment area, or use **Browse all 16 areas**. The search results label each type. For example, **28 May** lists the metro station first and keeps the two settlement results. Planned stations show their scenario year and follow the delay and cancellation settings. Use the arrow keys and Enter to choose a result, or Escape to dismiss the list. On a phone, tap a spot and then **View** to read its summary. Under **Layers**, the map key follows the visible overlays. A copied URL includes the selection, year, language, scenarios and layer settings.

The navigation bar links to **Scenarios**, **Budget**, **Shortlist** and **Check price**. Choose **View on map** in the budget results to inspect an area. The shortlist compares three places per page and totals amounts across all pages. Saved places and amounts stay in the same browser.

Buyer profiles suggest a budget and filter the results. Type an exact USD amount to override the suggested amount, including budgets above $200,000. Moving the slider replaces the exact amount. Choose an apartment, finished house or plot and enter a minimum size in m². The planner, map highlights and **Save matches within budget** use the same filters. To qualify, an area must meet both its entry threshold and the minimum size at the illustrative midpoint. Finished houses have no comparable price ranges here, so the planner shows the maximum price per m² for the requested floor area. Shortlist edits sync between tabs in the same browser when local storage is available.

The map shows each event’s scenario year separately from the year you select. The price layer always shows the cumulative 2026–2036 scenario. Circle sizes follow the selected year. Each full area report includes the Baku Master Plan 2040, its page references and a local caveat. Starting the tour at 2036 replays the decade from 2026. **Skip map** moves keyboard focus to the details panel and preserves the shared link.

Opening a shared link in the current tab or using Back and Forward restores the whole view. A selected event adds an `event` ID to its pin. The atlas restores the event only when it belongs to the current scenario and lies within 2 km of the pin. Ordinary pins stay independent of nearby events. When two tabs edit the same shortlist amount, the latest saved value applies when the field loses focus.

Browsers without WebGL2 show an area directory. Search, area briefs and the financial tools still work. A shared pin keeps its coordinates, but the app withholds nearby prices until it can check the water layer.

Water takes precedence when a marker overlaps the bay. Project totals describe the dated review shown in the tour. The atlas counts each project once across areas and lists buyer checks and market observations separately. Rent and cost assumptions stay with their selected area in the current tab. The calculator shows active assumptions even when the optional fields are closed.

## Market data and listing comparisons

The model uses undated editorial ranges in USD/m². The original figures have no recorded sample size or observation dates. The [Narimanov report](https://qarait.github.io/Baku-2036/en/#z=narimanov) separately shows the November 2026 AQP median asking prices for older and new-build apartments. The original AZN figures appear alongside USD equivalents using a dated Central Bank rate. See [data sources and limitations](data/SOURCES.md).

Select an area, open **Check a real listing** and enter the asking price and size. **Compare your own examples** accepts three to six prices per m² from similar properties in the same area and month. Choose asking prices or completed sales and keep the property type, condition and area measurement comparable. The tool reports the count, month, median, range and the percentage difference between your asking price per m² and that median. It cannot verify your inputs or determine whether the sample represents the area.

The browser keeps each area's asking prices and sales separate in memory, with independent samples in AZN and USD. The result names the listing area. Use **Use map area** to apply the map selection after a manual change. A reload clears the examples. They never enter the URL, local storage, the public dataset or the scenario calculation. The research fixtures are synthetic and stay outside the published site.

## Investment assumptions

Select a zone and open **What if the world changes?** to compare hypothetical USD price changes from 2026 to 2036. These are stress tests. The atlas has no transaction-based calibration or probabilities for these cases. Project documents establish neither the size nor the direction of price changes.

| Market case | Starting change over ten years |
| --- | --- |
| Cautious (default, including older links) | One quarter of the zone's editorial `growthPct` |
| Flat | 0% |
| Oversupply | −20% |
| Crash | −40% |
| Upside | The original `growthPct` in `data/zones.json` |

The Cautious and Upside scenarios require a growth estimate for the property type being priced. Khirdalan–Masazir–Saray has an apartment price range and a land growth estimate. Its apartment comparison and rental cash flow remain available, but these scenarios omit its resale and profit projections.

The model multiplies the full 2036 price by the oil, infrastructure and currency factors. Each starts at 1. Weaker oil uses 0.80, stronger oil 1.15, delays 0.72, cancellation 0.60 and a weaker manat 0.80. Shocks compound and can overlap in real life. The atlas rounds the total price change to the nearest 0.1 percentage point. The map interpolates the change linearly. The scenario panel also shows the equivalent compound annual rate.

For example, White City's 140% upside becomes 35% in the cautious case. Weaker oil, delays and a weaker manat then give `1.35 × 0.80 × 0.72 × 0.80 − 1 = −37.792%`, displayed as −37.8%.

The **Metro & roads** setting also changes the map, nearest station, timeline and tour. **Years late** adds an illustrative three years to planned station, route and transport event dates. **Cancelled** removes those future projects from the simulation. Existing stations and the dated project register stay unchanged.

**Check a real listing** assumes a cash purchase in 2026. The initial outlay includes purchase fees and renovation. Annual rent equals the price times gross yield, reduced for vacancy, maintenance and taxes. These cash flows stay constant in USD. The model deducts the quick-sale discount before applying selling fees in 2036. It reports nominal profit and the profit in 2026 dollars after discounting each year-end cash flow and sale proceeds by the entered inflation rate. Optional inputs default to zero. Enter your own estimates to account for these costs and risks.

Turkish and Azerbaijani accept decimal commas, including `0,4` sot (40 m²) and `60.000,50` dollars. The calculator shows the equivalent area in square metres when entering sot. Invalid costs stay highlighted through scenario and language changes. Correct the value or clear the field to use zero.

Enter an independent estimate of the property's total 2026 value in USD to project resale from that amount. The asking price still determines the purchase outlay and gross rent. Without an independent estimate, the model assumes the asking price equals the starting value. If the price per m² exceeds the area's illustrative range, the calculator requires a separate estimate before showing resale and profit. Buyer examples never set this value automatically.

## Application architecture

The browser loads [v3.js](v3.js) as a native JavaScript module. It creates one [application state](modules/state.mjs), connects the map and interface to the same actions, and coordinates startup and retries. No bundler or compilation step is required.

| Responsibility | Module | What belongs here |
| --- | --- | --- |
| Map rendering | [map.mjs](modules/map.mjs) | MapLibre, PMTiles, styles, overlays, camera and hit testing |
| Economic simulation | [simulation.mjs](modules/simulation.mjs) | Market cases, shock factors, growth and the city timeline |
| Property valuation | [valuation.mjs](modules/valuation.mjs) | Budget estimates, comparable prices, purchase costs and cash flows |
| Geographic calculations | [geography.mjs](modules/geography.mjs) | Distances, district boundaries, nearby areas and metro opening dates |
| Data validation | [validation.mjs](modules/validation.mjs) | Loading datasets, checking records and preparing area data |
| User preferences | [preferences.mjs](modules/preferences.mjs) | Shared links, shortlist amounts, checklists and fallback storage for the current tab |
| Language and formatting | [language.mjs](modules/language.mjs), [format.mjs](modules/format.mjs), [decimal.mjs](modules/decimal.mjs) | Interface text, names, date and number formats, and localized decimal inputs |
| Interface rendering | [interface.mjs](modules/interface.mjs) | Controls, language and status messages, plus coordination of the individual views |

Keep calculations in the domain modules so each view uses the same values. For example, changing a market case calls `setScenario` in `v3.js`. The map, area brief and listing checker then read the same scenario and use the same growth calculation. [The integration tests](tests/atlas-modules.test.mjs) check this agreement across all areas and market cases.

For changes to a single view, start with `panel.mjs`, `search.mjs`, `scenario-view.mjs`, `planner.mjs`, `shortlist.mjs`, `deal-checker.mjs` or `playback.mjs` in [modules/](modules/). Shared formatting and display preferences live in `format.mjs` and `display.mjs`.

## GitHub Pages

1. Push the repository's `main` branch.
2. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
3. The site will be available at `https://qarait.github.io/Baku-2036/`.

Keep the PMTiles archive below GitHub's ordinary 100 MiB repository file limit. Git LFS is not served by GitHub Pages.

## Human release checklist

Before promoting `preview` to `main`, confirm these six things on a phone:

- [ ] Map tiles render.
- [ ] Pinch and drag work on a real iPhone.
- [ ] EN and TR both read correctly.
- [ ] A deep link opens the right zone, year, and language.
- [ ] The one-minute tour reaches its end.
- [ ] The browser console has no errors.

## Local checks

Run `node scripts/serve-static.js --port 8123` and visit `http://127.0.0.1:8123/` to try the site over HTTP. Stop the server before running Playwright, which starts its own server on that port.

- `npm run test:unit` runs the module, integration and market data tests in Node.js 24.
- `npm run record:howto -- --az` records the silent Azerbaijani walkthrough with its own captions and leaves the original video intact.
- `node scripts/build-language-entrypoints.js --check` checks the Azerbaijani, English and Turkish pages. After editing `index.html`, `modules/language.mjs` or the initial labels in `data/content.json`, regenerate all three with `node scripts/build-language-entrypoints.js`.
- `npm test` runs the Playwright tests in Chromium and WebKit.
- `https://qarait.github.io/Baku-2036/preview/` is the review URL for the `preview` branch.
- The live root is published from `main` only after the preview has been checked on a phone.
