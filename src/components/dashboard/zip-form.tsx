import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SAMPLE_ZIPS } from "@/lib/risk/sample-zips";

export function ZipForm({
  value,
  busy,
  onSubmit,
}: {
  value: string;
  busy: boolean;
  onSubmit: (zip: string) => void;
}) {
  const [zip, setZip] = useState(value);

  useEffect(() => {
    setZip(value);
  }, [value]);

  function go(next: string) {
    const clean = next.replace(/\D/g, "").slice(0, 5);
    setZip(clean);
    if (clean.length === 5) onSubmit(clean);
  }

  return (
    <form
      className="flex w-full flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        go(zip);
      }}
    >
      <div className="flex gap-2">
        <label className="sr-only" htmlFor="zip">
          ZIP code
        </label>
        <Input
          id="zip"
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="Enter a U.S. ZIP"
          value={zip}
          maxLength={5}
          onChange={(e) => setZip(e.target.value.replace(/\D/g, "").slice(0, 5))}
          suppressHydrationWarning
          className="font-mono text-base tracking-[0.2em]"
        />
        <Button type="submit" disabled={busy || zip.length !== 5} className="shrink-0 px-5">
          <Search />
          {busy ? "Reading" : "Score"}
        </Button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SAMPLE_ZIPS.map((s) => (
          <button
            key={s.zip}
            type="button"
            onClick={() => go(s.zip)}
            className="shrink-0 rounded-full border border-border bg-bg-elevated px-3 py-1.5 text-left text-xs text-muted hover:border-border-strong hover:text-fg"
          >
            <span className="font-mono text-fg">{s.zip}</span>{" "}
            <span>{s.city}</span>
          </button>
        ))}
      </div>
    </form>
  );
}
