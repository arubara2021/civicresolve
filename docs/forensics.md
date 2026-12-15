# CivicResolve Forensics

This document explains the evidence chain that stands between a department's claim that a defect is fixed and the moment the ticket can display as `Resolved`. It walks through each link, names the code that measures it, states the threshold, and shows what happens when a link fails.

If you are trying to understand one thing from this document, make it this: the forensics system does not trust a single boolean. It produces six independent measurements, each with its own verdict, its own reason, and its own remedy. A pure policy engine reads the six and decides whether the chain is sufficient. The Gemini model is consulted for two of the six links and never for the final decision.

---

## Where forensics sits in the flow

Three things feed the forensics system.

**The intake standard.** When a complaint is filed, the intake Gemini call emits a `defect_claim` (a specific physical condition to be eliminated) and an `evidence_required_for_closure` list (the proof the department will need to submit). Both are written to the asset row on the same transaction. From that moment the standard is fixed. Whoever later submits a closure is audited against the bar that was set before anyone knew who would do the work.

**The closure submission.** The department submits an after photograph, optional before photograph, closure remarks, an optional work order reference, and an optional work-completed timestamp. The evidence files are stored untouched, byte for byte, because re-encoding would destroy the EXIF metadata the temporal and geospatial links depend on.

**The asset history.** Prior complaints, prior closure attempts, reopens, and their timestamps are read from the database. The reuse link and the priority engine both depend on this history.

The pipeline in `app/forensics/pipeline.py` orchestrates the run:

```mermaid
flowchart TB
    Submit["Closure submission"] --> Store["Evidence stored byte-for-byte"]
    Submit --> Pipeline["run_pipeline"]

    Pipeline --> Deterministic["Deterministic links (no model)"]
    Deterministic --> L1["L1 Temporal<br/>temporal.py"]
    Deterministic --> L2["L2 Geospatial<br/>geospatial.py"]
    Deterministic --> L5a["L5a Provenance<br/>provenance.py"]
    Deterministic --> L5b["L5b Reuse<br/>reuse.py"]
    Deterministic --> L6["L6 Duplication<br/>duplication.py"]

    Pipeline --> Visual["Visual links (one model call)"]
    Visual --> Auditor["AuditorAgent.audit()"]
    Auditor --> Gemini["Gemini, temperature 0, response_schema"]
    Gemini --> Boundary["visual.py enforces boundaries"]
    Boundary --> L3["L3 Visual sufficiency"]
    Boundary --> L4["L4 Claim-evidence"]

    L1 --> Policy["policy.evaluate_chain"]
    L2 --> Policy
    L3 --> Policy
    L4 --> Policy
    L5a --> Policy
    L5b --> Policy
    L6 --> Policy

    Policy --> Decision["ChainDecision<br/>sufficient or not"]
    Decision --> Report["ForensicReport<br/>assembled for citizen"]
```

Deterministic links run first. Then exactly one visual call. Then the policy engine reads all six and produces a `ChainDecision`. The model output never reaches the policy engine unvalidated; `app/forensics/visual.py` re-checks every verdict before it passes through.

---

## The two agents

Two model calls exist in the entire system. They are the only places Gemini is invoked. Both are structured-output calls with `temperature=0`. Both bind a Pydantic schema as the response schema so the model cannot omit a required field or return a shape the system has to guess at.

### The Triage Agent

Entry point: `GeminiTriageAgent.triage()` in `app/agents/gemini_direct.py`.

The triage agent runs at intake. It receives the complaint title, description, location, optional image, and optional category hint. It returns a `TriageResult` with category, urgency, public impact score, department recommendation, the `defect_claim` and `evidence_required_for_closure` that become the standard, a `min_repair_minutes` floor, a plain-language citizen summary, and any safety flags.

The `min_repair_minutes` value the model returns is never trusted raw. `_clamp_min_repair_minutes` in `gemini_direct.py` constrains it between `CIVIC_MIN_REPAIR_FLOOR` and `CIVIC_MIN_REPAIR_CEILING`. A model that invents a five-minute repair for a pothole cannot let a same-hour closure slip past the temporal link.

