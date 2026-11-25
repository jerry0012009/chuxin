# Login and multimodal UI preview

Based on the latest preview `ed8efa2`, retaining its task, report and healing
fixes. This branch adjusts the approved login's mobile spacing, adds the three
requested assessment instructions before the controls (desktop row/mobile
column), and makes the shared system-name alignment explicit. The latest
shared masthead already has no shield or surrounding icon frame; functional
icons remain. Authentication, registration, role guards, assessment handlers,
capture state, progress and report eligibility are unchanged.

Validation:

- Production build, including TypeScript checking, passed.
- 12 unit-test files / 39 tests passed with one worker. The initial parallel
  run timed out in the unrelated EEG timer test while building; serial rerun
  passed without changing that test or its timeout.
- `frontend/tests/login-multimodal.smoke.mjs` checks login and both registration
  forms at 1536x1024, 1440x900, 768x1024, 390x844, 375x667 and 320x568.
- At 1440x1000 and 390x844 it checks exact instructions, responsive placement,
  both role headers, functional icons, access restrictions, synthetic microphone
  and camera input, module switching/session retention, report gating and logout.
- Stage captures and logs: `/tmp/chuxin-ui-final-stage`,
  `/tmp/chuxin-ui-final-browser.log`, `/tmp/chuxin-ui-final-unit.log` and
  `/tmp/chuxin-ui-final-build.log`. Only preview test accounts and fake media
  are used; no registration is submitted.

Publish only the review environment's `chuxin-design-red3` web service at
127.0.0.1:28115, using the existing HTTPS review hostname and configuration.
Keep backend/database IDs unchanged, preserve the running frontend image,
and run the same browser checks on the public HTTPS URL. The independent
executor `/tmp/chuxin-ui-final-release.py` records state in
`/tmp/chuxin-ui-final-release.json` and restores the frontend on failure.
Versioned previews and other deployments are unaffected.
