import {useEffect,useRef,useState} from 'react';
import {missionEndpoint,parseCloudMission,type CloudMission} from './cloudMission';

export default function CloudMissionCheck(){
  const [state,setState]=useState<'idle'|'checking'|'verified'|'failed'|'unconfigured'>('idle');
  const [mission,setMission]=useState<CloudMission|null>(null);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
  async function check(){
    if(active.current)return;
    const controller=new AbortController();active.current=controller;
    setState('checking');setMission(null);
    const timer=window.setTimeout(()=>controller.abort(),15000);
    try{
      const config=await fetch('./aws-config.json',{cache:'no-store',signal:controller.signal});
      if(!config.ok)throw new Error('Configuration unavailable');
      const {apiUrl}=await config.json();
      if(!apiUrl){if(active.current===controller)setState('unconfigured');return;}
      const response=await fetch(missionEndpoint(apiUrl),{cache:'no-store',signal:controller.signal,credentials:'omit',redirect:'error'});
      if(!response.ok)throw new Error('API unavailable');
      const record=parseCloudMission(await response.json());
      if(active.current===controller){setMission(record);setState('verified');}
    }catch{if(active.current===controller)setState('failed');}
    finally{window.clearTimeout(timer);if(active.current===controller)active.current=null;}
  }
  const label={idle:'Cloud mission not checked',checking:'Checking cloud mission…',verified:'DynamoDB mission verified',failed:'Cloud mission could not be verified',unconfigured:'Cloud backend not configured'}[state];
  return <section className="cloud-mission-check" aria-label="Cloud mission record">
    <h3>Cloud mission record</h3>
    <div className="cloud-mission-state" data-state={state} role="status">{label}</div>
    <button className="secondary" disabled={state==='checking'} onClick={check}>{state==='checking'?'Checking mission…':'Check cloud mission'}</button>
    <details className="instrument-disclosure cloud-check-details"><summary>Record &amp; storage details</summary><div className="instrument-detail"><p>Retrieve a saved simulation record from DynamoDB. Local mission history stays on this device.</p><ol className="cloud-mission-chain" aria-label="Mission storage architecture">{["API Gateway","Lambda","DynamoDB"].map(service=><li key={service}>{service}</li>)}</ol>{mission && <dl className="cloud-mission-fields">
      <div><dt>Satellite</dt><dd>{mission.satellite}</dd></div>
      <div><dt>Receiver</dt><dd>{mission.receiver} (fictional)</dd></div>
      <div><dt>Payload</dt><dd>{mission.payload}</dd></div>
      <div><dt>Record type</dt><dd>Simulation</dd></div>
      <div><dt>Saved at (UTC)</dt><dd className="instrument-data">{new Date(mission.createdAt).toISOString()}</dd></div>
      <div><dt>Mission ID</dt><dd className="cloud-mission-id">{mission.missionId}</dd></div>
    </dl>}
    <p className="aws-check-policy">Read-only, on demand. No public writes, live downlink or automatic polling.</p></div></details>
  </section>;
}
