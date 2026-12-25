# SkyFire Education v0.8 — approved direction and increment 1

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

## Subsequent v0.8 increments
1. Verify automated checks and review the actual local interface, then fix the findings.
2. Migrate the v0.7 original builder and full Powered Haulage course into a governed, server-backed editable and versioned course model; no loss of historical evidence. Develop original vetted course content, output alternatives and objective-engine improvements.
3. Expand roster/site administration (multi-site membership, job/effective-date history and controlled requirement changes), non-digital evidence capture and configurable record review, contractor/import intake and renewal queues.
4. Add validated export/import and actual integration adapters only upon documented authorization and agreement. Preserve independent operation and operational status distinctions.
5. Validate usability with representative learners, instructors and supervisors before advancing to the first real-data pilot gate.

This increment does not deliver the entire v0.8 milestone. The established six-stage learning model (Learn, Interact, Practice/Apply, Assess, Mastery, Coach/Mentor), creative valid alternatives, podcasts, print routes, attendance, toolbox talks and portable learning portfolios remain requirements for the broader product.
