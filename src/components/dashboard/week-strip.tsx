import { toneClass } from "@/lib/risk/tone";
import type { WeekDay } from "@/lib/risk/types";

const SPC_NAME: Record<string, string> = {
  TSTM: "general thunder",
  MRGL: "marginal",
  SLGT: "slight",
  ENH: "enhanced",
  MDT: "moderate",
  HIGH: "high",
};

export function WeekStrip({ days, forecastDown }: { days: WeekDay[]; forecastDown?: boolean }) {
  return (
    <section aria-labelledby="week-heading" className="mt-6 overflow-hidden rounded-lg border border-border bg-bg-elevated">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-4">
        <h2 id="week-heading" className="text-xs uppercase tracking-widest text-muted">
          7-day
        </h2>
        <p className="text-[10px] uppercase tracking-[0.14em] text-subtle">NWS 7-day forecast · SPC Day 1–3 outlook</p>
      </div>
      {!days.length ? (
        <p className="px-4 pb-4 pt-3 text-sm text-muted">
          {forecastDown ? "The NWS forecast did not load, so the 7-day strip is unavailable." : "No forecast periods for this point."}
        </p>
      ) : (
        <ol
          className="mt-3 grid divide-x divide-border border-t border-border"
          style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
        >
          {days.map((d) => {
            const spoken = [
              d.label === "Today" ? "Today" : d.date,
              d.high != null ? `high ${Math.round(d.high)}°F` : null,
              d.low != null ? `low ${Math.round(d.low)}°F` : null,
              d.forecast,
              `tag ${d.tag} (${d.tagSource})`,
              d.spc ? `SPC ${SPC_NAME[d.spc] ?? d.spc} risk` : null,
            ]
              .filter(Boolean)
              .join(", ");
            return (
              <li key={d.date} className="min-w-0 px-1.5 py-3 text-center sm:px-2" aria-label={spoken} title={d.forecast}>
                <p className="font-mono text-xs uppercase tracking-wide text-subtle" aria-hidden="true">
                  {d.label}
                </p>
                <p className="mt-1 font-mono text-lg tabular-nums leading-none" aria-hidden="true">
                  {d.high != null ? `${Math.round(d.high)}°` : "—"}
                </p>
                {d.low != null ? (
                  <p className="mt-1 font-mono text-xs tabular-nums text-subtle" aria-hidden="true">
                    {Math.round(d.low)}°
                  </p>
                ) : null}
                <p className={`mt-2 truncate text-xs ${toneClass(d.level)}`} aria-hidden="true">
                  {d.tag}
                </p>
                {d.spc ? (
                  <p className="mt-0.5 font-mono text-[10px] uppercase text-subtle" aria-hidden="true">
                    SPC {d.spc}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
