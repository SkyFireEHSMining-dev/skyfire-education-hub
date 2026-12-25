# SkyFire Education v0.8 — Operational Foundation (dev.1)

**Fictional local development only.** This is the first vertical workflow increment, not a release candidate or replacement for the v0.7 Learning Lab. It is intentionally separated from the static GitHub Pages demo. Do not enter real employee, confidential, or official training information, expose this server beyond loopback, or use its outputs to authorize any work.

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

## What this increment is intended to exercise
- Separate, persistent scoped people, requirement rules, assignment cycles, immutable course-version snapshots, practice attempts, independent assessment, practical evaluation and reviewed record data.
- Assignment, evaluator and approval permission toggles for site staff. The supervisor's crew boundary stays in force. Administration is site-scoped in this increment.
- Append-only application audit events and explicit record revocation; no destructive deletion of learning history.
- A minimum-data versioned outbox and local receiving projection. All external services are disabled. No real Intelligence or Lynx endpoint is called, no live email, no admission or authorization.
- Local export of allowed record summaries, not a credential import or verified regulatory record.
- Read-only printing of a plainly marked fictional record, not MSHA Form 5000-23 or any OSHA credential.
- Backup script (stop server, run `npm run backup`, optionally provide destination path). It produces an independent SQLite copy, checksum and integrity check. Restore testing and production retention remain gates.

## Deliberate limits
The course here is a short three-objective illustrative slice sourced from the already shipped original v0.7 content. The full nine-lesson course, authoring builder, alternate media, resource library and broader learning philosophy remain in v0.7 and are not yet migrated into the server-backed application. Do not present the exercise as sufficient mine training. Existing public example content/answers and fixed local accounts are not suitable as protected production exam content.

Role and site-specific demo access is enforced on the local server. This is not hardened production authentication or access control: no production identity provisioning/MFA, enterprise SSO, TLS, account recovery, formal retention, multi-site memberships, offline synchronization, production security review, license audit, or verified regulatory certification. There is no automatic external credential acceptance, renewal scheduler or email. Expiry derives from the fictional policy's date, and a new eligible cycle may be assigned manually. Multiple separate requirement rules can be configured; editing/retiring those rules, course authoring, actual credential verification, provider adapters and protected uploads are later increments.

The architecture, API contracts and acceptance checks are specified under `docs/` in the parent repository. See the PR for actual test outcomes. Browser/mobile and accessibility review remain necessary, and security/compliance validation must precede any real pilot records.
