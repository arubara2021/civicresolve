"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader, StatTile } from "@/components/civic/page-header";
import { ComplaintCard } from "@/components/dashboard/complaint-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/civic/status-badge";
import { SlaCountdown } from "@/components/civic/sla-countdown";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import type { Status, Urgency } from "@/lib/types";
import {
  Search,
  RotateCcw,
  FilePlus,
  Inbox,
  AlertTriangle,
  Timer,
  CheckCircle2,
  Filter,
  X,
} from "lucide-react";

export default function DashboardPage() {
  const qc = useQueryClient();

  const [ward, setWard] = useState("");
  const [status, setStatus] = useState<Status | "">("");
  const [urgency, setUrgency] = useState<Urgency | "">("");
  const [refreshing, setRefreshing] = useState(false);

  const filters = {
    ward: ward.trim() || undefined,
    status: status || undefined,
    urgency: urgency || undefined,
  };

  const { data, isLoading, isError } = useQuery({
    queryKey: queryKeys.complaints.list(filters),
    queryFn: () => api.listComplaints({ ...filters, limit: 100 }),
  });

  const complaints = useMemo(() => data?.items ?? [], [data]);
  const total = data?.total ?? 0;

  const stats = useMemo(() => {
    const reported = complaints.filter((c) => c.status === "Reported").length;
    const inProgress = complaints.filter((c) => c.status === "In Progress").length;
    const resolved = complaints.filter((c) => c.status === "Resolved").length;
    const awaiting = complaints.filter((c) => c.sub_status === "awaiting_citizen").length;
    const p1 = complaints.filter((c) => c.urgency === "P1").length;
    return { reported, inProgress, resolved, awaiting, p1 };
  }, [complaints]);

  const hasFilters = !!filters.ward || !!filters.status || !!filters.urgency;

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
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10">
        <PageHeader
          eyebrow="Citizen dashboard"
          title="Your complaint records"
          description={
            <>
              Sorted by computed priority: <span className="font-mono">45%</span> urgency ·{" "}
              <span className="font-mono">30%</span> public impact ·{" "}
              <span className="font-mono">25%</span> asset history risk, so a location that keeps
              failing keeps rising.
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
                <FilePlus className="h-4 w-4" />
                New report
              </Link>
            </>
          }
        />

        {/* ── Summary strip ─────────────────────────────────────── */}
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <StatTile
            label="Total records"
            value={total}
            icon={<Inbox className="h-3.5 w-3.5" />}
            tone="neutral"
          />
          <StatTile
            label="Reported"
            value={stats.reported}
            icon={<FilePlus className="h-3.5 w-3.5" />}
            tone="cobalt"
          />
          <StatTile
            label="In progress"
            value={stats.inProgress}
            icon={<Timer className="h-3.5 w-3.5" />}
            tone="amber"
          />
          <StatTile
            label="Resolved"
            value={stats.resolved}
            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
            tone="emerald"
          />
          <StatTile
            label="Awaiting you"
            value={stats.awaiting}
            icon={<Timer className="h-3.5 w-3.5" />}
            tone="neutral"
          />
          <StatTile
            label="P1 critical"
            value={stats.p1}
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
            tone="crimson"
          />
        </div>

        {/* ── Filter bar ────────────────────────────────────────── */}
        <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 pb-3">
            <Filter className="h-3.5 w-3.5 text-[#64748B]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              Filters
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setWard("");
                  setStatus("");
                  setUrgency("");
                }}
                className="ml-auto inline-flex items-center gap-1 rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#64748B] transition-colors hover:border-[#CBD5E1] hover:text-[#0F172A]"
              >
                <X className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <label
                htmlFor="f-ward"
                className="block text-xs font-semibold uppercase tracking-wider text-[#334155]"
              >
                Ward
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
                <Input
                  id="f-ward"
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

          {/* Stage legend — the fixed three-stage vocabulary */}
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#F1F5F9] pt-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Lifecycle
            </span>
            <StatusBadge status="Reported" showSub={false} size="sm" />
            <StatusBadge status="In Progress" showSub={false} size="sm" />
            <StatusBadge status="Resolved" showSub={false} size="sm" />
            <span className="ml-auto text-[11px] text-[#94A3B8]">
              Verification detail always appears as a separate secondary pill.
            </span>
          </div>
        </div>

        {/* ── Results ───────────────────────────────────────────── */}
        <div className="mt-6">
          {isLoading ? (
            <SkeletonRows count={6} />
          ) : isError ? (
            <EmptyState
              tone="cobalt"
              icon={<AlertTriangle className="h-5 w-5" />}
              title="Could not reach the API"
              description="Start the Flask backend on http://127.0.0.1:8000/api, then retry."
              action={
                <Button variant="outline" onClick={() => qc.invalidateQueries()}>
                  Retry
                </Button>
              }
            />
          ) : complaints.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-5 w-5" />}
              title={hasFilters ? "No complaints match your filters" : "No complaints yet"}
              description={
                hasFilters
                  ? "Try clearing the ward, status or urgency filters above."
                  : "File a report and the intake triage will lock an evidentiary standard for that asset."
              }
              action={
                hasFilters ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setWard("");
                      setStatus("");
                      setUrgency("");
                    }}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Link
                    href="/report"
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-4 text-sm font-medium text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
                  >
                    <FilePlus className="h-4 w-4" />
                    File a report
                  </Link>
                )
              }
            />
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#64748B]">
                  Showing{" "}
                  <span className="font-mono font-bold tabular-nums text-[#0F172A]">
                    {complaints.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-mono font-bold tabular-nums text-[#0F172A]">{total}</span>{" "}
                  record{total !== 1 ? "s" : ""}
                </p>
                {stats.awaiting > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-[#F1F5F9] px-2 py-1 text-[11px] font-semibold text-[#334155]">
                    <SlaCountdown deadline={complaints.find((c) => c.sub_status === "awaiting_citizen")?.sla_deadline ?? null} />
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {complaints.map((c) => (
                  <ComplaintCard key={c.complaint_id} complaint={c} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}
