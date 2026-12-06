/**
 * Shared LIVE-PREVIEW OAuth client (server-only — NEVER import from the client).
 *
 * The sandbox serves each live preview on a dynamic `https://*.grok-sandbox.com`
 * URL, which can't be pre-registered per app. The broker instead exposes ONE
 * shared "preview" client that accepts any
 * `https://*.grok-sandbox.com/api/auth/oauth2/callback/*`
 * Supplying it via env lets
 * the live preview do real sign-in. When deployed the deployer injects a per-app
 * `GROK_AUTH_*` that overrides these (see `server.ts`).
 *
 * The values must match the broker's preview client and are supplied via env.
 */
/**
 * Read from the environment only. Nothing is baked into source: without
 * `GROK_PREVIEW_CLIENT_ID` / `GROK_PREVIEW_CLIENT_SECRET` (or the deployed
 * `GROK_AUTH_*` pair) federated sign-in is simply off and the app runs with
 * anonymous access; ZIP scoring never needs sign-in.
 */
const readEnv = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};
export const PREVIEW_CLIENT_ID = readEnv("GROK_PREVIEW_CLIENT_ID");
export const PREVIEW_CLIENT_SECRET = readEnv("GROK_PREVIEW_CLIENT_SECRET");

/** The shared auth broker issuer (OIDC discovery lives under it). */
export const GROK_ISSUER_DEFAULT = "https://auth.grok.me";

/**
 * Host patterns whose callbacks the preview client accepts. Better Auth derives
 * the live preview's real origin from the request host and validates it against
 * this list (wildcard-matched), so the OAuth `redirect_uri` becomes the concrete
 * `https://<preview-host>/api/auth/oauth2/callback/...` the broker allows.
 */
export const PREVIEW_ALLOWED_HOSTS = ["*.grok-sandbox.com"] as const;
