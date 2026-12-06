import { toneFill } from "@/lib/risk/tone";
import { BASIS_LABEL, type Basis, type Confidence, type LevelId } from "@/lib/risk/types";

const ORDER: Basis[] = ["live", "local", "state", "national"];

export function ScoreDial({
  score,
  level,
  label,
  confidence = "full",
  background,
  basisCounts,
}: {
  score: number;
  level: LevelId;
  label: string;
  confidence?: Confidence;
  /** Calm-day index with every live feed removed. */
  background?: number;
  basisCounts?: Record<Basis, number>;
}) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  const color = toneFill(level);
  const partial = confidence !== "full";
  const bgAngle = background != null ? (background / 100) * 360 : null;
  const rounded = Math.round(score);
  const spoken =
    `Daily risk index ${partial ? "at least " : ""}${rounded} out of 100, ${label}.` +
    (background != null ? ` Background index without live feeds: ${Math.round(background)}.` : "") +
    (partial ? " Some key feeds are unavailable." : "");

  return (
    <figure className="mx-auto flex flex-col items-center">
      <div className="relative grid size-44 place-items-center sm:size-52" role="img" aria-label={spoken}>
        <svg viewBox="0 0 140 140" className="size-full -rotate-90" aria-hidden="true">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="color-mix(in oklab, var(--color-fg) 10%, transparent)"
            strokeWidth="8"
          />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c - dash}`}
            opacity={partial ? 0.55 : 1}
          />
          {partial ? (
            // Dashed outer ring: the reading is a floor, not a full score.
            <circle
              cx="70"
              cy="70"
              r={66}
              fill="none"
              stroke="var(--color-elevated)"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />
          ) : null}
          {bgAngle != null ? (
            <line
              x1="70"
              y1="10"
              x2="70"
              y2="22"
              stroke="var(--color-fg)"
              strokeWidth="2"
              transform={`rotate(${bgAngle + 90} 70 70)`}
            />
          ) : null}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center" aria-hidden="true">
          <div>
            <div className="font-display text-5xl leading-none tracking-tight tabular-nums sm:text-6xl">
              {partial ? <span className="mr-0.5 align-top text-2xl text-muted">≥</span> : null}
              {rounded}
            </div>
            <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.18em] text-muted">{label}</div>
            {partial ? (
              <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-elevated">Partial data</div>
            ) : null}
          </div>
        </div>
      </div>
      {background != null || basisCounts ? (
        <figcaption className="mt-3 max-w-[15rem] text-center text-[11px] leading-snug text-subtle">
          {background != null ? (
            <span className="block">
              Background {Math.round(background)} (tick) · live feeds{" "}
              {rounded - Math.round(background) >= 0 ? "+" : "−"}
              {Math.abs(rounded - Math.round(background))}
            </span>
          ) : null}
          {basisCounts ? (
            <span className="mt-0.5 block">
              {ORDER.filter((b) => basisCounts[b] > 0)
                .map((b) => `${basisCounts[b]} ${BASIS_LABEL[b].short.toLowerCase()}`)
                .join(" · ")}
            </span>
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
