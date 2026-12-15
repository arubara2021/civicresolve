"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { StatusBadge } from "@/components/civic/status-badge";
import { StageTrack } from "@/components/civic/stage-track";
import { PriorityBreakdown } from "@/components/civic/priority-cell";
import { SlaCountdown } from "@/components/civic/sla-countdown";
import { EvidentiaryStandardCard } from "@/components/civic/evidence-standard-card";
import { VerdictBadge } from "@/components/civic/verdict-badge";
import { ForensicsReport } from "@/components/closure/forensics-report";
import { ClosureForm } from "@/components/closure/closure-form";
import { PassportTimeline } from "@/components/passport/passport-timeline";
import { MiniMap } from "@/components/map/mini-map";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useToast } from "@/components/ui/toast";
import { formatDepartment, formatCategory } from "@/lib/format";
import type {
  ComplaintDetailResponse,
  AssetPassportResponse,
  ChainVerification,
} from "@/lib/types";
import {
  ArrowLeft,
  MapPin,
  Building2,
  Calendar,
  Lock,
  Shield,
  Link2,
  RotateCcw,
  ChevronDown,
  X,
} from "lucide-react";

/**
 * Fixed demo actors. Every action is attributed to the party that is entitled
 * to take it, so no manual role switching is needed anywhere in the UI.
 */
const ACTOR = {
  citizen: { id: "CIT-201", type: "citizen" },
  officer: { id: "OFF-117", type: "officer" },
  admin: { id: "ADM-01", type: "admin" },
} as const;

