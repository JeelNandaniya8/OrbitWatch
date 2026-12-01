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
