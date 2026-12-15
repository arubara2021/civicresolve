# CivicResolve

**From complaint to verified closure, with an evidence chain rather than a dropdown.**

An AI-assisted civic grievance platform. Citizens report issues in seconds. Gemini classifies, prioritises, and routes them. Departments close them only by submitting an evidence chain that is forensically audited before the issue can ever display as `Resolved`.

Every civic app can tell you a complaint was closed. CivicResolve can tell you whether it was actually fixed, and it keeps that record permanently, per physical asset.

Built with Google Gemini and Google Antigravity.

---

## Why this exists

Intake is a real problem. Citizens do not know which department owns a pothole, cannot describe it in administrable terms, and cannot see what happened next. CivicResolve solves that with Gemini triage.

There is a second failure that intake-only systems inherit, documented in 2026.

In Gurugram, two assistant sanitary inspectors were terminated. One edited site photographs with AI tools and uploaded the fabricated after image to obtain closure of a complaint never attended. Another used a GPS-spoofing app to mark field attendance while at home. Detection came from the portal flagging metadata tampering, followed by a field inspection and hearing.

In Panchkula, pothole complaints were closed with identical remarks (including identical typos) and identical photographs that still showed damaged roads.

Three failure modes, one root cause: closure is a status field, not an evidentiary claim. A dropdown can be changed from a desk. A repair cannot.

CivicResolve keeps the full intake workflow the challenge asks for and adds the missing half: resolution has to be proven, and the proof is contestable.

The design protects honest field officers as much as it exposes dishonest ones. An officer who actually fixed the road gets a timestamped, geo-verified, citizen-accepted record that cannot be disputed later. Today they get the same green tick as the person who faked it.

---

## What it does

**Citizen.** Report an issue with title, description, location, and optional photo. Gemini immediately returns category, urgency, public-impact score, responsible department, and a plain-language summary. Track on a dashboard: `Reported`, `In Progress`, `Resolved`, with a live sub-status. When a department claims resolution, review the Closure Forensics Report and Accept or Reject with a deficiency list.

**Department and Admin.** Triage queue sorted by computed priority (not arrival order), filterable by ward, category, department, urgency. Assign, update, manage. To close: submit closure evidence. The system audits the chain and returns a per-link verdict. If the chain fails, the officer gets a specific, actionable deficiency list, not a vague rejection.

**Independent reviewer.** Handles disputes, unresponsive citizens, and suspected bad-faith rejections. Every override requires a logged justification of at least twenty characters.

**Everyone.** Open the Civic Asset Passport: the permanent history of one physical location across all complaints, departments, closure attempts, rejections, and overrides.

---

## The two differentiators

### 1. Civic Asset Passport. The record is the asset, not the ticket.

Tickets are temporary. A pothole at a junction is permanent. Every complaint, closure attempt, forensic report, citizen rejection, and reviewer override is appended to the asset's history.

This makes patterns visible that a ticket table structurally cannot show:

- one road segment "resolved" six times and re-reported seven is chronic failure, not bad luck;
- one closure text reused across six assets in a ward is a bulk-closure signature;
- one officer ID with a repeated deficiency pattern is a training or audit need.

The log is append-only and hash-chained. Each event stores `prev_hash` and `event_hash`. Editing any historical row breaks the chain visibly. History is tamper-evident, not silently rewritable.

### 2. The evidentiary standard is fixed at intake, before anyone knows who repairs it.

This is the load-bearing design decision. The intake Gemini call does not just classify. It emits `defect_claim` (the specific physical condition being reported) and `evidence_required_for_closure` (the proof that will be demanded later).

The bar is set at report time, published to the citizen, and stored on the asset. It cannot be quietly lowered at closure time by whoever is closing the ticket. That single ordering removes the most common form of closure gaming: a plausible sentence attached to a weak photograph, judged against no pre-set standard.

---

## How it is put together

![System architecture](docs/diagrams/system-architecture.svg)

FastAPI + uvicorn at the top. Seven modules behind it: intake, complaints, closure, review, assets, notify, demo. Below them, two cleanly separated paths.

