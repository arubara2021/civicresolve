"use client";

import { cn } from "@/lib/utils";
import { formatEventTitle, formatEventTimestamp } from "@/lib/format";
import { HashChainNode, PayloadDisclosure } from "./hash-chain-node";
import type { ChainVerification, PassportEvent } from "@/lib/types";
import {
  FileText,
  Zap,
  ArrowRight,
  Wrench,
  Camera,
  Shield,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RotateCcw,
  Scale,
  Link2,
} from "lucide-react";

interface PassportTimelineProps {
  events: PassportEvent[];
  chainValid?: boolean;
  verification?: ChainVerification | null;
  /** Compact mode drops the payload disclosure for dense sidebars. */
  compact?: boolean;
  className?: string;
}

const eventIcons: Record<string, typeof FileText> = {
  asset_created: FileText,
  complaint_reported: FileText,
  triage_completed: Zap,
  priority_escalated: AlertTriangle,
  complaint_assigned: ArrowRight,
  work_started: Wrench,
  closure_attempt_submitted: Camera,
  forensic_report_issued: Shield,
  citizen_accepted: CheckCircle2,
  citizen_rejected: XCircle,
  sla_expired: Clock,
  escalated: Scale,
  reviewer_override: Scale,
  reviewer_returned: RotateCcw,
  reopened: RotateCcw,
};

/** Semantic event tones — emerald for accepted, crimson for rejected, cobalt for progress. */
const eventTone: Record<string, { dot: string; ring: string; icon: string }> = {
  complaint_reported: { dot: "bg-[#1D4ED8]", ring: "ring-[#EFF6FF]", icon: "text-[#1D4ED8]" },
  triage_completed: { dot: "bg-[#1D4ED8]", ring: "ring-[#EFF6FF]", icon: "text-[#1D4ED8]" },
  priority_escalated: { dot: "bg-[#D97706]", ring: "ring-[#FFFBEB]", icon: "text-[#B45309]" },
  complaint_assigned: { dot: "bg-[#475569]", ring: "ring-[#F1F5F9]", icon: "text-[#475569]" },
  work_started: { dot: "bg-[#D97706]", ring: "ring-[#FFFBEB]", icon: "text-[#B45309]" },
  closure_attempt_submitted: { dot: "bg-[#1D4ED8]", ring: "ring-[#EFF6FF]", icon: "text-[#1D4ED8]" },
  forensic_report_issued: { dot: "bg-[#475569]", ring: "ring-[#F1F5F9]", icon: "text-[#475569]" },
  citizen_accepted: { dot: "bg-[#059669]", ring: "ring-[#ECFDF5]", icon: "text-[#059669]" },
  citizen_rejected: { dot: "bg-[#DC2626]", ring: "ring-[#FEF2F2]", icon: "text-[#DC2626]" },
  reopened: { dot: "bg-[#D97706]", ring: "ring-[#FFFBEB]", icon: "text-[#B45309]" },
  escalated: { dot: "bg-[#DC2626]", ring: "ring-[#FEF2F2]", icon: "text-[#DC2626]" },
  reviewer_override: { dot: "bg-[#059669]", ring: "ring-[#ECFDF5]", icon: "text-[#059669]" },
  reviewer_returned: { dot: "bg-[#475569]", ring: "ring-[#F1F5F9]", icon: "text-[#475569]" },
  sla_expired: { dot: "bg-[#DC2626]", ring: "ring-[#FEF2F2]", icon: "text-[#DC2626]" },
};

const defaultTone = { dot: "bg-[#64748B]", ring: "ring-[#F1F5F9]", icon: "text-[#64748B]" };

export function PassportTimeline({
  events,
  chainValid = true,
  verification,
  compact = false,
  className,
}: PassportTimelineProps) {
  const valid = verification ? verification.valid : chainValid;

  return (
    <div className={cn("space-y-4", className)}>
      {/* Chain verifier */}
      <div
        className={cn(
          "flex items-start gap-3 rounded-lg border p-3.5",
          valid
            ? "border-[#A7F3D0] bg-[#ECFDF5]"
            : "border-[#FECACA] bg-[#FEF2F2]"
        )}
      >
        <div
          className={cn(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
            valid ? "bg-[#059669]" : "bg-[#DC2626]"
          )}
        >
          {valid ? (
            <CheckCircle2 className="h-4 w-4 text-white" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-white" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "text-xs font-bold",
              valid ? "text-[#065F46]" : "text-[#991B1B]"
            )}
          >
            {valid ? "Hash chain intact" : "Chain integrity compromised"}
          </p>
          <p className={cn("mt-0.5 text-[11px]", valid ? "text-[#047857]" : "text-[#B91C1C]")}>
            {verification
              ? `${verification.events_checked} event${
                  verification.events_checked !== 1 ? "s" : ""
                } re-hashed and verified${verification.broken_seq ? ` · break at seq ${verification.broken_seq}` : ""}`
              : `${events.length} event${events.length !== 1 ? "s" : ""} · append-only since creation`}
          </p>
        </div>
        <Link2 className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
      </div>

      {/* Timeline */}
      {events.length === 0 ? (
        <p className="rounded-lg border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-4 py-6 text-center text-xs text-[#94A3B8]">
          No events recorded on this asset yet.
        </p>
      ) : (
        <div className="relative">
          <div className="absolute bottom-4 left-[13px] top-4 w-px bg-[#E2E8F0]" />

          <ol className="space-y-0">
            {events.map((event, i) => {
              const Icon = eventIcons[event.event_type] || FileText;
              const tone = eventTone[event.event_type] || defaultTone;
              const isLast = i === events.length - 1;

              return (
                <li key={event.event_id ?? `${event.seq}-${event.event_type}`} className="relative pl-9 pb-4 last:pb-0">
                  <span
                    className={cn(
                      "absolute left-0 top-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white shadow-xs ring-4",
                      tone.ring,
                      valid ? tone.dot : "bg-[#DC2626]"
                    )}
                  >
                    <Icon className={cn("h-3.5 w-3.5", valid ? "text-white" : "text-white")} />
                  </span>

                  <div
                    className={cn(
                      "rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-xs transition-shadow duration-150 hover:shadow-sm",
                      isLast && "border-[#CBD5E1]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-xs font-semibold tracking-tight text-[#0F172A]">
                          {formatEventTitle(event.event_type)}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[#64748B]">
                          <span className="font-mono font-bold tabular-nums text-[#1D4ED8]">
                            seq {event.seq}
                          </span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className="font-mono uppercase tracking-wider">
                            {event.actor_type}
                          </span>
                          {event.actor_id && (
                            <>
                              <span className="text-[#CBD5E1]">·</span>
                              <span className="font-mono font-semibold text-[#334155]">
                                {event.actor_id}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#94A3B8]">
                        {formatEventTimestamp(event)}
                      </span>
                    </div>

                    {!compact && (
                      <div className="mt-2 border-t border-[#F1F5F9] pt-2">
                        <HashChainNode prevHash={event.prev_hash ?? null} eventHash={event.event_hash} />
                      </div>
                    )}

                    {!compact && <PayloadDisclosure payload={event.payload} className="mt-2" />}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
