import type { AlertItem, OutlookPeriod, Place, SourceState, SourceStatus, WorldEvent } from "./types.ts";
import { getJson, getText, HttpError, HOUR, MINUTE, traced } from "./http.server.ts";
import {
  CIVIL_EVENTS,
  mergeCivil,
  parseAcsPopulation,
  parseAirQuality,
  parseCdcRss,
  parseCensusCounty,
  parseCivilAlerts,
  parseEonet,
  parseFema,
  parseGdacs,
  parseKev,
  parseKp,
  parseNhc,
  parseNifcLarge,
  parseNifcNear,
  parseNominatim,
  parseNwsAlerts,
  parseNwsForecast,
  parseNwsPoint,
  parseQuakes,
  parseSignificantQuakes,
  parseSpcOutlook,
  parseSpcReports,
  parseSwpcScales,
  parseTsunamiAtom,
  parseUsdm,
  parseVolcanoes,
  parseZippopotam,
  STATE_FIPS,
  type CivilAlert,
  type FemaDeclaration,
  type Fire,
  type Quake,
  type StormReport,
} from "./parse.ts";

export { isCivilEvent } from "./parse.ts";
export type { CivilAlert } from "./parse.ts";

export type LiveBundle = {
  place: Place;
  sources: SourceStatus[];
  alerts: AlertItem[];
  outlook: OutlookPeriod[];
  nwsEvents: string[];
  tempF?: number;
  windMph?: number;
  aqi?: number;
  pm25?: number;
  /** ZCTA population (Census ACS), only when CENSUS_API_KEY is set. */
  population?: number;
  quakes: Quake[];
  fema: FemaDeclaration[];
  femaScope: "county" | "state";
  eonet: WorldEvent[];
  significantQuakes: WorldEvent[];
  storms: WorldEvent[];
  space: { kp: number; r: number; s: number; g: number };
  kevCount: number;
  kevRecent: number;
  droughtPct?: number;
  droughtScope?: "county" | "state";
  stormReports: StormReport[];
  fires: Fire[];
  civil: CivilAlert[];
  spcOutlook: { day: 1 | 2 | 3; label: string }[];
};

export type WorldPack = {
  events: WorldEvent[];
  sources: SourceStatus[];
  space: { kp: number; r: number; s: number; g: number };
  kevRecent: number;
  kevCount: number;
  storms: number;
  nwsCount?: number;
};

type Job<T> = { id: string; ok: boolean; state: SourceState; ms: number; staleSec?: number; value?: T; note?: string };

/** Run one source job and record what the cache layer saw while it ran. */
async function timed<T>(id: string, fn: () => Promise<T>): Promise<Job<T>> {
  const t0 = Date.now();
  try {
    const { trace, value } = await traced(fn);
    const state: SourceState = trace.stale
      ? "stale"
      : trace.calls > 0 && trace.cached === trace.calls
        ? "cached"
        : "live";
    return {
      id,
      ok: true,
      state,
      ms: Date.now() - t0,
      value,
      staleSec: trace.stale ? Math.round(trace.staleAgeMs / 1000) : undefined,
    };
  } catch (err) {
    const note = err instanceof Error ? err.message.slice(0, 140) : "failed";
    return { id, ok: false, state: "failed", ms: Date.now() - t0, note };
  }
}

function toStatus(job: Job<unknown>, labels: Record<string, string>, key: ReadonlySet<string>): SourceStatus {
  return {
    id: job.id,
    label: labels[job.id] ?? job.id,
    ok: job.ok,
    state: job.state,
    ms: job.ms,
    staleSec: job.staleSec,
    key: key.has(job.id) || undefined,
    note: job.note,
  };
}

// ----------------------------------------------------------------- geocode

export class ZipNotFoundError extends Error {
  constructor(zip: string) {
    super(`ZIP code ${zip} was not found`);
  }
}

/**
 * Zippopotam first, then OpenStreetMap Nominatim. Both 404/empty means the ZIP
 * is unknown; both failing means the geocoders are down (a different error).
 */
