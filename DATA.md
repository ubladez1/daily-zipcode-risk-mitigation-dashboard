# Data sources and methodology

Vigil calls free public APIs at request time and caches each response briefly. It bundles no third-party datasets. The only data stored in this repo are the hand-built estimates under "Bundled estimates" below.

## Sources and terms

| Feed | Used for | Resolution | Terms / attribution |
| --- | --- | --- | --- |
| NWS API (`api.weather.gov`): active alerts, IPAWS civil alerts, 7-day forecast | Warnings, forecast temps/wind, the 7-day strip | Point | U.S. Government work, public domain. A `User-Agent` header is required. |
| NOAA Storm Prediction Center: Day 1–3 categorical outlooks and today's storm reports | Convective risk, 7-day strip Days 1–3, nearby tornado/wind/hail reports | Point / 250 km | Public domain (NOAA). |
| NOAA National Hurricane Center (`CurrentStorms.json`) | Active tropical cyclones | National | Public domain (NOAA). |
| NOAA Space Weather Prediction Center (NOAA scales, planetary Kp) | Grid / EMP-class signal | Global | Public domain (NOAA). |
| NWS Tsunami Warning Centers (`tsunami.gov` Atom feeds) | Tsunami messages | Basin | Public domain (NOAA). |
| USGS Earthquake Hazards (FDSN event query, significant-month feed) | Local quakes (500 km), global significant quakes | Point / global | Public domain (USGS). |
| USGS Volcano Hazards (HANS elevated volcanoes, volcano catalog) | Volcano alerts | Volcano | Public domain (USGS). |
| NIFC / WFIGS current incident locations (ArcGIS) | Wildfires within 400 km, large U.S. fires | Point | Public domain (U.S. interagency). |
| OpenFEMA Disaster Declarations Summaries | Declarations in the past 12 months | County (incl. statewide), else state | This product uses the FEMA OpenFEMA API but is not endorsed by FEMA. FEMA and the federal government cannot vouch for the data or analyses derived from these data. |
| U.S. Drought Monitor statistics | % of area in D2 (severe) or worse, from the newest weekly map | County, else state | The U.S. Drought Monitor is jointly produced by the National Drought Mitigation Center at the University of Nebraska-Lincoln, the USDA, and NOAA. Credit NDMC when showing it. |
| Open-Meteo Air Quality | Current U.S. AQI and PM2.5 | Point | Data CC BY 4.0, "Air quality data by Open-Meteo.com". **The free API is for non-commercial use.** Running ads counts as commercial use, so that needs an Open-Meteo API subscription. |
| CISA Known Exploited Vulnerabilities | Cyber pressure (additions in 14 days) | National | Public domain (CISA). |
| NASA EONET | Open natural events | Global | Public domain (NASA). |
| GDACS | Orange/red global disaster alerts | Global | © European Union / GDACS. Free use with attribution. |
| CDC media RSS | Outbreak notices | National | Public domain (CDC). |
| Zippopotam.us | ZIP → place, lat/lon (primary geocoder) | ZIP | Free API. Underlying data from GeoNames (CC BY 4.0). |
| OpenStreetMap Nominatim | ZIP → place (fallback when Zippopotam fails) | ZIP | © OpenStreetMap contributors, ODbL. The usage policy allows at most 1 request/s with an identifying User-Agent, and requires caching (responses are cached for 7 days here). Use your own instance for heavy traffic. |
| U.S. Census Geocoder | Lat/lon → county FIPS | County | Public domain (U.S. Census Bureau). |
| U.S. Census ACS 5-year (optional, `CENSUS_API_KEY`) | ZIP (ZCTA) population | ZCTA | Public domain. This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau. |

## Bundled estimates (in source)

`src/lib/risk/baselines.server.ts` holds per-state 0–100 indices: seismic, tornado, hurricane, wildfire, flood, winter, heat, drought, hail, violent crime, rail density, and others. It also has a short list of nuclear plants and major airports. These are **rough hand-built estimates** written during development, informed by public sources such as FBI UCR state rates, FEMA's National Risk Index, and NRC plant locations. They are not official values, so treat any hazard labeled **Statewide** accordingly. The plant and airport lists are partial, so distances to them can overstate the real distance.

## How a score is made

1. **Per hazard (0–100).** Each of the 43 hazards takes the strongest of its live signals (for example, a Tornado Warning gives 96, and an SPC Moderate risk on Day 1 gives 78) and its background. The background is state climatology × a seasonal factor, plus county or ZIP modifiers. Levels: 0–19 Clear, 20–39 Watch, 40–59 Elevated, 60–79 High, 80–100 Critical.
2. **Domains.** Each domain score is the mean of its hazards. The composite is 0.72 × the weighted domain mean (weather 1.3, geophysical 1.2, infrastructure 1.2, crime 1.15, environment 1.05, safety 1, cyber 0.85, global 0.85) plus 0.28 × the highest hazard. An active tornado, hurricane, tsunami, or flash-flood *warning* floors the composite at 72.
3. **Basis label.** Each hazard is re-scored with input groups removed in this order: live local feeds, national feeds, county/ZIP data, then statewide data. The first removal that moves the score by 2 or more points sets the label.
4. **Background tick.** The composite is recomputed with every live feed removed. That is the calm-day index for the ZIP.
5. **Confidence.** Key feeds are NWS alerts, the NWS forecast, the SPC outlook, air quality, and USGS. If NWS alerts fail, or two or more key feeds fail, confidence is **low**. If one key feed fails or is stale, confidence is **reduced**. Live signals can only raise most hazards above their background, so a missing feed usually means the true score is *higher*. The UI therefore shows the composite as a floor (`≥ N`) and lists the missing feeds.
6. **7-day strip.** NWS forecast periods are grouped by the ZIP's local date. Each day's tag is the strongest of the forecast text, wind, heat, or cold. The SPC categorical outlook replaces the tag only on Days 1–3, matched by date and not by position, and only when it is the stronger signal.

## Caching and failure handling

All feeds go through `src/lib/risk/http.server.ts`:

- In-memory cache. TTLs: alerts 2 min; storm reports, quakes, and Kp 5 min; SPC outlooks and AQI 10 min; forecast 15 min; FEMA, CISA, and USDM 6–12 h; geocoding 7 days; county lookups 30 days.
- At most 8 upstream requests run at once, each with a 7 s timeout, and identical in-flight requests are shared.
- When a fetch fails, the last good copy is used for up to 6 h. The source is then marked **stale** with its age. With no usable copy, the source is marked **failed**. A 404 is treated as an answer and is never covered by a stale copy.
- Every source's state (`live`, `cached`, `stale`, `failed`) appears on the Sources tab.
