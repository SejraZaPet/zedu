import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PracticeTone = "neutral" | "ok" | "wait" | "back" | "off";

export function PracticeStat({ label, value, tone = "neutral", onClick, active }: { label: string; value: ReactNode; tone?: PracticeTone; onClick?: () => void; active?: boolean }) {
  if (onClick) return <button type="button" aria-pressed={!!active} onClick={onClick} className={cn("practice-stat min-h-11 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2", tone !== "neutral" && `practice-stat--${tone}`, active && "ring-2 ring-primary shadow-md")}>
    <span className="practice-stat-label">{label}</span>
    <strong className="practice-stat-value">{value}</strong>
  </button>;
  return <div className={cn("practice-stat", tone !== "neutral" && `practice-stat--${tone}`)}>
    <span className="practice-stat-label">{label}</span>
    <strong className="practice-stat-value">{value}</strong>
  </div>;
}

export function PracticePill({ children, tone = "off", className }: { children: ReactNode; tone?: PracticeTone; className?: string }) {
  return <span className={cn("practice-pill", `practice-pill--${tone}`, className)}>{children}</span>;
}