The **deterministic path** is pure code, no model. The forensics pipeline runs five deterministic links, then policy evaluates the six-verdict chain, then the state machine accepts or rejects the transition. Every piece is testable in isolation and every piece gives the same answer on the same input.

The **model path** is Google Gemini, invoked in exactly two places. The intake classifier and the visual auditor. Both use structured output with `temperature=0` and a Pydantic response schema. Both are wrapped in a `ports.py` interface so the runtime is swappable (direct, ADK, LangGraph) without touching any other code.

Persistence is SQLite in WAL mode. The `events` table is the hash-chained passport. Everything else is ordinary tables.

The full architectural write-up, including the request lifecycle for intake and closure and the honest deployment topology, is in [docs/architecture.md](docs/architecture.md).

---

## The evidence chain

![Evidence chain](docs/diagrams/evidence-chain.svg)

A closure is claimable when the six-link chain says it is. Each link is independently measured, with its own verdict, its own reason, and its own remedy. A pure policy engine in `app/domain/policy.py` reads all six and returns `sufficient: true` or `false`.

The six links:

1. **L1 Temporal.** Capture timestamp from EXIF (or `work_completed_at`) minus complaint creation time, against the category floor. Absent timestamp is `DEFICIENT`, not `FAIL`.
2. **L2 Geospatial.** Haversine distance from the captured GPS to the asset centroid, against a 50 m tolerance. Reported as claimed presence, never verified attendance.
3. **L3 Visual sufficiency.** A Gemini vision call: is the frame capable of evidencing the repair at all? A wide street view fails this link even if the patch is technically in frame.
4. **L4 Claim-evidence reconciliation.** Every physical claim in the closure remarks, checked against what is visible in the after photograph. Worst per-claim verdict wins.
5. **L5a Provenance.** Editing-software tags, camera make/model, thumbnail mismatch, C2PA status field. Defaults to `INCONCLUSIVE`. Never AI-image detection.
6. **L6 Duplication.** Exact-normalised match (typos preserved) and TF-IDF cosine against the ward closure corpus. Returns the matched ticket IDs.

Reuse detection (L5b) is a separate flag that short-circuits the chain if it fires. The corpus is prior closure **after** photographs only. Before photographs are excluded, because a genuine repair shares scene layout with the defect it replaces and including before photos would manufacture false positives against honest officers. Reuse requires corroboration: byte-identical content, or a Hamming distance tight enough that the images are effectively the same photograph.

Five links are required, one is advisory. Provenance is advisory because stripped metadata is common on honest uploads. Every other required link must be an explicit `PASS`. A missing required link blocks. More than one inconclusive required link blocks. Missing mandatory evidence from intake blocks. A reused photograph blocks regardless of the other links.

The full walkthrough with deficiency codes, remedies, and the worked fake-versus-honest comparison is in [docs/forensics.md](docs/forensics.md).

---

## The state machine

![State machine](docs/diagrams/state-machine.svg)

Primary status uses the challenge's vocabulary: `Reported`, `In Progress`, `Resolved`. Verification detail lives in the sub-status badge (`awaiting_citizen`, `disputed`, `escalated`, `reopened`, `citizen_accepted`, `reviewer_override`).

One invariant matters above all: **there is no department path to Resolved**. The state machine in `app/domain/state_machine.py` is a transition table, not a permission check bolted onto CRUD. An admin can assign, start work, and submit closure evidence. It cannot `accept`. It cannot `reviewer_resolve`. It has no transition that produces a resolved state.

`Resolved` is reachable through exactly two transitions. `ACCEPT` requires the citizen actor and a guard: chain sufficient and quorum met. `REVIEWER_RESOLVE` requires the reviewer actor and a guard: a justification of at least twenty characters. The justification is permanently recorded on the `decisions` row and on the passport event.

An SLA timer escalates a stalled complaint to the reviewer after 72 hours in production (60 seconds in demo mode). It never auto-closes. A passing chain rejected by the citizen also routes to the reviewer rather than a dead end.

---

## Priority

![Priority composition](docs/diagrams/priority-formula.svg)

```
score = 0.45 * urgency_weight + 0.30 * impact_score + 0.25 * history_risk
```

