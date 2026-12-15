# CivicResolve Demo Script

Seven acts walk a single pothole complaint through the full lifecycle: the evidence standard locked at intake, a fake closure blocked by the forensics chain, a citizen rejection, an honest closure that passes every link, a citizen acceptance, a reopen, and the permanent hash-chained record.

The complaint is the seeded **WRD-1071**: a pothole beside a school gate, filed 180 minutes ago, against a chronic asset in WARD-12. The seed already triaged it, escalated its priority, assigned it, and started work. The walkthrough picks up from there.

---

## Before you start

**Backend running.** From `backend/`:

```
uvicorn app.main:app --reload
```

The API answers on `http://localhost:8000`.

**Tools.** PowerShell with `curl.exe` (built into Windows 10+) and Python 3.12. No `jq` required.

**Keep one PowerShell session open.** Variables set in Act 1 (`$c`, `$fake`, `$honest`) carry across the later acts. If you close the terminal, re-derive the variables when you resume.

**Reset before starting.** Every act assumes the seeded state:

```powershell
curl.exe -s -X POST http://localhost:8000/api/demo/reset
```

The response includes `{"reset":true, "asset_id":"AST-0042", "live_complaint_id":"WRD-1071", "next_complaint_id":"WRD-1072", ...}`.

**The two evidence endpoints.** The demo serves evidence with fresh metadata at request time. Use these, not the static files in `backend/assets/seed/`:

- `/api/demo/evidence/fake_after` — wide street view, no EXIF (no GPS, no camera, no timestamp)
- `/api/demo/evidence/honest_after` — close-up of a fresh bitumen patch, GPS at (28.45954, 77.02657), camera Pixel 8, capture time at request time

Why: the static seed files are stamped at seed time. Against the seeded complaint (created 180 minutes ago), a fresh complaint would have a capture timestamp from long before the complaint, and the temporal link would fail. The endpoint exists to stamp the capture at the moment the operator submits the evidence.

---

## Act 1 — Inspect the seeded complaint

What we are doing. Look at WRD-1071 to see what the seed produced: the triage result, the evidence standard locked at intake, and the priority escalation.

```powershell
$c = (curl.exe -s http://localhost:8000/api/complaints/WRD-1071 | ConvertFrom-Json).complaint
$c | Select-Object id, title, status, sub_status, urgency, priority_score | Format-List
```

Expected:

```
id             : WRD-1071
title          : Pothole in left wheel path near school gate
status         : In Progress
sub_status     : work_in_progress
urgency        : P1
priority_score : 79.9
```

Three things to notice.

First, `sub_status` is `work_in_progress`. The complaint is assigned and work has started; the next legal step is a closure submission.

Second, `urgency` is `P1`, not `P2`. The triage model returned P2 for a pothole beside a school gate. The priority engine escalated the band because the asset's history (five reopens, one failed attempt) crosses the configured thresholds. The score of 79.9 is `0.45 × 70 + 0.30 × 78 + 0.25 × 100`, where the last term is the history risk.

Third, the primary status uses the challenge vocabulary exactly: `Reported`, `In Progress`, `Resolved`. Verification detail lives in the sub-status, never in a renamed primary.

Now look at the intake standard:

```powershell
$c.triage | Select-Object defect_claim, min_repair_minutes | Format-List
$c.triage.evidence_required_for_closure
```

Expected:

```
defect_claim      : unfilled pothole approx 40cm wide in left wheel path, broken edge
min_repair_minutes: 120
```

```
geo_tagged_closeup_of_repaired_zone
capture_timestamp_after_work_completion
work_order_reference
```

These two fields (`defect_claim` and `evidence_required_for_closure`) were written to the `assets` row at intake, before any department touched the complaint. They cannot be lowered at closure time. The `min_repair_minutes` of 120 was produced by the triage call and clamped between the configured floor and ceiling. That floor is what the temporal link will audit against.

---

## Act 2 — Submit a fake closure

What we are doing. The department claims the pothole is fixed. It submits a wide street-view photograph with no EXIF metadata, reuses remarks text from six other tickets, and claims the work took 47 minutes.

Step 1 — fetch the fake evidence with a fresh timestamp.

```powershell
$tmp = $env:TEMP
curl.exe -s -o "$tmp\fake_after.jpg" http://localhost:8000/api/demo/evidence/fake_after
```

