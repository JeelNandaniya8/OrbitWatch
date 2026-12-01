import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { downloadFile } from './mission';
import { earthSpring } from './earthNavigation';
import './evidence.css';

export type Hotspot = {
  id: number;
  latitude: number;
  longitude: number;
  confidence: 'l' | 'n' | 'h';
  frp: number;
  scan: number;
  track: number;
  brightness: number;
};
type Bounds = { west: number; east: number; south: number; north: number };
export type CaseData = {
  source: string;
  sha256: string;
  date: string;
  satellite: string;
  instrument: string;
  version: string;
  bounds: Bounds;
  points: Hotspot[];
};

const confidenceNames = { h: 'High', n: 'Nominal', l: 'Low' };
const markerColor = { h: '#ffe394', n: '#ff9863', l: '#a7b3c7' };
const paradise = { latitude: 39.7596, longitude: -121.6219 };
const landsatSource = 'https://science.nasa.gov/earth/earth-observatory/camp-fire-rages-in-california-144225/';
const fieldsSource = 'https://firms.modaps.eosdis.nasa.gov/content/descriptions/FIRMS_VIIRS_Firehotspots.html';
const imageAlt = 'Landsat 8 view of the Camp Fire. A smoke plume stretches southwest from the infrared highlights near Paradise, California.';

function chartGeometry(width: number, height: number, bounds: Bounds) {
  const left = width < 440 ? 51 : 59;
  const right = width - 16;
  const top = 17;
  const bottom = height - 28;
  function position({ longitude, latitude }: Pick<Hotspot, 'longitude' | 'latitude'>) {
    return {
      x: left + (longitude - bounds.west) / (bounds.east - bounds.west) * (right - left),
      y: top + (bounds.north - latitude) / (bounds.north - bounds.south) * (bottom - top),
    };
  }
  return { left, right, top, bottom, position };
}

