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

## VIIRS source integrity tests

Python 3.13.5: 12/12 tests passed locally on 1 December 2026. Original five granule-pairing tests and seven new tests cover correct product identity, bounded pagination, repeated continuation tokens, file size validation, SHA-256 integrity and truncated/oversized download responses. All I/O tests use mocked S3 responses. Verified committed blobs: process_viirs.py `3ceed4012c2d8b42c874173597b9aebba150d44b`; test_process_viirs.py `23018432077d1435f017ea0864ad31780bfff5cc`; test_viirs_io.py `079c23be1f9467129ba390090ac1e2c18f217127`. Existing unittest discovery includes the new tests. NOAA JPSS registry confirms the product names, but the specific live S3 granule listing was inaccessible from the validation environment. Satpy and pyresample are not installed here. No raw data was retrieved, calibrated or published. Full scientific processing must still be verified with an actual matched pair via the manual VIIRS scientific validation workflow.

## Captured API response compatibility — 1 December 2026

Six additional local Node 22.16.0 tests passed, using the operator-provided actual captured API responses, not fresh requests. Strict TypeScript 5.8.3 compilation of the four exact committed source modules also passed. Blob hashes: firms.ts `acf3e266cae52333e1219ce77579256e8070ee7e`, satnogs.ts `6e624cfefbeaef2a83eaa6f873926a9116b3589b`, sourceSafety.ts `c66b508325945ed2303cf6bd270fd43dc58569f3`, intelligenceBrief.ts `42a2b6cb7035f5627fce17ccc4d3b63385dc8657`. Tests validated 103 FIRMS records (5 low, 98 nominal, 0 high; no rejected rows), 25 NOAA-20 community observations and 25 ISS good-filtered observations. Both captured payloads fit the bounded streaming JSON reader. At a fixed evaluation time of 12:30 UTC, the brief retained distinct retrieval and acquisition timestamps, identified four completed good NOAA-20 records, represented a missing NOAA-20 dataset as absent, and survived JSON round-trip without asserting a direct downlink or invented contact. No private configuration or captured data was committed. These are local module-level checks, not browser tests, current upstream checks or actual downlink validation. GitHub clone was blocked by DNS resolution; combined CI status and accessible workflow list were empty. The full release gates remain open.

## Offline launcher HTTP integration

Node 22.16.0: one additional test passed using a synthetic static build packaged with the exact committed offline packager and preview server (blobs `7388472e0988599c89275b3f3f298f68a6289c03`, `e2239d315c18f6d3fabba44f58fbe591664a83de`). The test launches the actual generated start.mjs on an ephemeral loopback port, verifies local content delivery and HEAD behavior, offline CSP, security headers, rejection of POST and encoded traversal, and hidden/missing files. Test blob `429f903b35de87d3578bd1ed3d8a60d792a7d005` is included in npm test. This is not a full React/browser acceptance run. Repeated CI lookup yielded no accessible statuses or runs; no stable release published.

## Full CI and real scientific processing — 1 December 2026

CI run 46688735460 (commit 2bb5e09) passed all 108 unit tests, the production build, security audit (zero known dependency vulnerabilities), offline and mocked published evidence acceptance, responsive Chromium at 1440/768/390 px, SwiftShader WebGL and backend tests.
Scientific run 46690228246 completed actual Satpy processing of the matching NOAA-20 I1 SDR and GITCO files (154,935,804 bytes total). The retrieved artifact's ZIP SHA-256 and both output file hashes were checked locally. Output is 768 × 768, 45,177 valid pixels (7.66% regional coverage), with transparency outside valid pixels. The import workflow checks exact PNG and provenance hashes again before integration. No direct RF reception, full regional coverage, physical GPU or independent scientific certification is asserted.
