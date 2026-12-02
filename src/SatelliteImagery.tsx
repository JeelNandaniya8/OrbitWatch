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

type PixelWindow = {x:number;y:number;width:number;height:number};

function validPixelWindow(image: HTMLImageElement): PixelWindow | null {
  const width=image.naturalWidth, height=image.naturalHeight;
  if(!width||!height) return null;
  try {
    const canvas=document.createElement('canvas');
    canvas.width=width; canvas.height=height;
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context) return null;
    context.drawImage(image,0,0);
    const {data}=context.getImageData(0,0,width,height);
    let left=width,top=height,right=-1,bottom=-1;
    for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
      if(data[(y*width+x)*4+3]===0) continue;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<left||bottom<top) return null;
    const pad=8;
    const x=Math.max(0,left-pad),y=Math.max(0,top-pad);
    return {x,y,width:Math.min(width,right+1+pad)-x,height:Math.min(height,bottom+1+pad)-y};
  } catch { return null; }
}

function ProcessedGranulePreview() {
  const [crop,setCrop]=useState<PixelWindow|null>(null);
  const [regional,setRegional]=useState(false);
  const [failed,setFailed]=useState(false);
  const cropped=!!crop&&!regional&&!failed;
  const source=import.meta.env.BASE_URL+'images/viirs-i1-20261201.png';
  return <div style={{display:'grid',gap:12}}>
    <div style={{display:'flex',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12}}>
      <span className="instrument-data">{cropped?'Observation detail':'Regional extent'} · 7.66% regional coverage</span>
      {crop&&<button className="ev-action" type="button" onClick={()=>setRegional(value=>!value)}>{regional?'Show observation detail':'Show full region'}</button>}
    </div>
    <div style={{position:'relative',overflow:'hidden',width:'100%',maxWidth:768,aspectRatio:cropped&&crop?crop.width+'/'+crop.height:'1',border:'1px solid var(--hairline)',borderRadius:12,background:'var(--color-canvas)'}}>
      {!failed&&<img src={source} alt="NOAA-20 VIIRS I1 grayscale reflectance; transparent pixels have no valid data." width={768} height={768} loading="lazy"
        onLoad={event=>setCrop(validPixelWindow(event.currentTarget))} onError={()=>setFailed(true)}
        style={cropped&&crop?{position:'absolute',width:(768/crop.width*100)+'%',maxWidth:'none',height:'auto',left:(-crop.x/crop.width*100)+'%',top:(-crop.y/crop.height*100)+'%',border:0,borderRadius:0,aspectRatio:'1'}:{width:'100%',height:'auto',border:0,borderRadius:0}}/>}
      {failed&&<p role="status" style={{padding:16}}>Processed image unavailable. Use the original file link below to retry.</p>}
    </div>
    {cropped&&crop&&<p>Detail of valid observations, enlarged for viewing. Approximate extent: {(68+crop.x*30/768).toFixed(2)}–{(68+(crop.x+crop.width)*30/768).toFixed(2)}° E / {(37-(crop.y+crop.height)*30/768).toFixed(2)}–{(37-crop.y*30/768).toFixed(2)}° N. No missing pixels have been filled.</p>}
  </div>;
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
        <ProcessedGranulePreview/>
        <figcaption><span className="instrument-data">768 × 768 · EPSG:4326 · 68–98° E / 7–37° N</span><p>7.66% of the original regional output pixels are valid (45,177 of 589,824). The observation detail is a display-only crop; the original regional PNG is unchanged. Transparent pixels are missing data, not zero reflectance. Grayscale represents clipped 0–100% I1 reflectance; nearest-neighbour resampling with a 4 km search radius.</p><p>Satpy 0.59.0 · Orbit 46818 · Processed 1 December 2026, 16:22 UTC. This single-band image is not a fire detection, full-colour product or evidence of the simulated downlink.</p>
        <a href={import.meta.env.BASE_URL+'images/viirs-i1-20261201.png'} download="noaa20-viirs-i1.png">Download processed PNG</a>
        <a href={import.meta.env.BASE_URL+'data/viirs-i1-20261201.json'} download="viirs-provenance.json">Download scientific provenance</a>
        <a href="https://github.com/JeelNandaniya8/OrbitWatch/actions/runs/46690228246" target="_blank" rel="noreferrer">Scientific validation run</a></figcaption>
      </figure>
    </div></details>
  </section></>;
}
