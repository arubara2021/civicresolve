"use client";

import { cn } from "@/lib/utils";
import { URGENCY_STYLES } from "@/lib/constants";
import type { Urgency } from "@/lib/types";
import { AlertTriangle, ArrowUp, Zap, Activity } from "lucide-react";

const URGENCY_ICONS: Record<Urgency, typeof AlertTriangle> = {
  P1: AlertTriangle,
  P2: ArrowUp,
  P3: Zap,
  P4: Activity,
};

/** The three weighted components of the computed queue score. */
export const PRIORITY_WEIGHTS = {
  urgency: 0.45,
  impact: 0.3,
  history: 0.25,
} as const;

interface PriorityCellProps {
  urgency: Urgency;
  score: number;
  /** Optional inputs for the hover breakdown. */
  impactScore?: number | null;
  historyRisk?: number | null;
  compact?: boolean;
  className?: string;
}

export function PriorityBreakdown({
  urgency,
  score,
  impactScore,
  historyRisk,
  compact,
  className,
}: PriorityCellProps) {
  const style = URGENCY_STYLES[urgency];
  const Icon = URGENCY_ICONS[urgency];

  const pct = Math.max(0, Math.min(100, (score / 100) * 100));
  const segColor =
    urgency === "P1"
      ? "bg-[#DC2626]"
      : urgency === "P2"
        ? "bg-[#D97706]"
        : urgency === "P3"
          ? "bg-[#1D4ED8]"
          : "bg-[#64748B]";

  const breakdown = [
    {
      key: "urgency",
      label: "urgency",
      pct: PRIORITY_WEIGHTS.urgency * 100,
      color: "bg-[#1D4ED8]",
      detail: `${URGENCY_STYLES[urgency].label} · weight ${URGENCY_STYLES[urgency].weight}`,
    },
    {
      key: "impact",
      label: "public impact",
      pct: PRIORITY_WEIGHTS.impact * 100,
      color: "bg-[#059669]",
      detail:
        impactScore !== null && impactScore !== undefined
          ? `score ${impactScore} / 100`
          : "score unavailable",
    },
    {
      key: "history",
      label: "asset history risk",
      pct: PRIORITY_WEIGHTS.history * 100,
      color: "bg-[#B45309]",
      detail:
        historyRisk !== null && historyRisk !== undefined
          ? `risk ${historyRisk}`
          : "risk unavailable",
    },
  ];

  if (compact) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold",
          style.bg,
          style.text,
          style.border,
          className
        )}
        title={`Priority ${score.toFixed(1)} · 45% urgency · 30% public impact · 25% asset history risk`}
      >
        <Icon className="w-3 h-3" />
        <span className="font-mono tabular-nums">{urgency}</span>
        <span className="opacity-40">·</span>
        <span className="font-mono tabular-nums font-bold">{score.toFixed(1)}</span>
      </span>
    );
  }

  return (
    <div className={cn("group relative", className)}>
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-bold",
            style.bg,
            style.text,
            style.border
          )}
        >
          <Icon className="w-3 h-3" />
          {urgency}
        </span>
        <span className="font-mono text-lg font-bold tabular-nums text-[#0F172A] leading-none">
          {score.toFixed(1)}
        </span>
      </div>

      {/* Segmented contribution bar */}
      <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
        <div
          className="h-full bg-[#1D4ED8] transition-all duration-200"
          style={{ width: `${PRIORITY_WEIGHTS.urgency * 100}%` }}
        />
        <div
          className="h-full bg-[#059669] transition-all duration-200"
          style={{ width: `${PRIORITY_WEIGHTS.impact * 100}%` }}
        />
        <div
          className="h-full bg-[#B45309] transition-all duration-200"
          style={{ width: `${PRIORITY_WEIGHTS.history * 100}%` }}
        />
      </div>

      {/* Hover breakdown */}
      <div className="pointer-events-none absolute left-0 top-full z-30 mt-2 hidden w-64 rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-md group-hover:block">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-2">
          Priority composition
        </p>
        <div className="space-y-2">
          {breakdown.map((b) => (
            <div key={b.key}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#334155] font-medium">
                  <span className={cn("inline-block h-1.5 w-1.5 rounded-full mr-1.5", b.color)} />
                  {b.label}
                </span>
                <span className="font-mono font-bold tabular-nums text-[#0F172A]">
                  {b.pct}%
                </span>
              </div>
              <p className="ml-3 text-[10px] text-[#94A3B8] font-mono">{b.detail}</p>
            </div>
          ))}
        </div>
        <div className="mt-2 border-t border-[#F1F5F9] pt-2 text-[10px] text-[#64748B] font-mono tabular-nums">
          total = 0.45·urgency + 0.30·impact + 0.25·history ={" "}
          <span className="font-bold text-[#0F172A]">{score.toFixed(1)}</span>
        </div>
      </div>

      {/* visually-hidden accessible summary */}
      <span className="sr-only">
        Priority {score.toFixed(1)}: 45 percent urgency, 30 percent public impact, 25 percent
        asset history risk
      </span>
    </div>
  );
}

/** Compact urgency chip only. */
export function UrgencyChip({ urgency, className }: { urgency: Urgency; className?: string }) {
  const style = URGENCY_STYLES[urgency];
  const Icon = URGENCY_ICONS[urgency];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold",
        style.bg,
        style.text,
        style.border,
        className
      )}
      title={`${style.label} priority`}
    >
      <Icon className="w-3 h-3" />
      {urgency}
      <span className="font-medium opacity-70">{style.label}</span>
    </span>
  );
}
