import { Radio } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { XBadge } from "@/components/dashboard/x-danger";
import { toneClass } from "@/lib/risk/tone";
import { levelFor, type WorldMonitor, type XScan } from "@/lib/risk/types";

function relTime(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return iso.slice(0, 10);
  const h = Math.max(0, Math.round((Date.now() - t) / 3600000));
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export function WorldPanel({
  data,
  error,
  xScan,
  xBusy,
  onScanX,
}: {
  data: WorldMonitor | null;
  error?: boolean;
  xScan?: XScan | null;
  xBusy?: boolean;
  onScanX?: () => void;
}) {
  if (error) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-border bg-bg-elevated p-5">
        <p className="text-sm text-muted">
          World Monitor could not reach one or more global feeds. Local ZIP scoring still works.
        </p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-border bg-bg-elevated p-5">
        <p className="text-sm text-muted">World Monitor is reading global feeds…</p>
      </div>
    );
  }

  return (
    <section className="rounded-[var(--radius-lg)] border border-border bg-bg-elevated p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted">World Monitor</p>
          <h2 className="mt-1 font-display text-2xl leading-tight">Global pulse</h2>
        </div>
        <div className="text-right">
          <div className={`font-mono text-3xl tabular-nums ${toneClass(data.level)}`}>
            {data.score}
          </div>
          <Badge tone={data.level}>{data.level}</Badge>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">{data.summary}</p>
      {onScanX ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={xBusy} onClick={onScanX}>
            <Radio />
            Live X
          </Button>
          {xScan ? <XBadge scan={xScan} /> : <Badge tone="mute">Connect X</Badge>}
        </div>
      ) : null}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {data.pulses.map((p) => (
          <div key={p.id} className="rounded-[var(--radius-sm)] bg-bg-subtle px-3 py-2">
            <div className="text-[10px] uppercase tracking-[0.14em] text-subtle">{p.label}</div>
            <div className={`mt-1 font-mono text-sm tabular-nums ${toneClass(p.tone)}`}>{p.value}</div>
          </div>
        ))}
      </div>
      <ul className="mt-4 divide-y divide-border">
        {data.events.slice(0, 12).map((e) => {
          const lvl = levelFor(e.severity);
          return (
            <li key={e.id} className="py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {e.href ? (
                    <a
                      href={e.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-medium text-fg hover:underline"
                    >
                      {e.title}
                    </a>
                  ) : (
                    <p className="text-sm font-medium">{e.title}</p>
                  )}
                  <p className="mt-1 text-xs text-subtle">
                    {e.source} · {e.category} · {relTime(e.when)}
                  </p>
                </div>
                <span className={`shrink-0 font-mono text-sm tabular-nums ${toneClass(lvl.id)}`}>
                  {Math.round(e.severity)}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
