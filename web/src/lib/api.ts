import type {
  AssetPassportResponse,
  ChainVerification,
  ClosureAttempt,
  ComplaintDetailResponse,
  ComplaintSummary,
  EscalationDetailResponse,
  EscalationQueueItem,
  ForensicReport,
  Notification,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

/**
 * In-flight GET coalescing. React StrictMode (and rapid refetches) can issue
 * the same request twice within a tick; sharing one promise keeps the burst
 * under the API's token-bucket rate limit. Additive caching of the request
 * itself only: responses are still re-fetched on the next call.
 */
const inflight = new Map<string, Promise<unknown>>();

function shared<T>(key: string, run: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const pending = run().finally(() => inflight.delete(key));
  inflight.set(key, pending);
  return pending;
}

export const api = {
  async listComplaints(filters?: {
    ward?: string;
    status?: string;
    department?: string;
    urgency?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: ComplaintSummary[]; total: number; returned?: number }> {
    const params = new URLSearchParams();
    if (filters?.ward) params.set("ward", filters.ward);
    if (filters?.status) params.set("status", filters.status);
    if (filters?.department) params.set("department", filters.department);
    if (filters?.urgency) params.set("urgency", filters.urgency);
    if (filters?.limit) params.set("limit", String(filters.limit));
    if (filters?.offset) params.set("offset", String(filters.offset));
    const res = await fetch(`${API_BASE}/complaints?${params}`);
    return handleResponse(res);
  },

  async getClosureAttempt(attemptId: string): Promise<{
    attempt_id: string;
    complaint_id: string;
    attempt_number: number;
    chain_sufficient: boolean | null;
    reuse_detected: boolean;
    degraded: boolean;
    deficiencies: any[];
    report: ForensicReport | null;
  }> {
    return shared(`attempt:${attemptId}`, async () => {
      const res = await fetch(`${API_BASE}/closure-attempts/${attemptId}`);
      return handleResponse(res);
    });
  },

  async getComplaint(id: string): Promise<ComplaintDetailResponse> {
    return shared(`complaint:${id}`, async () => {
      const res = await fetch(`${API_BASE}/complaints/${id}`);
      const detail = await handleResponse<ComplaintDetailResponse>(res);

      // Enrich attempts with full ForensicReport from GET /api/closure-attempts/:id
      if (detail.attempts && detail.attempts.length > 0) {
        const enriched = await Promise.all(
          detail.attempts.map(async (attempt: ClosureAttempt) => {
            if (attempt.forensic_report) return attempt;
            try {
              const full = await api.getClosureAttempt(attempt.id);
              return {
                ...attempt,
                degraded: full.degraded,
                forensic_report: full.report,
              };
            } catch {
              return attempt;
            }
          })
        );
        detail.attempts = enriched;
      }

      return detail;
    });
  },

  async submitComplaint(data: FormData): Promise<ComplaintSummary> {
    const res = await fetch(`${API_BASE}/complaints`, {
      method: "POST",
      body: data,
    });
    return handleResponse(res);
  },

  async updateStatus(
    complaintId: string,
    payload: {
      actor_id: string;
      actor_type: string;
      action: string;
      assignee_department?: string;
    }
  ): Promise<ComplaintSummary> {
    const res = await fetch(`${API_BASE}/complaints/${complaintId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async submitClosure(complaintId: string, data: FormData): Promise<{
    attempt_id: string;
    attempt_number: number;
    complaint_id: string;
    chain_sufficient: boolean;
    report: ForensicReport;
  }> {
    const res = await fetch(`${API_BASE}/complaints/${complaintId}/closure-attempts`, {
      method: "POST",
      body: data,
    });
    return handleResponse(res);
  },

  async decide(
    attemptId: string,
    payload: { actor_id: string; decision: "accept" | "reject"; reason?: string }
  ): Promise<{
    decision_id: string;
    attempt_id: string;
    decision: string;
    status: string;
    sub_status: string;
    replayed: boolean;
  }> {
    const res = await fetch(`${API_BASE}/closure-attempts/${attemptId}/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async reopenComplaint(
    complaintId: string,
    payload: { actor_id: string; reason: string }
  ): Promise<{
    complaint_id: string;
    status: string;
    sub_status: string;
    reopen_count: number;
  }> {
    const fd = new FormData();
    fd.set("actor_id", payload.actor_id);
    fd.set("reason", payload.reason);
    const res = await fetch(`${API_BASE}/complaints/${complaintId}/reopen`, {
      method: "POST",
      body: fd,
    });
    return handleResponse(res);
  },

  async listEscalations(filters?: {
    ward?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ total: number; returned: number; items: EscalationQueueItem[] }> {
    const params = new URLSearchParams();
    if (filters?.ward) params.set("ward", filters.ward);
    if (filters?.limit) params.set("limit", String(filters.limit));
    if (filters?.offset) params.set("offset", String(filters.offset));
    const res = await fetch(`${API_BASE}/escalations?${params}`);
    return handleResponse(res);
  },

  async getEscalation(complaintId: string): Promise<EscalationDetailResponse> {
    const res = await fetch(`${API_BASE}/escalations/${complaintId}`);
    return handleResponse(res);
  },

  async submitReview(
    complaintId: string,
    payload: { reviewer_id: string; decision: "accept" | "reject"; justification: string }
  ): Promise<{
    decision_id: string;
    complaint_id: string;
    attempt_id: string;
    decision: string;
    status: string;
    sub_status: string;
    justification: string;
    replayed: boolean;
  }> {
    const res = await fetch(`${API_BASE}/escalations/${complaintId}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return handleResponse(res);
  },

  async getPassport(assetId: string): Promise<AssetPassportResponse> {
    return shared(`passport:${assetId}`, async () => {
      const res = await fetch(`${API_BASE}/assets/${assetId}/passport`);
      return handleResponse(res);
    });
  },

  async verifyChain(assetId: string): Promise<ChainVerification> {
    return shared(`verify:${assetId}`, async () => {
      const res = await fetch(`${API_BASE}/assets/${assetId}/verify-chain`);
      return handleResponse(res);
    });
  },

  async getNotifications(recipientId: string): Promise<{
    items: Notification[];
    unread: number;
  }> {
    const res = await fetch(`${API_BASE}/notifications?recipient_id=${recipientId}`);
    return handleResponse(res);
  },

  async markRead(recipientId: string, ids?: string[]): Promise<{ marked_read: number }> {
    const res = await fetch(`${API_BASE}/notifications/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipient_id: recipientId, notification_ids: ids }),
    });
    return handleResponse(res);
  },

  async getDemoState(): Promise<any> {
    const res = await fetch(`${API_BASE}/demo/state`);
    return handleResponse(res);
  },

  async resetDemo(): Promise<{ reset: boolean; asset_id?: string }> {
    const res = await fetch(`${API_BASE}/demo/reset`, { method: "POST" });
    return handleResponse(res);
  },

  getDemoEvidenceUrl(kind: "before" | "fake_after" | "honest_after" | "prior_reuse"): string {
    return `${API_BASE}/demo/evidence/${kind}`;
  },
};
