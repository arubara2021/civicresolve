"use client";

import { cn } from "@/lib/utils";
import { VERDICT_STYLES } from "@/lib/constants";
import { formatCategory, formatDepartment } from "@/lib/format";
import type { ComplaintRecord } from "@/lib/types";
import { EvidentiaryStandardCard } from "@/components/civic/evidence-standard-card";
import { UrgencyChip } from "@/components/civic/priority-cell";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Building2,
  Users,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";

interface TriageContractCardProps {
  complaint: ComplaintRecord;
  onOpen?: () => void;
  onDashboard?: () => void;
}

function ConfidenceBar({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const tone =
    pct >= 80 ? "bg-[#059669]" : pct >= 55 ? "bg-[#1D4ED8]" : "bg-[#D97706]";
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-[#64748B]">{label}</span>
        <span className="font-mono font-bold tabular-nums text-[#0F172A]">{pct}%</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
        <div
          className={cn("h-full rounded-full transition-all duration-500", tone)}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function ImpactRing({ score, population }: { score: number; population: string }) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = 26;
  const c = 2 * Math.PI * r;
  const tone = clamped >= 70 ? "#DC2626" : clamped >= 40 ? "#D97706" : "#059669";
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-16 w-16 shrink-0">
        <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
          <circle cx="32" cy="32" r={r} fill="none" stroke="#F1F5F9" strokeWidth="6" />
          <circle
            cx="32"
            cy="32"
            r={r}
            fill="none"
            stroke={tone}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c - (clamped / 100) * c}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono text-sm font-bold tabular-nums text-[#0F172A]">
            {clamped}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
          Public impact
        </p>
        <p className="text-xs text-[#334155]">
          exposure <span className="font-semibold capitalize">{population.replace("_", " ")}</span>
        </p>
      </div>
    </div>
  );
}

export function TriageContractCard({ complaint, onOpen, onDashboard }: TriageContractCardProps) {
  const t = complaint.triage ?? {};
  const safetyFlags = t.safety_flags ?? [];
  const impact = t.public_impact;
  const dept = t.department;

  return (
    <div className="space-y-4 civic-fade-in">
      {/* Headline result */}
      <div className="rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#059669]">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[#065F46]">
              Report filed &amp; triaged, contract issued
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#047857]">
              Complaint{" "}
              <span className="font-mono font-bold">{complaint.id}</span> was classified,
              prioritised and routed. The closure standard below is now locked to asset{" "}
              <span className="font-mono font-bold">{complaint.asset_id}</span>.
            </p>
          </div>
        </div>
      </div>

      {/* Classification row */}
      <div className="rounded-lg border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] px-4 py-3">
          <Badge variant="cobalt" className="font-mono">
            {formatCategory(t.category ?? complaint.category)}
          </Badge>
          <UrgencyChip urgency={complaint.urgency} />
          <span className="ml-auto flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <Building2 className="h-3.5 w-3.5" />
            <span className="font-semibold text-[#334155]">
              {dept ? formatDepartment(dept.primary) : formatDepartment(complaint.department)}
            </span>
            {dept && (
              <span className="font-mono tabular-nums">
                · {Math.round(dept.confidence * 100)}%
              </span>
            )}
          </span>
        </div>

        <div className="grid gap-4 px-4 py-4 sm:grid-cols-2">
          <div className="space-y-3">
            {typeof t.category_confidence === "number" && (
              <ConfidenceBar value={t.category_confidence} label="Category confidence" />
            )}
            {impact && <ImpactRing score={impact.score} population={impact.affected_population} />}
          </div>

          <div className="space-y-3">
            {dept && dept.alternates?.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Alternate departments
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {dept.alternates.map((a) => (
                    <span
                      key={a}
                      className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 text-[11px] text-[#475569]"
                    >
                      {formatDepartment(a)}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {impact && impact.factors?.length > 0 && (
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Impact factors
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {impact.factors.map((f) => (
                    <span
                      key={f}
                      className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#475569]"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {t.urgency_reason && (
              <p className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] leading-relaxed text-[#475569]">
                <span className="font-bold uppercase tracking-wider text-[#64748B]">
                  Why {complaint.urgency}
                </span>
                <br />
                {t.urgency_reason}
              </p>
            )}
          </div>
        </div>

        {/* Safety flags — high visibility strip */}
        {safetyFlags.length > 0 && (
          <div className="flex items-start gap-2.5 border-t border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
                Safety flags raised at intake
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {safetyFlags.map((flag) => (
                  <span
                    key={flag}
                    className="rounded border border-[#FECACA] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DC2626]"
                  >
                    {flag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Plain-language summary */}
        {t.citizen_summary && (
          <div className="border-t border-[#F1F5F9] px-4 py-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              In plain language
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#0F172A]">{t.citizen_summary}</p>
          </div>
        )}
      </div>

      {/* The locked standard */}
      <EvidentiaryStandardCard
        defectClaim={t.defect_claim}
        evidenceRequired={t.evidence_required_for_closure}
        minRepairMinutes={t.min_repair_minutes ?? complaint.min_repair_minutes}
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-[#1D4ED8] px-4 text-sm font-medium text-white transition-colors hover:bg-[#1E3A8A]"
        >
          Track this complaint
          <ArrowRight className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onDashboard}
          className="inline-flex h-9 items-center rounded-md border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC]"
        >
          Go to dashboard
        </button>
      </div>
    </div>
  );
}
