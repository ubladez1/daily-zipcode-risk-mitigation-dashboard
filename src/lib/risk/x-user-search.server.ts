import { getRequest } from "@tanstack/react-start/server";
import { clamp } from "@/lib/utils";
import type { XScan, XSignal } from "./types";

type CacheEntry = { at: number; value: XScan };
const cache = new Map<string, CacheEntry>();
const TTL_MS = 12 * 60 * 1000;
const TIMEOUT = 20000;
const X_PROVIDERS = ["grok-x", "twitter", "x"] as const;

function closed(pulse: string, extra: Partial<XScan> = {}): XScan {
  return {
    pulse,
    signals: [],
    scannedAt: new Date().toISOString(),
    ok: false,
    ...extra,
  };
}

export function visitorXCacheKey(userId: string, scope: "world" | "zip", zip?: string) {
  return scope === "zip" && zip ? `${userId}:zip:${zip}` : `${userId}:world`;
}

export function peekVisitorXCache(key: string): XScan | null {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  return null;
}

function remember(key: string, value: XScan): XScan {
  if (value.ok || value.note === "x denied") {
    cache.set(key, { at: Date.now(), value });
  }
  return value;
}

async function visitorAccessToken(): Promise<string | null> {
  const { auth } = await import("@/lib/auth/server");
  const req = getRequest();
  let accounts: { id: string; providerId: string }[] = [];
  try {
    accounts = await auth.api.listUserAccounts({ headers: req.headers });
  } catch {
    return null;
  }
  for (const providerId of X_PROVIDERS) {
    const account = accounts.find((row) => row.providerId === providerId);
    if (!account) continue;
    try {
      // 1.7 keys this on the Better Auth account row id, not the provider id.
      const tokens = await auth.api.getAccessToken({
        headers: req.headers,
        body: { accountId: account.id },
      });
      if (tokens?.accessToken) return tokens.accessToken;
    } catch {
      /* try next provider id */
    }
  }
  return null;
}

function severityOf(text: string): number {
  const s = text.toLowerCase();
  if (/\b(shooting|stabbing|explosion|fatality|killed|swat|barricade)\b/.test(s)) return 82;
  if (/\b(evacuation|tornado|hurricane|wildfire|earthquake|flash flood|hazmat)\b/.test(s)) return 68;
  if (/\b(structure fire|missing person|injury crash|road closed|shelter in place)\b/.test(s)) return 54;
  if (/\b(warning|watch|outage|police|sheriff|nws)\b/.test(s)) return 38;
  return 28;
}

function categoryOf(text: string): string {
  const s = text.toLowerCase();
  if (/\b(nws|tornado|hurricane|flood|storm|blizzard)\b/.test(s)) return "weather";
  if (/\b(fire|wildfire|oem)\b/.test(s)) return "fire";
  if (/\b(quake|earthquake|tsunami|volcano)\b/.test(s)) return "quake";
  if (/\b(shooting|stabbing|swat|homicide|assault)\b/.test(s)) return "crime";
  if (/\b(protest|unrest|riot)\b/.test(s)) return "unrest";
  if (/\b(outage|blackout|power)\b/.test(s)) return "outage";
  if (/\b(police|sheriff|911)\b/.test(s)) return "police";
  return "other";
}

type Tweet = { id: string; text?: string; created_at?: string; author_id?: string };
type XUser = { id: string; username?: string; name?: string };

function parseTweets(body: unknown): XSignal[] {
  const rec = body as { data?: Tweet[]; includes?: { users?: XUser[] } };
  const users = new Map((rec.includes?.users ?? []).map((u) => [u.id, u]));
  const signals: XSignal[] = [];
  for (const t of rec.data ?? []) {
    const text = String(t.text ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const author = t.author_id ? users.get(t.author_id) : undefined;
    const handle = author?.username ? `@${author.username}` : "X";
    const href =
      author?.username && t.id ? `https://x.com/${author.username}/status/${t.id}` : undefined;
    signals.push({
      title: text.slice(0, 160),
      category: categoryOf(text),
      where: handle,
      severity: clamp(severityOf(text)),
      why: author?.name ? `${author.name} · last 12h` : "Last 12 hours",
      href,
    });
    if (signals.length >= 8) break;
  }
  return signals;
}

function searchQuery(place?: { city: string; state: string }): string {
  const safety =
    "(police OR sheriff OR fire OR OEM OR NWS OR 911 OR evacuation OR SWAT)";
  if (place?.city) {
    const city = place.city.replace(/[^\w\s.-]/g, "").slice(0, 40);
    const state = place.state.replace(/[^\w\s.-]/g, "").slice(0, 24);
    return `${safety} ("${city}"${state ? ` OR "${state}"` : ""}) -is:retweet`;
  }
  return `${safety} (hurricane OR earthquake OR wildfire OR flood) lang:en -is:retweet`;
}

async function xRecentSearch(token: string, query: string): Promise<XScan> {
  const start = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
  const params = new URLSearchParams({
    query,
    max_results: "10",
    start_time: start,
    "tweet.fields": "created_at,author_id",
    expansions: "author_id",
    "user.fields": "username,name",
  });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
  try {
    const res = await fetch(`https://api.x.com/2/tweets/search/recent?${params}`, {
      signal: ctrl.signal,
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.status === 401 || res.status === 403) {
      return closed(
        "X did not allow post search for this connected account. Vigil does not fall back to the site owner’s key.",
        { note: "x denied" },
      );
    }
    if (!res.ok) {
      return closed(`X search failed (${res.status}).`, { note: `HTTP ${res.status}` });
    }
    const body: unknown = await res.json();
    const signals = parseTweets(body);
    return {
      pulse: signals.length
        ? `${signals.length} public-safety post${signals.length === 1 ? "" : "s"} in the last 12 hours.`
        : "No matching public-safety posts in the last 12 hours.",
      signals,
      scannedAt: new Date().toISOString(),
      ok: true,
      note: "visitor x",
    };
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    return closed(
      aborted ? "X search timed out. Official feeds still apply." : "X search was interrupted.",
      { note: aborted ? "timeout" : "failed" },
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function scanWithVisitorX(opts: {
  userId: string;
  scope: "zip" | "world";
  zip?: string;
  city?: string;
  state?: string;
}): Promise<XScan> {
  const key = visitorXCacheKey(opts.userId, opts.scope, opts.zip);
  const hit = peekVisitorXCache(key);
  if (hit) return hit;

  const token = await visitorAccessToken();
  if (!token) {
    return closed(
      "This X login has no search token. Vigil does not search with the site owner’s key.",
      { note: "x denied" },
    );
  }

  const query =
    opts.scope === "zip" && opts.city
      ? searchQuery({ city: opts.city, state: opts.state ?? "" })
      : searchQuery();
  return remember(key, await xRecentSearch(token, query));
}
