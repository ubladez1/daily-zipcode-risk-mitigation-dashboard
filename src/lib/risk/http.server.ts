import { AsyncLocalStorage } from "node:async_hooks";

/**
 * Upstream fetch layer for every public feed: short-TTL in-memory cache,
 * in-flight de-duplication, a global concurrency cap, a per-request timeout,
 * and stale-on-error (serve the last good copy for a while and say so).
 */

export const UA = "VigilRiskDashboard/1.0 (zip-risk-intelligence)";
const TIMEOUT_MS = 7000;
const MAX_CONCURRENT = 8;
const MAX_ENTRIES = 400;
/** How long a last-good copy may stand in for a failed upstream. */
const STALE_MAX_MS = 6 * 60 * 60 * 1000;

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;

type Entry = { at: number; value: unknown };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

/** What one source job saw from the cache layer (read by `timed`). */
export type FetchTrace = { calls: number; cached: number; stale: boolean; staleAgeMs: number };
const traceStore = new AsyncLocalStorage<FetchTrace>();

export async function traced<T>(fn: () => Promise<T>): Promise<{ trace: FetchTrace; value: T }> {
  const trace: FetchTrace = { calls: 0, cached: 0, stale: false, staleAgeMs: 0 };
  const value = await traceStore.run(trace, fn);
  return { trace, value };
}

let active = 0;
const waiting: (() => void)[] = [];
async function acquire() {
  if (active < MAX_CONCURRENT) {
    active++;
    return;
  }
  // The releasing caller hands its slot straight to us (no increment here).
  await new Promise<void>((resolve) => waiting.push(resolve));
}
function release() {
  const next = waiting.shift();
  if (next) next();
  else active--;
}

function store(key: string, value: unknown) {
  cache.delete(key);
  cache.set(key, { at: Date.now(), value });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

export class HttpError extends Error {
  readonly status: number;
  readonly url: string;
  constructor(status: number, url: string) {
    super(`HTTP ${status}`);
    this.status = status;
    this.url = url;
  }
}

async function network(url: string, kind: "json" | "text", headers: Record<string, string>) {
  await acquire();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        Accept: kind === "json" ? "application/json" : "text/csv, application/xml, text/xml, */*",
        "User-Agent": UA,
        ...headers,
      },
    });
    if (!res.ok) throw new HttpError(res.status, url);
    return kind === "json" ? await res.json() : await res.text();
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw new Error(`timed out after ${TIMEOUT_MS / 1000}s`);
    throw err;
  } finally {
    clearTimeout(timer);
    release();
  }
}

async function cachedFetch(
  url: string,
  kind: "json" | "text",
  ttlMs: number,
  headers: Record<string, string> = {},
): Promise<unknown> {
  const key = `${kind} ${url}`;
  const trace = traceStore.getStore();
  if (trace) trace.calls++;
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < ttlMs) {
    if (trace) trace.cached++;
    return hit.value;
  }
  let pending = inflight.get(key);
  if (!pending) {
    pending = network(url, kind, headers).then(
      (value) => {
        store(key, value);
        return value;
      },
    );
    pending.finally(() => inflight.delete(key)).catch(() => {});
    inflight.set(key, pending);
  }
  try {
    return await pending;
  } catch (err) {
    // A 404 is an answer (e.g. unknown ZIP), not an outage: don't paper over it.
    const notFound = err instanceof HttpError && err.status === 404;
    if (!notFound && hit && now - hit.at < STALE_MAX_MS) {
      if (trace) {
        trace.stale = true;
        trace.staleAgeMs = Math.max(trace.staleAgeMs, now - hit.at);
      }
      return hit.value;
    }
    throw err;
  }
}

export function getJson(url: string, ttlMs: number, headers?: Record<string, string>): Promise<unknown> {
  return cachedFetch(url, "json", ttlMs, headers);
}

export async function getText(url: string, ttlMs: number, headers?: Record<string, string>): Promise<string> {
  return String(await cachedFetch(url, "text", ttlMs, headers));
}

/** Test hook: forget every cached response. */
export function resetHttpCache() {
  cache.clear();
  inflight.clear();
}

/** Test hook: age every cached entry by `ms`, as if that much time had passed. */
export function ageHttpCache(ms: number) {
  for (const entry of cache.values()) entry.at -= ms;
}