Step 2 — compute `work_completed_at` as `created_at + 47 minutes`.

```powershell
$created = [datetime]::Parse($c.created_at)
$workCompleted = $created.AddMinutes(47).ToString("yyyy-MM-ddTHH:mm:ssZ")
```

Step 3 — submit the closure.

```powershell
$fake = curl.exe -s -X POST http://localhost:8000/api/complaints/WRD-1071/closure-attempts `
  -F "officer_id=OFF-117" `
  -F "remarks=Pothole filled with bitumen; road restored to motarable condition." `
  -F "work_completed_at=$workCompleted" `
  -F "after_image=@$tmp\fake_after.jpg" | ConvertFrom-Json

$fake | Select-Object attempt_id, chain_sufficient | Format-List
$fake.report.links | ForEach-Object { "$($_.link): $($_.verdict) - $($_.reason)" }
```

Expected:

```
attempt_id       : ATT-0008
chain_sufficient : False

temporal: FAIL - Repair took 47 min; minimum plausible is 120 min.
geospatial: DEFICIENT - EXIF GPS data is missing.
visual_sufficiency: FAIL - Wide street view; defect zone not visible.
claim_evidence: FAIL - No patch visible; the broken edge remains at frame centre.
provenance: INCONCLUSIVE - No camera make or model recorded.
duplication: FAIL - Remarks match WRD-1042, WRD-1044, WRD-1051, WRD-1055, WRD-1060, WRD-1063.
```

The `attempt_id` will be `ATT-0008` on a fresh reset. If you have run the demo before without a reset, the ID advances.

Now look at the blocking reasons and the remedies.

```powershell
$fake.report.decision.blocking_reasons
$fake.report.deficiencies | ForEach-Object { "$($_.code): $($_.remedy)" }
```

Expected:

```
required_links_failed:claim_evidence,duplication,temporal,visual_sufficiency
required_links_deficient:geospatial
```

```
implausible_duration: Submit evidence captured after the minimum plausible repair window.
missing_geotag: Capture in-app with location enabled, or upload the original camera file.
wide_framing: Submit a close-up of the repaired zone, not a street view.
claim_unsupported: Photograph the specific work your remarks claim was performed.
generic_remarks: Write site-specific remarks describing the work done here.
```

Why this is the core demonstration. Each failing link is an independent, deterministic fact, not a boolean verdict:

- **temporal FAIL** — the claimed duration (47 minutes) is below the 120-minute floor the intake call locked before the department was involved.
- **geospatial DEFICIENT** — the fake has no GPS. Missing evidence is a deficiency, not a fraud finding. It still blocks.
- **visual_sufficiency FAIL** — the frame is a wide street view; the defect zone is not the subject.
- **claim_evidence FAIL** — the remarks claim "filled with bitumen," the frame shows the road still broken. The model returned `CONTRADICTED` for that claim.
- **provenance INCONCLUSIVE** — no camera make or model. Advisory, does not block on its own.
- **duplication FAIL** — the remarks match six prior tickets byte-for-byte, including the misspelled "motarable." This is the Panchkula pattern, automated.

Confirm the complaint moved to `disputed`:

```powershell
(curl.exe -s http://localhost:8000/api/complaints/WRD-1071 | ConvertFrom-Json).complaint | Select-Object status, sub_status
```

Expected:

```
status     : In Progress
sub_status : disputed
```

---

## Act 3 — The citizen rejects

What we are doing. The forensics report goes to the citizen, not the department. The citizen is the one who decides whether the evidence is enough.

```powershell
$attemptId = $fake.attempt_id

$decision = curl.exe -s -X POST http://localhost:8000/api/closure-attempts/$attemptId/decision `
  -H "Content-Type: application/json" `
  -d '{"actor_id":"CIT-201","decision":"reject","reason":"Road still broken at the reported location."}' `
  | ConvertFrom-Json

