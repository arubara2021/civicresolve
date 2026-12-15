"use client";

import { cn } from "@/lib/utils";
import { EVIDENCE_REQUIREMENT_LABELS } from "@/lib/constants";
import { Lock, ShieldCheck, Timer, MapPin } from "lucide-react";

interface EvidentiaryStandardCardProps {
  defectClaim?: string | null;
  evidenceRequired?: string[] | null;
  minRepairMinutes?: number | null;
  /** "locked" shows the intake-lock framing; "plain" is a compact checklist. */
  variant?: "locked" | "plain";
  /** Renders checkable-looking rows for the closure submission panel. */
  interactive?: boolean;
  className?: string;
}

/**
 * The closure bar is fixed on the asset at intake, before the repairing party is
 * known. This component is the visual contract that communicates that permanence.
 */
export function EvidentiaryStandardCard({
  defectClaim,
  evidenceRequired,
  minRepairMinutes,
  variant = "locked",
  interactive = false,
  className,
}: EvidentiaryStandardCardProps) {
  const requirements = evidenceRequired ?? [];

  if (variant === "plain") {
    return (
      <div className={cn("space-y-2", className)}>
        {requirements.map((req) => (
          <label
            key={req}
            className={cn(
              "flex items-start gap-2.5 rounded-md border border-[#E2E8F0] bg-white px-3 py-2",
              interactive && "cursor-pointer hover:border-[#CBD5E1] transition-colors"
            )}
          >
            <input
              type="checkbox"
              disabled={!interactive}
              className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-[#CBD5E1] text-[#1D4ED8] accent-[#1D4ED8] focus:ring-[#1D4ED8]/30"
            />
            <span className="text-xs leading-snug text-[#334155]">
              {EVIDENCE_REQUIREMENT_LABELS[req] || req.replace(/_/g, " ")}
            </span>
          </label>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] overflow-hidden",
        className
      )}
    >
      <div className="flex items-center gap-2 border-b border-[#BFDBFE] bg-[#DBEAFE]/60 px-4 py-2.5">
        <div className="flex h-6 w-6 items-center justify-center rounded bg-[#1D4ED8]">
          <Lock className="w-3.5 h-3.5 text-white" strokeWidth={2.5} />
        </div>
        <p className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">
          Evidentiary Standard Locked at Intake
        </p>
        <span className="ml-auto inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
          <ShieldCheck className="w-3 h-3" />
          permanent
        </span>
      </div>

      <div className="space-y-3.5 px-4 py-4">
        {defectClaim && (
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Defect claim to be eliminated
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#0F172A]">
              &ldquo;{defectClaim}&rdquo;
            </p>
          </div>
        )}

        {typeof minRepairMinutes === "number" && minRepairMinutes > 0 && (
          <div className="flex items-center gap-2 text-xs text-[#334155]">
            <Timer className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span className="font-semibold">Minimum plausible repair window:</span>
            <span className="font-mono font-bold tabular-nums text-[#0F172A]">
              {minRepairMinutes} min
            </span>
          </div>
        )}

        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1.5">
            Evidence required for closure
          </p>
          <ul className="space-y-1.5">
            {requirements.map((req, i) => (
              <li key={req} className="flex items-start gap-2">
                <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#1D4ED8] bg-white text-[9px] font-bold text-[#1D4ED8] font-mono">
                  {i + 1}
                </span>
                <span className="text-xs leading-snug text-[#334155]">
                  {EVIDENCE_REQUIREMENT_LABELS[req] || req.replace(/_/g, " ")}
                </span>
              </li>
            ))}
            {requirements.length === 0 && (
              <li className="text-xs text-[#64748B] italic">
                No additional mandatory evidence recorded for this asset.
              </li>
            )}
          </ul>
        </div>

        <p className="flex items-start gap-1.5 border-t border-[#BFDBFE] pt-3 text-[11px] leading-relaxed text-[#1E3A8A]">
          <MapPin className="mt-0.5 w-3 h-3 shrink-0" />
          This bar was written to the asset record before any repair began and cannot be
          lowered by the party being audited.
        </p>
      </div>
    </div>
  );
}
