# CivicResolve — Architecture

CivicResolve is a civic grievance platform whose distinguishing property is not that it routes complaints, but that it makes a closure claim answerable to evidence. This document describes how the system is put together, what each layer is responsible for, and where the trust boundaries sit.

If you want the short version: the model classifies and describes; deterministic code measures and decides; a pure policy engine reaches the verdict; the citizen accepts or rejects. No model output ever sets the final closure decision.

Related diagrams: [system architecture](diagrams/system-architecture.svg), [evidence chain](diagrams/evidence-chain.svg), [state machine](diagrams/state-machine.svg), [priority formula](diagrams/priority-formula.svg).

---

## Design constraints

Three invariants shape every other decision in the codebase.

**The model never decides closure.** Gemini may describe what it sees and may abstain. It may not return a boolean that the system trusts. `ForensicReport.decision.sufficient` is produced by `app.domain.policy.evaluate_chain` from a list of typed `LinkResult` values. Model output is re-validated at the boundary (`app/agents/gemini_direct.py`) before it reaches the policy engine, and any verdict that lacks a cited visible observation is downgraded to `INCONCLUSIVE` there.

**`Resolved` is reachable only through the protocol.** There is no administrative transition that produces `Resolved`. The state machine in `app/domain/state_machine.py` is a transition table, not a permission check bolted onto a CRUD update. An admin can assign, start work, and submit closure evidence. It cannot accept, cannot override a reviewer, and cannot mark a complaint resolved.

**The evidentiary standard is fixed at intake.** The triage call emits `defect_claim` and `evidence_required_for_closure` before any department is involved. These are persisted to the `assets` row, so the bar for closure cannot be lowered at closure time by the party being audited.

---

## System overview

```mermaid
flowchart TB
    Citizen["Citizen / Admin / Reviewer browser"]
    Next["Next.js 16 front end"]
    API["FastAPI application<br/>uvicorn"]

    subgraph Core["app/core"]
        Cfg["config.py"]
        DB["db.py"]
        MW["middleware.py"]
        Sec["security.py"]
    end

    subgraph Domain["app/domain"]
        Enums["enums.py"]
        Schemas["schemas.py"]
        Models["models.py"]
        Priority["priority.py"]
        Policy["policy.py"]
        SM["state_machine.py"]
    end

    subgraph Agents["app/agents"]
        Ports["ports.py<br/>TriageAgent / AuditorAgent"]
        Reg["registry.py<br/>direct / adk / langgraph"]
        Direct["gemini_direct.py"]
    end

    subgraph Forensics["app/forensics"]
        Pipe["pipeline.py"]
        Det["temporal · geospatial<br/>provenance · reuse · duplication"]
        Vis["visual.py"]
    end

    subgraph Modules["app/modules"]
        Intake["intake"]
        Complaints["complaints"]
        Closure["closure"]
        Review["review"]
        Assets["assets"]
        Notify["notify"]
        Demo["demo"]
    end

    Storage["app/storage<br/>StoragePort → LocalStorage"]
    DBF[("SQLite / WAL")]
    Gemini["Google Gemini API"]

    Citizen --> Next --> API
    API --> Modules
    Modules --> Domain
    Modules --> Forensics
    Modules --> Agents
    Modules --> Storage
    Forensics --> Det
    Forensics --> Vis
    Vis --> Ports
    Ports --> Reg
    Reg --> Direct
    Direct --> Gemini
    Modules --> DBF
    Core --> API
```

The `app/` package is layered as follows.

**API surface.** `app/main.py` builds the FastAPI application: configuration, logging, error handling, middleware, the aggregated router from `app/api/router.py`, and operational endpoints (`/`, `/healthz`, `/readyz`). Routers live inside each module under `app/modules/*/router.py`; `app/api/router.py` includes them under the configured `CIVIC_API_PREFIX` (default `/api`).

