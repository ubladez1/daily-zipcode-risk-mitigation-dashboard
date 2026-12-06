import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { installFetch, type FakeFetch, type Route } from "./fixtures/fake-fetch.ts";
import { resetHttpCache } from "./http.server.ts";
import { gatherLive, gatherWorld, geocodeZip } from "./live.server.ts";
import { buildAssessment, weekFromLive } from "./score.server.ts";
import { HAZARD_COUNT, type Assessment } from "./types.ts";

// 2:00 PM CST, Sunday Dec 6 2026 — the fixtures' "This Afternoon".
const NOW = Date.parse("2026-12-06T20:00:00Z");

let fake: FakeFetch | undefined;
beforeEach(() => resetHttpCache());
afterEach(() => {
  fake?.restore();
  fake = undefined;
});

async function assess(overrides: [string, Route][] = [], now = NOW): Promise<Assessment> {
  fake = installFetch(overrides);
  const place = await geocodeZip("73013");
  const [live, world] = await Promise.all([gatherLive(place), gatherWorld()]);
  return buildAssessment(place, live, world, now);
}
const risk = (a: Assessment, id: string) => {
  const r = a.risks.find((x) => x.id === id);
  assert.ok(r, `risk ${id}`);
  return r;
};

describe("storm day in Edmond, OK (all feeds up)", () => {
  it("scores the tornado warning as live and critical", async () => {
    const a = await assess();
    const t = risk(a, "tornado");
    assert.ok(t.score >= 90, `tornado ${t.score}`);
    assert.equal(t.level, "critical");
    assert.equal(t.basis, "live");
    assert.equal(t.degraded, undefined);
  });

  it("floors the composite for a tornado warning and keeps full confidence", async () => {
    const a = await assess();
    assert.ok(a.composite.score >= 72, `composite ${a.composite.score}`);
    assert.equal(a.composite.confidence, "full");
    assert.deepEqual(a.composite.warnings, []);
    assert.match(a.composite.summary, / at \d+\. 2 active NWS alerts/);
    assert.ok(a.composite.background < a.composite.score, "live feeds lift the score above the calm-day background");
  });

  it("labels each hazard with what actually moved it", async () => {
    const a = await assess();
    assert.equal(risk(a, "crime").basis, "state");
    assert.equal(risk(a, "drought").basis, "local", "county USDM drives drought");
    assert.equal(risk(a, "cyber-attack").basis, "national");
    assert.equal(risk(a, "thunderstorm").basis, "live");
    const counts = a.composite.basisCounts;
    assert.equal(counts.live + counts.national + counts.local + counts.state, HAZARD_COUNT);
    assert.equal(a.risks.length, HAZARD_COUNT);
  });

  it("states drought at county scope in the explanation", async () => {
    const a = await assess();
    assert.match(risk(a, "drought").why, /46% of Oklahoma County in severe drought/);
  });

  it("pins the season to the assessment clock", async () => {
    const a = await assess();
    assert.equal(a.generatedAt, "2026-12-06T20:00:00.000Z");
  });
});

describe("7-day strip (NWS 7-day + SPC Days 1–3)", () => {
  it("has seven local days, today first, with SPC Day 1 overriding", async () => {
    const { week } = await assess();
    assert.equal(week.length, 7);
    assert.deepEqual(
      week.map((d) => d.date),
      ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"],
    );
    assert.equal(week[0]?.label, "Today");
    assert.equal(week[1]?.label, "Mon");
    assert.equal(week[0]?.spc, "MDT");
    assert.equal(week[0]?.tag, "Moderate");
    assert.equal(week[0]?.tagSource, "SPC");
    assert.equal(week[0]?.high, 71);
    assert.equal(week[0]?.low, 44);
  });

  it("keeps the NWS tag when it beats a weaker SPC day, and never uses SPC past Day 3", async () => {
    const { week } = await assess();
    assert.equal(week[1]?.spc, "MRGL");
    assert.equal(week[1]?.tag, "Storms");
    assert.equal(week[1]?.tagSource, "NWS");
    assert.equal(week[2]?.spc, undefined);
    for (const d of week.slice(3)) assert.equal(d.spc, undefined);
    assert.equal(week[5]?.tag, "Snow");
  });

  it("maps SPC days by date, not by position, when today's periods are gone", () => {
    const outlook = Array.from({ length: 12 }, (_, i) => ({
      name: `p${i}`,
      forecast: "Sunny",
      temp: 50,
      isDaytime: i % 2 === 0,
      start: `2026-12-${String(7 + Math.floor(i / 2)).padStart(2, "0")}T${i % 2 ? "18" : "06"}:00:00-06:00`,
    }));
    const week = weekFromLive(
      {
        outlook,
        spcOutlook: [
          { day: 1, label: "HIGH" },
          { day: 2, label: "ENH" },
        ],
      },
      Date.parse("2026-12-07T04:00:00Z"), // 10 PM CST Dec 6: Day 1 is the 6th, which has no periods left
    );
    assert.equal(week[0]?.date, "2026-12-07");
    assert.equal(week[0]?.spc, "ENH");
    assert.equal(week[0]?.tag, "Enhanced");
    assert.ok(week.every((d) => d.spc !== "HIGH"));
  });

  it("drops periods from days already past", () => {
    const outlook = [
      { name: "old", forecast: "Blizzard", temp: 10, isDaytime: true, start: "2026-12-05T06:00:00-06:00" },
      { name: "now", forecast: "Sunny", temp: 40, isDaytime: true, start: "2026-12-06T06:00:00-06:00" },
    ];
    const week = weekFromLive({ outlook, spcOutlook: [] }, NOW);
    assert.deepEqual(
      week.map((d) => [d.date, d.tag]),
      [["2026-12-06", "Fair"]],
    );
  });

  it("is empty (not invented) when the forecast feed is down", async () => {
    const a = await assess([["api.weather.gov/gridpoints/", 500]]);
    assert.deepEqual(a.week, []);
  });
});

describe("feed failures down-weight confidence instead of faking a calm score", () => {
  it("NWS alerts down → low confidence, a warning, and 'at least' wording", async () => {
    const a = await assess([["api.weather.gov/alerts/active?point=", 503]]);
    assert.equal(a.composite.confidence, "low");
    assert.match(a.composite.warnings[0] ?? "", /NWS active alerts did not load/);
    assert.match(a.composite.summary, /at least \d+/);
    assert.match(a.composite.summary, /treat this as a floor/);
    const t = risk(a, "tornado");
    assert.ok(t.degraded?.some((d) => d.label === "NWS active alerts" && d.state === "failed"));
  });

  it("one non-alert key feed down → reduced confidence, flagged on the hazards that read it", async () => {
    const a = await assess([["air-quality-api.open-meteo.com", "throw"]]);
    assert.equal(a.composite.confidence, "reduced");
    assert.equal(a.composite.warnings.length, 1);
    assert.ok(risk(a, "air-pollution").degraded?.some((d) => d.label === "Open-Meteo air quality"));
    assert.equal(risk(a, "crime").degraded, undefined);
  });

  it("two key feeds down → low confidence", async () => {
    const a = await assess([
      ["air-quality-api.open-meteo.com", 500],
      ["earthquake.usgs.gov/fdsnws", 500],
    ]);
    assert.equal(a.composite.confidence, "low");
    assert.equal(a.composite.warnings.length, 2);
  });

  it("a non-key feed down leaves confidence full", async () => {
    const a = await assess([["gdacs.org", 500]]);
    assert.equal(a.composite.confidence, "full");
    assert.equal(a.sources.find((s) => s.id === "gdacs")?.state, "failed");
  });
});
