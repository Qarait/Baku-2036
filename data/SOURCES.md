# Baku 2036 data sources

## Prices, budgets and rental yields

The original atlas supplies the illustrative ranges and budget assumptions in `zones.json`. The archived [v1 atlas](../v1/index.html) defines them as `MED`, `MINT` and `KIND`. The repository documents no observation period, sample size or distinction between asking prices and completed sales for these ranges. The public site has no live listing or transaction feed.

| Zone field | Meaning and limits |
| --- | --- |
| `med` | Lower and upper editorial estimates in USD per m². The planner uses their arithmetic midpoint. There is no observed median sale price behind this calculation. |
| `kind` | The range applies to an apartment (`apt`) or land (`land`). A plot and a finished home require separate comparisons. The planner and listing calculator use 1 sot = 100 m² and compare prices per m². |
| `growthKind` | Property type covered by `growthPct`. Defaults to `kind`. When they differ, the atlas withholds projections that depend on that growth figure. |
| `mint` | An illustrative entry threshold in USD for budget filtering. It gives no assurance that a property or a plot of the estimated size is available at that price. |
| `en.now`, `tr.now`, `entry` | Legacy summaries may mention a single price, a different range, another property type or an amount in AZN. They supply no independent price observations. Use `med` with `kind` for consistent comparisons. |
| `en.yield`, `tr.yield`, `yieldBasis` | Legacy rental assumptions have no verified rent sample or observation period. The public app shows an illustrative yield only for apartments with an explicit gross basis. A resort rental example cannot establish a yield for bare land. The listing calculator takes a user-supplied annual gross yield. |

If a price range is missing, reversed, nonpositive or assigned to an unknown property type, the atlas skips the comparison. The budget planner requires both a valid range and a positive entry threshold. Cash flow calculations and personal comparisons remain independent of the atlas estimates.