$decision | Select-Object decision_id, decision, status, sub_status, replayed | Format-List
```

Expected:

```
decision_id : DEC-0008
decision    : reject
status      : In Progress
sub_status  : disputed
replayed    : False
```

The decision ID will advance if you have run the demo before without a reset. The fields to check are `decision: reject`, `status: In Progress`, `sub_status: disputed`.

The citizen was asked to reject an attempt that the system had already failed. This is deliberate. The policy engine blocks the closure; the citizen records a refusal on the passport. Two different failure modes leave two different audit records: the automated block is a `forensic_report_issued` event with `chain_sufficient: false`; the citizen rejection is a separate `citizen_rejected` event with the reason text. Both are append-only.

Try to reject with no reason — the API refuses:

```powershell
curl.exe -s -X POST http://localhost:8000/api/closure-attempts/$attemptId/decision `
  -H "Content-Type: application/json" `
  -d '{"actor_id":"CIT-201","decision":"reject"}'
```

Expected: HTTP 422. A rejection requires a reason of at least 5 characters.

Try the same decision again — it is idempotent:

```powershell
curl.exe -s -X POST http://localhost:8000/api/closure-attempts/$attemptId/decision `
  -H "Content-Type: application/json" `
  -d '{"actor_id":"CIT-201","decision":"reject","reason":"Road still broken."}' `
  | ConvertFrom-Json | Select-Object replayed
```

Expected: `replayed: True`.

---

## Act 4 — Submit an honest closure

What we are doing. The officer corrects the evidence: a close-up of a fresh bitumen patch, GPS within tolerance, camera identity intact, unique site-specific remarks, and a work-order reference.

Step 1 — fetch the honest evidence. The demo endpoint stamps EXIF with GPS, camera identity, and a capture time of now. Against the seeded WRD-1071 (created 180 minutes ago), the temporal link will pass.

```powershell
curl.exe -s -o "$tmp\honest_after.jpg" http://localhost:8000/api/demo/evidence/honest_after
```

Step 2 — submit the closure.

```powershell
$honest = curl.exe -s -X POST http://localhost:8000/api/complaints/WRD-1071/closure-attempts `
  -F "officer_id=OFF-117" `
  -F "remarks=Left wheel path pothole at school gate cut and filled with bitumen mix, compacted, edge sealed - WO/4471" `
  -F "work_order_reference=WO/4471" `
  -F "after_image=@$tmp\honest_after.jpg" | ConvertFrom-Json

$honest | Select-Object attempt_id, chain_sufficient | Format-List
$honest.report.links | ForEach-Object { "$($_.link): $($_.verdict) - $($_.reason)" }
```

Expected:

```
attempt_id       : ATT-0009
chain_sufficient : True

temporal: PASS - Evidence captured 180 min after complaint.
geospatial: PASS - Capture location is 5.3 m from asset.
visual_sufficiency: PASS - Fresh dark bitumen patch visible, compacted, edge sealed.
claim_evidence: PASS - All claims supported by visible features.
provenance: PASS - Camera identity present (Pixel Pixel 8); no editing software recorded.
duplication: PASS - No near-duplicate remarks in ward corpus.
```

All six links passed. The chain is sufficient. The complaint moves to `awaiting_citizen`, not `Resolved`. A passing chain makes the ticket closeable; it does not close it.

Confirm the state:

```powershell
(curl.exe -s http://localhost:8000/api/complaints/WRD-1071 | ConvertFrom-Json).complaint | Select-Object status, sub_status
```

Expected:

```
status     : In Progress
sub_status : awaiting_citizen
```

Now try what an admin cannot do — attempt to jump the ticket straight to Resolved:

```powershell
curl.exe -s -X PATCH http://localhost:8000/api/complaints/WRD-1071/status `
  -H "Content-Type: application/json" `
  -d '{"actor_id":"ADM-01","actor_type":"admin","action":"accept"}'
```

Expected: HTTP 409 with `code: "FORBIDDEN"`. `accept` belongs to the citizen actor, not to admin or officer. The state machine enforces this structurally. There is no admin transition that produces `Resolved`.

---

## Act 5 — The citizen accepts

What we are doing. The citizen reviews the forensics report and accepts the closure.

```powershell
$honestAttemptId = $honest.attempt_id

$accept = curl.exe -s -X POST http://localhost:8000/api/closure-attempts/$honestAttemptId/decision `
  -H "Content-Type: application/json" `
  -d '{"actor_id":"CIT-201","decision":"accept"}' `
  | ConvertFrom-Json

