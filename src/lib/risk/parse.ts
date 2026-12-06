/**
 * Pure parsers for every upstream feed. No network, no `@/` aliases: the
 * fixture tests import this file directly under `node --test`.
 */
import type { AlertItem, OutlookPeriod, Place, WorldEvent } from "./types.ts";
import { haversineKm } from "../utils.ts";

type LatLon = { lat: number; lon: number };

export function decodeXml(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&([a-z]+|#\d+);/gi, (full, name: string) => {
      if (name === "lt") return "<";
      if (name === "gt") return ">";
      if (name === "amp") return "&";
      if (name === "quot") return '"';
      if (name === "apos" || name === "#39") return "'";
      return full;
    })
    .replace(/<[^>]+>/g, "")
    .trim();
}

export function atomEntries(xml: string) {
  return xml
    .split(/<entry[\s>]/i)
    .slice(1)
    .map((chunk) => {
      const title = decodeXml(chunk.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
      const when =
        chunk.match(/<updated>([^<]+)/i)?.[1] ?? chunk.match(/<published>([^<]+)/i)?.[1] ?? new Date().toISOString();
      const href = chunk.match(/<link[^>]+href="([^"]+)"/i)?.[1];
      return { title, when, href };
    })
    .filter((e) => e.title);
}

export function rssItems(xml: string) {
  return xml
    .split(/<item[\s>]/i)
    .slice(1)
    .map((chunk) => {
      const title = decodeXml(chunk.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
      const href =
        chunk.match(/<link[^>]*>([^<]+)/i)?.[1]?.trim() || chunk.match(/<link[^>]+href="([^"]+)"/i)?.[1];
      const when = chunk.match(/<pubDate>([^<]+)/i)?.[1] ?? new Date().toISOString();
      return { title, href, when };
    })
    .filter((e) => e.title);
}

