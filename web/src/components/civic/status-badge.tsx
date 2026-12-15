"use client";

import { cn } from "@/lib/utils";
import {
  STATUS_STYLES,
  SUB_STATUS_LABELS,
  SUB_STATUS_STYLES,
} from "@/lib/constants";
import type { Status, SubStatus } from "@/lib/types";

const FULL_SUB_STATUS_LABELS: Record<SubStatus, string> = {
  triaged: "Triaged by AI",
  assigned: "Assigned to department",
  work_in_progress: "Work in progress",
  pending_verification: "Evidence under audit",
  awaiting_citizen: "Awaiting citizen verification",
  disputed: "Disputed, deficiencies issued",
  escalated: "Escalated to independent reviewer",
  reopened: "Reopened after resolution",
  citizen_accepted: "Accepted by citizen",
  reviewer_override: "Resolved by reviewer override",
};

interface StatusBadgeProps {
  status: Status;
  subStatus?: SubStatus | null;
  /** Render the sub-status as a second line beneath the primary pill. */
  stacked?: boolean;
  /** Omit the sub-status entirely (dense table cells). */
  showSub?: boolean;
  fullSubLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * The primary status vocabulary is fixed: Reported / In Progress / Resolved.
 * Verification state is ALWAYS a secondary pill — never a renamed primary status.
 */
export function StatusBadge({
  status,
  subStatus,
  stacked = false,
  showSub = true,
  fullSubLabel = false,
  size = "md",
  className,
}: StatusBadgeProps) {
  const s = STATUS_STYLES[status];
  const sub = subStatus ? SUB_STATUS_STYLES[subStatus] : null;
  const subLabel = subStatus
    ? fullSubLabel
      ? FULL_SUB_STATUS_LABELS[subStatus] || subStatus
      : SUB_STATUS_LABELS[subStatus] || subStatus
    : null;

  const primary = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap",
        s.bg,
        s.text,
        s.border,
        size === "sm" ? "text-[11px] px-2 py-0.5" : "text-xs px-2.5 py-1"
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", s.dot)} />
      {status}
    </span>
  );

  if (!showSub || !subStatus || !subLabel || !sub)
    return <span className={className}>{primary}</span>;

  const subPill = (
    <span
      className={cn(
        "inline-flex items-center rounded-md border font-medium whitespace-nowrap",
        sub.bg,
        sub.text,
        sub.border,
        size === "sm" ? "text-[10px] px-1.5 py-0.5" : "text-[11px] px-2 py-0.5"
      )}
    >
      {subLabel}
    </span>
  );

  return (
    <span
      className={cn(
        "inline-flex",
        stacked ? "flex-col items-start gap-1.5" : "flex-wrap items-center gap-2",
        className
      )}
    >
      {primary}
      {subPill}
    </span>
  );
}
