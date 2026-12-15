# CivicResolve API Reference

This document describes every HTTP endpoint the backend exposes, what each one expects, and what it returns. It is written from the router code in `backend/app/modules/*/router.py` and `backend/app/main.py`.

If you are integrating from the front end, the typed client in `web/src/lib/api.ts` matches these paths exactly.

## Conventions

**Base path.** Every application route lives under the configured `CIVIC_API_PREFIX`, which defaults to `/api`. Operational routes (`/`, `/healthz`, `/readyz`) live at the root, outside the prefix.

**Authentication.** None. This is a demo build with three demo actors (citizen, officer or admin, reviewer). Actor identity is passed in the request payload as `actor_id` and, where the state machine needs to know the actor kind, `actor_type`. Production RBAC is out of scope for this submission and is stated as such in the README.

**Content types.** Two shapes are used. JSON endpoints expect `Content-Type: application/json`. Multipart endpoints expect `multipart/form-data` and are noted as such. A small number of endpoints read `application/x-www-form-urlencoded` form fields.

**Idempotency.** Two mutating endpoints are idempotent on a natural key:

- `POST /api/complaints/{id}/closure-attempts` is idempotent on the SHA-256 of the submitted after-image. Resubmitting the same photograph for the same complaint returns the first attempt and its report with HTTP 200 instead of 201. The `Idempotency-Key` header is accepted for client-side keys.
- `POST /api/closure-attempts/{id}/decision` is idempotent on `(attempt_id, actor_id)`. Replaying the same citizen decision returns the first decision with HTTP 200 and `replayed: true`.

**Status codes.** 200 for a read or an idempotent replay, 201 for a newly created resource, 400 for a bad request, 403 for an authority violation, 404 for a missing resource, 409 for a state machine violation or a quota or rate limit rejection, 422 for a request validation failure, 503 for an upstream dependency that is unavailable.

**Error envelope.** Every non-2xx response returns the same JSON shape:

```json
{
  "code": "INVALID_STATE_TRANSITION",
  "detail": "action 'accept' is not permitted from In Progress/disputed",
  "trace_id": "01JA7W5Z3Q8M6VY7Q6J5H4C2N1",
  "retryable": false
}
```

`code` is a stable machine-readable identifier from `app.core.errors.ErrorCode`. `trace_id` matches the `X-Trace-Id` response header and appears in every structured log line for the request. `retryable` is `true` only for `UPSTREAM_UNAVAILABLE`, `RATE_LIMITED`, and `QUOTA_EXCEEDED`.

The codes a client is most likely to see:

| Code | HTTP | When |
|---|---|---|
| `BAD_REQUEST` | 400 | Malformed input the framework did not catch |
| `FORBIDDEN` | 403 | The actor is not permitted to perform this action |
| `NOT_FOUND` | 404 | The referenced complaint, attempt, asset or escalation does not exist |
| `CONFLICT` | 409 | The request would violate a domain rule, for example reopening a complaint that was never resolved |
| `INVALID_STATE_TRANSITION` | 409 | The requested action is not legal from the current state |
| `RATE_LIMITED` | 429 | The per-IP rate limit was exceeded |
| `QUOTA_EXCEEDED` | 429 | The daily Gemini call cap was reached |
| `UPSTREAM_UNAVAILABLE` | 503 | The model call failed after retries |
| `VALIDATION_FAILED` | 422 | A Pydantic input contract rejected the body |

---

## Operations

These routes are registered in `app/main.py`. They are not under `/api`.

### `GET /`

Service identity. Useful for a smoke check.

Response 200:

```json
{
  "service": "civicresolve-api",
  "name": "CivicResolve",
  "version": "0.1.0",
  "environment": "development",
  "docs": "/docs"
}
```

In production `docs` is `null`, and `/docs` and `/openapi.json` are not mounted.

### `GET /healthz`

Liveness only. Does not touch the database or the model, so a degraded upstream will never cause an orchestrator to kill a healthy process.

Response 200:

```json
{
  "status": "ok",
  "version": "0.1.0",
  "uptime_seconds": 4213.5
}
```

### `GET /readyz`

Readiness with dependency checks. Returns 200 if the database and scheduler are healthy, 503 otherwise. In production a missing `GEMINI_API_KEY` is also a 503.