The [May 2026 Azerbaijan Chamber of Appraisers (AQP) report](https://aqp.gov.az/bazar-tehlili/may-2026) provides Baku-wide context in the Narimanov and Sabail briefs. It cannot substantiate either district’s price range, rental yield or relative performance. The evidence review dates record when project and background sources were checked. Neither those dates nor the scenario baseline establishes when the price estimates were observed.

The separate research workflow uses synthetic fixtures to test validation and reporting. The public atlas does not use those fixtures, raw observations, private files or research reports to set prices or yields.

### Narimanov apartment asking prices

The [Azerbaijan Chamber of Appraisers (AQP), Baku real estate market analysis, November 2026](https://aqp.gov.az/storage/documents/cec9fbc2-54fa-4c8e-840f-7efc39f1a06f.pdf#page=3) reports two district medians in the table on page 3. The older-building median is 3,133.3 AZN/m² and the new-build median is 3,304.5 AZN/m². Page 2 identifies these as advertised asking prices. The table gives neither a district listing count nor a minimum or maximum. Completed sale prices are unavailable. These two medians are separate segments, so they cannot serve as the endpoints of a price range.

The [Central Bank of Azerbaijan, 30 November 2026](https://www.cbar.az/currencies/30.11.2026.xml) quotes 1 USD at 1.70 AZN. The atlas uses this fixed reference for display and for comparison with buyer-entered examples. It keeps the original units, converts before rounding and marks calculated equivalents with ≈. The rate remains fixed when the map year changes. It is neither a live rate nor a historical series for all sample months. The model still uses the original USD ranges. No exchange rate or report figure changes scenario growth.

Source review on 1 January 2027 covered the report, exchange rate and [AQP usage terms](https://aqp.gov.az/storage/documents/5024ae3b-a48a-40e3-b59d-4ad0cb6ce3b8.pdf) §§5, 8.4 and 9.2–9.5. The educational comparison quotes only two unchanged aggregate indicators with attribution, segment, period and review date. The atlas calculates the USD equivalents separately. It contains no individual listings, personal information, copied databases or source documents. Commercial integration or substantial redistribution would need separate permission.

For a buyer's own sample, the calculator reports month, count, median and observed range for three to six comparable prices in the chosen currency. Asking and completed-sale examples stay separate. These figures describe that sample only.

## Geography and project evidence

- `admin-absheron.geojson` is the canonical filtered derivative of the official IDDA open-data GeoJSON “Regions of Azerbaijan”, created in April 2025 and updated in July 2025. It contains Baku city rayons plus Absheron, Khizi and Sumqayit context polygons. `admin-absheron-5dp.geojson` is a deterministic five-decimal coordinate derivative of that file used by the optimized preview map; it preserves feature order, properties, and closed polygon topology within a maximum 1.5 m coordinate displacement.
- `metro.json` uses built station and route geometry retrieved from OpenStreetMap via Overpass on 2026-08-13. Records marked as a depot or separate exit are excluded from passenger station counts, markers and nearest-station distances. Distances are straight-line measurements. Planned extensions are explicitly labeled as the Baku 2036 scenario layer and should be verified against official project documents before a purchase.
- `places.json` is an offline gazetteer assembled from official Azerbaijan local-place points and OpenStreetMap place-name nodes retrieved on 2026-08-13, plus clearly labeled Baku 2036 atlas anchors. It is deliberately not a live geocoder.
- `zones.json` and `content.json` are structured exports of the existing v1 atlas's zone briefs, due-diligence prompts, scenario labels, buyer profiles, and EN/TR interface copy. The export preserves the illustrative nature of the figures and does not alter the root v1 artifact.
- The basemap is the existing local Absheron PMTiles asset. Its publisher attribution remains visible in the v2 interface.

OpenStreetMap data is © OpenStreetMap contributors and is used under the [ODbL](https://www.openstreetmap.org/copyright).

- Zone evidence entries were checked on 2026-08-13 against the supplied official planning, transport, railway, market, industrial, and developer sources. Statuses distinguish operational, contracted, programmed, private-plan, and concept claims; investment meaning remains analytical.
- `zones.json` `officialPlan` records link each zone to the [ARXKOM Baku Master Plan 2040](https://arxkom.gov.az/bakinin-bas-plani?plan=baki-seherinin-bas-plani-2040), with a role, implementation status, phase, horizon, source section, page references, statement and caution in all three languages, and review date. The original PDF address returned 404 on 1 January 2027. The current link opens ARXKOM’s official plan viewer. The page numbers refer to the 226-page edition reviewed on 25 August 2026. The plan describes planning intentions and does not establish a construction schedule or future prices.

### Investment locations and project counts

The [Böyükşor–Pirşağı road announcement](https://president.az/az/articles/view/67223) dates the opening to 7 November 2024. Both project registers and the map event use this date. The location represents the corridor and the evidence does not establish a price effect.

The Airport area uses the Zabrat settlement point in `places.json` (IDDA 2912), one of the three settlements named in the area. The previous point fell on water in the bundled basemap. Circular North has a separate illustrative point on land along the existing scenario line, about 1.1 km from the area center. Its location and timing remain hypothetical.

The Mohammadi investment point uses the existing Məhəmmədli place record (OpenStreetMap node 1872317340). The separate IDDA town record for Mammadli (2913) falls within the same two-kilometre comparison radius. The old pin was about 200 metres from IDDA’s Mehdiabad point. These anchors indicate approximate locations and do not define property boundaries or substantiate local prices.

Project rows in `inv` have a period, description, status and stable project ID. Each ID contributes once to the citywide project totals, including the Böyükşor–Pirşağı highway mentioned in two areas. Rows marked `note` contain checks, market observations or assumptions and carry no project ID. The totals describe the atlas at its stated project review date. Moving the map year changes the illustrative event timeline independently.

### Passenger stations and the Green Line scenario

The [Baku Metro station directory](https://metro.gov.az/en/stations) lists Khojasan on the Purple Line. [Passenger service started on 23 December 2022](https://www.azernews.az/nation/204127.html). The station and event use the [passenger station point](https://www.openstreetmap.org/node/14255299687), separate from the depot, entrance and train stopping position. The project count includes that opening as complete. Work on the wider extension remains a separate project.

The [Baku Metro expansion framework](https://www.aiib.org/en/projects/details/2025/_download/Azerbaijan/Baku-Metro-ESMPF-281125-to-Disclose.pdf#page=104) describes four Green Line stations. The atlas uses OpenStreetMap construction points for [Y14](https://www.openstreetmap.org/node/5995369231), [Y15](https://www.openstreetmap.org/node/4802437812), [Y16](https://www.openstreetmap.org/node/6021588249) and [Y17](https://www.openstreetmap.org/node/4802441983). The last point is the Məhəmməd Hadi site at Həzi Aslanov identified in the framework on printed page 52. The existing [Red Line station](https://www.openstreetmap.org/node/670220993) remains active independently. Connecting segments are schematic. The atlas assumes a 2030 opening for all four stops and applies the selected transport scenario to the whole extension. Distances refer to mapped station points and are straight-line estimates.
