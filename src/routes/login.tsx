import { createFileRoute, Link } from "@tanstack/react-router";
import { Shield } from "lucide-react";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  const x = GROK_PROVIDERS.find((p) => p.idp === "twitter");
  const rest = GROK_PROVIDERS.filter((p) => p.idp !== "twitter");

  return (
    <main className="grid min-h-screen place-items-center bg-bg px-6 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="flex items-center gap-2.5 text-fg">
          <Shield className="size-5" strokeWidth={1.75} />
          <span className="font-display text-xl tracking-tight">Vigil</span>
        </Link>
        <h1 className="mt-8 font-display text-3xl leading-tight">Connect X</h1>
        <p className="mt-3 text-sm text-muted">
          ZIP scores and World Monitor are free. Connect your X account to scan police, fire, OEM,
          and official posts on your account.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          {authEnabled ? (
            <>
              {x ? (
                <Button
                  type="button"
                  className="w-full"
                  onClick={() => signIn(x.providerId, { callbackURL: "/?xscan=1" })}
                >
                  Continue with {x.label}
                </Button>
              ) : null}
              {rest.map((p) => (
                <Button
                  key={p.providerId}
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                >
                  Continue with {p.label}
                </Button>
              ))}
            </>
          ) : (
            <p className="text-sm text-muted">Sign-in is disabled.</p>
          )}
        </div>
        <p className="mt-6 text-xs text-subtle">
          <Link to="/" className="underline-offset-4 hover:underline">
            Back to the desk
          </Link>
        </p>
      </div>
    </main>
  );
}
