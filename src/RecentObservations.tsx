import { useEffect, useId, useRef, useState } from 'react';
import { fetchFirmsSnapshot, type FirmsSnapshot } from './firms';
import { downloadFile } from './mission';
import './recent-observations.css';

const confidenceNames = { l: 'Low', n: 'Nominal', h: 'High' };
const utc = (value: string) => new Date(value).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
const x = (longitude: number) => 56 + (longitude - 68) / 30 * 480;
const y = (latitude: number) => 20 + (37 - latitude) / 30 * 280;

export default function RecentObservations({snapshot,onSnapshot}:{snapshot:FirmsSnapshot|null;onSnapshot:(value:FirmsSnapshot)=>void}) {
  const heading = useId();
  const selector = useId();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState(0);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);

  async function refresh() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setLoading(true);
    setError(false);
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
      const result = await fetchFirmsSnapshot(controller.signal);
      if (active.current === controller) {
        onSnapshot(result);
        setSelected(0);
      }
    } catch {
      if (active.current === controller) setError(true);
    } finally {
      window.clearTimeout(timer);
      if (active.current === controller) { active.current = null; setLoading(false); }
    }
  }

  const point = snapshot?.observations[selected];
  const latest = snapshot?.observations.reduce<string | null>((best, item) =>
    !best || Date.parse(item.acquiredAt) > Date.parse(best) ? item.acquiredAt : best, null);
  function exportData() {
    if (!snapshot) return;
    downloadFile('orbitwatch-noaa20-observations.geojson', JSON.stringify({
      type: 'FeatureCollection',
      metadata: { source: snapshot.source, dataset: snapshot.dataset, fetchedAt: snapshot.fetchedAt,
        bounds: snapshot.bounds, totalObservations: snapshot.totalObservations, returnedObservations: snapshot.returnedObservations,
        rejectedRows: snapshot.rejectedRows, dayRange: snapshot.dayRange, groundStation: snapshot.groundStation },
      features: snapshot.observations.map(p => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: [p.longitude, p.latitude] },
        properties: { acquiredAt: p.acquiredAt, confidence: p.confidence, frpMW: p.frpMW,
          satellite: snapshot.satellite, instrument: snapshot.instrument }
      }))
    }, null, 2), 'application/geo+json');
  }

  return <section className="recent-observations evidence-workspace" aria-labelledby={heading}>
    <header className="recent-head">
      <div>
        <p className="ev-kicker">NASA FIRMS / NOAA-20</p>
        <h2 id={heading}>Recent satellite observations</h2>
        <p>Near-real-time VIIRS thermal detections across a regional window around India. Independent of the historical archive and simulated mission.</p>
      </div>
      <button type="button" className="ev-action" onClick={refresh} disabled={loading}>
        {loading ? 'Retrieving observations…' : snapshot ? 'Refresh observations' : 'Load observations'}
      </button>
    </header>
    <div role="status" aria-live="polite" className="recent-status">
      {loading ? 'Requesting NASA FIRMS through AWS…' : error ? (snapshot ? 'Refresh failed. Previous snapshot retained; check its timestamps.' : 'Observations unavailable. Try again. The historical archive still works.') : !snapshot ? 'Load published observations on demand. No automatic polling.' : null}
    </div>
    {snapshot && <>
      <div className="recent-count"><strong>{snapshot.totalObservations}</strong><span>thermal detection records</span></div>
      <p className="recent-time">Retrieved {utc(snapshot.fetchedAt)}{latest && <> · Latest acquisition {utc(latest)}</>}</p>
      <p className="recent-time">{snapshot.returnedObservations} of {snapshot.totalObservations} records returned{snapshot.rejectedRows > 0 && <> · {snapshot.rejectedRows} rejected rows</>}</p>
      {snapshot.observations.length > 0 ? <>
        <div className="recent-plot">
          <svg viewBox="0 0 560 334" role="img" aria-label="Longitude and latitude plot of returned thermal detections. This is a coordinate plot, not a geographic basemap. Use the observation selector for exact values.">
            {[68,78,88,98].map(n => <g key={n}><line x1={x(n)} x2={x(n)} y1="20" y2="300"/><text x={x(n)} y="320" textAnchor="middle">{n}°E</text></g>)}
            {[7,17,27,37].map(n => <g key={n}><line x1="56" x2="536" y1={y(n)} y2={y(n)}/><text x="46" y={y(n)+4} textAnchor="end">{n}°N</text></g>)}
            {snapshot.observations.map((p,i) => <circle key={i} cx={x(p.longitude)} cy={y(p.latitude)} r={i === selected ? 5 : 2.7} className={i === selected ? 'recent-point-selected' : 'recent-point'} data-confidence={p.confidence} onClick={() => setSelected(i)}/>)}
          </svg>
        </div>
        <details className="instrument-disclosure">
          <summary>Inspect returned observations</summary>
          <div className="instrument-detail">
            <label htmlFor={selector}>Observation</label>
            <select id={selector} value={selected} onChange={event => setSelected(Number(event.target.value))}>
              {snapshot.observations.map((p,i) => <option key={i} value={i}>{i+1} · {p.latitude.toFixed(5)}° N, {p.longitude.toFixed(5)}° E</option>)}
            </select>
            {point && <dl className="ev-readouts">
              <div><dt>Acquired (UTC)</dt><dd>{utc(point.acquiredAt)}</dd></div>
              <div><dt>Confidence</dt><dd>{confidenceNames[point.confidence]}</dd></div>
              <div><dt>Radiative power</dt><dd>{point.frpMW} MW</dd></div>
            </dl>}
            <button className="ev-action" type="button" onClick={exportData}>Export returned GeoJSON</button>
          </div>
        </details>
      </> : <p>No thermal detections were returned for this request. This does not establish that the region is fire-free.</p>}
    </>}
    <details className="instrument-disclosure">
      <summary>Source and interpretation</summary>
      <div className="instrument-detail">
        <p>NASA FIRMS VIIRS_NOAA20_NRT · 1-day request · 68–98° E, 7–37° N. Acquisition and retrieval times are distinct. The service returns up to 200 records, not a complete map when the total is larger.</p>
        <p>Thermal detections can include non-wildfire heat sources; multiple pixels may represent one event. Published near-real-time data can be delayed. Ground Station is not connected; this is not a direct satellite downlink.</p>
        <a className="ev-source-link" href="https://firms.modaps.eosdis.nasa.gov/" target="_blank" rel="noreferrer">NASA FIRMS</a>
      </div>
    </details>
  </section>;
}
