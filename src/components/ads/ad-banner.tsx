import { useEffect } from "react";
import { ADSENSE_CLIENT, ADSENSE_SLOT_BOTTOM, ADSENSE_SLOT_TOP } from "@/lib/ads/config";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

function ensureAdSenseScript() {
  if (typeof document === "undefined" || !ADSENSE_CLIENT) return;
  if (document.querySelector("script[data-vigil-adsense]")) return;
  const s = document.createElement("script");
  s.async = true;
  s.crossOrigin = "anonymous";
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`;
  s.dataset.vigilAdsense = "1";
  document.head.appendChild(s);
}

export function AdBanner({ placement }: { placement: "top" | "bottom" }) {
  const slot = placement === "top" ? ADSENSE_SLOT_TOP : ADSENSE_SLOT_BOTTOM;
  const live = Boolean(ADSENSE_CLIENT && slot);

  useEffect(() => {
    if (!live) return;
    ensureAdSenseScript();
    try {
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    } catch {
      /* AdSense may throw if the unit is already filled */
    }
  }, [live]);

  return (
    <aside
      className={`border-y border-border bg-bg-subtle ${
        placement === "top" ? "min-h-[90px]" : "min-h-[120px] sm:min-h-[90px]"
      }`}
      aria-label="Advertisement"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-stretch px-4 py-2 sm:px-6">
        <p className="text-[10px] uppercase tracking-[0.16em] text-subtle">Advertisement</p>
        {live ? (
          <ins
            className="adsbygoogle mt-1 block min-h-[70px] w-full"
            style={{ display: "block" }}
            data-ad-client={ADSENSE_CLIENT}
            data-ad-slot={slot}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        ) : (
          <div
            className={`mt-1 w-full rounded-[var(--radius-sm)] border border-dashed border-border ${
              placement === "top" ? "h-[70px]" : "h-[100px] sm:h-[70px]"
            }`}
          />
        )}
      </div>
    </aside>
  );
}
