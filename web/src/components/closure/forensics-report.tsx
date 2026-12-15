"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { formatDeficiencyRemedy } from "@/lib/format";
import { ChainLink, engineForLink } from "./chain-link";
import { BeforeAfterViewer } from "./before-after-viewer";
import { VerdictBadge } from "@/components/civic/verdict-badge";
import { Button } from "@/components/ui/button";
import type { ForensicReport, LinkResult } from "@/lib/types";
import {
  ShieldCheck,
  ShieldX,
  AlertTriangle,
  Cpu,
  Ruler,
  Link2,
  ThumbsUp,
  ThumbsDown,
  MessageSquareWarning,
} from "lucide-react";

interface ForensicsReportProps {
  report: ForensicReport;
  complaintId?: string;
  attemptId?: string;
  /** When supplied, the adjudication bar is rendered at the foot of the report. */
  onDecide?: (decision: "accept" | "reject", reason?: string) => Promise<void> | void;
  deciding?: boolean;
  /** Renders the citizen-accept / reject controls. */
  showAdjudication?: boolean;
  className?: string;
}

const REJECT_REASONS = [
  "The repair is incomplete or defective.",
  "The photograph does not show this location.",
  "The work order reference is not verifiable.",
];

export function ForensicsReport({
  report,
  complaintId,
  attemptId,
  onDecide,
  deciding = false,
  showAdjudication = false,
  className,
}: ForensicsReportProps) {
  const { decision, links, deficiencies, reuse_detected, reuse_matches, model_used, degraded } =
    report;
  const [rejectOpen, setRejectOpen] = useState(false);
  const [customReason, setCustomReason] = useState("");

  const order = new Map(links.map((l, i) => [l.link, i]));
  const deterministic = links.filter((l) => engineForLink(l.link) === "deterministic");
  const gemini = links.filter((l) => engineForLink(l.link) === "gemini");

  const sufficient = decision.sufficient;

  return (
    <div className={cn("space-y-5", className)}>
      {/* ── Verdict banner ─────────────────────────────────────────── */}
      <div
        className={cn(
          "overflow-hidden rounded-lg border",
          sufficient
            ? "border-[#A7F3D0] bg-[#ECFDF5]"
            : "border-[#FECACA] bg-[#FEF2F2]"
        )}
      >
        <div className="flex items-start gap-3.5 p-4">
          <div
            className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-md",
              sufficient ? "bg-[#059669]" : "bg-[#DC2626]"
            )}
          >
            {sufficient ? (
              <ShieldCheck className="h-5 w-5 text-white" />
            ) : (
              <ShieldX className="h-5 w-5 text-white" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                className={cn(
                  "text-base font-bold tracking-tight",
                  sufficient ? "text-[#065F46]" : "text-[#991B1B]"
                )}
              >
                {sufficient
                  ? "Evidence chain sufficient for closure"
                  : "Evidence chain insufficient, closure blocked"}
              </h3>
              <VerdictBadge
                verdict={sufficient ? "SUPPORTED" : "CONTRADICTED"}
                size="md"
                showIcon={false}
              />
            </div>
            <p
              className={cn(
                "mt-1 text-xs leading-relaxed",
                sufficient ? "text-[#047857]" : "text-[#B91C1C]"
              )}
            >
              {sufficient
                ? "All six links held. This closure may be presented to the citizen for acceptance."
                : `${decision.blocking_reasons.length} blocking finding${decision.blocking_reasons.length !== 1 ? "s" : ""} must be cleared before this attempt can close the complaint.`}
            </p>

            {(decision.failed_links.length > 0 ||
              decision.deficient_links.length > 0 ||
              decision.inconclusive_links.length > 0) && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {decision.failed_links.map((l) => (
                  <span
                    key={l}
                    className="rounded border border-[#FECACA] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#DC2626]"
                  >
                    ✗ {l.replace(/_/g, " ")}
                  </span>
                ))}
                {decision.deficient_links.map((l) => (
                  <span
                    key={l}
                    className="rounded border border-[#FDE68A] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]"
                  >
                    ! {l.replace(/_/g, " ")}
                  </span>
                ))}
                {decision.inconclusive_links.map((l) => (
                  <span
                    key={l}
                    className="rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#334155]"
                  >
                    ? {l.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {decision.blocking_reasons.length > 0 && (
          <div className="border-t border-[#FECACA] bg-white/60 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#B91C1C]">
              Blocking reasons
            </p>
            <ul className="mt-1.5 space-y-1">
              {decision.blocking_reasons.map((r, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-[#7F1D1D]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#DC2626]" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ── Warnings ──────────────────────────────────────────────── */}
      {degraded && (
        <div className="flex items-start gap-3 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
              Visual assessment degraded
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#B45309]">
              The vision audit could not complete for this attempt. The result is recorded as
              INCONCLUSIVE and routed to an independent reviewer rather than assumed to pass.
            </p>
          </div>
        </div>
      )}

      {reuse_detected && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
                Photograph reuse detected
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#B91C1C]">
                This image fingerprint matches evidence already submitted against another closure
                attempt.
              </p>
            </div>
          </div>
          {reuse_matches && reuse_matches.length > 0 && (
            <div className="mt-3 overflow-hidden rounded-md border border-[#FECACA] bg-white">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-[#F1F5F9] bg-[#F8FAFC] text-[10px] uppercase tracking-wider text-[#64748B]">
                    <th className="px-3 py-1.5 font-bold">Evidence</th>
                    <th className="px-3 py-1.5 font-bold">Complaint</th>
                    <th className="px-3 py-1.5 font-bold">Asset</th>
                    <th className="px-3 py-1.5 text-right font-bold">Hamming</th>
                  </tr>
                </thead>
                <tbody>
                  {reuse_matches.map((m, i) => (
                    <tr key={i} className="border-b border-[#F1F5F9] last:border-b-0">
                      <td className="px-3 py-1.5 font-mono text-[#0F172A]">{m.evidence_id}</td>
                      <td className="px-3 py-1.5 font-mono text-[#475569]">
                        {m.complaint_id ?? "–"}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-[#475569]">{m.asset_id ?? "–"}</td>
                      <td className="px-3 py-1.5 text-right font-mono font-bold tabular-nums text-[#DC2626]">
                        {m.hamming_distance}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Before / After ────────────────────────────────────────── */}
      <BeforeAfterViewer attemptId={attemptId} complaintId={complaintId} />

      {/* ── Six-link audit grid ───────────────────────────────────── */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <Link2 className="h-4 w-4 text-[#1D4ED8]" />
          <h4 className="text-sm font-bold tracking-tight text-[#0F172A]">
            Evidence chain: six links
          </h4>
          <span className="ml-auto font-mono text-[11px] tabular-nums text-[#94A3B8]">
            {links.filter((l) => l.verdict === "PASS").length}/{links.length} pass
          </span>
        </div>

        <AuditSection
          title="Deterministic checks"
          hint="Reproducible code paths: the same inputs always yield the same verdict."
          icon={<Ruler className="h-3.5 w-3.5" />}
          links={deterministic}
          order={order}
          engine="deterministic"
        />

        <AuditSection
          title="Gemini vision auditor"
          hint="Model-judged links, audited with temperature 0 and reported alongside the model identifier."
          icon={<Cpu className="h-3.5 w-3.5" />}
          links={gemini}
          order={order}
          engine="gemini"
          className="mt-4"
        />
      </div>

      {/* ── Deficiencies ──────────────────────────────────────────── */}
      {deficiencies.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-[#FDE68A] bg-white">
          <div className="flex items-center gap-2 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5">
            <MessageSquareWarning className="h-4 w-4 text-[#B45309]" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
              Deficiencies to remedy: {deficiencies.length}
            </h4>
          </div>
          <ol className="divide-y divide-[#F1F5F9]">
            {deficiencies.map((d, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[#FDE68A] bg-[#FFFBEB] font-mono text-[10px] font-bold text-[#B45309]">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold leading-snug text-[#0F172A]">{d.message}</p>
                    <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-px font-mono text-[10px] uppercase tracking-wide text-[#64748B]">
                      {d.code}
                    </span>
                    {d.link && (
                      <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-px font-mono text-[10px] text-[#64748B]">
                        {d.link}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                    <span className="font-bold uppercase tracking-wider text-[#64748B]">Remedy: </span>
                    {formatDeficiencyRemedy(d.code)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* ── Report meta ───────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 text-[#64748B]">
          {model_used && (
            <span className="inline-flex items-center gap-1">
              <Cpu className="h-3 w-3" />
              model <span className="font-mono font-semibold text-[#334155]">{model_used}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            attempt <span className="font-mono font-semibold text-[#334155]">{report.attempt_id}</span>
          </span>
        </div>
        <span className="font-mono tabular-nums text-[#94A3B8]">{report.generated_at}</span>
      </div>

      {/* ── Adjudication bar ──────────────────────────────────────── */}
      {showAdjudication && onDecide && (
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Citizen adjudication
            </p>
            <p className="mt-0.5 text-[11px] text-[#475569]">
              The forensic verdict is advisory. The citizen decides whether the repair is real.
            </p>
          </div>

          {!rejectOpen ? (
            <div className="flex flex-wrap gap-2 p-4">
              <Button
                variant="success"
                onClick={() => onDecide("accept")}
                isLoading={deciding}
                icon={<ThumbsUp className="h-4 w-4" />}
              >
                Accept · repair verified
              </Button>
              <Button
                variant="destructive"
                onClick={() => setRejectOpen(true)}
                icon={<ThumbsDown className="h-4 w-4" />}
              >
                Reject · not fixed
              </Button>
            </div>
          ) : (
            <div className="space-y-3 p-4">
              <p className="text-xs font-semibold text-[#334155]">
                Why are you rejecting this closure?
              </p>
              <div className="flex flex-wrap gap-1.5">
                {REJECT_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setCustomReason(r);
                      onDecide("reject", r);
                    }}
                    disabled={deciding}
                    className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-left text-[11px] text-[#475569] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#DC2626] disabled:opacity-50"
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Or describe the problem in your own words…"
                  className="h-9 min-w-0 flex-1 rounded-md border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
                <Button
                  variant="destructive"
                  disabled={!customReason.trim()}
                  isLoading={deciding}
                  onClick={() => onDecide("reject", customReason.trim())}
                >
                  Submit rejection
                </Button>
                <Button variant="ghost" onClick={() => setRejectOpen(false)} disabled={deciding}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AuditSection({
  title,
  hint,
  icon,
  links,
  order,
  engine,
  className,
}: {
  title: string;
  hint: string;
  icon: React.ReactNode;
  links: LinkResult[];
  order: Map<string, number>;
  engine: "deterministic" | "gemini";
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3", className)}>
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <span className="flex h-5 w-5 items-center justify-center rounded border border-[#E2E8F0] bg-white text-[#475569]">
          {icon}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">{title}</p>
          <p className="truncate text-[10px] text-[#94A3B8]">{hint}</p>
        </div>
        <span className="ml-auto font-mono text-[10px] tabular-nums text-[#64748B]">
          {links.length} link{links.length !== 1 ? "s" : ""}
        </span>
      </div>
      <div className="grid gap-2.5 md:grid-cols-2">
        {links.map((link, i) => (
          <ChainLink
            key={link.link}
            link={link}
            index={i}
            labelIndex={order.get(link.link) ?? i}
            engine={engine}
          />
        ))}
      </div>
    </div>
  );
}