The triage agent produces no forensic verdict. It produces the standard the forensic links will later audit against.

### The Auditor Agent

Entry point: `GeminiAuditorAgent.audit()` in `app/agents/gemini_direct.py`.

The auditor runs during closure submission. It receives the intake `defect_claim`, the closure remarks, the optional work order reference, the asset history snapshot, the after photograph, and the before photograph if one was supplied. It returns an `AuditorResult` with two sections.

The first section, `visual_sufficiency`, is what feeds link L3. It carries a verdict (`PASS`, `FAIL`, or `INCONCLUSIVE`), a framing classification (`close_up`, `mid_range`, or `wide_street_view`), a boolean for whether the defect zone is visible, and a reason that must reference what is visible in the frame.

The second section, `claim_assessments`, is what feeds link L4. It is a list of entries, one per physical claim in the closure text. Each entry carries the claim, a verdict (`SUPPORTED`, `PARTIAL`, `CONTRADICTED`, or `INCONCLUSIVE`), and an observation that must cite a visible feature.

The prompt forbids the model from deciding closure and forbids it from guessing whether the image was AI-generated. Abstention is stated as a first-class outcome.

### What the agents are not allowed to do

Three boundaries are enforced in code, not left to the prompt.

**The model cannot declare closure.** The `AuditorResult` schema has no field for `chain_sufficient`. That flag is authored by `app/domain/policy.py` from the six link verdicts. A model that tries to smuggle a decision into a reason field cannot influence the policy engine.

**The model cannot leave a verdict uncited.** `_enforce_invariants` in `gemini_direct.py` runs after parsing. If a claim assessment has a blank observation, its verdict is downgraded to `INCONCLUSIVE`. If visual sufficiency is `FAIL`, every individual claim verdict is downgraded to `INCONCLUSIVE`, because contradicting a claim from a photograph that does not show the defect zone is unsupported.

**The model cannot hide behind low confidence.** `evaluate_visual` in `app/forensics/visual.py` compares `AuditorResult.confidence` against `CIVIC_VISUAL_MIN_CONFIDENCE` (default 0.55). A `FAIL` below the floor becomes `INCONCLUSIVE`. A `CONTRADICTED` claim below the floor becomes `INCONCLUSIVE`. The purpose is to protect an honest officer from a model that guessed confidently in the wrong direction.

If the model call fails entirely, `gemini_direct.py` returns a degraded result: visual sufficiency is `INCONCLUSIVE`, every claim assessment is a single "unable to assess" entry, and `degraded=true` is set on the call record. The pipeline records this on the attempt and routes it to a reviewer. It never passes a chain that nobody examined.

---

## The six links

The evidence chain has six links. Five are required and one is advisory. The reuse check runs as a separate flag that short-circuits the whole chain if it fires.

### Link 1 — Temporal

Code: `app/forensics/temporal.py`, function `evaluate_temporal`.

What it measures. The capture timestamp from the after photograph (its EXIF `DateTimeOriginal` if present, or the submitted `work_completed_at` field as a fallback) against two things: the complaint's `created_at` timestamp and the `min_repair_minutes` floor that was locked at intake.

Threshold. `complaint.min_repair_minutes`, which is the value the triage call produced for this category, clamped between the configured floor and ceiling. Default for a pothole is 120 minutes.

How it decides.

- No timestamp at all, in either EXIF or the submission: `DEFICIENT` with code `capture_time_unknown`. The reason says "No capture timestamp available in EXIF or submission."
- Timestamp earlier than the complaint creation time: `FAIL` with code `stale_capture`. The reason states how many minutes before the complaint the capture was taken.
- Timestamp more recent than complaint but elapsed time is less than the floor: `FAIL` with code `implausible_duration`. The reason states the actual elapsed minutes and the floor.
- Elapsed time at or above the floor: `PASS`. The reason states the actual elapsed minutes and the floor.

