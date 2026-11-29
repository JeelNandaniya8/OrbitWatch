import type { MouseEvent, ReactNode } from 'react';
import {
  calculateDelivery, EARLY_DEADLINE, ELEVATION_MASK, formatDuration, formatTime,
  LATE_DEADLINE, OBSERVER, PACKAGE_SIZES, PASS, SETUP_SECONDS,
} from './mission';
import elements from './ephemeris.json';
import './methods.css';
import AwsStatus from './AwsStatus';

const exampleRate = 0.10;

function SourceLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function jumpToSection(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  const section = document.getElementById(event.currentTarget.hash.slice(1));
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'start',
  });
}

export default function Methods() {
  const brief = calculateDelivery(PACKAGE_SIZES.brief, exampleRate, EARLY_DEADLINE);
  const bundle = calculateDelivery(PACKAGE_SIZES.context, exampleRate, EARLY_DEADLINE);

  return (
    <article className="methods-workbook" aria-labelledby="methods-title">
      <header className="mw-heading">
        <h1 id="methods-title">How OrbitWatch works</h1>
        <p>Trace the path from orbital elements to a predicted pass, then check what an assumed transfer can deliver before the briefing. The separate Tracker workspace uses current published elements when available. Its six receiver locations and four disaster scenarios are hypothetical. Its recommendation compares complete simulated file delivery by a scenario deadline, not actual sensor coverage or ground station booking; it never changes the dated NOAA-20 mission or implies a live downlink.</p>
      </header>

      <section className="mw-clocks" aria-labelledby="mw-clocks-heading">
        <h2 id="mw-clocks-heading">Three clocks in one exercise</h2>
        <dl className="mw-clock-strip">
          <div>
            <dt>Observation time</dt>
            <dd><time dateTime="2018-11-08">08 Nov 2018</time></dd>
            <dd>Landsat 8 and Suomi NPP observed the Camp Fire in California. Their archived products supply the evidence.</dd>
          </div>
          <div>
            <dt>Orbit replay time</dt>
            <dd><time dateTime="2026-11-28">28 Nov 2026</time></dd>
            <dd>A frozen NOAA-20 orbit predicts when a fictional receiver in Ahmedabad can see the spacecraft above its elevation limit.</dd>
          </div>
          <div>
            <dt>Simulated briefing time</dt>
            <dd>{formatTime(EARLY_DEADLINE, false)} or {formatTime(LATE_DEADLINE, false)} UTC</dd>
            <dd>The visitor sets a deadline within the 2026 replay. Delivery times are computed locally for preloaded training files.</dd>
          </div>
        </dl>
      </section>

      <div className="mw-reading-layout">
        <nav className="mw-navigation" aria-label="Method sections">
          <a href="#mw-orbit" onClick={jumpToSection}>Orbit calculation</a>
          <a href="#mw-transfer" onClick={jumpToSection}>File delivery</a>
          <a href="#mw-case" onClick={jumpToSection}>Observation record</a>
          <a href="#mw-aws" onClick={jumpToSection}>AWS access</a>
          <a href="#mw-inputs" onClick={jumpToSection}>Inputs &amp; credits</a>
        </nav>
        <div className="mw-reading">
          <section id="mw-orbit" tabIndex={-1} aria-labelledby="mw-orbit-heading">
            <h2 id="mw-orbit-heading">Orbit calculation</h2>
            <p>The browser runs SGP4, an orbit model, on a saved CelesTrak record for NOAA-20. It calculates the spacecraft's position near the date of those elements. Satellite.js converts the position from the orbit model's TEME frame to an Earth-fixed frame to calculate elevation at the receiver.</p>
            <dl className="mw-register">
              <div><dt>Satellite</dt><dd>NOAA-20 / JPSS-1 · NORAD {elements.NORAD_CAT_ID}</dd></div>
              <div><dt>Element epoch</dt><dd><time dateTime={elements.EPOCH + 'Z'}>27 Nov 2026 · {elements.EPOCH.slice(11, 19)} UTC</time></dd></div>
              <div><dt>Assumed receiver</dt><dd>{OBSERVER.latitude}° N, {OBSERVER.longitude}° E · {OBSERVER.height} km ellipsoidal height</dd></div>
              <div><dt>Pass above {ELEVATION_MASK}° elevation</dt><dd>{formatTime(PASS.rise)}–{formatTime(PASS.set)} UTC · {formatDuration(PASS.set - PASS.rise)}</dd></div>
              <div><dt>Peak elevation</dt><dd>{PASS.peakElevation.toFixed(1)}° above the local horizon</dd></div>
            </dl>
            <p>Elevation is sampled every five seconds. The model refines the two crossings of the flat {ELEVATION_MASK}° limit. The resulting interval describes geometric visibility. Actual reception would also require authorization, compatible equipment and frequencies, a configured station and an available signal.</p>
            <div className="mw-links">
              <SourceLink href="https://celestrak.org/NORAD/documentation/gp-data-formats.php">CelesTrak data formats</SourceLink>
              <SourceLink href="https://github.com/shashwatak/satellite-js">Satellite.js propagation library</SourceLink>
            </div>
          </section>

          <section id="mw-transfer" tabIndex={-1} aria-labelledby="mw-transfer-heading">
            <h2 id="mw-transfer-heading">File delivery</h2>
            <p>One complete file may be sent in each run. Its transfer begins after {SETUP_SECONDS} seconds of setup. The file must finish by both the briefing deadline and the closing of the pass to be useful at the briefing.</p>
            <p className="mw-equation"><code>Finish time = pass opening + setup + file size ÷ payload rate</code></p>
            <table className="mw-delivery-table">
              <caption>At {exampleRate.toFixed(2)} MB/s, with times rounded to the nearest second</caption>
              <thead><tr><th scope="col">Training file</th><th scope="col">Assumed size</th><th scope="col">Finish (UTC)</th></tr></thead>
              <tbody>
                <tr><th scope="row">Detection brief</th><td>{PACKAGE_SIZES.brief} MB</td><td>{formatTime(brief.completion)}</td></tr>
                <tr><th scope="row">Brief + image</th><td>{PACKAGE_SIZES.context} MB</td><td>{formatTime(bundle.completion)}</td></tr>
              </tbody>
            </table>
            <p>The earlier deadline admits only the brief at this rate. The later one allows the image bundle as well. File sizes are exercise assumptions in decimal megabytes. The adjustable rate represents effective payload throughput. The model omits partial-file use, brief-first scheduling, retransmissions and radio link budgets.</p>
          </section>

          <section id="mw-case" tabIndex={-1} aria-labelledby="mw-case-heading">
            <h2 id="mw-case-heading">Observation record</h2>
            <p>On 8 November 2018, Landsat 8 acquired the Camp Fire image around 18:45 UTC. Suomi NPP's VIIRS instrument recorded the heat detections at 19:50 UTC. The exercise selects observations acquired by 20:00 UTC that day.</p>
            <p>NASA published the image article on 10 November. The time either product reached a responder is unknown. The 2026 NOAA-20 pass describes visibility from Ahmedabad and tells us nothing about when the California imagery was acquired or delivered.</p>
            <div className="mw-links">
              <SourceLink href="https://science.nasa.gov/earth/earth-observatory/camp-fire-rages-in-california-144225/">NASA Landsat image and article</SourceLink>
              <SourceLink href="https://firms.modaps.eosdis.nasa.gov/download/">FIRMS fire archive</SourceLink>
              <SourceLink href="https://firms.modaps.eosdis.nasa.gov/content/descriptions/FIRMS_VIIRS_Firehotspots.html">VIIRS field definitions</SourceLink>
            </div>
          </section>

          <section id="mw-aws" tabIndex={-1} aria-labelledby="mw-aws-heading">
            <h2 id="mw-aws-heading">AWS Ground Station access</h2>
            <AwsStatus />
            <p>With approved satellite onboarding, Ground Station Digital Twin can exercise scheduling, contact states and API events. It provides neither satellite payload data nor antenna telemetry. A physical downlink requires its own approval, configuration and cost agreement. The team must confirm free access before enabling either mode.</p>
            <div className="mw-links">
              <SourceLink href="https://docs.aws.amazon.com/ground-station/latest/ug/digital-twin.html">AWS Ground Station Digital Twin guide</SourceLink>
            </div>
          </section>

          <section id="mw-inputs" tabIndex={-1} aria-labelledby="mw-inputs-heading">
            <h2 id="mw-inputs-heading">Inputs &amp; credits</h2>
            <details>
              <summary>Frozen orbital record and software checks</summary>
              <p>This JSON record is the input used by satellite.js 6.0.1. A check using Skyfield 1.53 and sgp4 2.25 placed both elevation crossings within one second and peak elevation within 0.01° of the replay calculation. These implementations share an orbit model. Measuring pointing accuracy requires independent observations.</p>
              <pre aria-label="NOAA-20 frozen orbital elements"><code>{JSON.stringify(elements, null, 2)}</code></pre>
              <div className="mw-links"><SourceLink href="https://celestrak.org/NORAD/elements/gp.php?CATNR=43013&FORMAT=JSON">Current NOAA-20 feed</SourceLink></div>
            </details>
            <details>
              <summary>Globe rendering, image credits and offline use</summary>
              <p>The orbit guide is an instantaneous two-body ellipse derived from the SGP4 position and velocity at replay time, with Earth orientation held fixed. Its faint dashed portion indicates the hidden far-side arc. It is a visual guide, not a propagated ground track or live telemetry. The coverage rim illustrates an assumed 830 km orbit seen above a {ELEVATION_MASK}° elevation limit. Globe lighting is illustrative. The spacecraft and station symbols are enlarged for visibility. When hardware 3D is unavailable, a software-rendered orthographic Earth view uses the same calculated positions and supports rotation.</p>
              <p>The Earth texture comes from NASA Blue Marble imagery distributed with WebGL Earth. The build attempts a checksum-verified 4K texture from a pinned source revision and falls back to the bundled 2048 × 1024 image when unavailable. The actual loaded resolution is displayed in Places. The offline city catalogue uses Natural Earth 1:50m populated places (v5.1.2), a selected global settlement dataset, not street-level mapping. Generalized international boundaries are from Natural Earth 1:110m (v5.1.2); they are illustrative, not an authoritative statement of sovereignty. Follow mode follows the calculated replay position, not live telemetry. Zoom enlarges the bundled image; it does not stream higher-resolution tiles. NASA Earth Observatory’s Joshua Stevens prepared the Camp Fire image using USGS Landsat data. DM Sans and IBM Plex Mono are included under the SIL Open Font License.</p>
              <p>Imagery, observations and typefaces are bundled locally. After installation and build, a local server can run the exercise with Wi-Fi disabled. External source links require internet access. The public site is hosted on Cloudflare. The optional AWS archive check requires internet access.</p>
              <div className="mw-links">
                <SourceLink href="https://github.com/turban/webgl-earth/blob/7a97cb3f7ed917540d13959ad904e0116a7bffd8/images/2_no_clouds_4k.jpg">Pinned WebGL Earth texture source</SourceLink>
                <SourceLink href="https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/">NASA Blue Marble imagery</SourceLink>
                <SourceLink href="https://www.naturalearthdata.com/">Natural Earth place data</SourceLink>
                <SourceLink href="https://science.nasa.gov/earth/faq/">NASA image guidance</SourceLink>
              </div>
            </details>
          </section>
        </div>
      </div>
    </article>
  );
}
