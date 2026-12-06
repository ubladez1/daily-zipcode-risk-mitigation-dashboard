import { bearingDeg, clamp, formatKm, haversineKm } from "../utils.ts";
import { AIRPORTS, PLANTS, profileFor, type StateProfile } from "./baselines.server.ts";
import { DOMAIN_WEIGHT, RISKS } from "./catalog.server.ts";
import { gatherLive, gatherWorld, geocodeZip, type LiveBundle, type WorldPack } from "./live.server.ts";
import { aqiBand } from "./tone.ts";
import {
  DOMAINS,
  levelFor,
  type Assessment,
  type Basis,
  type Confidence,
  type DomainId,
  type FieldMark,
  type LevelId,
  type Place,
  type RiskScore,
  type SourceState,
  type SourceStatus,
  type WeekDay,
  type WorldEvent,
  type WorldMonitor,
} from "./types.ts";

type Ctx = {
  live: LiveBundle;
  p: StateProfile;
  plantKm: number;
  airportKm: number;
  world: WorldEvent[];
  out: { max: number; min: number; text: string };
};

// Seasonal factors. Set per assessment (from its clock) so a long-lived server
// doesn't keep the month it booted in, and tests can pin the season.
let MONTH = new Date().getUTCMonth();
let winterBoost = 0;
let heatBoost = 0;
let fluBoost = 0;
function setSeason(month: number) {
	MONTH = month;
	winterBoost = MONTH === 11 || MONTH <= 2 ? 1 : MONTH === 10 || MONTH === 3 ? .5 : 0;
	heatBoost = MONTH >= 5 && MONTH <= 8 ? 1 : MONTH === 4 || MONTH === 9 ? .45 : 0;
	fluBoost = MONTH === 11 || MONTH <= 2 ? 1 : MONTH === 10 || MONTH === 3 ? .6 : .25;
}
setSeason(MONTH);
function hasEvent(events: string[], ...needles: string[]) {
	return events.some((e) => needles.some((n) => e.toLowerCase().includes(n)));
}
function eventScore(events: string[], map: { keys: string[]; score: number }[]) {
	let best = 0;
	for (const row of map) if (hasEvent(events, ...row.keys)) best = Math.max(best, row.score);
	return best;
}
function nearestKm(place: { lat: number; lon: number }, list: { lat: number; lon: number }[]) {
	let best = Infinity;
	for (const p of list) best = Math.min(best, haversineKm(place, p));
	return best;
}
function outlookHeat(live: LiveBundle) {
	const temps = live.outlook.map((o) => o.temp);
	return {
		max: temps.length ? Math.max(...temps) : live.tempF ?? 70,
		min: temps.length ? Math.min(...temps) : live.tempF ?? 40,
		text: live.outlook.map((o) => o.forecast.toLowerCase()).join(" | ")
	};
}
function scoreOne(id: string, ctx: Ctx) {
	const { live, p, plantKm, airportKm, world, out } = ctx;
	const ev = live.nwsEvents;
	const pop = live.population ?? 2e4;
	const dense = pop > 4e4 ? 8 : pop > 15e3 ? 4 : 0;
	const aqi = live.aqi ?? 40;
	const drought = live.droughtPct ?? p.drought * .5;
	const fireNear = world.filter((w) => /wildfire/i.test(w.category) && (w.title.includes(live.place.state) || w.title.includes(live.place.stateAbbr))).length;
	const volcanoNear = world.some((w) => /volcano/i.test(w.category) && (w.title.includes(live.place.state) || p.volcano > 60));
	switch (id) {
		case "thunderstorm": {
			const liveS = eventScore(ev, [
				{
					keys: ["severe thunderstorm warning"],
					score: 86
				},
				{
					keys: ["severe thunderstorm watch"],
					score: 68
				},
				{
					keys: ["thunderstorm"],
					score: 52
				}
			]);
			const outlook = /thunder|storm/.test(out.text) ? 42 : 0;
			const cat1 = live.spcOutlook.find((s) => s.day === 1)?.label;
			const otlk = cat1 === "HIGH" ? 88 : cat1 === "MDT" ? 76 : cat1 === "ENH" ? 64 : cat1 === "SLGT" ? 48 : cat1 === "MRGL" ? 32 : 0;
			return {
				score: Math.max(liveS, otlk, p.tornado * .28 + outlook * .5, 8 + (MONTH >= 3 && MONTH <= 8 ? 10 : 0)),
				why: liveS ? "NWS has an active thunderstorm product for this point." : otlk ? `SPC Day 1 convective outlook: ${cat1}.` : `Climatology ${p.tornado}/100 for severe storms in ${live.place.state}. Outlook: ${live.outlook[0]?.forecast ?? "no period loaded"}.`,
				sources: ["NWS", "SPC"]
			};
		}
		case "tornado": {
			const liveS = eventScore(ev, [
				{
					keys: ["tornado warning"],
					score: 96
				},
				{
					keys: ["tornado watch"],
					score: 78
				},
				{
					keys: ["tornado"],
					score: 64
				}
			]);
			const near = live.stormReports.filter((r) => r.kind === "tornado");
			const spc = near[0] ? near[0].km < 40 ? 82 : near[0].km < 120 ? 64 : 42 : 0;
			const cat1 = live.spcOutlook.find((s) => s.day === 1)?.label;
			const otlk = cat1 === "HIGH" ? 90 : cat1 === "MDT" ? 78 : cat1 === "ENH" ? 62 : cat1 === "SLGT" ? 44 : 0;
			return {
				score: Math.max(liveS, spc, otlk, p.tornado * .55 + (MONTH >= 3 && MONTH <= 6 ? 12 : 0)),
				why: liveS ? "Active tornado product from NWS." : near[0] ? `SPC tornado report ${formatKm(near[0].km)} (${near[0].where}).` : otlk ? `SPC Day 1 ${cat1} risk covers this ZIP.` : `${live.place.state} tornado climatology index ${p.tornado}. Peak season is spring.`,
				sources: ["NWS", "SPC"]
			};
		}
		case "hurricane": {
			const liveS = eventScore(ev, [
				{
					keys: ["hurricane warning", "typhoon warning"],
					score: 95
				},
				{
					keys: ["hurricane watch", "storm surge"],
					score: 82
				},
				{
					keys: ["tropical storm", "hurricane"],
					score: 70
				}
			]);
			const nhc = live.storms.length ? 40 + live.storms.length * 12 : 0;
			return {
				score: Math.max(liveS, nhc * (p.hurricane / 100), p.hurricane * .42),
				why: live.storms.length ? `NHC is tracking ${live.storms.length} active tropical cyclone(s).` : `${live.place.state} tropical-cyclone climatology ${p.hurricane}.`,
				sources: ["NWS", "NOAA NHC"]
			};
		}
		case "blizzard": {
			const liveS = eventScore(ev, [
				{
					keys: ["blizzard warning"],
					score: 94
				},
				{
					keys: ["blizzard"],
					score: 78
				},
				{
					keys: ["winter storm warning"],
					score: 62
				}
			]);
			return {
				score: Math.max(liveS, p.winter * .4 * winterBoost + (out.min < 10 ? 20 : 0)),
				why: liveS ? "Winter/blizzard product is in effect." : `Winter climatology ${p.winter} with seasonal factor ${winterBoost ? "in season" : "off-peak"}.`,
				sources: ["NWS"]
			};
		}
		case "ice-storm": {
			const liveS = eventScore(ev, [
				{
					keys: ["ice storm warning"],
					score: 92
				},
				{
					keys: ["freezing rain", "ice storm"],
					score: 74
				},
				{
					keys: ["winter weather advisory"],
					score: 48
				}
			]);
			return {
				score: Math.max(liveS, p.winter * .35 * winterBoost),
				why: liveS ? "Icing product posted by NWS." : `Ice-storm residual tracks winter climatology in ${live.place.state}.`,
				sources: ["NWS"]
			};
		}
		case "extreme-cold": {
			const liveS = eventScore(ev, [
				{
					keys: ["extreme cold", "wind chill warning"],
					score: 88
				},
				{
					keys: [
						"wind chill",
						"freeze warning",
						"hard freeze"
					],
					score: 70
				},
				{
					keys: ["frost", "freeze"],
					score: 48
				}
			]);
			const temp = out.min < 0 ? 78 : out.min < 15 ? 58 : out.min < 28 ? 36 : p.winter * .35 * winterBoost;
			return {
				score: Math.max(liveS, temp),
				why: `Near-term low around ${Math.round(out.min)}°F. Winter index ${p.winter}.`,
				sources: ["NWS"]
			};
		}
		case "extreme-heat": {
			const liveS = eventScore(ev, [
				{
					keys: ["excessive heat warning"],
					score: 92
				},
				{
					keys: ["heat warning", "excessive heat"],
					score: 80
				},
				{
					keys: ["heat advisory"],
					score: 68
				}
			]);
			const temp = out.max >= 105 ? 84 : out.max >= 98 ? 70 : out.max >= 92 ? 52 : Math.min(p.heat * .28 * (.35 + heatBoost), 22 + Math.max(0, out.max - 78));
			return {
				score: Math.max(liveS, temp),
				why: `Forecast high near ${Math.round(out.max)}°F. Heat climatology ${p.heat}.`,
				sources: ["NWS"]
			};
		}
		case "extreme-wind": {
			const liveS = eventScore(ev, [
				{
					keys: ["high wind warning", "hurricane warning"],
					score: 88
				},
				{
					keys: ["high wind", "extreme wind"],
					score: 70
				},
				{
					keys: ["wind advisory"],
					score: 48
				}
			]);
			const wind = live.windMph ?? 0;
			const near = live.stormReports.filter((r) => r.kind === "wind");
			const spc = near[0] ? near[0].km < 50 ? 62 : 40 : 0;
			return {
				score: Math.max(liveS, spc, wind >= 40 ? 64 : wind >= 25 ? 40 : p.hurricane * .15 + p.tornado * .12),
				why: liveS ? "High-wind product in effect." : near[0] ? `SPC wind report ${formatKm(near[0].km)} (${near[0].where}).` : `Sustained wind near ${wind || "—"} mph on the current NWS period.`,
				sources: ["NWS", "SPC"]
			};
		}
		case "hail": {
			const liveS = eventScore(ev, [{
				keys: ["hail"],
				score: 80
			}, {
				keys: ["severe thunderstorm"],
				score: 48
			}]);
			const near = live.stormReports.filter((r) => r.kind === "hail");
			const spc = near[0] ? near[0].km < 50 ? 72 : 48 : 0;
			return {
				score: Math.max(liveS, spc, p.hail * .5 + (MONTH >= 4 && MONTH <= 7 ? 10 : 0)),
				why: near[0] ? `SPC hail report ${formatKm(near[0].km)} (${near[0].where}).` : `Hail climatology ${p.hail} for ${live.place.state}.`,
				sources: ["NWS", "SPC"]
			};
		}
		case "lightning": {
			const liveS = eventScore(ev, [{
				keys: ["severe thunderstorm"],
				score: 62
			}, {
				keys: ["thunderstorm"],
				score: 48
			}]);
			return {
				score: Math.max(liveS, /thunder/.test(out.text) ? 46 : p.tornado * .22 + (heatBoost ? 8 : 0)),
				why: /thunder/.test(out.text) ? "Thunder is in the local forecast." : "Lightning tracks convective climatology.",
				sources: ["NWS"]
			};
		}
		case "flood": {
			const liveS = eventScore(ev, [
				{
					keys: ["flash flood warning"],
					score: 92
				},
				{
					keys: ["flood warning"],
					score: 80
				},
				{
					keys: [
						"flood watch",
						"coastal flood",
						"flash flood"
					],
					score: 64
				},
				{
					keys: ["flood"],
					score: 50
				}
			]);
			const femaFlood = live.fema.filter((f) => /flood/i.test(f.type) || /flood/i.test(f.title)).length;
			return {
				score: Math.max(liveS, p.flood * .48 + femaFlood * 8),
				why: liveS ? "Flood product is active." : `Flood climatology ${p.flood}. FEMA flood declarations (12 mo, ${live.femaScope === "county" ? "county" : "state"}): ${femaFlood}.`,
				sources: ["NWS", "FEMA"]
			};
		}
		case "wildfire": {
			const liveS = eventScore(ev, [
				{
					keys: ["red flag"],
					score: 78
				},
				{
					keys: ["fire weather"],
					score: 64
				},
				{
					keys: ["wildfire"],
					score: 70
				}
			]);
			const open = live.fires.filter((f) => f.contained < 95);
			const fire = open[0];
			const boxed = live.fires.find((f) => f.contained >= 95);
			const nifc = fire ? fire.km < 25 ? 84 : fire.km < 80 ? 68 : fire.km < 200 ? 50 : 32 : 0;
			return {
				score: Math.max(liveS, nifc, p.wildfire * .5 + fireNear * 10 + drought * .15),
				why: fire
					? `${fire.name}: ${Math.round(fire.acres).toLocaleString()} acres, ${formatKm(fire.km)}, ${Math.round(fire.contained)}% contained.`
					: boxed
						? `${boxed.name} is ${Math.round(boxed.contained)}% contained (${formatKm(boxed.km)}). Open-fire residual follows climatology.`
						: fireNear
							? `NASA EONET shows ${fireNear} open wildfire(s) tagged to this state.`
							: `Wildfire climatology ${p.wildfire}; drought area ${Math.round(Number(drought))}%.`,
				sources: [
					"NWS",
					"NIFC",
					"USDM"
				]
			};
		}
		case "earthquake": {
			const near = live.quakes.filter((q) => q.km < 250 && q.mag >= 2.5);
			const strong = near.reduce((m, q) => Math.max(m, q.mag), 0);
			return {
				score: Math.max(strong >= 6 ? 82 : strong >= 4.5 ? 58 : strong >= 3 ? 36 : 0, p.seismic * .42 + (near.length ? 8 : 0)),
				why: near[0] ? `M${near[0].mag.toFixed(1)} within ${formatKm(near[0].km)} (${near[0].title}).` : `Regional seismic index ${p.seismic}. No notable local events in 14 days.`,
				sources: ["USGS"]
			};
		}
		case "major-earthquake": {
			const strong = live.quakes.find((q) => q.mag >= 6 && q.km < 400);
			return {
				score: strong ? 80 : p.seismic * .38,
				why: strong ? `Major event nearby: M${strong.mag.toFixed(1)} ${strong.title}.` : `Major-quake residual follows regional hazard (${p.seismic}).`,
				sources: ["USGS"]
			};
		}
		case "tsunami": {
			const liveS = eventScore(ev, [{
				keys: ["tsunami warning"],
				score: 96
			}, {
				keys: ["tsunami"],
				score: 80
			}]);
			const top = world.filter((w) => /tsunami/i.test(w.category + w.title))[0];
			const fromFeed = top ? p.coastal ? Math.max(36, top.severity * .7) : 18 : 0;
			return {
				score: Math.max(liveS, fromFeed, p.tsunami * .5),
				why: liveS ? "NWS tsunami product is in effect." : top ? `${top.title}.` : p.coastal ? `Coastal jurisdiction with tsunami climatology ${p.tsunami}.` : "Inland ZIP — tsunami is a distant residual only.",
				sources: ["NWS", "tsunami.gov"]
			};
		}
		case "volcano": {
			const liveS = eventScore(ev, [{
				keys: ["ashfall", "volcano"],
				score: 80
			}]);
			const local = world.filter((w) => w.source === "USGS Volcano" || /volcano/i.test(w.category)).find((w) => {
				const where = w.where.toLowerCase();
				const st = live.place.state.toLowerCase();
				const ab = live.place.stateAbbr;
				if (where.includes(st)) return true;
				if (ab === "HI" && /hawaii/.test(where)) return true;
				if (ab === "AK" && /alaska/.test(where)) return true;
				if ((ab === "WA" || ab === "OR") && /cascade/.test(where)) return true;
				if (ab === "CA" && /california/.test(where)) return true;
				if ((ab === "WY" || ab === "MT" || ab === "ID") && /yellowstone/.test(where)) return true;
				return false;
			});
			const fromFeed = local ? Math.max(42, local.severity * .85) : volcanoNear ? 36 : 0;
			return {
				score: Math.max(liveS, fromFeed, p.volcano * .55),
				why: local ? `${local.title} (${local.where}).` : p.volcano > 40 ? `Volcanic region — index ${p.volcano}.` : "No meaningful volcanic source near this ZIP.",
				sources: ["USGS Volcano", "NASA EONET"]
			};
		}
		case "landslide": {
			const rain = /flood|rain|shower/.test(out.text) ? 12 : 0;
			return {
				score: p.landslide * .5 + rain + (p.wildfire > 60 ? 8 : 0),
				why: `Slope-failure climatology ${p.landslide}, with rain and burn-scar modifiers.`,
				sources: ["NWS"]
			};
		}
		case "natural-disasters": {
			const femaN = live.fema.length;
			const alertN = live.alerts.filter((a) => /warning|extreme|severe/i.test(a.severity + a.event)).length;
			return {
				score: clamp(18 + femaN * 8 + alertN * 10 + p.flood * .08 + p.hurricane * .08 + p.seismic * .06),
				why: `${femaN} FEMA declaration(s) in the past year for ${live.femaScope === "county" ? live.place.county ?? "this county" : live.place.stateAbbr}; ${live.alerts.length} active local alert(s).`,
				sources: [
					"FEMA",
					"NWS",
					"NASA EONET"
				]
			};
		}
		case "power-outage": {
			const liveS = eventScore(ev, [{
				keys: [
					"blizzard",
					"ice storm",
					"hurricane warning"
				],
				score: 78
			}, {
				keys: [
					"high wind",
					"winter storm warning",
					"tropical"
				],
				score: 58
			}]);
			return {
				score: Math.max(liveS, (live.windMph ?? 0) > 30 ? 48 : 0, p.winter * .15 * winterBoost + p.hurricane * .12 + p.heat * .08 * heatBoost + 14),
				why: "Outage pressure from wind, ice, heat, and tropical climatology.",
				sources: ["NWS"]
			};
		}
		case "grid-collapse": {
			const space = live.space.g * 14 + live.space.kp * 3;
			return {
				score: clamp(10 + space + p.heat * .12 * heatBoost + p.winter * .1 * winterBoost),
				why: `NOAA scales G${live.space.g} / Kp ${live.space.kp}. Regional weather load added.`,
				sources: ["NOAA SWPC", "NWS"]
			};
		}
		case "internet-fail": return {
			score: 16 + (eventScore(ev, [{
				keys: [
					"ice storm",
					"blizzard",
					"hurricane"
				],
				score: 30
			}]) ? 22 : 8) + dense * .4,
			why: `Last-mile outage risk in ${live.place.city} — 911 apps and official alerts ride the same pipes.`,
			sources: ["NWS"]
		};
		case "water-supply": return {
			score: clamp(p.drought * .28 + drought * .22 + (hasEvent(ev, "flood") ? 16 : 0) + (hasEvent(ev, "boil") ? 40 : 0)),
			why: `Drought area ${Math.round(Number(drought))}%. Boil-water and flood products lift this.`,
			sources: ["USDM", "NWS"]
		};
		case "air-pollution": return {
			score: Math.min(100, (aqi >= 201 ? 88 : aqi >= 151 ? 74 : aqi >= 101 ? 58 : aqi >= 51 ? 36 : 16) + (fireNear ? 12 : 0)),
			why: `Live US AQI ${Math.round(aqi)}${live.pm25 != null ? `, PM2.5 ${live.pm25.toFixed(1)} µg/m³` : ""}.`,
			sources: ["Open-Meteo air quality", "NASA EONET"]
		};
		case "chem-spill-rail": return {
			score: clamp(p.rail * .42 + p.ag * .08 + dense * .6),
			why: `Rail-density index ${p.rail} for ${live.place.state}. No live PHMSA incident feed on this ZIP.`,
			sources: ["FRA/rail density"]
		};
		case "hazmat": return {
			score: clamp(p.rail * .28 + p.ag * .12 + (plantKm < 40 ? 18 : 0) + 12),
			why: `Transport and industrial residual. Nearest catalogued reactor ${formatKm(plantKm)} away.`,
			sources: ["NRC", "rail density"]
		};
		case "drought": return {
			score: clamp((live.droughtPct != null ? live.droughtPct * .7 : p.drought * .55) + p.heat * .08 * heatBoost),
			why: live.droughtPct != null ? `US Drought Monitor: ${Math.round(live.droughtPct)}% of ${live.droughtScope === "county" ? live.place.county ?? "this county" : live.place.stateAbbr} in severe drought (D2) or worse.` : `Drought climatology ${p.drought} (live USDM unavailable).`,
			sources: ["USDM"]
		};
		case "pandemics": {
			const outb = world.filter((w) => w.source === "CDC" || /outbreak|epidemic|pandemic/i.test(w.title));
			return {
				score: clamp(18 + fluBoost * 18 + (outb.length ? 22 : 0)),
				why: outb[0] ? `CDC: ${outb[0].title}` : `Seasonal residual. World Monitor shows ${outb.length} outbreak notices.`,
				sources: ["CDC", "World Monitor"]
			};
		}
		case "car-accident": {
			const wx = eventScore(ev, [
				{
					keys: [
						"blizzard",
						"ice storm",
						"flash flood"
					],
					score: 72
				},
				{
					keys: [
						"winter",
						"fog",
						"dust"
					],
					score: 50
				},
				{
					keys: [
						"rain",
						"wind",
						"thunder"
					],
					score: 36
				}
			]);
			return {
				score: Math.max(wx, 18 + p.crime * .12 + dense * .8 + (/snow|ice|rain/.test(out.text) ? 12 : 0)),
				why: "Weather-adjusted crash pressure using NWS products and urban density.",
				sources: ["NWS", "NHTSA baselines"]
			};
		}
		case "structural-fire": return {
			score: clamp(18 + winterBoost * 16 + (out.min < 20 ? 10 : 0)),
			why: `Heating-season fire residual. Overnight low near ${Math.round(out.min)}°F.`,
			sources: ["NWS"]
		};
		case "smoke-inhalation": {
			const fire = eventScore(ev, [{
				keys: ["red flag", "fire"],
				score: 40
			}]);
			return {
				score: clamp((aqi >= 151 ? 50 : aqi >= 101 ? 32 : 10) + fire + fireNear * 8 + winterBoost * 6),
				why: `Smoke from AQI ${Math.round(aqi)} and wildfire/heating residual.`,
				sources: ["Open-Meteo", "NWS"]
			};
		}
		case "carbon-monoxide": return {
			score: clamp(12 + winterBoost * 28 + (hasEvent(ev, "winter", "ice", "blizzard") ? 16 : 0) + (out.min < 20 ? 10 : 0)),
			why: "CO peaks when heating and generators come on in cold outages.",
			sources: ["NWS", "CPSC"]
		};
		case "gas-leaks": {
			const eq = live.quakes.some((q) => q.mag >= 4 && q.km < 80) ? 22 : 0;
			return {
				score: clamp(12 + winterBoost * 10 + eq + p.seismic * .08),
				why: `Cold-weather appliance load plus seismic pipe strain (index ${p.seismic}).`,
				sources: ["USGS", "NWS"]
			};
		}
		case "drowning": {
			const flood = hasEvent(ev, "flood") ? 28 : p.flood * .12;
			return {
				score: clamp(10 + flood + (p.coastal ? 10 : 4) + (MONTH >= 4 && MONTH <= 8 ? 12 : 2)),
				why: `Open-water season plus flood products. Coastal flag: ${p.coastal ? "yes" : "no"}.`,
				sources: ["NWS", "CDC"]
			};
		}
		case "airplane-crash": return {
			score: airportKm < 12 ? 22 : airportKm < 30 ? 14 : 8,
			why: `Residual crash risk. Nearest major airport ~${formatKm(airportKm)}.`,
			sources: ["FAA"]
		};
		case "crime": return {
			score: clamp(p.crime * .7 + dense * .8),
			why: `State violent-crime index ${p.crime} (FBI UCR).`,
			sources: ["FBI UCR baselines"]
		};
		case "civil-unrest": {
			const hit = live.civil.find((c) => c.km <= 25);
			const near = live.civil.find((c) => c.km <= 150);
			const liveS = hit ? 86 : near ? 64 : 0;
			return {
				score: Math.max(liveS, clamp(p.crime * .28 + (live.place.stateAbbr === "DC" ? 22 : 0) + dense * .9 + 8)),
				why: hit
					? `Official ${hit.event} at this ZIP. ${hit.headline}`
					: near
						? `${near.event} ${formatKm(near.km)} out. ${near.headline}`
						: "Unrest residual follows density, proximity to Washington, and the crime index. No IPAWS civil/LE warning in range.",
				sources: liveS ? ["NWS IPAWS", "UCR"] : ["UCR"]
			};
		}
		case "terrorism": return {
			score: 12 + (dense > 6 || [
				"NY",
				"DC",
				"CA",
				"VA",
				"MD"
			].includes(live.place.stateAbbr) ? 16 : 6),
			why: "Residual follows dense-target geography.",
			sources: ["DHS NTAS baseline"]
		};
		case "mass-casualty": return {
			score: clamp(10 + dense + p.crime * .12 + (hasEvent(ev, "tornado warning", "hurricane warning", "tsunami") ? 30 : 0)),
			why: "Low-probability mass-casualty residual from crime density and catastrophic weather.",
			sources: ["NWS", "DHS"]
		};
		case "cyber-attack": {
			const recent = Math.min(live.kevRecent, 10);
			return {
				score: clamp(18 + recent * 2.2 + Math.min(8, live.kevCount / 400)),
				why: `CISA KEV: ${live.kevRecent} added in 14 days. National exploit activity.`,
				sources: ["CISA"]
			};
		}
		case "tree-fall": return {
			score: clamp(14 + (live.windMph ?? 0) * .7 + (hasEvent(ev, "wind", "ice", "thunderstorm") ? 22 : 0) + p.winter * .08 * winterBoost),
			why: `Wind ${live.windMph ?? "—"} mph plus ice/t-storm products.`,
			sources: ["NWS"]
		};
		case "conflicts": {
			const n = world.filter((w) => /conflict|war|attack/i.test(w.title + w.category)).length;
			return {
				score: clamp(22 + n * 8),
				why: n ? "World Monitor is carrying conflict-tagged events." : "Background geopolitical residual.",
				sources: ["World Monitor"]
			};
		}
		case "emp": return {
			score: clamp(8 + live.space.g * 16 + live.space.kp * 4 + live.space.r * 8),
			why: `NOAA G${live.space.g} / R${live.space.r} / S${live.space.s}, Kp ${live.space.kp}. Solar storms are the live EMP-class signal.`,
			sources: ["NOAA SWPC"]
		};
		case "nuclear": return {
			score: plantKm < 16 ? 48 : plantKm < 50 ? 32 : plantKm < 160 ? 18 : 10,
			why: `Nearest catalogued U.S. reactor ~${formatKm(plantKm)}.`,
			sources: ["NRC"]
		};
		default: return {
			score: 20,
			why: "Baseline residual.",
			sources: ["Vigil"]
		};
	}
}
function fieldFromLive(place: Place, live: LiveBundle, world: WorldEvent[]): FieldMark[] {
	const marks: FieldMark[] = [];
	for (const q of live.quakes) {
		if (q.km > 400 || q.mag < 2) continue;
		marks.push({
			id: `quake-${q.time}-${q.mag}`,
			kind: "quake",
			label: `M${q.mag.toFixed(1)}`,
			km: q.km,
			bearing: bearingDeg(place, {
				lat: q.lat,
				lon: q.lon
			}),
			lat: q.lat,
			lon: q.lon,
			detail: q.title
		});
	}
	for (const f of live.fires) {
		if (f.km > 400 || f.contained >= 95) continue;
		marks.push({
			id: `fire-${f.name}-${Math.round(f.km)}`,
			kind: "fire",
			label: f.name,
			km: f.km,
			bearing: bearingDeg(place, {
				lat: f.lat,
				lon: f.lon
			}),
			lat: f.lat,
			lon: f.lon,
			detail: `${Math.round(f.acres).toLocaleString()} acres · ${Math.round(f.contained)}% contained`
		});
	}
	for (const s of live.stormReports) {
		if (s.km > 250) continue;
		marks.push({
			id: `storm-${s.kind}-${s.where}-${Math.round(s.km)}`,
			kind: "storm",
			label: s.kind,
			km: s.km,
			bearing: bearingDeg(place, {
				lat: s.lat,
				lon: s.lon
			}),
			lat: s.lat,
			lon: s.lon,
			detail: `${s.where}${s.detail ? ` · ${s.detail}` : ""}`
		});
	}
	for (const w of world) {
		if (w.lat == null || w.lon == null || !Number.isFinite(w.lat) || !Number.isFinite(w.lon)) continue;
		const cyclone = w.source === "NOAA NHC" || /cyclone|hurricane|tropical/i.test(w.category);
		const volcano = w.source === "USGS Volcano" || /volcano/i.test(w.category);
		if (!cyclone && !volcano) continue;
		const km = haversineKm(place, {
			lat: w.lat,
			lon: w.lon
		});
		if (cyclone && km > 800) continue;
		if (volcano && km > 400) continue;
		marks.push({
			id: w.id,
			kind: cyclone ? "cyclone" : "volcano",
			label: w.title,
			km,
			bearing: bearingDeg(place, {
				lat: w.lat,
				lon: w.lon
			}),
			lat: w.lat,
			lon: w.lon,
			detail: w.where
		});
	}
	if (live.aqi != null && live.aqi >= 101) {
		const band = aqiBand(live.aqi);
		marks.push({
			id: "air-zip",
			kind: "air",
			label: `AQI ${Math.round(live.aqi)}`,
			km: 0,
			bearing: 0,
			lat: place.lat,
			lon: place.lon,
			detail: `${band.label}${live.pm25 != null ? ` · PM2.5 ${live.pm25.toFixed(0)}` : ""}`,
		});
	}
	for (const c of live.civil) {
		if (c.km > 400) continue;
		marks.push({
			id: `civil-${c.id}`,
			kind: "civil",
			label: civilLabel(c.event),
			km: c.km,
			bearing: bearingDeg(place, { lat: c.lat, lon: c.lon }),
			lat: c.lat,
			lon: c.lon,
			detail: c.headline.slice(0, 140),
		});
	}
	return marks.sort((a, b) => a.km - b.km).slice(0, 20);
}
function civilLabel(event: string) {
	const s = event.toLowerCase();
	if (s.includes("law enforcement")) return "LE warning";
	if (s.includes("shelter")) return "Shelter in place";
	if (s.includes("evacuation")) return "Evacuation";
	if (s.includes("civil danger")) return "Civil danger";
	if (s.includes("local area")) return "Local emergency";
	if (s.includes("civil emergency")) return "Civil emergency";
	return event;
}
function wxTag(
	forecast: string,
	temp: number,
	windMph: number,
	isDay: boolean,
): { tag: string; level: LevelId; n: number } {
	const s = forecast.toLowerCase();
	if (/hurricane|tropical storm/.test(s)) return { tag: "Tropical", level: "critical", n: 10 };
	if (/tornado/.test(s)) return { tag: "Tornado", level: "critical", n: 10 };
	if (/blizzard/.test(s)) return { tag: "Blizzard", level: "high", n: 8 };
	if (/ice storm|freezing rain/.test(s)) return { tag: "Ice", level: "high", n: 8 };
	if (/flash flood/.test(s)) return { tag: "Flood", level: "high", n: 8 };
	if (/flood/.test(s)) return { tag: "Flood", level: "elevated", n: 5 };
	if (/severe/.test(s)) return { tag: "Severe", level: "high", n: 7 };
	if (/thunder/.test(s)) return { tag: "Storms", level: "elevated", n: 4 };
	if (/snow|wintry/.test(s)) return { tag: "Snow", level: "elevated", n: 5 };
	if (windMph >= 40) return { tag: "Wind", level: "elevated", n: 5 };
	if (isDay && temp >= 100) return { tag: "Heat", level: "high", n: 7 };
	if (isDay && temp >= 95) return { tag: "Heat", level: "elevated", n: 4 };
	if (!isDay && temp <= 5) return { tag: "Cold", level: "high", n: 7 };
	if (!isDay && temp <= 20) return { tag: "Cold", level: "elevated", n: 4 };
	if (/rain|shower/.test(s)) return { tag: "Rain", level: "watch", n: 2 };
	if (/smoke/.test(s)) return { tag: "Smoke", level: "watch", n: 2 };
	return { tag: "Fair", level: "clear", n: 0 };
}
function spcTag(label?: string): { tag: string; level: LevelId; n: number } | null {
	switch ((label ?? "").toUpperCase()) {
		case "HIGH": return { tag: "High", level: "critical", n: 9 };
		case "MDT": return { tag: "Moderate", level: "high", n: 8 };
		case "ENH": return { tag: "Enhanced", level: "high", n: 7 };
		case "SLGT": return { tag: "Slight", level: "elevated", n: 6 };
		case "MRGL": return { tag: "Marginal", level: "watch", n: 3 };
		case "TSTM": return { tag: "Thunder", level: "watch", n: 2 };
		default: return null;
	}
}
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-12-06T18:00:00-06:00" → minutes east of UTC (-360). */
function utcOffsetMinutes(iso: string | undefined): number {
	const m = iso?.match(/([+-])(\d{2}):(\d{2})$/);
	if (!m) return 0;
	const sign = m[1] === "-" ? -1 : 1;
	return sign * (Number(m[2]) * 60 + Number(m[3]));
}
function localDateAt(nowMs: number, offsetMin: number): string {
	return new Date(nowMs + offsetMin * 60000).toISOString().slice(0, 10);
}
function daysBetween(a: string, b: string): number {
	return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/**
 * The 7-day strip: NWS 7-day forecast periods grouped by the ZIP's local
 * date, with SPC's categorical outlook (Days 1–3 only) overriding the tag
 * when it is the stronger signal. Day N of SPC is local today + N − 1.
 */
export function weekFromLive(live: Pick<LiveBundle, "outlook" | "spcOutlook">, nowMs = Date.now()): WeekDay[] {
	const offset = utcOffsetMinutes(live.outlook[0]?.start);
	const today = localDateAt(nowMs, offset);
	const buckets = new Map<string, typeof live.outlook>();
	for (const p of live.outlook) {
		const key = p.start?.slice(0, 10);
		if (!key || key < today) continue;
		const list = buckets.get(key) ?? [];
		list.push(p);
		buckets.set(key, list);
	}
	const dates = [...buckets.keys()].sort().slice(0, 7);
	return dates.map((date) => {
		const periods = buckets.get(date) ?? [];
		const highs = periods.filter((p) => p.isDaytime !== false).map((p) => p.temp);
		const lows = periods.filter((p) => p.isDaytime === false).map((p) => p.temp);
		const high = highs.length ? Math.max(...highs) : undefined;
		const low = lows.length ? Math.min(...lows) : undefined;
		const day = periods.find((p) => p.isDaytime) ?? periods[0];
		const wind = Math.max(0, ...periods.map((p) => p.windMph ?? 0));
		const coldest = lows.length ? Math.min(...lows) : undefined;
		let best = wxTag(day?.forecast ?? "", day?.temp ?? high ?? 70, wind, day?.isDaytime !== false);
		if (coldest != null) {
			const night = wxTag("", coldest, 0, false);
			if (night.n > best.n) best = night;
		}
		let tagSource: WeekDay["tagSource"] = "NWS";
		const spcDay = daysBetween(today, date) + 1;
		const spcLabel = spcDay >= 1 && spcDay <= 3 ? live.spcOutlook.find((s) => s.day === spcDay)?.label : undefined;
		const spc = spcTag(spcLabel);
		if (spc && spc.n > best.n) {
			best = spc;
			tagSource = "SPC";
		}
		const [y, m, d] = date.split("-").map(Number);
		const wd = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
		return {
			date,
			label: date === today ? "Today" : WEEKDAY[wd] ?? date,
			high,
			low,
			forecast: day?.forecast ?? best.tag,
			tag: best.tag,
			level: best.level,
			spc: spcLabel,
			tagSource,
		};
	});
}

// ----------------------------------------------------------- basis labels

type ScoreInputs = Ctx;

function quietLocalLive(c: ScoreInputs): ScoreInputs {
	return {
		...c,
		live: {
			...c.live,
			alerts: [],
			nwsEvents: [],
			outlook: [],
			tempF: undefined,
			windMph: undefined,
			aqi: undefined,
			pm25: undefined,
			quakes: [],
			stormReports: [],
			fires: [],
			civil: [],
			spcOutlook: [],
		},
		out: { max: 70, min: 40, text: "" },
	};
}
function quietNational(c: ScoreInputs): ScoreInputs {
	return {
		...c,
		live: {
			...c.live,
			eonet: [],
			significantQuakes: [],
			storms: [],
			space: { kp: 0, r: 0, s: 0, g: 0 },
			kevCount: 0,
			kevRecent: 0,
		},
		world: [],
	};
}
function quietCountyZip(c: ScoreInputs): ScoreInputs {
	return {
		...c,
		live: {
			...c.live,
			population: undefined,
			droughtPct: c.live.droughtScope === "county" ? undefined : c.live.droughtPct,
			fema: c.live.femaScope === "county" ? [] : c.live.fema,
		},
		plantKm: 1e4,
		airportKm: 1e4,
	};
}
function quietStateData(c: ScoreInputs): ScoreInputs {
	return { ...c, live: { ...c.live, droughtPct: undefined, fema: [] } };
}
function flatProfile(p: StateProfile, v: 0 | 100): StateProfile {
	const out = { ...p };
	for (const k of Object.keys(out) as (keyof StateProfile)[]) {
		if (k === "radon") out.radon = v ? 3 : 1;
		else if (k === "coastal") out.coastal = v ? 1 : 0;
		else (out as Record<string, number>)[k] = v;
	}
	return out;
}

const MOVED = 2;
const scoreAt = (id: string, c: ScoreInputs) => clamp(Math.round(scoreOne(id, c).score));

/**
 * Re-score with input groups removed in turn. The first group whose removal
 * moves the score by ≥2 points is what today's number actually rests on.
 */
export function basisFor(id: string, ctx: ScoreInputs): Basis {
	const real = scoreAt(id, ctx);
	const noLocal = quietLocalLive(ctx);
	const sNoLocal = scoreAt(id, noLocal);
	if (Math.abs(real - sNoLocal) >= MOVED) return "live";
	const noNat = quietNational(noLocal);
	const sNoNat = scoreAt(id, noNat);
	if (Math.abs(sNoLocal - sNoNat) >= MOVED) return "national";
	const noCounty = quietCountyZip(noNat);
	const sNoCounty = scoreAt(id, noCounty);
	if (Math.abs(sNoNat - sNoCounty) >= MOVED) return "local";
	const noState = quietStateData(noCounty);
	if (Math.abs(sNoCounty - scoreAt(id, noState)) >= MOVED) return "state";
	const lo = scoreAt(id, { ...noState, p: flatProfile(ctx.p, 0) });
	const hi = scoreAt(id, { ...noState, p: flatProfile(ctx.p, 100) });
	return Math.abs(hi - lo) >= MOVED ? "state" : "national";
}

// ---------------------------------------------------- feed health per risk

/** Citation label on a risk → the source-status ids that feed it. */
const FEED_IDS: Record<string, string[]> = {
	NWS: ["nws", "nws-fc"],
	SPC: ["spc", "spc-otlk"],
	"NOAA NHC": ["nhc"],
	USGS: ["usgs"],
	"USGS Volcano": ["usgs-volc"],
	"NASA EONET": ["eonet"],
	FEMA: ["fema"],
	USDM: ["usdm"],
	NIFC: ["nifc"],
	"Open-Meteo air quality": ["aqi"],
	"Open-Meteo": ["aqi"],
	"NOAA SWPC": ["swpc"],
	CISA: ["cisa"],
	"tsunami.gov": ["tsunami"],
	"World Monitor": ["eonet", "gdacs", "usgs-sig", "nifc-us"],
	"NWS IPAWS": ["civil"],
};

function degradedFeeds(citations: string[], byId: Map<string, SourceStatus>) {
	const out: { label: string; state: SourceState }[] = [];
	for (const c of citations) {
		for (const id of FEED_IDS[c] ?? []) {
			const s = byId.get(id);
			if (s && (s.state === "failed" || s.state === "stale") && !out.some((o) => o.label === s.label)) {
				out.push({ label: s.label, state: s.state });
			}
		}
	}
	return out.length ? out : undefined;
}

function confidenceOf(sources: SourceStatus[]): { confidence: Confidence; warnings: string[] } {
	const warnings: string[] = [];
	const key = sources.filter((s) => s.key);
	const failed = key.filter((s) => s.state === "failed");
	const stale = key.filter((s) => s.state === "stale");
	const alertsDown = failed.some((s) => s.id === "nws");
	if (alertsDown) {
		warnings.push("NWS active alerts did not load, so warnings in effect here may be missing. Check weather.gov before relying on this score.");
	}
	for (const s of failed) if (s.id !== "nws") warnings.push(`${s.label} did not load; hazards that read it fall back to background indices.`);
	for (const s of stale) warnings.push(`${s.label} is showing a cached copy from ${Math.max(1, Math.round((s.staleSec ?? 0) / 60))} min ago.`);
	const confidence: Confidence = alertsDown || failed.length >= 2 ? "low" : failed.length || stale.length ? "reduced" : "full";
	return { confidence, warnings };
}

function compositeOf(risks: { score: number; domain: DomainId }[]) {
	const domains = DOMAINS.map((d) => {
		const subset = risks.filter((r) => r.domain === d.id);
		const score = subset.length ? Math.round(subset.reduce((acc, r) => acc + r.score, 0) / subset.length) : 0;
		return {
			id: d.id,
			label: d.label,
			score,
			level: levelFor(score).id,
			elevated: subset.filter((r) => r.score >= 40).length,
		};
	});
	const weighted =
		domains.reduce((acc, d) => acc + d.score * (DOMAIN_WEIGHT[d.id] ?? 1), 0) /
		domains.reduce((acc, d) => acc + (DOMAIN_WEIGHT[d.id] ?? 1), 0);
	const top = [...risks].sort((a, b) => b.score - a.score).slice(0, 5);
	const maxLive = Math.max(0, ...top.map((r) => r.score));
	return { domains, composite: .72 * weighted + .28 * maxLive };
}

function summarize(place: Place, score: number, alerts: number, top: RiskScore[], confidence: Confidence) {
	const level = levelFor(score);
	const names = top.slice(0, 3).map((r) => r.label.toLowerCase());
	const alertBit =
		confidence === "low"
			? "Some key live feeds are down, so treat this as a floor, not a full reading. "
			: alerts
				? `${alerts} active NWS alert${alerts === 1 ? "" : "s"}. `
				: "No active NWS alerts at this point. ";
	const topBit = names.length ? `Leading watch items: ${names.join(", ")}.` : "";
	const at = confidence === "full" ? "at" : "at least";
	return {
		label: level.label,
		summary: `${place.city}, ${place.stateAbbr} daily index is ${level.label.toLowerCase()} ${at} ${Math.round(score)}. ${alertBit}${topBit}`,
	};
}

/** Pure scoring: everything after the network. */
export function buildAssessment(place: Place, live: LiveBundle, worldPack: WorldPack, nowMs = Date.now()): Assessment {
	setSeason(new Date(nowMs).getUTCMonth());
	live.place = place;
	live.eonet = worldPack.events.filter((e) => e.source === "NASA EONET");
	live.significantQuakes = worldPack.events.filter((e) => e.source === "USGS");
	live.storms = worldPack.events.filter((e) => e.source === "NOAA NHC");
	live.space = worldPack.space;
	live.kevCount = worldPack.kevCount;
	live.kevRecent = worldPack.kevRecent;
	const p = profileFor(place.stateAbbr);
	const world = worldPack.events;
	const ctx: Ctx = {
		live,
		p,
		plantKm: nearestKm(place, PLANTS),
		airportKm: nearestKm(place, AIRPORTS),
		world,
		out: outlookHeat(live),
	};
	const sources = [...live.sources, ...worldPack.sources.filter((s) => !live.sources.some((x) => x.id === s.id))];
	const byId = new Map(sources.map((s) => [s.id, s]));

	const risks: RiskScore[] = RISKS.map((def) => {
		const s = scoreOne(def.id, ctx);
		const score = clamp(Math.round(s.score));
		return {
			id: def.id,
			label: def.label,
			domain: def.domain,
			score,
			level: levelFor(score).id,
			why: s.why,
			mitigation: def.mitigation,
			sources: s.sources,
			basis: basisFor(def.id, ctx),
			degraded: degradedFeeds(s.sources, byId),
		};
	}).sort((a, b) => b.score - a.score);

	const { domains, composite: raw } = compositeOf(risks);
	let composite = raw;
	if (live.alerts.some((a) => /warning/i.test(a.event) && /tornado|hurricane|tsunami|flash flood/i.test(a.event))) composite = Math.max(composite, 72);
	composite = clamp(Math.round(composite));

	const calm = quietNational(quietLocalLive(ctx));
	const background = clamp(
		Math.round(compositeOf(RISKS.map((def) => ({ domain: def.domain, score: scoreAt(def.id, calm) }))).composite),
	);
	const basisCounts: Record<Basis, number> = { live: 0, national: 0, local: 0, state: 0 };
	for (const r of risks) basisCounts[r.basis]++;

	const { confidence, warnings } = confidenceOf(sources);
	const level = levelFor(composite);
	const blurb = summarize(place, composite, live.alerts.length, risks, confidence);
	return {
		generatedAt: new Date(nowMs).toISOString(),
		place,
		composite: {
			score: composite,
			level: level.id,
			label: blurb.label,
			summary: blurb.summary,
			confidence,
			warnings,
			background,
			basisCounts,
		},
		domains,
		risks,
		alerts: live.alerts,
		field: fieldFromLive(place, live, world),
		air: live.aqi != null ? { aqi: live.aqi, pm25: live.pm25 } : undefined,
		world,
		worldScore: world.length ? Math.round(world.slice(0, 8).reduce((a, e) => a + e.severity, 0) / Math.min(8, world.length)) : 18,
		sources,
		outlook: live.outlook,
		week: weekFromLive(live, nowMs),
	};
}

export async function runAssessment(zip: string): Promise<Assessment> {
	const place = await geocodeZip(zip);
	const [live, worldPack] = await Promise.all([gatherLive(place), gatherWorld()]);
	return buildAssessment(place, live, worldPack);
}
export async function runWorldMonitor(): Promise<WorldMonitor> {
	const pack = await gatherWorld();
	const score = clamp(Math.round(12 + pack.storms * 14 + Math.min(30, pack.space.g * 12 + pack.space.kp * 2) + Math.min(20, pack.kevRecent * 3) + Math.min(18, (pack.nwsCount ?? 0) / 40) + Math.min(16, pack.events.filter((e) => e.severity >= 70).length * 6)));
	const level = levelFor(score);
	const pulses: WorldMonitor["pulses"] = [
		{
			id: "storms",
			label: "NHC storms",
			value: String(pack.storms),
			tone: pack.storms ? "high" : "clear"
		},
		{
			id: "nws",
			label: "U.S. alerts",
			value: pack.nwsCount != null ? String(pack.nwsCount) : "—",
			tone: (pack.nwsCount ?? 0) > 80 ? "elevated" : "watch"
		},
		{
			id: "kp",
			label: "Kp index",
			value: String(pack.space.kp),
			tone: pack.space.kp >= 5 ? "high" : pack.space.kp >= 4 ? "elevated" : "clear"
		},
		{
			id: "g",
			label: "NOAA G-scale",
			value: `G${pack.space.g}`,
			tone: pack.space.g >= 3 ? "high" : pack.space.g >= 1 ? "watch" : "clear"
		},
		{
			id: "kev",
			label: "New KEV (14d)",
			value: String(pack.kevRecent),
			tone: pack.kevRecent >= 8 ? "elevated" : "watch"
		},
		{
			id: "events",
			label: "Open events",
			value: String(pack.events.length),
			tone: pack.events.some((e) => e.severity >= 70) ? "high" : "watch"
		},
		{
			id: "fires",
			label: "US large fires",
			value: String(pack.events.filter((e) => e.source === "NIFC").length),
			tone: pack.events.some((e) => e.source === "NIFC" && e.severity >= 70) ? "high" : "watch"
		},
		{
			id: "gdacs",
			label: "GDACS",
			value: String(pack.events.filter((e) => e.source === "GDACS").length),
			tone: pack.events.some((e) => e.source === "GDACS" && e.severity >= 80) ? "high" : "watch"
		},
		{
			id: "volc",
			label: "USGS volcanoes",
			value: String(pack.events.filter((e) => e.source === "USGS Volcano").length),
			tone: pack.events.some((e) => e.source === "USGS Volcano" && e.severity >= 70) ? "high" : "watch"
		}
	];
	return {
		generatedAt: new Date().toISOString(),
		score,
		level: level.id,
		summary: pack.storms > 0 ? `World Monitor is tracking ${pack.storms} tropical cyclone(s) plus ${pack.events.length} open events.` : `No active NHC storms. ${pack.events.length} open global events; space weather G${pack.space.g}.`,
		events: pack.events,
		pulses,
		sources: pack.sources
	};
}