Urgency weights: P1 is 100, P2 is 70, P3 is 40, P4 is 15. Impact score is the 0 to 100 value the intake model produced. History risk is a capped function of the asset's prior failures: fifteen per failed closure attempt, twenty per reopen, two per open day, capped at one hundred.

The three weights must sum to one, validated at startup. The model that assesses urgency cannot see the history term; that term comes only from the asset's record.

Escalation is separate from the score. If `reopen_count >= 2` or `failed_closure_attempts >= 3`, the urgency band is escalated one step (saturating at P1). The score is not recomputed. Assessed and final urgency are both stored.

The worked example: the same pothole report against a brand-new asset scores **54.9** and stays P2. Against the chronic AST-0042, with five reopens and one failed attempt, it scores **79.9** and escalates to P1. Twenty-five points from the passport alone.

---

## Gemini's two roles

Two structured-output calls. Temperature 0. Response schema bound to a Pydantic contract. Model identifiers come from `CIVIC_TRIAGE_MODEL` and `CIVIC_FORENSICS_MODEL` (defaults are `gemini-2.5-flash` and `gemini-2.5-pro`).

**Call 1, intake triage.** Given title, description, location, optional image, and optional category hint, returns category, urgency, public impact score, department recommendation with alternates, a defect claim, an evidence standard, and a minimum plausible repair window. The window is clamped by config; a model cannot invent a five-minute pothole fix.

**Call 2, visual forensics.** Given the intake defect claim, the closure remarks, the asset history snapshot, the before photo (if supplied), and the after photo, returns visual sufficiency (framing classification, defect zone visibility, verdict) and per-claim assessments (each with its own verdict and a cited observation).

Three boundaries are enforced in code, not left to the prompt:

- The model cannot declare closure. The `AuditorResult` schema has no `chain_sufficient` field. That flag is authored by the policy engine.
- The model cannot leave a verdict uncited. A verdict with a blank observation is downgraded to `INCONCLUSIVE`. Visual `FAIL` downgrades every claim verdict to `INCONCLUSIVE`, because contradicting a claim from a frame that does not show the defect zone is unsupported.
- The model cannot hide behind low confidence. A `FAIL` below 0.55 becomes `INCONCLUSIVE`. A `CONTRADICTED` claim below 0.55 becomes `INCONCLUSIVE`.

If the upstream call fails, the auditor degrades: every visual link `INCONCLUSIVE`, `degraded=true`, the attempt routed to a reviewer. The pipeline never passes a chain nobody examined.

The prompt explicitly forbids asking the model whether an image is AI-generated. A VLM asked that question returns confident noise. The provenance link reports only what the file itself states.

---

## Evaluation

The harness in `backend/eval/run.py` runs fifteen labelled closure cases across six classes (honest, wide_angle, stale, reused, edited, overstated) plus six triage cases. The current results in `backend/eval/results.json` come from an **offline stub** run.

What the offline run measures: the deterministic links end to end, against real synthetic images with real EXIF, plus the policy engine's aggregation logic. What it simulates: the two visual links, from each label's declared visible support. What it does not measure: triage category accuracy and department accuracy (reported as `null` with a reason).

Current numbers from that run:

- False positive rate on honest closures: **0/5**
- Recall on `wide_angle`: **3/3**
- Recall on `stale`: **2/2**
- Recall on `reused`: **2/2**
- Recall on `overstated`: **2/2**
- Recall on `edited`: **0/1** (E01 missed)
- Abstention rate: **13.3%** (two cases where the claim-evidence link returned `INCONCLUSIVE`)
- p95 pipeline latency: **0.141 s** (deterministic links only, no model in the loop)

The `edited` miss is expected and understood. The provenance link correctly identified the Photoshop tag and returned `DEFICIENT` with the code `edit_software_detected`, but provenance is advisory and does not block on its own. No C2PA parser is wired in the current build. Making the edited class block would require either making provenance blocking on editing-software tags (with the associated false-positive risk for cameras that write their own software strings) or wiring C2PA signature validation (which requires C2PA manifests to be present, which most phones do not produce by default). Both are policy decisions, not forensics ones.

