# Release audit — 1 December 2026

## Scope and findings

- Source review covered FIRMS/SatNOGS Lambda code, browser response parsers, contact planner, shared evidence brief, GIBS viewer, CSP and package scripts.
- Both Lambda readers use fixed upstream URLs, timeouts, bounded response reads, no redirects and sanitized errors. FIRMS credentials remain in the deployed Lambda environment. No AWS account settings were modified or independently inspected in this audit.
- Browser evidence requests now require the exact current API origin, disallow redirects and cross-origin credentials, validate JSON content type, bound streamed data to 512 KiB (configuration to 4 KiB), reject invalid UTF-8 and impossible UTC dates. Changing backend origin requires deliberate code and CSP updates.
- Shared evidence brief displays time since retrieval; retrieval age is not acquisition age. Evidence does not establish a booked contact, synchronized pass, actual RF availability or delivered payload.
- Scientific downloads and local environments are ignored by Git. GIBS image delivery and Satpy calibration/geolocation remain unverified.
- Existing theme and design are unchanged.

## Verification boundaries

The sourceSafety helper passed standalone strict TypeScript compilation (TypeScript 5.8.3) and six local Node 22 tests covering origin validation, UTC dates, valid JSON, response limits, malformed responses and invalid UTF-8. The repository includes corresponding tests in the normal npm test command. This is not a full repository build, dependency vulnerability scan, penetration test or deployed-environment audit.

## Release gates still open

1. Run npm ci, npm test, npm run build and dependency audit in a network-enabled environment.
2. Verify a fresh browser session, successful and failing evidence requests, partial station datasets, navigation retention, JSON export and worker timeout.
3. Verify GIBS image content visually, then independently run optional VIIRS metadata/processing workflow. Do not publish unverified scientific images.
4. Check AWS API throttling, budget alerts, key exposure, permissions and deployed headers in their actual environments; no paid infrastructure changes without approval.
5. Test laptop/mobile performance and event rehearsal with a known-good offline fallback.

No independent security certification or final production readiness is claimed.

## Observation backend regression run

Python 3.13.5 local execution: 10/10 passed (five FIRMS and five SatNOGS tests). Both Lambda source files were extracted from the operator's existing deployment ZIPs and verified against the repository Git blob hashes: FIRMS `7f92ed6e99b193ebb4d864c5f6b5bc34f437051a`; SatNOGS `21aa3c2722fbfaf7a20152435b45a4bce1dba623`. Test source: `aws/test_observation_backends.py` (blob `fe222832e969c75ca096ba8f27cdcd12a47a541f`). Tests use synthetic fixtures and mocked upstream failures, not live AWS or satellite requests. The existing CI now executes the backend and scientific granule-pairing unit tests before npm installation. No deployed backend changes were made. Full application CI status could not be retrieved; the connector returned no combined statuses, which is not evidence of success or failure. Scientific calibration and deployed browser validation remain open.
