import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const DIR = dirname(fileURLToPath(import.meta.url));

export function fixture(name: string): string {
  return readFileSync(join(DIR, name), "utf8");
}
export function fixtureJson(name: string): unknown {
  return JSON.parse(fixture(name));
}

/** A fixture file name, an HTTP status to fail with, or "throw" for a network error. */
export type Route = string | number | "throw";

/** URL substring → fixture. First match wins; overrides are checked first. */
export const STORM_DAY: [string, Route][] = [
  ["api.zippopotam.us/us/73013", "zippopotam-73013.json"],
  ["nominatim.openstreetmap.org", "nominatim-73013.json"],
  ["geocoding.geo.census.gov", "census-county-73013.json"],
  ["api.weather.gov/alerts/active?point=", "nws-alerts-storm.json"],
  ["api.weather.gov/alerts/active?event=", "nws-civil-empty.json"],
  ["api.weather.gov/alerts/active/count", "nws-count.json"],
  ["api.weather.gov/points/", "nws-points-73013.json"],
  ["api.weather.gov/gridpoints/", "nws-forecast-73013.json"],
  ["day1otlk_cat", "spc-day1.json"],
  ["day2otlk_cat", "spc-day2.json"],
  ["day3otlk_cat", "spc-day3.json"],
  ["spc.noaa.gov/climo/reports/today.csv", "spc-reports-today.csv"],
  ["air-quality-api.open-meteo.com", "aqi-73013.json"],
  ["earthquake.usgs.gov/fdsnws", "usgs-near-73013.json"],
  ["significant_month.geojson", "usgs-significant.json"],
  ["fema.gov/api/open", "fema-county-40109.json"],
  ["CountyStatistics", "usdm-county-40109.json"],
  ["StateStatistics", "usdm-state-40.json"],
  ["WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=IncidentSize%3E50", "nifc-near-73013.json"],
  ["WFIGS_Incident_Locations_Current/FeatureServer/0/query?where=IncidentSize%3E10000", "nifc-large.json"],
  ["eonet.gsfc.nasa.gov", "eonet.json"],
  ["nhc.noaa.gov/CurrentStorms.json", "nhc-none.json"],
  ["noaa-scales.json", "swpc-scales.json"],
  ["planetary_k_index_1m.json", "swpc-kp.json"],
  ["known_exploited_vulnerabilities.json", "cisa-kev.json"],
  ["gdacs.org", "gdacs.json"],
  ["PAAQAtom.xml", "tsunami-paaq.xml"],
  ["PHEBAtom.xml", "tsunami-pheb.xml"],
  ["tools.cdc.gov", "cdc.rss"],
  ["getElevatedVolcanoes", "volcano-elevated.json"],
  ["volcanoesUS", "volcano-catalog.json"],
];

export type FakeFetch = {
  calls: string[];
  maxInFlight: number;
  routes: Map<string, Route>;
  /** Route these URL substrings differently from now on (checked first). */
  override: (overrides: [string, Route][]) => void;
  restore: () => void;
};

function routeTable(overrides: [string, Route][], base: Iterable<[string, Route]>) {
  const keys = new Set(overrides.map(([k]) => k));
  return new Map<string, Route>([...overrides, ...[...base].filter(([k]) => !keys.has(k))]);
}

export function installFetch(overrides: [string, Route][] = [], delayMs = 1): FakeFetch {
  const original = globalThis.fetch;
  const state: FakeFetch = {
    calls: [],
    maxInFlight: 0,
    routes: routeTable(overrides, STORM_DAY),
    override: (more) => {
      state.routes = routeTable(more, state.routes);
    },
    restore: () => {
      globalThis.fetch = original;
    },
  };
  let inFlight = 0;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    state.calls.push(url);
    inFlight++;
    state.maxInFlight = Math.max(state.maxInFlight, inFlight);
    try {
      await new Promise((r) => setTimeout(r, delayMs));
      let route: Route | undefined;
      for (const [needle, r] of state.routes) {
        if (url.includes(needle)) {
          route = r;
          break;
        }
      }
      if (route === undefined) return new Response("no fixture", { status: 599 });
      if (route === "throw") throw new TypeError("fetch failed");
      if (typeof route === "number") return new Response("upstream error", { status: route });
      return new Response(fixture(route), { status: 200 });
    } finally {
      inFlight--;
    }
  }) as typeof fetch;
  return state;
}
