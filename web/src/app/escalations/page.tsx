"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader, StatTile } from "@/components/civic/page-header";
import { StatusBadge } from "@/components/civic/status-badge";
import { PriorityBreakdown } from "@/components/civic/priority-cell";
import { VerdictBadge } from "@/components/civic/verdict-badge";
import { ForensicsReport } from "@/components/closure/forensics-report";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { formatDepartment } from "@/lib/format";
import type { EscalationDetailResponse, EscalationQueueItem } from "@/lib/types";
import {
  Gavel,
  Inbox,
  ShieldCheck,
  ShieldAlert,
  Users,
  ArrowUpRight,
  Send,
  X,
  AlertTriangle,
  Scale,
  CheckCircle2,
  XCircle,
} from "lucide-react";

type ReviewDecision = "accept" | "reject";

/** Fixed demo reviewer. Decisions are recorded under this identifier. */
const REVIEWER_ID = "REV-01";

export default function EscalationsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const [ward, setWard] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filters = { ward: ward.trim() || undefined };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.escalations.list(filters),
    queryFn: () => api.listEscalations({ ...filters, limit: 200 }),
  });

  const items = data?.items ?? [];

  const stats = useMemo(() => {
    const chainPassed = items.filter((i) => i.chain_sufficient === true).length;
    const chainFailed = items.filter((i) => i.chain_sufficient === false).length;
    const protected_ = items.filter((i) => i.officer_protection_flag).length;
    return { total: items.length, chainPassed, chainFailed, protected: protected_ };
  }, [items]);

  return (
    <AppShell>
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6 lg:py-10">
        <PageHeader
          eyebrow="Independent reviewer"
          title="Escalation review queue"
          description={
            <>
              Escalations arrive here when a citizen rejects a closure the chain passed, or when
              the chain itself failed repeatedly. Reviewer decisions are recorded, quorum-tracked
              and appended to the asset passport, never applied silently.
            </>
          }
          actions={
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-4 text-sm font-medium text-[#475569] shadow-xs transition-colors duration-150 hover:border-[#CBD5E1] hover:text-[#0F172A]"
            >
              Back to dashboard
            </Link>
          }
        />

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile
            label="Escalations"
            value={stats.total}
            icon={<Gavel className="h-3.5 w-3.5" />}
            tone="cobalt"
          />
          <StatTile
            label="Chain passed"
            value={stats.chainPassed}
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            tone="emerald"
          />
          <StatTile
            label="Chain failed"
            value={stats.chainFailed}
            icon={<ShieldAlert className="h-3.5 w-3.5" />}
            tone="crimson"
          />
          <StatTile
            label="Officer protection"
            value={stats.protected}
            icon={<Users className="h-3.5 w-3.5" />}
            tone="amber"
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          {/* ── Queue ───────────────────────────────────────────── */}
          <aside className="min-w-0">
            <div className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs">
              <Select
                label="Filter by ward"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
              >
                <option value="">All wards</option>
                <option value="WARD-12">WARD-12</option>
                <option value="WARD-07">WARD-07</option>
                <option value="WARD-03">WARD-03</option>
              </Select>
            </div>

            <div className="mt-4">
              {isLoading ? (
                <SkeletonRows count={5} />
              ) : isError ? (
                <EmptyState
                  tone="cobalt"
                  icon={<AlertTriangle className="h-5 w-5" />}
                  title="Could not reach the API"
                  description="Start the Flask backend on http://127.0.0.1:8000/api, then retry."
                  action={
                    <Button variant="outline" onClick={() => refetch()}>
                      Retry
                    </Button>
                  }
                />
              ) : items.length === 0 ? (
                <EmptyState
                  icon={<Inbox className="h-5 w-5" />}
                  title="No escalations pending"
                  description="When a citizen rejects a chain-passed closure, or an attempt fails repeatedly, it appears here for independent review."
                />
              ) : (
                <ul className="space-y-2.5">
                  {items.map((item, i) => (
                    <li key={item.complaint_id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.complaint_id)}
                        className={`w-full overflow-hidden rounded-lg border bg-white p-3.5 text-left shadow-xs transition-all duration-150 hover:border-[#CBD5E1] hover:shadow-sm civic-fade-in ${
                          selectedId === item.complaint_id
                            ? "border-[#1D4ED8] ring-1 ring-[#1D4ED8]/25"
                            : "border-[#E2E8F0]"
                        }`}
                        style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-[#1D4ED8]">
                            {item.complaint_id}
                          </span>
                          <PriorityBreakdown
                            urgency={item.urgency}
                            score={item.priority_score}
                            compact
                          />
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug tracking-tight text-[#0F172A]">
                          {item.title}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <StatusBadge
                            status={item.status}
                            subStatus={item.sub_status}
                            size="sm"
                          />
                          {item.chain_sufficient === true && (
                            <span className="rounded border border-[#A7F3D0] bg-[#ECFDF5] px-1.5 py-px font-mono text-[10px] font-bold uppercase tracking-wider text-[#047857]">
                              chain passed
                            </span>
                          )}
                          {item.chain_sufficient === false && (
                            <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-1.5 py-px font-mono text-[10px] font-bold uppercase tracking-wider text-[#B91C1C]">
                              chain failed
                            </span>
                          )}
                          {item.officer_protection_flag && (
                            <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-px font-mono text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                              protection
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center gap-2 border-t border-[#F1F5F9] pt-2 text-[11px] text-[#64748B]">
                          <span className="font-mono">{item.ward}</span>
                          <span className="truncate">{formatDepartment(item.department)}</span>
                          <span className="ml-auto font-mono tabular-nums">
                            {item.failed_attempt_count} failed
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          {/* ── Detail ──────────────────────────────────────────── */}
          <main className="min-w-0">
            {selectedId ? (
              <EscalationDetail
                key={selectedId}
                complaintId={selectedId}
                reviewerId={REVIEWER_ID}
                onReviewed={async () => {
                  await qc.invalidateQueries({ queryKey: queryKeys.escalations.all });
                  await qc.invalidateQueries({ queryKey: queryKeys.complaints.all });
                }}
                onClose={() => setSelectedId(null)}
              />
            ) : (
              <div className="hidden lg:block">
                <EmptyState
                  tone="cobalt"
                  icon={<Scale className="h-5 w-5" />}
                  title="Select an escalation"
                  description="The full record (forensic report, decision history, quorum state and the officer-protection check) loads here. Nothing is editable; every review is a recorded, justified decision."
                />
              </div>
            )}
          </main>
        </div>
      </div>
    </AppShell>
  );
}

/* ────────────────────────────────────────────────────────────────
   Escalation detail — evidence first, then the decision
   ──────────────────────────────────────────────────────────────── */

function EscalationDetail({
  complaintId,
  reviewerId,
  onReviewed,
  onClose,
}: {
  complaintId: string;
  reviewerId: string;
  onReviewed: () => Promise<void> | void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const [decision, setDecision] = useState<ReviewDecision>("accept");
  const [justification, setJustification] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.escalations.detail(complaintId),
    queryFn: () => api.getEscalation(complaintId),
  });

  async function submitReview() {
    if (!justification.trim()) return;
    setSubmitting(true);
    try {
      const result = await api.submitReview(complaintId, {
        reviewer_id: reviewerId,
        decision,
        justification: justification.trim(),
      });
      toast({
        title: decision === "accept" ? "Closure upheld" : "Returned to department",
        description: result.replayed
          ? "This decision was already on record, no duplicate applied."
          : `Recorded as ${result.decision} · ${result.status} / ${result.sub_status}`,
        variant: decision === "accept" ? "success" : "warning",
      });
      setJustification("");
      await onReviewed();
      await refetch();
    } catch (err: any) {
      toast({ title: "Review failed", description: err.message, variant: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-lg" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div>
        <Alert variant="error" title="Escalation unavailable">
          {(error as Error)?.message ?? `Escalation ${complaintId} could not be loaded.`}
        </Alert>
        <div className="mt-3 flex gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  const detail: EscalationDetailResponse = data;
  const c = detail.complaint;
  const report = detail.forensic_report;
  const quorum = detail.quorum;
  const protection = detail.officer_protection;
  const canReview = detail.allowed_actions.includes("review");

  return (
    <div className="space-y-5 civic-fade-in">
      {/* Header */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
        <header className="flex items-start gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#64748B]">
              <span className="font-bold text-[#1D4ED8]">{c.id}</span>
              <span className="text-[#CBD5E1]">·</span>
              <span>asset {c.asset_id}</span>
              <span className="text-[#CBD5E1]">·</span>
              <span>{c.ward}</span>
              <Link
                href={`/passport/${c.asset_id}`}
                className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
              >
                passport <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-[#0F172A]">{c.title}</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={c.status} subStatus={c.sub_status} size="sm" />
              <span className="rounded border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                Escalation reason: {detail.reason}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close escalation detail"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Quorum + officer protection */}
        <div className="grid gap-px bg-[#E2E8F0] sm:grid-cols-2">
          <div className="bg-white p-4">
            <div className="flex items-center gap-2">
              <Users className="h-3.5 w-3.5 text-[#64748B]" />
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Citizen quorum
              </p>
              <span
                className={`ml-auto rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                  quorum.met
                    ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                    : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                }`}
              >
                {quorum.met ? "met" : "open"}
              </span>
            </div>
            <div className="mt-3 flex items-end gap-4">
              <div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                  {quorum.accepts}
                  <span className="text-sm font-normal text-[#94A3B8]">/{quorum.required}</span>
                </p>
                <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  accepts required
                </p>
              </div>
              <div className="pb-1">
                <p className="font-mono text-sm font-bold tabular-nums text-[#475569]">
                  {quorum.reporters}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">reporters</p>
              </div>
            </div>
            {/* Progress bar */}
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#F1F5F9]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  quorum.met ? "bg-[#059669]" : "bg-[#D97706]"
                }`}
                style={{
                  width: `${Math.min(100, Math.round((quorum.accepts / Math.max(1, quorum.required)) * 100))}%`,
                }}
              />
            </div>
          </div>

          <div className="bg-white p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[#64748B]" />
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Officer protection check
              </p>
              <span
                className={`ml-auto rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                  protection.flag
                    ? "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]"
                    : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                }`}
              >
                {protection.flag ? "flagged" : "not flagged"}
              </span>
            </div>
            <dl className="mt-3 space-y-1.5 text-xs">
              <ProtectionRow
                label="Chain verdict"
                value={protection.chain_passed ? "PASSED" : "FAILED"}
                tone={protection.chain_passed ? "good" : "bad"}
              />
              <ProtectionRow
                label="Citizen rejected"
                value={protection.citizen_rejected ? "YES" : "NO"}
                tone={protection.citizen_rejected ? "bad" : undefined}
              />
            </dl>
            <p className="mt-3 border-t border-[#F1F5F9] pt-2.5 text-[10px] leading-relaxed text-[#64748B]">
              A flag marks a pattern where repeated deficient submissions came from one officer ID.
              The flag is attributed to the identifier and ward only, never to a personal name.
            </p>
          </div>
        </div>
      </section>

      {/* Forensic report */}
      {report ? (
        <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] pb-3">
            <Scale className="h-4 w-4 text-[#1D4ED8]" />
            <h3 className="text-sm font-bold tracking-tight text-[#0F172A]">
              Forensic report under review
            </h3>
            <VerdictBadge
              verdict={report.decision.sufficient ? "SUPPORTED" : "CONTRADICTED"}
              size="md"
              showIcon={false}
            />
            <span className="ml-auto font-mono text-[10px] text-[#94A3B8]">
              attempt {report.attempt_id}
            </span>
          </div>
          <ForensicsReport
            report={report}
            complaintId={c.id}
            attemptId={detail.latest_attempt?.id}
          />
        </section>
      ) : (
        <EmptyState
          icon={<AlertTriangle className="h-5 w-5" />}
          title="No forensic report on this escalation"
          description="The escalation was raised without a generated report, likely a repeated-failure escalation rather than a disputed closure."
        />
      )}

      {/* Decision history */}
      {detail.decisions.length > 0 && (
        <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
          <header className="border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Recorded decisions · {detail.decisions.length}
            </h3>
          </header>
          <ul className="divide-y divide-[#F1F5F9]">
            {detail.decisions.map((d: any) => (
              <li key={d.decision_id ?? d.id} className="px-4 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      d.decision === "accept"
                        ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
                        : "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
                    }`}
                  >
                    {d.decision === "accept" ? (
                      <CheckCircle2 className="h-2.5 w-2.5" />
                    ) : (
                      <XCircle className="h-2.5 w-2.5" />
                    )}
                    {d.decision}
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#334155]">
                    {d.actor_id}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                    {d.actor_type}
                  </span>
                  <span className="ml-auto font-mono text-[10px] tabular-nums text-[#94A3B8]">
                    {new Date(d.created_at).toLocaleString()}
                  </span>
                </div>
                {d.reason && (
                  <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">{d.reason}</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Review bar ─────────────────────────────────────────── */}
      <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
        <header className="flex items-center gap-2 border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
          <Gavel className="h-3.5 w-3.5 text-[#1D4ED8]" />
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
            Reviewer decision
          </h3>
          <span className="ml-auto font-mono text-[10px] text-[#94A3B8]">{reviewerId}</span>
        </header>

        {!canReview ? (
          <div className="p-4">
            <Alert variant="warning" title="Review not currently allowed">
              The state machine does not permit a review action on this record right now. The
              escalation may already be decided or the complaint may have moved state.
            </Alert>
          </div>
        ) : (
          <div className="p-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDecision("accept")}
                aria-pressed={decision === "accept"}
                className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-bold transition-colors duration-150 ${
                  decision === "accept"
                    ? "border-[#059669] bg-[#ECFDF5] text-[#047857]"
                    : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#A7F3D0]"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Uphold closure · evidence holds
              </button>
              <button
                type="button"
                onClick={() => setDecision("reject")}
                aria-pressed={decision === "reject"}
                className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-bold transition-colors duration-150 ${
                  decision === "reject"
                    ? "border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C]"
                    : "border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#FECACA]"
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                Return · evidence insufficient
              </button>
            </div>

            <div className="mt-3">
              <Textarea
                label="Justification"
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                rows={3}
                placeholder={
                  decision === "accept"
                    ? "State why the evidence chain holds despite the escalation, referencing specific links."
                    : "State which links fail and what the department must remedy."
                }
                hint="Required. This text is appended to the asset passport and is publicly readable."
                minLength={10}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-3">
              <p className="text-[11px] text-[#64748B]">
                Decisions are append-only and quorum-tracked. There is no edit path.
              </p>
              <Button
                variant={decision === "accept" ? "success" : "destructive"}
                isLoading={submitting}
                disabled={!justification.trim() || justification.trim().length < 10}
                onClick={submitReview}
                icon={<Send className="h-4 w-4" />}
              >
                Record review
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function ProtectionRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "bad";
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[#64748B]">{label}</dt>
      <dd
        className={`font-mono font-bold ${
          tone === "good"
            ? "text-[#059669]"
            : tone === "bad"
              ? "text-[#DC2626]"
              : "text-[#0F172A]"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
