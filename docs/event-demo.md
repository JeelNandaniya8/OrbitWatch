# Event demonstration guide
Team OrbitOps · OrbitWatch

## Before the event

- Open the [public site](https://orbitwatch.spotliva-hq.workers.dev) on the actual presentation laptop and projector. Verify full screen and display scaling.
- Check the latest GitHub Actions build and browser checks. Do not describe unverified browser tests as passed.
- Open Tracker and inspect all four orbital epochs. Confirm that prediction windows finish loading.
- Run the dated Mission replay once, save its result and download its PDF. Open the downloaded PDF in the system viewer.
- Check AWS services once from the homepage. Confirm the response shows the expected historical archive (350 observations, 303 retained) and Ground Station not connected.
- Verify AWS credits, expiry, logs and throttling in the operator console. Do not create new resources or run repeated cloud checks.
- Rehearse with network disconnected: the already built local preview can run the dated replay and bundled archive. Current tracking may be unavailable if the saved orbital elements have expired.

## Suggested three-minute walkthrough

| Segment | Presenter action | Message |
|---|---|---|
| Opening | Open Demo, chapter 1 | A satellite receiver has a limited visibility window. What complete information could arrive before a briefing? |
| Decision | Chapter 2, select the detection brief or larger image bundle, run or show result | Payload size, setup time and assumed transfer rate change whether the file completes. |
| Outcome | Chapter 3 | Compare both estimated outcomes. A partial file is not the same as a usable file. |
| Cloud | Chapter 4, perform one manual AWS check if appropriate | API Gateway and Lambda read an independent historical S3 archive. CloudWatch logs the service. No real contact is booked. |
| Broader use | Chapter 5, then Tracker if there is time | Current published orbital elements drive predictions; change receiver and scenario to compare feasible simulated plans. |

Use the actual displayed result rather than promising a particular winning satellite. A deadline can expire during the demonstration; restart the scenario budget if needed. If no candidate qualifies, explain that declining to recommend is intentional.

## One-minute version

OrbitWatch helps a mission operator explore how predicted satellite visibility constrains delivery of a complete training payload. Our browser computes orbital positions using SGP4 and compares delivery estimates against a briefing deadline. The AWS side exposes a read-only historical NASA archive through API Gateway, Lambda and S3, with CloudWatch logs. The dated mission is a simulation, while Tracker uses published orbital elements when recent enough. Physical Ground Station contact is the next authorized integration milestone, not an existing capability.

## Failure playbook

| Symptom | Operator response |
|---|---|
| Internet or orbital feed unavailable | Use dated replay; verify the saved epoch before current tracking |
| No recommended contact | Explain the constraints; try another hypothetical receiver, size or deadline |
| Slow GPU | Use browser fallback; avoid repeatedly dragging during narration |
| Fullscreen rejected | Present the normal Demo workspace or browser fullscreen |
| AWS check fails | Explain that live cloud status could not be verified; show the independent local archive |
| PDF download blocked | Use a saved local report or JSON export |

## Judges' Q&A

**What is the actual problem?** Limited predicted receiver visibility creates a timing trade-off between complete payload sizes and decision deadlines. This is a planning and educational model, not a real emergency-response system.

**Why SGP4?** It propagates published mean orbital elements to estimate position. The project uses satellite.js and labels the element epoch; prediction quality degrades with age. We do not claim independent tracking accuracy.

**Is the satellite data live?** The browser computes current-time positions from periodically refreshed published GP elements. This is not real-time telemetry or measured satellite position.

**How is the best satellite selected?** The algorithm finds qualifying predicted visibility windows and ranks by earliest complete delivery before the chosen deadline. It excludes stale/expired data from recommendations and ISS from Earth-observation planning. Actual sensor targeting and payload availability are not evaluated.

**What is real about the disaster data?** The independent 2018 Camp Fire archive contains historical NASA observations and imagery. Other scenarios are hypothetical training presets. The 2026 mission is not the collection time of that imagery.

**What AWS service is actually connected?** The existing demonstration uses API Gateway, Lambda, S3 and CloudWatch. A manual API response verifies archive availability. Ground Station and Digital Twin are not connected.

**Why not connect Ground Station now?** Access, onboarding, RF compatibility and cost must be approved. The current software does not claim a booked or executed contact.

**What if the data source is unavailable?** Cached and bundled elements retain their epoch; expired records block current tracking. The historical replay stays independent.

**Is the project secure?** It uses restricted static headers, read-only archive access and dependency checks. These are controls, not an independent penetration test. The public API still requires cost monitoring.

**What makes it different from a generic globe?** Its primary interaction is a constrained delivery decision, with transparent orbital geometry, a comparison of model outcomes, source provenance and a separate verified cloud archive check.

**Can it scale?** Static assets and browser-side calculations avoid a per-visitor orbital compute backend. Real contact planning and operational scale have not been validated.

**What is the next milestone?** Authorized Ground Station / Digital Twin integration, validated receiver and radio constraints, independent geometry verification and actual measured performance.

Optional stage sound: click **Sound off** to enable quiet synthesized event cues. Test venue audio first; the demo begins muted and never depends on audio. Disable it at any time.

## Latest public service check

On 29 November 2026 at 13:48:18 UTC the existing read-only AWS endpoint returned schemaVersion 1, source aws-lambda, archive available, 350 observations, 303 retained, groundStation not-connected, receivedFromGroundStation false. This is a point-in-time endpoint check, not billing verification or a permanent availability guarantee. Browser regression tests separately exercise mocked success/failure and cached feed fallback.

## Offline package acceptance

Download the `orbitwatch-offline-demo` artifact from a successful CI run, unzip it, and run `node scripts/preview.mjs` with Node.js 22 or newer. No npm install is required. The dedicated offline acceptance test starts the packaged server and blocks all external browser requests. It checks the dated replay, PDF download, local history, historical archive and bundled orbital fallback. Orbital freshness still depends on the actual epoch; AWS status requires connectivity. Rehearse on the venue laptop before presenting.
