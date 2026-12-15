"use client";

import { PriorityBreakdown } from "@/components/civic/priority-cell";
import { cn } from "@/lib/utils";
import type { Urgency } from "@/lib/types";

interface PriorityBadgeProps {
  urgency: Urgency;
  score: number;
  escalated?: boolean;
  compact?: boolean;
  impactScore?: number | null;
  historyRisk?: number | null;
}

/** Thin adapter over the shared PriorityBreakdown cell. */
export function PriorityBadge({
  urgency,
  score,
  escalated,
  compact,
  impactScore,
  historyRisk,
}: PriorityBadgeProps) {
  return (
    <div className="relative inline-flex items-start gap-1.5">
      <PriorityBreakdown
        urgency={urgency}
        score={score}
        compact={compact}
        impactScore={impactScore}
        historyRisk={historyRisk}
      />
      {escalated && (
        <span
          className={cn(
            "relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center",
            "rounded-full border border-[#FDE68A] bg-[#FFFBEB]",
            "text-[9px] font-bold leading-none text-[#B45309]"
          )}
          title="Priority escalated above the triage-assessed urgency"
        >
          !
        </span>
      )}
    </div>
  );
}