`python -m eval.run --live` re-runs the harness against real Gemini calls. That measures visual link recall and triage accuracy end to end. The results file records `mode: "live_gemini"` so the two runs cannot be confused.

The harness reports every unmeasured metric as `null` with a reason. It never fills an estimate in. That is what makes the numbers defensible.

The full methodology, including what live mode would add and what the current numbers do not support, is in [docs/evaluation.md](docs/evaluation.md).

---

## Limitations and threat model

Stated plainly, because a security claim you cannot defend is worse than no claim.

- We raise the cost of faking closure. We do not make it impossible. A municipality can always close a ticket in its own portal. What we guarantee is that inside CivicResolve, closure leaves a permanent, contestable, evidence-backed trace.
- EXIF is strippable and spoofable. Missing metadata is a deficiency, not proof of fraud. In-app capture with server-side receive time is the honest mitigation.
- Mock-GPS apps are trivially available. A geotag is reported as claimed presence, never verified attendance. Real presence verification needs device attestation, which is out of scope.
- We do not claim to detect AI-generated images by looking at them. Provenance is metadata-based only, and it defaults to `INCONCLUSIVE`.
- The hash chain detects tampering. An attacker with write access who rewrites every subsequent hash and the asset tip would produce a self-consistent chain. Anchoring the tip externally, for example by publishing a daily head hash, is the roadmap mitigation and is not implemented here.
- The `c2pa_status` column exists on `evidence_files` and the provenance link reads it, but no library in `requirements.txt` writes to that column. In this build the column is always `"absent"` and the C2PA check is effectively a no-op.
- The `edited` class is currently a known miss in the evaluation set, for the reasons above.
- A private app cannot remove a statutory power. Closure authority in Indian municipal systems is vested in the urban local body. CivicResolve is deployable as a verification layer, not a replacement of record.
- Privacy: public views expose officer IDs and ward aggregates only. Named attribution is reviewer-gated and logged.

---

## Setup

Requirements: Python 3.12, Node.js 20 or later, a Google Gemini API key.

Backend, from `backend/`:

```
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env and set GEMINI_API_KEY. Everything else has a sensible default.

uvicorn app.main:app --reload
```

On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1` and copy the env file with `Copy-Item .env.example .env`.

The database tables are created on startup by the lifespan handler. The seeded demo ward is also created on startup when `CIVIC_SEED_ON_STARTUP=true` (the default outside production). There is no separate migration or seed step.

The API answers on `http://localhost:8000`. `GET /healthz` for liveness, `GET /readyz` for readiness, `GET /docs` for the OpenAPI browser (mounted in non-production environments only).

Frontend, from `web/`:

```
npm install
npm run dev
```

The front end reads `NEXT_PUBLIC_API_URL`. If you deploy it separately from the backend, set that variable to the public API URL. In local development it defaults to `http://127.0.0.1:8000/api`.

Environment variables worth knowing. All application variables carry the `CIVIC_` prefix; provider credentials keep their conventional names.

- `GEMINI_API_KEY` (no prefix)
- `CIVIC_TRIAGE_MODEL`, `CIVIC_FORENSICS_MODEL`, `CIVIC_FALLBACK_MODEL`
- `CIVIC_AGENT_RUNTIME` (direct, adk, or langgraph)
- `CIVIC_GEO_TOLERANCE_M` (default 50), `CIVIC_PHASH_THRESHOLD` (8), `CIVIC_DUP_COSINE_THRESHOLD` (0.92)
- `CIVIC_W_URGENCY`, `CIVIC_W_IMPACT`, `CIVIC_W_HISTORY` (must sum to 1.0)
- `CIVIC_SLA_SECONDS` (259200), `CIVIC_DEMO_SLA_SECONDS` (60), `CIVIC_USE_DEMO_SLA`
- `CIVIC_MIN_REPAIR_MINUTES`, `CIVIC_MIN_REPAIR_FLOOR`, `CIVIC_MIN_REPAIR_CEILING`
- `CIVIC_ENVIRONMENT` (development, demo, production) and `CIVIC_DEMO_RESET_ENABLED`

