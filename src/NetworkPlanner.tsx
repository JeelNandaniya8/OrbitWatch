import { useEffect, useRef, useState } from 'react';
import type { OrbitRecord } from './liveOrbit';
import { type NetworkRequest, type RankedContact, type rankNetworkContacts } from './networkRanking';
import './network-planner.css';

type Result=ReturnType<typeof rankNetworkContacts>&{attempted:number;failed:number;eligible:number};
const utc=(value:number)=>new Date(value*1000).toISOString().slice(0,19).replace('T',' ')+' UTC';
export default function NetworkPlanner({records,size,rate,deadline}:{records:OrbitRecord[];size:number;rate:number;deadline:number}){
  const [result,setResult]=useState<{input:NetworkRequest;data:Result}|null>(null);
  const [status,setStatus]=useState<'idle'|'running'|'failed'|'complete'>('idle');
  const running=useRef<{worker:Worker;timer:number}|null>(null);
  useEffect(()=>()=>{if(running.current){running.current.worker.terminate();window.clearTimeout(running.current.timer);running.current=null;}},[]);
  function run(){
    if(running.current)return;
    const input={now:Date.now()/1000,deadline,size,rate};
    setStatus('running');setResult(null);
    try{
      const worker=new Worker(new URL('./networkPlanner.worker.ts',import.meta.url),{type:'module'});
      const finish=(data?:Result)=>{
        if(running.current?.worker!==worker)return;
        window.clearTimeout(running.current.timer);worker.terminate();running.current=null;
        if(data){setResult({input,data});setStatus('complete');}else setStatus('failed');
      };
      const timer=window.setTimeout(()=>finish(),45000);
      running.current={worker,timer};
      worker.onmessage=event=>finish(event.data?.ok?event.data.result:undefined);
      worker.onerror=()=>finish();
      try{worker.postMessage({...input,records});}catch{finish();}
    }catch{setStatus('failed');}
  }
  function summary(contact:RankedContact){
    return <><strong>{contact.satelliteName} · {contact.receiverName}</strong><span className="instrument-data">{utc(contact.completion)}</span><span>{contact.windowCapacityMB.toFixed(2)} MB window capacity · {contact.deadlineCapacityMB.toFixed(2)} MB by deadline</span></>;
  }
  return <details className="instrument-disclosure live-windows network-planner"><summary>Compare all training receivers</summary><div className="instrument-detail">
    <p>Compare recent orbital elements across six fictional receiver locations and three supported Earth-observation satellites. Find the earliest complete single-contact delivery by the current briefing deadline; ISS is excluded. No actual station bookings, data availability or link budget is assumed.</p>
    <button className="secondary" type="button" disabled={status==='running'||!records.length} onClick={run}>{status==='running'?'Comparing contacts…':'Compare receivers'}</button>
    <div role="status">{status==='running'?'Calculating in a background worker on this device.':status==='failed'?'Comparison unavailable. Retry with recent orbital elements.':null}</div>
    {result&&<><p className="instrument-data">Calculated {utc(result.input.now)} · {result.input.size} MB · {result.input.rate.toFixed(2)} MB/s · deadline {utc(result.input.deadline)}</p>
      {(size!==result.input.size||rate!==result.input.rate||deadline!==result.input.deadline)&&<p>Planning assumptions changed. Run a new comparison to update this snapshot.</p>}
      <p>{result.data.eligible} recent satellites · {result.data.attempted-result.data.failed}/{result.data.attempted} satellite/receiver calculations · {result.data.considered} predicted windows · {result.data.feasibleCount} on-time options</p>
      {result.data.failed>0&&<p>Some predictions failed. This is a partial comparison.</p>}
      {result.data.best?<div className="strategy-best" data-available={result.data.best.onTime}><strong>{result.data.best.onTime?'Earliest on-time option':result.data.best.fits?'Earliest complete option misses deadline':'No complete single-contact option'}</strong>
        {result.data.best.fits?summary(result.data.best):<span>Selected payload does not fit the evaluated windows.</span>}
      </div>:<p>No usable windows or recent Earth-observation elements.</p>}
      {result.data.bestCapacity&&result.data.feasibleCount===0&&<p>Largest estimated payload deliverable by deadline: <strong>{result.data.bestCapacity.deadlineCapacityMB.toFixed(2)} MB</strong>{result.data.bestCapacity.deadlineCapacityMB>0?' · '+result.data.bestCapacity.satelliteName+' / '+result.data.bestCapacity.receiverName:''}. Reduce payload or revise the briefing time and compare again.</p>}
      {result.data.alternatives.length>0&&<details className="instrument-disclosure"><summary>Other on-time options</summary><div className="instrument-detail network-alternatives">{result.data.alternatives.map(c=><div key={c.satelliteId+'-'+c.receiverIndex+'-'+c.rise}>{summary(c)}</div>)}</div></details>}
      <p>Snapshot only; predictions cover completed visibility windows within 24 hours, up to eight per satellite/receiver pair. Each contact assumes 60 seconds of setup and constant throughput. No split delivery or RF availability calculation.</p>
    </>}
  </div></details>;
}
