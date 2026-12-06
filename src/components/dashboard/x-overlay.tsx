import { Radio, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { XDangerList } from "@/components/dashboard/x-danger";
import { signIn } from "@/lib/auth/client";
import { SignInGate } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { getXLink } from "@/lib/risk/assess";
import type { XScan } from "@/lib/risk/types";

const WINDOW_MS = 12 * 60 * 1000;
const X_PROVIDER = "grok-x";

function windowOpen(scan: XScan | null) {
  if (!scan?.ok) return false;
  const t = Date.parse(scan.scannedAt);
  return Number.isFinite(t) && Date.now() - t < WINDOW_MS;
}

export function XConnectOverlay({
  open,
  scope,
  place,
  scan,
  busy,
  onClose,
  onScan,
}: {
  open: boolean;
  scope: "zip" | "world";
  place?: { city: string; zip: string };
  scan: XScan | null;
  busy: boolean;
  onClose: () => void;
  onScan: () => void;
}) {
  const { user } = useCurrentUserState();
  const linkQ = useQuery({
    queryKey: ["x-link", user?.id ?? "out"],
    queryFn: () => getXLink(),
    enabled: open && !!user,
    retry: false,
    staleTime: 30_000,
  });

  if (!open) return null;

  const xConnected = linkQ.data?.xConnected === true;
  const live = windowOpen(scan);
  const where = scope === "zip" && place ? `${place.city} ${place.zip}` : "World Monitor";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="vigil-scrim absolute inset-0 bg-bg/70" aria-hidden="true" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="x-overlay-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        className="vigil-sheet relative z-10 max-h-[88vh] w-full overflow-y-auto rounded-t-[var(--radius-xl)] border border-border bg-bg-elevated p-5 sm:max-w-lg sm:rounded-[var(--radius-xl)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted">Live X</p>
            <h2 id="x-overlay-title" className="mt-1 font-display text-2xl leading-tight">
              {xConnected ? "Scan public-safety posts" : "Connect your X account"}
            </h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close" autoFocus>
            <X aria-hidden="true" />
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted">{where}</p>
        <p className="mt-4 text-sm text-muted">
          Scan police, fire, OEM, and NWS posts from the last ~12 hours with your X account. ZIP
          scores and World Monitor stay free.
        </p>

        {busy ? (
          <div className="mt-5 rounded-[var(--radius-md)] border border-border bg-bg-subtle px-4 py-3">
            <p className="text-[10px] uppercase tracking-[0.14em] text-subtle">Live from X</p>
            <p className="mt-2 text-sm text-muted">Reading official posts…</p>
          </div>
        ) : null}

        {!busy && scan && !scan.needsX ? (
          <div className="mt-5 rounded-[var(--radius-md)] border border-border bg-bg-subtle px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-subtle">Live from X</p>
              {scan.ok ? <Badge tone="watch">Open window</Badge> : <Badge tone="high">Failed</Badge>}
            </div>
            <div className="mt-2">
              <XDangerList scan={scan} />
            </div>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2">
          {live ? (
            <Button type="button" onClick={onClose}>
              Done
            </Button>
          ) : (
            <SignInGate
              fallback={
                <div className="space-y-3">
                  <p className="text-sm text-muted">Connect X to run a scan on your account.</p>
                  <Button
                    type="button"
                    className="w-full"
                    onClick={() => signIn(X_PROVIDER, { callbackURL: "/?xscan=1" })}
                  >
                    Continue with X
                  </Button>
                </div>
              }
            >
              {linkQ.isPending ? (
                <div className="h-11 animate-pulse rounded-[var(--radius-sm)] bg-bg-subtle" />
              ) : xConnected ? (
                <Button type="button" disabled={busy} onClick={onScan}>
                  <Radio />
                  {busy ? "Scanning" : "Scan X"}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => signIn(X_PROVIDER, { callbackURL: "/?xscan=1" })}
                >
                  Connect X
                </Button>
              )}
            </SignInGate>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
