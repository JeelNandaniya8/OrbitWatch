# OrbitWatch

Developed by **Team OrbitOps**.

An interactive satellite mission studio combining calculated NOAA-20 orbital positions, a simulated file-delivery exercise and independently dated NASA Camp Fire observations.

## Workspaces

- **Live Tracker** opens by default with current-time orbital predictions; **Replay** opens the independent historical Mission Lab. **Cloud** provides the two read-only AWS verification checks.
- **Replay** combines payload planning, briefing deadlines, orbital replay and delivery results.
- **Lab** explores receiver elevation constraints and saves or restores validated mission settings.
- **Archive** provides inspectable thermal detections, confidence filters, imagery and source records.
- **Methods** documents the scientific model, assumptions and evidence provenance.
- **Tracker** compares current-time orbital predictions and hypothetical receiver contact plans.
- **History** stores and exports saved model outcomes locally.
- **Demo** provides a guided stage presentation.

## Scientific scope

Orbital positions use SGP4 and a frozen orbital record. Delivery sizes, transfer rates and receiver setup are exercise assumptions. Historical observations and simulated delivery have separate dates. AWS Ground Station is not connected. A read-only S3/Lambda/API Gateway backend was demonstrated end-to-end on 29 November 2026; its availability can be checked from the homepage or Methods. See [AWS setup](aws/README.md). The historical data is not a live satellite downlink.

## Credits

NASA FIRMS and NASA Earth Observatory supply the historical observation sources. Orbital propagation uses satellite.js and visual rendering uses Three.js. DM Sans and IBM Plex Mono are distributed under the SIL Open Font License. Detailed observation provenance is available inside the application and bundled data.

Workspace URLs preserve the selected payload, deadline and transfer rate. Restored setups begin a fresh replay. Imported configuration files are processed locally.

## Live demonstration

