import { Badge } from "@/components/ui/badge";
import { toneClass } from "@/lib/risk/tone";
import { levelFor, type XScan } from "@/lib/risk/types";

export function XDangerList({ scan }: { scan: XScan }) {
  return (
    <div>
      <p className="text-sm text-muted">{scan.pulse}</p>
      {scan.signals.length ? (
        <ul className="mt-3 divide-y divide-border">
          {scan.signals.map((s, i) => {
            const lvl = levelFor(s.severity);
            return (
              <li key={`${s.title}-${i}`} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {s.href ? (
                      <a
                        href={s.href}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-fg hover:underline"
                      >
                        {s.title}
                      </a>
                    ) : (
                      <p className="text-sm font-medium">{s.title}</p>
                    )}
                    <p className="mt-1 text-xs text-subtle">
                      X · {s.category}
                      {s.where ? ` · ${s.where}` : ""}
                    </p>
                    {s.why ? <p className="mt-1 text-sm text-muted">{s.why}</p> : null}
                  </div>
                  <span className={`shrink-0 font-mono text-sm tabular-nums ${toneClass(lvl.id)}`}>
                    {Math.round(s.severity)}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-subtle">
          {scan.ok
            ? "No public-safety posts in the last ~12 hours."
            : scan.note ?? "Scan did not complete."}
        </p>
      )}
    </div>
  );
}

export function XBadge({ scan }: { scan: XScan }) {
  if (scan.needsX) return <Badge tone="mute">Connect X</Badge>;
  if (!scan.ok) return <Badge tone="high">X failed</Badge>;
  const n = scan.signals.length;
  const top = n ? Math.max(...scan.signals.map((s) => s.severity)) : 0;
  const tone = n ? levelFor(top).id : "clear";
  return <Badge tone={tone}>{n ? `${n} on X` : "X quiet"}</Badge>;
}