export function num(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export const CIVIL_EVENTS = [
  "Civil Emergency Message",
  "Civil Danger Warning",
  "Law Enforcement Warning",
  "Shelter In Place Warning",
  "Evacuation Immediate",
  "Local Area Emergency",
] as const;

export function isCivilEvent(event: string) {
  return /civil emergency|civil danger|law enforcement warning|shelter in place|evacuation immediate|local area emergency/i.test(
    event,
  );
}

export function geoCentroid(geom: { type?: string; coordinates?: unknown } | null | undefined): {
  lat: number;
  lon: number;
} | null {
  if (!geom?.coordinates) return null;
  const pts: [number, number][] = [];
  const walk = (v: unknown) => {
    if (!Array.isArray(v)) return;
    if (typeof v[0] === "number" && typeof v[1] === "number") {
      pts.push([v[0] as number, v[1] as number]);
      return;
    }
    for (const x of v) walk(x);
  };
  walk(geom.coordinates);
  if (!pts.length) return null;
  let lon = 0;
  let lat = 0;
  for (const [x, y] of pts) {
    lon += x;
    lat += y;
  }
  return { lon: lon / pts.length, lat: lat / pts.length };
}

function pointInRing(lon: number, lat: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]?.[0];
    const yi = ring[i]?.[1];
    const xj = ring[j]?.[0];
    const yj = ring[j]?.[1];
    if (xi == null || yi == null || xj == null || yj == null) continue;
    const hit = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

export function pointInGeom(
  lon: number,
  lat: number,
  geom: { type?: string; coordinates?: unknown } | null | undefined,
): boolean {
  if (!geom?.coordinates) return false;
  if (geom.type === "Polygon") {
    const rings = geom.coordinates as number[][][];
    const outer = rings[0];
    if (!outer || !pointInRing(lon, lat, outer)) return false;
    for (const hole of rings.slice(1)) {
      if (pointInRing(lon, lat, hole)) return false;
    }
    return true;
  }
  if (geom.type === "MultiPolygon") {
    return (geom.coordinates as number[][][][]).some((poly) =>
      pointInGeom(lon, lat, { type: "Polygon", coordinates: poly }),
    );
  }
  return false;
}


export function windFrom(speed?: string) {
  const nums = [...(speed ?? "").matchAll(/(\d+)/g)].map((m) => Number(m[1]));
  return nums.length ? Math.max(...nums) : undefined;
}

// ---------------------------------------------------------------- geocoding

export const STATE_FIPS: Record<string, string> = {
  AL: "01", AK: "02", AZ: "04", AR: "05", CA: "06", CO: "08", CT: "09", DE: "10", DC: "11",
  FL: "12", GA: "13", HI: "15", ID: "16", IL: "17", IN: "18", IA: "19", KS: "20", KY: "21",
  LA: "22", ME: "23", MD: "24", MA: "25", MI: "26", MN: "27", MS: "28", MO: "29", MT: "30",
  NE: "31", NV: "32", NH: "33", NJ: "34", NM: "35", NY: "36", NC: "37", ND: "38", OH: "39",
  OK: "40", OR: "41", PA: "42", RI: "44", SC: "45", SD: "46", TN: "47", TX: "48", UT: "49",
  VT: "50", VA: "51", WA: "53", WV: "54", WI: "55", WY: "56", PR: "72",
};

export function parseZippopotam(data: unknown, zip: string): Place | null {
  const p = (
    data as {
      places?: {
        "place name"?: string;
        longitude?: string;
        latitude?: string;
        state?: string;
        "state abbreviation"?: string;
      }[];
    }
  )?.places?.[0];
  const lat = num(p?.latitude);
  const lon = num(p?.longitude);
  if (!p || lat == null || lon == null || !p["state abbreviation"]) return null;
  const stateAbbr = p["state abbreviation"];
  return {
    zip,
    city: p["place name"] ?? zip,
    state: p.state ?? stateAbbr,
    stateAbbr,
    lat,
    lon,
    stateFips: STATE_FIPS[stateAbbr],
    geocoder: "zippopotam",
  };
}

/** OpenStreetMap Nominatim postcode search (fallback geocoder). */
export function parseNominatim(data: unknown, zip: string): Place | null {
  const rows = Array.isArray(data) ? data : [];
  const r = rows.find(
    (row: { address?: { country_code?: string; postcode?: string } }) =>
      row?.address?.country_code === "us" && (row.address.postcode ?? "").startsWith(zip),
  ) as
    | {
        lat?: string;
        lon?: string;
        address?: {
          city?: string;
          town?: string;
          village?: string;
          hamlet?: string;
          suburb?: string;
          county?: string;
          state?: string;
          "ISO3166-2-lvl4"?: string;
        };
      }
    | undefined;
  const lat = num(r?.lat);
  const lon = num(r?.lon);
  const iso = r?.address?.["ISO3166-2-lvl4"] ?? "";
  const stateAbbr = iso.startsWith("US-") ? iso.slice(3) : "";
  if (!r || lat == null || lon == null || !stateAbbr) return null;
  const a = r.address ?? {};
  return {
    zip,
    city: a.city ?? a.town ?? a.village ?? a.hamlet ?? a.suburb ?? zip,
    state: a.state ?? stateAbbr,
    stateAbbr,
    lat,
    lon,
    county: a.county,
    stateFips: STATE_FIPS[stateAbbr],
    geocoder: "nominatim",
  };
}

/** Census geocoder (coordinates → Counties layer). */
export function parseCensusCounty(data: unknown): { countyFips: string; county: string; stateFips: string } | null {
  const c = (
    data as {
      result?: { geographies?: { Counties?: { GEOID?: string; NAME?: string; STATE?: string }[] } };
    }
  )?.result?.geographies?.Counties?.[0];
  if (!c?.GEOID || !/^\d{5}$/.test(c.GEOID)) return null;
  return { countyFips: c.GEOID, county: c.NAME ?? c.GEOID, stateFips: c.STATE ?? c.GEOID.slice(0, 2) };
}

/** Census ACS 5-year ZCTA population: [["B01003_001E","zcta"],["1234","55401"]]. */
export function parseAcsPopulation(data: unknown): number | undefined {
  if (!Array.isArray(data) || !Array.isArray(data[1])) return undefined;
  const n = num(data[1][0]);
  return n != null && n >= 0 ? n : undefined;
}

// ---------------------------------------------------------------------- NWS

export function parseNwsAlerts(data: unknown): AlertItem[] {
  const features =
    (
      data as {
        features?: {
          id?: string;
          properties?: {
            event?: string;
            headline?: string;
            severity?: string;
            urgency?: string;
            ends?: string;
            instruction?: string;
            description?: string;
          };
        }[];
      }
    )?.features ?? [];
  return features.slice(0, 12).map((f, i) => ({
    id: f.id ?? `a${i}`,
    event: f.properties?.event ?? "Alert",
    headline: f.properties?.headline ?? f.properties?.event ?? "Weather alert",
    severity: f.properties?.severity ?? "Unknown",
    urgency: f.properties?.urgency ?? "Unknown",
    ends: f.properties?.ends ?? undefined,
    instruction: (f.properties?.instruction || f.properties?.description || "").slice(0, 280),
  }));
}

export function parseNwsPoint(data: unknown): { forecast?: string; county?: string } {
  const p = (data as { properties?: { forecast?: string; county?: string } })?.properties ?? {};
  return { forecast: p.forecast, county: p.county?.split("/").pop() };
}

/** NWS 7-day forecast: 14 day/night periods. */
export function parseNwsForecast(data: unknown): OutlookPeriod[] {
  const periods =
    (
      data as {
        properties?: {
          periods?: {
            name?: string;
            shortForecast?: string;
            temperature?: number;
            windSpeed?: string;
            startTime?: string;
            isDaytime?: boolean;
          }[];
        };
      }
    )?.properties?.periods ?? [];
  return periods
    .filter((p) => typeof p.temperature === "number")
    .slice(0, 14)
    .map((p) => ({
      name: p.name ?? "",
      forecast: p.shortForecast ?? "",
      temp: p.temperature as number,
      start: p.startTime,
      isDaytime: p.isDaytime,
      windMph: windFrom(p.windSpeed),
    }));
}

export type CivilAlert = {
  id: string;
  event: string;
  headline: string;
  km: number;
  lat: number;
  lon: number;
  area?: string;
};

export function parseCivilAlerts(data: unknown, place: LatLon): CivilAlert[] {
  const features =
    (
      data as {
        features?: {
          id?: string;
          geometry?: { type?: string; coordinates?: unknown } | null;
          properties?: { event?: string; headline?: string; areaDesc?: string };
        }[];
      }
    )?.features ?? [];
  const out: CivilAlert[] = [];
  for (const f of features) {
    const event = f.properties?.event ?? "";
    if (!isCivilEvent(event)) continue;
    const pt = geoCentroid(f.geometry);
    if (!pt) continue;
    const km = haversineKm(place, pt);
    if (km > 400) continue;
    out.push({
      id: f.id ?? `${event}-${pt.lat}-${pt.lon}`,
      event,
      headline: f.properties?.headline ?? event,
      km,
      lat: pt.lat,
      lon: pt.lon,
      area: f.properties?.areaDesc,
    });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, 16);
}

export function mergeCivil(remote: CivilAlert[] | undefined, local: AlertItem[], place: LatLon): CivilAlert[] {
  const map = new Map<string, CivilAlert>();
  for (const c of remote ?? []) map.set(c.id, c);
  for (const a of local) {
    if (!isCivilEvent(a.event)) continue;
    const existing = map.get(a.id);
    map.set(
      a.id,
      existing
        ? { ...existing, km: 0, lat: place.lat, lon: place.lon }
        : { id: a.id, event: a.event, headline: a.headline, km: 0, lat: place.lat, lon: place.lon },
    );
  }
  return [...map.values()].sort((a, b) => a.km - b.km).slice(0, 12);
}

// ---------------------------------------------------------------------- SPC

const SPC_CAT_RANK: Record<string, number> = { TSTM: 1, MRGL: 2, SLGT: 3, ENH: 4, MDT: 5, HIGH: 6 };

/** Highest SPC categorical risk whose polygon contains the point, or null. */
export function parseSpcOutlook(data: unknown, place: LatLon): string | null {
  const features =
    (
      data as {
        features?: {
          geometry?: { type?: string; coordinates?: unknown } | null;
          properties?: { LABEL?: string };
        }[];
      }
    )?.features ?? [];
  let best: { label: string; rank: number } | null = null;
  for (const f of features) {
    const label = (f.properties?.LABEL ?? "").toUpperCase();
    const rank = SPC_CAT_RANK[label] ?? 0;
    if (!rank || !pointInGeom(place.lon, place.lat, f.geometry)) continue;
    if (!best || rank > best.rank) best = { label, rank };
  }
  return best?.label ?? null;
}

export type StormReport = {
  kind: "tornado" | "wind" | "hail";
  where: string;
  km: number;
  detail: string;
  lat: number;
  lon: number;
};

/** SPC "today.csv": three CSV sections (tornado, wind, hail) back to back. */
export function parseSpcReports(text: string, place: LatLon): StormReport[] {
  let kind: StormReport["kind"] | null = null;
  const out: StormReport[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith("Time,F_Scale")) {
      kind = "tornado";
      continue;
    }
    if (line.startsWith("Time,Speed")) {
      kind = "wind";
      continue;
    }
    if (line.startsWith("Time,Size")) {
      kind = "hail";
      continue;
    }
    if (!kind || !line) continue;
    const m = line.match(/^([^,]*),([^,]*),([^,]*),([^,]*),([^,]*),(-?\d+\.?\d*),(-?\d+\.?\d*),(.*)$/);
    if (!m) continue;
    const lat = Number(m[6]);
    const lon = Number(m[7]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const km = haversineKm(place, { lat, lon });
    if (km > 250) continue;
    out.push({ kind, where: `${m[3]}, ${m[5]}`, km, detail: (m[8] ?? "").slice(0, 160), lat, lon });
  }
  return out.sort((a, b) => a.km - b.km).slice(0, 20);
}

// ------------------------------------------------------------ other local

export function parseAirQuality(data: unknown): { aqi?: number; pm25?: number } {
  const c = (data as { current?: { us_aqi?: unknown; pm2_5?: unknown } })?.current;
  return { aqi: num(c?.us_aqi), pm25: num(c?.pm2_5) };
}

export type Quake = { mag: number; km: number; title: string; time: number; lat: number; lon: number };

export function parseQuakes(data: unknown, place: LatLon): Quake[] {
  const features =
    (
      data as {
        features?: {
          properties?: { mag?: number | null; place?: string; time?: number };
          geometry?: { coordinates?: number[] };
        }[];
      }
    )?.features ?? [];
  return features
    .map((f) => {
      const coords = f.geometry?.coordinates ?? [];
      const lon = coords[0];
      const lat = coords[1];
      if (typeof lat !== "number" || typeof lon !== "number") return null;
      return {
        mag: f.properties?.mag ?? 0,
        km: haversineKm(place, { lat, lon }),
        title: f.properties?.place ?? "Earthquake",
        time: f.properties?.time ?? 0,
        lat,
        lon,
      };
    })
    .filter((q): q is Quake => q != null);
}

export type FemaDeclaration = { title: string; date: string; type: string; area?: string };

export function parseFema(data: unknown): FemaDeclaration[] {
  const rows =
    (
      data as {
        DisasterDeclarationsSummaries?: {
          declarationTitle?: string;
          declarationDate?: string;
          incidentType?: string;
          designatedArea?: string;
          disasterNumber?: number;
        }[];
      }
    )?.DisasterDeclarationsSummaries ?? [];
  // One disaster lists every designated county; count each disaster once.
  const seen = new Set<string>();
  const out: FemaDeclaration[] = [];
  for (const d of rows) {
    const key = String(d.disasterNumber ?? `${d.declarationTitle}-${d.declarationDate}`);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: d.declarationTitle ?? "Disaster",
      date: (d.declarationDate ?? "").slice(0, 10),
      type: d.incidentType ?? "Other",
      area: d.designatedArea,
    });
  }
  return out;
}