export default function ComplaintDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const { toast } = useToast();

  const [data, setData] = useState<ComplaintDetailResponse | null>(null);
  const [passport, setPassport] = useState<AssetPassportResponse | null>(null);
  const [chain, setChain] = useState<ChainVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const detail = await api.getComplaint(id);
      setData(detail);
      const assetId = detail.complaint.asset_id;
      const [pass, verify] = await Promise.all([
        api.getPassport(assetId),
        api.verifyChain(assetId),
      ]);
      setPassport(pass);
      setChain(verify);
    } catch (err: any) {
      setError(err?.message || "Could not load this complaint.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = async () => {
    try {
      const detail = await api.getComplaint(id);
      setData(detail);
      const verify = await api.verifyChain(detail.complaint.asset_id);
      setChain(verify);
    } catch {
      /* keep the last good snapshot */
    }
  };

  async function handleStatusUpdate(
    action: string,
    by: keyof typeof ACTOR,
    extra: Record<string, unknown> = {}
  ) {
    setActionLoading(true);
    try {
      await api.updateStatus(id, {
        actor_id: ACTOR[by].id,
        actor_type: ACTOR[by].type,
        action,
        ...extra,
      } as any);
      toast({ title: `Action applied: ${action.replace(/_/g, " ")}`, variant: "success" });
      await refresh();
    } catch (err: any) {
      toast({ title: "Action failed", description: err.message, variant: "error" });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleClosure(formData: FormData) {
    const result = await api.submitClosure(id, formData);
    toast({
      title: `Attempt #${result.attempt_number} filed`,
      description: result.chain_sufficient
        ? "The six-link chain passed."
        : "The chain found deficiencies.",
      variant: result.chain_sufficient ? "success" : "warning",
    });
    await load();
    return result;
  }

  async function handleDecision(attemptId: string, decision: "accept" | "reject", reason?: string) {
    setActionLoading(true);
    try {
      await api.decide(attemptId, { actor_id: ACTOR.citizen.id, decision, reason });
      toast({
        title: decision === "accept" ? "Closure accepted" : "Closure rejected",
        description:
          decision === "accept"
            ? "The complaint is now Resolved, citizen-accepted."
            : "Returned to the department with your reason.",
        variant: decision === "accept" ? "success" : "error",
      });
      await load();
    } catch (err: any) {
      toast({ title: "Decision failed", description: err.message, variant: "error" });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReopen() {
    if (!reopenReason.trim()) return;
    setActionLoading(true);
    try {
      await api.reopenComplaint(id, { actor_id: ACTOR.citizen.id, reason: reopenReason.trim() });
      toast({ title: "Complaint reopened", variant: "warning" });
      setReopenOpen(false);
      setReopenReason("");
      await load();
    } catch (err: any) {
      toast({ title: "Reopen failed", description: err.message, variant: "error" });
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="mt-5 h-9 w-2/3" />
          <Skeleton className="mt-3 h-4 w-1/2" />
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Skeleton className="h-40 w-full" />
              <Skeleton className="h-64 w-full" />
            </div>
            <Skeleton className="h-96 w-full" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (error || !data) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
          <Alert variant="error" title="Record unavailable">
            {error ?? "This complaint could not be loaded."}
          </Alert>
          <div className="mt-4">
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Back to dashboard
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  const c = data.complaint;
  const attempts = data.attempts ?? [];
  const latestAttempt = attempts[0];
  const latestReport = latestAttempt?.forensic_report ?? null;
  const sub = c.sub_status;

  // State-based gating: every entitlement the current lifecycle state allows
  // is offered directly, attributed to the correct demo actor.
  const canAssign = sub === "triaged";
  const canStartWork = sub === "assigned";
  const canFileClosure =
    sub === "work_in_progress" || sub === "disputed" || sub === "assigned";
  const canAdjudicate = sub === "awaiting_citizen" && !!latestAttempt;
  const canReopen = c.status === "Resolved";

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10">
        {/* Back */}
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to dashboard
        </button>

        {/* ── Record header ────────────────────────────────────── */}
        <header className="border-b border-[#E2E8F0] pb-6 civic-fade-in">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#64748B]">
                <span className="font-bold text-[#1D4ED8]">{c.id}</span>
                <span className="text-[#CBD5E1]">·</span>
                <span>asset {c.asset_id}</span>
                <span className="text-[#CBD5E1]">·</span>
                <span>{c.ward}</span>
                <span className="text-[#CBD5E1]">·</span>
                <Link
                  href={`/passport/${c.asset_id}`}
                  className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                >
                  open passport
                </Link>
              </div>

              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                {c.title}
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#475569]">
                {c.description}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <StatusBadge status={c.status} subStatus={c.sub_status} />
                <UrgencyChipLite urgency={c.urgency} />
                <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                  <Building2 className="h-3.5 w-3.5 text-[#94A3B8]" />
                  {formatDepartment(c.department)}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                  <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
                  <span className="tabular-nums">
                    {new Date(c.created_at).toLocaleDateString()}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                  <MapPin className="h-3.5 w-3.5 text-[#94A3B8]" />
                  {formatCategory(c.category)}
                </span>
                {c.sub_status === "awaiting_citizen" && (
                  <SlaCountdown deadline={c.sla_deadline} />
                )}
              </div>
            </div>

            <div className="shrink-0 rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs lg:w-[260px]">
              <PriorityBreakdown
                urgency={c.urgency}
                score={c.priority_score}
                impactScore={c.impact_score ?? null}
                historyRisk={c.history_risk ?? null}
              />
            </div>
          </div>

          {/* Three-stage lifecycle track */}
          <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Lifecycle
              </span>
              <StageTrack status={c.status} className="sm:flex-1" />
              <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#94A3B8]">
                reopened {c.reopen_count}× · attempts {c.attempt_count} · failed{" "}
                {c.failed_attempt_count}
              </span>
            </div>
          </div>
        </header>

        {/* ── Body ─────────────────────────────────────────────── */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <main className="min-w-0 space-y-5 lg:col-span-2">
            {/* Actions */}
            {(canAssign || canStartWork || canReopen || sub === "disputed") && (
              <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs civic-fade-in">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Available actions
                  </span>
                  <div className="ml-auto flex flex-wrap gap-2">
                    {canAssign && (
                      <Button
                        variant="primary"
                        isLoading={actionLoading}
                        onClick={() =>
                          handleStatusUpdate("assign", "admin", {
                            assignee_department: c.department,
                          })
                        }
                      >
                        Assign to department
                      </Button>
                    )}
                    {canStartWork && (
                      <Button
                        variant="primary"
                        isLoading={actionLoading}
                        onClick={() => handleStatusUpdate("start_work", "officer")}
                      >
                        Start work
                      </Button>
                    )}
                    {canReopen && (
                      <Button
                        variant="outline"
                        icon={<RotateCcw className="h-4 w-4" />}
                        onClick={() => setReopenOpen((v) => !v)}
                      >
                        Reopen this complaint
                      </Button>
                    )}
                  </div>
                </div>

                {reopenOpen && canReopen && (
                  <div className="mt-3 space-y-2 border-t border-[#F1F5F9] pt-3 civic-fade-in">
                    <label
                      htmlFor="reopen-reason"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#334155]"
                    >
                      Why is the defect still present?
                    </label>
                    <textarea
                      id="reopen-reason"
                      value={reopenReason}
                      onChange={(e) => setReopenReason(e.target.value)}
                      rows={3}
                      placeholder="Describe what is still broken at this location."
                      className="w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                    />
                    <div className="flex gap-2">
                      <Button
                        variant="destructive"
                        isLoading={actionLoading}
                        disabled={!reopenReason.trim()}
                        onClick={handleReopen}
                      >
                        Confirm reopen
                      </Button>
                      <Button variant="ghost" onClick={() => setReopenOpen(false)}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {sub === "disputed" && (
                  <p className="mt-3 border-t border-[#F1F5F9] pt-3 text-xs text-[#B45309]">
                    This attempt was returned with deficiencies. File a corrected attempt below.
                  </p>
                )}
              </section>
            )}

            {/* Forensic report — the centrepiece */}
            {latestAttempt?.forensic_report ? (
              <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5 civic-fade-in">
                <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] pb-3">
                  <Link2 className="h-4 w-4 text-[#1D4ED8]" />
                  <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">
                    Closure forensics report
                  </h2>
                  <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#64748B]">
                    attempt #{latestAttempt.attempt_number}
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-[#94A3B8]">
                    {latestAttempt.officer_id}
                  </span>
                </div>

                <ForensicsReport
                  report={latestAttempt.forensic_report}
                  complaintId={c.id}
                  attemptId={latestAttempt.id}
                  showAdjudication={canAdjudicate}
                  deciding={actionLoading}
                  onDecide={(decision, reason) =>
                    handleDecision(latestAttempt.id, decision, reason)
                  }
                />
              </section>
            ) : (
              <section className="rounded-lg border border-dashed border-[#E2E8F0] bg-white p-6 text-center shadow-xs">
                <Shield className="mx-auto h-6 w-6 text-[#CBD5E1]" />
                <p className="mt-2 text-sm font-semibold text-[#475569]">
                  No forensic report yet
                </p>
                <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#94A3B8]">
                  A report is generated the moment a closure attempt is filed. Until then there is
                  nothing to verify, only the locked standard below.
                </p>
              </section>
            )}

            {/* Attempt history */}
            {attempts.length > 1 && (
              <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
                <header className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Attempt history · {attempts.length}
                  </h3>
                </header>
                <ul className="divide-y divide-[#F1F5F9]">
                  {attempts.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <span className="font-mono text-[11px] font-bold tabular-nums text-[#1D4ED8]">
                        #{a.attempt_number}
                      </span>
                      <span className="font-mono text-[11px] text-[#475569]">{a.officer_id}</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                        {new Date(a.submitted_at).toLocaleString()}
                      </span>
                      <span className="ml-auto flex items-center gap-2">
                        {a.work_order_reference && (
                          <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] text-[#64748B]">
                            {a.work_order_reference}
                          </span>
                        )}
                        <VerdictBadge
                          verdict={
                            a.forensic_report
                              ? a.forensic_report.decision.sufficient
                                ? "PASS"
                                : "FAIL"
                              : "INCONCLUSIVE"
                          }
                          size="sm"
                          showIcon={false}
                        />
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Closure submission */}
            {canFileClosure && latestAttempt?.forensic_report?.decision.sufficient && (
              <Alert variant="info" title="A closure has already passed the chain">
                The citizen must accept or reject attempt #{latestAttempt.attempt_number} before
                another attempt is needed. The citizen verdict bar appears once the report is
                loaded below.
              </Alert>
            )}

            {canFileClosure &&
              (!latestAttempt?.forensic_report?.decision.sufficient ||
                sub === "disputed") && (
                <ClosureForm
                  complaintId={c.id}
                  onSubmit={handleClosure}
                  defectClaim={c.triage?.defect_claim}
                  evidenceRequired={c.triage?.evidence_required_for_closure}
                  minRepairMinutes={c.min_repair_minutes}
                />
              )}
          </main>

          {/* ── Sidebar ────────────────────────────────────────── */}
          <aside className="min-w-0 space-y-5">
            {/* Location */}
            <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
              <header className="flex items-center gap-2 border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
                <MapPin className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                  Asset location
                </h3>
                <span className="ml-auto font-mono text-[10px] tabular-nums text-[#94A3B8]">
                  {c.lat.toFixed(5)}, {c.lng.toFixed(5)}
                </span>
              </header>
              <div className="p-3">
                <MiniMap
                  lat={c.lat}
                  lng={c.lng}
                  radiusM={passport?.asset.radius_m}
                  zoom={17}
                />
              </div>
            </section>

            {/* Locked standard */}
            <EvidentiaryStandardCard
              defectClaim={c.triage?.defect_claim}
              evidenceRequired={c.triage?.evidence_required_for_closure}
              minRepairMinutes={c.min_repair_minutes}
            />

            {/* Passport timeline */}
            <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-[#475569]" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                  Asset passport
                </h3>
                <Link
                  href={`/passport/${c.asset_id}`}
                  className="ml-auto text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                >
                  full record
                </Link>
              </div>
              <PassportTimeline
                events={passport?.timeline ?? data.timeline ?? []}
                chainValid={chain?.valid ?? true}
                verification={chain}
              />
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

function UrgencyChipLite({ urgency }: { urgency: "P1" | "P2" | "P3" | "P4" }) {
  const map = {
    P1: "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]",
    P2: "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]",
    P3: "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]",
    P4: "border-[#CBD5E1] bg-[#F1F5F9] text-[#334155]",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${map[urgency]}`}
    >
      {urgency}
    </span>
  );
}
