export type StateProfile = {
  radon: 1 | 2 | 3;
  seismic: number;
  tornado: number;
  hurricane: number;
  wildfire: number;
  flood: number;
  winter: number;
  heat: number;
  drought: number;
  hail: number;
  crime: number;
  income: number;
  nuclear: number;
  coastal: 0 | 1;
  volcano: number;
  landslide: number;
  ag: number;
  rail: number;
  tsunami: number;
};

/** Predominant EPA radon zone, hazard indices 0–100, income in $k, crime as violent-crime index. */
export const STATES: Record<string, StateProfile> = {
  AL: { radon: 2, seismic: 18, tornado: 72, hurricane: 42, wildfire: 22, flood: 48, winter: 18, heat: 72, drought: 35, hail: 40, crime: 62, income: 60, nuclear: 55, coastal: 1, volcano: 0, landslide: 22, ag: 48, rail: 55, tsunami: 8 },
  AK: { radon: 2, seismic: 92, tornado: 4, hurricane: 2, wildfire: 55, flood: 35, winter: 88, heat: 8, drought: 12, hail: 8, crime: 78, income: 86, nuclear: 5, coastal: 1, volcano: 85, landslide: 70, ag: 8, rail: 18, tsunami: 88 },
  AZ: { radon: 2, seismic: 28, tornado: 18, hurricane: 8, wildfire: 78, flood: 38, winter: 12, heat: 94, drought: 82, hail: 22, crime: 52, income: 72, nuclear: 48, coastal: 0, volcano: 18, landslide: 28, ag: 28, rail: 42, tsunami: 0 },
  AR: { radon: 2, seismic: 42, tornado: 78, hurricane: 12, wildfire: 28, flood: 58, winter: 22, heat: 74, drought: 40, hail: 48, crime: 72, income: 56, nuclear: 42, coastal: 0, volcano: 0, landslide: 18, ag: 62, rail: 58, tsunami: 0 },
  CA: { radon: 2, seismic: 88, tornado: 12, hurricane: 6, wildfire: 90, flood: 52, winter: 18, heat: 62, drought: 70, hail: 10, crime: 48, income: 91, nuclear: 38, coastal: 1, volcano: 42, landslide: 72, ag: 70, rail: 62, tsunami: 62 },
  CO: { radon: 1, seismic: 22, tornado: 48, hurricane: 2, wildfire: 72, flood: 40, winter: 62, heat: 28, drought: 55, hail: 82, crime: 50, income: 87, nuclear: 8, coastal: 0, volcano: 8, landslide: 48, ag: 42, rail: 55, tsunami: 0 },
  CT: { radon: 1, seismic: 14, tornado: 18, hurricane: 38, wildfire: 12, flood: 42, winter: 48, heat: 32, drought: 18, hail: 14, crime: 22, income: 90, nuclear: 52, coastal: 1, volcano: 0, landslide: 18, ag: 12, rail: 48, tsunami: 12 },
  DE: { radon: 2, seismic: 10, tornado: 22, hurricane: 48, wildfire: 10, flood: 55, winter: 32, heat: 42, drought: 20, hail: 16, crime: 44, income: 79, nuclear: 18, coastal: 1, volcano: 0, landslide: 8, ag: 28, rail: 52, tsunami: 18 },
  DC: { radon: 2, seismic: 16, tornado: 18, hurricane: 22, wildfire: 8, flood: 38, winter: 28, heat: 48, drought: 16, hail: 12, crime: 88, income: 101, nuclear: 12, coastal: 0, volcano: 0, landslide: 10, ag: 2, rail: 70, tsunami: 0 },
  FL: { radon: 3, seismic: 6, tornado: 42, hurricane: 96, wildfire: 32, flood: 78, winter: 4, heat: 86, drought: 28, hail: 18, crime: 42, income: 69, nuclear: 48, coastal: 1, volcano: 0, landslide: 6, ag: 48, rail: 42, tsunami: 28 },
  GA: { radon: 2, seismic: 14, tornado: 52, hurricane: 48, wildfire: 24, flood: 48, winter: 16, heat: 76, drought: 32, hail: 28, crime: 40, income: 71, nuclear: 55, coastal: 1, volcano: 0, landslide: 18, ag: 45, rail: 62, tsunami: 12 },
  HI: { radon: 3, seismic: 62, tornado: 6, hurricane: 42, wildfire: 38, flood: 48, winter: 2, heat: 48, drought: 30, hail: 4, crime: 28, income: 95, nuclear: 4, coastal: 1, volcano: 96, landslide: 55, ag: 22, rail: 8, tsunami: 90 },
  ID: { radon: 1, seismic: 38, tornado: 12, hurricane: 2, wildfire: 74, flood: 32, winter: 68, heat: 32, drought: 52, hail: 22, crime: 26, income: 70, nuclear: 22, coastal: 0, volcano: 18, landslide: 42, ag: 52, rail: 38, tsunami: 0 },
  IL: { radon: 1, seismic: 32, tornado: 68, hurricane: 4, wildfire: 14, flood: 52, winter: 55, heat: 52, drought: 28, hail: 48, crime: 48, income: 78, nuclear: 78, coastal: 0, volcano: 0, landslide: 12, ag: 72, rail: 88, tsunami: 0 },
  IN: { radon: 1, seismic: 22, tornado: 62, hurricane: 4, wildfire: 12, flood: 48, winter: 48, heat: 52, drought: 26, hail: 42, crime: 42, income: 67, nuclear: 42, coastal: 0, volcano: 0, landslide: 10, ag: 68, rail: 78, tsunami: 0 },
  IA: { radon: 1, seismic: 10, tornado: 72, hurricane: 2, wildfire: 12, flood: 55, winter: 62, heat: 48, drought: 42, hail: 70, crime: 30, income: 71, nuclear: 28, coastal: 0, volcano: 0, landslide: 8, ag: 92, rail: 72, tsunami: 0 },
  KS: { radon: 1, seismic: 14, tornado: 88, hurricane: 2, wildfire: 28, flood: 42, winter: 42, heat: 62, drought: 58, hail: 86, crime: 46, income: 70, nuclear: 32, coastal: 0, volcano: 0, landslide: 8, ag: 88, rail: 70, tsunami: 0 },
  KY: { radon: 2, seismic: 28, tornado: 58, hurricane: 6, wildfire: 18, flood: 58, winter: 32, heat: 58, drought: 28, hail: 32, crime: 38, income: 60, nuclear: 18, coastal: 0, volcano: 0, landslide: 32, ag: 48, rail: 62, tsunami: 0 },
  LA: { radon: 3, seismic: 12, tornado: 52, hurricane: 88, wildfire: 18, flood: 90, winter: 10, heat: 82, drought: 30, hail: 28, crime: 70, income: 58, nuclear: 38, coastal: 1, volcano: 0, landslide: 8, ag: 52, rail: 62, tsunami: 18 },
  ME: { radon: 1, seismic: 12, tornado: 8, hurricane: 22, wildfire: 18, flood: 32, winter: 72, heat: 18, drought: 14, hail: 10, crime: 12, income: 68, nuclear: 8, coastal: 1, volcano: 0, landslide: 22, ag: 22, rail: 22, tsunami: 18 },
  MD: { radon: 2, seismic: 14, tornado: 22, hurricane: 42, wildfire: 12, flood: 48, winter: 32, heat: 48, drought: 18, hail: 16, crime: 44, income: 98, nuclear: 42, coastal: 1, volcano: 0, landslide: 16, ag: 28, rail: 62, tsunami: 14 },
  MA: { radon: 1, seismic: 16, tornado: 14, hurricane: 42, wildfire: 10, flood: 40, winter: 52, heat: 32, drought: 16, hail: 12, crime: 28, income: 96, nuclear: 38, coastal: 1, volcano: 0, landslide: 18, ag: 12, rail: 58, tsunami: 16 },
  MI: { radon: 2, seismic: 10, tornado: 42, hurricane: 2, wildfire: 18, flood: 38, winter: 68, heat: 32, drought: 20, hail: 28, crime: 52, income: 69, nuclear: 62, coastal: 0, volcano: 0, landslide: 12, ag: 48, rail: 55, tsunami: 0 },
  MN: { radon: 1, seismic: 8, tornado: 52, hurricane: 2, wildfire: 22, flood: 42, winter: 82, heat: 32, drought: 28, hail: 42, crime: 28, income: 84, nuclear: 48, coastal: 0, volcano: 0, landslide: 10, ag: 72, rail: 62, tsunami: 0 },
  MS: { radon: 3, seismic: 22, tornado: 74, hurricane: 62, wildfire: 22, flood: 62, winter: 16, heat: 80, drought: 36, hail: 32, crime: 38, income: 53, nuclear: 32, coastal: 1, volcano: 0, landslide: 12, ag: 58, rail: 52, tsunami: 10 },
  MO: { radon: 1, seismic: 48, tornado: 78, hurricane: 4, wildfire: 22, flood: 62, winter: 38, heat: 62, drought: 38, hail: 55, crime: 58, income: 65, nuclear: 42, coastal: 0, volcano: 0, landslide: 16, ag: 68, rail: 78, tsunami: 0 },
  MT: { radon: 1, seismic: 42, tornado: 22, hurricane: 2, wildfire: 72, flood: 32, winter: 78, heat: 22, drought: 48, hail: 32, crime: 42, income: 66, nuclear: 8, coastal: 0, volcano: 12, landslide: 38, ag: 58, rail: 42, tsunami: 0 },
  NE: { radon: 1, seismic: 10, tornado: 78, hurricane: 2, wildfire: 28, flood: 42, winter: 58, heat: 52, drought: 55, hail: 80, crime: 30, income: 72, nuclear: 28, coastal: 0, volcano: 0, landslide: 8, ag: 90, rail: 72, tsunami: 0 },
  NV: { radon: 2, seismic: 52, tornado: 8, hurricane: 2, wildfire: 70, flood: 28, winter: 28, heat: 78, drought: 72, hail: 12, crime: 48, income: 72, nuclear: 8, coastal: 0, volcano: 18, landslide: 28, ag: 12, rail: 32, tsunami: 0 },
  NH: { radon: 1, seismic: 14, tornado: 10, hurricane: 22, wildfire: 14, flood: 32, winter: 68, heat: 22, drought: 14, hail: 10, crime: 14, income: 90, nuclear: 42, coastal: 1, volcano: 0, landslide: 22, ag: 12, rail: 22, tsunami: 12 },
  NJ: { radon: 1, seismic: 14, tornado: 16, hurricane: 48, wildfire: 14, flood: 52, winter: 38, heat: 42, drought: 18, hail: 12, crime: 22, income: 97, nuclear: 62, coastal: 1, volcano: 0, landslide: 14, ag: 18, rail: 78, tsunami: 16 },
  NM: { radon: 1, seismic: 32, tornado: 22, hurricane: 4, wildfire: 68, flood: 32, winter: 28, heat: 62, drought: 78, hail: 28, crime: 80, income: 58, nuclear: 18, coastal: 0, volcano: 22, landslide: 22, ag: 28, rail: 38, tsunami: 0 },
  NY: { radon: 1, seismic: 22, tornado: 18, hurricane: 38, wildfire: 12, flood: 48, winter: 58, heat: 38, drought: 16, hail: 16, crime: 38, income: 81, nuclear: 58, coastal: 1, volcano: 0, landslide: 22, ag: 28, rail: 82, tsunami: 14 },
  NC: { radon: 2, seismic: 18, tornado: 42, hurricane: 62, wildfire: 22, flood: 52, winter: 22, heat: 62, drought: 28, hail: 22, crime: 40, income: 66, nuclear: 62, coastal: 1, volcano: 0, landslide: 28, ag: 42, rail: 55, tsunami: 18 },
  ND: { radon: 1, seismic: 6, tornado: 32, hurricane: 2, wildfire: 18, flood: 38, winter: 90, heat: 28, drought: 42, hail: 48, crime: 28, income: 74, nuclear: 8, coastal: 0, volcano: 0, landslide: 8, ag: 82, rail: 55, tsunami: 0 },
  OH: { radon: 1, seismic: 16, tornado: 52, hurricane: 4, wildfire: 12, flood: 48, winter: 52, heat: 48, drought: 22, hail: 32, crime: 38, income: 66, nuclear: 52, coastal: 0, volcano: 0, landslide: 14, ag: 55, rail: 72, tsunami: 0 },
  OK: { radon: 2, seismic: 28, tornado: 96, hurricane: 6, wildfire: 42, flood: 48, winter: 28, heat: 72, drought: 62, hail: 78, crime: 48, income: 61, nuclear: 8, coastal: 0, volcano: 0, landslide: 10, ag: 70, rail: 62, tsunami: 0 },
  OR: { radon: 2, seismic: 72, tornado: 8, hurricane: 4, wildfire: 78, flood: 42, winter: 32, heat: 28, drought: 38, hail: 8, crime: 36, income: 76, nuclear: 8, coastal: 1, volcano: 72, landslide: 68, ag: 42, rail: 42, tsunami: 72 },
  PA: { radon: 1, seismic: 14, tornado: 28, hurricane: 22, wildfire: 12, flood: 48, winter: 48, heat: 38, drought: 18, hail: 18, crime: 36, income: 73, nuclear: 72, coastal: 0, volcano: 0, landslide: 22, ag: 38, rail: 82, tsunami: 8 },
  RI: { radon: 2, seismic: 12, tornado: 10, hurricane: 48, wildfire: 8, flood: 45, winter: 42, heat: 32, drought: 14, hail: 8, crime: 24, income: 81, nuclear: 8, coastal: 1, volcano: 0, landslide: 12, ag: 8, rail: 32, tsunami: 16 },
  SC: { radon: 3, seismic: 28, tornado: 38, hurricane: 72, wildfire: 22, flood: 55, winter: 14, heat: 74, drought: 32, hail: 18, crime: 52, income: 64, nuclear: 68, coastal: 1, volcano: 0, landslide: 16, ag: 38, rail: 48, tsunami: 16 },
  SD: { radon: 1, seismic: 8, tornado: 48, hurricane: 2, wildfire: 28, flood: 36, winter: 78, heat: 38, drought: 48, hail: 58, crime: 42, income: 70, nuclear: 8, coastal: 0, volcano: 0, landslide: 8, ag: 78, rail: 48, tsunami: 0 },
  TN: { radon: 2, seismic: 38, tornado: 68, hurricane: 10, wildfire: 22, flood: 52, winter: 28, heat: 64, drought: 30, hail: 32, crime: 68, income: 65, nuclear: 48, coastal: 0, volcano: 0, landslide: 28, ag: 42, rail: 62, tsunami: 0 },
  TX: { radon: 3, seismic: 16, tornado: 70, hurricane: 72, wildfire: 58, flood: 62, winter: 18, heat: 88, drought: 68, hail: 72, crime: 44, income: 73, nuclear: 42, coastal: 1, volcano: 4, landslide: 16, ag: 75, rail: 72, tsunami: 14 },
  UT: { radon: 1, seismic: 48, tornado: 12, hurricane: 2, wildfire: 62, flood: 32, winter: 48, heat: 42, drought: 58, hail: 18, crime: 26, income: 87, nuclear: 8, coastal: 0, volcano: 12, landslide: 42, ag: 22, rail: 38, tsunami: 0 },
  VT: { radon: 1, seismic: 12, tornado: 8, hurricane: 12, wildfire: 12, flood: 32, winter: 72, heat: 18, drought: 12, hail: 8, crime: 16, income: 74, nuclear: 18, coastal: 0, volcano: 0, landslide: 22, ag: 22, rail: 18, tsunami: 0 },
  VA: { radon: 2, seismic: 18, tornado: 28, hurricane: 42, wildfire: 18, flood: 42, winter: 28, heat: 52, drought: 22, hail: 16, crime: 24, income: 87, nuclear: 58, coastal: 1, volcano: 0, landslide: 28, ag: 32, rail: 58, tsunami: 12 },
  WA: { radon: 2, seismic: 78, tornado: 8, hurricane: 4, wildfire: 62, flood: 42, winter: 32, heat: 22, drought: 28, hail: 8, crime: 34, income: 91, nuclear: 28, coastal: 1, volcano: 82, landslide: 72, ag: 48, rail: 48, tsunami: 74 },
  WV: { radon: 1, seismic: 12, tornado: 18, hurricane: 8, wildfire: 16, flood: 58, winter: 42, heat: 32, drought: 16, hail: 12, crime: 32, income: 55, nuclear: 8, coastal: 0, volcano: 0, landslide: 48, ag: 22, rail: 62, tsunami: 0 },
  WI: { radon: 1, seismic: 8, tornado: 42, hurricane: 2, wildfire: 18, flood: 38, winter: 72, heat: 32, drought: 22, hail: 32, crime: 32, income: 72, nuclear: 42, coastal: 0, volcano: 0, landslide: 10, ag: 68, rail: 58, tsunami: 0 },
  WY: { radon: 1, seismic: 28, tornado: 28, hurricane: 2, wildfire: 58, flood: 28, winter: 72, heat: 22, drought: 48, hail: 38, crime: 24, income: 73, nuclear: 8, coastal: 0, volcano: 22, landslide: 28, ag: 48, rail: 48, tsunami: 0 },
  PR: { radon: 3, seismic: 48, tornado: 8, hurricane: 90, wildfire: 12, flood: 70, winter: 2, heat: 78, drought: 22, hail: 4, crime: 58, income: 24, nuclear: 4, coastal: 1, volcano: 8, landslide: 52, ag: 28, rail: 8, tsunami: 48 },
};

