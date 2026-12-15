"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/layout/app-shell";
import { StatTile } from "@/components/civic/page-header";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import {
  Shield,
  FileText,
  Scale,
  Link2,
  ScrollText,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Lock,
  Fingerprint,
  Cpu,
  Ruler,
  Camera,
  Clock,
  MapPin,
  Copy,
  Hash,
  Sparkles,
} from "lucide-react";

const LINKS = [
  {
    id: "L1",
    icon: Clock,
    engine: "deterministic" as const,
    title: "Temporal",
    desc: "EXIF capture timestamp vs complaint filing time vs plausible repair duration. A photo taken before the report cannot evidence a later repair.",
  },
  {
    id: "L2",
    icon: MapPin,
    engine: "deterministic" as const,
    title: "Claimed presence (EXIF)",
    desc: "GPS within the asset's tolerance ring, reported as claimed presence from metadata, never as verified attendance.",
  },
  {
    id: "L3",
    icon: Camera,
    engine: "gemini" as const,
    title: "Visual sufficiency",
    desc: "Gemini vision audit at temperature 0: is this frame capable of evidencing the repair at all?",
  },
  {
    id: "L4",
    icon: Scale,
    engine: "gemini" as const,
    title: "Claim–evidence",
    desc: "Every claim in the closure text reconciled against what is actually visible in the photograph.",
  },
  {
    id: "L5",
    icon: Fingerprint,
    engine: "deterministic" as const,
    title: "Provenance & reuse",
    desc: "Metadata integrity, edit-software flags, and perceptual-hash scan against prior evidence in the ward.",
  },
  {
    id: "L6",
    icon: Copy,
    engine: "deterministic" as const,
    title: "Duplication",
    desc: "Exact and TF-IDF cosine match against the ward closure corpus, including shared typos across bulk closures.",
  },
];

const PASSPORT_EVENTS = [
  { type: "complaint_reported", actor: "CIT-201", time: "180 min ago" },
  { type: "triage_completed", actor: "system", time: "179 min ago" },
  { type: "complaint_assigned", actor: "ADM-01", time: "178 min ago" },
  { type: "work_started", actor: "OFF-117", time: "165 min ago" },
  { type: "closure_attempt_submitted", actor: "OFF-117", time: "47 min ago" },
  { type: "forensic_report_issued", actor: "system", time: "47 min ago" },
  { type: "citizen_rejected", actor: "CIT-201", time: "31 min ago" },
];