/**
 * U.S. Drought Monitor area statistics (statisticsType=1 is cumulative:
 * d2 already includes D3 and D4). Returns % of area in D2 or worse for the
 * newest map in the response.
 */
export function parseUsdm(data: unknown): number | undefined {
  const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  let newest: Record<string, unknown> | undefined;
  for (const r of rows) {
    const at = String(r.mapDate ?? r.MapDate ?? "");
    if (!newest || at > String(newest.mapDate ?? newest.MapDate ?? "")) newest = r;
  }
  if (!newest) return undefined;
  const d2 = num(newest.d2 ?? newest.D2);
  return d2 == null ? undefined : Math.max(0, Math.min(100, d2));
}

export type Fire = { name: string; acres: number; km: number; contained: number; state: string; lat: number; lon: number };

export function parseNifcNear(data: unknown, place: LatLon): Fire[] {
  const features =
    (
      data as {
        features?: {
          attributes?: {
            IncidentName?: string;
            IncidentSize?: number | null;
            POOState?: string;
            InitialLatitude?: number | null;
            InitialLongitude?: number | null;
            PercentContained?: number | null;
          };
        }[];
      }
    )?.features ?? [];
  return features
    .map((f) => {
      const a = f.attributes ?? {};
      const lat = a.InitialLatitude;
      const lon = a.InitialLongitude;
      if (typeof lat !== "number" || typeof lon !== "number") return null;
      return {
        name: a.IncidentName ?? "Wildfire",
        acres: a.IncidentSize ?? 0,
        km: haversineKm(place, { lat, lon }),
        contained: a.PercentContained ?? 0,
        state: (a.POOState ?? "").replace(/^US-/, ""),
        lat,
        lon,
      };
    })
    .filter((f): f is Fire => f != null)
    .sort((a, b) => a.km - b.km)
    .slice(0, 12);
}