- [OrbitWatch website](https://orbitwatch.spotliva-hq.workers.dev)
- [AWS setup and senior handoff](aws/README.md)

Use **Check AWS services** to verify the historical cloud archive on demand. **Check cloud mission** separately retrieves a fixed, pre-saved simulation record from DynamoDB through the read-only GET /missions/demo endpoint, verified by the operator on 30 November 2026. Local mission history is not uploaded; public writes are disabled. No automatic polling or live satellite contact is performed.

## Earth imagery

`npm run build` prepares the pinned NASA Blue Marble / WebGL Earth 4K JPEG, verifies the source Git blob checksum and JPEG dimensions, and bundles it as a static local asset. If the build has no network access, the bundled 2048 × 1024 image is used instead. `npm run imagery:prepare -- --require-hd` explicitly verifies HD availability (also in CI). Places displays the actual loaded texture resolution; no third-party imagery API, AWS request or live imagery tiles are used by the browser.

## Current orbital tracking

Tracker supports NOAA-20, Suomi NPP, NOAA-21 and ISS. A scheduled GitHub Actions job caches published CelesTrak GP JSON in the separate `orbital-data` branch every six hours; the browser reads only that snapshot, never polls CelesTrak directly, and locally propagates positions once per second. Upstream failures retain previous valid records; expired epochs block current tracking. Manual GP JSON import is supported. Contact windows and payload plans use hypothetical receiver locations, not actual contact reservations. The historical mission remains unchanged.

The initial verified four-satellite snapshot is bundled as an offline fallback. Its epoch remains visible and the same seven-day expiration guard applies; it is never presented as freshly downloaded data.

Tracker also supports six hypothetical receiver locations and four hypothetical disaster training presets. Its comparison recommends only Earth-observation satellites with recent elements and a simulated complete file arriving before the briefing deadline, ranked by earliest completion. ISS remains available for tracking only. No live disaster imagery, tasking, radio compatibility, or physical receiver availability is inferred.

## Reports and history

Completed replay simulations and predicted contact plans can be downloaded as PDF or JSON and explicitly saved to local browser history (50 records). The history workspace distinguishes plans from completed replay runs; its metrics are model outcomes, not actual delivery results. No account, cloud storage, new AWS resource or PDF library is required.

## Stage presentation

The Demo workspace has five manually navigable chapters, a browser fullscreen control (where supported), a controllable 40x historical replay, a model-based payload comparison, and a manually triggered AWS archive status check. The home Quick start guide introduces the mission, globe, tracker and reports. Reduced motion is respected for page entrance transitions. The optional DynamoDB demonstration is separate from the replay; no automatic cloud checks are introduced.

## Production checks

Pass predictions run in a cancellable web worker where available; route-level code splitting reduces initial loading. Orbital feed merges preserve newer per-satellite elements. Cloudflare static assets use `public/_headers` for CSP, clickjacking protection, restricted browser permissions, and immutable hashed assets; the local preview applies the same security policy. CI audits production dependencies and exercises the built application in Chromium at desktop, tablet and phone widths. Browser tests use the bundled real orbital snapshot and a mocked AWS response to avoid paid requests; they do not verify the public deployment or physical receivers.

The browser regression suite explicitly disables WebGL for its software-renderer checks and separately runs the WebGL path with Chromium SwiftShader. Test artifacts include screenshots and route heading-ready timings; these are CI measurements, not network performance or real-device benchmarks.

## Event documentation

- [Architecture, data flow and scientific boundaries](docs/architecture.md)
- [Event walkthrough, preflight checklist and judges' Q&A](docs/event-demo.md)

- [Measured browser validation and performance record](docs/validation.md)

The Demo has optional original synthesized contact, transfer and completion cues, muted by default. No audio assets, permission requests or streaming services are needed. Sound is an optional stage effect, not actual receiver audio.

- [Final release, event acceptance and senior AWS handoff](docs/final-handoff.md)

## Published observations (on demand)

Archive retrieves published NOAA-20 VIIRS near-real-time thermal detections from NASA FIRMS through the existing AWS HTTP API at GET /observations/firms. The map key remains in Lambda. The regional request covers 68–98° E and 7–37° N, with a one-day request and up to 200 returned records. Thermal detections are not confirmed individual wildfires. The historical case and simulated delivery remain independent.

Tracker retrieves public SatNOGS Network records through GET /observations/satnogs. The first page is limited to 25 records each for NOAA-20 (all statuses) and ISS (good only); counts are sample counts, not global reception rates. Each record links to its original network observation. Both source connections were verified by operator-supplied AWS responses on 1 December 2026. Frontend requests are manual, with bounded backend caches and explicit timestamps. Neither service supplies a direct downlink, reserved contact, or station control. No OpenAI service or new paid subscription is required. AWS usage may incur charges.

Archive also requests dated NOAA-20 VIIRS true-color corrected reflectance browse imagery directly from NASA GIBS via WMS 1.1.1 (EPSG:4326, 68–98° E, 7–37° N, 768×768). The default is the previous UTC day; loading is manual and does not use the team's AWS backend. Daily composites may contain coverage gaps. NASA GIBS imagery is not a raw SDR processing pipeline or direct reception. NOAA's public NOAA-20 bucket listing was confirmed by the operator on 1 December 2026; VIIRS file download and Satpy processing are separate follow-up work. Live image rendering is pending verification.

## Mission intelligence brief

Tracker includes a compact disclosure combining the selected simulated contact plan with the last successfully retrieved FIRMS snapshot, NOAA-20 community reception records, and the last displayed NASA GIBS image in the current browser session. Archive and Tracker reuse validated responses in memory; switching views does not discard them or introduce polling. Reloading the page clears these source snapshots. Export is a local JSON brief with distinct acquisition, retrieval, display and planning timestamps, explicit missing data and scientific limitations. A matching calendar date is not a verified common pass. The comparison of six fictional receiver locations runs on demand in a worker; no RF link, reservation or real payload availability is inferred. Independent Satpy processing remains a separate manually validated prototype.

## Event-day offline kit

The optional **Event offline kit** GitHub Actions workflow runs npm ci, the test suite, production build, and packages the static output as a seven-day downloadable artifact. It is manual only and does not deploy to Cloudflare or consume team AWS resources; normal GitHub Actions usage limits apply. Extract the artifact on a laptop with Node.js 22+ already installed, open Terminal in the extracted directory, run `node start.mjs`, and visit the printed loopback address. No npm installation is needed after extraction. The offline server blocks external API/image requests; historical replay, local archive evidence and local tools are intended to work. Current orbital predictions require a recent bundled epoch; live FIRMS, SatNOGS, GIBS and cloud checks are not available in offline mode. Test the kit with Wi-Fi disconnected before relying on it at the event.

Developers can run `npm run build && npm run offline:kit` locally. The packager requires compiled JavaScript, bundled Earth textures and historical data, refuses to overwrite an existing output folder, and records SHA-256 hashes of static files. Archive modules are loaded on navigation rather than initial Mission startup. Performance improvement is expected but not yet benchmarked. Neither the workflow nor a complete offline browser rehearsal has yet been verified.

## Deployment identity

Every production build generates `build-info.json` with a schema version, public source commit (or `null` when unavailable), and UTC build timestamp. Compare `sourceCommit` with the expected GitHub commit at [Cloudflare](https://orbitwatch.spotliva-hq.workers.dev/build-info.json) or [Amplify](https://main.d1vjgsdqrsx2gr.amplifyapp.com/build-info.json). A missing marker can indicate an older deployment or routing configuration. This identifies the checked-out commit; local uncommitted changes are not fingerprinted. The file is also included in newly built offline kits. No credentials, environment dump or infrastructure identifiers are exposed.
