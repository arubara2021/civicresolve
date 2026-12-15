"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader, StatTile } from "@/components/civic/page-header";
import { StatusBadge } from "@/components/civic/status-badge";
import { PriorityBreakdown } from "@/components/civic/priority-cell";
import { SlaCountdown } from "@/components/civic/sla-countdown";
import { EvidentiaryStandardCard } from "@/components/civic/evidence-standard-card";
import { VerdictBadge } from "@/components/civic/verdict-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Alert } from "@/components/ui/alert";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { formatDepartment, formatCategory } from "@/lib/format";
import type { ComplaintSummary, Status, Urgency } from "@/lib/types";
import {
  Inbox,
  Search,
  RotateCcw,
  AlertTriangle,
  ArrowUpRight,
  X,
  Activity,
  ShieldAlert,
  PanelRightOpen,
} from "lucide-react";

export default function AdminPage() {
  const qc = useQueryClient();
  const [ward, setWard] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [urgency, setUrgency] = useState<Urgency | "">("");
  const [refreshing, setRefreshing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filters = {
    ward: ward.trim() || undefined,
    status: status || undefined,
    urgency: urgency || undefined,
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.complaints.list(filters),
    queryFn: () => api.listComplaints({ ...filters, limit: 200 }),
  });

  const complaints = useMemo(() => {
    const items = data?.items ?? [];
    return [...items].sort((a, b) => b.priority_score - a.priority_score);
  }, [data]);

  /** Chronic failures: assets carrying more than one complaint, or any reopened ticket. */
  const chronic = useMemo(() => {
    const byAsset = new Map<string, { count: number; title: string; ward: string; reopens: number }>();
    for (const c of complaints) {
      const e = byAsset.get(c.asset_id);
      if (e) {
        e.count += 1;
        e.reopens += c.reopen_count;
      } else {
        byAsset.set(c.asset_id, {
          count: 1,
          title: c.title,
          ward: c.ward,
          reopens: c.reopen_count,
        });
      }
    }
    return [...byAsset.entries()]
      .filter(([, v]) => v.count > 1 || v.reopens > 0)
      .map(([asset_id, v]) => ({ asset_id, ...v }))
      .sort((a, b) => b.count + b.reopens - (a.count + a.reopens))
      .slice(0, 5);
  }, [complaints]);

  const stats = useMemo(() => {
    const p1 = complaints.filter((c) => c.urgency === "P1").length;
    const disputed = complaints.filter(
      (c) => c.sub_status === "disputed" || c.sub_status === "escalated"
    ).length;
    const awaiting = complaints.filter((c) => c.sub_status === "awaiting_citizen").length;
    const reopened = complaints.filter((c) => c.reopen_count > 0).length;
    return { p1, disputed, awaiting, reopened };
  }, [complaints]);

  const handleResetDemo = async () => {
    setRefreshing(true);
    try {
      await api.resetDemo();
      await qc.invalidateQueries({ queryKey: queryKeys.complaints.all });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6 lg:py-10">
        <PageHeader
          eyebrow="Department officer · Admin triage"
          title="Priority-sorted triage queue"
          description={
            <>
              Ranked by the computed queue score. There is no manual &ldquo;Resolved&rdquo; control
              anywhere on this screen. Status advances only through evidence.
            </>
          }
          actions={
            <>
              <Button
                variant="outline"
                onClick={handleResetDemo}
                isLoading={refreshing}
                icon={<RotateCcw className="h-4 w-4" />}
              >
                Reset demo
              </Button>
              <Link
                href="/report"
                className="inline-flex h-9 items-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-4 text-sm font-medium text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
              >
                New report
              </Link>
            </>
          }
        />

        {/* ── Summary strip ─────────────────────────────────────── */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Queue size" value={complaints.length} icon={<Inbox className="h-3.5 w-3.5" />} />
          <StatTile
            label="P1 critical"
            value={stats.p1}
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
            tone="crimson"
          />
          <StatTile
            label="Disputed / escalated"
            value={stats.disputed}
            icon={<ShieldAlert className="h-3.5 w-3.5" />}
            tone="amber"
          />
          <StatTile
            label="Reopened assets"
            value={stats.reopened}
            icon={<Activity className="h-3.5 w-3.5" />}
            tone="cobalt"
          />
        </div>

        {/* ── Chronic-failure callout ───────────────────────────── */}
        {chronic.length > 0 && (
          <div className="mt-6 overflow-hidden rounded-lg border border-[#FDE68A] bg-[#FFFBEB]">
            <div className="flex items-start gap-3 px-4 py-3.5">
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#D97706]">
                <AlertTriangle className="h-4 w-4 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-[#92400E]">
                  Chronic failure signal
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#B45309]">
                  These physical assets keep coming back. That is a maintenance pattern, not bad
                  luck. The asset history weight exists precisely to lift them.
                </p>
              </div>
            </div>
            <div className="grid gap-px border-t border-[#FDE68A] bg-[#FDE68A] sm:grid-cols-2 lg:grid-cols-5">
              {chronic.map((a) => (
                <Link
                  key={a.asset_id}
                  href={`/passport/${a.asset_id}`}
                  className="group bg-[#FFFBEB] px-4 py-3 transition-colors hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F172A]">{a.asset_id}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#B45309] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                  <p className="mt-1 line-clamp-1 text-[11px] text-[#475569]">{a.title}</p>
                  <div className="mt-2 flex items-center gap-2 font-mono text-[10px] tabular-nums text-[#B45309]">
                    <span>{a.count} report{a.count !== 1 ? "s" : ""}</span>
                    {a.reopens > 0 && <span>· {a.reopens} reopen{a.reopens !== 1 ? "s" : ""}</span>}
                    <span className="ml-auto">{a.ward}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* ── Filter bar ────────────────────────────────────────── */}
        <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="a-ward"
                className="block text-xs font-semibold uppercase tracking-wider text-[#334155]"
              >
                Ward
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <Input
                  id="a-ward"
                  placeholder="e.g. WARD-12"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="pl-8 font-mono"
                />
              </div>
            </div>
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value as Status | "")}
            >
              <option value="">All statuses</option>
              <option value="Reported">Reported</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
            </Select>
            <Select
              label="Urgency"
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as Urgency | "")}
            >
              <option value="">All urgencies</option>
              <option value="P1">P1 · Critical</option>
              <option value="P2">P2 · High</option>
              <option value="P3">P3 · Moderate</option>
              <option value="P4">P4 · Low</option>
            </Select>
          </div>
        </div>

        {/* ── Table ─────────────────────────────────────────────── */}
        <div className="mt-6">
          {isLoading ? (
            <SkeletonRows count={7} />
          ) : isError ? (
            <EmptyState
              tone="cobalt"
              icon={<AlertTriangle className="h-5 w-5" />}
              title="Could not reach the API"
              description="Start the Flask backend on http://127.0.0.1:8000/api, then retry."
              action={<Button variant="outline">Retry</Button>}
            />
          ) : complaints.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title="The queue is empty"
              description="No complaints match the current filters."
            />
          ) : (
            <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
              <div className="overflow-x-auto civic-scrollbar">
                <table className="w-full min-w-[900px] text-left">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                      <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Complaint
                      </th>
                      <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Asset / ward
                      </th>
                      <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Department
                      </th>
                      <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Priority
                      </th>
                      <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Status
                      </th>
                      <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        SLA
                      </th>
                      <th className="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Record
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {complaints.map((c) => (
                      <tr
                        key={c.complaint_id}
                        className="group transition-colors duration-150 hover:bg-[#F8FAFC]"
                      >
                        <td className="px-4 py-3 align-top">
                          <p className="font-mono text-[11px] font-bold text-[#1D4ED8]">
                            {c.complaint_id}
                          </p>
                          <p className="mt-0.5 max-w-[260px] truncate text-sm font-medium tracking-tight text-[#0F172A]">
                            {c.title}
                          </p>
                          <p className="mt-0.5 text-[10px] uppercase tracking-wider text-[#94A3B8]">
                            {formatCategory(c.category)}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="font-mono text-[11px] font-semibold text-[#334155]">
                            {c.asset_id}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">{c.ward}</p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <p className="max-w-[160px] truncate text-xs text-[#475569]">
                            {formatDepartment(c.department)}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <PriorityBreakdown
                            urgency={c.urgency}
                            score={c.priority_score}
                            compact
                          />
                        </td>
                        <td className="px-3 py-3 align-top">
                          <StatusBadge
                            status={c.status}
                            subStatus={c.sub_status}
                            size="sm"
                            stacked
                          />
                        </td>
                        <td className="px-3 py-3 align-top">
                          {c.sub_status === "awaiting_citizen" ? (
                            <SlaCountdown deadline={c.sla_deadline} />
                          ) : (
                            <span className="font-mono text-[11px] tabular-nums text-[#94A3B8]">
                              {c.sla_deadline ? new Date(c.sla_deadline).toLocaleDateString() : "–"}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right align-top">
                          <button
                            type="button"
                            onClick={() => setSelectedId(c.complaint_id)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#475569] opacity-0 transition-all duration-150 hover:border-[#BFDBFE] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] focus:opacity-100 group-hover:opacity-100"
                          >
                            <PanelRightOpen className="h-3.5 w-3.5" />
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {selectedId && (
        <TriageDrawer complaintId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </AppShell>
  );
}

/* ────────────────────────────────────────────────────────────────
   Slide-over drawer — locked standard vs. what was actually filed
   ──────────────────────────────────────────────────────────────── */

function TriageDrawer({
  complaintId,
  onClose,
}: {
  complaintId: string;
  onClose: () => void;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.complaints.detail(complaintId),
    queryFn: () => api.getComplaint(complaintId),
  });

  const complaint = data?.complaint;
  const latestAttempt = data?.attempts?.[0];
  const report = latestAttempt?.forensic_report ?? null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#0F172A]/40 backdrop-blur-[1px] civic-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Triage detail for ${complaintId}`}
        className="relative flex h-full w-full max-w-[720px] flex-col border-l border-[#E2E8F0] bg-white shadow-md civic-slide-right"
      >
        <header className="flex items-start gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] font-bold text-[#1D4ED8]">{complaintId}</p>
            <h2 className="mt-0.5 truncate text-base font-bold tracking-tight text-[#0F172A]">
              {isLoading ? "Loading record…" : complaint?.title}
            </h2>
            {complaint && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={complaint.status} subStatus={complaint.sub_status} size="sm" />
                <span className="font-mono text-[11px] text-[#64748B]">{complaint.asset_id}</span>
                <span className="font-mono text-[11px] text-[#64748B]">{complaint.ward}</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close triage detail"
            className="rounded-md p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </header>

        <div className="civic-scrollbar flex-1 overflow-y-auto p-5">
          {isLoading ? (
            <div className="space-y-3">
              <div className="h-24 animate-pulse rounded-lg bg-[#F1F5F9]" />
              <div className="h-40 animate-pulse rounded-lg bg-[#F1F5F9]" />
              <div className="h-40 animate-pulse rounded-lg bg-[#F1F5F9]" />
            </div>
          ) : isError || !complaint ? (
            <Alert variant="error" title="Record unavailable">
              The complaint could not be loaded from the API.
            </Alert>
          ) : (
            <div className="space-y-5 civic-fade-in">
              {/* Side-by-side: locked standard vs. filed evidence */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Locked standard vs. filed evidence
                  </p>
                  <Link
                    href={`/complaint/${complaint.id}`}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Open full record
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>

                <div className="grid gap-3 lg:grid-cols-2">
                  {/* LEFT — locked at intake */}
                  <EvidentiaryStandardCard
                    defectClaim={complaint.triage?.defect_claim}
                    evidenceRequired={complaint.triage?.evidence_required_for_closure}
                    minRepairMinutes={complaint.min_repair_minutes}
                  />

                  {/* RIGHT — what was actually submitted */}
                  <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white">
                    <div className="flex items-center gap-2 border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                        Filed evidence
                      </p>
                      {latestAttempt ? (
                        <span className="ml-auto font-mono text-[10px] tabular-nums text-[#64748B]">
                          attempt #{latestAttempt.attempt_number}
                        </span>
                      ) : (
                        <span className="ml-auto text-[10px] uppercase tracking-wider text-[#94A3B8]">
                          none yet
                        </span>
                      )}
                    </div>

                    {!latestAttempt ? (
                      <div className="px-4 py-6 text-center">
                        <p className="text-xs text-[#64748B]">No closure attempt filed.</p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                          The standard above remains the only bar, and nothing has been measured
                          against it yet.
                        </p>
                      </div>
                    ) : (
                      <div className="p-4">
                        <dl className="space-y-2 text-xs">
                          <Row label="Officer ID">
                            <span className="font-mono font-bold">{latestAttempt.officer_id}</span>
                          </Row>
                          <Row label="Work order">
                            <span className="font-mono font-bold">
                              {latestAttempt.work_order_reference ?? "–"}
                            </span>
                          </Row>
                          <Row label="Submitted">
                            <span className="font-mono tabular-nums">
                              {new Date(latestAttempt.submitted_at).toLocaleString()}
                            </span>
                          </Row>
                          <Row label="Chain verdict">
                            {report ? (
                              <VerdictBadge
                                verdict={report.decision.sufficient ? "PASS" : "FAIL"}
                                size="sm"
                              />
                            ) : (
                              <span className="text-[#94A3B8]">pending</span>
                            )}
                          </Row>
                        </dl>

                        <div className="mt-3 border-t border-[#F1F5F9] pt-3">
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                            Audit links
                          </p>
                          <div className="space-y-1.5">
                            {report?.links.map((l) => (
                              <div
                                key={l.link}
                                className="flex items-center gap-2 rounded-md border border-[#F1F5F9] bg-[#F8FAFC] px-2.5 py-1.5"
                              >
                                <span className="min-w-0 flex-1 truncate text-[11px] text-[#475569]">
                                  {l.link.replace(/_/g, " ")}
                                </span>
                                <VerdictBadge verdict={l.verdict} size="sm" showIcon={false} />
                              </div>
                            ))}
                          </div>
                        </div>

                        {latestAttempt.deficiencies.length > 0 && (
                          <div className="mt-3 rounded-md border border-[#FDE68A] bg-[#FFFBEB] p-3">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
                              {latestAttempt.deficiencies.length} deficiencies
                            </p>
                            <ul className="mt-1.5 space-y-1">
                              {latestAttempt.deficiencies.map((d, i) => (
                                <li key={i} className="text-[11px] leading-snug text-[#B45309]">
                                  · {d.message}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Triage contract summary */}
              {complaint.triage && (
                <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Intake triage contract
                  </p>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] text-[#64748B]">Category</p>
                      <p className="text-xs font-semibold text-[#0F172A]">
                        {formatCategory(complaint.triage.category ?? complaint.category)}
                        {typeof complaint.triage.category_confidence === "number" && (
                          <span className="ml-1.5 font-mono font-normal text-[#94A3B8]">
                            {Math.round(complaint.triage.category_confidence * 100)}%
                          </span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-[#64748B]">Department</p>
                      <p className="text-xs font-semibold text-[#0F172A]">
                        {formatDepartment(complaint.triage.department?.primary ?? complaint.department)}
                      </p>
                    </div>
                    {complaint.triage.safety_flags && complaint.triage.safety_flags.length > 0 && (
                      <div className="sm:col-span-2">
                        <p className="text-[11px] text-[#64748B]">Safety flags</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {complaint.triage.safety_flags.map((f) => (
                            <span
                              key={f}
                              className="rounded border border-[#FECACA] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#DC2626]"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3">
          <p className="text-[11px] text-[#64748B]">
            Officer IDs and ward attribution only, no personal names.
          </p>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </footer>
      </aside>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[#64748B]">{label}</dt>
      <dd className="text-right text-[#0F172A]">{children}</dd>
    </div>
  );
}
