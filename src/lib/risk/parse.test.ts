import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fixture, fixtureJson } from "./fixtures/fake-fetch.ts";
import {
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
  windFrom,
} from "./parse.ts";

const EDMOND = { lat: 35.6215, lon: -97.4733 };

describe("geocoders", () => {
  it("Zippopotam resolves a ZIP with state FIPS", () => {
    const p = parseZippopotam(fixtureJson("zippopotam-73013.json"), "73013");
    assert.equal(p?.city, "Edmond");
    assert.equal(p?.stateAbbr, "OK");
    assert.equal(p?.stateFips, "40");
    assert.equal(p?.geocoder, "zippopotam");
    assert.ok(Math.abs((p?.lat ?? 0) - 35.62) < 0.01);
  });
  it("Zippopotam with no places is a miss, not a crash", () => {
    assert.equal(parseZippopotam({}, "00000"), null);
    assert.equal(parseZippopotam({ places: [] }, "00000"), null);
  });
  it("Nominatim fallback reads city, county, and the ISO state code", () => {
    const p = parseNominatim(fixtureJson("nominatim-73013.json"), "73013");
    assert.equal(p?.stateAbbr, "OK");
    assert.equal(p?.county, "Oklahoma County");
    assert.equal(p?.geocoder, "nominatim");
  });
  it("Nominatim ignores non-US or other-postcode rows", () => {
    assert.equal(parseNominatim([{ lat: "1", lon: "2", address: { country_code: "ca", postcode: "73013" } }], "73013"), null);
    assert.equal(parseNominatim("nope", "73013"), null);
  });
  it("Census geocoder gives the 5-digit county FIPS", () => {
    assert.deepEqual(parseCensusCounty(fixtureJson("census-county-73013.json")), {
      countyFips: "40109",
      county: "Oklahoma County",
      stateFips: "40",
    });
    assert.equal(parseCensusCounty({ result: { geographies: { Counties: [] } } }), null);
  });
  it("ACS ZCTA population", () => {
    assert.equal(parseAcsPopulation([["B01003_001E", "zip code tabulation area"], ["58210", "73013"]]), 58210);
    assert.equal(parseAcsPopulation([]), undefined);
  });
});

describe("NWS", () => {
  it("alerts keep event, severity, and fall back to the description", () => {
    const a = parseNwsAlerts(fixtureJson("nws-alerts-storm.json"));
    assert.equal(a.length, 2);
    assert.equal(a[0]?.event, "Tornado Warning");
    assert.equal(a[0]?.severity, "Extreme");
    assert.match(a[1]?.instruction ?? "", /Severe Thunderstorm Watch 612/);
    assert.equal(a[1]?.ends, undefined);
  });
  it("alerts cap at 12 and tolerate junk", () => {
    const many = { features: Array.from({ length: 20 }, () => ({ properties: { event: "Wind Advisory" } })) };
    assert.equal(parseNwsAlerts(many).length, 12);
    assert.deepEqual(parseNwsAlerts(null), []);
  });
  it("point lookup yields the forecast URL and county zone", () => {
    assert.deepEqual(parseNwsPoint(fixtureJson("nws-points-73013.json")), {
      forecast: "https://api.weather.gov/gridpoints/OUN/97,99/forecast",
      county: "OKC109",
    });
  });
  it("7-day forecast keeps 14 periods with parsed wind", () => {
    const f = parseNwsForecast(fixtureJson("nws-forecast-73013.json"));
    assert.equal(f.length, 14);
    assert.equal(f[0]?.forecast, "Severe Thunderstorms");
    assert.equal(f[0]?.windMph, 25);
    assert.equal(f[1]?.isDaytime, false);
  });
  it("windFrom takes the top of a range", () => {
    assert.equal(windFrom("15 to 25 mph"), 25);
    assert.equal(windFrom("Calm"), undefined);
  });
  it("civil alerts drop anything beyond 400 km", () => {
    assert.deepEqual(parseCivilAlerts(fixtureJson("nws-civil-empty.json"), EDMOND), []);
    const near = {
      features: [
        {
          id: "x",
          geometry: { type: "Point", coordinates: [-97.5, 35.6] },
          properties: { event: "Law Enforcement Warning", headline: "Police activity" },
        },
        { id: "y", geometry: { type: "Point", coordinates: [-97.5, 35.6] }, properties: { event: "Flood Warning" } },
      ],
    };
    const out = parseCivilAlerts(near, EDMOND);
    assert.equal(out.length, 1);
    assert.equal(out[0]?.event, "Law Enforcement Warning");
  });
});

describe("SPC", () => {
  it("outlook returns the highest category containing the point", () => {
    assert.equal(parseSpcOutlook(fixtureJson("spc-day1.json"), EDMOND), "MDT");
    assert.equal(parseSpcOutlook(fixtureJson("spc-day2.json"), EDMOND), "MRGL");
    assert.equal(parseSpcOutlook(fixtureJson("spc-day3.json"), EDMOND), null);
  });
  it("outlook ignores a HIGH polygon elsewhere", () => {
    assert.equal(parseSpcOutlook(fixtureJson("spc-day1.json"), { lat: 47, lon: -120 }), null);
  });
  it("storm reports split into tornado/wind/hail sections, nearest first, within 250 km", () => {
    const r = parseSpcReports(fixture("spc-reports-today.csv"), EDMOND);
    assert.deepEqual(
      r.map((x) => x.kind),
      ["wind", "tornado", "hail"],
    );
    assert.ok(r.every((x) => x.km < 250));
    assert.equal(r.find((x) => x.kind === "tornado")?.where, "2 NW Arcadia, OK");
  });
});

