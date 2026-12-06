import { Badge } from "@/components/ui/badge";
import { BasisChip, DegradedChip } from "@/components/dashboard/basis-chip";
import { toneClass } from "@/lib/risk/tone";
import type { RiskScore } from "@/lib/risk/types";

export function RiskList({
  risks,
  onSelect,
}: {
  risks: RiskScore[];
  onSelect: (risk: RiskScore, trigger: HTMLElement) => void;
}) {
  if (!risks.length) {
    return (
      <p className="px-1 py-8 text-sm text-muted">
        Nothing in this slice is elevated. Open the catalog for the full picture.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {risks.map((r) => (
        <li key={r.id}>
          <button
            type="button"
            onClick={(e) => onSelect(r, e.currentTarget)}
            aria-haspopup="dialog"
            aria-label={`${r.label}: ${r.score} of 100, ${r.level}. Basis: ${r.basis}. Open details.`}
            className="flex w-full items-start gap-4 px-1 py-3.5 text-left hover:bg-bg-subtle/60"
          >
            <div className={`w-10 shrink-0 font-mono text-lg tabular-nums ${toneClass(r.level)}`} aria-hidden="true">
              {r.score}
            </div>
            <div className="min-w-0 flex-1" aria-hidden="true">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-fg">{r.label}</span>
                <Badge tone={r.level}>{r.level}</Badge>
                <BasisChip basis={r.basis} />
                <DegradedChip degraded={r.degraded} />
              </div>
              <p className="mt-1 line-clamp-2 text-sm text-muted">{r.why}</p>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
