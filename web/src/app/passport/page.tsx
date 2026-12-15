"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader, StatTile } from "@/components/civic/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { formatRelativeTime } from "@/lib/utils";
import { ScrollText, MapPin, ArrowRight, FileText, Layers, AlertTriangle } from "lucide-react";

interface AssetRow {
  asset_id: string;
  ward: string;
  reports: number;
  latest_title: string;
  latest_at: string;
  reopened: number;
}

export default function PassportIndexPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.complaints.list({}),
    queryFn: () => api.listComplaints({ limit: 200 }),
  });

  const assets: AssetRow[] = useMemo(() => {
    const map = new Map<string, AssetRow>();
    for (const c of data?.items ?? []) {
      const existing = map.get(c.asset_id);
      if (existing) {
        existing.reports += 1;
        existing.reopened += c.reopen_count;
        if (new Date(c.created_at) > new Date(existing.latest_at)) {
          existing.latest_at = c.created_at;
          existing.latest_title = c.title;
        }
      } else {
        map.set(c.asset_id, {
          asset_id: c.asset_id,
          ward: c.ward,
          reports: 1,
          latest_title: c.title,
          latest_at: c.created_at,
          reopened: c.reopen_count,
        });
      }
    }
    return [...map.values()].sort((a, b) => b.reports - a.reports);
  }, [data]);

  const totalReports = assets.reduce((n, a) => n + a.reports, 0);
  const repeatAssets = assets.filter((a) => a.reports > 1 || a.reopened > 0).length;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10">
        <PageHeader
          eyebrow="Civic asset passports"
          title="The record is the asset, not the ticket"
          description={
            <>
              Tickets are temporary; the physical location is permanent. Complaints, closure
              attempts, forensic verdicts, citizen rejections and reviewer overrides all append to
              the asset&rsquo;s own hash-chained history.
            </>
          }
          actions={
            <Link
              href="/passport/AST-0042"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-4 text-sm font-medium text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
            >
              Open seeded asset AST-0042
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Assets" value={assets.length} icon={<Layers className="h-3.5 w-3.5" />} />
          <StatTile
            label="Complaints on record"
            value={totalReports}
            icon={<FileText className="h-3.5 w-3.5" />}
            tone="cobalt"
          />
          <StatTile
            label="Repeat-failure assets"
            value={repeatAssets}
            icon={<ScrollText className="h-3.5 w-3.5" />}
            tone="amber"
          />
          <StatTile
            label="Demo ward"
            value="WARD-12"
            icon={<MapPin className="h-3.5 w-3.5" />}
            tone="neutral"
          />
        </div>

        <div className="mt-6">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-44 w-full rounded-lg" />
              ))}
            </div>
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
          ) : assets.length === 0 ? (
            <EmptyState
              icon={<ScrollText className="h-5 w-5" />}
              title="No assets recorded yet"
              description="File a report. An asset passport is created automatically at intake, before any repair begins."
              action={
                <Link
                  href="/report"
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-4 text-sm font-medium text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
                >
                  File a report
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {assets.map((a, i) => {
                const chronic = a.reports > 1 || a.reopened > 0;
                return (
                  <Link
                    key={a.asset_id}
                    href={`/passport/${a.asset_id}`}
                    className="group block civic-fade-in"
                    style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                  >
                    <div
                      className={`h-full overflow-hidden rounded-lg border bg-white p-4 shadow-xs transition-all duration-150 hover:border-[#CBD5E1] hover:shadow-sm ${
                        chronic ? "border-l-[3px] border-l-[#D97706] border-[#E2E8F0]" : "border-[#E2E8F0]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] transition-colors group-hover:border-[#BFDBFE] group-hover:bg-[#EFF6FF] group-hover:text-[#1D4ED8]">
                          <ScrollText className="h-4 w-4" />
                        </div>
                        <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-[#334155]">
                          {a.reports} report{a.reports !== 1 ? "s" : ""}
                        </span>
                      </div>

                      <h3 className="mt-3 font-mono text-base font-bold tracking-tight text-[#0F172A] transition-colors group-hover:text-[#1D4ED8]">
                        {a.asset_id}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#64748B]">
                        {a.latest_title}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3 text-[11px] text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#94A3B8]" />
                          <span className="font-mono">{a.ward}</span>
                        </span>
                        {a.reopened > 0 && (
                          <span className="rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-px font-mono text-[10px] font-bold text-[#B45309]">
                            reopened {a.reopened}×
                          </span>
                        )}
                        <span className="ml-auto tabular-nums">
                          {formatRelativeTime(a.latest_at)}
                        </span>
                      </div>

                      <span className="mt-2 flex items-center justify-end gap-1 text-[11px] font-semibold text-[#94A3B8] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                        Inspect chain
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

