"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PriorityBadge } from "./priority-badge";
import { StatusBadge } from "@/components/civic/status-badge";
import { SlaCountdown } from "@/components/civic/sla-countdown";
import { formatRelativeTime } from "@/lib/utils";
import { formatDepartment } from "@/lib/format";
import type { ComplaintSummary } from "@/lib/types";
import { MapPin, Building2, RotateCcw, ChevronRight } from "lucide-react";

interface ComplaintCardProps {
  complaint: ComplaintSummary;
}

export function ComplaintCard({ complaint }: ComplaintCardProps) {
  const isP1 = complaint.urgency === "P1";

  return (
    <Link href={`/complaint/${complaint.complaint_id}`} className="block group">
      <Card
        hoverable
        className={cn(
          "relative overflow-hidden",
          isP1 && "border-l-[3px] border-l-[#DC2626]"
        )}
      >
        <CardContent className="p-4">
          {/* Row 1 — title + priority */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[11px] font-bold tracking-tight text-[#1D4ED8]">
                  {complaint.complaint_id}
                </span>
                {complaint.reopen_count > 0 && (
                  <span className="inline-flex items-center gap-1 rounded border border-[#FDE68A] bg-[#FFFBEB] px-1.5 py-px text-[10px] font-bold uppercase tracking-wider text-[#B45309]">
                    <RotateCcw className="h-2.5 w-2.5" />
                    reopened {complaint.reopen_count}×
                  </span>
                )}
              </div>
              <h3 className="mt-1 text-sm font-semibold leading-snug tracking-tight text-[#0F172A] transition-colors group-hover:text-[#1D4ED8]">
                {complaint.title}
              </h3>
            </div>
            <PriorityBadge urgency={complaint.urgency} score={complaint.priority_score} compact />
          </div>

          {/* Row 2 — meta */}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[#64748B]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-[#94A3B8]" />
              <span className="font-mono">{complaint.ward}</span>
            </span>
            <span className="inline-flex items-center gap-1 truncate">
              <Building2 className="h-3 w-3 shrink-0 text-[#94A3B8]" />
              <span className="truncate">{formatDepartment(complaint.department)}</span>
            </span>
            <span className="ml-auto tabular-nums">{formatRelativeTime(complaint.created_at)}</span>
          </div>

          {/* Row 3 — status track + SLA */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#F1F5F9] pt-3">
            <StatusBadge status={complaint.status} subStatus={complaint.sub_status} size="sm" />
            {complaint.sub_status === "awaiting_citizen" && (
              <span className="ml-auto">
                <SlaCountdown deadline={complaint.sla_deadline} />
              </span>
            )}
          </div>

          <span className="mt-2 flex items-center justify-end gap-0.5 text-[11px] font-semibold text-[#94A3B8] opacity-0 transition-opacity duration-150 group-hover:opacity-100">
            Open record
            <ChevronRight className="h-3 w-3" />
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}

function cn(...classes: (string | boolean | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}
