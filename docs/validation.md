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

## 4 December 2026 — tracker-first orbital UI release candidate

[CI run #180](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/47310302035) completed successfully for commit `7cf6e3a3ec1f895f9d57ef1fde2d1d38c6c92860`.

- 78 TypeScript tests, 6 Node script tests and 25 Python tests passed (109 total).
- Strict HD imagery verification, production build and dependency audit passed; npm audit reported zero vulnerabilities.
- Chromium software-renderer browser checks passed at 1440×900, 768×1024 and 390×844, including routing, replay, report export and navigation.
- SwiftShader WebGL check passed. This is not a physical GPU benchmark.
- Packaged offline acceptance passed with external requests blocked, including historical replay, PDF, history, archive and dated orbital fallback.
- Published evidence acceptance passed with mocked feeds. This does not establish live NASA, SatNOGS or AWS availability.
- [Offline demo artifact](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/47310302035/artifacts/15828249186) is available until 18 December 2026 (GitHub access required). [Browser screenshots and timing artifact](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/47310302035/artifacts/15827964631) is also available. No new timing values have been transcribed or independently analyzed.

Public deployment verification remains open: the public URL could not be inspected using the available page retrieval services. This is not evidence that the site is offline. Actual hardware/projector rehearsal, live source checks and release sign-off remain required. Preserve the existing v0.1.0 release as an independent fallback.

## 4 December 2026 — public backend and deployment identity checks

[CI run #188](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/47314960493) passed for commit `2cee163727eaf20ab2ede10d917256adb38c1dd5`, including the generated deployment identity assertion and browser/offline acceptance.

Read-only public endpoint checks (UTC):

| Endpoint | Observed result |
|---|---|
| GET /status | 10:21:38 — Lambda response, archive available, 303 of 350 observations retained |
| GET /missions/demo | Saved NOAA-20 Ahmedabad simulation returned, originally created 30 November |
| GET /observations/firms | 10:21:49 — 661 observations reported, 200 returned, zero rejected rows |
| GET /observations/satnogs | 10:21:40 — fresh NOAA-20 dataset reports 25 records, zero rejected rows; retrieval text escaping prevented complete independent JSON validation |

These are direct API observations, not proof of browser CORS behavior, physical ground-station contact, or actual delivery. Thermal detections are not a count of confirmed fires. Ground Station remains not connected.

The Amplify [build identity](https://main.d1vjgsdqrsx2gr.amplifyapp.com/build-info.json) returned source commit `530a3728df7bd8a1aa7dfba24938f00a9dd1d7cf`, built at 2026-12-04T10:20:45.113Z. This verifies the identity feature is publicly deployed, not that the latest CI-tested revision is deployed. Cloudflare build identity could not be retrieved by the available page reader; do not infer an outage or stale deployment from that alone.

Latest verified [offline kit](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/47314960493/artifacts/15829997596) expires 18 December 2026. [Browser screenshots and timing artifact](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/47314960493/artifacts/15831325758) is available. Use the CI-tested artifact for rehearsal and preserve the existing frozen v0.1.0 backup. Remaining acceptance: match public deployment to an approved source revision, inspect actual UI on laptop and phone, test projector/fullscreen and physical offline rehearsal, and confirm live source behavior in the deployed browser. No cloud infrastructure changes were made during these checks.
