"use client";

import { cn } from "@/lib/utils";
import type { Status } from "@/lib/types";
import { Check } from "lucide-react";

const STAGES: { key: Status; label: string }[] = [
  { key: "Reported", label: "Reported" },
  { key: "In Progress", label: "In Progress" },
  { key: "Resolved", label: "Resolved" },
];

const STAGE_ORDER: Record<Status, number> = {
  Reported: 0,
  "In Progress": 1,
  Resolved: 2,
};

interface StageTrackProps {
  status: Status;
  className?: string;
}

/**
 * The fixed three-stage lifecycle track. Primary vocabulary is never renamed;
 * verification detail lives in the sub-status pill rendered separately.
 */
export function StageTrack({ status, className }: StageTrackProps) {
  const active = STAGE_ORDER[status];

  return (
    <div className={cn("flex items-center w-full", className)}>
      {STAGES.map((stage, i) => {
        const isDone = i < active;
        const isActive = i === active;
        const isLast = i === STAGES.length - 1;

        const dotCls = isDone
          ? "bg-[#059669] border-[#059669]"
          : isActive
            ? "bg-[#1D4ED8] border-[#1D4ED8]"
            : "bg-white border-[#CBD5E1]";

        const textCls = isDone || isActive ? "text-[#0F172A] font-semibold" : "text-[#94A3B8]";

        return (
          <div key={stage.key} className={cn("flex items-center", isLast ? "flex-none" : "flex-1")}>
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-150",
                  dotCls
                )}
              >
                {isDone && <Check className="h-2.5 w-2.5 text-white" strokeWidth={4} />}
              </span>
              <span className={cn("text-[11px] leading-none whitespace-nowrap", textCls)}>
                {stage.label}
              </span>
            </div>
            {!isLast && (
              <span
                className={cn(
                  "mx-2 h-px flex-1 min-w-[12px] transition-colors duration-150",
                  i < active ? "bg-[#059669]" : "bg-[#E2E8F0]"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
