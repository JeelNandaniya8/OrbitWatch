# OrbitWatch architecture
Team OrbitOps · AWS Student Community Day demonstration

## System overview

```mermaid
flowchart LR
    V["Visitor / demo operator"] --> CF["Cloudflare Workers static assets"]
    CF --> UI["React + TypeScript mission studio"]
    UI --> GL["Three.js WebGL or Canvas 2D"]
    UI --> SGP["SGP4 orbital prediction"]
    UI --> LOCAL["Browser storage: saved plans"]
    UI --> PDF["Local PDF / JSON export"]
    CT["CelesTrak GP elements"] --> GA["GitHub Actions: six-hour schedule"]
    GA --> SNAP["Public orbital-data branch"]
    SNAP --> UI
    FIX["Bundled dated orbital snapshot"] --> UI
    NASA["Historical NASA FIRMS and Landsat"] --> ARC["Preloaded archive"]
    ARC --> UI
    UI -->|"Manual GET /status"| API["API Gateway HTTP API · Mumbai"]
    API --> L["Lambda · read-only archive access"]
    L --> S3["Private S3 archive"]
    L --> CW["CloudWatch Logs"]
    GS["Ground Station / Digital Twin"] -. "Not connected" .-> UI
```

The frontend is static. It performs orbital propagation locally, computes contact geometry relative to a hypothetical receiver, and estimates delivery under assumed transfer rates. The orbital feed and historical evidence have independent dates. The current AWS endpoint checks availability of the historical archive; it is not a spacecraft telemetry endpoint.

## Component boundaries

| Component | Implementation | Data and trust boundary |
|---|---|---|
| Globe | Three.js WebGL with Canvas fallback | Bundled NASA Blue Marble, Natural Earth; no street-level tiles |
| Historical Mission | Frozen NOAA-20 elements, SGP4, Ahmedabad receiver | Dated 28 Nov 2026 exercise; independent 2018 evidence |
| Tracker | CelesTrak GP elements, local SGP4 and worker predictions | Four catalogue IDs; recent/stale/expired states |
| Recommendation | Geometry-based ranking of predicted contacts | No sensor tasking, RF compatibility or contact authorization |
| History | Browser localStorage | Explicit save; up to 50 records; no account or sync |
| AWS archive | API Gateway / Lambda / private S3 | Manual status check; no automatic polling |
| Reports | Client-generated PDF and JSON | Model inputs, estimates and limitations |

## Delivery model

For a predicted visibility window and an assumed payload:

- Transfer start = later of current time or window opening + 60 s setup (Tracker).
- Completion = transfer start + payload size / assumed throughput.
- Capacity = max(0, window close - transfer start) × throughput.
- A file qualifies only when its complete delivery fits the window and the briefing deadline.
- Recommendation additionally requires an Earth-observation satellite and recent orbital elements. ISS is a tracking-only example.

The dated replay uses its frozen opening time. No throughput is measured by this application. An elevation threshold is a geometric proxy, not evidence of a working radio link.

## Data freshness and failure handling

The public feed is refreshed on a six-hour GitHub Actions schedule, subject to upstream and scheduler availability. Published epochs up to 48 hours old are treated as recent, older records up to seven days as stale, and records beyond seven days as expired. Cached and bundled records remain dated; the application must never describe them as live measurements. Per-satellite merges preserve newer elements. Manual import accepts supported CelesTrak GP JSON. Prediction workers are cancellable; a synchronous fallback exists.

## Security and cost

The public API has no authentication; CORS limits normal browser origins but does not stop direct requests. Its configured throttling is not a hard cost cap. The bucket is private; Lambda should retain least-privilege read access. CloudWatch retention and AWS credits are operator checks. No AWS credentials belong in the browser or repository. Static security headers restrict external connections and browser permissions. The repository SAM implementation is a reference, not a claim that the existing console deployment was created from that template.

See [AWS setup and senior handoff](../aws/README.md). Physical contact, Digital Twin, RF configuration and billing approval are separate milestones.

## Source references

- [CelesTrak GP data](https://celestrak.org/NORAD/elements/)
- [satellite.js](https://github.com/shashwatak/satellite-js)
- [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/)
- [Camp Fire Landsat article](https://science.nasa.gov/earth/earth-observatory/camp-fire-rages-in-california-144225/)
- [Natural Earth](https://www.naturalearthdata.com/)
- [Pinned Blue Marble image distribution](https://github.com/turban/webgl-earth/blob/7a97cb3f7ed917540d13959ad904e0116a7bffd8/images/2_no_clouds_4k.jpg)
