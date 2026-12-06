import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase",
  {
    variants: {
      tone: {
        clear: "bg-clear/15 text-clear",
        watch: "bg-watch/15 text-watch",
        elevated: "bg-elevated/15 text-elevated",
        high: "bg-high/15 text-high",
        critical: "bg-critical/15 text-critical",
        mute: "bg-bg-subtle text-muted",
      },
    },
    defaultVariants: { tone: "mute" },
  },
);

export function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone, className }))} {...props} />;
}
