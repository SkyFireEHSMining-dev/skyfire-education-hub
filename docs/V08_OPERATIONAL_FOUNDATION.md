# SkyFire Education v0.8 — approved direction and increments 1–3

## Decision
Original SkyFire-owned product and business logic; self-contained default runtime; explicit, optional integration. Do not adopt or rebrand another vendor's LMS. Established appropriately licensed foundational technology and standards are permitted, including database, HTTP, cryptographic libraries and operating infrastructure; do not invent cryptographic primitives. Software siblings must continue to operate independently. Development infrastructure is not a runtime dependency.

Use a **modular monolith** for the first local increment, consistent with SkyFire Intelligence's Node 24 / SQLite baseline. The public static v0.7 Learning Lab remains intact. No browser-local record is silently imported into a durable training record. The real pilot architecture is a separate decision gate; this local code is not a hardened deployment.

## Ownership and records
Education owns learning requirements, assignments, assessment and field evaluation evidence, reviewed credentials, training record status and version history. Intelligence may consume a minimum authorized qualification projection and request training follow-up, but it owns incident, hazard, corrective-action and operational records. Lynx is a possible independent authorized consumer/requester; its APIs, permission scope, mapping and commercial arrangements are not assumed. No live integration in this increment.

Model: organization → site → person and scoped staff privileges; requirement → version-pinned assignment cycle → practice evidence → independent assessment → practical evaluation (if required) → authorized review → training record → expiry/revocation and repeat cycle. Completion, attendance, assessment passage, observed competence, credential and work authorization remain separate. Assessment threshold plus all safety-critical criteria are required; formative practice is retained without translating errors into an employment judgment. Instructor review can see responses; supervisor receives only the appropriate crew-level summary and field evidence.

Training is optional by default when administrators create new requirements. Mandatory rules can be previewed/applied by the administrator to site/job matching people. Self-service setup matters more than feature density. The demonstration policy is configurable and not a statutory rule. Published course and assignment version snapshots are stable; new cycles do not rewrite prior attempts.

## Integration contract
See `foundation/contracts/training-record.v1.schema.json` and `docs/TRAINING_RECORD_INTEGRATION_V1.md`. Stable IDs and revisions permit consumers to deduplicate and reconstruct the most recent intended state. No sharing formative answers, private notes, documents, passwords or employee exports automatically. The simulated adapter is only a local projection, not the actual Intelligence database.

## Review gate
- Test the same fictional journey across individual logins and browser sessions.
- Verify permission restrictions and distinct tenant/same-tenant different-site requests.
- Verify a failed critical criterion, practical failure and approval gates, record revoke/reassignment, persistence across restart, simulator outage and replay.
- Complete browser/mobile and accessibility review; validate actual source material and content at the target site.
- Before real records: production identity and deployment, data ownership and records retention, backups and restore, accessibility, threat model, dependency/security review, qualified training-plan and certification review, and operator acceptance. A public GitHub Pages demo cannot supply this backend.
- For a real pilot, confirm corporate and mine regulatory obligations with authorized people; do not issue formal regulatory records from this development increment.

## Increment 2 — native course content and version integrity
The server now implements site-scoped course catalogs, optimistic draft revisions, immutable publications with digests, and version-pinned page-level learning. A distinct optional Powered Haulage Safety seed migrates original v0.7 instructional content; the dev.1 foundation slice remains stable. The draft editor exposes a storyboard, build menu and selected block properties, and supports direct page preview without changing identity. An administrator is the designated publication reviewer in dev.2; a later permission model should make authoring/publication scope configurable.
 
The schema 1→2 migration adds catalog, page completion, activity attempt and reflection tables without modifying historical snapshots. The expanded assessment rotates three original forms after unsuccessful attempts. Page completion and assessment are deliberately separate; practice is not proof of independent competence. The existing integration contract remains unchanged: only reviewed record summaries are projected, never author content or formative records. 

Known limitations: source references are course-local, not a reusable site resource register; attached existing media is local only, no uploads or timeline questions yet; image-feature activities use labeled choices rather than measured hotspot geometry; branching is represented by consecutive decision activities. Neither reading time, attendance, nor field authorization is inferred from page completion. Production identity, protected content, approved learning materials, upload security and backup/restore testing are still required before real use.

## Increment 3 — learning activity and readiness
Schema 3 adds site-scoped classroom/toolbox sessions and confirmed attendance, a personal sign-in station, field observations, reviewed external credential intake, bounded fictional file storage, a private personal credential summary and a required-training readiness view. Early refresher cycles preserve earlier still-valid records. None of these evidence categories silently issues a regulated credential or work authorization. The minimal record integration remains restricted to reviewed assignment records. See [dev.3 research and release](V08_DEV3_RESEARCH_AND_RELEASE.md).

## Subsequent v0.8 increments
1. Verify automated checks and review the actual local interface, then fix the findings.
2. **Implemented in dev.2 (local):** migrate original course content, native structured authoring and version integrity. Follow-up: vetted content, site resource reuse, alternate output and objective-engine improvements.
3. **Implemented dev.3 local subset:** non-digital evidence capture, attendance, credential intake/review, renewal view and early refresher. Follow-up: multi-site membership, job/effective-date history, controlled requirement changes, policy mapping, true contractor/import intake and notification scheduling.
4. Add validated export/import and actual integration adapters only upon documented authorization and agreement. Preserve independent operation and operational status distinctions.
5. Validate usability with representative learners, instructors and supervisors before advancing to the first real-data pilot gate.

This increment does not deliver the entire v0.8 milestone. The established six-stage learning model (Learn, Interact, Practice/Apply, Assess, Mastery, Coach/Mentor), creative valid alternatives, podcasts, print routes, attendance, toolbox talks and portable learning portfolios remain requirements for the broader product.

### dev.4 — configurable requirement rules
See [development notes](V08_DEV4_REQUIREMENTS.md). Schema 4 adds scoped job/department/relationship policy and first-cycle enrollment, reviewed bulk preview and configurable early refresher scheduling. Rule changes/retirement preserve historical evidence.

### dev.5 — continuous learning
See [research and release notes](V08_DEV5_CONTINUOUS_LEARNING.md). Schema 5 adds governed optional content, authenticated local media, private learner saves/practice/review, acknowledgement of announcements, and all-worker published reference reuse. This does not change formal record or integration rules.

### dev.6 — learning evidence, coaching and credential portability
See [research, scope and workflow acceptance handoff](V08_DEV6_LEARNING_AND_PORTABILITY.md). Schema 6 adds objective rehearsal, mentoring plans and notes, contextual learner feedback and unverified portable claims. Explicit independent-assessment mappings and local video checkpoints are opt-in author settings. All formal records still require separate evaluation and approval; external claims and voluntary learning are not automatic requirement credit. The next milestone is a fictional end-to-end usability and workflow acceptance sprint, not feature expansion or real-data rollout.