export const PLANTS = [
  { name: "Diablo Canyon", lat: 35.211, lon: -120.855, st: "CA" },
  { name: "Palo Verde", lat: 33.389, lon: -112.865, st: "AZ" },
  { name: "Comanche Peak", lat: 32.298, lon: -97.785, st: "TX" },
  { name: "South Texas Project", lat: 28.795, lon: -96.048, st: "TX" },
  { name: "Vogtle", lat: 33.143, lon: -81.762, st: "GA" },
  { name: "Oconee", lat: 34.794, lon: -82.898, st: "SC" },
  { name: "Catawba", lat: 35.051, lon: -81.07, st: "SC" },
  { name: "McGuire", lat: 35.433, lon: -80.948, st: "NC" },
  { name: "Brunswick", lat: 33.958, lon: -78.011, st: "NC" },
  { name: "Turkey Point", lat: 25.434, lon: -80.331, st: "FL" },
  { name: "St. Lucie", lat: 27.349, lon: -80.246, st: "FL" },
  { name: "Browns Ferry", lat: 34.704, lon: -87.119, st: "AL" },
  { name: "Watts Bar", lat: 35.602, lon: -84.79, st: "TN" },
  { name: "Sequoyah", lat: 35.227, lon: -85.092, st: "TN" },
  { name: "Grand Gulf", lat: 32.007, lon: -91.048, st: "MS" },
  { name: "River Bend", lat: 30.757, lon: -91.333, st: "LA" },
  { name: "Waterford", lat: 29.995, lon: -90.471, st: "LA" },
  { name: "Arkansas Nuclear One", lat: 35.311, lon: -93.231, st: "AR" },
  { name: "Callaway", lat: 38.762, lon: -91.782, st: "MO" },
  { name: "Wolf Creek", lat: 38.239, lon: -95.689, st: "KS" },
  { name: "Cooper", lat: 40.362, lon: -95.641, st: "NE" },
  { name: "Braidwood", lat: 41.244, lon: -88.229, st: "IL" },
  { name: "Byron", lat: 42.074, lon: -89.282, st: "IL" },
  { name: "Dresden", lat: 41.39, lon: -88.27, st: "IL" },
  { name: "LaSalle", lat: 41.246, lon: -88.669, st: "IL" },
  { name: "Clinton", lat: 40.172, lon: -88.835, st: "IL" },
  { name: "Point Beach", lat: 44.281, lon: -87.537, st: "WI" },
  { name: "Prairie Island", lat: 44.622, lon: -92.633, st: "MN" },
  { name: "Monticello", lat: 45.333, lon: -93.849, st: "MN" },
  { name: "Fermi", lat: 41.963, lon: -83.258, st: "MI" },
  { name: "Perry", lat: 41.801, lon: -81.144, st: "OH" },
  { name: "Davis-Besse", lat: 41.597, lon: -83.086, st: "OH" },
  { name: "Beaver Valley", lat: 40.623, lon: -80.431, st: "PA" },
  { name: "Limerick", lat: 40.227, lon: -75.587, st: "PA" },
  { name: "Peach Bottom", lat: 39.758, lon: -76.268, st: "PA" },
  { name: "Susquehanna", lat: 41.092, lon: -76.147, st: "PA" },
  { name: "Calvert Cliffs", lat: 38.434, lon: -76.442, st: "MD" },
  { name: "North Anna", lat: 38.061, lon: -77.79, st: "VA" },
  { name: "Surry", lat: 37.166, lon: -76.698, st: "VA" },
  { name: "Millstone", lat: 41.311, lon: -72.169, st: "CT" },
  { name: "Seabrook", lat: 42.899, lon: -70.851, st: "NH" },
  { name: "Nine Mile Point", lat: 43.521, lon: -76.41, st: "NY" },
  { name: "Indian Point region", lat: 41.27, lon: -73.952, st: "NY" },
  { name: "Salem / Hope Creek", lat: 39.463, lon: -75.536, st: "NJ" },
  { name: "Columbia Generating", lat: 46.471, lon: -119.334, st: "WA" },
];