**Core.** `app/core/` holds the cross-cutting concerns and nothing else. `config.py` owns the `Settings` object (all env vars use the `CIVIC_` prefix unless they are provider credentials). `db.py` owns the async engine and session factory. `errors.py` defines the `AppError` hierarchy and the HTTP handlers. `middleware.py` provides trace context, security headers, and gzip. `security.py` provides rate limiting and idempotency. `logging.py` configures structlog. `ids.py` and `sequences.py` allocate human-readable identifiers. `lifespan.py` owns startup and shutdown: table creation, optional seeding, the scheduler, and the outbox dispatcher.

**Domain.** `app/domain/` contains pure logic. `enums.py` is the single source of truth for every enumerated value. `schemas.py` defines the Pydantic contracts, split into three groups with different trust assumptions: model output contracts (bound to Gemini's response schema), frozen internal value objects, and API input contracts. `models.py` is SQLAlchemy 2.0 declarative table definitions — schema only, no engine, no session, no queries, so it can be imported without infrastructure. `priority.py` composes the queue score. `policy.py` is the closure policy engine. `state_machine.py` is the transition table. Nothing in `domain/` imports the web layer, the database, or the model client.

**Agents.** `app/agents/` wraps the model. `ports.py` defines the `TriageAgent` and `AuditorAgent` protocols. `registry.py` maps `CIVIC_AGENT_RUNTIME` to an implementation — `direct`, `adk`, or `langgraph` — and that is the only place the runtime is chosen. `gemini_direct.py` is the default: one structured-output call per agent, temperature 0, response schema bound to the Pydantic contract. `gemini_client.py` is the async SDK wrapper with timeouts, retries, circuit breaker, and a daily call cap. `prompts.py` holds the two system prompts and the JSON-schema builders.

**Forensics.** `app/forensics/` implements the six links of the closure evidence chain. `temporal.py`, `geospatial.py`, `provenance.py`, `reuse.py`, and `duplication.py` are pure deterministic checks. `visual.py` invokes the auditor and enforces its boundaries. `pipeline.py` orchestrates: deterministic links first, then one visual call, then policy evaluation, then deficiency assembly.

**Modules.** `app/modules/` holds the application flows, one package per bounded context: `intake`, `complaints`, `closure`, `review`, `assets`, `notify`, `demo`. Each has a router and a service. The router parses and validates; the service owns the transaction and orchestrates the domain, agents, and forensics.

**Storage.** `app/storage/` defines the `StoragePort` protocol and its `LocalStorage` implementation. Original bytes are preserved untouched; only derived previews are re-encoded, because re-encoding an original would destroy the EXIF that the temporal and geospatial links depend on.

**Tools.** `app/tools/` contains the deterministic primitives used by forensics and priority: EXIF extraction (`exif_tool.py`), haversine distance (`geo_tool.py`), perceptual hashing and a BK-tree index (`phash_tool.py`), TF-IDF text duplication (`dup_text_tool.py`), and asset history aggregation (`asset_history.py`).

---

## The two Gemini calls

The model is invoked in exactly two places. Both are structured-output calls with `temperature=0`. Both use a Pydantic schema as `response_schema`. Neither returns anything the system treats as a decision.

### Call 1 — Intake triage

Entry point: `GeminiTriageAgent.triage()` in `app/agents/gemini_direct.py`.

Input: title, description, location, optional category hint, ward, reporter summary, optional attached image.

The response schema is `TriageResult`:

- `category` and `category_confidence`
- `urgency` (P1–P4) and `urgency_reason`
- `public_impact` — numeric score 0–100, contributing factors, coarse population level
- `department` — primary code, confidence, alternates
- `defect_claim` — a single sentence naming the specific physical condition to be eliminated
- `evidence_required_for_closure` — the enumerated proof the department will later have to submit
- `min_repair_minutes` — a category-specific floor
- `citizen_summary` — a plain-language paragraph for the reporter
- `safety_flags` — short identifiers for immediate physical danger

The service layer does not trust `min_repair_minutes` as returned. `_clamp_min_repair_minutes` constrains it between `CIVIC_MIN_REPAIR_FLOOR` and `CIVIC_MIN_REPAIR_CEILING`. A model that invents a five-minute repair for a pothole cannot let a same-hour closure pass the temporal link.

The `defect_claim` and `evidence_required_for_closure` fields are written to the `assets` row on the same transaction. From that point on, the intake standard is the bar any closure will be audited against.

### Call 2 — Visual forensics

Entry point: `GeminiAuditorAgent.audit()` in `app/agents/gemini_direct.py`.

Input: the intake `defect_claim`, the closure remarks, the closure work-order reference if provided, the asset's history snapshot, the before image if supplied, the after image.

The response schema is `AuditorResult`:

- `visual_sufficiency` — verdict, framing, defect-zone visibility, and a `reason` that must reference what is visible in the frame
- `claim_assessments` — one entry per physical claim in the closure text, each with its own verdict and citation
- `observed_condition` — a plain description of what is visible
- `additional_deficiencies` — anything the submission was missing
- `confidence`

The prompt forbids the model from deciding closure and forbids it from guessing whether the image was AI-generated. Abstention is stated as a first-class outcome.

The model is not asked for an overall verdict on claim evidence. The pipeline derives it from the per-claim assessments by taking the most severe result, which removes a consistency failure mode where a model summarises optimistically.

At the boundary, `_enforce_invariants` enforces two rules after parsing:

- A claim verdict whose observation is blank is downgraded to `INCONCLUSIVE`.
- When visual sufficiency is `FAIL`, no individual claim may carry a confident verdict, since contradicting a claim from a frame that does not show the defect zone is unsupported.

If the upstream call fails, the agent returns a degraded result with every visual link `INCONCLUSIVE`, no claims assessed, and `degraded=true`. The pipeline records this and routes the attempt to a reviewer rather than passing a chain nobody examined.

---

## Deterministic checks versus model output

The split between what code computes and what the model is asked is deliberate and load-bearing.

**Deterministic, computed in code:**

| Link | Code | What it measures |
|---|---|---|
| L1 Temporal | `app/forensics/temporal.py` | Capture timestamp from EXIF (or `work_completed_at`) against complaint creation time and the category floor. Absent timestamp is `DEFICIENT`, not `FAIL`. |
| L2 Geospatial | `app/forensics/geospatial.py` | Haversine distance from the captured GPS to the asset centroid against `CIVIC_GEO_TOLERANCE_M` (default 50 m). Absent GPS is `DEFICIENT`. Reported as claimed presence, never verified attendance. |
| L5 Provenance | `app/forensics/provenance.py` | C2PA status field, editing-software tag (Photoshop, GIMP, Lightroom, Snapseed, Affinity, Pixelmator, Generative Fill, Firefly, Canva, Picsart), thumbnail aspect mismatch, absence of camera make/model. Default is `INCONCLUSIVE`. |
| L5b Reuse | `app/forensics/reuse.py` | Perceptual-hash Hamming distance to prior closure **after** photographs on the same asset or in the ward. Requires corroboration (byte-identical content or a tight Hamming threshold). Before photographs are excluded entirely. |
| L6 Duplication | `app/forensics/duplication.py` | Exact normalised match (including shared typos) against the ward closure corpus, plus TF-IDF cosine ≥ `CIVIC_DUP_COSINE_THRESHOLD`. Returns matched ticket IDs. |

**Model-driven, with code-enforced boundaries:**

| Link | Code | What the model does | What code enforces |
|---|---|---|---|
| L3 Visual sufficiency | `app/forensics/visual.py` | Is the frame capable of evidencing the repair? | Verdict with no cited observation → `INCONCLUSIVE`. `PASS` with `defect_zone_visible=false` → `INCONCLUSIVE`. `FAIL` below `CIVIC_VISUAL_MIN_CONFIDENCE` → `INCONCLUSIVE`. |
| L4 Claim-evidence | `app/forensics/visual.py` | Does each claim in the closure text match what is visible? | Worst per-claim verdict wins. A `CONTRADICTED` claim whose observation is blank → `INCONCLUSIVE`. A `CONTRADICTED` claim below the confidence floor → `INCONCLUSIVE`. |

The policy engine at `app/domain/policy.py` aggregates all six into a `ChainDecision`. A reused photograph short-circuits immediately. Otherwise, the chain is `sufficient` only if:

- every required link is present and `PASS`,
- the count of `INCONCLUSIVE` links does not exceed `CIVIC_MAX_INCONCLUSIVE` (default 1),
- no mandatory evidence requirement from intake is missing.

Provenance is deliberately not in the default required set. A stripped C2PA manifest or a missing camera identity is common on honest uploads, so it may be `INCONCLUSIVE` without blocking. Every other link is required, and a required link must be an explicit `PASS`.

---

## Request lifecycle — intake

```mermaid
sequenceDiagram
    autonumber
    participant C as Citizen browser
    participant R as intake.router
    participant S as intake.service
    participant T as TriageAgent
    participant G as Gemini
    participant A as assets.service
    participant P as priority.py
    participant H as hash_chain.py
    participant D as Database

    C->>R: POST /api/complaints (multipart)
    R->>S: submit_complaint(...)
    S->>T: triage(TriageInput)
    T->>G: structured-output call, temperature 0
    G-->>T: TriageResult JSON
    T-->>S: TriageOutcome (result + call metadata)
    S->>A: match_or_create(location, triage, ward)
    A->>D: find asset within radius, or insert new
    A-->>S: Asset (defect_claim, evidence_standard locked)
    S->>P: compute_priority(urgency, impact, snapshot)
    P-->>S: PriorityBreakdown
    S->>D: insert Complaint
    S->>H: append_event(COMPLAINT_REPORTED)
    S->>H: append_event(TRIAGE_COMPLETED)
    alt escalated
        S->>H: append_event(PRIORITY_ESCALATED)
    end
    S->>D: write notification outbox row
    S-->>R: Complaint
    R-->>C: 201 ComplaintSummary
```

The transaction is owned by the router and committed after `submit_complaint` returns. If any step fails, the session rolls back and no partial state persists — no orphan asset, no event without a complaint behind it.

The priority score is composed once, at intake, from three components:

```
score = 0.45 * urgency_weight + 0.30 * impact_score + 0.25 * history_risk
```

`urgency_weight` is 100, 70, 40, 15 for P1 through P4. `history_risk` is a capped function of the asset's prior failures (15 per failed closure attempt, 20 per reopen, 2 per open day, capped at 100). The full formula and escalation rule are drawn in [priority-formula.svg](diagrams/priority-formula.svg).

---

## Request lifecycle — closure

```mermaid
sequenceDiagram
    autonumber
    participant O as Officer / admin browser
    participant R as closure.router
    participant S as closure.service
    participant M as state_machine.py
    participant P as forensics.pipeline
    participant Det as deterministic links
    participant V as visual.py
    participant Pol as policy.py
    participant H as hash_chain.py
    participant D as Database

    O->>R: POST /api/complaints/{id}/closure-attempts (multipart)
    R->>S: submit_attempt(...)
    S->>M: next_state(SUBMIT_CLOSURE, officer)
    M-->>S: AUDITING
    S->>D: idempotency check on after_image sha256
    S->>D: insert ClosureAttempt, EvidenceFiles
    S->>H: append_event(CLOSURE_ATTEMPT_SUBMITTED)
    S->>P: run_pipeline(...)
    P->>Det: temporal, geospatial, provenance, reuse, duplication
    Det-->>P: LinkResults
    P->>V: evaluate_visual(auditor, ...)
    V->>V: enforce observation + confidence boundaries
    V-->>P: LinkResults (L3, L4)
    P->>Pol: evaluate_chain(links, reuse_detected, missing)
    Pol-->>P: ChainDecision
    P-->>S: ForensicReport
    S->>H: append_event(FORENSIC_REPORT_ISSUED)
    alt chain sufficient
        S->>M: next_state(AUDIT_PASS, system)
        M-->>S: AWAITING_CITIZEN
    else chain insufficient
        S->>M: next_state(AUDIT_FAIL, system)
        M-->>S: DISPUTED
        S->>D: increment failed_attempt_count
    end
    S->>D: write notification outbox row
    S-->>R: attempt, report
    R-->>O: 201 with full ForensicReport
```

The closure endpoint is idempotent on the after-image content hash. Resubmitting the same photograph for the same complaint returns the previously computed report; no second attempt is created. Citizen decisions are idempotent on `(attempt_id, actor_id)`.

The submission moves the complaint to `AWAITING_CITIZEN` if the chain passes, `DISPUTED` if it fails. In neither case does it produce `Resolved`. That state requires a citizen `ACCEPT` (guarded by `chain_sufficient` and, for multi-reporter assets, the quorum) or a reviewer `REVIEWER_RESOLVE` with a mandatory justification of at least 20 characters.

---

## State machine

Full transition diagram in [state-machine.svg](diagrams/state-machine.svg). The rules that matter for integrity:

- `REPORTED / triaged` is the initial state after intake.
- `IN_PROGRESS / assigned` and `IN_PROGRESS / work_in_progress` are department actions.
- `IN_PROGRESS / pending_verification` is the state during the closure audit.
- `IN_PROGRESS / awaiting_citizen` is the state after a passing audit; the citizen decides.
- `IN_PROGRESS / disputed` is the state after a failed audit or a citizen rejection.
- `IN_PROGRESS / escalated` is the state after the SLA timer expires without a citizen response, or after a passing chain is rejected by the citizen (routed to a reviewer rather than dropped).
- `IN_PROGRESS / reopened` is reachable from a resolved state within `CIVIC_REOPEN_WINDOW_DAYS`.
- `Resolved / citizen_accepted` and `Resolved / reviewer_override` are the only resolved states.

The primary status vocabulary (`Reported`, `In Progress`, `Resolved`) is the user-facing contract. Verification detail lives in the `sub_status` badge, never in a renamed primary status.

---

## Hash-chained asset passport

Every state change appends a row to the `events` table. Each event carries:

- `id`, `asset_id`, `seq`
- `event_type`, `actor_type`, `actor_id`
- `payload` (JSON)
- `occurred_at`
- `prev_hash` (previous event's `event_hash`, or 64 zeros for the genesis event)
- `event_hash`

`event_hash` is `sha256` over the canonical JSON of `{prev_hash, asset_id, seq, event_type, actor_type, actor_id, occurred_at, payload}`. Canonical JSON means sorted keys, no incidental whitespace, fixed-precision UTC timestamps, and deterministic enum rendering. Without canonicalisation, two semantically identical payloads could hash differently and verification would report false tampering.

Binding the full envelope rather than only the payload is intentional. Reordering events, relabelling an actor, or backdating a timestamp also breaks the chain, not just editing the payload.

```mermaid
flowchart LR
    E1["seq 1<br/>prev=000...<br/>hash=A1"] --> E2["seq 2<br/>prev=A1<br/>hash=A2"]
    E2 --> E3["seq 3<br/>prev=A2<br/>hash=A3"]
    E3 --> E4["seq 4<br/>prev=A3<br/>hash=A4"]
    E4 --> Tip["asset.chain_head_hash = A4<br/>asset.last_event_seq = 4"]
```

There is no update or delete code path for `events` anywhere in the codebase. Tampering is detectable, not silently rewritable. `verify_chain` in `app/modules/assets/hash_chain.py` recomputes every event from its stored fields, checks sequence contiguity from 1, checks the previous-hash linkage, and compares the recomputed tip against `asset.chain_head_hash`. On failure it returns the exact `broken_seq` and one of `sequence_gap`, `prev_hash_mismatch`, `event_content_modified`, or `head_pointer_mismatch`.

The honest limit: an attacker with write access who rewrites every subsequent hash and the cached tip would produce a self-consistent chain. Anchoring the tip externally (for example, publishing a daily head hash) is the roadmap mitigation and is not implemented here.

---

## Evidence chain — the six links

Full diagram in [evidence-chain.svg](diagrams/evidence-chain.svg). The chain runs from evidence file to policy verdict in this order:

1. **L1 Temporal** — is the capture timestamp plausible for the category?
2. **L2 Geospatial** — was the capture taken within tolerance of the asset?
3. **L3 Visual sufficiency** — is the frame capable of evidencing the repair at all?
4. **L4 Claim-evidence** — does each claim in the closure text match what is visible?
5. **L5 Provenance** — does the file's own metadata support or undercut the claim?
6. **L5b Reuse** — is this photograph already used to close a different ticket?
7. **L6 Duplication** — are the remarks identical to other ward closures?

Each returns a `LinkResult` with a `verdict` (one of `PASS`, `FAIL`, `DEFICIENT`, `INCONCLUSIVE`), a `reason`, and optional `deficiencies`. `evaluate_chain` in `app/domain/policy.py` consumes them and emits a `ChainDecision`. The deficiency list shown to the citizen is assembled in `app/forensics/pipeline.py` from the link deficiencies plus anything the intake standard demanded that the submission did not provide.

`DEFICIENT` is distinct from `FAIL`. Absence of evidence (no EXIF, no GPS) is `DEFICIENT`; presence of contradictory evidence (capture location 500 m from the asset) is `FAIL`. Absence is never treated as proof of fraud.

---

## Configuration surface

`Settings` in `app/core/config.py` is the single authority for every tunable. All application variables are `CIVIC_`-prefixed; provider credentials (`GEMINI_API_KEY`, `RESEND_API_KEY`) declare explicit aliases and bypass the prefix. The full list is in `backend/.env.example`.

Values that carry invariants are validated at startup:

- Priority weights must sum to 1.0. Startup fails otherwise.
- `min_repair_minutes` must lie between `min_repair_floor` and `min_repair_ceiling`.
- `demo_sla_seconds` must not exceed `sla_seconds`.
- When `CIVIC_ENVIRONMENT=production`, the settings object forces `debug=false`, `log_json=true`, `seed_on_startup=false`, `demo_reset_enabled=false`, and `use_demo_sla=false`, and requires `GEMINI_API_KEY`. It fails closed rather than exposing demo routes.

Thresholds that code reads at runtime include the geo tolerance (50 m default), the pHash Hamming threshold (8), the TF-IDF cosine threshold (0.92), the max inconclusive count (1), the visual confidence floor (0.55), the reopen and failed-closure escalation thresholds (2 and 3), and the daily Gemini call cap.

---

## Deployment topology

The backend ships as a container from `backend/Dockerfile`. The image is `python:3.12-slim`, runs as a non-root user, listens on port 7860, and starts uvicorn with `CIVIC_ENVIRONMENT=demo`, `CIVIC_SEED_ON_STARTUP=true`, and a `/healthz` healthcheck.

The database is SQLite in WAL mode for the demo. Moving to Postgres is a URL change in `CIVIC_DATABASE_URL` plus a driver dependency; no application code changes.

Evidence storage is local filesystem behind the `StoragePort` protocol in `app/storage/base.py`. An S3 or R2 backend is a new implementation of that protocol; nothing above it changes.

The front end is a Next.js 16 application in `web/`, using React 19 and Tailwind 4. It reaches the backend at the URL in `NEXT_PUBLIC_API_URL`, defaulting to `http://127.0.0.1:8000/api` in development.

---

## What is not built

The following are deliberately out of scope and should not be implied by the README or the marketing copy:

- **AI-generated image detection by looking at the image.** No VLM is asked "is this generated?", because the answer would be confident noise. Provenance is metadata-based only.
- **C2PA signature validation in the pipeline.** The `c2pa_status` column exists on `evidence_files`, and `provenance.py` checks it, but no library in `requirements.txt` writes to it. In the current build the column is always `"absent"`.
- **GPS trace analysis.** L2 reports a claimed presence, not verified attendance. Mock-GPS apps defeat any check of the sort and the mitigation is device attestation, which is a separate project.
- **Statutory closure authority.** Closure authority in Indian municipal systems is vested in the urban local body. CivicResolve is deployable as a verification layer, not as a replacement of record.
- **Live portal integration.** No API exists to CPGRAMS or to state grievance apps. The system is self-contained.

---

## Where to look next

- **API reference** — [api.md](api.md)
- **Forensics, link by link** — [forensics.md](forensics.md)
- **Evaluation methodology and current numbers** — [evaluation.md](evaluation.md)
- **Demo walkthrough, Act 1 to Act 7** — [demo-script.md](demo-script.md)
- **The build order that produced this codebase** — [backend-build-order.md](backend-build-order.md)
- **The project README** — [../README.md](../README.md)