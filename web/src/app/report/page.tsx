"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PageHeader } from "@/components/civic/page-header";
import { MapPicker } from "@/components/map/map-picker";
import { PhotoUploader } from "@/components/intake/photo-uploader";
import { TriageContractCard } from "@/components/intake/triage-contract-card";
import { Select } from "@/components/ui/select";
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useActor } from "@/app/providers";
import { api } from "@/lib/api";
import { CATEGORY_OPTIONS } from "@/lib/constants";
import { formatCategory } from "@/lib/format";
import type { ComplaintDetailResponse, ComplaintSummary } from "@/lib/types";
import {
  Crosshair,
  Lock,
  Sparkles,
  ListChecks,
  Route,
  Gauge,
  ShieldCheck,
  ArrowRight,
} from "lucide-react";

const TRIAGE_STEPS = [
  { icon: ListChecks, label: "Validating intake payload", detail: "Schema, bounds, geo-fix" },
  { icon: Sparkles, label: "Gemini classifying category & urgency", detail: "Structured output" },
  { icon: Gauge, label: "Scoring public exposure", detail: "Population × infrastructure" },
  { icon: Route, label: "Routing to responsible department", detail: "Primary + alternates" },
  { icon: Lock, label: "Locking evidentiary standard on asset", detail: "Immutable at intake" },
];

const IDLE_STEPS = [
  {
    icon: Sparkles,
    title: "Gemini triages at intake",
    body: "One structured model call classifies the defect, scores public exposure and routes the report to the responsible department.",
  },
  {
    icon: Gauge,
    title: "Priority is computed, not guessed",
    body: "45% urgency · 30% public impact · 25% asset history risk, so a location that keeps failing keeps rising.",
  },
  {
    icon: Lock,
    title: "The closure bar is locked before repair begins",
    body: "The exact defect claim, minimum plausible repair window and required evidence are written to the asset record.",
  },
  {
    icon: ShieldCheck,
    title: "No party can lower its own bar",
    body: "The standard is set before the repairing party is even known, so it cannot be weakened by the party being audited.",
  },
];

