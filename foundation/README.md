# SkyFire Education v0.8 — Operational Foundation (dev.6)

**Fictional local development only.** This is the sixth vertical workflow increment, not a production release candidate or replacement for the v0.7 Learning Lab. It is intentionally separated from the static GitHub Pages demo. Do not enter real employee, confidential, or official training information, expose this server beyond loopback, or use its outputs to authorize any work.

## Run
From a private checkout of this development branch with Node.js 24 LTS:
```sh
cd foundation
npm run check
npm test
npm start
```
Open http://127.0.0.1:8081 on the same computer. No package installation or runtime network service is required. The built-in SQLite database is created in `foundation/data/education.sqlite`; the directory is ignored by Git. Use `SKYFIRE_EDU_DB` to select another local test database and `PORT` to set a loopback port. Node 24 matches the current Intelligence local baseline. For optional browser verification on a developer machine with Chrome and ChromeDriver installed, run `node test/browser-smoke.mjs`; CI attempts this separately using loopback only. The public repository and GitHub Pages site still contain the older fictional course; no production credentials should ever be committed.

## Pressure test
1. Sign in as the **Training Administrator** and open People & Training. Assign the seeded mobile equipment awareness requirement to Jordan. You can also apply the required rule to matching site workers from Settings. A duplicate assignment preserves the open/current cycle.
2. Sign out and sign in as **Jordan**. Open the assignment, work through the three example objectives, try an incorrect response, and submit the independent assessment. A critical error blocks passage even at the configured percentage.
3. Sign in as **Instructor** and review Jordan's response history. Record a fictional practical evaluation. Incomplete criteria remain pending.
4. Sign in as **Training Administrator** and approve a fictional record. Then inspect Training Records and Integration Lab. Test an unavailable sync, simulated delivery, record revocation, stale receiving view and reconciliation.
5. Sign in as **Supervisor**: only your fictional crew appears; individual formative answers are restricted. Sign in with the Granite or Other company administrator to confirm organizational and site scoping. Sign in again as Jordan to inspect the record and permitted summary export.

The initial accounts on the login screen use a public, fixed fictional password. New fictitious learners can be created with a generated local password. These accounts are strictly for a loopback demonstration, not a real identity system.

## Learning activity & readiness (dev.3)
1. Sign in as Instructor or Admin → **Learning Activity → Sessions**. Schedule classroom instruction or a toolbox talk, choose the roster, open attendance. The sign-in station is at http://127.0.0.1:8081/?checkin=1 (use a separate signed-out local browser profile). Jordan can sign in, check in to an invited open session, then is signed out automatically. The instructor confirms actual full/partial/absent attendance and actual session minutes before finalizing. Administrators can correct finalized marks with an audit reason.
2. **Field learning**: record a coaching/observation entry for a scoped learner, optionally associate an assignment and attach a fictional small file. Observation is not formal evaluation.
3. **Credentials**: submit external credential evidence as learner or scoped staff, then review with delegated record approval permission. Review and revocation remain separate from regulated certification, requirement equivalency or authorization. Learner can export a limited credential summary; no notes or attachments in that export.
4. **Readiness**: inspect required training status and next action per person. Start an early refresher cycle within the 30-day demo horizon without invalidating the earlier record.

Only PDF/PNG/JPEG fictional attachments up to 1 MiB; download-only. Basic file signatures, hashes and authorization checks are not malware scanning or production security. Check-in station remains loopback-only, so a real mine iPad cannot connect remotely yet. See [research and release notes](../docs/V08_DEV3_RESEARCH_AND_RELEASE.md).

## Full course and native builder (dev.2)
- **Administrator or Instructor → Courses**: open or duplicate Powered Haulage Safety. Select a page in the storyboard, insert a block, edit properties, drag to reorder or use the move buttons, preview any selected page, save a draft. Administrator publishes a validated draft. Instructors can author; administrators approve publication by default in this increment.
- **Learner → Course Library**: enroll in the fictional nine-lesson elective without an administrator assignment. Return to your assigned course at any time. Completing a page requires its practice responses and reflection, if present. Completion reflects page participation, not reading time or competence. An independent assessment selects the next of three forms on retry; the configured threshold and every critical item must be satisfied.
- **Instructor → People & Training → Review**: inspect wrong and correct choices, explanations and reflection evidence. Assessments, practical evaluation and approval retain the existing safety boundaries.
- Published versions are immutable and scoped to organization/site. Assignment snapshots pin the course version; new eligible assignments use the latest publication. Concurrent draft edits are rejected if the draft revision or published base version changed.
- The course uses the existing checked-in v0.7 original content and media: nine lessons, 74 native pages, 30 independent items in three forms, seven practical criteria, linked sources, and accessible labeled image-feature choices. The seed converter evaluates only checked-in trusted course source during initial local database seeding. No author-supplied code is executed.
- Advanced authoring is desktop-oriented. Blocks, options, source attachments, lesson/page metadata, forms and criteria are editable. Course-local source reuse, local video playback/captions and direct-page preview are available; a cross-course source library and video timeline editing are not yet implemented.