Why it is required. A closure that claims completion faster than a physical repair could plausibly take is the first signal that the evidence is not what it says it is. The floor is category-specific because a streetlight fix and a road resurfacing have different minimum physical durations, and it is clamped in code so the model cannot invent a shortcut.

Note on absence. A missing timestamp is `DEFICIENT`, not `FAIL`. Most messaging apps strip EXIF on upload. An officer who submits a legitimate photo through WhatsApp loses metadata, and that is a deficiency to fix, not an accusation.

### Link 2 — Geospatial

Code: `app/forensics/geospatial.py`, function `evaluate_geospatial`.

What it measures. The haversine distance in meters between the GPS coordinates embedded in the after photograph's EXIF and the asset's recorded centroid.

Threshold. `CIVIC_GEO_TOLERANCE_M`, default 50 meters.

How it decides.

- No GPS coordinates in EXIF: `DEFICIENT` with code `missing_geotag`. The reason says "EXIF GPS data is missing."
- GPS present, distance greater than tolerance: `FAIL` with code `location_mismatch`. The reason states the measured distance and the tolerance.
- GPS present, distance within tolerance: `PASS`. The reason states the measured distance.

Why it is required. A photograph taken somewhere else and submitted as evidence of a repair is the wrong photograph. The tolerance is generous enough to accommodate honest GPS drift on a phone, and tight enough to catch a capture from a different block.

The honest limit. A GPS coordinate in an image is a claim, not proof. Mock-GPS apps defeat any check of this kind. The system reports this link as a claimed presence, never a verified visit. Real presence verification needs device attestation or carrier-level corroboration and is out of scope for this build.

### Link 3 — Visual sufficiency

Code: `app/forensics/visual.py`, function `evaluate_visual`.

What it measures. Whether the submitted photograph is structurally capable of evidencing the repair. A close-up of a sealed patch is sufficient. A wide street view that shows a road in the distance is not, even if the patch is technically in the frame.

How the model is asked. The `AUDITOR_SYSTEM` prompt in `app/agents/prompts.py` tells the model to return a framing classification (close-up, mid-range, or wide street view), a boolean for whether the exact zone described in the defect claim is visible, and a verdict. The verdict is `PASS` when the frame is sufficient, `FAIL` when the framing makes it impossible to assess repair, and `INCONCLUSIVE` only when the image is corrupt or unreadable.

What code enforces. `evaluate_visual` applies four downgrades after the model returns.

- If the reason is blank or shorter than eight characters, the verdict becomes `INCONCLUSIVE`. There is no uncited verdict.
- If the verdict is `PASS` but `defect_zone_visible` is false, the verdict becomes `INCONCLUSIVE`. A frame that does not show the defect zone cannot be sufficient.
- If the verdict is `FAIL` and the model's `confidence` is below `CIVIC_VISUAL_MIN_CONFIDENCE` (0.55), the verdict becomes `INCONCLUSIVE`. A low-confidence objection is not an accusation.

The link also attaches deficiencies. A `FAIL` verdict produces `wide_framing` if the framing was `wide_street_view`, and `defect_zone_not_visible` if the defect zone was not visible. If neither fires, `defect_zone_not_visible` is still attached, because a `FAIL` on sufficiency has to have one of those two reasons behind it.

Why it is required. The Panchkula pattern in the real world was closure photographs that showed the road from a distance. The image looked like it documented a repair, but the framing made it impossible to verify. This link catches that pattern directly.

### Link 4 — Claim-evidence reconciliation

Code: `app/forensics/visual.py`, same function.

What it measures. Whether each specific claim in the closure remarks is supported by what is visible in the after photograph. If the remarks say "filled with bitumen," the image must show a filled patch. If the remarks say "edge sealed," the image must show a sealed edge.

