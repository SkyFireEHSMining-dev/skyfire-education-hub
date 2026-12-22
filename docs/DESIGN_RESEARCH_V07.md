# SkyFire Education v0.7 — workflow and instructional design research
December 22, 2026 • Development demonstration

## Evidence and applicability
Reviewed official public help articles, walkthroughs and documented visual examples; not authenticated instructor accounts. The intent is to adapt interaction patterns to SkyFire's original design, not reproduce proprietary interfaces. Lynx familiarity is a product direction; the current implementation is a compact SkyFire-native block editor, not a verified replication of Lynx's form builder.

| Reference | What works | SkyFire design response |
| --- | --- | --- |
| [Nearpod lesson builder](https://nearpod.com/blog/tips-tricks-to-create-your-own-nearpod-lesson/) | Start from a lesson library, add content and activities, edit slides and metadata. | Course catalog first, storyboard with direct page entry, focused editor, content/activity palette. |
| [Nearpod editing](https://nearpod.com/blog/6-ways-you-can-edit-your-nearpod-lesson/) | Reorder slides, adapt activities, reuse content, live and self-paced experience. | Retain drag/reorder blocks and pages, reusable course drafts, simple preview navigation. Formal live classroom delivery remains future work. |
| [Nearpod differentiation and reports](https://nearpod.com/blog/using-nearpod-support-differentiated-instruction/) | Instructor sees responses and can switch perspectives; reports support individual feedback. | In-context learner preview with explicit return, per-question evidence, separate coaching. |
| [Edpuzzle editing](https://support.edpuzzle.com/hc/en-us/articles/360007501731-I-found-a-video-now-what) | Video-focused editing, cuts, questions, notes and narration. | First timed checkpoint editor, start/end playback range, existing drag/reorder video blocks. True video editing/rendering, more than one checkpoint per clip, voiceover editor remain future work. |
| [Edpuzzle assignment changes](https://support.edpuzzle.com/hc/en-us/articles/360007501911-How-do-I-edit-a-video-lesson-I-ve-already-assigned) | Changes to already-assigned content are restricted. | Preserve immutable published versions, historical cycles and evidence; use new version for revised content. |
| [Edpuzzle progress and grading](https://support.edpuzzle.com/hc/en-us/articles/360007261192-How-do-I-view-students-progress-and-grade-questions) | From cohort assignment to individual answers and ungraded questions; score distinct from video completion. | People & Training, matrix, individual responses. Future: course-level item response aggregation and dedicated marking queue. |
| [Khan Academy response and completion reports](https://support.khanacademy.org/hc/en-us/articles/115000780012-How-do-I-use-the-Responses-and-Completion-Reports) | Per-question correct/incorrect, first and best scores, misconceptions; exposure distinct from skill. | Record every newly submitted formative answer with keyed answer, timestamp, outcome and hints. Never reconstruct unrecorded prior selections. |
| [Khan Academy Reimagined reporting](https://support.khanacademy.org/hc/en-us/articles/38554738905997-What-teacher-reports-are-available-on-Khan-Academy-Reimagined) | Assignment overview, responses, skill and activity reports with direct drill-in. | One staff navigation destination, distinct internal tabs and evidence drill-down; no duplicate roster and assessment pages. |
| [H5P Interactive Video](https://h5p.org/interactive-video) | Timed questions, optional pausing, bookmarks, adaptive journeys. | Basic browser-native timed checkpoint and accessible explicit opening alternative; richer events, branching and interoperability to explore. |
| [NN/g usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) / [Complex applications](https://www.nngroup.com/articles/usability-heuristics-complex-applications/) | System status, visible controls, recognition, user control, minimalist presentation. | Explicit all-lessons button, finish returns to outline, progress semantics, compact spacing, collapsible navigation, main role controls separated from learner selection. |
| [NN/g breadcrumbs](https://www.nngroup.com/articles/breadcrumbs/) | Breadcrumbs reflect hierarchy and help orient users. | Breadcrumbs supplement rather than substitute for a direct course-return action. |

## Instructional principles
- Objective-driven teaching and immediate guided practice, independent assessment separate.
- Adult scenarios with realistic distractors and meaningful feedback. Matching should make the intended relationship clear; explain partial mismatches.
- Distinguish participation, demonstrated understanding, verified field competency and formal qualification.
- Preserve version integrity; no retroactive assessment rewriting.
- Add accessible captions and transcripts to video; favour short segments, instructor-curated and reviewed content.
- Existing SkyFire TG-001 technical guidance collection was located in the private Drive; detailed source synthesis and qualified review remain planned, not asserted complete.
- Compact navigation alone does not make a product intuitive: validate each end-to-end workflow without prescribing clicks.

## Known limits
This is a static browser-local demo. Preview state is isolated in memory; identity is simulated. Timed checkpoints implement segment playback, not an encoded video file. No verified external instructional footage added. Existing sample media remains an illustrative clip. Historical selected wrong answers not retained by v0.6 cannot be invented. Full objective mastery scoring, aggregate reports, professional video editing, durable learner accounts, permissions, storage, offline synchronization, and compliance authorization remain outside this release.
