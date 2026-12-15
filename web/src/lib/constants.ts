import type { Urgency, Status, SubStatus, LinkVerdict, Category, Department } from "./types";

export const URGENCY_STYLES: Record<
  Urgency,
  { bg: string; text: string; border: string; label: string; weight: number }
> = {
  P1: {
    bg: "bg-[#FEF2F2]",
    text: "text-[#DC2626]",
    border: "border-[#FECACA]",
    label: "Critical",
    weight: 100,
  },
  P2: {
    bg: "bg-[#FFFBEB]",
    text: "text-[#B45309]",
    border: "border-[#FDE68A]",
    label: "High",
    weight: 70,
  },
  P3: {
    bg: "bg-[#EFF6FF]",
    text: "text-[#1D4ED8]",
    border: "border-[#BFDBFE]",
    label: "Moderate",
    weight: 40,
  },
  P4: {
    bg: "bg-[#F1F5F9]",
    text: "text-[#334155]",
    border: "border-[#CBD5E1]",
    label: "Low",
    weight: 15,
  },
};

export const STATUS_STYLES: Record<
  Status,
  { bg: string; text: string; border: string; dot: string }
> = {
  Reported: {
    bg: "bg-[#EFF6FF]",
    text: "text-[#1D4ED8]",
    border: "border-[#BFDBFE]",
    dot: "bg-[#1D4ED8]",
  },
  "In Progress": {
    bg: "bg-[#FFFBEB]",
    text: "text-[#B45309]",
    border: "border-[#FDE68A]",
    dot: "bg-[#D97706]",
  },
  Resolved: {
    bg: "bg-[#ECFDF5]",
    text: "text-[#059669]",
    border: "border-[#A7F3D0]",
    dot: "bg-[#059669]",
  },
};

export const SUB_STATUS_LABELS: Record<SubStatus, string> = {
  triaged: "triaged",
  assigned: "assigned",
  work_in_progress: "work in progress",
  pending_verification: "pending verification",
  awaiting_citizen: "awaiting citizen",
  disputed: "disputed",
  escalated: "escalated",
  reopened: "reopened",
  citizen_accepted: "citizen-accepted",
  reviewer_override: "reviewer-override",
};

export const SUB_STATUS_STYLES: Record<
  SubStatus,
  { bg: string; text: string; border: string }
> = {
  triaged: { bg: "bg-[#F1F5F9]", text: "text-[#334155]", border: "border-[#CBD5E1]" },
  assigned: { bg: "bg-[#F1F5F9]", text: "text-[#334155]", border: "border-[#CBD5E1]" },
  work_in_progress: { bg: "bg-[#FFFBEB]", text: "text-[#B45309]", border: "border-[#FDE68A]" },
  pending_verification: { bg: "bg-[#FFFBEB]", text: "text-[#B45309]", border: "border-[#FDE68A]" },
  awaiting_citizen: { bg: "bg-[#F1F5F9]", text: "text-[#334155]", border: "border-[#CBD5E1]" },
  disputed: { bg: "bg-[#FEF2F2]", text: "text-[#DC2626]", border: "border-[#FECACA]" },
  escalated: { bg: "bg-[#FEF2F2]", text: "text-[#DC2626]", border: "border-[#FECACA]" },
  reopened: { bg: "bg-[#FFFBEB]", text: "text-[#B45309]", border: "border-[#FDE68A]" },
  citizen_accepted: { bg: "bg-[#ECFDF5]", text: "text-[#059669]", border: "border-[#A7F3D0]" },
  reviewer_override: { bg: "bg-[#ECFDF5]", text: "text-[#059669]", border: "border-[#A7F3D0]" },
};

export const VERDICT_STYLES: Record<
  string,
  { bg: string; text: string; border: string }
> = {
  PASS: { bg: "bg-[#ECFDF5]", text: "text-[#059669]", border: "border-[#A7F3D0]" },
  SUPPORTED: { bg: "bg-[#ECFDF5]", text: "text-[#059669]", border: "border-[#A7F3D0]" },
  FAIL: { bg: "bg-[#FEF2F2]", text: "text-[#DC2626]", border: "border-[#FECACA]" },
  CONTRADICTED: { bg: "bg-[#FEF2F2]", text: "text-[#DC2626]", border: "border-[#FECACA]" },
  MATCH: { bg: "bg-[#FEF2F2]", text: "text-[#DC2626]", border: "border-[#FECACA]" },
  DEFICIENT: { bg: "bg-[#FFFBEB]", text: "text-[#B45309]", border: "border-[#FDE68A]" },
  PARTIAL: { bg: "bg-[#FFFBEB]", text: "text-[#B45309]", border: "border-[#FDE68A]" },
  FLAG: { bg: "bg-[#FFFBEB]", text: "text-[#B45309]", border: "border-[#FDE68A]" },
  INCONCLUSIVE: { bg: "bg-[#F1F5F9]", text: "text-[#334155]", border: "border-[#CBD5E1]" },
};

export const CATEGORY_OPTIONS: { value: Category; label: string }[] = [
  { value: "pothole", label: "Pothole / Carriageway Defect" },
  { value: "road_damage", label: "Road Surface Damage" },
  { value: "garbage_overflow", label: "Garbage Overflow" },
  { value: "streetlight_failure", label: "Streetlight Failure" },
  { value: "water_leakage", label: "Water Supply Leakage" },
  { value: "drainage", label: "Storm Drainage Blockage" },
  { value: "other", label: "Other Civic Issue" },
];

export const DEPARTMENT_LABELS: Record<Department, string> = {
  roads_maintenance: "Municipal Roads & Maintenance",
  solid_waste: "Solid Waste Management",
  electrical_streetlighting: "Electrical & Street Lighting",
  water_sewerage: "Water Supply & Sewerage",
  public_works: "Public Works Department",
  storm_drainage: "Storm Water Drainage",
  health_sanitation: "Municipal Health & Sanitation",
  general_administration: "General Administration",
};

export const EVIDENCE_REQUIREMENT_LABELS: Record<string, string> = {
  geo_tagged_closeup_of_repaired_zone: "Geo-tagged close-up photograph of the repaired zone",
  capture_timestamp_after_work_completion: "EXIF capture timestamp after work completion window",
  work_order_reference: "Official departmental work-order reference number",
  site_specific_remarks: "Site-specific repair remarks (unique to this location)",
  before_after_pair: "Before & after photographic evidence pair",
};

export const LINK_LABELS: Record<string, string> = {
  temporal: "Temporal Integrity",
  geospatial: "Geospatial Consistency",
  visual_sufficiency: "Visual Sufficiency",
  claim_evidence: "Claim–Evidence Reconciliation",
  provenance: "Provenance & Reuse",
  duplication: "Ward Duplication",
};

export const VERDICT_ICONS: Record<LinkVerdict, string> = {
  PASS: "✓",
  FAIL: "✗",
  DEFICIENT: "!",
  INCONCLUSIVE: "?",
};

export const ACTORS = {
  CITIZEN: "CIT-201",
  OFFICER: "OFF-117",
  ADMIN: "ADM-01",
  REVIEWER: "REV-01",
} as const;
