"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { formatCountdown } from "@/lib/format";
import { Timer, AlertTriangle } from "lucide-react";

interface SlaCountdownProps {
  deadline: string | null;
  className?: string;
  /** Only render when the complaint is actually awaiting a citizen decision. */
  onlyWhenAwaiting?: boolean;
  subStatus?: string;
}

/**
 * Live SLA countdown. Re-renders every second so the timer is genuinely live
 * without polling the API.
 */
export function SlaCountdown({
  deadline,
  className,
  onlyWhenAwaiting = false,
  subStatus,
}: SlaCountdownProps) {
  const [, force] = useState(0);

  useEffect(() => {
    const id = setInterval(() => force((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);

  if (onlyWhenAwaiting && subStatus !== "awaiting_citizen") return null;
  if (!deadline) return null;

  const { label, expired, urgent } = formatCountdown(deadline);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] font-bold tabular-nums",
        expired
          ? "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
          : urgent
            ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
            : "border-[#CBD5E1] bg-[#F1F5F9] text-[#334155]",
        className
      )}
      title={`Citizen verification SLA: ${new Date(deadline).toLocaleString()}`}
    >
      {expired ? (
        <AlertTriangle className="h-3 w-3" />
      ) : (
        <Timer className="h-3 w-3" />
      )}
      {label}
    </span>
  );
}