export const AIRPORTS = [
  { name: "ATL", lat: 33.64, lon: -84.428 },
  { name: "DFW", lat: 32.9, lon: -97.04 },
  { name: "DEN", lat: 39.857, lon: -104.674 },
  { name: "ORD", lat: 41.974, lon: -87.907 },
  { name: "LAX", lat: 33.943, lon: -118.408 },
  { name: "CLT", lat: 35.214, lon: -80.943 },
  { name: "MCO", lat: 28.431, lon: -81.308 },
  { name: "LAS", lat: 36.08, lon: -115.152 },
  { name: "PHX", lat: 33.434, lon: -112.012 },
  { name: "MIA", lat: 25.796, lon: -80.287 },
  { name: "SEA", lat: 47.45, lon: -122.309 },
  { name: "IAH", lat: 29.984, lon: -95.341 },
  { name: "JFK", lat: 40.64, lon: -73.779 },
  { name: "EWR", lat: 40.69, lon: -74.174 },
  { name: "SFO", lat: 37.619, lon: -122.375 },
  { name: "MSP", lat: 44.882, lon: -93.222 },
  { name: "DTW", lat: 42.212, lon: -83.353 },
  { name: "BOS", lat: 42.365, lon: -71.01 },
  { name: "PHL", lat: 39.872, lon: -75.241 },
  { name: "LGA", lat: 40.777, lon: -73.872 },
  { name: "BWI", lat: 39.176, lon: -76.668 },
  { name: "DCA", lat: 38.852, lon: -77.038 },
  { name: "IAD", lat: 38.944, lon: -77.456 },
  { name: "SLC", lat: 40.789, lon: -111.98 },
  { name: "SAN", lat: 32.734, lon: -117.19 },
  { name: "TPA", lat: 27.975, lon: -82.533 },
  { name: "PDX", lat: 45.589, lon: -122.597 },
  { name: "HNL", lat: 21.321, lon: -157.924 },
  { name: "ANC", lat: 61.174, lon: -149.996 },
  { name: "MSY", lat: 29.993, lon: -90.258 },
];

export function profileFor(abbr: string): StateProfile {
  return STATES[abbr] ?? STATES.KS;
}
