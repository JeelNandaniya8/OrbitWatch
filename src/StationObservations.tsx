import { useEffect, useId, useRef, useState } from 'react';
import { fetchSatnogsSnapshot, type NoradId, type ObservationStatus, type SatnogsSnapshot } from './satnogs';
import './station-observations.css';

const names: Record<NoradId,string> = {43013:'NOAA-20',25544:'ISS'};
const labels: Record<ObservationStatus,string> = {good:'Good',bad:'Bad',failed:'Failed',future:'Scheduled at retrieval',unknown:'Unknown','non-vetted':'Not vetted'};
const utc = (value:string) => new Date(value).toISOString().replace('T',' ').replace(/\.\d+Z$/,' UTC');

export default function StationObservations({snapshot,onSnapshot}:{snapshot:SatnogsSnapshot|null;onSnapshot:(value:SatnogsSnapshot)=>void}) {
  const heading = useId();
  const selector = useId();
  const [satellite,setSatellite] = useState<NoradId>(43013);
  const [selected,setSelected] = useState(0);
  const [loading,setLoading] = useState(false);
  const [failed,setFailed] = useState(false);
  const active = useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
  async function load() {
    if(active.current) return;
    const controller = new AbortController();
    active.current=controller;
    setLoading(true);setFailed(false);
    const timer=window.setTimeout(()=>controller.abort(),28000);
    try {
      const data=await fetchSatnogsSnapshot(controller.signal);
      if(active.current===controller){onSnapshot(data);setSelected(0);}
    } catch {
      if(active.current===controller)setFailed(true);
    } finally {
      window.clearTimeout(timer);
      if(active.current===controller){active.current=null;setLoading(false);}
    }
  }
  const dataset=snapshot?.datasets.find(d=>d.noradId===satellite);
  const observations=dataset?.observations??[];
  const point=observations[selected];
  const stationCount=new Set(observations.map(p=>p.stationId)).size;
  return <section className="station-observations" aria-labelledby={heading}>
    <header className="station-head"><div><p className="eyebrow">SATNOGS NETWORK</p>
      <h2 id={heading}>Ground station observations</h2>
      <p>Public community reception records, separate from OrbitWatch's predicted contact windows.</p></div>
      <button className="secondary" type="button" onClick={load} disabled={loading}>{loading?'Retrieving records…':snapshot?'Refresh station observations':'Load station observations'}</button>
    </header>
    <div role="status" className="station-status">{loading?'Retrieving public records through AWS…':failed?(snapshot?'Refresh failed. Showing previous snapshot.':'Records unavailable. Try again.'):!snapshot?'Load on demand. No automatic polling.':null}</div>
    {snapshot&&<>
      <label className="station-select">Observation dataset<select value={satellite} onChange={e=>{setSatellite(Number(e.target.value) as NoradId);setSelected(0);}}>
        <option value={43013}>NOAA-20 · all statuses</option><option value={25544}>ISS · good records only</option>
      </select></label>
      {snapshot.unavailableNoradIds.length>0&&<p className="station-note">Unavailable: {snapshot.unavailableNoradIds.map(id=>names[id]).join(', ')}. Retry to retrieve missing records.</p>}
      {dataset&&<>
        <div className="station-count"><strong>{observations.length}</strong><span>returned records · {stationCount} distinct station IDs</span></div>
        <p className="station-note instrument-data">Retrieved {utc(dataset.fetchedAt)}{dataset.rejectedRows>0?' · '+dataset.rejectedRows+' rejected rows':''}</p>
        <div className="station-tallies">{(Object.keys(labels) as ObservationStatus[]).filter(status=>observations.some(p=>p.status===status)).map(status=><span key={status} data-status={status}>{labels[status]} <strong>{observations.filter(p=>p.status===status).length}</strong></span>)}</div>
        <p className="station-note">{dataset.filter==='good'?'ISS results are filtered to good observations, not a reception success rate.':'NOAA-20 results include unsuccessful and scheduled observations.'} Up to 25 records from one API page, not the full network history.</p>
        {observations.length>0?<details className="instrument-disclosure"><summary>Inspect station records</summary><div className="instrument-detail">
          <label htmlFor={selector}>Observation</label><select id={selector} value={selected} onChange={e=>setSelected(Number(e.target.value))}>
            {observations.map((p,i)=><option key={p.id} value={i}>{labels[p.status]} · {p.stationName} · {p.start.slice(0,10)}</option>)}
          </select>
          {point&&<><dl className="station-readouts">
            <div><dt>Station</dt><dd>{point.stationName} (#{point.stationId})</dd></div>
            <div><dt>Network status</dt><dd data-status={point.status}>{labels[point.status]}</dd></div>
            <div><dt>Window start</dt><dd className="instrument-data">{utc(point.start)}</dd></div>
            <div><dt>Window end</dt><dd className="instrument-data">{utc(point.end)}</dd></div>
            <div><dt>Reported peak elevation</dt><dd className="instrument-data">{point.maxElevationDeg===null?'Unavailable':point.maxElevationDeg.toFixed(1)+'°'}</dd></div>
            <div><dt>Waterfall / decoded data</dt><dd>{point.hasWaterfall?'Available':'Not reported'} / {point.hasDecodedData?'Reported':'Not reported'}</dd></div>
          </dl><a href={'https://network.satnogs.org/observations/'+point.id+'/'} target="_blank" rel="noreferrer">Open original SatNOGS observation #{point.id}</a></>}
        </div></details>:<p>No records returned for this dataset.</p>}
      </>}
    </>}
    <details className="instrument-disclosure"><summary>Source and limitations</summary><div className="instrument-detail"><p>Source: SatNOGS Network. Statuses are reported by the network at retrieval; scheduled observations are not completed contacts. A good observation or decoded data flag does not establish delivery of a scientific payload. OrbitWatch has no direct ground station connection or control, and does not reserve contacts through this service.</p><a href="https://network.satnogs.org/" target="_blank" rel="noreferrer">SatNOGS Network</a></div></details>
  </section>;
}
