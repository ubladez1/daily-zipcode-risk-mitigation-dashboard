import { useEffect, useId, useRef, useState } from "react";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatKm, toMiles } from "@/lib/utils";
import { aqiBand, toneClass } from "@/lib/risk/tone";
import type { FieldMark, Place } from "@/lib/risk/types";

const KIND_LABEL: Record<FieldMark["kind"], string> = {
  quake: "Quake",
  fire: "Fire",
  storm: "Storm",
  cyclone: "Cyclone",
  volcano: "Volcano",
  air: "Air",
  civil: "Civil",
};

type MapBits = {
  map: LeafletMap;
  marks: LayerGroup;
  spoke: LayerGroup;
  rings: LayerGroup;
  L: typeof import("leaflet");
};

function token(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

const M_PER_MI = 1609.344;
const DEG_PER_MI = 1 / 69.17;

function ringsFor(rangeMi: number) {
  if (rangeMi >= 500) return [125, 250, 375, 500];
  if (rangeMi >= 250) return [50, 125, 200, 250];
  return [50, 100, 150, 200];
}

function paintMarks(
  bits: MapBits,
  place: Place,
  marks: FieldMark[],
  selected: FieldMark | null,
  onPick: (id: string) => void,
) {
  const { L, marks: layer, spoke } = bits;
  layer.clearLayers();
  spoke.clearLayers();
  const accent = token("--color-accent", "#c5cdd8");
  if (selected) {
    L.polyline(
      [
        [place.lat, place.lon],
        [selected.lat, selected.lon],
      ],
      { color: accent, weight: 1.25, opacity: 0.45, interactive: false },
    ).addTo(spoke);
  }
  for (const m of marks) {
    const on = selected != null && m.id === selected.id;
    const icon = L.divIcon({
      className: "vigil-mark-wrap",
      html: `<span class="vigil-mark vigil-mark-${m.kind}${on ? " is-active" : ""}"></span>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    L.marker([m.lat, m.lon], { icon, title: `${KIND_LABEL[m.kind]} ${m.label}` })
      .on("click", () => onPick(m.id))
      .addTo(layer);
  }
}

export function GeoField({
  place,
  marks,
  air,
}: {
  place: Place;
  marks: FieldMark[];
  air?: { aqi: number; pm25?: number };
}) {
  const gid = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const bitsRef = useRef<MapBits | null>(null);
  const [ready, setReady] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const farthestMi = marks.reduce((m, x) => Math.max(m, toMiles(x.km)), 0);
  const range = farthestMi > 280 ? 500 : farthestMi > 175 ? 250 : 200;
  const selected = marks.find((m) => m.id === active) ?? marks[0] ?? null;
  const airInfo = air?.aqi != null ? aqiBand(air.aqi) : null;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let map: LeafletMap | undefined;

    (async () => {
      const leaflet = await import("leaflet");
      const L = leaflet.default;
      if (cancelled || !hostRef.current) return;

      map = L.map(host, {
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: true,
        minZoom: 5,
        maxZoom: 12,
        zoomSnap: 0.25,
      });
      map.attributionControl.setPrefix(false);
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        {
          attribution:
            'Tiles © <a href="https://www.esri.com/">Esri</a> · OSM, USGS, NOAA',
          maxZoom: 16,
        },
      ).addTo(map);

      const rings = L.layerGroup().addTo(map);
      const spoke = L.layerGroup().addTo(map);
      const markLayer = L.layerGroup().addTo(map);
      const bits: MapBits = { map, marks: markLayer, spoke, rings, L };
      bitsRef.current = bits;

      const accent = token("--color-accent", "#c5cdd8");
      const ringColor = token("--color-border-strong", "#3a3b42");
      for (const mi of ringsFor(range)) {
        L.circle([place.lat, place.lon], {
          radius: mi * M_PER_MI,
          color: ringColor,
          weight: mi === range ? 1.4 : 1,
          fill: false,
          interactive: false,
          opacity: 0.85,
        }).addTo(rings);
      }
      L.circleMarker([place.lat, place.lon], {
        radius: 5,
        color: accent,
        weight: 2,
        fillColor: accent,
        fillOpacity: 1,
        interactive: false,
      }).addTo(rings);

      const pad = range * DEG_PER_MI;
      const lonPad = pad / Math.max(0.2, Math.cos((place.lat * Math.PI) / 180));
      map.fitBounds(
        [
          [place.lat - pad, place.lon - lonPad],
          [place.lat + pad, place.lon + lonPad],
        ],
        { padding: [18, 18], maxZoom: 9, animate: false },
      );
      if (!cancelled) setReady((n) => n + 1);
    })();

    return () => {
      cancelled = true;
      bitsRef.current = null;
      map?.remove();
    };
  }, [place.lat, place.lon, range]);

  useEffect(() => {
    const bits = bitsRef.current;
    if (!bits) return;
    paintMarks(bits, place, marks, selected, setActive);
  }, [ready, marks, selected, place]);

  return (
    <section aria-labelledby={`${gid}-title`} className="mt-6 overflow-hidden rounded-lg border border-border bg-bg-elevated">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="relative min-h-96 border-b border-border bg-bg lg:border-b-0 lg:border-r">
          <div
            ref={hostRef}
            className="vigil-field absolute inset-0"
            role="img"
            aria-label={`Map of ${marks.length} hazard mark${marks.length === 1 ? "" : "s"} within ${range} miles of ${place.city}. The nearest are listed beside the map.`}
          />
          {air && airInfo ? (
            <p className={`vigil-aqi-chip ${toneClass(airInfo.level)}`}>
              AQI {Math.round(air.aqi)} · {airInfo.label}
              {air.pm25 != null ? ` · PM2.5 ${air.pm25.toFixed(0)}` : ""}
            </p>
          ) : null}
        </div>
        <aside className="flex flex-col p-4 sm:p-5">
          <p className="text-xs uppercase tracking-widest text-muted">Local field</p>
          <h2 id={`${gid}-title`} className="mt-1 font-display text-2xl leading-tight">
            {range} mi
          </h2>
          <p className="mt-1 text-sm text-muted">
            {place.city}, {place.stateAbbr}
          </p>
          <ul className="mt-3 flex flex-wrap gap-3 text-xs text-subtle">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-elevated" /> Quake
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rotate-45 bg-high" /> Fire
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-0 border-x-4 border-b-[7px] border-x-transparent border-b-watch" />{" "}
              Storm
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-critical" /> Cyclone
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-0 border-x-4 border-b-[7px] border-x-transparent border-b-high" />{" "}
              Volcano
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-sm bg-watch" /> Air
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-sm bg-critical" /> Civil
            </li>
          </ul>
          {marks.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Quiet inside this ring.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {marks.slice(0, 6).map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    className={`flex min-h-11 w-full items-start justify-between gap-3 py-2 text-left ${
                      m.id === (selected?.id ?? "") ? "text-fg" : "text-muted hover:text-fg"
                    }`}
                    onMouseEnter={() => setActive(m.id)}
                    onFocus={() => setActive(m.id)}
                    onClick={() => setActive(m.id)}
                  >
                    <span>
                      <span className="font-mono text-xs uppercase tracking-wide text-subtle">
                        {KIND_LABEL[m.kind]}
                      </span>
                      <span className="mt-0.5 block text-sm text-fg">{m.label}</span>
                      {m.detail ? (
                        <span className="mt-0.5 block text-xs text-subtle">{m.detail}</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-subtle">
                      {m.km === 0 ? "here" : formatKm(m.km)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </section>
  );
}
