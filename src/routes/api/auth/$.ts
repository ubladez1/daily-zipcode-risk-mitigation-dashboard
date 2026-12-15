import { createFileRoute } from "@tanstack/react-router";
import { auth } from "@/lib/auth/server";

// better-auth 1.7 serves OAuth completion at `/callback/:id`. The broker
// still redirects to the 1.6 path `/oauth2/callback/:id`, which
// `legacyOAuthCallbackPaths` keeps as the redirect_uri. Rewrite that inbound
// request onto the handler that actually exists.
function withLegacyOAuthCallback(request: Request): Request {
  const url = new URL(request.url);
  const marker = "/api/auth/oauth2/callback/";
  const at = url.pathname.indexOf(marker);
  if (at === -1) return request;
  const providerId = url.pathname.slice(at + marker.length);
  url.pathname = `${url.pathname.slice(0, at)}/api/auth/callback/${providerId}`;
  return new Request(url, request);
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => auth.handler(withLegacyOAuthCallback(request)),
      POST: ({ request }) => auth.handler(withLegacyOAuthCallback(request)),
    },
  },
});
