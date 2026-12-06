import { afterEach, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { installFetch, type FakeFetch, type Route } from "./fixtures/fake-fetch.ts";
import { ageHttpCache, HOUR, resetHttpCache } from "./http.server.ts";
import { gatherLive, gatherWorld, geocodeZip, ZipNotFoundError } from "./live.server.ts";

let fake: FakeFetch | undefined;
function use(overrides: [string, Route][] = [], delayMs?: number) {
  fake?.restore();
  fake = installFetch(overrides, delayMs);
  return fake;
}
beforeEach(() => resetHttpCache());
afterEach(() => {
  fake?.restore();
  fake = undefined;
});

const stateOf = (sources: { id: string; state: string }[], id: string) => sources.find((s) => s.id === id)?.state;

describe("geocodeZip", () => {
  it("uses Zippopotam when it answers", async () => {
    use();
    const p = await geocodeZip("73013");
    assert.equal(p.geocoder, "zippopotam");
    assert.equal(p.city, "Edmond");
  });
  it("falls back to Nominatim when Zippopotam is down", async () => {
    use([["api.zippopotam.us", 503]]);
    const p = await geocodeZip("73013");
    assert.equal(p.geocoder, "nominatim");
    assert.equal(p.stateAbbr, "OK");
  });
  it("reports an unknown ZIP as not found", async () => {
    use([
      ["api.zippopotam.us", 404],
      ["nominatim.openstreetmap.org", "nws-alerts-empty.json"],
    ]);
    await assert.rejects(geocodeZip("00000"), ZipNotFoundError);
  });
  it("says the lookup is down (not 'not found') when both geocoders fail", async () => {
    use([
      ["api.zippopotam.us", "throw"],
      ["nominatim.openstreetmap.org", 500],
    ]);
    await assert.rejects(geocodeZip("73013"), (err: Error) => {
      assert.ok(!(err instanceof ZipNotFoundError));
      assert.match(err.message, /right now/);
      return true;
    });
  });
});

describe("gatherLive", () => {
  it("assembles the storm-day bundle at county resolution", async () => {
    use();
    const place = await geocodeZip("73013");
    const live = await gatherLive(place);
    assert.equal(place.countyFips, "40109");
    assert.equal(place.county, "Oklahoma County");
    assert.deepEqual(live.nwsEvents, ["Tornado Warning", "Severe Thunderstorm Watch"]);
    assert.equal(live.outlook.length, 14);
    assert.equal(live.tempF, 71);
    assert.deepEqual(live.spcOutlook, [
      { day: 1, label: "MDT" },
      { day: 2, label: "MRGL" },
    ]);
    assert.equal(live.droughtPct, 45.5);
    assert.equal(live.droughtScope, "county");
    assert.equal(live.femaScope, "county");
    assert.equal(live.fema.length, 2);
    assert.equal(live.aqi, 62);
    assert.equal(live.stormReports.length, 3);
    assert.equal(live.fires.length, 1);
    assert.equal(live.quakes.length, 1);
    assert.ok(live.sources.every((s) => s.state === "live"), JSON.stringify(live.sources));
    assert.ok(live.sources.find((s) => s.id === "nws")?.key);
  });

  it("FEMA query is filtered by county FIPS", async () => {
    const f = use();
    await gatherLive(await geocodeZip("73013"));
    const url = decodeURIComponent(f.calls.find((u) => u.includes("fema.gov")) ?? "");
    assert.match(url, /fipsStateCode eq '40' and \(fipsCountyCode eq '109' or fipsCountyCode eq '000'\)/);
  });

  it("drought falls back to the state map (by state FIPS) when the county call fails", async () => {
    const f = use([["CountyStatistics", 500]]);
    const live = await gatherLive(await geocodeZip("73013"));
    assert.equal(live.droughtPct, 22);
    assert.equal(live.droughtScope, "state");
    assert.ok(f.calls.some((u) => u.includes("StateStatistics") && u.includes("aoi=40&")));
  });

  it("a failed forecast is its own visible source, not silently swallowed", async () => {
    use([["api.weather.gov/gridpoints/", 500]]);
    const live = await gatherLive(await geocodeZip("73013"));
    assert.equal(stateOf(live.sources, "nws-fc"), "failed");
    assert.equal(stateOf(live.sources, "nws"), "live");
    assert.equal(live.outlook.length, 0);
  });

  it("serves the second request from cache", async () => {
    const f = use();
    const place = await geocodeZip("73013");
    await gatherLive(place);
    const before = f.calls.length;
    const again = await gatherLive(place);
    assert.equal(f.calls.length, before, "no new upstream calls inside the TTL");
    assert.ok(again.sources.every((s) => s.state === "cached"));
  });

  it("marks a source stale when the upstream fails after the TTL but a last-good copy exists", async () => {
    const f = use();
    const place = await geocodeZip("73013");
    await gatherLive(place);
    ageHttpCache(HOUR);
    f.override([["api.weather.gov/alerts/active?point=", 503]]);
    const live = await gatherLive(place);
    const nws = live.sources.find((s) => s.id === "nws");
    assert.equal(nws?.state, "stale");
    assert.ok((nws?.staleSec ?? 0) >= 3600);
    assert.equal(live.alerts.length, 2, "last-good alerts are still shown");
  });

  it("fails (no stale copy) once the last-good copy is too old", async () => {
    const f = use();
    const place = await geocodeZip("73013");
    await gatherLive(place);
    ageHttpCache(7 * HOUR);
    f.override([["api.weather.gov/alerts/active?point=", 503]]);
    const live = await gatherLive(place);
    assert.equal(stateOf(live.sources, "nws"), "failed");
    assert.deepEqual(live.alerts, []);
  });

  it("never has more than 8 upstream requests in flight", async () => {
    const f = use([], 15);
    const place = await geocodeZip("73013");
    await Promise.all([gatherLive(place), gatherWorld()]);
    assert.ok(f.maxInFlight <= 8, `max in flight ${f.maxInFlight}`);
    assert.ok(f.maxInFlight >= 4, "requests still run in parallel");
  });
});

describe("gatherWorld", () => {
  it("merges world feeds and reports each source", async () => {
    use();
    const w = await gatherWorld();
    assert.equal(w.space.g, 1);
    assert.equal(w.space.kp, 4);
    assert.equal(w.kevRecent > 0, true);
    assert.equal(w.nwsCount, 312);
    assert.ok(w.events.some((e) => e.source === "GDACS"));
    assert.ok(w.events.some((e) => e.source === "NWS tsunami.gov"));
    assert.ok(w.events.some((e) => e.id === "cisa-kev"));
    assert.equal(w.sources.length, 11);
    assert.ok(w.sources.every((s) => s.ok));
  });
  it("one tsunami feed down still yields the other; both down is a failure", async () => {
    use([["PHEBAtom.xml", 500]]);
    let w = await gatherWorld();
    assert.equal(stateOf(w.sources, "tsunami"), "live");
    resetHttpCache();
    use([
      ["PHEBAtom.xml", 500],
      ["PAAQAtom.xml", "throw"],
    ]);
    w = await gatherWorld();
    assert.equal(stateOf(w.sources, "tsunami"), "failed");
  });
});