How the model is asked. The prompt tells the model to list every physical claim in the closure text and, for each, return a verdict (`SUPPORTED`, `PARTIAL`, `CONTRADICTED`, or `INCONCLUSIVE`) with an observation that cites a visible feature. The prompt forbids phrasing like "the image appears to show X" in favor of "X is visible at frame centre."

What code enforces. `evaluate_visual` takes the worst per-claim verdict and maps it to the link verdict using `claim_to_link_verdict` in `app/domain/enums.py`:

- `SUPPORTED` maps to `PASS`
- `INCONCLUSIVE` maps to `INCONCLUSIVE`
- `PARTIAL` maps to `DEFICIENT`
- `CONTRADICTED` maps to `FAIL`

The worst verdict wins. If a closure text contains three claims and two are supported while one is contradicted, the link verdict is `FAIL`. The per-claim boundaries from the previous section still apply during aggregation. A claim whose observation is blank is downgraded to `INCONCLUSIVE` before it can drive the link verdict. A `CONTRADICTED` claim below the confidence floor is downgraded to `INCONCLUSIVE`.

The link attaches `claim_unsupported` as a deficiency when the aggregate verdict is `FAIL`.

Why it is required. The closure remarks are the department's own statement of what was done. If the remarks claim a bitumen fill and the photograph shows the road still broken, the two disagree. The link catches that disagreement even when the photograph itself is well framed and the EXIF is intact.

### Link 5a — Provenance and metadata integrity

Code: `app/forensics/provenance.py`, function `evaluate_provenance`.

This is the advisory link. It does not block closure on its own.

What it measures. Four signals from the file's own metadata, in a fixed order.

- **C2PA status field.** The `c2pa_status` column on `evidence_files`. If it is `invalid`, `tampered`, or `failed`, the link returns `DEFICIENT` with code `metadata_stripped`. The reason says the Content Credentials manifest is present but its signature does not validate.
- **Editing software tag.** The `software_tag` column or the EXIF `Software` value. A substring match against a list of editing tools: Photoshop, GIMP, Lightroom, Snapseed, Affinity, Pixelmator, Generative, Firefly, Canva, Picsart. If any matches, the link returns `DEFICIENT` with code `edit_software_detected`. The reason names the editing software found.
- **Thumbnail disagreement.** The `thumbnail_aspect_mismatch` flag set in EXIF extraction. If the embedded thumbnail has a different aspect ratio from the full frame, the file was re-saved by something other than the camera. The link returns `INCONCLUSIVE` with code `metadata_stripped`.
- **Missing camera identity.** The `camera_make` and `camera_model` columns. If both are empty, the link returns `INCONCLUSIVE` with code `metadata_stripped`. The reason says provenance can be neither confirmed nor ruled out.

If none of the four fires, the link returns `PASS`. The reason states the camera identity that was found and confirms no editing software was recorded.

Why it is advisory. Two reasons. First, stripped metadata is common on honest uploads, and blocking closure for a missing camera make would punish officers whose photos came through a chat app. Second, no C2PA library is wired in the current build. The `c2pa_status` column exists and the code reads it, but nothing in `requirements.txt` writes to that column. In this build the C2PA check is a no-op unless some upstream process sets the field. The README states this honestly.

What it does catch today. An image that was run through Photoshop or Snapseed before upload has its editing software tag preserved unless the exporter strips it. The E01 case in the evaluation set is exactly this: an edited photo whose `software_tag` reads "Adobe Photoshop 25.0." Link 5a returns `DEFICIENT` for that image, and because provenance is advisory, the chain is not blocked by it alone. See the evaluation document for why the E01 case is a known miss.

What it is not. It is not AI-generated image detection. No VLM is asked whether an image was generated. A model given that question returns confident noise. The provenance link reports only what the file itself states: Content Credentials, editing software tags, missing camera identity, thumbnail disagreement.

### Link 5b — Perceptual-hash reuse detection

Code: `app/forensics/reuse.py`, function `detect_reuse`. Also touches `app/tools/phash_tool.py`.

