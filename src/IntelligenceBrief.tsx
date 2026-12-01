import {useId} from 'react';
import {buildIntelligenceBrief,type BriefInput} from './intelligenceBrief';
import {downloadFile} from './mission';
import './intelligence-brief.css';

const age=(minutes:number)=>minutes<60?minutes+' min ago':Math.floor(minutes/60)+'h '+minutes%60+'m ago';
const utc=(s:string)=>new Date(s).toISOString().replace('T',' ').replace(/\.\d+Z$/,' UTC');
export default function IntelligenceBrief({input,onArchive}:{input:BriefInput;onArchive:()=>void}){
 const heading=useId();
 const brief=buildIntelligenceBrief(input);
 const {plan,evidence,stationEvidence,imagery}=brief;
 const outcome=plan?.outcome;
 const outcomeLabel=outcome==='on-time'?'On time':outcome==='late'?'Late':outcome==='incomplete'?'Incomplete':outcome==='unqualified'?'Recent elements required':outcome==='expired-window'?'Window expired':'No selected window';
 return <details className="instrument-disclosure live-windows intelligence-brief"><summary id={heading}>Mission intelligence brief</summary>
 <div className="instrument-detail" aria-labelledby={heading}>
  <p>Combine the current training contact estimate with the independently retrieved evidence in this browser session. Load evidence in Archive or the station panel; no additional API calls are made here.</p>
  <div className="intelligence-sections">
   <section><p className="eyebrow">01 / CONTACT ESTIMATE</p><h3 data-outcome={outcome}>{outcomeLabel}</h3>
    {plan?<><p>{plan.satellite} · {plan.receiver} (fictional)</p><p className="instrument-data">{plan.completionUTC?'Estimated completion '+utc(plan.completionUTC):'No complete delivery predicted'}</p><p>{plan.capacityMB.toFixed(2)} MB window capacity · {input.size} MB assumed payload · {plan.quality} elements</p></>:<p>Choose a satellite and a usable predicted window in the planner.</p>}
   </section>
   <section><p className="eyebrow">02 / THERMAL EVIDENCE</p><h3>{evidence?evidence.returned+' returned detections':'Not loaded'}</h3>
    {evidence?<><p>{evidence.total} records reported · {evidence.confidence.nominal} nominal / {evidence.confidence.high} high / {evidence.confidence.low} low among returned records.</p><p className="instrument-data">Retrieved {utc(evidence.retrievedAt)} · {age(evidence.retrievalAgeMinutes)}</p>{evidence.latestAcquisition&&<p className="instrument-data">Latest acquisition {utc(evidence.latestAcquisition)}</p>}</>:<p>Load recent NOAA-20 thermal detections in Archive.</p>}
   </section>
   <section><p className="eyebrow">03 / COMMUNITY RECORDS</p><h3>{stationEvidence?stationEvidence.returned+' NOAA-20 records':'Not loaded / unavailable'}</h3>
    {stationEvidence?<><p>{stationEvidence.goodCompleted} good completed observations among the returned records.</p><p className="instrument-data">Retrieved {utc(stationEvidence.retrievedAt)} · {age(stationEvidence.retrievalAgeMinutes)}</p>{stationEvidence.latestGood&&<><p>Latest good record: {stationEvidence.latestGood.station} · {utc(stationEvidence.latestGood.end)}</p><a href={stationEvidence.latestGood.url} target="_blank" rel="noreferrer">View source observation</a></>}</>:<p>Load ground station observations in Tracker. ISS records are not substitutes for NOAA-20.</p>}
   </section>
   <section><p className="eyebrow">04 / BROWSE IMAGERY</p><h3>{imagery?imagery.date+' UTC':'Not loaded'}</h3>
    {imagery?<><p>NASA GIBS image last displayed successfully in this session.</p><p className="instrument-data">Displayed {utc(imagery.loadedAt)} · {age(imagery.displayAgeMinutes)}</p><p>{imagery.sameUTCDateAsLatestThermalDetection===null?'Thermal acquisition date unavailable.':imagery.sameUTCDateAsLatestThermalDetection?'Same UTC day as latest returned detection; simultaneous acquisition not established.':'Different UTC day from latest returned detection.'}</p><a href={imagery.url} target="_blank" rel="noreferrer">Open published imagery</a></>:<p>Load dated NOAA-20 browse imagery in Archive.</p>}
   </section>
  </div>
  <div className="intelligence-actions"><button className="secondary" type="button" onClick={onArchive}>Open Archive</button><button className="secondary" type="button" onClick={()=>downloadFile('orbitwatch-intelligence-brief.json',JSON.stringify(brief,null,2),'application/json')}>Export intelligence brief</button></div>
  <p>Evidence availability is not operational readiness. These sources are not linked by verified pass identity or direct reception. The report includes timestamps and explicit limitations.</p>
 </div></details>;
}