function PixelMap({ points, selected, onSelect, extent }: {
  points: Hotspot[];
  selected?: Hotspot;
  onSelect: (id: number) => void;
  extent: Bounds;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const bounds = useMemo(() => {
    if (zoom === 1 || !selected) return extent;
    const width = (extent.east - extent.west) / zoom;
    const height = (extent.north - extent.south) / zoom;
    const west = Math.max(extent.west, Math.min(extent.east - width, selected.longitude - width / 2));
    const south = Math.max(extent.south, Math.min(extent.north - height, selected.latitude - height / 2));
    return { west, east: west + width, south, north: south + height };
  }, [zoom, extent, selected]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    function draw() {
      if (!element) return;
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (width < 90 || height < 75) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      const ctx = element.getContext('2d');
      if (!ctx) return;
      ctx.scale(element.width / width, element.height / height);
      const { left, right, top, bottom, position } = chartGeometry(width, height, bounds);
      const columns = width < 420 ? 3 : 4;
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.lineWidth = 1;
      for (let i = 0; i <= columns * 2; i += 1) {
        const x = left + (right - left) * i / (columns * 2);
        ctx.strokeStyle = i % 2 === 0 ? '#2b3c51' : '#1d2b3a';
        ctx.beginPath();
        ctx.moveTo(x, top);
        ctx.lineTo(x, bottom);
        ctx.stroke();
        if (i % 2 === 0) {
          const longitude = bounds.west + (bounds.east - bounds.west) * i / (columns * 2);
          ctx.fillStyle = '#a6b7c9';
          ctx.textAlign = i === columns * 2 ? 'right' : i === 0 ? 'left' : 'center';
          ctx.fillText(Math.abs(longitude).toFixed(2) + '°W', x, bottom + 19);
        }
      }
      for (let i = 0; i <= 8; i += 1) {
        const y = top + (bottom - top) * i / 8;
        ctx.strokeStyle = i % 2 === 0 ? '#2b3c51' : '#1d2b3a';
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
        if (i % 2 === 0) {
          const latitude = bounds.north - (bounds.north - bounds.south) * i / 8;
          ctx.fillStyle = '#a6b7c9';
          ctx.textAlign = 'right';
          ctx.fillText(latitude.toFixed(2) + '°N', left - 6, y + 3);
        }
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, right - left, bottom - top);
      ctx.clip();
      for (const pixel of points) {
        const { x, y } = position(pixel);
        ctx.fillStyle = markerColor[pixel.confidence];
        if (pixel.confidence === 'h') {
          ctx.beginPath();
          ctx.moveTo(x, y - 3.6);
          ctx.lineTo(x + 3.6, y);
          ctx.lineTo(x, y + 3.6);
          ctx.lineTo(x - 3.6, y);
          ctx.closePath();
          ctx.fill();
        } else if (pixel.confidence === 'l') {
          ctx.beginPath();
          ctx.arc(x, y, 2.1, 0, 2 * Math.PI);
          ctx.fill();
        } else {
          ctx.fillRect(x - 2.05, y - 2.05, 4.1, 4.1);
        }
      }
      const city = position(paradise);
      ctx.fillStyle = '#d9e5f1';
      ctx.beginPath();
      ctx.arc(city.x, city.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '500 12px "DM Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0c1622';
      ctx.strokeText('Paradise', city.x - 7, city.y + 4);
      ctx.fillText('Paradise', city.x - 7, city.y + 4);
      if (selected) {
        const { x, y } = position(selected);
        ctx.setLineDash([3, 5]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = '#6bd5e86b';
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(x - 11, y);
        ctx.moveTo(x, y + 11);
        ctx.lineTo(x, bottom);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowColor = '#08121e';
        ctx.shadowBlur = 3;
        ctx.strokeStyle = '#8cecff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    let active = true;
    void document.fonts.ready.then(() => { if (active) draw(); });
    return () => { active = false; observer.disconnect(); };
  }, [points, selected, bounds]);

  const pickPoint = (clientX: number, clientY: number) => {
    const rect = canvas.current?.getBoundingClientRect();
    if (!rect) return;
    const { left, right, top, bottom, position } = chartGeometry(rect.width, rect.height, bounds);
    const cursorX = clientX - rect.left;
    const cursorY = clientY - rect.top;
    if (cursorX < left || cursorX > right || cursorY < top || cursorY > bottom) return;
    let closest: Hotspot | undefined;
    let distance = 16;
    for (const pixel of points) {
      const { x, y } = position(pixel);
      if (x < left || x > right || y < top || y > bottom) continue;
      const delta = Math.hypot(x - cursorX, y - cursorY);
      if (delta < distance) { closest = pixel; distance = delta; }
    }
    if (closest) onSelect(closest.id);
  };

  return <div className="ev-chart">
    <div className="ev-chart-toolbar">
      <span>Geographic coordinates</span>
      <div className="ev-zoom" role="group" aria-label="Plot zoom">
        <button type="button" onClick={() => setZoom(zoom - 0.5)} disabled={zoom <= 1} aria-label="Zoom out from hotspot plot">−</button>
        <output aria-label="Zoom level">{zoom.toFixed(1)}×</output>
        <button type="button" onClick={() => setZoom(zoom + 0.5)} disabled={zoom >= 3} aria-label="Zoom in on hotspot plot">+</button>
      </div>
    </div>
    <canvas ref={canvas} onClick={(event) => pickPoint(event.clientX, event.clientY)}
      role="img" aria-label="Plot of VIIRS pixel centres near Paradise, California. The pixel selector below provides keyboard access to all plotted observations." />
  </div>;
}

export default function Evidence({ data, onRetry, failed }: { data: CaseData | null; onRetry: () => void; failed: boolean }) {
  const [includeLow, setIncludeLow] = useState(false);
  const [selected, setSelected] = useState<number | null>(1);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageAttempt, setImageAttempt] = useState(0);
  const retryImage = useRef<HTMLButtonElement>(null);
  const imageURL = './images/camp-fire.jpg' + (imageAttempt ? '?retry=' + imageAttempt : '');
  const dialog = useRef<HTMLDialogElement>(null);
  const inspector = useRef<HTMLDetailsElement>(null);
  const imageMotion = useRef<Animation | null>(null);
  const closingImage = useRef(false);
  useEffect(() => () => imageMotion.current?.cancel(), []);
  function animateImage(opening: boolean) {
    const element = dialog.current;
    if (!element || !element.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const frames = Array.from({ length: 25 }, (_, i) => {
      const p = i === 24 ? 1 : earthSpring(i * .44 / 24);
      const progress = opening ? p : 1 - p;
      return { offset: i / 24, opacity: Math.max(0, Math.min(1, progress)), transform: `scale(${.98 + .02 * progress})` };
    });
    return element.animate(frames, { duration: 440, fill: 'both' });
  }
  function openImage() {
    const element = dialog.current;
    if (!element || element.open) return;
    closingImage.current = false;
    element.showModal();
    const animation = animateImage(true);
    imageMotion.current = animation;
    if (animation) void animation.finished.then(() => {
      if (imageMotion.current === animation) { animation.cancel(); imageMotion.current = null; }
    }).catch(() => {});
  }
  function closeImage() {
    const element = dialog.current;
    if (!element?.open || closingImage.current) return;
    closingImage.current = true;
    imageMotion.current?.cancel();
    const animation = animateImage(false);
    imageMotion.current = animation;
    if (!animation) { element.close(); return; }
    void animation.finished.then(() => { if (imageMotion.current === animation && element.open) element.close(); }).catch(() => {});
  }
  const imageButton = useRef<HTMLButtonElement>(null);
  const pixelSelectId = useId();
  const dialogTitleId = useId();
  const visible = useMemo(() => data?.points.filter((point) => includeLow || point.confidence !== 'l') ?? [], [data, includeLow]);
  const counts = useMemo(() => {
    const totals = { n: 0, l: 0, h: 0 };
    for (const pixel of data?.points ?? []) totals[pixel.confidence] += 1;
    return totals;
  }, [data]);
  const point = visible.find((item) => item.id === selected) ?? visible[0];

  const download = () => {
    if (!data) return;
    downloadFile('orbitwatch-camp-fire.geojson', JSON.stringify({
      type: 'FeatureCollection',
      metadata: { source: data.source, sha256: data.sha256, acquisition: data.date,
        confidenceFilter: includeLow ? 'all' : 'nominal and high', studyBounds: data.bounds },
      features: visible.map((pixel) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [pixel.longitude, pixel.latitude] },
        properties: { ...pixel, acquisition: data.date, satellite: data.satellite, instrument: data.instrument },
      })),
    }, null, 2), 'application/geo+json');
  };

  if (!data) return <section className="evidence-workspace ev-empty">
    <h2>{failed ? 'The evidence file could not load.' : 'Opening the archived observations…'}</h2>
    {failed && <><p>The case is bundled with the app. Try opening the local file again.</p>
      <button type="button" className="ev-action" onClick={onRetry}>Retry loading evidence</button></>}
  </section>;

  return <article className="evidence-workspace">
    <header className="ev-intro">
      <div>
        <p className="ev-kicker">Camp Fire / California</p>
        <h1>Historical archive</h1>
        <p className="ev-intro-copy">8 November 2018 · Paradise, California. Historical observations, independent of the simulated delivery.</p>
      </div>
      <button type="button" className="ev-action" onClick={download}>Export GeoJSON</button>
    </header>

    <div className="ev-grid">
      <section className="ev-panel ev-observation">
        <div className="ev-panel-head">
          <div><p className="ev-kicker">Suomi NPP <span>/</span> VIIRS</p><h2>Thermal detections</h2></div>
          <time className="ev-time" dateTime={data.date}>19:50 UTC</time>
        </div>
        <div className="ev-filter-row">
          <p aria-live="polite" aria-atomic="true"><strong>{visible.length}</strong><span> thermal detections shown</span></p>
        </div>
        <PixelMap points={visible} selected={point} onSelect={id => { setSelected(id); if (inspector.current) inspector.current.open = true; }} extent={data.bounds} />
        <ul className="ev-legend" aria-label="Counts by confidence">
          <li><i className="ev-dot ev-nominal" aria-hidden="true" />Nominal <strong>{counts.n}</strong></li>
          <li><i className="ev-dot ev-high" aria-hidden="true" />High <strong>{counts.h}</strong></li>
          <li className={includeLow ? '' : 'ev-hidden-series'}><i className="ev-dot ev-low" aria-hidden="true" />Low <strong>{counts.l}</strong>{!includeLow && <span className="sr-only"> (hidden)</span>}</li>
        </ul>
        <details ref={inspector} className="instrument-disclosure ev-inspection"><summary>Inspect pixels &amp; filters</summary><div className="ev-inspector"><label className="ev-switch"><input type="checkbox" checked={includeLow} onChange={(event) => setIncludeLow(event.target.checked)} /><span>Include low confidence</span></label><p className="ev-filter-count instrument-data">{visible.length} of {data.points.length} pixels shown</p>
          <div className="ev-select-row">
            <label htmlFor={pixelSelectId}><span className="ev-target-icon" aria-hidden="true" />Inspect a pixel</label>
            <select id={pixelSelectId} value={point?.id ?? ''} onChange={(event) => setSelected(Number(event.target.value))}>
              {visible.map((pixel) => <option key={pixel.id} value={pixel.id}>Pixel {pixel.id} · {pixel.latitude.toFixed(5)}° N, {Math.abs(pixel.longitude).toFixed(5)}° W</option>)}
            </select>
          </div>
          {point && <dl className="ev-readouts">
            <div><dt>Confidence</dt><dd>{confidenceNames[point.confidence]}</dd></div>
            <div><dt>Radiative power</dt><dd>{point.frp} <small>MW</small></dd></div>
            <div><dt>Scan × track</dt><dd>{point.scan} × {point.track} <small>km</small></dd></div>
            <div><dt>I4 brightness</dt><dd>{point.brightness} <small>K</small></dd></div>
          </dl>}
        </div></details>
      </section>

      <details className="instrument-disclosure ev-panel ev-imagery">
        <summary className="ev-panel-head"><span><span className="ev-kicker">Landsat 8 / OLI</span><span className="ev-record-title">Satellite imagery</span></span><time className="ev-time" dateTime="2018-11-08T18:45:00Z">~18:45 UTC</time></summary><div className="ev-imagery-content">
        <figure>
          {imageFailed ? <div className="ev-image-unavailable" role="status">
            <p>The Landsat image could not load. The detection records are still available.</p>
            <button ref={retryImage} className="ev-action" onClick={() => { setImageAttempt(value => value + 1); setImageFailed(false); }}>Retry Landsat image</button>
          </div> : <button ref={imageButton} className="ev-image-open" type="button" onClick={openImage} aria-label="Enlarge Landsat 8 image of the Camp Fire">
            <img src={imageURL} alt={imageAlt} onError={() => setImageFailed(true)} />
            <span><i className="ev-expand-icon" aria-hidden="true" />Enlarge image</span>
          </button>}
          <figcaption>
            <h3>Smoke and active burning</h3>
            <p>Shortwave infrared highlights the active fire in red. The smoke plume is visible in a scene acquired about 65 minutes before the VIIRS detections.</p>
            <p className="ev-credit">Joshua Stevens, NASA Earth Observatory, using USGS Landsat data. Published 10 November 2018.</p>
          </figcaption>
        </figure>
        <a className="ev-source-link" href={landsatSource} target="_blank" rel="noreferrer">Original NASA observation</a>
        </div></details>
    </div>

    <details className="instrument-disclosure ev-interpret">
      <summary>Reading the evidence</summary>
      <p>Each marker represents the centre of a pixel where VIIRS detected heat. Several pixels can belong to one fire. Clouds, coverage and viewing angle affect which pixels appear. Burned area, the number of fires and road safety require other evidence.</p>
    </details>
    <details className="instrument-disclosure ev-provenance">
      <summary>Source, filters and reproducibility</summary>
      <div className="ev-provenance-body">
        <p>Use the 2018 US Suomi NPP VIIRS standard archive, version {data.version}. Include pixels between {data.bounds.south.toFixed(2)} and {data.bounds.north.toFixed(2)}° N and between {Math.abs(data.bounds.west).toFixed(2)} and {Math.abs(data.bounds.east).toFixed(2)}° W, including the boundaries.</p>
        <p>Keep 8 November 2018 at 19:50 UTC. The default brief selects nominal and high confidence. The 21:30 observation falls after the 20:00 acquisition cutoff. Historical publication and responder receipt times for the detections are unknown. Symbol size is illustrative.</p>
        <p className="ev-source-links"><a href={data.source} target="_blank" rel="noreferrer">NASA FIRMS source CSV</a>
          <a href={fieldsSource} target="_blank" rel="noreferrer">VIIRS field definitions</a></p>
        <p className="ev-checksum"><strong>Source CSV SHA-256</strong> <code>{data.sha256}</code></p>
      </div>
    </details>
    <dialog ref={dialog} className="ev-lightbox" aria-labelledby={dialogTitleId} onClose={() => { imageMotion.current?.cancel(); imageMotion.current = null; closingImage.current = false; (imageButton.current ?? retryImage.current)?.focus(); }}
      onCancel={event => { event.preventDefault(); closeImage(); }}
      onClick={(event) => { if (event.target === dialog.current) closeImage(); }}>
      <div className="ev-lightbox-frame">
        <div><h2 id={dialogTitleId}>Camp Fire · Landsat 8</h2><button type="button" className="ev-action" onClick={closeImage}>Close image</button></div>
        <img src={imageURL} alt={imageAlt} onError={() => { setImageFailed(true); if (dialog.current?.open) dialog.current.close(); }} />
        <p>8 November 2018, ~18:45 UTC. Joshua Stevens, NASA Earth Observatory, using USGS Landsat data.</p>
      </div>
    </dialog>
  </article>;
}
