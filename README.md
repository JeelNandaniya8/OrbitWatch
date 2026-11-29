# OrbitWatch

Developed by **Team OrbitOps**.

An interactive satellite mission studio combining calculated NOAA-20 orbital positions, a simulated file-delivery exercise and independently dated NASA Camp Fire observations.

## Workspaces

- **Overview** introduces the mission through an interactive Earth view.
- **Mission** combines payload planning, briefing deadlines, orbital replay and delivery results.
- **Lab** explores receiver elevation constraints and saves or restores validated mission settings.
- **Archive** provides inspectable thermal detections, confidence filters, imagery and source records.
- **Methods** documents the scientific model, assumptions and evidence provenance.

## Scientific scope

Orbital positions use SGP4 and a frozen orbital record. Delivery sizes, transfer rates and receiver setup are exercise assumptions. Historical observations and simulated delivery have separate dates. AWS Ground Station is not connected. A read-only S3/Lambda/API Gateway backend was demonstrated end-to-end on 29 November 2026; its availability can be checked from the homepage or Methods. See [AWS setup](aws/README.md). The historical data is not a live satellite downlink.

## Credits

NASA FIRMS and NASA Earth Observatory supply the historical observation sources. Orbital propagation uses satellite.js and visual rendering uses Three.js. DM Sans and IBM Plex Mono are distributed under the SIL Open Font License. Detailed observation provenance is available inside the application and bundled data.

Workspace URLs preserve the selected payload, deadline and transfer rate. Restored setups begin a fresh replay. Imported configuration files are processed locally.

## Live demonstration

- [OrbitWatch website](https://orbitwatch.spotliva-hq.workers.dev)
- [AWS setup and senior handoff](aws/README.md)

Use **Check AWS services** to verify the historical cloud archive on demand. No automatic polling or live satellite contact is performed.