// -------------------------------------------------------------- world feeds

export function parseEonet(data: unknown): WorldEvent[] {
  const list =
    (
      data as {
        events?: {
          id: string;
          title: string;
          categories?: { title?: string; id?: string }[];
          geometry?: { date?: string; coordinates?: unknown }[];
        }[];
      }
    )?.events ?? [];
  return list.slice(0, 24).map((e) => {
    const cat = e.categories?.[0]?.id ?? "";
    const coords = e.geometry?.[e.geometry.length - 1]?.coordinates;
    const pt = Array.isArray(coords) && typeof coords[0] === "number" && typeof coords[1] === "number"
      ? { lon: coords[0] as number, lat: coords[1] as number }
      : undefined;
    return {
      id: e.id,
      title: e.title,
      category: e.categories?.[0]?.title ?? (cat || "Event"),
      where: e.title,
      when: e.geometry?.[0]?.date ?? new Date().toISOString(),
      source: "NASA EONET",
      severity: /wildfire/i.test(cat) ? 48 : /volcano/i.test(cat) ? 70 : 55,
      href: `https://eonet.gsfc.nasa.gov/api/v3/events/${e.id}`,
      lat: pt?.lat,
      lon: pt?.lon,
    };
  });
}

export function parseSignificantQuakes(data: unknown): WorldEvent[] {
  const features =
    (
      data as {
        features?: {
          id: string;
          properties?: { title?: string; place?: string; time?: number; mag?: number; url?: string };
          geometry?: { coordinates?: number[] };
        }[];
      }
    )?.features ?? [];
  return features.slice(0, 10).map((f) => ({
    id: `eq-${f.id}`,
    title: f.properties?.title ?? "Earthquake",
    category: "Earthquake",
    where: f.properties?.place ?? "Global",
    when: new Date(f.properties?.time ?? Date.now()).toISOString(),
    source: "USGS",
    severity: Math.min(100, Math.round((f.properties?.mag ?? 5) * 14)),
    href: f.properties?.url,
    lat: f.geometry?.coordinates?.[1],
    lon: f.geometry?.coordinates?.[0],
  }));
}