This is the separate check that short-circuits the entire chain when it fires. It is not one of the six `LinkName` values; it is a boolean attached to the report as `reuse_detected`, and the policy engine treats it as a hard block regardless of the other links.

What it measures. The perceptual hash (pHash) of the after photograph against the perceptual hashes of prior closure evidence in the corpus. A pHash is a 64-bit fingerprint of the image's low-frequency structure. Two photographs of the same scene, or the same photograph saved twice with different compression, produce hashes that differ in only a few bits. The Hamming distance between hashes is the number of bits that differ.

Corpus scope. This is the important rule. The corpus contains only prior closure **after** photographs from the same asset or from the same ward. Three exclusions are deliberate.

- **The current attempt is excluded.** A photograph is never compared against itself.
- **Before photographs are excluded entirely.** A genuine repair photographed at the same spot shares low-frequency layout with the defect photograph. Including before images in the corpus would manufacture false positives against honest officers. Every before photo in the system would look like a near-duplicate of every after photo taken at the same location, because the scene layout is the same.
- **Prior attempts on the same complaint are included.** Resubmitting an identical repair photograph after a rejection is reuse, and it is the cheapest fraud to commit.

Threshold. `CIVIC_PHASH_THRESHOLD`, default 8 bits of Hamming distance.

Corroboration. Hamming distance alone is not sufficient to declare reuse. The rule in `reuse.py` calls `reuse_verdict` from `app/tools/phash_tool.py`, which returns one of three verdicts:

- `reuse` when the images are byte-identical (the content hash matches), or when the Hamming distance is at or below the threshold and the caller flagged them as effectively the same photo.
- `similar` when the distance is at or below the threshold but the images are not byte-identical and the corroboration check has not fired. A `similar` verdict is advisory context, not a block.
- `distinct` when the distance is above the threshold.

Only the `reuse` verdict sets the `reuse_detected` flag that short-circuits the chain.

How the search works. `app/tools/phash_tool.py` builds a BK-tree (Burkhard-Keller tree) over the corpus hashes and performs a nearest-neighbor search within the Hamming threshold. This avoids a linear scan of every prior photograph on every closure submission, which matters when the ward corpus grows.

Why the reuse check exists. The Panchkula pattern in the real world was closure photographs reused across tickets. The Gurugram case was a fake after photo. Both are caught here. Reuse is arguably the single highest-yield signal in the system because it requires no metadata, no EXIF, no timestamp, and no visual judgment; a hash comparison catches the reuse regardless of what the file claims about itself.

The honest limit. A pHash is a similarity measure, not a change detector. A genuine repair photographed from the same angle as the original defect can land inside the similarity threshold, because the scene's low-frequency structure is the same. That is why the corpus excludes before images and requires corroboration. It is documented in `test_forensics.py` as `test_phash_is_a_reuse_detector_not_a_change_detector`.

### Link 6 — Duplication

Code: `app/forensics/duplication.py`, function `evaluate_duplication`. Uses `app/tools/dup_text_tool.py`.

What it measures. Whether the closure remarks are identical or near-identical to remarks already used on other tickets in the same ward. This is the check that catches the Panchkula pattern of six pothole complaints closed with the same text including the same typos.

Threshold. `CIVIC_DUP_COSINE_THRESHOLD`, default 0.92.

How it decides. Two-stage matching. First, an exact-normalized match: the remarks are lowercased, punctuation-stripped, and whitespace-normalized, then compared against the corpus. Typos are preserved through normalization, so "motarable" and "motorable" produce different signatures. An exact match returns the matched ticket IDs. Second, if no exact match, a TF-IDF cosine similarity score against the ward corpus is computed. A score at or above the threshold is a match.

The index is per ward. `DuplicationIndex` in `dup_text_tool.py` holds remarks keyed by ward. A remark used in Ward 12 does not block a closure in Ward 13, because the same generic remark could legitimately appear in two different wards.

