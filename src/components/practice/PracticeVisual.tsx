import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type PracticeTone = "neutral" | "ok" | "wait" | "back" | "off";

export function PracticeStat({ label, value, tone = "neutral" }: { label: string; value: ReactNode; tone?: PracticeTone }) {
  return <div className={cn("practice-stat", tone !== "neutral" && `practice-stat--${tone}`)}>
    <span className="practice-stat-label">{label}</span>
    <strong className="practice-stat-value">{value}</strong>
  </div>;
}

export function PracticePill({ children, tone = "off", className }: { children: ReactNode; tone?: PracticeTone; className?: string }) {
  return <span className={cn("practice-pill", `practice-pill--${tone}`, className)}>{children}</span>;
}
