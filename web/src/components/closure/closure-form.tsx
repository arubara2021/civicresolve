"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { EvidentiaryStandardCard } from "@/components/civic/evidence-standard-card";
import { PhotoUploader } from "@/components/intake/photo-uploader";
import {
  saveAttemptPhotoPreviews,
  getAttemptPhotoPreviews,
  fileToDataUrl,
} from "@/lib/evidence-cache";
import { FileText, Lock, ShieldCheck } from "lucide-react";

interface ClosureFormProps {
  complaintId: string;
  onSubmit: (
    data: FormData
  ) => Promise<{ attempt_id?: string } | void>;
  /** The locked standard, read back so the officer audits against the real bar. */
  defectClaim?: string | null;
  evidenceRequired?: string[] | null;
  minRepairMinutes?: number | null;
}

export function ClosureForm({
  complaintId,
  onSubmit,
  defectClaim,
  evidenceRequired,
  minRepairMinutes,
}: ClosureFormProps) {
  const OFFICER_ID = "OFF-117"; // fixed demo officer identifier, no personal name
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const afterFileRef = useRef<File | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const formData = new FormData(e.currentTarget);
      const result = await onSubmit(formData);

      // Cache the frames for the Before/After viewer (session-scoped only).
      try {
        const afterFile = afterFileRef.current;
        if (afterFile) {
          const afterUrl = await fileToDataUrl(afterFile);
          const existing = getAttemptPhotoPreviews(result?.attempt_id, complaintId);
          saveAttemptPhotoPreviews(result?.attempt_id ?? `complaint:${complaintId}`, complaintId, {
            beforeUrl: existing.beforeUrl,
            afterUrl,
          });
        }
      } catch {
        /* preview caching is best-effort */
      }

      afterFileRef.current = null;
      formRef.current?.reset();
    } catch (err: any) {
      setError(err.message || "Submission failed");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white shadow-xs civic-fade-in">
      <header className="flex items-center gap-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-3.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#1D4ED8]">
          <FileText className="h-4 w-4 text-white" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-bold tracking-tight text-[#0F172A]">
            Submit closure evidence
          </h3>
          <p className="truncate text-[11px] text-[#64748B]">
            Audited against the standard locked at intake
          </p>
        </div>
        <span className="ml-auto inline-flex items-center gap-1 rounded border border-[#BFDBFE] bg-[#EFF6FF] px-1.5 py-0.5 text-[10px] font-semibold text-[#1D4ED8]">
          <ShieldCheck className="h-3 w-3" />
          attempt will be hash-chained
        </span>
      </header>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_260px]">
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <Alert variant="error" title="Submission failed">
              {error}
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              name="officer_id"
              label="Officer ID"
              defaultValue={OFFICER_ID}
              required
              hint="Your official identifier, no personal name is stored."
            />
            <Input
              name="work_order_reference"
              label="Work Order Reference"
              placeholder="e.g. WO/4471"
              hint="Departmental work-order number"
            />
          </div>

          <Textarea
            name="remarks"
            label="Work performed"
            placeholder="Describe the specific work completed at this site: materials, measurements, extent of repair."
            required
            minLength={10}
            hint="Site-specific remarks. Identical text across multiple tickets is flagged as bulk closure."
          />

          <PhotoUploader
            name="after_image"
            label="After photograph"
            required
            hint="Close-up of the repaired zone, original camera file with EXIF intact."
            onFile={(f) => (afterFileRef.current = f)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F5F9] pt-4">
            <p className="text-[11px] text-[#64748B]">
              Auditing against{" "}
              <span className="font-mono font-bold text-[#0F172A]">{complaintId}</span>
            </p>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              icon={<FileText className="h-4 w-4" />}
            >
              {isSubmitting ? "Running six-link audit…" : "Submit to forensics"}
            </Button>
          </div>
        </form>

        {/* Locked checklist — side by side so the officer cannot miss it */}
        <aside className="border-t border-[#E2E8F0] bg-[#F8FAFC] p-4 lg:border-l lg:border-t-0">
          <div className="mb-2.5 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#1E3A8A]">
              Locked checklist
            </p>
          </div>

          <EvidentiaryStandardCard
            variant="plain"
            interactive
            defectClaim={defectClaim}
            evidenceRequired={evidenceRequired}
            minRepairMinutes={minRepairMinutes}
            className="space-y-1.5"
          />

          <p className="mt-3 border-t border-[#E2E8F0] pt-3 text-[10px] leading-relaxed text-[#64748B]">
            Ticking an item is a convenience only. Every requirement above is independently
            verified by the forensic chain, and self-attestation changes nothing.
          </p>
        </aside>
      </div>
    </div>
  );
}