function nhcCoord(numeric: number | undefined, raw: string | undefined) {
  if (typeof numeric === "number" && Number.isFinite(numeric)) return numeric;
  if (!raw) return undefined;
  const m = String(raw)
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*([NSEW])?$/i);
  if (!m) return undefined;
  let n = Number(m[1]);
  const h = (m[2] ?? "").toUpperCase();
  if (h === "S" || h === "W") n = -Math.abs(n);
  if (h === "N" || h === "E") n = Math.abs(n);
  return Number.isFinite(n) ? n : undefined;
}

export function parseNhc(data: unknown): WorldEvent[] {
  const storms =
    (
      data as {
        activeStorms?: {
          id?: string;
          name?: string;
          classification?: string;
          intensity?: string;
          latitude?: string;
          longitude?: string;
          latitudeNumeric?: number;
          longitudeNumeric?: number;
        }[];
      }
    )?.activeStorms ?? [];
  const kind: Record<string, string> = {
    HU: "Hurricane",
    TS: "Tropical Storm",
    TD: "Tropical Depression",
    STS: "Subtropical Storm",
    STD: "Subtropical Depression",
    PTC: "Post-tropical Cyclone",
  };
  return storms.map((s) => ({
    id: `nhc-${s.id ?? s.name}`,
    title: `${kind[s.classification ?? ""] ?? s.classification ?? "Cyclone"} ${s.name ?? s.id}`,
    category: "Tropical cyclone",
    where: s.intensity ? `${s.intensity} kt` : "Atlantic / Eastern Pacific",
    when: new Date().toISOString(),
    source: "NOAA NHC",
    severity: s.classification === "HU" ? 80 : 72,
    href: "https://www.nhc.noaa.gov/",
    lat: nhcCoord(s.latitudeNumeric, s.latitude),
    lon: nhcCoord(s.longitudeNumeric, s.longitude),
  }));
}