`CIVIC_ENVIRONMENT=production` forces demo reset off, seed-on-startup off, debug off, structured JSON logs on, and the production SLA. It fails closed on a missing Gemini key.

---

## API surface

Under `/api` unless noted. No authentication in this build; actor identity is passed in the request payload.

| Method | Path | Purpose |
|---|---|---|
| POST | `/complaints` | File a complaint. Multipart. Runs intake triage. |
| GET | `/complaints` | List complaints, priority-sorted. Filters: `ward`, `status`, `department`, `urgency`. |
| GET | `/complaints/{id}` | Full complaint detail with timeline, attempts, decisions. |
| PATCH | `/complaints/{id}/status` | Admin action, not target state. The state machine decides. |
| POST | `/complaints/{id}/closure-attempts` | Submit closure evidence. Multipart. Runs full forensics. |
| GET | `/closure-attempts/{id}` | Fetch a previously computed forensics report. |
| POST | `/closure-attempts/{id}/decision` | Citizen accept or reject. Idempotent on attempt and actor. |
| POST | `/complaints/{id}/reopen` | Reopen a resolved complaint. Form data. |
| GET | `/escalations` | Reviewer queue, priority-sorted. |
| GET | `/escalations/{complaint_id}` | One escalation with full context. |
| POST | `/escalations/{complaint_id}/review` | Reviewer override or return. Justification required. |
| GET | `/assets/{id}/passport` | Full hash-chained asset history. |
| GET | `/assets/{id}/verify-chain` | Recompute and verify chain integrity. |
| GET | `/notifications` | List notifications for a recipient. |
| POST | `/notifications/read` | Mark notifications read. |
| GET | `/stream` | Server-Sent Events for new notifications. |
| POST | `/demo/reset` | Restore the seeded demo ward. Non-production only. |
| GET | `/demo/state` | Row counts and fixture narrative. Non-production only. |
| GET | `/demo/evidence/{kind}` | Fresh synthetic evidence JPEG for the demo. Non-production only. |

Outside `/api`: `GET /` for service identity, `GET /healthz` for liveness, `GET /readyz` for readiness, `GET /docs` and `GET /openapi.json` for the interactive schema (non-production only).

Two mutating endpoints are idempotent on natural keys. Closure submission is idempotent on the SHA-256 of the after image. Citizen decision is idempotent on `(attempt_id, actor_id)`.

Full request and response shapes, error codes, and examples are in [docs/api.md](docs/api.md).

---

## Data model

Seven tables. Column names matter.

**assets.** The permanent record. `id`, `asset_type`, `ward`, `label`, `lat`, `lng`, `radius_m`, `defect_claim` (the intake standard locked at report time), `evidence_standard` (JSON list), `min_repair_minutes`, `last_event_seq`, `chain_head_hash` (cache of the chain tip), `created_at`.

**complaints.** A temporary report against an asset. `id`, `asset_id`, `reporter_id`, `title`, `description`, `category`, `ward`, `lat`, `lng`, `status`, `sub_status`, `assessed_urgency`, `urgency`, `impact_score`, `history_risk`, `priority_score`, `department`, `assignee_department`, `assigned_officer_id`, `triage` (JSON, the full intake result), `min_repair_minutes`, `reopen_count`, `attempt_count`, `failed_attempt_count`, `created_at`, `updated_at`, `sla_deadline`, `resolved_at`.

**closure_attempts.** One departmental claim. Every attempt retained, including rejected ones. `id`, `complaint_id`, `asset_id`, `attempt_number`, `officer_id`, `remarks`, `work_order_reference`, `work_completed_at`, `submitted_at`, `audited_at`, `chain_sufficient`, `reuse_detected`, `degraded`, `model_used`, `forensic_report` (JSON), `deficiencies` (JSON).

**evidence_files.** Originals preserved byte-for-byte. `id`, `asset_id`, `complaint_id`, `attempt_id`, `kind`, `storage_key`, `thumbnail_key`, `content_hash`, `mime_type`, `size_bytes`, `phash`, `dhash`, `exif` (JSON), `captured_at`, `gps_lat`, `gps_lng`, `camera_make`, `camera_model`, `software_tag`, `c2pa_status`, `received_at`.

