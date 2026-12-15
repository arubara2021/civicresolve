export type Status = "Reported" | "In Progress" | "Resolved";

export type SubStatus =
  | "triaged"
  | "assigned"
  | "work_in_progress"
  | "pending_verification"
  | "awaiting_citizen"
  | "disputed"
  | "escalated"
  | "reopened"
  | "citizen_accepted"
  | "reviewer_override";

export type Urgency = "P1" | "P2" | "P3" | "P4";

export type Category =
  | "pothole"
  | "garbage_overflow"
  | "streetlight_failure"
  | "water_leakage"
  | "road_damage"
  | "drainage"
  | "other";

export type Department =
  | "roads_maintenance"
  | "solid_waste"
  | "electrical_streetlighting"
  | "water_sewerage"
  | "public_works"
  | "storm_drainage"
  | "health_sanitation"
  | "general_administration";

export type LinkVerdict = "PASS" | "FAIL" | "DEFICIENT" | "INCONCLUSIVE";
export type ClaimVerdict = "SUPPORTED" | "PARTIAL" | "CONTRADICTED" | "INCONCLUSIVE";

export interface ComplaintSummary {
  complaint_id: string;
  asset_id: string;
  title: string;
  category: string;
  status: Status;
  sub_status: SubStatus;
  sub_status_label: string;
  urgency: Urgency;
  priority_score: number;
  department: Department;
  department_label: string;
  ward: string;
  created_at: string;
  sla_deadline: string | null;
  reopen_count: number;
}

export interface TriageData {
  category?: string;
  category_confidence?: number;
  urgency?: Urgency;
  urgency_reason?: string;
  public_impact?: {
    score: number;
    factors: string[];
    affected_population: "low" | "medium" | "high" | string;
  };
  department?: {
    primary: Department;
    confidence: number;
    alternates: Department[];
  };
  defect_claim?: string;
  evidence_required_for_closure?: string[];
  min_repair_minutes?: number;
  citizen_summary?: string;
  safety_flags?: string[];
}

export interface ComplaintRecord {
  id: string;
  asset_id: string;
  reporter_id: string;
  title: string;
  description: string;
  category: string;
  status: Status;
  sub_status: SubStatus;
  urgency: Urgency;
  assessed_urgency?: Urgency;
  priority_score: number;
  impact_score?: number;
  history_risk?: number;
  department: Department;
  assignee_department: Department | null;
  ward: string;
  lat: number;
  lng: number;
  triage: TriageData;
  min_repair_minutes?: number;
  created_at: string;
  updated_at: string;
  sla_deadline: string | null;
  reopen_count: number;
  attempt_count: number;
  failed_attempt_count: number;
}

export interface PassportEvent {
  event_id?: string;
  asset_id?: string;
  seq: number;
  event_type: string;
  actor_type: string;
  actor_id: string | null;
  payload: Record<string, unknown>;
  occurred_at: string;
  prev_hash?: string | null;
  event_hash: string;
}

export interface LinkResult {
  link: string;
  verdict: LinkVerdict;
  reason: string;
  measured_value?: number | null;
  threshold?: number | null;
  unit?: string | null;
  matched_ids?: string[];
  deficiencies?: string[];
}

export interface ForensicReport {
  attempt_id: string;
  complaint_id: string;
  asset_id: string;
  links: LinkResult[];
  reuse_detected: boolean;
  reuse_matches?: {
    evidence_id: string;
    complaint_id?: string | null;
    asset_id?: string | null;
    hamming_distance: number;
  }[];
  missing_evidence: string[];
  decision: {
    sufficient: boolean;
    blocking_reasons: string[];
    failed_links: string[];
    deficient_links: string[];
    inconclusive_links: string[];
  };
  deficiencies: { code: string; message: string; remedy: string; link?: string | null }[];
  observed_condition: string | null;
  model_used: string | null;
  degraded: boolean;
  generated_at: string;
}

export interface ClosureAttempt {
  id: string;
  attempt_number: number;
  officer_id: string;
  remarks: string;
  work_order_reference: string | null;
  submitted_at: string;
  chain_sufficient: boolean | null;
  reuse_detected: boolean;
  degraded?: boolean;
  deficiencies: { code: string; message: string; remedy: string; link?: string | null }[];
  forensic_report?: ForensicReport | null;
}

export interface DecisionRecord {
  id: string;
  attempt_id: string;
  actor_type: string;
  actor_id: string;
  decision: "accept" | "reject";
  reason: string | null;
  chain_sufficient_at_decision?: boolean | null;
  created_at: string;
}

export interface ComplaintDetailResponse {
  complaint: ComplaintRecord;
  timeline: PassportEvent[];
  attempts: ClosureAttempt[];
  decisions: DecisionRecord[];
}

export interface AssetMetadata {
  id: string;
  asset_type: string;
  ward: string;
  label: string;
  lat: number;
  lng: number;
  radius_m: number;
  defect_claim: string;
  evidence_standard: string[];
  min_repair_minutes: number;
  created_at: string;
  last_event_seq: number;
  chain_head_hash: string | null;
}

export interface ChainVerification {
  asset_id?: string;
  valid: boolean;
  events_checked: number;
  head_hash?: string | null;
  broken_seq?: number | null;
  reason?: string | null;
}

export interface AssetPassportResponse {
  asset: AssetMetadata;
  timeline: PassportEvent[];
  chain_verification: ChainVerification;
}

export interface EscalationQueueItem {
  complaint_id: string;
  asset_id: string;
  title: string;
  ward: string;
  status: Status;
  sub_status: SubStatus;
  urgency: Urgency;
  priority_score: number;
  department: Department;
  reporter_id: string;
  created_at: string;
  sla_deadline: string | null;
  attempt_id: string | null;
  attempt_number: number | null;
  chain_sufficient: boolean | null;
  failed_attempt_count: number;
  reason: string;
  officer_protection_flag: boolean;
}

export interface EscalationDetailResponse {
  complaint: ComplaintRecord;
  reason: string;
  latest_attempt: ClosureAttempt | null;
  forensic_report: ForensicReport | null;
  decisions: DecisionRecord[];
  quorum: {
    reporters: number;
    accepts: number;
    required: number;
    met: boolean;
  };
  officer_protection: {
    chain_passed: boolean;
    citizen_rejected: boolean;
    flag: boolean;
  };
  allowed_actions: string[];
}

export interface Notification {
  id: string;
  recipient_id: string;
  event_type: string;
  title: string;
  body: string;
  complaint_id: string | null;
  asset_id: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  read: boolean;
}