export function parseSwpcScales(data: unknown): { r: number; s: number; g: number } {
  const now =
    (data as Record<string, { R?: { Scale?: string | null }; S?: { Scale?: string | null }; G?: { Scale?: string | null } }>)?.[
      "0"
    ] ?? {};
  const scale = (v: string | null | undefined) => num(v) ?? 0;
  return { r: scale(now.R?.Scale), s: scale(now.S?.Scale), g: scale(now.G?.Scale) };
}

export function parseKp(data: unknown): number {
  const rows = Array.isArray(data) ? (data as { kp_index?: number; estimated_kp?: number }[]) : [];
  const last = rows[rows.length - 1];
  return num(last?.kp_index) ?? num(last?.estimated_kp) ?? 0;
}

export function parseKev(data: unknown, now = Date.now()): { kevCount: number; kevRecent: number } {
  const d = data as { count?: number; vulnerabilities?: { dateAdded?: string }[] };
  const vulns = d?.vulnerabilities ?? [];
  const since = now - 14 * 86400000;
  const kevRecent = vulns.filter((v) => {
    const t = Date.parse(v.dateAdded ?? "");
    return Number.isFinite(t) && t >= since;
  }).length;
  return { kevCount: d?.count ?? vulns.length, kevRecent };
}

export function parseNifcLarge(data: unknown): WorldEvent[] {
  const features =
    (
      data as {
        features?: {
          attributes?: {
            IncidentName?: string;
            IncidentSize?: number | null;
            POOState?: string;
            POOCounty?: string;
          };
        }[];
      }
    )?.features ?? [];
  return features.map((f, i) => {
    const a = f.attributes ?? {};
    const acres = a.IncidentSize ?? 0;
    const state = (a.POOState ?? "").replace(/^US-/, "");
    return {
      id: `nifc-${i}-${a.IncidentName ?? "fire"}`,
      title: `${a.IncidentName ?? "Wildfire"} · ${Math.round(acres).toLocaleString("en-US")} acres`,
      category: "Wildfire",
      where: [a.POOCounty, state].filter(Boolean).join(", ") || "United States",
      when: new Date().toISOString(),
      source: "NIFC",
      severity: Math.min(88, 42 + Math.round(Math.log10(Math.max(acres, 10)) * 12)),
      href: "https://www.nifc.gov/",
    };
  });
}

export function parseGdacs(data: unknown): WorldEvent[] {
  const features =
    (
      data as {
        features?: {
          properties?: {
            eventtype?: string;
            eventid?: number;
            name?: string;
            description?: string;
            alertlevel?: string;
            episodealertlevel?: string;
            country?: string;
            fromdate?: string;
          };
        }[];
      }
    )?.features ?? [];
  const typeLabel: Record<string, string> = {
    EQ: "Earthquake",
    TC: "Tropical cyclone",
    FL: "Flood",
    VO: "Volcano",
    WF: "Wildfire",
  };
  return features
    .filter((f) => /orange|red/i.test(`${f.properties?.alertlevel ?? ""} ${f.properties?.episodealertlevel ?? ""}`))
    .slice(0, 14)
    .map((f) => {
      const p = f.properties ?? {};
      const kind = p.eventtype ?? "";
      return {
        id: `gdacs-${kind}-${p.eventid}`,
        title: p.name || p.description || "GDACS event",
        category: typeLabel[kind] ?? kind,
        where: p.country || "Global",
        when: p.fromdate ?? new Date().toISOString(),
        source: "GDACS",
        severity: /red/i.test(p.alertlevel ?? "") ? 82 : 64,
        href: `https://www.gdacs.org/report.aspx?eventtype=${kind}&eventid=${p.eventid}`,
      };
    });
}

