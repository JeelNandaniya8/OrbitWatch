# Event release and senior-team handoff
Team OrbitOps · 29 November 2026

## Frozen demonstration baseline
- [Official v0.1.0 release](https://github.com/JeelNandaniya8/OrbitWatch/releases/tag/v0.1.0)
- Exact tested source: d054e739b9ee45d2fcccaf96e29864ad21f4e4ef
- [Passing acceptance run](https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/46269798024)
- [Offline ZIP](https://github.com/JeelNandaniya8/OrbitWatch/releases/download/v0.1.0/OrbitWatch-v0.1.0-Offline-Demo.zip)
- [SHA256SUMS](https://github.com/JeelNandaniya8/OrbitWatch/releases/download/v0.1.0/SHA256SUMS.txt)
- GitHub release asset metadata reports SHA-256: 9605f4bf59fa401651672f7d3d44eb839bd42e4f5a0b4e6da5f7597d403ed7a1.

On Mac, download the release ZIP and checksum into the same directory, then run `shasum -a 256 -c SHA256SUMS.txt`. Only use a matching archive. Extract, open the extracted directory, and run `node scripts/preview.mjs` (Node.js 22+). Use the printed local URL. Keep this independent fallback on the presentation laptop. Do not change the release tag or overwrite its assets. If the public deployment breaks, use the local verified release while the authorized Cloudflare operator reviews deployment rollback options.

## Operator acceptance (not yet signed off)
| Owner | Check | Required evidence |
|---|---|---|
| Demo presenter | Laptop and projector, normal and fullscreen Demo | Actual rehearsal at venue resolution |
| Mobile tester | Phone touch rotation, pinch, navigation and readable reports | Device/browser model and result |
| Demo presenter | Disconnect internet, run local replay, archive, PDF | Successful rehearsal using extracted release |
| AWS account owner | Free plan, remaining credit, expiry, actual spend and usage | Current console values; do not share credentials or account ID |
| AWS account owner | API throttling, least privilege, private S3 and log retention | Read-only review of existing resources; no duplicate stack |
| Team lead | Data freshness and truthful script | Tracker epoch and historical-vs-current labels checked on event day |

Automated coverage includes 46 JS tests, desktop/tablet/phone viewports in Chromium, SwiftShader WebGL and offline browser acceptance. It does not certify real devices, AWS billing or independent security. The offline historical replay does not require a current orbital feed.

## Senior team: AWS integration gates

1. Access and approval: confirm AWS Ground Station eligibility, supported Region, satellite access/onboarding, estimated charges and authorized account role. Do not upgrade the Free plan or book contacts without explicit approval.
2. Digital Twin: request onboarding for the digital twin feature. Read actual satellite and ground-station inventory using the authorized backend; do not substitute fictional OrbitWatch receiver locations. Validate mission profiles and configurations against the AWS documentation.
3. Controlled test: after approval, test the digital twin contact lifecycle and its EventBridge/API statuses. Record the actual identifiers, environment, timestamps and errors in a private team record. Digital twin supports testing contact scheduling and lifecycle, but does not deliver payload data or telemetry. Do not claim a downlink from a digital twin.
4. Frontend handoff: provide an authenticated or appropriately restricted read-only endpoint returning explicitly labeled environment, contact status and source timestamps. Keep historical archive and prediction results separate from AWS contact results. No AWS credentials in the frontend. A successful status response alone is not evidence of a payload transfer.
5. Physical contact: only after separate approval, verify satellite authorization, RF compatibility, licensing requirements, data-delivery design, cost and expected outcome with AWS. Use real evidence of delivered data and provenance before representing an actual downlink in the UI.

Do not deploy the reference SAM stack over the existing manual Mumbai archive. See [existing AWS handoff](../aws/README.md). The current public API is a historical archive status endpoint, not a Ground Station integration.

## Official AWS references
- [Satellite onboarding](https://docs.aws.amazon.com/ground-station/latest/ug/getting-started.step1.html)
- [Digital twin limitations and lifecycle](https://docs.aws.amazon.com/ground-station/latest/ug/digital-twin.html)
- [Mission profiles](https://docs.aws.amazon.com/ground-station/latest/ug/how-it-works-mission-profile.html)
- [Contacts](https://docs.aws.amazon.com/ground-station/latest/ug/contacts.html)
- [Contact billing](https://docs.aws.amazon.com/ground-station/latest/ug/contacts.billing.html)

## Sign-off
Record the date, responsible team member, result and evidence for each acceptance task before declaring the physical event setup ready. Unavailable integrations remain explicitly marked as not connected. Keep the official release as the tested software baseline.
