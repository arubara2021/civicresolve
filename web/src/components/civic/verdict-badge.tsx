"use client";

import { cn } from "@/lib/utils";
import { VERDICT_STYLES } from "@/lib/constants";
import { Check, X, AlertTriangle, HelpCircle } from "lucide-react";

const ICONS: Record<string, typeof Check> = {
  PASS: Check,
  SUPPORTED: Check,
  FAIL: X,
  CONTRADICTED: X,
  MATCH: X,
  DEFICIENT: AlertTriangle,
  PARTIAL: AlertTriangle,
  FLAG: AlertTriangle,
  INCONCLUSIVE: HelpCircle,
};

interface VerdictBadgeProps {
  verdict: string;
  size?: "sm" | "md" | "lg";
  /** Prefix with the audit link index, e.g. "L1". */
  linkLabel?: string;
  showIcon?: boolean;
  className?: string;
}

/**
 * One strict semantic vocabulary across every badge in the product:
 *   PASS / SUPPORTED            → emerald
 *   FAIL / CONTRADICTED / MATCH → crimson
 *   DEFICIENT / PARTIAL / FLAG  → amber
 *   INCONCLUSIVE                → neutral cool slate (an honest abstention)
 */
export function VerdictBadge({
  verdict,
  size = "sm",
  linkLabel,
  showIcon = true,
  className,
}: VerdictBadgeProps) {
  const key = (verdict || "INCONCLUSIVE").toUpperCase();
  const style = VERDICT_STYLES[key] || VERDICT_STYLES.INCONCLUSIVE;
  const Icon = ICONS[key] || HelpCircle;

  const sizeCls =
    size === "lg"
      ? "text-xs px-3 py-1.5 gap-1.5"
      : size === "md"
        ? "text-[11px] px-2.5 py-1 gap-1.5"
        : "text-[10px] px-2 py-0.5 gap-1";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border font-bold tracking-wide uppercase",
        style.bg,
        style.text,
        style.border,
        sizeCls,
        className
      )}
      title={key}
    >
      {showIcon && <Icon className={size === "lg" ? "w-3.5 h-3.5" : "w-3 h-3 shrink-0"} />}
      {linkLabel && <span className="opacity-60 font-semibold">{linkLabel}</span>}
      {key}
    </span>
  );
}

/** Small monospace chip used for measured/threshold readouts. */
export function MetricChip({
  label,
  value,
  unit,
  tone = "neutral",
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: "neutral" | "good" | "bad" | "warn";
}) {
  const toneCls =
    tone === "good"
      ? "text-[#047857]"
      : tone === "bad"
        ? "text-[#B91C1C]"
        : tone === "warn"
          ? "text-[#B45309]"
          : "text-[#334155]";

  return (
    <span className="inline-flex items-baseline gap-1.5 text-[11px]">
      <span className="text-[#64748B] uppercase tracking-wider font-semibold">{label}</span>
      <span className={cn("font-mono font-bold tabular-nums", toneCls)}>
        {value}
        {unit && <span className="font-medium opacity-60 ml-0.5">{unit}</span>}
      </span>
    </span>
  );
}
