"use client";

import { StatusBadge } from "@/components/civic/status-badge";
import type { Status, SubStatus } from "@/lib/types";

interface StatusPillProps {
  status: Status;
  subStatus: SubStatus | null;
  compact?: boolean;
}

/**
 * Legacy adapter — the real implementation lives in `civic/status-badge`.
 * Kept so existing imports keep working while every screen shares one
 * status vocabulary.
 */
export function StatusPill({ status, subStatus, compact }: StatusPillProps) {
  return (
    <StatusBadge
      status={status}
      subStatus={subStatus}
      size={compact ? "sm" : "md"}
      showSub={!!subStatus}
    />
  );
}
