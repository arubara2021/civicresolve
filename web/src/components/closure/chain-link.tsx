"use client";

import { cn } from "@/lib/utils";
import { formatLinkName } from "@/lib/format";
import { VerdictBadge, MetricChip } from "@/components/civic/verdict-badge";
import type { LinkResult } from "@/lib/types";
import {
  Clock,
  MapPin,
  Camera,
  Scale,
  Shield,
  Copy,
  Cpu,
  Ruler,
  BadgeInfo,
} from "lucide-react";

interface ChainLinkProps {
  link: LinkResult;
  index: number;
  /** Position in the canonical L1–L6 ordering (defaults to `index`). */
  labelIndex?: number;
  /** Which engine produced this verdict — drives the audit-grid sectioning. */
  engine?: "deterministic" | "gemini";
}

const linkIcons: Record<string, typeof Clock> = {
  temporal: Clock,
  geospatial: MapPin,
  visual_sufficiency: Camera,
  claim_evidence: Scale,
  provenance: Shield,
  duplication: Copy,
};

/** L3 and L4 are the only two links answered by the vision model. */
export function engineForLink(link: string): "deterministic" | "gemini" {
  return link === "visual_sufficiency" || link === "claim_evidence"
    ? "gemini"
    : "deterministic";
}

const toneByVerdict: Record<string, string> = {
  PASS: "border-l-[#059669]",
  FAIL: "border-l-[#DC2626]",
  DEFICIENT: "border-l-[#D97706]",
  INCONCLUSIVE: "border-l-[#CBD5E1]",
};

export function ChainLink({ link, index, labelIndex, engine }: ChainLinkProps) {
  const LinkIcon = linkIcons[link.link] || Shield;
  const resolvedEngine = engine ?? engineForLink(link.link);
  const n = (labelIndex ?? index) + 1;
  const isGemini = resolvedEngine === "gemini";

  const hasMetric =
    typeof link.measured_value === "number" && typeof link.threshold === "number";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-[#E2E8F0] border-l-[3px] bg-white p-4 shadow-xs",
        toneByVerdict[link.verdict] || "border-l-[#CBD5E1]",
        "civic-fade-in transition-shadow duration-150 hover:shadow-sm"
      )}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-md border",
            isGemini
              ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
              : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
          )}
        >
          <LinkIcon className="h-4 w-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
                  L{n}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded border px-1 py-px text-[9px] font-bold uppercase tracking-wider",
                    isGemini
                      ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                  )}
                  title={
                    isGemini
                      ? "Verdict produced by the Gemini vision auditor"
                      : "Verdict produced by a deterministic code check"
                  }
                >
                  {isGemini ? (
                    <>
                      <Cpu className="h-2.5 w-2.5" />
                      Gemini
                    </>
                  ) : (
                    <>
                      <Ruler className="h-2.5 w-2.5" />
                      Deterministic
                    </>
                  )}
                </span>
              </div>
              <h4 className="mt-1 text-sm font-semibold tracking-tight text-[#0F172A]">
                {formatLinkName(link.link)}
              </h4>
            </div>
            <VerdictBadge verdict={link.verdict} linkLabel="" />
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#475569]">{link.reason}</p>

          {hasMetric && (
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-[#F1F5F9] bg-[#F8FAFC] px-2.5 py-1.5">
              <MetricChip
                label="measured"
                value={(link.measured_value as number).toFixed(1)}
                unit={link.unit ?? undefined}
                tone={
                  (link.measured_value as number) <= (link.threshold as number) ? "good" : "bad"
                }
              />
              <MetricChip
                label="threshold"
                value={(link.threshold as number).toFixed(1)}
                unit={link.unit ?? undefined}
              />
            </div>
          )}

          {link.matched_ids && link.matched_ids.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                <BadgeInfo className="h-3 w-3" />
                matched
              </span>
              {link.matched_ids.map((id) => (
                <span
                  key={id}
                  className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-px font-mono text-[10px] text-[#334155]"
                >
                  {id}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