$accept | Select-Object decision_id, decision, status, sub_status, replayed | Format-List
```

Expected:

```
decision_id : DEC-0009
decision    : accept
status      : Resolved
sub_status  : citizen_accepted
replayed    : False
```

This is the first time in the demo the complaint is `Resolved`. That state is reachable only through citizen acceptance (guarded by `chain_sufficient` and the quorum check) or through a logged reviewer override. The guard was satisfied: the chain passed and the quorum of nearby reporters was met.

---

## Act 6 — Reopen the complaint

What we are doing. The citizen reports that the patch broke up again within two weeks. The complaint is reopened, which bumps the asset's reopen count and appends a reopen event to the passport.

```powershell
$reopen = curl.exe -s -X POST http://localhost:8000/api/complaints/WRD-1071/reopen `
  -F "actor_id=CIT-201" `
  -F "reason=The patch broke up again within two weeks." `
  | ConvertFrom-Json

$reopen | Select-Object complaint_id, status, sub_status, reopen_count | Format-List
```

Expected:

```
complaint_id : WRD-1071
status       : In Progress
sub_status   : reopened
reopen_count : 1
```

The reopen loop is part of the design. `Resolved` is not terminal. Within `CIVIC_REOPEN_WINDOW_DAYS` (default 30), the citizen can report that the fix did not hold. Each reopen appends to the asset passport and increments the asset's history risk. The next complaint about this asset will be escalated sooner because of it.

Try to reopen twice — the second fails:

```powershell
curl.exe -s -X POST http://localhost:8000/api/complaints/WRD-1071/reopen `
  -F "actor_id=CIT-201" `
  -F "reason=Again." `
  | ConvertFrom-Json | Select-Object detail, code
```

Expected: HTTP 409 with `code: "CONFLICT"`. Only a resolved complaint can be reopened. After the first reopen, the complaint is no longer resolved.

---

## Act 7 — The passport and the hash chain

What we are doing. Look at the permanent record of the asset. Every complaint, every closure attempt, every forensic report, every citizen decision, and every reopen is appended to the asset's hash-chained timeline.

Step 1 — fetch the passport.

```powershell
$passport = curl.exe -s http://localhost:8000/api/assets/AST-0042/passport | ConvertFrom-Json

