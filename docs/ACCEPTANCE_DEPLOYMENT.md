# v0.8 dev.6 isolated acceptance environment

This branch preserves the tested Node 24/SQLite dev.6 application and adds only a container and HTTPS test-access gateway. **Fictional data only, not production, not certification or authorization.** The public GitHub Pages site and draft development PR remain untouched.

## Hosting requirements
- One ordinary container instance of the Dockerfile at repository root; do not deploy as a static/edge site or serverless function. Keep the Node backend bound to loopback. Use a platform HTTPS reverse proxy to the gateway's assigned PORT; no raw port or direct backend exposure.
- Mount a new, dedicated persistent volume at /data. Do not mount a real production database. Use a single replica to avoid SQLite concurrency and inconsistent state. The container starts as root only to set volume-directory ownership, drops to the included node UID/GID, and runs the application without root privileges. Railway's root-mounted volume can be initialized by this entrypoint; other providers must permit ownership or provide a correctly owned mount. 
- Set SKYFIRE_TEST_MODE=fictional-only, SKYFIRE_TEST_ORIGIN to the exact HTTPS deployment origin, and SKYFIRE_TEST_GATE_PASSWORD to a fresh cryptographically random 32-byte base64url value in the provider's secret settings. Never put the value in Git, a URL, or build output.
- Keep the default SKYFIRE_TEST_DB=/data/education-acceptance.sqlite. On Railway the expected volume mount path is checked against the provider runtime variable. Verify a restart preserves fictional records.
- The external router must terminate TLS, redirect plaintext, preserve the external Host, and overwrite X-Forwarded-Proto. Configure HTTPS only. The gateway denies unknown hosts, insecure forwarded scheme, missing/incorrect access credentials and cross-origin POSTs; backend session cookies include Secure. All routes including assets require the outer access gate.
- Configure one service, a bounded usage plan and no automatic paid upgrade; monitor spend, suspend after acceptance. Railway is an optional temporary container host; the code, database and deployment are not coupled to its APIs. No external LMS provider or data-processing integration is introduced. Confirm actual provider availability, allowances and pricing before deployment.

## Verification before sending the link
1. Confirm the deployed source identifies dev.6 and this staging branch. Confirm volume mounted, one replica, HTTPS issuer and no unprotected direct access.
2. Access the URL without credentials; root and API must reject with 401, not disclose app data. Wrong credentials must reject. Authenticate at the gateway with username skyfire and the privately supplied secret. Verify the actual SkyFire application loads and then use the fictional test account buttons. Never use personal/company credentials in the app's own fictional login.
3. Verify login, assignment creation (admin), learner read, persistence across restart, logout and staff scope. Check Secure session cookie and cross-origin denial. Confirm no public demo change. Share only the authorized testing link and separate access instructions.
4. When acceptance is done, suspend/end hosting and retain only permitted fictional export or backup. Do not treat this gateway or the dev.6 login as production authentication.

## Local check
From repository root: node --test foundation/test/staging.test.mjs. This tests the real application behind the gateway with a temporary SQLite file, including assignment persistence across a restart. The preceding dev.6 implementation passed its own 19 test groups and browser workflow smoke on GitHub Actions. Container-hosted deployment and browser verification are separate gates.
