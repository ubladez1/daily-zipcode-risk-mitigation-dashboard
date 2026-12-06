import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import type { XScan } from "./types";

export const assessZip = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const raw =
      typeof input === "object" && input && "zip" in input
        ? String((input as { zip: unknown }).zip)
        : "";
    const zip = raw.replace(/\D/g, "").slice(0, 5);
    if (!/^\d{5}$/.test(zip)) {
      throw new Error("Enter a 5-digit U.S. ZIP code");
    }
    return { zip };
  })
  .handler(async ({ data }) => {
    const { runAssessment } = await import("./score.server");
    return runAssessment(data.zip);
  });

export const getWorldMonitor = createServerFn({ method: "POST" }).handler(async () => {
  const { runWorldMonitor } = await import("./score.server");
  return runWorldMonitor();
});

function closedScan(partial: Partial<XScan> & Pick<XScan, "pulse">): XScan {
  return {
    signals: [],
    scannedAt: new Date().toISOString(),
    ok: false,
    ...partial,
  };
}

export const getXLink = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { readXLink } = await import("./x-link.server");
    return readXLink(context.userId);
  });

export const scanXDanger = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => {
    if (typeof input !== "object" || !input) throw new Error("Invalid X scan");
    const rec = input as { scope?: unknown; zip?: unknown; city?: unknown; state?: unknown };
    const scope = rec.scope === "zip" ? "zip" : "world";
    return {
      scope: scope as "zip" | "world",
      zip: String(rec.zip ?? "").replace(/\D/g, "").slice(0, 5),
      city: String(rec.city ?? "").slice(0, 80),
      state: String(rec.state ?? "").slice(0, 40),
    };
  })
  .handler(async ({ data, context }) => {
    const { readXLink } = await import("./x-link.server");
    const { peekVisitorXCache, scanWithVisitorX, visitorXCacheKey } = await import(
      "./x-user-search.server"
    );

    const link = await readXLink(context.userId);
    if (!link.xConnected) {
      return closedScan({
        pulse: "Connect your X account to scan police, fire, OEM, and official posts.",
        needsX: true,
        note: "x required",
      });
    }

    const key = visitorXCacheKey(context.userId, data.scope, data.zip);
    const cached = peekVisitorXCache(key);
    if (cached) return cached;

    if (data.scope === "zip" && (!/^\d{5}$/.test(data.zip) || !data.city)) {
      throw new Error("Score a ZIP before scanning X");
    }

    return scanWithVisitorX({
      userId: context.userId,
      scope: data.scope,
      zip: data.zip,
      city: data.city,
      state: data.state,
    });
  });
