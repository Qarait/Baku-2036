# Baku 2036 — Investment Atlas

Baku 2036 is an interactive investment atlas of Baku and the Absheron peninsula (EN/TR). The map uses MapLibre GL JS and a 9.4 MB PMTiles vector archive cropped to `49.20,39.85,50.75,40.75` (west, south, east, north), covering the atlas zones from Alat through Sumgayit and the Absheron coast.

The site is a static GitHub Pages app. MapLibre, PMTiles, the map style, glyph ranges, and the cropped vector archive are stored locally in the repository. No application server, database, or tracking is used. The original embedded raster remains in `index.html` as a byte-identical fallback and is not modified.

The vector source is Geofabrik's Shortbread extract of OpenStreetMap data. Map data is © OpenStreetMap contributors and © Geofabrik GmbH and is distributed under the Open Database License 1.0. Verify title (`çıxarış`), cadastral rayon, zoning, and infrastructure status before any purchase.

## Exploring the map

Search for a place or use **Browse all 16 areas**. The search results distinguish settlements from investment areas. Use the arrow keys and Enter to choose a result, or Escape to dismiss the list. On a phone, tap a spot and then **View** to read its summary. Under **Layers**, the map key follows the visible overlays. A copied URL includes the selection, year, language, scenarios and layer settings.

The navigation bar links to **Scenarios**, **Budget**, **Shortlist** and **Check price**. Choose **View on map** in the budget results to inspect an area. The shortlist compares three places per page and totals amounts across all pages. Saved places and amounts stay in the same browser.

## Market data and listing comparisons

Prices in the atlas are undated editorial ranges in USD/m². The original figures have no recorded sample size or observation dates. The map and project review dates do not establish how recent these prices are. See [data sources and limitations](data/SOURCES.md).

Select an area, open **Check a real listing** and enter the asking price and size. **Compare your own examples** accepts three to six prices per m² from similar properties in the same area and month. Choose asking prices or completed sales and keep the property type, condition and area measurement comparable. The tool reports the count, month, median, range and the percentage difference between your asking price per m² and that median. It cannot verify your inputs or determine whether the sample represents the area.

The browser keeps each area's asking prices and sales separate in memory. A reload clears the examples. They never enter the URL, local storage, the public dataset or the scenario calculation. The research fixtures are synthetic and stay outside the published site.

## Investment assumptions

Select a zone and open **What if the world changes?** to compare hypothetical USD price changes from 2026 to 2036. These are stress tests. The atlas has no transaction-based calibration or probabilities for these cases. Project documents establish neither the size nor the direction of price changes.

| Market case | Starting change over ten years |
| --- | --- |
| Cautious (default, including older links) | One quarter of the zone's editorial `growthPct` |
| Flat | 0% |
| Oversupply | −20% |
| Crash | −40% |
| Upside | The original `growthPct` in `data/zones.json` |

The model multiplies the full 2036 price by the oil, infrastructure and currency factors. Each starts at 1. Weaker oil uses 0.80, stronger oil 1.15, delays 0.72, cancellation 0.60 and a weaker manat 0.80. Shocks compound and can overlap in real life. The atlas rounds the total price change to the nearest 0.1 percentage point. The map interpolates the change linearly. The scenario panel also shows the equivalent compound annual rate.

For example, White City's 140% upside becomes 35% in the cautious case. Weaker oil, delays and a weaker manat then give `1.35 × 0.80 × 0.72 × 0.80 − 1 = −37.792%`, displayed as −37.8%.

**Check a real listing** assumes a cash purchase in 2026. The initial outlay includes purchase fees and renovation. Annual rent equals the price times gross yield, reduced for vacancy, maintenance and taxes. These cash flows stay constant in USD. The model deducts the quick-sale discount before applying selling fees in 2036. It reports nominal profit and the profit in 2026 dollars after discounting each year-end cash flow and sale proceeds by the entered inflation rate. Optional inputs default to zero. Enter your own estimates to account for these costs and risks.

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

- `npm test` runs the Playwright tests in Chromium and WebKit.
- `https://qarait.github.io/Baku-2036/preview/` is the review URL for the `preview` branch.
- The live root is published from `main` only after the preview has been checked on a phone.
