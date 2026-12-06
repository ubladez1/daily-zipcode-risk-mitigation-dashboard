export const DOMAINS = [
  { id: "weather", label: "Weather", hint: "Storms, heat, cold, wind" },
  { id: "geo", label: "Geophysical", hint: "Quake, fire, flood, volcano" },
  { id: "infra", label: "Infrastructure", hint: "Power, water, grid, comms" },
  { id: "environment", label: "Environment", hint: "Air, hazmat, drought" },
  { id: "safety", label: "Safety", hint: "Fire, CO, crash, flood water" },
  { id: "crime", label: "Crime & security", hint: "Crime, unrest, terrorism" },
  { id: "cyber", label: "Cyber", hint: "Exploits against infrastructure" },
  { id: "global", label: "Global", hint: "World Monitor, catastrophe" },
] as const;

export type DomainId = (typeof DOMAINS)[number]["id"];

export const HAZARD_COUNT = 43;

export const LEVELS = [
  { id: "clear", min: 0, max: 19, label: "Clear" },
  { id: "watch", min: 20, max: 39, label: "Watch" },
  { id: "elevated", min: 40, max: 59, label: "Elevated" },
  { id: "high", min: 60, max: 79, label: "High" },
  { id: "critical", min: 80, max: 100, label: "Critical" },
] as const;

export type LevelId = (typeof LEVELS)[number]["id"];

export function levelFor(score: number): (typeof LEVELS)[number] {
  const s = Math.round(score);
  return LEVELS.find((l) => s <= l.max) ?? LEVELS[LEVELS.length - 1];
}

export type Place = {
  zip: string;
  city: string;
  state: string;
  stateAbbr: string;
  lat: number;
  lon: number;
  county?: string;
  /** 5-digit county FIPS (state + county), when a geocoder supplied it. */
  countyFips?: string;
  /** 2-digit state FIPS. */
  stateFips?: string;
  /** Which geocoder resolved the ZIP. */
  geocoder?: "zippopotam" | "nominatim";
};

/**
 * live    fetched from upstream on this request
 * cached  served from the short-TTL cache (still within its TTL)
 * stale   upstream failed; a last-good copy older than its TTL was used
 * failed  upstream failed and nothing usable was cached
 */
export type SourceState = "live" | "cached" | "stale" | "failed";

export type SourceStatus = {
  id: string;
  label: string;
  ok: boolean;
  state: SourceState;
  ms: number;
  /** Age of the stale copy, in seconds, when state is "stale". */
  staleSec?: number;
  /** Key feeds drive the confidence of the composite score. */
  key?: boolean;
  note?: string;
};

/**
 * What actually moved a hazard's score today, found by re-scoring with each
 * input group removed:
 * live      a real-time local feed (NWS, SPC, USGS, AQI, NIFC, IPAWS...)
 * national  a national or global feed, or a national/seasonal residual
 * local     county or ZIP data (county drought, county FEMA, distances)
 * state     a statewide background index (climatology, FBI UCR, rail)
 */
export type Basis = "live" | "national" | "local" | "state";

export const BASIS_LABEL: Record<Basis, { short: string; long: string }> = {
  live: { short: "Live", long: "Live local feed" },
  national: { short: "National", long: "National feed or seasonal baseline" },
  local: { short: "County/ZIP", long: "County or ZIP-level data" },
  state: { short: "Statewide", long: "Statewide background index" },
};

export type Confidence = "full" | "reduced" | "low";

export type AlertItem = {
  id: string;
  event: string;
  headline: string;
  severity: string;
  urgency: string;
  ends?: string;
  instruction?: string;
};

export type WorldEvent = {
  id: string;
  title: string;
  category: string;
  where: string;
  when: string;
  source: string;
  severity: number;
  href?: string;
  lat?: number;
  lon?: number;
};

export type XSignal = {
  title: string;
  category: string;
  where: string;
  severity: number;
  why: string;
  href?: string;
};

export type XScan = {
  pulse: string;
  signals: XSignal[];
  scannedAt: string;
  ok: boolean;
  note?: string;
  needsX?: boolean;
};


export type RiskScore = {
  id: string;
  label: string;
  domain: DomainId;
  score: number;
  level: LevelId;
  why: string;
  mitigation: string[];
  sources: string[];
  basis: Basis;
  /** Labels of feeds this hazard reads that failed or were stale. */
  degraded?: { label: string; state: SourceState }[];
};

export type DomainScore = {
  id: DomainId;
  label: string;
  score: number;
  level: LevelId;
  elevated: number;
};

export type FieldMark = {
  id: string;
  kind: "quake" | "fire" | "storm" | "cyclone" | "volcano" | "air" | "civil";
  label: string;
  km: number;
  bearing: number;
  lat: number;
  lon: number;
  detail?: string;
};

export type OutlookPeriod = {
  name: string;
  forecast: string;
  temp: number;
  start?: string;
  isDaytime?: boolean;
  windMph?: number;
};

export type WeekDay = {
  date: string;
  label: string;
  high?: number;
  low?: number;
  forecast: string;
  tag: string;
  level: LevelId;
  /** SPC categorical outlook for this day (Days 1–3 only), when the ZIP is inside one. */
  spc?: string;
  /** Which product set the tag. */
  tagSource: "NWS" | "SPC";
};

export type Assessment = {
  generatedAt: string;
  place: Place;
  composite: {
    score: number;
    level: LevelId;
    label: string;
    summary: string;
    /** "low" or "reduced" when key feeds failed: the score is then a floor. */
    confidence: Confidence;
    warnings: string[];
    /** The same index with every live feed removed (calm-day background). */
    background: number;
    basisCounts: Record<Basis, number>;
  };
  domains: DomainScore[];
  risks: RiskScore[];
  alerts: AlertItem[];
  field: FieldMark[];
  air?: { aqi: number; pm25?: number };
  world: WorldEvent[];
  worldScore: number;
  sources: SourceStatus[];
  outlook: OutlookPeriod[];
  week: WeekDay[];
};

export type WorldMonitor = {
  generatedAt: string;
  score: number;
  level: LevelId;
  summary: string;
  events: WorldEvent[];
  pulses: { id: string; label: string; value: string; tone: LevelId }[];
  sources: SourceStatus[];
};
