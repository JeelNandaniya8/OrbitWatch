import { useEffect, useId, useState } from 'react';
import './satellite-imagery.css';
import type {ImageReceipt} from './intelligenceBrief';

const layer = 'VIIRS_NOAA20_CorrectedReflectance_TrueColor';
const endpoint = 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi';
const earliest = '2020-04-25';
const yesterdayUTC = () => new Date(Date.now() - 86400000).toISOString().slice(0,10);

export function imageryURL(date: string) {
  const params = new URLSearchParams({
    SERVICE:'WMS', VERSION:'1.1.1', REQUEST:'GetMap', LAYERS:layer, STYLES:'',
    SRS:'EPSG:4326', BBOX:'68,7,98,37', WIDTH:'768', HEIGHT:'768', FORMAT:'image/jpeg', TIME:date
  });
  return endpoint + '?' + params.toString();
}

export default function SatelliteImagery({onReceipt}:{onReceipt:(value:ImageReceipt)=>void}) {
  const heading = useId();
  const dateId = useId();
  const [date,setDate] = useState(yesterdayUTC);
  const [requested,setRequested] = useState<{ date:string; attempt:number } | null>(null);
  const [status,setStatus] = useState<'idle'|'loading'|'loaded'|'failed'>('idle');
  useEffect(() => {
    if (status !== 'loading' || !requested) return;
    const timer = window.setTimeout(() => setStatus('failed'), 20000);
    return () => window.clearTimeout(timer);
  }, [status, requested]);
  const maxDate = yesterdayUTC();
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= earliest && date <= maxDate && Number.isFinite(Date.parse(date));
  function load() {
    if (!valid) return;
    setStatus('loading');
    setRequested(previous => ({date,attempt:(previous?.attempt ?? 0)+1}));
  }
  const url = requested ? imageryURL(requested.date) : null;
  return <><section className="satellite-imagery evidence-workspace" aria-labelledby={heading}>
    <header><p className="ev-kicker">NASA GIBS / NOAA-20</p><h2 id={heading}>Satellite imagery</h2>
      <p>VIIRS corrected reflectance, true color. Published daily imagery for the same regional window as the thermal detections.</p></header>
    <div className="imagery-controls"><label htmlFor={dateId}>Imagery date (UTC)<input id={dateId} type="date" min={earliest} max={maxDate} value={date} onChange={e=>setDate(e.target.value)}/></label>
      <button className="ev-action" type="button" onClick={load} disabled={!valid||status==='loading'}>{status==='loading'?'Loading imagery…':'Load satellite imagery'}</button></div>
    <p role="status" className="imagery-status">{status==='idle'?'Select a date to retrieve an image directly from NASA.':status==='loading'?'Requesting published imagery…':status==='failed'?'The image could not load. Try again or choose another date.':'Image returned by NASA GIBS. Coverage may be incomplete.'}</p>
    {requested&&url&&<figure className="imagery-result">
      {status!=='failed'&&<img key={requested.attempt} src={url} alt={'NOAA-20 VIIRS true-color daily imagery, regional extent 68–98 degrees east and 7–37 degrees north, '+requested.date} width={768} height={768} onLoad={()=>{setStatus('loaded');onReceipt({date:requested.date,url,loadedAt:new Date().toISOString()});}} onError={()=>setStatus('failed')} referrerPolicy="no-referrer"/>}
      <figcaption><span className="instrument-data">{requested.date} UTC · 68–98° E / 7–37° N</span><p>Imagery provided by NASA Global Imagery Browse Services (GIBS), part of NASA ESDIS. Daily composite, not an individual pass or a direct downlink.</p><a href={url} target="_blank" rel="noreferrer">Open original NASA image</a></figcaption>
    </figure>}
    <details className="instrument-disclosure"><summary>Imagery source and limitations</summary><div className="instrument-detail"><p>GIBS supplies a rendered WMS browse product, not the calibrated raw scientific files. Clouds, swath gaps and publication delays can affect coverage. A successful image response alone does not establish coverage or the presence of fire. The date and regional extent do not imply that this imagery and individual FIRMS detections were acquired simultaneously.</p><p>Original NOAA-20 VIIRS sensor files are distributed separately. The independent single-granule I1 processing result is shown separately below.</p><a href="https://registry.opendata.aws/noaa-jpss/" target="_blank" rel="noreferrer">NOAA JPSS Open Data</a><a href="https://worldview.earthdata.nasa.gov/" target="_blank" rel="noreferrer">NASA Worldview</a></div></details>
  </section>
  <section className="satellite-imagery evidence-workspace" aria-label="Processed VIIRS granule">
    <header><p className="ev-kicker">NOAA JPSS / INDEPENDENT PROCESSING</p><h2>Processed VIIRS granule</h2>
      <p>NOAA-20 · I1 reflectance · 1 December 2026, 06:28:17.8–06:29:42.3 UTC. Processed from the public NOAA archive, not received at our receiver.</p></header>
    <details className="instrument-disclosure"><summary>View processed image and provenance</summary><div className="instrument-detail">
      <figure className="imagery-result">
        <img src={import.meta.env.BASE_URL+'images/viirs-i1-20261201.png'} alt="Independently processed NOAA-20 VIIRS I1 grayscale reflectance; partial swath in the northeastern part of the regional extent; transparent areas have no valid data." width={768} height={768} loading="lazy"/>
        <figcaption><span className="instrument-data">768 × 768 · EPSG:4326 · 68–98° E / 7–37° N</span><p>7.66% of regional output pixels are valid (45,177 of 589,824). Transparent pixels are missing data, not zero reflectance. Grayscale represents clipped 0–100% I1 reflectance; nearest-neighbour resampling with a 4 km search radius.</p><p>Satpy 0.59.0 · Orbit 46818 · Processed 1 December 2026, 16:22 UTC. This single-band image is not a fire detection, full-colour product or evidence of the simulated downlink.</p>
        <a href={import.meta.env.BASE_URL+'images/viirs-i1-20261201.png'} download="noaa20-viirs-i1.png">Download processed PNG</a>
        <a href={import.meta.env.BASE_URL+'data/viirs-i1-20261201.json'} download="viirs-provenance.json">Download scientific provenance</a>
        <a href="https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/46690228246" target="_blank" rel="noreferrer">Scientific validation run</a></figcaption>
      </figure>
    </div></details>
  </section></>;
}