**decisions.** Citizen or reviewer adjudication. `id`, `attempt_id`, `complaint_id`, `actor_type`, `actor_id`, `decision`, `reason` (holds the mandatory justification for reviewers), `chain_sufficient_at_decision`, `created_at`.

**events.** The hash-chained passport. `id`, `asset_id`, `seq`, `event_type`, `actor_type`, `actor_id`, `payload` (JSON), `occurred_at`, `prev_hash`, `event_hash`. Append-only. No update or delete path exists in the codebase.

**notifications.** Transactional outbox and inbox combined. The row is written in the same transaction as the state change it describes, so a status cannot change without a corresponding notification existing.

Plus `id_sequences`, a durable counter for human-readable identifiers.

---

## Tech stack

**Backend.** FastAPI, uvicorn, Pydantic 2, pydantic-settings, SQLAlchemy 2 (async), aiosqlite, google-genai, structlog, tenacity, orjson, APScheduler. Python 3.12.

**Forensics.** Pillow, exifread, piexif, imagehash, scikit-learn. None of these call a model.

**Tests and tooling.** pytest, pytest-asyncio, httpx, ruff. Async tests cover the policy engine, the state machine, the hash chain, the forensics tools, priority composition, and an end-to-end Act 1 to Act 7 HTTP walkthrough.

**Frontend.** Next.js 16, React 19, Tailwind 4, @tanstack/react-query, lucide-react. Custom UI components under `web/src/components/ui/`.

**Deployment.** The backend ships as a Docker image (`backend/Dockerfile`), Python 3.12 slim, non-root user, port 7860, with a `/healthz` healthcheck. The front end is a standard Next.js app.

---

## Documentation

- [docs/architecture.md](docs/architecture.md) - system layers, request lifecycles, the deterministic-vs-model split, the hash chain, the deployment topology
- [docs/api.md](docs/api.md) - every endpoint with request and response shapes, error codes, examples
- [docs/forensics.md](docs/forensics.md) - each of the six links, deficiency codes and remedies, the worked fake-versus-honest example
- [docs/evaluation.md](docs/evaluation.md) - the eval harness, what offline mode measures versus simulates, the current results and what they do not support
- [docs/demo-script.md](docs/demo-script.md) - Act 1 to Act 7 walkthrough with one command per act
- [docs/backend-build-order.md](docs/backend-build-order.md) - the phase-by-phase build order that produced this codebase
- [docs/diagrams/](docs/diagrams/) - the four SVG diagrams embedded above

---

## What is not built

Deliberately out of scope. Do not read the README as claiming otherwise.

- AI-generated image detection by looking at the image.
- C2PA signature validation in the pipeline (column exists, no library writes to it).
- GPS presence verification. L2 reports a claimed presence.
- Statutory closure authority. CivicResolve is a verification layer.
- Live portal integration. No API to CPGRAMS or to state grievance apps.
- SSO and RBAC beyond the three demo actor types.
- Native mobile app.
- Multi-city analytics.
- Screenshots in the repository. The `docs/screenshots/` folder is present but currently empty; screenshots will be added after the final deployment.

---

## Real-world deployment path

**Ships today, no legal change required.** Anywhere a single operator owns the workflow and can mandate verified sign-off: residential townships, university campuses, hospitals, industrial parks, facility-management firms. Verified field-service closeout is a global market.

**Public municipal adoption.** Realistically an internal QA and audit overlay. The incentives are protection for honest officers (dispute-proof records of their own work), reduced reopen volume and repeat truck rolls, and audit-ready evidence for oversight bodies.

**Known blockers, stated honestly.** Statutory closure authority sits with the urban local body. There is no open API into existing portals. The buyer is the party being constrained, which is why the pitch leads with officer protection and cost savings.

This submission is a working protocol demonstration on synthetic data, not a deployed municipal system. That is a deliberate scope choice.

---

## Team

Arun, [@arubara2021](https://github.com/arubara2021)

## License

MIT. See [LICENSE](LICENSE).