export async function geocodeZip(zip: string): Promise<Place> {
  const attempts: string[] = [];
  let notFound = 0;
  try {
    const place = parseZippopotam(await getJson(`https://api.zippopotam.us/us/${zip}`, 7 * 24 * HOUR), zip);
    if (place) return place;
    notFound++;
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound++;
    else attempts.push(`Zippopotam: ${err instanceof Error ? err.message : "failed"}`);
  }
  try {
    const place = parseNominatim(
      await getJson(
        `https://nominatim.openstreetmap.org/search?postalcode=${zip}&countrycodes=us&format=jsonv2&addressdetails=1&limit=3`,
        7 * 24 * HOUR,
      ),
      zip,
    );
    if (place) return place;
    notFound++;
  } catch (err) {
    attempts.push(`Nominatim: ${err instanceof Error ? err.message : "failed"}`);
  }
  // One geocoder answering "no such ZIP" outweighs the other being down.
  if (notFound > 0) throw new ZipNotFoundError(zip);
  throw new Error(`Could not look up ZIP ${zip} right now (${attempts.join("; ")}). Try again shortly.`);
}

/** County FIPS from the Census geocoder; non-fatal. */
async function countyFor(place: Place) {
  const data = await getJson(
    `https://geocoding.geo.census.gov/geocoder/geographies/coordinates?x=${place.lon}&y=${place.lat}&benchmark=Public_AR_Current&vintage=Current_Current&layers=Counties&format=json`,
    30 * 24 * HOUR,
  );
  const county = parseCensusCounty(data);
  if (!county) throw new Error("no county at this point");
  return county;
}

// ---------------------------------------------------------------- feeds

const pt = (place: Place) => `${place.lat.toFixed(4)},${place.lon.toFixed(4)}`;

async function nwsAlerts(place: Place) {
  return parseNwsAlerts(await getJson(`https://api.weather.gov/alerts/active?point=${pt(place)}`, 2 * MINUTE));
}

async function nwsForecast(place: Place) {
  const point = parseNwsPoint(await getJson(`https://api.weather.gov/points/${pt(place)}`, 24 * HOUR));
  if (!point.forecast) throw new Error("no forecast office for this point");
  const outlook = parseNwsForecast(await getJson(point.forecast, 15 * MINUTE));
  if (!outlook.length) throw new Error("forecast had no periods");
  return { outlook, county: point.county };
}

async function nwsCivilNear(place: Place) {
  const q = CIVIL_EVENTS.map(encodeURIComponent).join(",");
  return parseCivilAlerts(await getJson(`https://api.weather.gov/alerts/active?event=${q}`, 2 * MINUTE), place);
}

const SPC_DAYS = [1, 2, 3] as const;
async function spcOutlookAt(place: Place) {
  const rows = await Promise.all(
    SPC_DAYS.map(async (day) => {
      const data = await getJson(
        `https://www.spc.noaa.gov/products/outlook/day${day}otlk_cat.nolyr.geojson`,
        10 * MINUTE,
      );
      const label = parseSpcOutlook(data, place);
      return label ? { day, label } : null;
    }),
  );
  return rows.filter((r): r is { day: 1 | 2 | 3; label: string } => r != null);
}