## What this increment is intended to exercise
- Separate, persistent scoped people, requirement rules, assignment cycles, immutable course-version snapshots, practice attempts, independent assessment, practical evaluation and reviewed record data.
- Assignment, evaluator and approval permission toggles for site staff. The supervisor's crew boundary stays in force. Administration is site-scoped in this increment.
- Append-only application audit events and explicit record revocation; no destructive deletion of learning history.
- A minimum-data versioned outbox and local receiving projection. All external services are disabled. No real Intelligence or Lynx endpoint is called, no live email, no admission or authorization.
- Local export of allowed record summaries, not a verified regulatory record; see dev.6 claim import.
- Read-only printing of a plainly marked fictional record, not MSHA Form 5000-23 or any OSHA credential.
- Backup script (stop server, run `npm run backup`, optionally provide destination path). It produces an independent SQLite copy, checksum and integrity check. Restore testing and production retention remain gates.

## Deliberate limits
The original three-objective foundation exercise remains available and unchanged; the full migrated original course is seeded as a separate elective. Educational material, scenario accuracy, source currencies and mine-specific applicability have not been independently revalidated in this increment. The migrated exercise is not sufficient mine training. Existing public example content/answers and fixed local accounts are not suitable as protected production exam content. The builder is transparent, guided by native structured blocks rather than a freeform canvas; advanced media upload, interactive video timeline, alternative delivery, objective-level mastery analytics, and shared reusable resources remain later work.

Role and site-specific demo access is enforced on the local server. This is not hardened production authentication or access control: no production identity provisioning/MFA, enterprise SSO, TLS, account recovery, formal retention, multi-site memberships, offline synchronization, production security review, license audit, or verified regulatory certification. There is no automatic external credential acceptance, renewal scheduler or email. Expiry derives from the fictional policy's date, and a new eligible cycle may be assigned manually. Multiple separate requirement rules can be configured; editing/retiring those rules, formal credential equivalency verification, provider adapters and production-protected uploads are later increments.

The architecture, API contracts and acceptance checks are specified under `docs/` in the parent repository. See the PR for actual test outcomes. Browser/mobile and accessibility review remain necessary, and security/compliance validation must precede any real pilot records.

### v0.8 dev.4 — training requirement management

Settings now provides site-scoped rules for job, department and worker relationship, optional first-time assignment on onboarding or newly applicable profile changes, and adjustable 0–90 day refresher planning. Review the server-generated list before bulk applying; stale plans cannot be committed. Rule retirement retains existing assignments and records; optional courses remain opt-in. Renewals may start early without overwriting current records and their due date is capped at the previous record's expiry. No scheduled or background renewal job, legal compliance certification, or new integration transport. See [design/research notes](../docs/V08_DEV4_REQUIREMENTS.md).

### v0.8 dev.5 — continuous learning
Learning Hub is a single optional learning workspace for private announcements, podcasts, video, handouts, references and practice. Instructor drafts, administrator reviews/publishes; learner-specific saves, practice and review reminders are private. Scoped acknowledgements are separate from training credit. Authenticated media (8 MiB/file, 64 MiB/site) requires transcripts and video captions; only published all-worker references can be copied into course sources. No external playback service or integration is required. See [research, scope and checks](../docs/V08_DEV5_CONTINUOUS_LEARNING.md). All data remains fictional; basic upload validation is not production security.

### v0.8 dev.6 — evidence, feedback, coaching and portability

Learning Pathway and each course show separate objective evidence, optional targeted practice review and suggested retrieval dates. Educators can inspect question and objective trends in People & Training. Learning Activity includes mentorship and learner feedback; the learner has a direct return from lesson feedback and a current-lesson printable view. The builder supports explicit assessment-to-objective mappings and pause-time questions for the existing local clip. My Learning Evidence → Credentials includes a preview-first fictional portfolio transfer (unverified claims only). See [design, limitations and acceptance handoff](../docs/V08_DEV6_LEARNING_AND_PORTABILITY.md). The dev.2/dev.3 limitations above describe those historical increments; later additions do not change the production security or compliance gates.
