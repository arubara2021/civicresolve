"use client";

import { Topbar } from "./topbar";
import { SyntheticPill } from "./brand-mark";
import { ReactNode } from "react";
import { useSSE } from "@/hooks/use-sse";
import { useActor } from "@/app/providers";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/lib/query-keys";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const { actor } = useActor();
  const qc = useQueryClient();

  // Global SSE subscription — refreshes any relevant query on events
  useSSE({
    recipientId: actor,
    onEvent: (eventType) => {
      if (
        eventType.startsWith("complaint_") ||
        eventType === "reopened" ||
        eventType === "forensic_report_issued" ||
        eventType === "citizen_accepted" ||
        eventType === "citizen_rejected" ||
        eventType === "escalated" ||
        eventType === "reviewer_override"
      ) {
        qc.invalidateQueries({ queryKey: queryKeys.complaints.all });
        qc.invalidateQueries({ queryKey: queryKeys.escalations.all });
      }
    },
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <Topbar />
      <main className="flex-1">{children}</main>
      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-[#0F172A]">
                CivicResolve <span className="font-normal text-[#94A3B8]">·</span>{" "}
                <span className="font-normal text-[#64748B]">
                  From complaint to verified closure
                </span>
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                A protocol demonstration. Officer IDs and ward attribution only, no personal
                names are stored or displayed.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <SyntheticPill />
              <span className="text-xs text-[#94A3B8]">·</span>
              <div className="flex items-center gap-3 text-xs text-[#64748B]">
                <a
                  href="http://127.0.0.1:8000/docs"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-[#1D4ED8]"
                >
                  API Docs
                </a>
                <a
                  href="http://127.0.0.1:8000/openapi.json"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="transition-colors hover:text-[#1D4ED8]"
                >
                  OpenAPI
                </a>
                <span className="font-mono">v0.1.0</span>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