async function airQuality(place: Place) {
  return parseAirQuality(
    await getJson(
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${place.lat}&longitude=${place.lon}&current=us_aqi,pm2_5`,
      10 * MINUTE,
    ),
  );
}

async function quakesNear(place: Place) {
  const since = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  return parseQuakes(
    await getJson(
      `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${place.lat.toFixed(2)}&longitude=${place.lon.toFixed(2)}&maxradiuskm=500&starttime=${since}&orderby=time&limit=20`,
      5 * MINUTE,
    ),
    place,
  );
}

/** County declarations (incl. statewide "000" rows) when FIPS is known, else statewide. */
async function femaDeclarations(place: Place) {
  const yearAgo = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
  const stateFips = place.stateFips ?? STATE_FIPS[place.stateAbbr];
  const county = place.countyFips?.slice(2);
  const filter =
    stateFips && county
      ? `fipsStateCode eq '${stateFips}' and (fipsCountyCode eq '${county}' or fipsCountyCode eq '000') and declarationDate gt '${yearAgo}'`
      : `state eq '${place.stateAbbr}' and declarationDate gt '${yearAgo}'`;
  const url =
    `https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?$top=40&$orderby=declarationDate%20desc` +
    `&$select=disasterNumber,declarationTitle,declarationDate,incidentType,designatedArea&$filter=${encodeURIComponent(filter)}`;
  return {
    rows: parseFema(await getJson(url, 6 * HOUR)).slice(0, 8),
    scope: (stateFips && county ? "county" : "state") as "county" | "state",
  };
}

function usdmRange() {
  const end = new Date();
  const start = new Date(Date.now() - 14 * 86400000);
  const fmt = (d: Date) => `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
  return `startdate=${fmt(start)}&enddate=${fmt(end)}&statisticsType=1`;
}

/** County D2+ area when the county FIPS is known, else the state's (by state FIPS). */
async function drought(place: Place) {
  const base = "https://usdmdataservices.unl.edu/api";
  if (place.countyFips) {
    try {
      const pct = parseUsdm(
        await getJson(`${base}/CountyStatistics/GetDroughtSeverityStatisticsByAreaPercent?aoi=${place.countyFips}&${usdmRange()}`, 12 * HOUR),
      );
      if (pct != null) return { pct, scope: "county" as const };
    } catch {
      /* fall through to the state */
    }
  }
  const stateFips = place.stateFips ?? STATE_FIPS[place.stateAbbr];
  if (!stateFips) throw new Error("no state FIPS");
  const pct = parseUsdm(
    await getJson(`${base}/StateStatistics/GetDroughtSeverityStatisticsByAreaPercent?aoi=${stateFips}&${usdmRange()}`, 12 * HOUR),
  );
  if (pct == null) throw new Error("no drought map in range");
  return { pct, scope: "state" as const };
}

async function spcReports(place: Place) {
  return parseSpcReports(await getText("https://www.spc.noaa.gov/climo/reports/today.csv", 5 * MINUTE), place);
}

const WFIGS =
  "https://services3.arcgis.com/T4QMspbfLg3qTGWY/arcgis/rest/services/WFIGS_Incident_Locations_Current/FeatureServer/0/query";

async function nifcFiresNear(place: Place) {
  const url =
    `${WFIGS}?where=IncidentSize%3E50&outFields=IncidentName,IncidentSize,POOState,POOCounty,InitialLatitude,InitialLongitude,PercentContained&` +
    `geometry=${place.lon.toFixed(3)},${place.lat.toFixed(3)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&` +
    `distance=400000&units=esriSRUnit_Meter&resultRecordCount=40&f=json&orderByFields=IncidentSize%20DESC`;
  return parseNifcNear(await getJson(url, 10 * MINUTE), place);
}

async function zctaPopulation(zip: string) {
  const key = process.env.CENSUS_API_KEY?.trim();
  if (!key) return undefined;
  return parseAcsPopulation(
    await getJson(
      `https://api.census.gov/data/2023/acs/acs5?get=B01003_001E&for=zip%20code%20tabulation%20area:${zip}&key=${encodeURIComponent(key)}`,
      30 * 24 * HOUR,
    ),
  );
}

/** Feeds the composite's confidence depends on. */
export const KEY_LOCAL_SOURCES = new Set(["nws", "nws-fc", "spc-otlk", "aqi", "usgs"]);

const LOCAL_LABELS: Record<string, string> = {
  county: "Census county lookup",
  nws: "NWS active alerts",
  "nws-fc": "NWS 7-day forecast",
  aqi: "Open-Meteo air quality",
  usgs: "USGS earthquakes (500 km)",
  fema: "FEMA declarations",
  usdm: "U.S. Drought Monitor",
  spc: "SPC storm reports (today)",
  nifc: "NIFC wildfire locations",
  civil: "NWS IPAWS civil alerts",
  "spc-otlk": "SPC Day 1–3 convective outlook",
  census: "Census ACS ZIP population",
};

export async function gatherLive(place: Place): Promise<LiveBundle> {
  // County first (fast, cached 30 days) so FEMA and USDM can go county-level.
  const county = await timed("county", () => countyFor(place));
  if (county.value) {
    place.countyFips = county.value.countyFips;
    place.stateFips = county.value.stateFips;
    place.county = county.value.county;
  }

  const [nws, fc, aqi, usgs, fema, usdm, spc, nifc, civil, spcOtlk, census] = await Promise.all([
    timed("nws", () => nwsAlerts(place)),
    timed("nws-fc", () => nwsForecast(place)),
    timed("aqi", () => airQuality(place)),
    timed("usgs", () => quakesNear(place)),
    timed("fema", () => femaDeclarations(place)),
    timed("usdm", () => drought(place)),
    timed("spc", () => spcReports(place)),
    timed("nifc", () => nifcFiresNear(place)),
    timed("civil", () => nwsCivilNear(place)),
    timed("spc-otlk", () => spcOutlookAt(place)),
    timed("census", () => zctaPopulation(place.zip)),
  ]);

  if (!place.county && fc.value?.county) place.county = fc.value.county;
  const outlook = fc.value?.outlook ?? [];
  const alerts = nws.value ?? [];
  const jobs: Job<unknown>[] = [county, nws, fc, aqi, usgs, fema, usdm, spc, nifc, civil, spcOtlk];
  if (census.value != null || process.env.CENSUS_API_KEY) jobs.push(census);

  return {
    place,
    sources: jobs.map((j) => toStatus(j, LOCAL_LABELS, KEY_LOCAL_SOURCES)),
    alerts,
    outlook,
    nwsEvents: alerts.map((a) => a.event),
    tempF: outlook[0]?.temp,
    windMph: outlook[0]?.windMph,
    aqi: aqi.value?.aqi,
    pm25: aqi.value?.pm25,
    population: census.value ?? undefined,
    quakes: usgs.value ?? [],
    fema: fema.value?.rows ?? [],
    femaScope: fema.value?.scope ?? "state",
    eonet: [],
    significantQuakes: [],
    storms: [],
    space: { kp: 0, r: 0, s: 0, g: 0 },
    kevCount: 0,
    kevRecent: 0,
    droughtPct: usdm.value?.pct,
    droughtScope: usdm.value?.scope,
    stormReports: spc.value ?? [],
    fires: nifc.value ?? [],
    civil: mergeCivil(civil.value, alerts, place),
    spcOutlook: spcOtlk.value ?? [],
  };
}

// ------------------------------------------------------------ world feeds

const WORLD_LABELS: Record<string, string> = {
  eonet: "NASA EONET",
  "usgs-sig": "USGS significant quakes",
  nhc: "NOAA NHC",
  swpc: "NOAA SWPC",
  cisa: "CISA KEV",
  "nws-count": "NWS national alerts",
  gdacs: "GDACS",
  tsunami: "NWS tsunami.gov",
  cdc: "CDC outbreak notices",
  "nifc-us": "NIFC large fires",
  "usgs-volc": "USGS volcanoes",
};

async function spaceWeather() {
  const scales = parseSwpcScales(await getJson("https://services.swpc.noaa.gov/products/noaa-scales.json", 10 * MINUTE));
  let kp = 0;
  try {
    kp = parseKp(await getJson("https://services.swpc.noaa.gov/json/planetary_k_index_1m.json", 5 * MINUTE));
  } catch {
    kp = 0;
  }
  return { ...scales, kp };
}

async function tsunamiEvents() {
  const feeds = await Promise.allSettled([
    getText("https://www.tsunami.gov/events/xml/PAAQAtom.xml", 5 * MINUTE),
    getText("https://www.tsunami.gov/events/xml/PHEBAtom.xml", 5 * MINUTE),
  ]);
  const ok = feeds.filter((f): f is PromiseFulfilledResult<string> => f.status === "fulfilled");
  if (!ok.length) throw new Error("both tsunami.gov feeds failed");
  return ok.flatMap((f) => parseTsunamiAtom(f.value)).slice(0, 8);
}

async function usgsVolcanoes() {
  const [rows, catalog] = await Promise.all([
    getJson("https://volcanoes.usgs.gov/hans-public/api/volcano/getElevatedVolcanoes", 30 * MINUTE),
    getJson("https://volcanoes.usgs.gov/vsc/api/volcanoApi/volcanoesUS", 7 * 24 * HOUR).catch(() => []),
  ]);
  return parseVolcanoes(rows, catalog);
}

export async function gatherWorld(): Promise<WorldPack> {
  const [eonet, sig, nhc, swpc, cisa, nwsCount, gdacs, tsunami, cdc, nifc, volc] = await Promise.all([
    timed("eonet", async () =>
      parseEonet(await getJson("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=30", 15 * MINUTE)),
    ),
    timed("usgs-sig", async () =>
      parseSignificantQuakes(
        await getJson("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson", 10 * MINUTE),
      ),
    ),
    timed("nhc", async () => parseNhc(await getJson("https://www.nhc.noaa.gov/CurrentStorms.json", 10 * MINUTE))),
    timed("swpc", () => spaceWeather()),
    timed("cisa", async () =>
      parseKev(await getJson("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", 6 * HOUR)),
    ),
    timed("nws-count", async () => {
      const data = (await getJson("https://api.weather.gov/alerts/active/count", 5 * MINUTE)) as { total?: number };
      return data?.total ?? 0;
    }),
    timed("gdacs", async () =>
      parseGdacs(
        await getJson("https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=EQ,TC,FL,VO,WF", 15 * MINUTE),
      ),
    ),
    timed("tsunami", () => tsunamiEvents()),
    timed("cdc", async () => parseCdcRss(await getText("https://tools.cdc.gov/api/v2/resources/media/132608.rss", HOUR))),
    timed("nifc-us", async () =>
      parseNifcLarge(
        await getJson(
          `${WFIGS}?where=IncidentSize%3E10000&outFields=IncidentName,IncidentSize,POOState,POOCounty,PercentContained&resultRecordCount=12&f=json&orderByFields=IncidentSize%20DESC&returnGeometry=false`,
          15 * MINUTE,
        ),
      ),
    ),
    timed("usgs-volc", () => usgsVolcanoes()),
  ]);

  const space = swpc.value ?? { kp: 0, r: 0, s: 0, g: 0 };
  const kev = cisa.value;
  const events: WorldEvent[] = [
    ...(nhc.value ?? []),
    ...(tsunami.value ?? []),
    ...(gdacs.value ?? []),
    ...(volc.value ?? []),
    ...(sig.value ?? []),
    ...(nifc.value ?? []),
    ...(cdc.value ?? []),
    ...(eonet.value ?? []),
  ].sort((a, b) => b.severity - a.severity);

  if (space.g >= 3 || space.r >= 3 || space.kp >= 6) {
    events.unshift({
      id: "swpc-now",
      title: `Space weather G${space.g} / R${space.r} / Kp ${space.kp}`,
      category: "Space weather",
      where: "Earth environment",
      when: new Date().toISOString(),
      source: "NOAA SWPC",
      severity: Math.min(100, 40 + space.g * 15 + space.kp * 4),
      href: "https://www.swpc.noaa.gov/",
    });
  }
  if ((kev?.kevRecent ?? 0) > 0) {
    events.push({
      id: "cisa-kev",
      title: `${kev?.kevRecent} newly catalogued exploited vulnerabilities (14d)`,
      category: "Cyber",
      where: "Global",
      when: new Date().toISOString(),
      source: "CISA",
      severity: Math.min(70, 30 + (kev?.kevRecent ?? 0) * 4),
      href: "https://www.cisa.gov/known-exploited-vulnerabilities-catalog",
    });
  }

  const jobs: Job<unknown>[] = [eonet, sig, nhc, swpc, cisa, nwsCount, gdacs, tsunami, cdc, nifc, volc];
  return {
    events: events.slice(0, 28),
    sources: jobs.map((j) => toStatus(j, WORLD_LABELS, new Set())),
    space,
    kevRecent: kev?.kevRecent ?? 0,
    kevCount: kev?.kevCount ?? 0,
    storms: nhc.value?.length ?? 0,
    nwsCount: nwsCount.value,
  };
}