export default function HomePage() {
  const { data } = useQuery({
    queryKey: queryKeys.complaints.list({}),
    queryFn: () => api.listComplaints({ limit: 200 }),
  });

  const stats = useMemo(() => {
    const items = data?.items ?? [];
    const open = items.filter((c) => c.status !== "Resolved").length;
    return {
      total: data?.total ?? 0,
      open,
      resolved: (data?.total ?? 0) - open,
    };
  }, [data]);

  return (
    <AppShell>
      {/* ── HERO ───────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-[#E2E8F0] bg-white">
        {/* faint blueprint grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #F1F5F9 1px, transparent 1px), linear-gradient(to bottom, #F1F5F9 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(ellipse 80% 70% at 50% 0%, black 40%, transparent 100%)",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-3xl civic-fade-in">
            <Badge variant="cobalt" dot className="mb-5">
              Evidence-verified civic resolution
            </Badge>

            <h1 className="text-4xl font-bold leading-[1.06] tracking-tight text-[#0F172A] sm:text-5xl lg:text-6xl">
              From complaint to{" "}
              <span className="text-[#1D4ED8]">verified closure</span>, with an evidence chain,
              not a dropdown.
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Every civic app can tell you a complaint was closed. CivicResolve can tell you
              whether it was actually fixed, and it keeps that record permanently, per physical
              asset.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/report"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-5 text-sm font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
              >
                <FileText className="h-4 w-4" />
                File a complaint
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-5 text-sm font-semibold text-[#334155] shadow-xs transition-colors duration-150 hover:border-[#94A3B8] hover:text-[#0F172A]"
              >
                <Shield className="h-4 w-4" />
                Open dashboard
              </Link>
            </div>
          </div>

          {/* Live stat strip */}
          <div className="mt-12 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3 civic-fade-in">
            <StatTile
              label="Complaints filed"
              value={stats.total}
              icon={<FileText className="h-3.5 w-3.5" />}
            />
            <StatTile
              label="Currently active"
              value={stats.open}
              icon={<AlertTriangle className="h-3.5 w-3.5" />}
              tone="amber"
            />
            <StatTile
              label="Resolved records"
              value={stats.resolved}
              icon={<CheckCircle2 className="h-3.5 w-3.5" />}
              tone="emerald"
            />
          </div>
        </div>
      </section>

      {/* ── THE PROBLEM ────────────────────────────────────────── */}
      <section className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-3xl civic-fade-in">
            <p className="civic-section-label mb-3 flex items-center gap-2">
              <span className="h-px w-4 bg-[#1D4ED8]" />
              The problem
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
              Closure is a status field, not an evidentiary claim.
            </h2>
            <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#475569] sm:text-base">
              <p>
                Gurugram, 2026: municipal officials uploaded AI-edited photographs and spoofed GPS
                coordinates to close complaints never attended. Panchkula, 2026: six pothole
                complaints closed with identical remarks (including identical typos) and
                identical photographs that still showed damaged roads.
              </p>
              <p>
                Three failure modes, one root cause:{" "}
                <span className="font-semibold text-[#0F172A]">
                  a dropdown can be changed from a desk. A repair cannot.
                </span>
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-2">
              {["Spoofed GPS", "Bulk-closure text", "Reused photographs"].map((f) => (
                <span
                  key={f}
                  className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-semibold text-[#B91C1C]"
                >
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── THE SIX LINKS ──────────────────────────────────────── */}
      <section className="border-b border-[#E2E8F0] bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl civic-fade-in">
            <p className="civic-section-label mb-3 flex items-center gap-2">
              <span className="h-px w-4 bg-[#1D4ED8]" />
              The evidence chain
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
              Six links. Every one must hold.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-base">
              Before a record can display <Badge variant="success">Resolved</Badge>, it must pass
              a forensically audited chain. Four links are deterministic code checks; two are
              model-judged and reported with their model identifier.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {LINKS.map((link, i) => {
              const Icon = link.icon;
              const isGemini = link.engine === "gemini";
              return (
                <div
                  key={link.id}
                  className="group rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-xs transition-all duration-150 hover:border-[#CBD5E1] hover:shadow-sm civic-fade-in"
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border transition-colors duration-150 ${
                        isGemini
                          ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] group-hover:border-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] group-hover:border-[#CBD5E1]"
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                        isGemini
                          ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]"
                      }`}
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

                  <h3 className="mt-4 text-sm font-bold tracking-tight text-[#0F172A]">
                    <span className="mr-1.5 font-mono text-[#1D4ED8]">{link.id}</span>
                    {link.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{link.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── PASSPORT ───────────────────────────────────────────── */}
      <section className="border-b border-[#E2E8F0] bg-[#F8FAFC] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2">
            <div className="civic-fade-in">
              <p className="civic-section-label mb-3 flex items-center gap-2">
                <span className="h-px w-4 bg-[#1D4ED8]" />
                The civic asset passport
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
                The record is the asset, not the ticket.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-base">
                Tickets are temporary. A pothole at a junction is permanent. Every complaint,
                closure attempt, forensic report, citizen rejection and reviewer override appends
                to the asset&rsquo;s own hash-chained history, visible in full, editable by
                no one.
              </p>

              <ul className="mt-6 space-y-3">
                {[
                  "One road segment resolved 6 times and re-reported 7 → chronic failure, not bad luck",
                  "One closure text reused across 6 assets → bulk-closure signature",
                  "One officer ID with repeated deficiencies → training or audit need, attributed to the ID only",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-[#475569]">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#1D4ED8]" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <Link
                  href="/passport/AST-0042"
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-4 text-sm font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
                >
                  View sample passport
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Hash-chain mock */}
            <div className="civic-fade-in" style={{ animationDelay: "120ms" }}>
              <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                      Asset passport
                    </p>
                    <p className="font-mono text-sm font-bold tracking-tight text-[#0F172A]">
                      AST-0042 · WARD-12
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#047857]">
                    <Shield className="h-3 w-3" />
                    chain valid
                  </span>
                </div>

                <div className="p-5">
                  <div className="relative">
                    <div className="absolute bottom-3 left-[11px] top-3 w-px bg-[#E2E8F0]" />
                    <ol className="space-y-0">
                      {PASSPORT_EVENTS.map((ev, i) => {
                        const rejected = ev.type === "citizen_rejected";
                        const isLast = i === PASSPORT_EVENTS.length - 1;
                        return (
                          <li
                            key={ev.type}
                            className="relative flex items-start gap-3 pb-4 last:pb-0"
                          >
                            <span
                              className={`relative z-10 mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 border-white ${
                                rejected
                                  ? "bg-[#DC2626]"
                                  : isLast
                                    ? "bg-[#1D4ED8]"
                                    : "bg-[#94A3B8]"
                              }`}
                            >
                              {rejected ? (
                                <XDot />
                              ) : (
                                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`truncate font-mono text-[11px] font-semibold ${
                                  rejected ? "text-[#DC2626]" : "text-[#334155]"
                                }`}
                              >
                                {ev.type}
                              </p>
                              <div className="mt-0.5 flex items-center gap-2 text-[10px] text-[#94A3B8]">
                                <span className="font-mono">{ev.actor}</span>
                                <span>·</span>
                                <span className="tabular-nums">{ev.time}</span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>

                  <div className="mt-4 flex items-center gap-2 rounded-md border border-[#F1F5F9] bg-[#F8FAFC] px-3 py-2">
                    <Hash className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                    <span className="truncate font-mono text-[10px] text-[#64748B]">
                      sha256:8f3a…c19d · each hash covers the previous
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FINAL CTA ──────────────────────────────────────────── */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 civic-fade-in">
          <p className="civic-section-label mb-3 justify-center flex items-center gap-2">
            <Sparkles className="h-3 w-3 text-[#1D4ED8]" />
            Synthetic demo dataset
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#0F172A] sm:text-4xl">
            Ready to see the protocol in action?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#475569] sm:text-base">
            File a complaint. Watch it triage in seconds. Submit a deficient closure and watch the
            chain reject it. Submit an honest closure and watch it resolve, citizen-accepted.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/report"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#1D4ED8] bg-[#1D4ED8] px-6 text-sm font-semibold text-white shadow-xs transition-colors duration-150 hover:bg-[#1E3A8A]"
            >
              <Lock className="h-4 w-4" />
              Start the demo
            </Link>
            <Link
              href="/escalations"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-[#CBD5E1] bg-white px-6 text-sm font-semibold text-[#334155] shadow-xs transition-colors duration-150 hover:border-[#94A3B8] hover:text-[#0F172A]"
            >
              <Scale className="h-4 w-4" />
              Reviewer queue
            </Link>
          </div>
          <div className="mt-8 flex items-center justify-center gap-2 text-[11px] text-[#94A3B8]">
            <ScrollText className="h-3.5 w-3.5" />
            <span>
              All records are synthetic. Officer IDs and ward attribution only, no personal
              names.
            </span>
          </div>
        </div>
      </section>
    </AppShell>
  );
}

function XDot() {
  return <span className="text-[9px] font-bold leading-none text-white">×</span>;
}
