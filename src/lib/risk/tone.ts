import type { LevelId } from "./types.ts";

export function toneClass(level: LevelId): string {
  switch (level) {
    case "clear":
      return "text-clear";
    case "watch":
      return "text-watch";
    case "elevated":
      return "text-elevated";
    case "high":
      return "text-high";
    case "critical":
      return "text-critical";
    default:
      return "text-muted";
  }
}

export function toneFill(level: LevelId): string {
  switch (level) {
    case "clear":
      return "var(--color-clear)";
    case "watch":
      return "var(--color-watch)";
    case "elevated":
      return "var(--color-elevated)";
    case "high":
      return "var(--color-high)";
    case "critical":
      return "var(--color-critical)";
    default:
      return "var(--color-muted)";
  }
}

export function aqiBand(aqi: number): { label: string; level: LevelId } {
  if (aqi >= 201) return { label: "Very unhealthy", level: "critical" };
  if (aqi >= 151) return { label: "Unhealthy", level: "high" };
  if (aqi >= 101) return { label: "Sensitive groups", level: "elevated" };
  if (aqi >= 51) return { label: "Moderate", level: "watch" };
  return { label: "Good", level: "clear" };
}
