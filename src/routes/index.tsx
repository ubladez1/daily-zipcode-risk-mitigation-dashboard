import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Radio, Shield } from "lucide-react";
import { AdBanner } from "@/components/ads/ad-banner";
import { GeoField } from "@/components/dashboard/geo-field";
import { RiskDetail } from "@/components/dashboard/risk-detail";
import { RiskList } from "@/components/dashboard/risk-list";
import { ScoreDial } from "@/components/dashboard/score-dial";
import { WeekStrip } from "@/components/dashboard/week-strip";
import { WorldPanel } from "@/components/dashboard/world-panel";
import { XBadge } from "@/components/dashboard/x-danger";
import { XConnectOverlay } from "@/components/dashboard/x-overlay";
import { ZipForm } from "@/components/dashboard/zip-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { assessZip, getWorldMonitor, scanXDanger } from "@/lib/risk/assess";
import { toneClass } from "@/lib/risk/tone";
import { BASIS_LABEL, DOMAINS, HAZARD_COUNT, type DomainId, type RiskScore, type SourceStatus, type XScan } from "@/lib/risk/types";

export const Route = createFileRoute("/")({ component: Home });

type Tab = "elevated" | "catalog" | "world" | "sources";

function storedZip() {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem("vigil:zip") ?? "";
  } catch {
    return "";
  }
}

function AuthSlot() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return <div className="h-8 w-8 animate-pulse rounded-full bg-bg-subtle" />;
  }
  return user ? (
    <SignedIn>
      <UserButton />
    </SignedIn>
  ) : (
    <SignedOut>
      <Link to="/login" className="text-sm text-muted hover:text-fg">
        Connect X
      </Link>
    </SignedOut>
  );
}

function failedScan(err: unknown): XScan {
  const msg = err instanceof Error ? err.message : "X scan failed.";
  const unauth = /unauthorized/i.test(msg);
  return {
    pulse: unauth ? "Connect your X account to run a live scan." : msg,
    signals: [],
    scannedAt: new Date().toISOString(),
    ok: false,
    needsX: unauth,
  };
}

const SOURCE_BADGE: Record<SourceStatus["state"], { tone: "clear" | "watch" | "high"; text: string }> = {
  live: { tone: "clear", text: "live" },
  cached: { tone: "clear", text: "cached" },
  stale: { tone: "watch", text: "stale" },
  failed: { tone: "high", text: "down" },
};

const TABS = [
  ["elevated", "Elevated"],
  ["catalog", "Catalog"],
  ["world", "World Monitor"],
  ["sources", "Sources"],
] as const;

