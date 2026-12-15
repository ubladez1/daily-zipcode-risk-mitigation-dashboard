[![CI](https://github.com/ubladez1/daily-zipcode-risk-mitigation-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/ubladez1/daily-zipcode-risk-mitigation-dashboard/actions/workflows/ci.yml)

# Vigil: daily ZIP-code risk dashboard

Vigil gives any U.S. ZIP code a daily risk score across 43 hazards, using free public feeds: NWS, SPC, USGS, NIFC, FEMA, the U.S. Drought Monitor, NOAA NHC/SWPC, tsunami.gov, CISA, NASA EONET, GDACS, CDC and Open-Meteo. Each hazard also gets mitigation steps.

![Vigil home with the world monitor](docs/vigil-home.png)

![Miami Beach daily score for ZIP 33139](docs/vigil-score.png)

Not an official warning product. If NWS or local officials issue an order, follow it, not this dashboard.

## What a score rests on

Each hazard is labeled with what moved today's number. To get the label, the hazard is re-scored with each group of inputs removed in turn:

| Label | Meaning |
| --- | --- |
| Live | A real-time local feed moved it (NWS alerts or forecast, SPC, USGS, AQI, NIFC, IPAWS). |
| County/ZIP | County or ZIP data drives it (county drought, county FEMA declarations, distance to plants or airports). |
| Statewide | A statewide background index (climatology, FBI UCR crime, rail density), not specific to the ZIP. |
| National | A national feed (space weather, CISA, CDC, world events) or a seasonal baseline. |

The dial also shows a tick for the calm-day background, which is the same index with every live feed removed.

If key feeds fail (NWS alerts, the NWS forecast, the SPC outlook, air quality, or USGS), the score is shown as a floor (`≥`), and a warning says which feeds are missing. If NWS alerts are down, confidence is marked low.

The 7-day strip comes from the NWS 7-day forecast, grouped by the ZIP's local date. The SPC categorical outlook covers Days 1–3 only.

See [DATA.md](DATA.md) for every source, its terms, and how the scoring works.

## Run it

TanStack Start + Vite (a Grok app-builder project). Node 22.6 or newer.

```sh
npm install
npm run dev     # http://localhost:8080
npm test        # scaffold tests + fixture tests for the parsers and scoring
npm run build   # Vercel/Nitro output in .vercel/output (git-ignored)
```

No keys are needed. The app runs with sign-in off. Every setting is optional; see [`.env.example`](.env.example):

- `VITE_ADSENSE_CLIENT`, `VITE_ADSENSE_SLOT_TOP`, `VITE_ADSENSE_SLOT_BOTTOM`: AdSense IDs, inlined at build time. Without them the ad slots stay empty and no ad script loads.
- `VITE_AUTH_ENABLED=true` plus `GROK_AUTH_CLIENT_ID` / `GROK_AUTH_CLIENT_SECRET` (or the `GROK_PREVIEW_*` pair): federated sign-in, which is needed only for the optional "Connect X" scan. No client secret is stored in the source.
- `CENSUS_API_KEY`: adds ZIP (ZCTA) population from the Census ACS. Without it, the density factor uses a fixed default.
- `DATABASE_URL`: Postgres. Without it, the embedded PGLite is used, and `npm run build` skips migrations.

## How it's built

- `src/lib/risk/http.server.ts`: one fetch path for every upstream feed. It has a short-TTL cache (2–15 minutes for fast feeds), in-flight de-duplication, at most 8 concurrent requests, a 7-second timeout, and a stale-on-error fallback (the last good copy for up to 6 hours, marked stale).
- `src/lib/risk/parse.ts`: pure parsers, one per feed, with no network access.
- `src/lib/risk/live.server.ts`: geocoding (Zippopotam, then OpenStreetMap Nominatim as a fallback; the county comes from the Census geocoder), the local and world feeds, and per-source status (`live`, `cached`, `stale`, `failed`).
- `src/lib/risk/score.server.ts`: `buildAssessment()` is pure scoring, plus basis labels, confidence, and the 7-day strip.
- `src/lib/risk/*.test.ts` and `fixtures/`: fixture tests for every parser, the cache and fallbacks, and the scoring.

## History

Built in a Grok app-builder workspace (Sep 18–20, 2026). On Dec 6, 2026 the preview credentials, logs, and build output were removed, and the improvements above were added.

## License

MIT, see [LICENSE](LICENSE). Data from third-party feeds stays under each provider's terms; see [DATA.md](DATA.md).
