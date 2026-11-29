# Browser validation and performance record

Measured 29 November 2026. [Successful CI run 46267977982](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/46267977982), commit `9b4edd978d655f5b9002694f974e5ec429351faa`. Values transcribed from the downloaded `browser-smoke-screenshots` artifact, `timings.json`. The later documentation commit also passed CI (run 46268152302).

## Measured heading-ready time (milliseconds)

| Workspace | 1440 × 900 | 768 × 1024 | 390 × 844 |
|---|---:|---:|---:|
| Home | 281 | 181 | 209 |
| Mission | 137 | 114 | 111 |
| History | 789 | 790 | 786 |
| Tracker | 375 | 352 | 352 |
| Presentation | 794 | 786 | 787 |

All 15 recorded checks returned zero horizontal overflow. Range: 111–794 ms. These are single-run local preview measurements in Chromium CI, ending when a heading became visible; they are not end-to-end load, orbital prediction latency, network latency or real-device performance. No claim of a percentile or performance improvement over an unmeasured baseline is made.

## Verification

- 43 TypeScript tests and 2 JavaScript imagery tests passed.
- Production build and strict 4K imagery validation passed.
- Software-renderer browser smoke tests passed at three viewport sizes.
- WebGL smoke test passed via Chromium SwiftShader (software GPU).
- PDF download, local history, mission decisions, onboarding, city search and navigation exercised by the regression suite.
- Production dependency audit reported zero known vulnerabilities at test time.
- Repository AWS reference backend unit tests passed.

Browser tests use a dated CelesTrak snapshot and mocked external AWS responses; no actual AWS requests or physical satellite contacts are needed. Physical device checks, public deployment/security header verification, operator AWS credit checks and independent security testing remain separate acceptance tasks.