export default function ReportPage() {
  const router = useRouter();
  const { actor } = useActor();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [lat, setLat] = useState("28.45952");
  const [lng, setLng] = useState("77.02663");
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [categoryHint, setCategoryHint] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);

  const [result, setResult] = useState<{
    summary: ComplaintSummary;
    detail: ComplaintDetailResponse;
  } | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!isSubmitting) return;
    setStepIndex(0);
    timerRef.current = setInterval(() => {
      setStepIndex((i) => Math.min(i + 1, TRIAGE_STEPS.length - 1));
    }, 750);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isSubmitting]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const form = e.currentTarget;
      const value = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement)?.value ?? "";

      // Exact multipart contract expected by POST /api/complaints
      const fd = new FormData();
      fd.set("title", value("title").trim());
      fd.set("description", value("description").trim());
      fd.set("lat", lat);
      fd.set("lng", lng);
      fd.set("ward", value("ward").trim() || "WARD-12");
      fd.set("reporter_id", value("reporter_id").trim() || actor);
      if (categoryHint) fd.set("category_hint", categoryHint);
      if (imageFile) fd.set("image", imageFile);

      const summary = await api.submitComplaint(fd);
      // The summary carries no triage blob — read it back from the detail endpoint.
      const detail = await api.getComplaint(summary.complaint_id);
      setResult({ summary, detail });
    } catch (err: any) {
      setError(err?.message || "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      setGpsError("Geolocation is not available in this browser.");
      return;
    }
    setGpsBusy(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setGpsBusy(false);
      },
      (err) => {
        setGpsError(err.message || "Could not read your location.");
        setGpsBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    );
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:py-10">
        <PageHeader
          eyebrow="Citizen Intake"
          title="File a Civic Grievance"
          description={
            <>
              One structured Gemini call triages your report in seconds, and permanently fixes
              the evidentiary standard that any future closure must satisfy.
            </>
          }
        />

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          {/* ───────────── LEFT: intake form ───────────── */}
          <div className="min-w-0">
            {result ? (
              <div className="space-y-5 civic-fade-in">
                <Alert variant="success" title="Complaint accepted">
                  Triage completed. Your evidentiary contract is below.
                </Alert>
                <TriageContractCard
                  complaint={result.detail.complaint}
                  onOpen={() => router.push(`/complaint/${result.summary.complaint_id}`)}
                  onDashboard={() => router.push("/dashboard")}
                />
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setResult(null)} size="sm">
                    File another report
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                  <Alert variant="error" title="Submission failed">
                    {error}
                  </Alert>
                )}

                {/* What & where */}
                <section className="rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
                  <header className="border-b border-[#F1F5F9] px-5 py-3.5">
                    <h2 className="text-sm font-bold text-[#0F172A]">What &amp; where</h2>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Describe the physical defect and pin the exact location.
                    </p>
                  </header>

                  <div className="space-y-4 px-5 py-4">
                    <Input
                      name="title"
                      label="Title"
                      placeholder="e.g. Deep pothole in left wheel path near school gate"
                      required
                      minLength={5}
                      maxLength={140}
                    />

                    <Textarea
                      name="description"
                      label="Description"
                      placeholder="Describe the visible damage, who is at risk, and how long it has been present."
                      required
                      minLength={10}
                      maxLength={2000}
                    />

                    <Select
                      label="Category hint (optional)"
                      value={categoryHint}
                      onChange={(e) => setCategoryHint(e.target.value)}
                    >
                      <option value="">No hint, let Gemini classify</option>
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </section>

                {/* Location */}
                <section className="rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
                  <header className="flex items-center justify-between border-b border-[#F1F5F9] px-5 py-3.5">
                    <div>
                      <h2 className="text-sm font-bold text-[#0F172A]">Location</h2>
                      <p className="mt-0.5 text-[11px] text-[#64748B]">
                        Click the map to drop the pin, or read your GPS fix.
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={useGps}
                      isLoading={gpsBusy}
                      icon={<Crosshair className="h-3.5 w-3.5" />}
                    >
                      Use GPS
                    </Button>
                  </header>

                  <div className="space-y-4 px-5 py-4">
                    <MapPicker
                      lat={Number(lat)}
                      lng={Number(lng)}
                      onPick={(nlat, nlng) => {
                        setLat(String(nlat));
                        setLng(String(nlng));
                      }}
                    />

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                      <Input
                        label="Latitude"
                        value={lat}
                        onChange={(e) => setLat(e.target.value)}
                        required
                        type="number"
                        step="any"
                        className="font-mono tabular-nums"
                      />
                      <Input
                        label="Longitude"
                        value={lng}
                        onChange={(e) => setLng(e.target.value)}
                        required
                        type="number"
                        step="any"
                        className="font-mono tabular-nums"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        Selected fix
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                        {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">WGS84</span>
                    </div>

                    {gpsError && (
                      <p className="text-[11px] font-medium text-[#DC2626]">{gpsError}</p>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Input name="ward" label="Ward" defaultValue="WARD-12" required />
                      <Input
                        name="reporter_id"
                        label="Your Citizen ID"
                        defaultValue={actor}
                        required
                        hint="Officer IDs and ward attribution only. No personal names."
                      />
                    </div>
                  </div>
                </section>

                {/* Evidence */}
                <section className="rounded-lg border border-[#E2E8F0] bg-white shadow-xs">
                  <header className="border-b border-[#F1F5F9] px-5 py-3.5">
                    <h2 className="text-sm font-bold text-[#0F172A]">Photographic evidence</h2>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Optional at intake, but a geo-tagged photo dramatically improves routing
                      accuracy.
                    </p>
                  </header>
                  <div className="px-5 py-4">
                    <PhotoUploader
                      name="image"
                      label="Photo of the issue"
                      hint="Original camera files retain EXIF capture time and GPS."
                      onFile={setImageFile}
                    />
                  </div>
                </section>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  isLoading={isSubmitting}
                  icon={<Sparkles className="h-4 w-4" />}
                >
                  {isSubmitting ? "Triage in progress…" : "Submit & Lock Evidentiary Standard"}
                </Button>

                <p className="text-center text-[11px] text-[#94A3B8]">
                  One structured AI call classifies, prioritises and routes your report.
                </p>
              </form>
            )}
          </div>

          {/* ───────────── RIGHT: triage & standard panel ───────────── */}
          <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-lg border border-[#E2E8F0] bg-white shadow-xs overflow-hidden">
              <header className="flex items-center gap-2.5 border-b border-[#F1F5F9] bg-[#F8FAFC] px-5 py-3.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1D4ED8]">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Triage &amp; Evidentiary Standard
                  </h2>
                  <p className="text-[11px] text-[#64748B]">Generated at intake, before repair</p>
                </div>
              </header>

              <div className="p-5">
                {isSubmitting ? (
                  <div className="space-y-4 civic-fade-in">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                      <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#BFDBFE] border-t-[#1D4ED8]" />
                      Running deterministic checks + Gemini structured triage…
                    </div>
                    <ol className="space-y-3">
                      {TRIAGE_STEPS.map((s, i) => {
                        const Icon = s.icon;
                        const state = i < stepIndex ? "done" : i === stepIndex ? "active" : "idle";
                        return (
                          <li
                            key={s.label}
                            className={
                              state === "idle" ? "opacity-40 transition-opacity duration-200" : ""
                            }
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={
                                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border " +
                                  (state === "done"
                                    ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#059669]"
                                    : state === "active"
                                      ? "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]"
                                      : "border-[#E2E8F0] bg-white text-[#94A3B8]")
                                }
                              >
                                {state === "done" ? (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                ) : (
                                  <Icon className="h-3.5 w-3.5" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p
                                  className={
                                    "text-xs font-semibold " +
                                    (state === "active"
                                      ? "text-[#1D4ED8]"
                                      : "text-[#334155]")
                                  }
                                >
                                  {s.label}
                                </p>
                                <p className="text-[11px] text-[#94A3B8]">{s.detail}</p>
                                {state === "active" && (
                                  <Skeleton className="mt-1.5 h-2 w-2/3" />
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ) : result ? (
                  <div className="space-y-4 civic-fade-in">
                    <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                      <p className="civic-section-label mb-2">Contract summary</p>
                      <dl className="space-y-2 text-xs">
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#64748B]">Complaint</dt>
                          <dd className="font-mono font-bold text-[#0F172A]">
                            {result.summary.complaint_id}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#64748B]">Asset</dt>
                          <dd className="font-mono font-bold text-[#0F172A]">
                            {result.summary.asset_id}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#64748B]">Category</dt>
                          <dd className="font-semibold text-[#0F172A]">
                            {formatCategory(
                              result.detail.complaint.triage?.category ?? result.summary.category
                            )}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#64748B]">Urgency</dt>
                          <dd className="font-mono font-bold text-[#0F172A]">
                            {result.summary.urgency}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-[#64748B]">Priority score</dt>
                          <dd className="font-mono font-bold tabular-nums text-[#0F172A]">
                            {result.summary.priority_score.toFixed(1)}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] p-4">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" />
                      <p className="text-xs leading-relaxed text-[#1E3A8A]">
                        The evidentiary standard is now written to the asset. Every closure
                        attempt against it will be audited against this exact checklist. The
                        bar cannot be lowered afterwards.
                      </p>
                    </div>

                    <Button
                      variant="primary"
                      className="w-full"
                      onClick={() => router.push(`/complaint/${result.summary.complaint_id}`)}
                      icon={<ArrowRight className="h-4 w-4" />}
                    >
                      Open complaint record
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4 civic-fade-in">
                    <p className="text-sm leading-relaxed text-[#475569]">
                      Before you submit, here is exactly what happens to your report, and why
                      the bar it must clear is fixed before anyone starts digging.
                    </p>

                    <ol className="space-y-3">
                      {IDLE_STEPS.map((s, i) => {
                        const Icon = s.icon;
                        return (
                          <li key={s.title} className="flex items-start gap-3">
                            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E2E8F0] bg-[#F8FAFC] text-[#1D4ED8]">
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                                <span className="font-mono text-[10px] text-[#94A3B8]">
                                  {String(i + 1).padStart(2, "0")}
                                </span>
                                {s.title}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-relaxed text-[#64748B]">
                                {s.body}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>

                    <div className="rounded-lg border border-dashed border-[#BFDBFE] bg-[#EFF6FF]/40 p-4">
                      <div className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                          Preview: locked at intake
                        </p>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                        After submission this panel shows your exact{" "}
                        <span className="font-mono font-semibold">defect_claim</span>, the{" "}
                        <span className="font-mono font-semibold">min_repair_minutes</span>{" "}
                        window, and the numbered{" "}
                        <span className="font-semibold">evidence_required_for_closure</span>{" "}
                        checklist that every future closure must satisfy.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
