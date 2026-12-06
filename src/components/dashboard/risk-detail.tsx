import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BasisChip, DegradedChip } from "@/components/dashboard/basis-chip";
import { toneClass } from "@/lib/risk/tone";
import { BASIS_LABEL, DOMAINS, type RiskScore } from "@/lib/risk/types";

export function RiskDetail({
  risk,
  onClose,
}: {
  risk: RiskScore | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!risk) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      // Keep focus inside the dialog.
      const items = panel.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [risk, onClose]);

  if (!risk) return null;
  const domain = DOMAINS.find((d) => d.id === risk.domain);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-bg/70" aria-hidden="true" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-[var(--radius-xl)] border border-border bg-bg-elevated p-5 sm:max-w-lg sm:rounded-[var(--radius-xl)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted">{domain?.label ?? risk.domain}</p>
            <h2 id={titleId} className="mt-1 font-display text-2xl leading-tight">
              {risk.label}
            </h2>
          </div>
          <Button ref={closeBtn} variant="ghost" size="icon" onClick={onClose} aria-label="Close details">
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <span className={`font-display text-5xl tabular-nums leading-none ${toneClass(risk.level)}`}>
            {risk.score}
            <span className="sr-only"> out of 100</span>
          </span>
          <Badge tone={risk.level}>{risk.level}</Badge>
          <BasisChip basis={risk.basis} />
          <DegradedChip degraded={risk.degraded} />
        </div>
        <p className="mt-4 text-sm text-muted">{risk.why}</p>
        <p className="mt-2 text-xs text-subtle">
          Basis today: {BASIS_LABEL[risk.basis].long.toLowerCase()}.
          {risk.degraded?.length
            ? ` ${risk.degraded.map((d) => `${d.label} ${d.state === "failed" ? "did not load" : "is a cached copy"}`).join("; ")}, so this may understate the live picture.`
            : ""}
        </p>
        <h3 className="mt-6 text-[11px] font-medium uppercase tracking-[0.18em] text-muted">Mitigation</h3>
        <ol className="mt-2 list-decimal space-y-2 pl-4 text-sm">
          {risk.mitigation.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ol>
        <p className="mt-6 text-xs text-subtle">Sources: {risk.sources.join(" · ")}</p>
      </div>
    </div>
  );
}