$passport.chain_verification | Select-Object valid, events_checked, broken_seq, head_matches | Format-List
```

Expected:

```
valid          : True
events_checked : 49
broken_seq     : (empty)
head_matches   : True
```

`events_checked` includes the seeded history plus the events from this demo. The exact count depends on how many events the seed wrote and how many acts you ran.

Step 2 — show the tail of the timeline, which is the part this demo wrote.

```powershell
$passport.timeline | Select-Object -Last 12 | ForEach-Object { "$($_.seq): $($_.event_type) by $($_.actor_type)/$($_.actor_id)" }
```

Expected shape:

```
38: complaint_reported by citizen/CIT-201
39: triage_completed by system/
40: priority_escalated by system/
41: complaint_assigned by admin/ADM-01
42: work_started by officer/OFF-117
43: closure_attempt_submitted by officer/OFF-117
44: forensic_report_issued by system/
45: citizen_rejected by citizen/CIT-201
46: closure_attempt_submitted by officer/OFF-117
47: forensic_report_issued by system/
48: citizen_accepted by citizen/CIT-201
49: reopened by citizen/CIT-201
```

Step 3 — verify the chain independently.

```powershell
curl.exe -s http://localhost:8000/api/assets/AST-0042/verify-chain | ConvertFrom-Json | Format-List
```

Expected:

```
asset_id       : AST-0042
valid          : True
events_checked : 49
broken_seq     : (empty)
reason         : (empty)
head_matches   : True
```

The chain is recomputed from the stored event fields, not read from a cache. If any event were modified, deleted, reordered, backdated, or had its actor relabelled, `verify-chain` would report `valid: false` and name the `broken_seq`.

Step 4 — optional: prove that tampering is detected. Modify one event directly in the database, bypassing every application code path.

```powershell
python -c "import sqlite3; c=sqlite3.connect('backend/civicresolve.db'); c.execute('UPDATE events SET payload = ? WHERE asset_id = ? AND seq = ?', ('{\"x\":1}', 'AST-0042', 39)); c.commit(); c.close()"
curl.exe -s http://localhost:8000/api/assets/AST-0042/verify-chain | ConvertFrom-Json | Format-List
```

Expected:

```
valid       : False
broken_seq  : 39
reason      : event_content_modified
```

Any modification changes the event hash, which breaks the next event's `prev_hash` link. The chain names the exact broken sequence.

Reset after to restore the demo state:

```powershell
curl.exe -s -X POST http://localhost:8000/api/demo/reset
```

---

## What you just demonstrated

Seven properties, each visible in the responses:

1. **Triage is automatic.** The intake call produced category, urgency, public impact, department, a defect claim, and an evidence standard, in one structured-output call. The priority engine then escalated the band because the asset's history crossed the thresholds.

2. **The evidentiary standard is fixed at intake.** The `defect_claim` and `evidence_required_for_closure` fields were written to the asset before any department touched the complaint. They cannot be lowered at closure time.

3. **A fake closure is blocked with specifics.** Four failed links, one deficient link, five deficiencies, each with a remedy. The department knows what to fix. Nothing is a generic rejection.

4. **The model does not decide closure.** Every verdict was produced by code in `app/forensics/` or `app/domain/policy.py`. The Gemini model was consulted for two links and never for the decision.

5. **Resolved is reachable only through the protocol.** The admin actor was refused when it tried to `accept`. The citizen's `accept` produced `Resolved`. A reviewer with a logged justification is the only other path.

6. **The state survives a reopen.** `Resolved` is not terminal. The complaint can be reopened within the window. Each reopen appends to the passport and increments the asset's history risk.

7. **The record is tamper-evident.** The hash chain was valid on every check. When an event was modified out-of-band, `verify-chain` reported the exact broken sequence and the failure mode.

---

## Appendix A — See triage happen live

The walkthrough above uses the seeded WRD-1071 because it is 180 minutes old. The temporal link requires a complaint to be at least `min_repair_minutes` old before a closure can pass. To watch the intake Gemini call run in real time, file a fresh complaint:

```powershell
$new = curl.exe -s -X POST http://localhost:8000/api/complaints `
  -F "title=Pothole in left wheel path near school gate" `
  -F "description=Two scooter riders almost fell this morning. Active injury risk." `
  -F "lat=28.45952" `
  -F "lng=77.02663" `
  -F "reporter_id=CIT-201" `
  -F "ward=WARD-12" `
  -F "category_hint=pothole" | ConvertFrom-Json

$new | Select-Object complaint_id, category, urgency, priority_score, department | Format-List
```

Expected shape:

```
complaint_id   : WRD-1072
category       : pothole
urgency        : P1
priority_score : 79.9
department     : roads_maintenance
```

The new complaint gets the next ID (`WRD-1072`). It attaches to the same asset (AST-0042) because the location is within 50 meters of the asset centroid. Its priority score matches the seeded complaint because the same history risk applies. Its evidence standard is generated fresh by the triage call.

A note: this new complaint cannot be closed with a passing chain immediately. The temporal link requires `captured_at - complaint.created_at >= min_repair_minutes` (120 for a pothole). A freshly-filed complaint is seconds old, so no closure submitted right now will pass. That is why the walkthrough closes the seeded WRD-1071 — same complaint type, same asset, already old enough.

Reset after Appendix A to restore the demo state.

---

## Appendix B — How the demo evidence endpoint works

The `/api/demo/evidence/{kind}` endpoint generates a fresh image with fresh metadata at request time and returns it as a downloadable JPEG. This is what makes the demo repeatable. The static files in `backend/assets/seed/` are stamped at seed time and would fail the temporal link against the seeded complaint.

Kinds supported:

- `fake_after` — wide street view, no EXIF at all
- `honest_after` — close-up of a fresh bitumen patch, EXIF stamped with GPS at (28.45954, 77.02657), camera Pixel 8, capture time at request time
- `before` — close-up of the unrepaired pothole, EXIF stamped with the seeded complaint's `created_at`
- `prior_reuse` — wide street view of an unrepaired road, used as the six historical closure photos

For `before`, the endpoint uses the seeded complaint's `created_at` as the capture time so a before photograph is honestly before. For `honest_after`, the capture time is `datetime.now(UTC)` at request time. That "captured on demand" property is what makes the temporal link pass for the seeded complaint.

The endpoints are defined in `app/modules/demo/router.py`. They are disabled in production by the `_guard` check against `demo_reset_enabled`.