describe("other local feeds", () => {
  it("air quality", () => {
    assert.deepEqual(parseAirQuality(fixtureJson("aqi-73013.json")), { aqi: 62, pm25: 17.4 });
    assert.deepEqual(parseAirQuality({}), { aqi: undefined, pm25: undefined });
  });
  it("quakes drop rows without coordinates", () => {
    const q = parseQuakes(fixtureJson("usgs-near-73013.json"), EDMOND);
    assert.equal(q.length, 1);
    assert.equal(q[0]?.mag, 3.2);
    assert.ok((q[0]?.km ?? 0) > 20 && (q[0]?.km ?? 0) < 60);
  });
  it("FEMA counts each disaster once", () => {
    const f = parseFema(fixtureJson("fema-county-40109.json"));
    assert.equal(f.length, 2);
    assert.equal(f[0]?.type, "Severe Storm");
    assert.equal(f[1]?.date, "2026-04-10");
  });
  it("USDM uses the newest map and the cumulative D2 column", () => {
    assert.equal(parseUsdm(fixtureJson("usdm-county-40109.json")), 45.5);
    assert.equal(parseUsdm(fixtureJson("usdm-state-40.json")), 22);
    assert.equal(parseUsdm([{ MapDate: "20261201", D2: "12.5" }]), 12.5);
    assert.equal(parseUsdm([]), undefined);
  });
  it("NIFC near fires skip rows without coordinates", () => {
    const f = parseNifcNear(fixtureJson("nifc-near-73013.json"), EDMOND);
    assert.equal(f.length, 1);
    assert.equal(f[0]?.state, "OK");
    assert.equal(f[0]?.contained, 40);
  });
});

describe("world feeds", () => {
  it("EONET", () => {
    const e = parseEonet(fixtureJson("eonet.json"));
    assert.equal(e.length, 2);
    assert.equal(e[0]?.severity, 48);
    assert.equal(e[1]?.severity, 70);
    assert.equal(e[0]?.lat, 36.8);
  });
  it("USGS significant quakes", () => {
    const q = parseSignificantQuakes(fixtureJson("usgs-significant.json"));
    assert.equal(q[0]?.severity, 95);
    assert.equal(q[0]?.source, "USGS");
  });
  it("NHC: none, and one hurricane with hemispheres applied", () => {
    assert.deepEqual(parseNhc(fixtureJson("nhc-none.json")), []);
    const s = parseNhc(fixtureJson("nhc-one.json"))[0];
    assert.equal(s?.title, "Hurricane Oscar");
    assert.equal(s?.lat, 24.1);
    assert.equal(s?.lon, -76.2);
  });
  it("SWPC scales and Kp", () => {
    assert.deepEqual(parseSwpcScales(fixtureJson("swpc-scales.json")), { r: 0, s: 0, g: 1 });
    assert.equal(parseKp(fixtureJson("swpc-kp.json")), 4);
    assert.equal(parseKp([]), 0);
  });
  it("CISA KEV counts the last 14 days", () => {
    assert.deepEqual(parseKev(fixtureJson("cisa-kev.json"), Date.parse("2026-12-06T20:00:00Z")), {
      kevCount: 1500,
      kevRecent: 3,
    });
  });
  it("GDACS keeps orange/red only", () => {
    const g = parseGdacs(fixtureJson("gdacs.json"));
    assert.deepEqual(
      g.map((x) => [x.category, x.severity]),
      [
        ["Tropical cyclone", 82],
        ["Flood", 64],
      ],
    );
    assert.equal(g[1]?.title, "Flood in Kenya");
  });
  it("tsunami.gov keeps advisories and drops no-threat statements", () => {
    const t = parseTsunamiAtom(fixture("tsunami-paaq.xml"));
    assert.equal(t.length, 1);
    assert.equal(t[0]?.title, "Tsunami Advisory for Amukta Pass & the Aleutians");
    assert.equal(t[0]?.severity, 74);
    assert.equal(t[0]?.where, "Alaska / Pacific");
    assert.deepEqual(parseTsunamiAtom(fixture("tsunami-pheb.xml")), []);
  });
  it("CDC keeps outbreak notices only", () => {
    const c = parseCdcRss(fixture("cdc.rss"));
    assert.equal(c.length, 1);
    assert.match(c[0]?.title ?? "", /Salmonella/);
    assert.equal(c[0]?.href, "https://www.cdc.gov/salmonella/outbreaks/cucumbers");
  });
  it("NIFC large fires", () => {
    const f = parseNifcLarge(fixtureJson("nifc-large.json"));
    assert.equal(f[0]?.title, "Big Pine · 54,000 acres");
    assert.equal(f[0]?.where, "Inyo, CA");
  });
  it("USGS volcanoes dedupe and join the catalog for coordinates", () => {
    const v = parseVolcanoes(fixtureJson("volcano-elevated.json"), fixtureJson("volcano-catalog.json"));
    assert.equal(v.length, 2);
    assert.equal(v[0]?.severity, 74);
    assert.equal(v[0]?.where, "Hawaii");
    assert.equal(v[0]?.lat, 19.421);
    assert.equal(v[1]?.where, "Alaska");
    assert.deepEqual(parseVolcanoes(null, null), []);
  });
});