function Home() {
  const [zip, setZip] = useState("");
  const [tab, setTab] = useState<Tab>("elevated");
  const [domain, setDomain] = useState<DomainId | "all">("all");
  const [selected, setSelectedRaw] = useState<RiskScore | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const selectRisk = useCallback((risk: RiskScore, trigger: HTMLElement) => {
    opener.current = trigger;
    setSelectedRaw(risk);
  }, []);
  const closeRisk = useCallback(() => {
    setSelectedRaw(null);
    // Return focus to the row that opened the dialog.
    requestAnimationFrame(() => opener.current?.focus());
  }, []);
  const setSelected = setSelectedRaw;
  const [zipX, setZipX] = useState<XScan | null>(null);
  const [worldX, setWorldX] = useState<XScan | null>(null);
  const [xScope, setXScope] = useState<"zip" | "world" | null>(null);

  useEffect(() => {
    const saved = storedZip();
    if (saved) setZip(saved);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("xscan") === "1") setXScope((s) => s ?? "world");
  }, []);

  const worldQ = useQuery({
    queryKey: ["world"],
    queryFn: () => getWorldMonitor(),
    staleTime: 10 * 60 * 1000,
  });

  const assessQ = useQuery({
    queryKey: ["assess", zip],
    queryFn: () => assessZip({ data: { zip } }),
    enabled: zip.length === 5,
    staleTime: 10 * 60 * 1000,
  });

  const zipXM = useMutation({
    mutationFn: async () => {
      const a = assessQ.data;
      if (!a) throw new Error("Score a ZIP first");
      return scanXDanger({
        data: {
          scope: "zip",
          zip: a.place.zip,
          city: a.place.city,
          state: a.place.state,
        },
      });
    },
    onSuccess: setZipX,
    onError: (err) => setZipX(failedScan(err)),
  });

  const worldXM = useMutation({
    mutationFn: () => scanXDanger({ data: { scope: "world" } }),
    onSuccess: setWorldX,
    onError: (err) => setWorldX(failedScan(err)),
  });

  const data = assessQ.data;
  const elevated = useMemo(
    () => (data ? data.risks.filter((r) => r.score >= 40) : []),
    [data],
  );
  const catalog = useMemo(() => {
    if (!data) return [];
    return domain === "all" ? data.risks : data.risks.filter((r) => r.domain === domain);
  }, [data, domain]);

  function submitZip(next: string) {
    setZip(next);
    setZipX(null);
    setSelected(null);
    setTab("elevated");
    try {
      localStorage.setItem("vigil:zip", next);
    } catch {
      /* ignore */
    }
  }

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <main className="min-h-screen bg-bg">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Shield className="size-5 text-fg" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <p className="font-display text-xl leading-none tracking-tight">Vigil</p>
              <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-subtle">
                ZIP risk intelligence
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden text-right text-xs text-muted sm:block">
              {today}
              <span className="mt-1 block font-mono text-[10px] uppercase tracking-[0.16em] text-subtle">
                Daily index · World Monitor · Connect X
              </span>
            </p>
            <AuthSlot />
          </div>
        </div>
      </header>

      <AdBanner placement="top" />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <ZipForm value={zip} busy={assessQ.isFetching} onSubmit={submitZip} />

        <p className="sr-only" role="status" aria-live="polite">
          {zip && assessQ.isFetching
            ? `Scoring ZIP ${zip}…`
            : data
              ? `Scored ${data.place.city}, ${data.place.stateAbbr}: ${data.composite.confidence === "full" ? "" : "at least "}${data.composite.score}, ${data.composite.label}.`
              : ""}
        </p>

        {assessQ.isError ? (
          <p role="alert" className="mt-4 rounded-[var(--radius-md)] border border-critical/30 bg-critical/10 px-4 py-3 text-sm text-critical">
            {assessQ.error instanceof Error ? assessQ.error.message : "Could not score that ZIP."}
          </p>
        ) : null}

        {!zip && (
          <section className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="rounded-[var(--radius-lg)] border border-border bg-bg-elevated p-5 sm:p-7">
              <p className="text-[11px] uppercase tracking-[0.18em] text-muted">How it works</p>
              <h1 className="mt-2 font-display text-3xl leading-tight sm:text-4xl">
                A daily score for any U.S. ZIP, across {HAZARD_COUNT} hazards.
              </h1>
              <p className="mt-4 max-w-xl text-sm text-muted">
                Vigil reads National Weather Service, Storm Prediction Center reports, USGS
                earthquakes and volcanoes, NIFC wildfire locations, county FEMA declarations and
                drought, NOAA space weather and hurricanes, tsunami.gov, CISA, NASA EONET, GDACS,
                and CDC outbreak notices. Every hazard is labeled with what its number rests on
                today: a live local feed, county/ZIP data, a statewide background index, or a
                national feed or seasonal baseline. ZIP scores and World Monitor are free.
                Connect your X account to scan police, fire, OEM, and official posts from the last
                ~12 hours.
              </p>
              <p className="mt-4 text-sm text-muted">
                World Monitor tracks cyclones, quakes, eruptions, space weather, and infrastructure
                cyber that still affect households even when they are not local to the ZIP.
              </p>
            </div>
            <WorldPanel
              data={worldQ.data ?? null}
              error={worldQ.isError}
              xScan={worldX}
              xBusy={worldXM.isPending}
              onScanX={() => setXScope("world")}
            />
          </section>
        )}

        {zip && assessQ.isFetching && !data ? (
          <div className="mt-10 space-y-4" aria-hidden="true">
            <div className="h-40 motion-safe:animate-pulse rounded-[var(--radius-lg)] bg-bg-elevated" />
            <div className="h-64 motion-safe:animate-pulse rounded-[var(--radius-lg)] bg-bg-elevated" />
          </div>
        ) : null}

        {data ? (
          <>
            <section className="mt-8 grid items-center gap-6 border-b border-border pb-8 lg:grid-cols-[auto_1fr]">
              <ScoreDial
                score={data.composite.score}
                level={data.composite.level}
                label={data.composite.label}
                confidence={data.composite.confidence}
                background={data.composite.background}
                basisCounts={data.composite.basisCounts}
              />
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.18em] text-subtle">
                  {data.place.zip}
                </p>
                <h1 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">
                  {data.place.city}, {data.place.stateAbbr}
                </h1>
                <p className="mt-3 max-w-2xl text-sm text-muted">{data.composite.summary}</p>
                {data.composite.warnings.length ? (
                  <div
                    role="alert"
                    className="mt-3 max-w-2xl rounded-[var(--radius-md)] border border-elevated/40 bg-elevated/10 px-3 py-2 text-xs text-elevated"
                  >
                    <p className="font-medium uppercase tracking-[0.14em]">
                      {data.composite.confidence === "low" ? "Low confidence" : "Reduced confidence"}
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {data.composite.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <div className="mt-5 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => setXScope("zip")}>
                    <Radio aria-hidden="true" />
                    Live X
                  </Button>
                  {zipX ? <XBadge scan={zipX} /> : <Badge tone="mute">Connect X</Badge>}
                </div>
              </div>
            </section>

            <WeekStrip
              days={data.week}
              forecastDown={data.sources.some((s) => s.id === "nws-fc" && s.state === "failed")}
            />

            <GeoField place={data.place} marks={data.field} air={data.air} />

            {data.alerts.length > 0 ? (
              <section
                aria-labelledby="nws-products"
                className="mt-6 overflow-hidden rounded-[var(--radius-md)] border border-elevated/30 bg-elevated/10"
              >
                <h2 id="nws-products" className="px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-elevated">
                  Active NWS products
                </h2>
                <ul className="divide-y divide-border">
                  {data.alerts.slice(0, 6).map((a) => (
                    <li key={a.id} className="px-4 py-3">
                      <p className="text-sm font-medium">{a.event}</p>
                      <p className="mt-1 text-xs text-muted">{a.headline}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <div className="mt-6 flex gap-1.5 overflow-x-auto pb-1">
              {data.domains.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setDomain(d.id);
                    setTab("catalog");
                  }}
                  aria-label={`${d.label}: ${d.score} of 100, ${d.level}. Show in catalog.`}
                  className="min-w-[4.5rem] shrink-0 rounded-[var(--radius-sm)] border border-border bg-bg-elevated px-2 py-2 text-center"
                >
                  <div className={`font-mono text-sm tabular-nums ${toneClass(d.level)}`}>
                    {d.score}
                  </div>
                  <div className="mt-0.5 text-[10px] text-subtle">{d.label}</div>
                </button>
              ))}
            </div>

            <div
              role="tablist"
              aria-label="Risk views"
              className="mt-8 flex gap-1 overflow-x-auto border-b border-border"
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                const i = TABS.findIndex(([id]) => id === tab);
                const next = TABS[(i + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
                if (!next) return;
                e.preventDefault();
                setTab(next[0]);
                document.getElementById(`tab-${next[0]}`)?.focus();
              }}
            >
              {TABS.map(([id, label]) => (
                <button
                  key={id}
                  id={`tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  aria-controls={`panel-${id}`}
                  tabIndex={tab === id ? 0 : -1}
                  onClick={() => setTab(id)}
                  className={`h-11 shrink-0 px-3 text-sm ${
                    tab === id ? "border-b-2 border-fg text-fg" : "text-muted hover:text-fg"
                  }`}
                >
                  {id === "elevated" ? `${label} (${elevated.length})` : label}
                </button>
              ))}
            </div>

            {tab === "elevated" ? (
              <div className="mt-2" role="tabpanel" id="panel-elevated" aria-labelledby="tab-elevated">
                <RiskList risks={elevated} onSelect={selectRisk} />
              </div>
            ) : null}

            {tab === "catalog" ? (
              <div className="mt-4" role="tabpanel" id="panel-catalog" aria-labelledby="tab-catalog">
                <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Filter by domain">
                  <button
                    type="button"
                    aria-pressed={domain === "all"}
                    onClick={() => setDomain("all")}
                    className={`h-9 shrink-0 rounded-full px-3 text-xs ${
                      domain === "all" ? "bg-accent text-accent-fg" : "border border-border text-muted"
                    }`}
                  >
                    All {data.risks.length}
                  </button>
                  {DOMAINS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={domain === d.id}
                      onClick={() => setDomain(d.id)}
                      className={`h-9 shrink-0 rounded-full px-3 text-xs ${
                        domain === d.id ? "bg-accent text-accent-fg" : "border border-border text-muted"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <RiskList risks={catalog} onSelect={selectRisk} />
              </div>
            ) : null}

            {tab === "world" ? (
              <div className="mt-5" role="tabpanel" id="panel-world" aria-labelledby="tab-world">
                <WorldPanel
                  data={worldQ.data ?? null}
                  error={worldQ.isError}
                  xScan={worldX}
                  xBusy={worldXM.isPending}
                  onScanX={() => setXScope("world")}
                />
              </div>
            ) : null}

            {tab === "sources" ? (
              <section className="mt-5" role="tabpanel" id="panel-sources" aria-labelledby="tab-sources">
                <p className="max-w-2xl text-sm text-muted">
                  Scores mix live public feeds with climatology, including SPC storm reports and
                  Day 1–3 convective outlooks, NIFC wildfire locations, USGS volcanoes, GDACS,
                  tsunami.gov, and CDC outbreak notices.
                  ZIP scores and World Monitor are free. Connect your X account to scan police, fire,
                  OEM, and weather-office posts from the last ~12 hours. This is not an official
                  warning product — if NWS or local officials issue an order, follow that, not this
                  dashboard.
                </p>
                <dl className="mt-4 grid max-w-2xl gap-2 text-xs text-muted sm:grid-cols-2">
                  {(["live", "local", "state", "national"] as const).map((b) => (
                    <div key={b} className="flex items-start gap-2">
                      <dt className="shrink-0">
                        <span className="sr-only">{BASIS_LABEL[b].short}</span>
                        <span aria-hidden="true" className="font-mono uppercase text-fg">
                          {BASIS_LABEL[b].short}
                        </span>
                      </dt>
                      <dd>
                        {b === "live"
                          ? "A real-time local feed moved today's number (NWS alerts or forecast, SPC, USGS, AQI, NIFC, IPAWS)."
                          : b === "local"
                            ? "County or ZIP data drives it (county drought and FEMA declarations, distance to plants and airports)."
                            : b === "state"
                              ? "A statewide background index (climatology, FBI UCR crime, rail density). Not specific to this ZIP."
                              : "A national feed (space weather, CISA, CDC, world events) or a seasonal baseline."}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 max-w-2xl text-xs text-subtle">
                  Responses are cached for 2–15 minutes per feed (longer for slow-moving data). If a feed
                  fails, the last good copy is shown for up to 6 hours and marked stale; key feeds that are
                  down lower the confidence of the composite score.
                </p>
                <ul className="mt-4 divide-y divide-border" aria-label="Feed status">
                  {data.sources.map((s) => (
                    <li key={s.id} className="flex items-start justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm">
                          {s.label}
                          {s.key ? <span className="ml-2 text-[10px] uppercase tracking-wide text-subtle">key feed</span> : null}
                        </p>
                        {s.state === "stale" ? (
                          <p className="text-xs text-watch">
                            Upstream failed; showing a copy from {Math.max(1, Math.round((s.staleSec ?? 0) / 60))} min ago.
                          </p>
                        ) : null}
                        {s.note ? <p className="text-xs text-subtle">{s.note}</p> : null}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs tabular-nums text-subtle">{s.ms}ms</span>
                        <Badge tone={SOURCE_BADGE[s.state].tone}>{SOURCE_BADGE[s.state].text}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        ) : null}
      </div>

      <footer className="mx-auto max-w-6xl px-4 pb-6 text-[11px] leading-relaxed text-subtle sm:px-6">
        Data: NOAA/NWS, SPC, NHC, SWPC and tsunami.gov; USGS; NIFC; CISA; NASA EONET; CDC; U.S. Census.
        FEMA data via the OpenFEMA API (not endorsed by FEMA). Drought: U.S. Drought Monitor (NDMC, USDA,
        NOAA). Air quality by Open-Meteo.com (CC BY 4.0). GDACS © European Union. Geocoding:
        Zippopotam.us (GeoNames) and © OpenStreetMap contributors. Not an official warning product.
      </footer>

      <AdBanner placement="bottom" />

      <RiskDetail risk={selected} onClose={closeRisk} />
      <XConnectOverlay
        open={xScope !== null}
        scope={xScope ?? "world"}
        place={data ? { city: data.place.city, zip: data.place.zip } : undefined}
        scan={xScope === "zip" ? zipX : worldX}
        busy={xScope === "zip" ? zipXM.isPending : worldXM.isPending}
        onClose={() => setXScope(null)}
        onScan={() => {
          if (xScope === "zip") zipXM.mutate();
          else worldXM.mutate();
        }}
      />
    </main>
  );
}
