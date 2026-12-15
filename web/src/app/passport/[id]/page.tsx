"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { MiniMap } from "@/components/map/mini-map";
import { PassportTimeline } from "@/components/passport/passport-timeline";
import { EvidentiaryStandardCard } from "@/components/civic/evidence-standard-card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { api } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AssetPassportResponse, ChainVerification } from "@/lib/types";
import {
  ArrowLeft,
  ScrollText,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Hash,
  Calendar,
  Ruler,
} from "lucide-react";

export default function PassportDetailPage() {
  const params = useParams<{ id: string }>();
  const assetId = params.id;
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [verification, setVerification] = useState<ChainVerification | null>(null);
  const [verifying, setVerifying] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: queryKeys.passport.detail(assetId),
    queryFn: () => api.getPassport(assetId),
  });

  const liveVerify = useCallback(async () => {
    setVerifying(true);
    try {
      const result = await api.verifyChain(assetId);
      setVerification(result);
      toast({
        title: result.valid ? "Chain verified, no break found" : "Chain broken",
        description: `${result.events_checked} event${result.events_checked !== 1 ? "s" : ""} re-hashed${
          result.broken_seq ? ` · break at seq ${result.broken_seq}` : ""
        }`,
        variant: result.valid ? "success" : "error",
      });
      await qc.invalidateQueries({ queryKey: queryKeys.passport.all });
    } catch (err: any) {
      toast({ title: "Verification failed", description: err.message, variant: "error" });
    } finally {
      setVerifying(false);
    }
  }, [assetId, qc, toast]);

  useEffect(() => {
    if (data?.chain_verification) setVerification(data.chain_verification);
  }, [data]);

  if (isLoading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-5 h-9 w-64" />
          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-72 w-full" />
            </div>
            <Skeleton className="h-80 w-full" />
          </div>
        </div>
      </AppShell>
    );
  }

  if (isError || !data) {
    return (
      <AppShell>
        <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6">
          <Alert variant="error" title="Passport unavailable">
            {(error as Error)?.message ?? `Asset ${assetId} could not be loaded.`}
          </Alert>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
            <Button variant="ghost" onClick={() => router.push("/passport")}>
              All assets
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  const { asset, timeline } = data;
  const chain = verification ?? data.chain_verification;

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10">
        <button
          type="button"
          onClick={() => router.push("/passport")}
          className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] transition-colors hover:text-[#1D4ED8]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All asset passports
        </button>

        {/* ── Header ───────────────────────────────────────────── */}
        <header className="border-b border-[#E2E8F0] pb-6 civic-fade-in">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="civic-section-label mb-2 flex items-center gap-2">
                <span className="h-px w-4 bg-[#1D4ED8]" />
                Civic asset passport
              </p>
              <h1 className="font-mono text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                {asset.id}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2.5 text-xs text-[#64748B]">
                <span className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 font-mono font-semibold">
                  {asset.asset_type}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#94A3B8]" />
                  <span className="font-mono">{asset.ward}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#94A3B8]" />
                  <span className="tabular-nums">
                    created {new Date(asset.created_at).toLocaleDateString()}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Ruler className="h-3.5 w-3.5 text-[#94A3B8]" />
                  <span className="font-mono tabular-nums">r = {asset.radius_m} m</span>
                </span>
              </div>
              <p className="mt-2 max-w-2xl text-sm text-[#475569]">{asset.label}</p>
            </div>

            {/* Live chain verifier */}
            <div
              className={`shrink-0 overflow-hidden rounded-lg border sm:w-[320px] ${
                chain.valid
                  ? "border-[#A7F3D0] bg-[#ECFDF5]"
                  : "border-[#FECACA] bg-[#FEF2F2]"
              }`}
            >
              <div className="flex items-center gap-3 px-4 py-3.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                    chain.valid ? "bg-[#059669]" : "bg-[#DC2626]"
                  }`}
                >
                  {chain.valid ? (
                    <ShieldCheck className="h-5 w-5 text-white" />
                  ) : (
                    <ShieldAlert className="h-5 w-5 text-white" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-bold ${
                      chain.valid ? "text-[#065F46]" : "text-[#991B1B]"
                    }`}
                  >
                    {chain.valid ? "Hash chain intact" : "Chain integrity compromised"}
                  </p>
                  <p
                    className={`mt-0.5 font-mono text-[10px] tabular-nums ${
                      chain.valid ? "text-[#047857]" : "text-[#B91C1C]"
                    }`}
                  >
                    {chain.events_checked} events · head{" "}
                    {chain.head_hash ? `${chain.head_hash.slice(0, 12)}…` : "–"}
                    {chain.broken_seq ? ` · break @ ${chain.broken_seq}` : ""}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={liveVerify}
                disabled={verifying}
                className="flex w-full items-center justify-center gap-2 border-t border-[#A7F3D0] bg-white/70 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-[#047857] transition-colors hover:bg-white disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`} />
                {verifying ? "Re-hashing events…" : "Re-verify chain now"}
              </button>
            </div>
          </div>
        </header>

        {/* ── Body ─────────────────────────────────────────────── */}
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <main className="min-w-0 space-y-5 lg:col-span-2">
            {/* Timeline */}
            <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs sm:p-5">
              <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-[#F1F5F9] pb-3">
                <ScrollText className="h-4 w-4 text-[#1D4ED8]" />
                <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">
                  Append-only event history
                </h2>
                <span className="rounded border border-[#E2E8F0] bg-[#F8FAFC] px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-[#64748B]">
                  {timeline.length} event{timeline.length !== 1 ? "s" : ""}
                </span>
                <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  <Hash className="h-3 w-3" />
                  each hash covers the previous
                </span>
              </div>

              <PassportTimeline
                events={timeline}
                chainValid={chain.valid}
                verification={chain}
              />
            </section>
          </main>

          {/* ── Sidebar ────────────────────────────────────────── */}
          <aside className="min-w-0 space-y-5">
            <section className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
              <header className="flex items-center gap-2 border-b border-[#F1F5F9] bg-[#F8FAFC] px-4 py-2.5">
                <MapPin className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                  Location &amp; radius
                </h3>
                <span className="ml-auto font-mono text-[10px] tabular-nums text-[#94A3B8]">
                  {asset.lat.toFixed(5)}, {asset.lng.toFixed(5)}
                </span>
              </header>
              <div className="p-3">
                <MiniMap lat={asset.lat} lng={asset.lng} radiusM={asset.radius_m} zoom={17} />
                <p className="mt-2 text-[10px] leading-relaxed text-[#64748B]">
                  The dashed ring is the geospatial tolerance used by link L2. Evidence claimed
                  outside it cannot count as presence at this asset.
                </p>
              </div>
            </section>

            {/* Locked standard */}
            <EvidentiaryStandardCard
              defectClaim={asset.defect_claim}
              evidenceRequired={asset.evidence_standard}
              minRepairMinutes={asset.min_repair_minutes}
            />

            {/* Chain metadata */}
            <section className="rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2">
                <Hash className="h-3.5 w-3.5 text-[#475569]" />
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#0F172A]">
                  Chain metadata
                </h3>
              </div>
              <dl className="space-y-2.5 text-xs">
                <MetaRow
                  label="Last sequence"
                  value={String(asset.last_event_seq)}
                  mono
                />
                <MetaRow
                  label="Head hash"
                  value={asset.chain_head_hash ? `${asset.chain_head_hash.slice(0, 24)}…` : "–"}
                  mono
                />
                <MetaRow
                  label="Events checked"
                  value={String(chain.events_checked)}
                  mono
                />
                <MetaRow
                  label="Verification"
                  value={chain.valid ? "VALID" : "BROKEN"}
                  mono
                  tone={chain.valid ? "good" : "bad"}
                />
              </dl>
              <p className="mt-3 border-t border-[#F1F5F9] pt-3 text-[10px] leading-relaxed text-[#64748B]">
                Events are appended only. There is no edit or delete path. A rewrite of any past
                row invalidates every hash after it.
              </p>
            </section>

            <Link
              href="/dashboard"
              className="block rounded-lg border border-[#E2E8F0] bg-white p-4 text-center text-xs font-semibold text-[#1D4ED8] shadow-xs transition-colors hover:bg-[#EFF6FF]"
            >
              View complaints on this asset →
            </Link>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

function MetaRow({
  label,
  value,
  mono,
  tone,
}: {
  label: string;
  value: string;
  mono?: boolean;
  tone?: "good" | "bad";
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-[#64748B]">{label}</dt>
      <dd
        className={`truncate text-right ${
          mono ? "font-mono" : ""
        } ${
          tone === "good"
            ? "font-bold text-[#059669]"
            : tone === "bad"
              ? "font-bold text-[#DC2626]"
              : "font-semibold text-[#0F172A]"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
