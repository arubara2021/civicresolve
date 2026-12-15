import { formatDate, truncateHash } from "./utils";
import type { LinkResult, PassportEvent } from "./types";

export function formatVerdict(verdict: string): string {
  const map: Record<string, string> = {
    PASS: "PASS",
    FAIL: "FAIL",
    DEFICIENT: "DEFICIENT",
    INCONCLUSIVE: "INCONCLUSIVE",
    SUPPORTED: "SUPPORTED",
    PARTIAL: "PARTIAL",
    CONTRADICTED: "CONTRADICTED",
  };
  return map[verdict] || verdict;
}

export function formatLinkName(link: string): string {
  const map: Record<string, string> = {
    temporal: "Temporal Integrity",
    geospatial: "Geospatial Consistency",
    visual_sufficiency: "Visual Sufficiency",
    claim_evidence: "Claim–Evidence Reconciliation",
    provenance: "Provenance & Photo Reuse",
    duplication: "Ward Text Duplication",
  };
  return map[link] || link.replace(/_/g, " ");
}

export function formatLinkDescription(link: LinkResult): string {
  if (
    link.measured_value !== undefined &&
    link.measured_value !== null &&
    link.threshold !== undefined &&
    link.threshold !== null
  ) {
    return `${link.measured_value.toFixed(1)} ${link.unit || ""} / ${link.threshold.toFixed(1)} ${link.unit || ""}`;
  }
  return link.reason;
}

export function formatEventTitle(eventType: string): string {
  return eventType
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function formatEventTimestamp(event: PassportEvent): string {
  return formatDate(event.occurred_at);
}

export function formatChainHash(hash: string | null | undefined, len = 12): string {
  return truncateHash(hash ?? null, len);
}

export function formatCategory(cat: string): string {
  return cat
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function formatDepartment(dept: string): string {
  return dept
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function formatEscalationReason(reason: string): { label: string; detail: string } {
  const map: Record<string, { label: string; detail: string }> = {
    chain_pass_citizen_rejected: {
      label: "Officer Protection · Chain Passed, Citizen Rejected",
      detail:
        "All six forensic links passed, yet the citizen rejected the closure. Routed to independent review to protect an honest repair or verify a subtle defect.",
    },
    sla_expired: {
      label: "Citizen SLA Expired",
      detail:
        "Citizen verification window elapsed without a decision. Escalated so the ticket cannot remain stalled.",
    },
    repeated_failed_closures: {
      label: "Chronic Failed Closures",
      detail:
        "Multiple closure attempts failed the evidence chain on this asset. Requires independent adjudication.",
    },
    disputed_closure: {
      label: "Disputed Closure",
      detail:
        "Closure submission is disputed or requires independent reviewer determination.",
    },
  };
  return (
    map[reason] || {
      label: reason.replace(/_/g, " "),
      detail: "Routed to independent reviewer queue.",
    }
  );
}

export function formatDeficiencyRemedy(code: string): string {
  const map: Record<string, string> = {
    missing_geotag: "Capture in-app with location enabled, or upload the original camera file.",
    location_mismatch: "Photograph the repaired zone at the reported asset coordinates.",
    wide_framing: "Submit a close-up photograph clearly showing the repaired surface.",
    defect_zone_not_visible: "Frame the exact defect zone specified in the intake defect claim.",
    stale_capture: "Submit a photograph captured after the complaint was filed.",
    implausible_duration: "Submit evidence captured after the minimum plausible repair window.",
    capture_time_unknown: "Upload the original file with EXIF DateTimeOriginal intact.",
    missing_work_order: "Provide the official departmental work-order reference number.",
    generic_remarks: "Provide site-specific details of the physical repair performed here.",
    reused_photo: "Submit an original photograph of this specific repair, not a prior image.",
    claim_unsupported: "Photograph the specific repair work your closure remarks claim.",
    metadata_stripped: "Upload the unedited original camera file rather than a re-saved copy.",
    edit_software_detected: "Submit the original camera capture, not an image exported by an editor.",
  };
  return map[code] || "Address the identified deficiency and resubmit.";
}

export function formatCountdown(deadlineIso: string | null): {
  label: string;
  expired: boolean;
  urgent: boolean;
} {
  if (!deadlineIso) return { label: "No SLA", expired: false, urgent: false };
  const diffMs = new Date(deadlineIso).getTime() - Date.now();
  if (diffMs <= 0) {
    return { label: "SLA Expired", expired: true, urgent: true };
  }
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) {
    return { label: `${days}d ${hours}h left`, expired: false, urgent: false };
  }
  if (hours > 0) {
    return {
      label: `${hours}h ${String(mins).padStart(2, "0")}m left`,
      expired: false,
      urgent: hours < 4,
    };
  }
  return {
    label: `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s left`,
    expired: false,
    urgent: true,
  };
}
