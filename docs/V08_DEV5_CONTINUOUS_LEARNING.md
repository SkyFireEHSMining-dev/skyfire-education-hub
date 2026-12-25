# v0.8 dev.5 — Continuous learning (local development)

## Purpose
A single private Learning Hub for announcements, podcasts, short video, printable handouts, links and low-stakes practice. It complements required courses without conflating participation with independent assessment, competence, certification, or work authorization. Learners can save and revisit items. Recommendations are transparent (review due, acknowledgement requested, related assigned course, saved item), not an AI profiling system.

## Research translated into design
- [IES: Organizing Instruction and Study to Improve Student Learning](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/20072004.pdf): retrieval and distributed practice inform optional repeatable questions, explanatory feedback and review reminders. The two- and seven-day suggested review intervals are SkyFire product defaults, not prescribed intervals or validated adaptive scheduling.
- [W3C: Transcripts](https://www.w3.org/WAI/media/av/transcripts/) and [WCAG prerecorded captions](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html): transcript required for audio/video, timed WebVTT for video. Use accessible visual context, review caption accuracy and offer equivalent formats. Requiring fields does not ensure accessibility or WCAG conformance.
- [Docebo: creating and managing channels](https://help.docebo.com/hc/en-us/articles/360020124219-Creating-and-managing-channels): an example of organizing informal resources; SkyFire uses one scoped hub with filters rather than many destinations. No external runtime dependency or design copy.
- [OWASP: File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html): restrict types, filenames, sizes, access and storage. Local implementation adds bounded media, header checks, hashes, no executable uploads, and authenticated delivery; actual malware scanning, robust content decoding and operational controls are prerequisites for real uploads.

## Try the flow
1. Sign in as instructor or training administrator; go to Learning Hub, choose an item type and Create. Supply original or authorized content, attribution, topic and audience. Save. Audio/video require a private uploaded file; add accurate transcript and captions.
2. Administrator reviews the draft and publishes. Published content is immutable; archive superseded items with a reason and publish a new item. Learners never see draft or archived items.
3. Learner sees published items applicable to their site/job/department/worker relationship; opens a relevant item, saves or marks reviewed, acknowledges only when prompted, or attempts optional practice.
4. Staff see only audience-scoped acknowledgement status, not personal practice mistakes or saved lists. Practice returns explanatory feedback and a review date to the learner.
5. Publish an all-worker reference; in Courses → select course → Course details & sources → Reuse site reference, copy the link and attach it in Lesson properties. Course versions retain the copied attribution/link; they do not silently update when a reference changes.

## Architecture and security boundaries
Schema 5 adds posts, media blobs, personal engagement and practice attempts. Existing training, assignments, published versions, credentials and integration contracts remain separate and unchanged. Draft writes use expected revisions. Changes and acknowledgements are recorded as audit events; practice and bookmarks are private to the learner. Media access rechecks site and audience, supports range requests, and uses no-store. No third-party media playback/hosting is necessary for private uploads. HTTPS external references are user-clicked links, not fetched by SkyFire; external availability or confidentiality after following links cannot be guaranteed.

Fictional localhost development: max 8 MiB per file, 64 MiB per site including archived media, MP3/WAV/MP4 only, signed-in delivery and transcript/caption requirement. Header checks do not establish media safety, rights, accessibility or accuracy. No capture/generation/transcoding, download DRM, background notification scheduler, RSS feed, offline mobile sync, or real media pipeline. Archives are not a production retention policy. Published practice does not count toward training scores or records. Related course is navigational only. Acknowledgement is not attendance or competency. Reusable reference library copies public HTTPS links and metadata, not restricted documents or media; only all-worker published references are eligible.

## Acceptance checks
Automated API tests cover publication and authorization, audience scope, archived access, immutable published content, private practice/save/review, site-wide reuse, source URL validation, media validation, private range and caption delivery, no training credit, and regression of prior workflows. Browser smoke extends existing workflow with desktop practice authoring/publication, learner incorrect-answer feedback and saved filter. See exact CI result on the draft PR. The demo is not a production LMS, and no real records or uploads should be used until security, identity, content, privacy, retention, backup/restore and regulatory approval gates pass.

## Next
Improve objective-linked learning, assessment and field evidence, then portable credential import/export and integration reconciliation. Validate with representative users before expanding features into real mine workflows. Do not equate optional engagement with safety outcomes.