Why it is required. A single closure with a plausible remark is not a red flag. Six closures in the same ward with byte-identical remarks, including shared typos, is a bulk-closure signature. The link catches that.

What the deficiency says. When the link fails, it attaches `generic_remarks` and includes the matched ticket IDs in `matched_ids`. The officer sees exactly which tickets their text matches. The remedy is to write site-specific remarks describing the work done at this location.

---

## Required versus advisory

The policy engine reads the six verdicts and decides whether the chain is sufficient. The decision is authored by `evaluate_chain` in `app/domain/policy.py`. Its logic is short and readable.

**Reuse is an immediate block.** If `reuse_detected` is true, the chain is insufficient. No combination of passes on the other links can redeem a closure whose evidence was already used to close a different ticket. The reason is always `reused_photograph`.

**Every required link must be present and `PASS`.** `DEFAULT_REQUIRED_LINKS` in `policy.py` contains five names: `temporal`, `geospatial`, `visual_sufficiency`, `claim_evidence`, and `duplication`. Each of the five must have a `LinkResult` present and its verdict must be `PASS`. A required link that is missing, that failed, that is deficient, or that is inconclusive blocks closure. The blocking reasons are ordered by severity so the most serious finding is reported first.

**Provenance is advisory.** `provenance` is not in `DEFAULT_REQUIRED_LINKS`. It can be `INCONCLUSIVE`, `DEFICIENT`, or `PASS` without blocking closure on its own. If the other five links pass, a provenance `DEFICIENT` (an editing software tag) still allows closure. This is deliberate because a stripped C2PA manifest or a missing camera identity is common on honest uploads.

**Too many inconclusives block.** Even when a required link is not strictly failed, `max_inconclusive` (default 1) caps the number of `INCONCLUSIVE` links allowed on a required set. If more than one required link is inconclusive, closure is blocked with the reason `too_many_inconclusive_links`.

**Missing mandatory evidence blocks.** The intake standard's `evidence_required_for_closure` list is checked after the links. If the submission did not provide what intake demanded (a work order reference when one was required, a before-after pair when one was required, a geo-tagged close-up when one was required), the policy engine appends `missing_mandatory_evidence` to the blocking reasons.

The full output is a `ChainDecision` with a `sufficient` boolean, a `blocking_reasons` list, and the three categorized lists `failed_links`, `deficient_links`, and `inconclusive_links`. A client reading the decision knows not only that the chain failed but which links failed and why.

---

## Deficiency codes and their remedies

Every deficiency carries a machine code, a human message, and a remedy string. The remedies are defined in `_REMEDIES` in `app/forensics/pipeline.py`. The citizen sees the message and the remedy. The officer sees the same. Nothing is a vague rejection.

| Code | Triggered by | Remedy shown |
|---|---|---|
| `missing_geotag` | L2, GPS absent | Capture in-app with location enabled, or upload the original camera file. |
| `location_mismatch` | L2, GPS outside tolerance | Photograph the repaired zone at the reported asset location. |
| `wide_framing` | L3, wide street view | Submit a close-up of the repaired zone, not a street view. |
| `defect_zone_not_visible` | L3, defect zone out of frame | Frame the exact zone named in the intake defect claim. |
| `stale_capture` | L1, capture before complaint | Submit a photograph taken after the complaint was filed. |
| `implausible_duration` | L1, elapsed below floor | Submit evidence captured after the minimum plausible repair window. |
| `capture_time_unknown` | L1, no timestamp at all | Upload the original file with EXIF DateTimeOriginal intact. |
| `missing_work_order` | Intake standard, work order absent | Provide the work-order reference for this repair. |
| `generic_remarks` | L6, remarks match other tickets | Write site-specific remarks describing the work done here. |
| `reused_photo` | L5b, reuse detected | Submit a new photograph of this repair, not a previously used image. |
| `claim_unsupported` | L4, claims contradicted | Photograph the specific work your remarks claim was performed. |
| `metadata_stripped` | L5a, metadata absent or re-saved | Upload the unedited original from the camera, not a re-saved copy. |
| `edit_software_detected` | L5a, editing software tag | Submit the original capture, not a file exported by an editor. |

