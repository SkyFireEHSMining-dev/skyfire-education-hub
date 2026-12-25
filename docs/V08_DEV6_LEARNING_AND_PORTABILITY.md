# SkyFire Education v0.8 dev.6 — learning evidence and portability

Development checkpoint, fictional records only. No public Pages deployment, live integration, or real-data authorization. This is the proposed end of feature expansion before controlled workflow acceptance, not production release.

## Changes
- Objective-level evidence: distinguish page participation, practice (including attempts and latest correctness), explicitly mapped independent assessment, and separately reviewed practical field evidence. A course without explicit mapping reports unmapped independent responses. No universal mastery score is inferred. Course/version and individual cycle remain pinned.
- Targeted optional rehearsal of existing practice questions, even after completion, with suggested review dates (14 days after incorrect and 30 after correct; configurable learning science and independent retest design are future work). Review does not change formal results, certificates or requirements.
- Instruction insights in People & Training: course/version scoped, first responses per cycle, retries, response distributions and objective review indicators. Do not treat small samples as proof of teaching effectiveness or individual rankings. Instructor/admin only; supervisor sees operational status, not private formative detail.
- Coaching & mentorship: scoped plan, designated mentor, learner, goal, follow-up, optional course/objective link, notes and staff closure. Mentor sees the plan only, not protected formal responses. Coaching is not practical qualification.
- Feedback: learner can send page/course-linked or general feedback, and return to the course. A scoped educator can respond and resolve. No screenshots yet.
- Printable current lesson: learner-facing handout, prompts, linked references and media-alternative notice; no answer key or credit. Not a certified substitute for digital/field delivery.
- Native video checkpoint: link a following activity to the existing short local clip, choose 1–4 seconds, pause when the cue is reached and offer an accessible activity independently of playback. A checkpoint is not evidence of watching. Full video upload/trim/rearrange/captions authoring in course builder is not included (Learning Hub has separately governed local media).
- Portable fictional JSON package: same-name validation, preview, explicit confirmation, duplicate suppression, revoked claims excluded, accepted original claim provenance retained on re-export. Imported claims are always unverified until separately reviewed. No automatic equivalence against a local requirement, no automatic local certificate, no work authorization. This format is not a signed credential or a full transfer of former employer's personnel file. Review must verify identity and issuer; no confidential notes or media exported.
- Additive schema 6, local Node/SQLite architecture; no runtime hosted provider introduced. Existing version history and integration payload remain unchanged.

## Research and rationale
Public documentation studied as design references, not copied UI, proof of vendor performance, or a claim of regulatory compliance.
- [Khan Academy course and unit mastery](https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery): distinguish skill progress and practice opportunities; SkyFire uses observable evidence without inventing a mastery estimate.
- [IES practice guide: organizing instruction and study](https://ies.ed.gov/ncee/WWC/PracticeGuide/1/Published): space practice and use retrieval, not repeated exposure alone. The particular 14/30-day schedule is a demo design choice, not a research-prescribed interval or regulatory requirement.
- [Edpuzzle progress and grade review](https://support.edpuzzle.com/hc/en-us/articles/360007261192-How-do-I-view-students-progress-and-grade-questions): question-level evidence motivates instructor review and first response analysis.
- [Edpuzzle questions in videos](https://support.edpuzzle.com/hc/en-us/articles/360009934152-How-do-I-add-questions-to-my-video): use time-linked learning checks while keeping the learner controls clear.
- [NIOSH mine training coaching resource](https://www.cdc.gov/niosh/docs/mining/works/coversheet698.html): coaching as a deliberate follow-up practice, separate from evidence of qualification.
- [1EdTech Open Badges](https://www.1edtech.org/standards/open-badges): portability, provenance and verification are distinct. SkyFire's local JSON is intentionally not an implementation of the standard, signed badge, or issuer-validation mechanism.

## Acceptance handoff
Use a separate loopback instance with fictional users, not the old Pages demo. The tester should receive minimal prompts, observe navigation, log confusion, and batch fixes rather than modify mid-test.
1. Learner: complete assigned learning with a wrong response, finish independent assessment, find objective evidence, rehearse, print, send feedback, return to their exact workflow; explore optional hub learning and portfolio export/import.
2. Educator/admin: create/edit a course, directly preview a page, include an explicitly mapped item and timed checkpoint, publish, assign, inspect evidence by question/version, respond to feedback, arrange coaching and practical review, and approve only eligible fictional records.
3. Supervisor/site admin: find crew readiness and certificate, review attendance and external credentials, maintain scope, inspect integration simulation offline/online and run export/backup verification. Verify no formative mistakes, attendance, external claim or practice rehearsal silently marks someone ready.

## Before real deployment
No actual workers or records until production identity, authorization, secure hosting/uploads, retention, access audit, backup restore, external interface verification, source and subject-matter review, statutory record/certification procedures, accessibility and usability are accepted. The full richer educational vision remains: alternate safe reasoning with human-scored independent rubrics, retention assessment with equivalent unseen items, verified credentials and equivalence mapping, genuinely equivalent accessible delivery, media assets and timeline, richer offline/low-bandwidth support. Do not keep adding speculative features before the controlled usability sprint; prioritize observed problems.