Response 200:

```json
{
  "status": "ok",
  "ready": true,
  "checks": {
    "config": "ok",
    "database": "ok",
    "scheduler": "ok",
    "gemini": "ok"
  }
}
```

A missing model key in development reports `"gemini": "missing_key"` with status `"degraded"` but overall `ready: true`, so the deterministic paths remain exercisable.

### Development diagnostics

Mounted only when `CIVIC_ENVIRONMENT` is not `production`. These exist to verify the error contract and the configuration loader.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/_debug/raise?code=not_found` | Raise a representative `AppError` from the taxonomy |
| GET | `/api/_debug/boom` | Raise an unhandled exception to verify the 500 envelope |
| GET | `/api/_debug/validate?n=1` | Trigger a FastAPI request-validation 422 |
| GET | `/api/_debug/config` | Echo non-sensitive configuration (secrets reported as booleans) |

---

## Intake

### `POST /api/complaints`

File a complaint. Runs the intake Gemini call, matches or creates the asset, computes priority, persists the complaint, and appends the passport events. One transaction.

Content type: `multipart/form-data`.

Request fields:

| Field | Type | Notes |
|---|---|---|
| `title` | string, 5 to 140 chars | Required |
| `description` | string, 10 to 2000 chars | Required |
| `lat` | string float | Required, parsed from the form because FastAPI does not coerce floats from form fields |
| `lng` | string float | Required |
| `category_hint` | string | Optional. Passed to the model as a hint, never trusted as the assignment. |
| `reporter_id` | string, 3 to 64 chars | Required. The citizen's identifier. |
| `ward` | string, 2 to 32 chars | Optional, defaults to `WARD-DEMO` |
| `image` | file | Optional. The endpoint works without it. |

Response 201: a `ComplaintSummary` object.

```json
{
  "complaint_id": "WRD-1071",
  "asset_id": "AST-0042",
  "title": "Pothole in left wheel path near school gate",
  "category": "pothole",
  "status": "Reported",
  "sub_status": "triaged",
  "sub_status_label": "Triaged by AI",
  "urgency": "P2",
  "priority_score": 79.9,
  "department": "roads_maintenance",
  "department_label": "Roads Maintenance",
  "ward": "WARD-12",
  "created_at": "2026-11-21T10:12:01.114Z",
  "sla_deadline": "2026-11-21T10:13:01.114Z",
  "reopen_count": 0
}
```

Fields worth noting:

- `status` is the primary status, using the exact vocabulary `Reported`, `In Progress`, or `Resolved`.
- `sub_status` carries the verification detail. At intake it is `triaged`.
- `urgency` may differ from the model's assessed urgency if the priority engine escalated the band. The full breakdown is on the complaint detail.
- `priority_score` is the composed score. See `docs/architecture.md` for the formula.
- `sla_deadline` is `created_at + effective_sla_seconds`. In demo mode the SLA is 60 seconds; in production it is 72 hours.

---

## Complaints

### `GET /api/complaints`

List complaints, priority-sorted. Filters are applied independently and combined with AND.

Query parameters:

| Name | Type | Notes |
|---|---|---|
| `ward` | string | Optional |
| `status` | string | Optional. One of `Reported`, `In Progress`, `Resolved`. |
| `department` | string | Optional. The department code, not the label. |
| `urgency` | string | Optional. One of `P1`, `P2`, `P3`, `P4`. |
| `limit` | int, 1 to 200 | Optional, default 50 |
| `offset` | int, 0 or greater | Optional, default 0 |

Response 200:

```json
{
  "total": 7,
  "returned": 7,
  "items": [ /* ComplaintSummary objects */ ]
}
```

Sort order is by `priority_score` descending. Ties break on `created_at`.

### `GET /api/complaints/{complaint_id}`

Full detail for one complaint: the record, its timeline, every closure attempt, and every decision.

Response 200:

```json
{
  "complaint": {
    "id": "WRD-1071",
    "asset_id": "AST-0042",
    "reporter_id": "CIT-201",
    "title": "Pothole in left wheel path near school gate",
    "description": "...",
    "category": "pothole",
    "status": "In Progress",
    "sub_status": "awaiting_citizen",
    "urgency": "P1",
    "priority_score": 79.9,
    "department": "roads_maintenance",
    "assignee_department": "roads_maintenance",
    "ward": "WARD-12",
    "lat": 28.45952,
    "lng": 77.02663,
    "triage": { /* the full TriageResult the model returned */ },
    "created_at": "2026-11-21T10:12:01.114Z",
    "updated_at": "2026-11-21T10:47:33.002Z",
    "sla_deadline": "2026-11-21T10:13:01.114Z",
    "reopen_count": 0,
    "attempt_count": 2,
    "failed_attempt_count": 1
  },
  "timeline": [ /* PassportEvent objects, oldest first */ ],
  "attempts": [
    {
      "id": "ATT-0001",
      "attempt_number": 1,
      "officer_id": "OFF-117",
      "remarks": "Pothole filled with bitumen; road restored to motarable condition.",
      "work_order_reference": null,
      "submitted_at": "2026-11-21T10:39:14.220Z",
      "chain_sufficient": false,
      "reuse_detected": false,
      "deficiencies": [ /* Deficiency objects */ ]
    }
  ],
  "decisions": [
    {
      "id": "DEC-0001",
      "attempt_id": "ATT-0001",
      "actor_type": "citizen",
      "actor_id": "CIT-201",
      "decision": "reject",
      "reason": "Road still broken at the reported location.",
      "created_at": "2026-11-21T10:41:02.880Z"
    }
  ]
}
```

A `PassportEvent` looks like:

```json
{
  "event_id": "EVT-0000000000043",
  "asset_id": "AST-0042",
  "seq": 4,
  "event_type": "closure_attempt_submitted",
  "actor_type": "officer",
  "actor_id": "OFF-117",
  "payload": { "attempt_id": "ATT-0001", "remarks": "..." },
  "occurred_at": "2026-11-21T10:39:14.220Z",
  "prev_hash": "0000000000000000000000000000000000000000000000000000000000000000",
  "event_hash": "8c4a9b2e..."
}
```

Timeline is read straight from the `events` table. It is the same data exposed by the passport endpoint, scoped to this asset and ordered by `seq`.

### `PATCH /api/complaints/{complaint_id}/status`

Admin status action. Accepts an `action`, not a target state. The state machine decides whether the transition is legal from the current state, for the given actor, and under the supplied context. A client cannot ask for `Resolved`; there is no action that produces it from a department actor.

Content type: `application/json`.

Request body:

```json
{
  "actor_id": "ADM-01",
  "actor_type": "admin",
  "action": "assign",
  "assignee_department": "roads_maintenance"
}
```

`actor_type` is one of `citizen`, `officer`, `admin`, `reviewer`, `system`. `action` is one of `assign`, `start_work`, `submit_closure`, `audit_pass`, `audit_fail`, `accept`, `reject`, `sla_expire`, `reviewer_resolve`, `reviewer_return`, `reopen`. `assignee_department` is optional and only meaningful for `assign`.

Response 200: a `ComplaintSummary` reflecting the new state.

Response 409 with `code: "INVALID_STATE_TRANSITION"` when the transition is not legal. Response 403 with `code: "FORBIDDEN"` when the actor kind is not permitted to perform the action, for example an admin calling `accept`.

---

## Closure

### `POST /api/complaints/{complaint_id}/closure-attempts`

Submit closure evidence. Runs the full forensics pipeline, produces the `ForensicReport`, applies the state machine, appends the passport events, and writes the notification outbox row. One transaction.

Content type: `multipart/form-data`.

Request fields:

| Field | Type | Notes |
|---|---|---|
| `officer_id` | string, 3 to 64 chars | Required |
| `remarks` | string, 10 to 1000 chars | Required. Must describe the work performed. |
| `work_order_reference` | string, up to 64 chars | Optional. Required if the intake standard listed `work_order_reference`. |
| `work_completed_at` | string, ISO-8601 | Optional. Falls back to the EXIF capture timestamp for the temporal link. |
| `after_image` | file | Required. The primary evidence. |
| `before_image` | file | Optional. Compared only for visual context, never for reuse detection. |

Header `Idempotency-Key` is accepted but the endpoint's primary idempotency key is the SHA-256 of `after_image`.

Response 201 for a new attempt, 200 for an idempotent replay:

```json
{
  "attempt_id": "ATT-0001",
  "attempt_number": 1,
  "complaint_id": "WRD-1071",
  "chain_sufficient": false,
  "report": { /* ForensicReport */ }
}
```

A `ForensicReport` looks like:

```json
{
  "attempt_id": "ATT-0001",
  "complaint_id": "WRD-1071",
  "asset_id": "AST-0042",
  "links": [
    {
      "link": "temporal",
      "verdict": "FAIL",
      "reason": "Repair took 47 min; minimum plausible is 120 min.",
      "measured_value": 47.0,
      "threshold": 120.0,
      "unit": "minutes",
      "matched_ids": [],
      "deficiencies": ["implausible_duration"]
    }
  ],
  "reuse_detected": false,
  "reuse_matches": [],
  "missing_evidence": [],
  "decision": {
    "sufficient": false,
    "blocking_reasons": [
      "required_links_failed:claim_evidence,temporal,visual_sufficiency",
      "required_links_deficient:geospatial"
    ],
    "failed_links": ["temporal", "visual_sufficiency", "claim_evidence"],
    "deficient_links": ["geospatial"],
    "inconclusive_links": ["provenance"]
  },
  "deficiencies": [
    {
      "code": "implausible_duration",
      "message": "Repair took 47 min; minimum plausible is 120 min.",
      "remedy": "Submit evidence captured after the minimum plausible repair window.",
      "link": "temporal"
    }
  ],
  "observed_condition": "No patch visible; the broken edge remains at frame centre.",
  "model_used": "gemini-2.5-pro",
  "degraded": false,
  "generated_at": "2026-11-21T10:39:14.884Z"
}
```

`decision.sufficient` is authored by `app.domain.policy.evaluate_chain`, not by the model. `degraded: true` means the visual links could not be assessed (the model call failed or returned an unusable payload) and the attempt has been routed to a reviewer rather than resolved.

### `GET /api/closure-attempts/{attempt_id}`

Retrieve a previously computed forensics report.

Response 200:

```json
{
  "attempt_id": "ATT-0001",
  "complaint_id": "WRD-1071",
  "attempt_number": 1,
  "chain_sufficient": false,
  "reuse_detected": false,
  "degraded": false,
  "deficiencies": [ /* Deficiency objects */ ],
  "report": { /* ForensicReport */ }
}
```

`report` is the full object returned on submission. `chain_sufficient`, `reuse_detected`, and `degraded` are duplicated at the top level for convenient filtering without parsing the report.

### `POST /api/closure-attempts/{attempt_id}/decision`

Citizen acceptance or rejection of a closure attempt. Idempotent on `(attempt_id, actor_id)`.

Content type: `application/json`.

Request body:

```json
{
  "actor_id": "CIT-201",
  "decision": "reject",
  "reason": "Road still broken at the reported location."
}
```

`decision` is `accept` or `reject`. `reason` is optional on accept and required with at least 5 characters on reject. The validator in `DecisionIn` rejects a bare rejection.

Response 201 for a new decision, 200 for a replay:

```json
{
  "decision_id": "DEC-0001",
  "attempt_id": "ATT-0001",
  "decision": "reject",
  "status": "In Progress",
  "sub_status": "disputed",
  "replayed": false
}
```

State outcomes:

- `accept` on a complaint with a sufficient chain and a met quorum produces `Resolved / citizen_accepted`.
- `accept` without a sufficient chain or without a quorum fails the guard and returns 409 `INVALID_STATE_TRANSITION`.
- `reject` moves the complaint to `In Progress / disputed`.
- `reject` on a passing chain also transitions the complaint to `In Progress / escalated` so a reviewer sees it. This is the path that protects an officer from a bad-faith rejection and the citizen from a stalled ticket.

### `POST /api/complaints/{complaint_id}/reopen`

Reopen a resolved complaint within the configured window (`CIVIC_REOPEN_WINDOW_DAYS`, default 30).

Content type: `application/x-www-form-urlencoded`.

Form fields:

| Field | Type | Notes |
|---|---|---|
| `actor_id` | string, 3 to 64 chars | Required |
| `reason` | string, 5 to 1000 chars | Required |

Response 200:

```json
{
  "complaint_id": "WRD-1071",
  "status": "In Progress",
  "sub_status": "reopened",
  "reopen_count": 1
}
```

Returns 409 with `code: "CONFLICT"` if the complaint is not currently resolved, and 409 with `code: "INVALID_STATE_TRANSITION"` if the reopen window has elapsed.

---

## Review

The reviewer surface for escalated cases. Escalation is reached when the citizen SLA expires without a decision, or when a passing chain was rejected by the citizen.

### `GET /api/escalations`

List the reviewer queue, priority-sorted.

Query parameters:

| Name | Type | Notes |
|---|---|---|
| `ward` | string | Optional |
| `limit` | int, 1 to 200 | Optional, default 50 |
| `offset` | int, 0 or greater | Optional, default 0 |

Response 200:

```json
{
  "total": 2,
  "returned": 2,
  "items": [ /* escalation rows, one per complaint */ ]
}
```

### `GET /api/escalations/{complaint_id}`

Everything a reviewer needs to adjudicate one escalated complaint: the complaint, the latest closure attempt, its forensics report, prior attempts, prior decisions, and the asset history that produced the priority escalation.

Response 200: a structured object. The exact field names are visible in the response of a live call.

### `POST /api/escalations/{complaint_id}/review`

Reviewer override or return. Idempotent on `(complaint_id, reviewer_id)`.

Content type: `application/json`.

Request body:

```json
{
  "reviewer_id": "REV-01",
  "decision": "accept",
  "justification": "Physical inspection on site confirmed the patch is complete and compacted."
}
```

`justification` is required with at least 20 characters. The schema at the API boundary rejects anything shorter before any state is touched. The justification is permanently recorded on the `decisions` row and on the passport event.

Response 201 for a new decision, 200 for a replay:

```json
{
  "decision_id": "DEC-0002",
  "complaint_id": "WRD-1071",
  "attempt_id": "ATT-0003",
  "decision": "accept",
  "status": "Resolved",
  "sub_status": "reviewer_override",
  "justification": "Physical inspection on site confirmed the patch is complete and compacted.",
  "replayed": false
}
```

`decision: "accept"` produces `Resolved / reviewer_override`. `decision: "reject"` returns the complaint to `In Progress / disputed` for the department to correct.

---

## Assets

### `GET /api/assets/{asset_id}/passport`

The permanent record of one physical location: its metadata, every event that has occurred against it, and the current chain verification state.

Response 200:

```json
{
  "asset": {
    "id": "AST-0042",
    "asset_type": "road_segment",
    "ward": "WARD-12",
    "label": "School gate, left wheel path",
    "lat": 28.45950,
    "lng": 77.02660,
    "radius_m": 50.0,
    "defect_claim": "unfilled pothole approx 40cm wide in left wheel path",
    "evidence_standard": [
      "geo_tagged_closeup_of_repaired_zone",
      "capture_timestamp_after_work_completion",
      "work_order_reference"
    ],
    "min_repair_minutes": 120,
    "created_at": "2026-10-21T09:00:00.000Z"
  },
  "timeline": [ /* PassportEvent objects, ordered by seq */ ],
  "chain_verification": {
    "asset_id": "AST-0042",
    "valid": true,
    "events_checked": 42,
    "broken_seq": null,
    "reason": null,
    "expected_hash": null,
    "actual_hash": null,
    "head_matches": true,
    "verified_at": "2026-11-21T10:47:33.002Z"
  }
}
```

The timeline is the hash-chained log. Each entry carries `prev_hash` and `event_hash`. The `chain_verification` block is computed fresh on every call, not read from a cache.

### `GET /api/assets/{asset_id}/verify-chain`

Recompute and verify the chain without the surrounding passport payload. Useful for a periodic integrity check or a diagnostic.

Response 200 when valid:

```json
{
  "asset_id": "AST-0042",
  "valid": true,
  "events_checked": 42,
  "broken_seq": null,
  "reason": null,
  "expected_hash": null,
  "actual_hash": null,
  "head_matches": true,
  "verified_at": "2026-11-21T10:47:33.002Z"
}
```

Response 200 with `valid: false` on failure. The `reason` field names the failure mode:

| Reason | Meaning |
|---|---|
| `sequence_gap` | An event is missing and `seq` is not contiguous from 1 |
| `prev_hash_mismatch` | An event's `prev_hash` does not equal the previous event's `event_hash` |
| `event_content_modified` | The recomputed hash of an event does not match its stored `event_hash` |
| `head_pointer_mismatch` | The `assets.chain_head_hash` cache disagrees with the recomputed tip |
| `asset_not_found` | The asset does not exist |

`broken_seq` names the first event at which the chain diverges. `expected_hash` and `actual_hash` are populated when the failure is a hash mismatch.

---

## Notifications

Backed by a transactional outbox. A notification row is written in the same transaction as the state change it describes, so a status cannot change without a corresponding notification existing. Delivery is moved forward by a background dispatcher.

### `GET /api/notifications`

List notifications for a recipient, newest first.

Query parameters:

| Name | Type | Notes |
|---|---|---|
| `recipient_id` | string | Required |

Response 200:

```json
{
  "items": [
    {
      "id": "NTF-000001",
      "recipient_id": "CIT-201",
      "event_type": "forensic_report_issued",
      "title": "Closure evidence submitted",
      "body": "A repair was claimed on WRD-1071. Review the forensics report and accept or reject.",
      "complaint_id": "WRD-1071",
      "asset_id": "AST-0042",
      "payload": { "attempt_id": "ATT-0001", "chain_sufficient": false },
      "created_at": "2026-11-21T10:39:14.910Z",
      "read": false
    }
  ],
  "unread": 3
}
```

### `POST /api/notifications/read`

Mark one or more notifications as read for a recipient. If `notification_ids` is omitted, all unread notifications for the recipient are marked.

Content type: `application/json`.

Request body:

```json
{
  "recipient_id": "CIT-201",
  "notification_ids": ["NTF-000001", "NTF-000002"]
}
```

Response 200:

```json
{
  "marked_read": 2
}
```

### `GET /api/stream`

Server-Sent Events stream of new notifications for a connected client. One-way push, auto-reconnect handled by `EventSource`. Heartbeat is sent every `CIVIC_SSE_HEARTBEAT_S` seconds (default 15).

Query parameters are the recipient identity, matching `recipient_id` on the notification endpoints.

---

## Demo

Mounted only when `CIVIC_DEMO_RESET_ENABLED` is true, which is the default outside production. In production these routes are absent.

### `POST /api/demo/reset`

Drop the demo ward and rebuild it from `fixtures/demo_trace.json`. Restores the chronic asset, its seven complaints, six reused closure remarks, and the live complaint that the walkthrough opens against.

The reset is a full teardown and rebuild, not an in-place edit. No `events` row is modified. The append-only invariant is preserved.

Response 200:

```json
{
  "reset": true,
  "asset_id": "AST-0042"
}
```

---

## State machine reference

The full transition table lives in `app/domain/state_machine.py`. The rules a client should keep in mind when calling the closure and status endpoints:

- `Reported / triaged` is the initial state after intake.
- `assign` and `start_work` move the complaint through `In Progress / assigned` and `In Progress / work_in_progress`.
- `submit_closure` moves to `In Progress / pending_verification`. The audit fires immediately and produces either `awaiting_citizen` or `disputed`.
- `accept` is available to the citizen only, from `awaiting_citizen`, and requires `chain_sufficient` and a met quorum.
- `reject` is available to the citizen from `awaiting_citizen` or `disputed`.
- `sla_expire` is a system action that moves `awaiting_citizen` or `disputed` to `escalated`.
- `reviewer_resolve` and `reviewer_return` are available to the reviewer only, from `escalated` or `disputed`, and require a justification of at least 20 characters.
- `reopen` is available to the citizen only, from a resolved state, within the reopen window.
- No department actor has any action that reaches `Resolved`. That state is reachable only through citizen `accept` (guarded by evidence and quorum) or reviewer `reviewer_resolve` (guarded by a logged justification).

See [state-machine.svg](diagrams/state-machine.svg) for the diagram.

---

## Versioning

The API version is reported by `GET /` and matches the value in `app/main.py` (`VERSION = "0.1.0"`). Paths are not versioned. Breaking changes will bump the version reported at the root, not the URL prefix. This is a submission build; there is no long-term compatibility promise.