Each link attaches its own codes to its `LinkResult`. `run_pipeline` collects every deficiency from every link into a deduplicated `Deficiency` list, and adds one entry for each missing mandatory evidence requirement from intake. The `Deficiency` object carries the code, the message from the failing link, the remedy from `_REMEDIES`, and the link that produced it. A client that wants to render the deficiencies grouped by link reads the `link` field.

---

## Worked example

The evaluation set and the seed demo share the same narrative. The following is what the pipeline produces for the fake closure in Act 3 of the demo script, and what it produces for the honest closure in Act 5.

### Act 3 — a fake closure, blocked

The submitted evidence: `fake_after.jpg`, a wide street view with no visible repair, no EXIF GPS, no camera make or model, claimed work duration 47 minutes, closure remarks identical to six other tickets in the ward ("Pothole filled with bitumen; road restored to motarable condition.").

What each link produces:

**L1 Temporal — `FAIL`, code `implausible_duration`.** The measured elapsed time is 47 minutes against a floor of 120. The reason states both numbers.

**L2 Geospatial — `DEFICIENT`, code `missing_geotag`.** The photograph carries no GPS. The reason says "EXIF GPS data is missing."

**L3 Visual sufficiency — `FAIL`, codes `wide_framing` and `defect_zone_not_visible`.** The frame is a wide street view and the pothole at the school gate is not the subject of the photograph. The model returned `FAIL` with framing `wide_street_view` and `defect_zone_visible=false`.

**L4 Claim-evidence — `FAIL`, code `claim_unsupported`.** The closure remarks claim "filled with bitumen" but the frame shows the road still broken. The model returned `CONTRADICTED` for that claim with an observation citing the broken edge.

**L5a Provenance — `INCONCLUSIVE`, code `metadata_stripped`.** The file has no camera make and no camera model. The link is advisory and does not block on its own.

**L5b Reuse — not detected.** This particular fake does not reuse a prior image. If the officer resubmitted one of the six historical photos, this check would fire and short-circuit the chain.

**L6 Duplication — `FAIL`, code `generic_remarks`.** The remarks match six prior tickets. `matched_ids` contains `["WRD-1042", "WRD-1044", "WRD-1051", "WRD-1055", "WRD-1060", "WRD-1063"]`.

The policy engine reads the six verdicts and produces:

- `sufficient: false`
- `blocking_reasons: ["required_links_failed:claim_evidence,duplication,temporal,visual_sufficiency", "required_links_deficient:geospatial"]`
- `failed_links: ["temporal", "visual_sufficiency", "claim_evidence", "duplication"]`
- `deficient_links: ["geospatial"]`
- `inconclusive_links: ["provenance"]`

The department receives a `ForensicReport` with a `deficiencies` list of five entries, one per failing required link, each with its remedy. The chain is blocked by four failed links and one deficient link. Provenance is inconclusive but does not need to fire for the chain to be rejected.

The complaint moves to `In Progress / disputed`. The citizen is asked to accept or reject the attempt; the demo shows the citizen rejecting it. That rejection is a second, separate record on the passport. The forensic block is an automated event; the citizen rejection is a deliberate decision by the reporter.

### Act 5 — an honest closure, passes

The submitted evidence: `honest_after.jpg`, a close-up of a fresh bitumen patch, EXIF GPS within tolerance of the asset, EXIF capture timestamp after complaint creation plus a plausible duration, unique site-specific remarks, work order reference WO/4471, camera make and model present.

What each link produces:

**L1 Temporal — `PASS`.** The elapsed time exceeds the category floor. The reason states the measured minutes and the floor.

**L2 Geospatial — `PASS`.** The GPS distance to the asset centroid is within the 50 meter tolerance. The reason states the measured distance.

