# SkyFire Education — Learning Lab v0.7

**Development demonstration only.** The main GitHub Pages entry presents the v0.7 Learning Lab, updated directly at the existing stakeholder demonstration URL. All example workers and training records are fictional.

## Demonstrate
1. Open the site and take the Powered Haulage Safety course as a learner.
2. Switch the demo role to Instructor and open Courses. Open a course, select a storyboard page, create or duplicate a course, add or rearrange pages and interactive blocks, attach references, preview, and publish a demonstration version.
3. Assign the course to a fictional learner, switch to that learner, complete the activity, and inspect the training record.

The nine-lesson reference course (including an objective-based edition), its independent assessment banks, and field/retention workflows are retained alongside a separate editable version. The new visual builder supports content and activity blocks, local or linked media, resource reuse, learner preview, version-pinned assignments and scored records.

## Run locally
No dependencies or build step are required. From the repository root run `python -m http.server 8000` and open `http://localhost:8000/`.

- `index.html` and `learning-lab/`: current demonstration.
- `legacy-v01.html`, `src/`, and the older standalone demonstration: preserved v0.1 for comparison and access to its separate browser-local state.
- Existing Home Screen icons and web manifest remain unchanged.

## Boundaries
Do not enter real personnel or company-confidential data, use the demo for official training records, or treat quiz results as regulatory certification, practical competency, or equipment authorization. Roles are simulated. State is stored locally in each browser; there is no shared account, server database, production access control, or durable record retention. This is not a release of a production LMS. Visual/browser QA and stakeholder testing remain outstanding.

See [v0.7 design research](docs/DESIGN_RESEARCH_V07.md), [architecture](docs/ARCHITECTURE.md) and [release notes](docs/RELEASE_NOTES.md).
