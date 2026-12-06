import type { DomainId } from "./types.ts";

export type RiskDef = {
  id: string;
  label: string;
  domain: DomainId;
  blurb: string;
  weight: number;
  mitigation: string[];
};

export const RISKS: RiskDef[] = [
  { id: "thunderstorm", label: "Severe thunderstorm", domain: "weather", blurb: "Damaging wind, lightning, and heavy rain from convective storms.", weight: 1.2, mitigation: ["Move indoors at the first rumble of thunder.", "Unplug sensitive electronics before the line arrives."] },
  { id: "tornado", label: "Tornado", domain: "weather", blurb: "Tornado watches/warnings plus climatology.", weight: 1.3, mitigation: ["Identify an interior, windowless room on the lowest floor now.", "Helmets and shoes in that room; not the car, not the overpass."] },
  { id: "hurricane", label: "Hurricane / typhoon", domain: "weather", blurb: "Tropical cyclone wind, surge, and inland flooding.", weight: 1.3, mitigation: ["Know your surge zone and leave when ordered.", "Fill water and fuel before the run on stores."] },
  { id: "blizzard", label: "Blizzard", domain: "weather", blurb: "Whiteout snow with sustained high wind and travel collapse.", weight: 1.1, mitigation: ["Stay off roads once a blizzard warning is posted.", "Stage food and meds for 72 hours indoors."] },
  { id: "ice-storm", label: "Ice storms", domain: "weather", blurb: "Freezing rain that downs trees, lines, and travel.", weight: 1.1, mitigation: ["Stay inside once ice accumulates; walking surfaces fail first.", "Move cars off the street under cover if you can."] },
  { id: "extreme-cold", label: "Extreme cold / winter storms", domain: "weather", blurb: "Dangerous wind chill, ice, and multi-day winter systems.", weight: 1.2, mitigation: ["Check heating and pipes before the first hard freeze.", "Keep blankets, water, and a charged power bank ready."] },
  { id: "extreme-heat", label: "Extreme heat", domain: "weather", blurb: "Dangerous heat index, overnight lows, and heat-island load.", weight: 1.2, mitigation: ["Use cooling centers if indoor temperature climbs.", "Drink water on a schedule; check on neighbors."] },
  { id: "extreme-wind", label: "Extreme wind", domain: "weather", blurb: "High-wind events that damage roofs, trees, and high-profile vehicles.", weight: 1, mitigation: ["Secure outdoor furniture and trash bins.", "Avoid long-span roofs and empty warehouses in a high-wind warning."] },
  { id: "hail", label: "Hail storms", domain: "weather", blurb: "Severe hail that damages roofs, vehicles, and crops.", weight: 1, mitigation: ["Move cars under cover when severe storms are tagged for hail.", "Stay indoors until the core passes."] },
  { id: "lightning", label: "Lightning strike", domain: "weather", blurb: "Cloud-to-ground lightning during thunderstorms.", weight: 0.9, mitigation: ["If you hear thunder, you are in range — get inside.", "Wait 30 minutes after the last thunder to resume outdoor work."] },
  { id: "tree-fall", label: "Tree fall / downed lines", domain: "weather", blurb: "Wind, ice, and saturated soils bringing trees onto roofs and lines.", weight: 0.9, mitigation: ["Treat downed lines as live. Call the utility, not 911, unless someone is trapped.", "Park off the street side of large trees before wind events."] },
  { id: "flood", label: "Flood", domain: "geo", blurb: "Flash flood, riverine, and coastal inundation.", weight: 1.3, mitigation: ["Never drive into floodwater.", "Move valuables off the floor when a warning is issued."] },
  { id: "wildfire", label: "Wildfire", domain: "geo", blurb: "Active fires, red-flag weather, and regional fuel.", weight: 1.2, mitigation: ["Clear 5–30 feet of defensible space if you have a yard.", "Pack go-bags and know two ways out."] },
  { id: "earthquake", label: "Earthquake", domain: "geo", blurb: "Recent seismicity plus regional seismic hazard.", weight: 1.2, mitigation: ["Drop, cover, hold on. Do not run outside during shaking.", "Secure tall furniture and water heaters."] },
  { id: "major-earthquake", label: "Major earthquake", domain: "geo", blurb: "Low-frequency, high-impact rupture on regional faults.", weight: 1, mitigation: ["Keep shoes, a flashlight, and water by the bed.", "Know gas shutoff only if you smell gas after shaking stops."] },
  { id: "tsunami", label: "Tsunami", domain: "geo", blurb: "Seismic sea-wave risk on Pacific, Caribbean, and some Atlantic coasts.", weight: 0.9, mitigation: ["If the earth shakes at the coast, move to high ground immediately.", "Don’t go to the beach to watch the water recede."] },
  { id: "volcano", label: "Volcanic eruption", domain: "geo", blurb: "Ash, lahars, and eruption alerts from USGS / EONET.", weight: 0.9, mitigation: ["Have respiratory protection for ash.", "Stay off roads during heavy ashfall."] },
  { id: "landslide", label: "Landslides", domain: "geo", blurb: "Slope failure after fire, rain, and quakes.", weight: 0.9, mitigation: ["Evacuate immediately if you hear trees cracking or see tilting.", "Don’t cut steep toes of slopes below the house."] },
  { id: "natural-disasters", label: "Natural disasters", domain: "geo", blurb: "Combined exposure to declared disasters and open natural events.", weight: 1.1, mitigation: ["Know your county emergency alert channel.", "Keep copies of IDs off-site."] },
  { id: "power-outage", label: "Power outage", domain: "infra", blurb: "Storm, grid, and demand-driven electric interruption.", weight: 1.2, mitigation: ["Freeze water bottles to hold refrigerator temperature.", "Register medical devices with the utility if you rely on power."] },
  { id: "grid-collapse", label: "Grid collapse", domain: "infra", blurb: "Cascading outage from weather, demand, cyber, or space weather.", weight: 1, mitigation: ["Plan as if power could be out 72 hours.", "Manual garage-door release; cash; analog light."] },
  { id: "water-supply", label: "Water supply disruption", domain: "infra", blurb: "Drought, pipe failure, boil-water, and utility shutoff risk.", weight: 1.1, mitigation: ["Store one gallon of water per person per day for three days.", "Learn the boil-water procedure for your utility."] },
  { id: "internet-fail", label: "Emergency comms / internet", domain: "infra", blurb: "Last-mile outage that takes 911 apps, alerts, and maps offline.", weight: 0.9, mitigation: ["Keep a battery radio and a written list of emergency numbers.", "Know the voice-call path to 911 if data is down."] },
  { id: "air-pollution", label: "Extreme air pollution", domain: "environment", blurb: "Live US AQI plus smoke, ozone, and particulate spikes.", weight: 1.1, mitigation: ["Shift outdoor time indoors when AQI is Unhealthy or worse.", "N95 for necessary outdoor time on smoke days."] },
  { id: "chem-spill-rail", label: "Chemical spill / train derailment", domain: "environment", blurb: "Hazmat release risk near freight corridors and yards.", weight: 1, mitigation: ["Know upstream/downwind shelter-in-place steps.", "Keep a radio for civil alerts if phones saturate."] },
  { id: "hazmat", label: "Hazardous material", domain: "environment", blurb: "Fixed-facility and transport hazmat near rail, highway, and plants.", weight: 0.9, mitigation: ["Shelter in place unless told to evacuate.", "Shut HVAC when a hazmat plume is reported upwind."] },
  { id: "drought", label: "Drought / fire weather fuel", domain: "environment", blurb: "Moisture deficit that feeds wildfire and strains water supply.", weight: 1, mitigation: ["Follow local burn bans and watering restrictions.", "Fix leaks; they become expensive in a drought year."] },
  { id: "car-accident", label: "Traffic crash", domain: "safety", blurb: "Motor-vehicle crash risk from weather, ice, and local density.", weight: 1.1, mitigation: ["Delay non-essential driving during warnings.", "Keep a 4-second following gap on wet or icy roads."] },
  { id: "structural-fire", label: "Structural fire", domain: "safety", blurb: "Home and building fire risk, heating season, and electrical load.", weight: 1, mitigation: ["Test smoke alarms; replace batteries twice a year.", "Keep space heaters 3 feet from anything that can burn."] },
  { id: "smoke-inhalation", label: "Fire / smoke inhalation", domain: "safety", blurb: "Structural fire smoke plus wildfire plume exposure.", weight: 0.9, mitigation: ["Stay low in a house fire; close doors behind you.", "Use N95s on heavy-smoke days."] },
  { id: "carbon-monoxide", label: "Carbon monoxide poisoning", domain: "safety", blurb: "CO from heating, generators, and vehicles — peaks in cold outages.", weight: 1, mitigation: ["Install a CO alarm on every level.", "Never run a generator or grill inside or in a garage."] },
  { id: "gas-leaks", label: "Gas leaks", domain: "safety", blurb: "Natural-gas leaks from appliances, earthquakes, and cold snaps.", weight: 0.9, mitigation: ["If you smell gas, leave immediately and call 911 outside.", "Do not flip lights or use phones inside the leak."] },
  { id: "drowning", label: "Flood / open-water drowning", domain: "safety", blurb: "Flood-water, pool, and coastal drowning risk.", weight: 0.8, mitigation: ["Never leave children unattended near water.", "Don’t drive into flooded crossings — turn around."] },
  { id: "airplane-crash", label: "Aviation incident", domain: "safety", blurb: "Residual crash risk, higher near major approach paths.", weight: 0.5, mitigation: ["This is rare; follow crew instructions if you fly.", "Treat local aviation alerts from fire/police as real until cancelled."] },
  { id: "crime", label: "Violent crime", domain: "crime", blurb: "Violent-crime pressure from state UCR baselines.", weight: 1.2, mitigation: ["Lock doors and vehicles; light the approach to the house.", "Do not confront; call local law enforcement."] },
  { id: "civil-unrest", label: "Civil unrest", domain: "crime", blurb: "Protest-related disruption, property damage, and crowd risk.", weight: 0.9, mitigation: ["Avoid the immediate perimeter; use official detour routes.", "Don’t live-stream locations that identify your home."] },
  { id: "terrorism", label: "Terrorism", domain: "crime", blurb: "DHS-style terrorism residual plus dense-target geography.", weight: 0.8, mitigation: ["See Something, Say Something to local police or 911.", "Have a family rally point outside your usual area."] },
  { id: "mass-casualty", label: "Mass casualty event", domain: "crime", blurb: "Low-probability, high-impact crowd, terror, or disaster casualty risk.", weight: 0.8, mitigation: ["Note two exits in any crowded venue.", "Follow official police/fire instructions, not the crowd."] },
  { id: "cyber-attack", label: "Critical-infrastructure cyber", domain: "cyber", blurb: "Active exploited vulnerabilities that can hit utilities and 911 systems.", weight: 1, mitigation: ["Patch OS and router firmware this week.", "Have an offline way to get weather and official alerts."] },
  { id: "conflicts", label: "Armed conflict", domain: "global", blurb: "Armed conflict and geopolitical tension on the World Monitor.", weight: 0.9, mitigation: ["Separate rumor from official travel advisories.", "Avoid sharing unverified conflict footage."] },
  { id: "pandemics", label: "Outbreak / pandemic", domain: "global", blurb: "Novel or accelerating infectious-disease events on the World Monitor.", weight: 1, mitigation: ["Follow CDC outbreak notices, not social rumor.", "Maintain a small PPE and fever-reducer kit."] },
  { id: "emp", label: "EMP / severe space weather", domain: "global", blurb: "NOAA space-weather scales and grid-coupling from solar storms.", weight: 0.8, mitigation: ["Watch NOAA SWPC G-scale alerts.", "Keep a non-grid radio and cash for a multi-day outage."] },
  { id: "nuclear", label: "Nuclear incidents", domain: "global", blurb: "Plant proximity plus global nuclear-event watch.", weight: 0.9, mitigation: ["If you live near a plant, know the siren and KI guidance.", "Go indoors, close windows, and await official instructions."] },
];

export const DOMAIN_WEIGHT: Record<DomainId, number> = {
  weather: 1.3,
  geo: 1.2,
  infra: 1.2,
  environment: 1.05,
  safety: 1,
  crime: 1.15,
  cyber: 0.85,
  global: 0.85,
};
