# SkyFire Education v0.8.0-dev.2 — native course authoring & version history

24 December 2026 · Development branch only · Fictional data

## Added
- Site-scoped course list, create/duplicate, drafts, versioned publication and direct-page learner preview.
- Native structured content blocks: text, callout, local image, local captioned video, reveal, scored practice and reflection. Click to add, drag or use arrows to reorder, duplicate/remove blocks; editable lessons/pages, metadata, tags, course references, assessment forms and practical rubric.
- Original v0.7 full Powered Haulage Safety migrated: 9 lessons, 74 pages, 3 independent assessment forms (30 questions), 7 practical criteria, mixed question types, original references and local assets. Optional self-enrollment; administrator can select a published course in requirement creation.
- Server-side page completion, response history, critical criterion gate, form rotation, practical evidence and approved records; no learner exam answer keys in course payloads.
- Separate per-site draft/published catalog and optimistic version checks; assignment snapshots pin the original content.

## Preserved
- Original dev.1 foundation exercise, record issuance/revocation, site and crew scoping, minimum-data integration simulator, audit and backup.
- Existing public v0.7 demo. This branch does not deploy or replace it.
- Self-contained Node 24 + SQLite runtime; no externally hosted media or LMS dependencies.

## Verification scope
Automated tests cover the original lifecycle, full native course completion through record issuance, preservation of historical snapshots after publication, learner/staff access, scoped publication, concurrent stale writes, assessment form rotation, practical gate, restart and schema migration. Browser smoke tests are included for native course authoring and local video; check the PR workflow for actual execution results.

## Explicit limitations
This is a local demo, not a production pilot or regulatory training approval. The public source repository contains example answer keys; never enter real employee information. Admin approval for publication is a prototype default; later use configurable delegated publishing authority. No freeform layout, secure upload, interactive video timeline, global reusable library, actual credential import, podcasts/print delivery, offline sync, or live external integration. Course content/links and site training requirements still require qualified review. Formative evidence is not work authorization.