export function parseTsunamiAtom(xml: string): WorldEvent[] {
  const out: WorldEvent[] = [];
  for (const e of atomEntries(xml)) {
    const warn = /warning/i.test(e.title);
    const adv = /advisory/i.test(e.title);
    const watch = /watch/i.test(e.title);
    if (!warn && !adv && !watch && !/tsunami/i.test(e.title)) continue;
    // "No tsunami threat" information statements are not events.
    if (/no (tsunami )?(threat|warning)/i.test(e.title) && !warn && !adv && !watch) continue;
    out.push({
      id: `tsu-${e.title.slice(0, 40)}-${e.when}`,
      title: e.title,
      category: "Tsunami",
      where: /alaska|amukta|aleutian/i.test(e.title) ? "Alaska / Pacific" : "Pacific / coastal",
      when: e.when,
      source: "NWS tsunami.gov",
      severity: warn ? 92 : adv ? 74 : watch ? 58 : 28,
      href: e.href ?? "https://www.tsunami.gov/",
    });
  }
  return out.slice(0, 8);
}

const OUTBREAK_RE =
  /outbreak|e\.?\s*coli|salmonella|measles|influenza|mpox|avian|covid|foodborne|rabies|h5n1|listeria/i;

export function parseCdcRss(xml: string): WorldEvent[] {
  return rssItems(xml)
    .filter((i) => OUTBREAK_RE.test(i.title))
    .slice(0, 8)
    .map((i, n) => ({
      id: `cdc-${n}`,
      title: i.title,
      category: "Outbreak",
      where: "United States",
      when: i.when,
      source: "CDC",
      severity: 48,
      href: i.href,
    }));
}

export function parseVolcanoes(rows: unknown, catalog: unknown): WorldEvent[] {
  const list = Array.isArray(rows)
    ? (rows as {
        volcano_name?: string;
        vnum?: string;
        color_code?: string;
        alert_level?: string;
        obs_abbr?: string;
        sent_utc?: string;
        notice_url?: string;
      }[])
    : [];
  const cat = Array.isArray(catalog)
    ? (catalog as { vnum?: string; latitude?: number; longitude?: number }[])
    : [];
  const byVnum = new Map(cat.filter((v) => v.vnum).map((v) => [String(v.vnum), v] as const));
  const whereOf: Record<string, string> = {
    avo: "Alaska",
    hvo: "Hawaii",
    cvo: "Cascades",
    calvo: "California",
    calo: "California",
    nmi: "Northern Mariana Islands",
    yvo: "Yellowstone",
  };
  const seen = new Set<string>();
  const out: WorldEvent[] = [];
  for (const r of list) {
    const name = r.volcano_name ?? "Volcano";
    if (seen.has(name)) continue;
    seen.add(name);
    const color = (r.color_code ?? "").toUpperCase();
    const level = r.alert_level ?? "";
    const severity =
      color === "RED" || /warning/i.test(level)
        ? 92
        : color === "ORANGE" || /watch/i.test(level)
          ? 74
          : color === "YELLOW"
            ? 48
            : 32;
    const loc = r.vnum ? byVnum.get(String(r.vnum)) : undefined;
    out.push({
      id: `volc-${name}`,
      title: `${name} · ${level || color || "elevated"}`,
      category: "Volcano",
      where: whereOf[(r.obs_abbr ?? "").toLowerCase()] ?? "United States",
      when: r.sent_utc ? `${r.sent_utc.replace(" ", "T")}Z` : new Date().toISOString(),
      source: "USGS Volcano",
      severity,
      href: r.notice_url ?? "https://www.usgs.gov/programs/VHP",
      lat: typeof loc?.latitude === "number" ? loc.latitude : undefined,
      lon: typeof loc?.longitude === "number" ? loc.longitude : undefined,
    });
  }
  return out.slice(0, 12);
}
