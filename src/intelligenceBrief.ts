import type { FirmsSnapshot } from './firms';
import type { SatnogsSnapshot } from './satnogs';

export type ImageReceipt={date:string;url:string;loadedAt:string};
export type BriefContact={satellite:string;receiver:string;elementEpoch:string;quality:'recent'|'stale'|'expired';rise:number;set:number;completion:number;fits:boolean;capacityMB:number};
export type BriefInput={now:number;deadline:number;size:number;rate:number;scenario:string;contact:BriefContact|null;firms:FirmsSnapshot|null;stations:SatnogsSnapshot|null;imagery:ImageReceipt|null};
const iso=(seconds:number)=>new Date(seconds*1000).toISOString();
const ageMinutes=(stamp:string,now:number)=>Math.max(0,Math.floor((now*1000-Date.parse(stamp))/60000));

export function buildIntelligenceBrief(input:BriefInput){
  const {now,deadline,size,rate,scenario,contact,firms,stations,imagery}=input;
  if(![now,deadline,size,rate].every(Number.isFinite)||size<=0||rate<=0)throw Error('Invalid mission assumptions');
  const latest=firms?.observations.reduce<string|null>((best,p)=>!best||Date.parse(p.acquiredAt)>Date.parse(best)?p.acquiredAt:best,null)??null;
  const noa=stations?.datasets.find(d=>d.noradId===43013);
  const good=noa?noa.observations.filter(p=>p.status==='good'&&Date.parse(p.end)<=Date.parse(noa.fetchedAt)):[];
  const latestGood=good.reduce<typeof good[number]|null>((best,p)=>!best||Date.parse(p.end)>Date.parse(best.end)?p:best,null);
  const evidence=firms?{source:firms.source,dataset:firms.dataset,retrievedAt:firms.fetchedAt,retrievalAgeMinutes:ageMinutes(firms.fetchedAt,now),latestAcquisition:latest,bounds:firms.bounds,total:firms.totalObservations,returned:firms.returnedObservations,rejected:firms.rejectedRows,confidence:{low:firms.observations.filter(p=>p.confidence==='l').length,nominal:firms.observations.filter(p=>p.confidence==='n').length,high:firms.observations.filter(p=>p.confidence==='h').length}}:null;
  const stationEvidence=noa?{source:'SatNOGS Network',noradId:43013,retrievedAt:noa.fetchedAt,retrievalAgeMinutes:ageMinutes(noa.fetchedAt,now),returned:noa.returnedObservations,rejected:noa.rejectedRows,goodCompleted:good.length,latestGood:latestGood?{id:latestGood.id,station:latestGood.stationName,start:latestGood.start,end:latestGood.end,hasDecodedData:latestGood.hasDecodedData,url:'https://network.satnogs.org/observations/'+latestGood.id+'/'}:null}:null;
  const plan=contact?{...contact,receiverType:'fictional',riseUTC:iso(contact.rise),setUTC:iso(contact.set),completionUTC:contact.fits?iso(contact.completion):null,outcome:contact.quality!=='recent'?'unqualified':contact.set<=now?'expired-window':!contact.fits?'incomplete':contact.completion<=deadline?'on-time':'late'}:null;
  return {schemaVersion:1,generatedAt:iso(now),scenario,groundStation:'not-connected',
    assumptions:{payloadMB:size,rateMBps:rate,deadlineUTC:iso(deadline),setupSeconds:60,mode:'training only'},
    plan,evidence,stationEvidence,imagery:imagery?{...imagery,source:'NASA GIBS',displayAgeMinutes:ageMinutes(imagery.loadedAt,now),sameUTCDateAsLatestThermalDetection:latest?latest.slice(0,10)===imagery.date:null}:null,
    limitations:['The contact plan is a simulated geometric estimate, not a booking or reception.','FIRMS detections are heat pixels, not confirmed individual fires.','SatNOGS community records do not demonstrate scientific payload delivery to OrbitWatch.','GIBS imagery is a daily browse product; date agreement does not establish simultaneous acquisition or matching coverage.','Source snapshots are independent and may be incomplete or old. No automatic refresh or direct ground station connection.']};
}
