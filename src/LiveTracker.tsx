import NetworkPlanner from './NetworkPlanner';
import IntelligenceBrief from './IntelligenceBrief';
import type {FirmsSnapshot} from './firms';
import type {SatnogsSnapshot} from './satnogs';
import type {ImageReceipt} from './intelligenceBrief';
import StationObservations from './StationObservations';
import {useEffect,useMemo,useState} from 'react';
import Globe from './Globe';
import {SATELLITES,FEED_URL,parseFeed,parseRecord,makeModel,epochState,mergeOrbitFeeds,contactPlan,type OrbitFeed,type OrbitRecord} from './liveOrbit';
import {formatDuration,downloadFile} from './mission';
import {downloadReportPdf,saveHistory,type Report} from './missionReports';
import {RECEIVERS,SCENARIOS,compareContacts,type Candidate} from './contactStrategy';
const utc=(t:number)=>new Date(t*1000).toISOString().replace('T',' ').slice(0,19)+' UTC';
const cacheKey='orbitwatch-current-elements-v1';
function cached():OrbitFeed|null{try{const value=localStorage.getItem(cacheKey);return value?parseFeed(JSON.parse(value)):null;}catch{return null;}}
export default function LiveTracker({firms,stations,imagery,onStations,onArchive}:{firms:FirmsSnapshot|null;stations:SatnogsSnapshot|null;imagery:ImageReceipt|null;onStations:(value:SatnogsSnapshot)=>void;onArchive:()=>void}){
 const [feed,setFeed]=useState<OrbitFeed|null>(cached),[id,setId]=useState<number>(43013),[now,setNow]=useState(Date.now()/1000),[loading,setLoading]=useState(false),[notice,setNotice]=useState(''),[refresh,setRefresh]=useState(0),[imported,setImported]=useState<OrbitRecord|null>(null),[size,setSize]=useState(3),[rate,setRate]=useState(.1),[receiverIndex,setReceiverIndex]=useState(0),[scenarioIndex,setScenarioIndex]=useState(0),[deadline,setDeadline]=useState(()=>Date.now()/1000+SCENARIOS[0].hours*3600),[chosenRise,setChosenRise]=useState<number|null>(null),[historyNotice,setHistoryNotice]=useState('');
 const receiver=RECEIVERS[receiverIndex],scenario=SCENARIOS[scenarioIndex];
 const selectScenario=(index:number)=>{const next=SCENARIOS[index];setScenarioIndex(index);setSize(next.size);setDeadline(Date.now()/1000+next.hours*3600);setChosenRise(null);};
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
    setFeed(previous=>mergeOrbitFeeds(previous,value));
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
     setFeed(previous=>mergeOrbitFeeds(previous,value));
     setNotice('Shared feed unavailable. Using a saved orbital snapshot; check the element epoch.');
    }catch{if(!disposed)setNotice('Feed unavailable. Previously cached or manually imported elements can still be used.');}
   }finally{clearTimeout(timer);if(fallbackTimer!==undefined)clearTimeout(fallbackTimer);if(!disposed)setLoading(false);}
  };
  void load();
  return()=>{disposed=true;clearTimeout(timer);if(fallbackTimer!==undefined)clearTimeout(fallbackTimer);controller.abort();fallbackController?.abort();};
 },[refresh]);
 useEffect(()=>{const timer=window.setInterval(()=>setRefresh(v=>v+1),15*60*1000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{if(feed)try{localStorage.setItem(cacheKey,JSON.stringify(feed));}catch{}},[feed]);
 const record=imported?.id===id?imported:feed?.records.find(r=>r.id===id);
 const quality=record?epochState(record.epoch,now):'expired';
 const usable=record&&quality!=='expired'?record:null;
 const model=useMemo(()=>usable?makeModel(usable,receiver):null,[usable,receiver]);
 const position=useMemo(()=>{try{return model?.positionAt(now)||null;}catch{return null;}},[model,now]);
 const bucket=Math.floor(now/300)*300;
 const [prediction,setPrediction]=useState<{key:string;result:Candidate[];error:boolean}>({key:'',result:[],error:false});
 const request=useMemo(()=>{
  const records=new Map((feed?.records??[]).map(r=>[r.id,r]));if(imported)records.set(imported.id,imported);
  return {records:[...records.values()],receiver,bucket};
 },[feed,imported,receiver,bucket]);
 const predictionKey=JSON.stringify(request);
 const predicting=prediction.key!==predictionKey;
 useEffect(()=>{
  let disposed=false;
  let worker:Worker|undefined;
  let settled=false,timeout:number|undefined;
  const finish=(result:Candidate[],error=false)=>{if(disposed||settled)return;settled=true;if(timeout!==undefined)window.clearTimeout(timeout);setPrediction({key:predictionKey,result,error});};
  const fallback=()=>{import('./predictionJob').then(m=>{if(!disposed)finish(m.calculatePredictions(request));}).catch(()=>finish([],true));};
  try{worker=new Worker(new URL('./prediction.worker.ts',import.meta.url),{type:'module'});
   worker.onmessage=(event:MessageEvent<Candidate[]>)=>{finish(event.data);worker?.terminate();};
   worker.onerror=()=>{worker?.terminate();fallback();};
   worker.postMessage(request);
  }catch{fallback();}
  timeout=window.setTimeout(()=>{worker?.terminate();finish([],true);},20000);
  return()=>{disposed=true;window.clearTimeout(timeout);worker?.terminate();};
 },[request,predictionKey]);
 const candidates=predicting?[]:prediction.result;
 const comparisons=compareContacts(candidates,size,rate,now,deadline);
 const recommended=comparisons.find(r=>r.recommendable);
 const windows=usable?candidates.find(r=>r.record.id===id)?.windows??[]:[];
 const next=windows.find(p=>p.set>now&&chosenRise!==null&&Math.abs(p.rise-chosenRise)<1)||windows.find(p=>p.set>now),plan=next?contactPlan(next,size,rate,now):null;
 const chooseReceiver=(index:number)=>{setReceiverIndex(index);setChosenRise(null);};
 const chooseSatellite=(id:number)=>{setId(id);setChosenRise(null);};
 const selected=SATELLITES.find(s=>s.id===id)!;
 const budgetExpired=now>=deadline;
 const restartBudget=()=>{setDeadline(Date.now()/1000+scenario.hours*3600);setChosenRise(null);};
 const importFile=async(file:File|undefined)=>{if(!file)return;try{if(file.size>100000)throw Error('File too large');const raw=JSON.parse(await file.text());const row=Array.isArray(raw)?raw.find(r=>Number(r.NORAD_CAT_ID)===id):raw;const value=parseRecord(row,id,new Date().toISOString());setImported(value);setNotice('Imported elements for '+selected.name+'.');}catch{setNotice('Import failed: use CelesTrak GP JSON for the selected satellite.');}};
 const buildPlanReport=():Report|null=>!usable||!position||!next||!plan?null:{kind:'plan',title:scenario.name+' contact plan',generated:new Date().toISOString(),outcome:!plan.fits?'incomplete':plan.completion<=deadline?'on-time':'late',satellite:selected.name,receiver:receiver.name+' (fictional)',payloadMB:size,capacityMB:plan.capacityMB,rate,lines:[
  'Training exercise only. No real disaster imagery, sensor tasking or RF availability is asserted.',
  'Element epoch: '+utc(usable.epoch)+' ('+quality+'); source: '+(imported===usable?'User imported GP JSON':'CelesTrak cached GP JSON'),
  'Predicted window opens: '+utc(next.rise),'Predicted window closes: '+utc(next.set),
  'Briefing deadline: '+utc(deadline),'Estimated completion: '+(plan.fits?utc(plan.completion):'No complete file predicted'),
  'Assumed setup: 60 s; elevation mask: 10 deg; receiver height: 0 km.',
  'Receiver coordinates: '+receiver.latitude+', '+receiver.longitude,
  'No contact scheduled, no live telemetry or actual transfer. SGP4 via satellite.js 6.0.1.'
 ]};
 const savePlan=()=>{const report=buildPlanReport();if(!report)return;try{setHistoryNotice(saveHistory(report)?'Saved predicted plan to local history.':'This plan is already saved.');}catch{setHistoryNotice('Browser storage unavailable. PDF download still works.');}};
 const exportPlan=()=>{if(!usable||!position||!next||!plan)return;downloadFile('orbitwatch-contact-plan.json',JSON.stringify({mode:'Predicted contact simulation, not scheduled',satellite:selected,elementEpochUTC:new Date(usable.epoch*1000).toISOString(),generatedUTC:new Date(now*1000).toISOString(),observer:{...receiver,fictional:true,elevationMaskDegrees:10},scenario:{name:scenario.name,trainingOnly:true,briefingDeadlineUTC:utc(deadline)},position,window:next,assumptions:{sizeMB:size,rateMBps:rate,setupSeconds:60},delivery:plan},null,2),'application/json');};
 return <section className="live-tracker">
 <header className="live-title"><div><p className="eyebrow">ORBITAL OPERATIONS</p><h1>Satellite tracker</h1><p>Current-time SGP4 predictions. Not live telemetry or a booked contact.</p><p className="live-clock instrument-data"><time dateTime={new Date(now*1000).toISOString()}>{utc(now)}</time></p></div></header>
 <div className="tracker-freshness" role="status"><strong>{quality==='recent'?'Recent orbital elements':quality==='stale'?'Stale elements — reduced confidence':record?'Expired elements — tracking paused':loading?'Loading orbital elements…':'Orbital elements unavailable'}</strong>{quality!=='recent'&&notice&&<span>{notice}</span>}</div>
 <div className="live-grid"><div className="live-map"><div className="live-map-stage">{model&&position?<Globe key={id+'-'+record?.epoch+'-'+receiver.name} time={now} model={model}/>:<div className="live-empty"><h2>Orbital data required</h2><p>Open Orbital data source &amp; manual import below to refresh the feed or import official GP JSON. The original mission replay is still available.</p></div>}</div>
 <details className="instrument-disclosure live-telemetry"><summary>Orbital telemetry</summary><dl className="live-metrics">{[['Altitude',position?position.altitude.toFixed(0)+' km':'—'],['Elevation',position?position.elevation.toFixed(1)+'°':'—'],['Azimuth',position?position.azimuth.toFixed(1)+'°':'—'],['Range',position?position.range.toFixed(0)+' km':'—'],['Latitude',position?position.latitude.toFixed(2)+'°':'—'],['Longitude',position?position.longitude.toFixed(2)+'°':'—']].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></details></div>
 <aside className="live-plan"><h2>Next contact planner</h2><p className="tracker-context">{selected.name} · {receiver.name} (fictional receiver)</p><div className="live-countdown"><small>{next?(now>=next.rise?'Window closes in':'Next predicted visibility in'):predicting?'Calculating predicted visibility':prediction.error?'Prediction unavailable':'No usable window in next 24 hours'}</small><strong>{next?formatDuration((now>=next.rise?next.set:next.rise)-now):'—'}</strong></div>
 {next&&<p className="instrument-data tracker-window">{utc(next.rise)}<br/>{utc(next.set)}</p>}
 <label>Satellite<select value={id} onChange={e=>chooseSatellite(Number(e.target.value))}>{SATELLITES.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
 <label>Receiver<select value={receiverIndex} onChange={e=>chooseReceiver(Number(e.target.value))}>{RECEIVERS.map((r,i)=><option key={r.name} value={i}>{r.name}</option>)}</select></label>
 <label>Training payload<select value={size} onChange={e=>setSize(Number(e.target.value))}><option value={3}>Detection brief · 3 MB</option><option value={12}>Training map · 12 MB</option><option value={27}>Brief + image · 27 MB</option></select></label>
 {plan&&<div className="live-plan-outcome" role="status" data-fits={plan.fits&&plan.completion<=deadline}><strong key={!plan.fits?'incomplete':plan.completion<=deadline?'on-time':'late'}>{plan.fits?(plan.completion<=deadline?'On time':'Late'):'Incomplete'}</strong><span>{plan.fits?(plan.completion<=deadline?'Fits window and briefing deadline':'Fits window, misses briefing'):'Does not fit predicted window'}</span></div>}
 {budgetExpired&&<div className="live-plan-outcome" data-fits={false}><strong>Briefing deadline passed</strong><span>Restart the {scenario.hours}-hour training budget to evaluate a new contact.</span><button type="button" className="secondary" onClick={restartBudget}>Restart time budget</button></div>}
 <button className="primary tracker-primary" disabled={!plan||!position} onClick={()=>{const r=buildPlanReport();if(r)downloadReportPdf(r);}}>Download PDF</button>
 <details className="instrument-disclosure"><summary>Scenario &amp; contact details</summary><div className="instrument-detail">
 <label>Disaster exercise<select value={scenarioIndex} onChange={e=>selectScenario(Number(e.target.value))}>{SCENARIOS.map((s,i)=><option key={s.id} value={i}>{s.name}</option>)}</select></label>
 <p>{scenario.description} No live disaster data or new imagery is supplied.</p>
 <p>Receiver: <span className="instrument-data">{receiver.latitude.toFixed(2)}°, {receiver.longitude.toFixed(2)}°</span> · assumed 0 km ellipsoidal height and 10° mask.</p>
 <p>Briefing deadline: <span className="instrument-data">{utc(deadline)}</span> · {scenario.hours} hour preset</p>{!budgetExpired&&<button type="button" className="secondary" onClick={restartBudget}>Restart time budget</button>}
 <p className="live-clock">{utc(now)}</p>{next&&<p>Sampled peak elevation <span className="instrument-data">{next.peakElevation.toFixed(1)}°</span></p>}
 <label>Assumed throughput: <span className="instrument-data">{rate.toFixed(2)} MB/s</span><input type="range" min=".05" max=".2" step=".01" value={rate} onChange={e=>setRate(Number(e.target.value))}/></label>
 {plan&&<div className="live-plan-outcome" data-fits={plan.fits&&plan.completion<=deadline}><strong>{plan.fits?(plan.completion<=deadline?'Fits window and briefing deadline':'Fits window, misses briefing'):'Does not fit predicted window'}</strong><span><span className="instrument-data">{plan.capacityMB.toFixed(2)} MB</span> estimated capacity after setup</span><span>{plan.fits?<>Estimated completion <time className="instrument-data">{utc(plan.completion)}</time></>:'No complete delivery predicted'}</span></div>}
 {plan&&<div className="analytics-capacity"><small>Payload vs estimated capacity · <span className="instrument-data">{size.toFixed(2)} / {plan.capacityMB.toFixed(2)} MB</span></small><div className="analytics-capacity-track" role="meter" aria-label="Estimated payload capacity utilization" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.round(size/Math.max(.001,plan.capacityMB)*100))}><span style={{width:Math.min(100,size/Math.max(.001,plan.capacityMB)*100)+'%'}}/></div><small>{plan.fits?'Capacity remaining '+Math.max(0,plan.capacityMB-size).toFixed(2)+' MB':'Capacity shortfall '+Math.max(0,size-plan.capacityMB).toFixed(2)+' MB'} · {plan.fits?formatDuration(Math.abs(deadline-plan.completion))+(plan.completion<=deadline?' before briefing':' after briefing'):'Incomplete'}</small></div>}
</div></details>
 <details className="instrument-disclosure"><summary>Export &amp; save</summary><div className="instrument-detail"><div className="report-buttons"><button className="secondary" disabled={!plan||!position} onClick={exportPlan}>JSON</button><button className="secondary" disabled={!plan||!position} onClick={savePlan}>Save plan</button></div><p className="report-feedback" role="status">{historyNotice}</p></div></details>
 <small>Assumed 60 s setup. Fictional receiver, geometry only; no RF, authorization or actual transfer.</small></aside></div>
 <StationObservations snapshot={stations} onSnapshot={onStations}/>
 <IntelligenceBrief input={{now,deadline,size,rate,scenario:scenario.name,firms,stations,imagery,contact:usable&&next&&plan?{satellite:selected.name,receiver:receiver.name,elementEpoch:new Date(usable.epoch*1000).toISOString(),quality,rise:next.rise,set:next.set,completion:plan.completion,fits:plan.fits,capacityMB:plan.capacityMB}:null}} onArchive={onArchive}/>
 <NetworkPlanner records={request.records} size={size} rate={rate} deadline={deadline}/>
 <details className="instrument-disclosure live-windows strategy-comparison"><summary>Satellite recommendation</summary><div className="instrument-detail">
 <p>Ranked for the selected receiver, payload and briefing. Requires recent elements and a complete simulated delivery by the deadline. ISS is excluded from Earth-observation recommendations; actual sensor tasking, target coverage and stored payload availability are not evaluated.</p>
 <div className="strategy-best" data-available={!!recommended}>{recommended?<><strong>{recommended.satellite.name} — earliest qualifying completion</strong><span>{utc(recommended.best!.plan.completion)} · {recommended.best!.plan.capacityMB.toFixed(2)} MB estimated capacity</span><button className="primary" onClick={()=>{setId(recommended.satellite.id);setChosenRise(recommended.best!.window.rise);}}>Use recommended contact</button></>:<><strong>{predicting?'Calculating predicted contacts…':prediction.error?'Prediction unavailable':'No qualifying recommendation'}</strong><span>{predicting?'Calculations run outside the interface.':prediction.error?'Change receiver or refresh to retry.':'Try another receiver, a smaller payload, or restart the scenario budget. Stale or missing elements never qualify.'}</span></>}</div>
 <div className="live-table-wrap"><table><thead><tr><th>Satellite</th><th>Element status</th><th>Predicted capacity</th><th>Completion (if fits)</th><th>Decision</th></tr></thead><tbody>{comparisons.map(r=><tr key={r.satellite.id}><td><button className="text-button" onClick={()=>{setId(r.satellite.id);setChosenRise(r.best?.window.rise??null);}}>{r.satellite.name}</button></td><td>{r.quality}</td><td>{r.best?r.best.plan.capacityMB.toFixed(2)+' MB':'—'}</td><td>{r.best?.plan.fits?utc(r.best.plan.completion):'—'}</td><td>{!r.eligible?'Tracking only':r.recommendable?'Qualifies':r.quality!=='recent'?'Recent elements required':r.meetsDeadline?'Unqualified':'No on-time delivery'}</td></tr>)}</tbody></table></div>
 </div></details>
 <details className="instrument-disclosure live-windows"><summary>Predicted visibility windows</summary><div className="instrument-detail"><p>Next 24 hours, up to eight windows; 15-second samples with refined crossings. Active window start may be clipped to calculation time. All locations are hypothetical receivers, not actual ground-station inventory.</p>{windows.filter(p=>p.set>now).length?<div className="live-table-wrap"><table><thead><tr><th>Opens UTC</th><th>Closes UTC</th><th>Duration</th><th>Peak</th></tr></thead><tbody>{windows.filter(p=>p.set>now).map(p=><tr key={p.rise}><td>{utc(p.rise)}</td><td>{utc(p.set)}</td><td>{formatDuration(p.set-p.rise)}</td><td>{p.peakElevation.toFixed(1)}°</td></tr>)}</tbody></table></div>:<p>{predicting?'Calculating visibility windows…':'No usable prediction windows to display.'}</p>}</div></details>
 <details className="instrument-disclosure live-import"><summary>Orbital data source &amp; manual import</summary><div className="instrument-detail"><div className="live-source"><strong>{selected.name} · NORAD {selected.id}</strong><span>{selected.type}</span><span>{notice}</span><small>{record?'Epoch: '+utc(record.epoch)+' · '+(imported===record?'User-imported file':'CelesTrak cached feed'):'No current elements for '+selected.name+'.'}{feed?' · Feed checked '+utc(Date.parse(feed.attemptedAt)/1000):''}</small></div><button className="secondary" disabled={loading} onClick={()=>setRefresh(v=>v+1)}>{loading?'Loading…':'Refresh cached feed'}</button><p>The shared feed is refreshed by GitHub Actions every six hours, subject to CelesTrak availability. Coordinates are calculated locally every second; orbital records are not measured in real time. Records older than 48 hours are flagged, and older than seven days are blocked.</p><a href={'https://celestrak.org/NORAD/elements/gp.php?CATNR='+id+'&FORMAT=JSON'} target="_blank" rel="noreferrer">Official CelesTrak GP JSON for {selected.name}</a><label>Import downloaded JSON<input type="file" accept=".json,application/json" onChange={e=>{void importFile(e.target.files?.[0]);e.target.value='';}}/></label></div></details>
 </section>;
}