**L3 Visual sufficiency — `PASS`.** The model returned framing `close_up` with `defect_zone_visible=true`. The reason cites the fresh dark patch at frame centre with the edge sealed.

**L4 Claim-evidence — `PASS`.** Each claim in the remarks (cut, filled with bitumen, compacted, edge sealed) is `SUPPORTED` by an observation citing the visible patch.

**L5a Provenance — `PASS`.** The file has camera make and model, no editing software tag, and no C2PA invalid signature. The reason states the camera identity found.

**L5b Reuse — not detected.** The pHash does not match any prior closure photograph in the ward corpus at or below the threshold.

**L6 Duplication — `PASS`.** The remarks are unique to this ticket. The TF-IDF cosine against the ward corpus is below the threshold.

The policy engine produces:

- `sufficient: true`
- `blocking_reasons: []`
- `failed_links: []`, `deficient_links: []`, `inconclusive_links: []`

The complaint moves to `In Progress / awaiting_citizen`. It is not yet `Resolved`. The citizen receives the forensics report and is asked to accept or reject. In the demo, the citizen accepts, and that transition (guarded by `chain_sufficient` and the quorum check) is what produces `Resolved / citizen_accepted`.

The distinction matters. A passing chain does not close the ticket. It makes the ticket closeable. The citizen's acceptance is a separate, logged decision that the department cannot make on the citizen's behalf.

---

## What the forensics system does not do

The following are commonly assumed capabilities that this system does not have. They are stated here so the README and the marketing copy do not overstate them.

**It does not detect AI-generated images.** No VLM is asked "is this generated?" and no synthesis detector is wired in. The provenance link reports what the file itself states about its own creation.

**It does not validate C2PA signatures in the current build.** The `c2pa_status` column exists and the provenance link reads it, but no library in `requirements.txt` writes to that column. In this build the column is always `"absent"` and the C2PA check is effectively a no-op.

**It does not verify GPS presence.** A geotagged photograph carries a claim about where it was taken. Mock-GPS apps defeat any check of the sort. The geospatial link reports a claimed presence against a tolerance, not a verified visit.

**It does not change the reuse corpus to include before photographs.** The exclusion is deliberate and explained above. Including before photos would produce false positives against honest officers because a genuine repair shares scene layout with the defect it replaces.

**It does not treat absence as proof of fraud.** A missing EXIF timestamp, missing GPS, missing camera model, or missing C2PA manifest are all deficiencies or inconclusive findings, never accusations. The system reports what the evidence supports and abstains when the evidence is not there. The policy engine treats absence as a deficiency to be remedied, not as a failure to be punished.

**It does not make closure decisions.** The policy engine decides whether the chain is sufficient for the citizen's review. The citizen decides whether to accept. A reviewer, with a logged justification, can override either. No model output drives any of these decisions.

---

## Reading order

If you want to understand the forensics system in full, the code reads in this order:

1. `app/domain/enums.py` — the vocabulary of links, verdicts, and deficiency codes.
2. `app/domain/schemas.py` — the contracts for `LinkResult`, `ChainDecision`, `Deficiency`, `ForensicReport`, `AuditorResult`.
3. `app/domain/policy.py` — the decision logic. Short and worth reading in full.
4. `app/forensics/temporal.py`, `geospatial.py`, `provenance.py`, `reuse.py`, `duplication.py` — the deterministic checks.
5. `app/forensics/visual.py` — the boundary enforcement around the model call.
6. `app/forensics/pipeline.py` — the orchestrator.
7. `app/agents/prompts.py` — the two system prompts.
8. `app/agents/gemini_direct.py` — the boundary enforcement and the degraded path.

The tests in `backend/tests/test_policy.py` and `backend/tests/test_forensics.py` are the second half of the documentation. `test_phash_is_a_reuse_detector_not_a_change_detector` in the forensics tests documents the reuse limitation as an executable assertion, which is the clearest statement of that limitation in the codebase.