import {useEffect,useMemo,useState} from 'react';
import Globe from './Globe';
import {SATELLITES,FEED_URL,parseFeed,parseRecord,makeModel,epochState,predictWindows,contactPlan,type OrbitFeed,type OrbitRecord} from './liveOrbit';
import {formatDuration,downloadFile} from './mission';
const utc=(t:number)=>new Date(t*1000).toISOString().replace('T',' ').slice(0,19)+' UTC';
const cacheKey='orbitwatch-current-elements-v1';
function cached():OrbitFeed|null{try{const value=localStorage.getItem(cacheKey);return value?parseFeed(JSON.parse(value)):null;}catch{return null;}}
export default function LiveTracker(){
 const [feed,setFeed]=useState<OrbitFeed|null>(cached),[id,setId]=useState<number>(43013),[now,setNow]=useState(Date.now()/1000),[loading,setLoading]=useState(false),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0),[imported,setImported]=useState<OrbitRecord|null>(null),[size,setSize]=useState(3),[rate,setRate]=useState(.1);
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()/1000),1000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{
  let disposed=false;
  const controller=new AbortController(),timer=window.setTimeout(()=>controller.abort(),12000);
  let fallbackController:AbortController|undefined, fallbackTimer:number|undefined;
  setLoading(true);setNotice('');
  const load=async()=>{
   try{
    const response=await fetch(FEED_URL,{signal:controller.signal,cache:'no-cache'});
    if(!response.ok)throw Error('Snapshot unavailable');
    const value=parseFeed(await response.json());
    if(!value.records.length)throw Error('Snapshot has no usable records');
    if(disposed)return;
    setFeed(value);try{localStorage.setItem(cacheKey,JSON.stringify(value));}catch{}
    setNotice('Shared orbital feed loaded.');
   }catch{
    if(disposed)return;
    try{
     fallbackController=new AbortController();
     fallbackTimer=window.setTimeout(()=>fallbackController?.abort(),8000);
     const response=await fetch('./data/current-orbits.json',{signal:fallbackController.signal});
     if(!response.ok)throw Error('Bundled snapshot unavailable');
     const value=parseFeed(await response.json());
     if(!value.records.length)throw Error('Bundled snapshot has no usable records');
     if(disposed)return;
     setFeed(previous=>previous&&Date.parse(previous.attemptedAt)>Date.parse(value.attemptedAt)?previous:value);
     setNotice('Shared feed unavailable. Using a saved orbital snapshot; check the element epoch.');
    }catch{if(!disposed)setNotice('Feed unavailable. Previously cached or manually imported elements can still be used.');}
   }finally{clearTimeout(timer);if(fallbackTimer!==undefined)clearTimeout(fallbackTimer);if(!disposed)setLoading(false);}
  };
  void load();
  return()=>{disposed=true;clearTimeout(timer);if(fallbackTimer!==undefined)clearTimeout(fallbackTimer);controller.abort();fallbackController?.abort();};
 },[refresh]);
 const record=imported?.id===id?imported:feed?.records.find(r=>r.id===id);
 const quality=record?epochState(record.epoch,now):'expired';
 const usable=record&&quality!=='expired'?record:null;
 const model=useMemo(()=>usable?makeModel(usable):null,[usable]);
 const position=useMemo(()=>{try{return model?.positionAt(now)||null;}catch{return null;}},[model,now]);
 const bucket=Math.floor(now/300)*300;
 const windows=useMemo(()=>{try{return model?predictWindows(model,bucket,86400):[];}catch{return[];}},[model,bucket]);
 const next=windows.find(p=>p.set>now),plan=next?contactPlan(next,size,rate,now):null;
 const selected=SATELLITES.find(s=>s.id===id)!;
 const importFile=async(file:File|undefined)=>{if(!file)return;try{if(file.size>100000)throw Error('File too large');const raw=JSON.parse(await file.text());const row=Array.isArray(raw)?raw.find(r=>Number(r.NORAD_CAT_ID)===id):raw;const value=parseRecord(row,id,new Date().toISOString());setImported(value);setNotice('Imported elements for '+selected.name+'.');}catch{setNotice('Import failed: use CelesTrak GP JSON for the selected satellite.');}};
 const exportPlan=()=>{if(!usable||!position||!next||!plan)return;downloadFile('orbitwatch-contact-plan.json',JSON.stringify({mode:'Predicted contact simulation, not scheduled',satellite:selected,elementEpochUTC:new Date(usable.epoch*1000).toISOString(),generatedUTC:new Date(now*1000).toISOString(),observer:'Fictional Ahmedabad receiver, 10 degree elevation mask',position,window:next,assumptions:{sizeMB:size,rateMBps:rate,setupSeconds:60},delivery:plan},null,2),'application/json');};
 return <section className="live-tracker">
 <header className="live-title"><div><p className="eyebrow">ORBITAL OPERATIONS / CURRENT ELEMENTS</p><h1>Satellite tracker<span>.</span></h1><p>Current-time SGP4 predictions from published orbital elements. Not live telemetry or a booked contact.</p></div><button className="secondary" disabled={loading} onClick={()=>setRefresh(v=>v+1)}>{loading?'Loading…':'Refresh cached feed'}</button></header>
 <div className="live-satellites" aria-label="Choose satellite">{SATELLITES.map(s=><button key={s.id} aria-pressed={id===s.id} onClick={()=>setId(s.id)}><small>NORAD {s.id}</small><strong>{s.name}</strong><span>{s.type}</span></button>)}</div>
 <div className="live-source" role="status"><strong>{quality==='recent'?'Recent elements':quality==='stale'?'Stale elements — reduced confidence':record?'Expired elements — tracking paused':'Awaiting orbital elements'}</strong><span>{notice}</span><small>{record?'Epoch: '+utc(record.epoch)+' · '+(imported===record?'User-imported file':'CelesTrak cached feed'):'No current elements for '+selected.name+'.'}{feed?' · Feed checked '+utc(Date.parse(feed.attemptedAt)/1000):''}</small></div>
 <div className="live-grid"><div className="live-map"><div className="live-map-stage">{model&&position?<Globe key={id+'-'+record?.epoch} time={now} model={model}/>:<div className="live-empty"><h2>Orbital data required</h2><p>Refresh the cached feed or import the selected satellite’s official GP JSON. The original mission replay is still available.</p></div>}</div>
 <dl className="live-metrics">{[['Altitude',position?position.altitude.toFixed(0)+' km':'—'],['Elevation',position?position.elevation.toFixed(1)+'°':'—'],['Azimuth',position?position.azimuth.toFixed(1)+'°':'—'],['Range',position?position.range.toFixed(0)+' km':'—'],['Latitude',position?position.latitude.toFixed(2)+'°':'—'],['Longitude',position?position.longitude.toFixed(2)+'°':'—']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>
 <aside className="live-plan"><p className="eyebrow">AHMEDABAD / 10° MASK</p><h2>Next contact planner</h2><p className="live-clock">{utc(now)}</p><div className="live-countdown"><small>{next?(now>=next.rise?'Window closes in':'Next predicted visibility in'):'Next 24 hours'}</small><strong>{next?formatDuration((now>=next.rise?next.set:next.rise)-now):'—'}</strong></div>
 {next&&<p>{utc(next.rise)} – {utc(next.set)}<br/>Sampled peak elevation {next.peakElevation.toFixed(1)}°</p>}
 <label>Training payload<select value={size} onChange={e=>setSize(Number(e.target.value))}><option value={3}>Detection brief · 3 MB</option><option value={27}>Brief + image · 27 MB</option></select></label>
 <label>Assumed throughput: {rate.toFixed(2)} MB/s<input type="range" min=".05" max=".2" step=".01" value={rate} onChange={e=>setRate(Number(e.target.value))}/></label>
 {plan&&<div className="live-plan-outcome" data-fits={plan.fits}><strong>{plan.fits?'Fits predicted window':'Does not fit predicted window'}</strong><span>{plan.capacityMB.toFixed(2)} MB estimated capacity after setup</span><span>{plan.fits?'Estimated completion '+utc(plan.completion):'No complete delivery predicted'}</span></div>}
 <button className="primary" disabled={!plan||!position} onClick={exportPlan}>Export simulated contact plan</button><small>Assumed 60 s setup. Geometry only; no RF, authorization or actual transfer.</small></aside></div>
 <section className="live-windows"><h2>Predicted visibility windows</h2><p>Next 24 hours, up to eight windows; 15-second samples with refined crossings. Active window start may be clipped to calculation time.</p>{windows.filter(p=>p.set>now).length?<div className="live-table-wrap"><table><thead><tr><th>Opens UTC</th><th>Closes UTC</th><th>Duration</th><th>Peak</th></tr></thead><tbody>{windows.filter(p=>p.set>now).map(p=><tr key={p.rise}><td>{utc(p.rise)}</td><td>{utc(p.set)}</td><td>{formatDuration(p.set-p.rise)}</td><td>{p.peakElevation.toFixed(1)}°</td></tr>)}</tbody></table></div>:<p>No usable prediction windows to display.</p>}</section>
 <details className="live-import"><summary>Orbital data source & manual import</summary><p>The shared feed is refreshed by GitHub Actions every six hours, subject to CelesTrak availability. Coordinates are calculated locally every second; orbital records are not measured in real time. Records older than 48 hours are flagged, and older than seven days are blocked.</p><a href={'https://celestrak.org/NORAD/elements/gp.php?CATNR='+id+'&FORMAT=JSON'} target="_blank" rel="noreferrer">Official CelesTrak GP JSON for {selected.name}</a><label>Import downloaded JSON<input type="file" accept=".json,application/json" onChange={e=>{void importFile(e.target.files?.[0]);e.target.value='';}}/></label></details>
 </section>;
}
