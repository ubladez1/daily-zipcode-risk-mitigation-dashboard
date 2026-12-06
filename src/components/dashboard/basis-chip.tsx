import { BASIS_LABEL, type Basis, type RiskScore } from "@/lib/risk/types";

const STYLE: Record<Basis, string> = {
  live: "border-fg/40 text-fg",
  local: "border-border-strong text-muted",
  state: "border-dashed border-border-strong text-subtle",
  national: "border-dashed border-border-strong text-subtle",
};

/** What today's number rests on, in words (never color alone). */
export function BasisChip({ basis }: { basis: Basis }) {
  const { short, long } = BASIS_LABEL[basis];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-1.5 py-px text-[10px] font-medium uppercase tracking-wide ${STYLE[basis]}`}
      title={long}
    >
      {basis === "live" ? (
        <span aria-hidden="true" className="mr-1 inline-block size-1.5 rounded-full bg-fg" />
      ) : null}
      {short}
      <span className="sr-only"> — {long}</span>
    </span>
  );
}

export function DegradedChip({ degraded }: { degraded: RiskScore["degraded"] }) {
  if (!degraded?.length) return null;
  const failed = degraded.some((d) => d.state === "failed");
  return (
    <span
      className="inline-flex items-center rounded-full border border-elevated/50 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-elevated"
      title={degraded.map((d) => `${d.label}: ${d.state}`).join("; ")}
    >
      {failed ? "Feed down" : "Stale feed"}
      <span className="sr-only">: {degraded.map((d) => `${d.label} ${d.state}`).join(", ")}</span>
    </span>
  );
}
