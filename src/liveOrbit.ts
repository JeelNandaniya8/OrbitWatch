import {json2satrec} from 'satellite.js';
import {positionAt,orbitGuideAt,calculateDelivery,ELEVATION_MASK,DEFAULT_RECEIVER,type Receiver,type OrbitModel,type Pass} from './mission';
export const SATELLITES=[{id:43013,name:'NOAA-20',type:'Earth observation'},{id:37849,name:'Suomi NPP',type:'Earth observation'},{id:54234,name:'NOAA-21',type:'Earth observation'},{id:25544,name:'ISS',type:'Space station'}] as const;
export const FEED_URL='https://raw.githubusercontent.com/JeelNandaniya8/OrbitWatch/orbital-data/current-orbits.json';
export const MAX_EPOCH_AGE=7*86400;
export const FRESH_EPOCH_AGE=48*3600;
type Omm=Parameters<typeof json2satrec>[0];
export type OrbitRecord={id:number;elements:Omm;epoch:number;fetchedAt:string};
export type OrbitFeed={records:OrbitRecord[];attemptedAt:string;errors:Record<string,string>};
export function parseRecord(value:unknown,id:number,fetchedAt:string):OrbitRecord{
 if(!SATELLITES.some(s=>s.id===id)||!value||typeof value!=='object')throw Error('Unsupported orbital record');
 const raw=value as Record<string,unknown>;
 if(Number(raw.NORAD_CAT_ID)!==id)throw Error('Satellite identifier mismatch');
 if(typeof raw.EPOCH!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(raw.EPOCH))throw Error('Invalid orbital epoch');
 const epoch=Date.parse(/Z$|[+-]\d\d:\d\d$/.test(raw.EPOCH)?raw.EPOCH:raw.EPOCH+'Z')/1000;
 if(!Number.isFinite(epoch)||!Number.isFinite(Date.parse(fetchedAt)))throw Error('Invalid source timestamp');
 const keys=['MEAN_MOTION','ECCENTRICITY','INCLINATION','RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY','BSTAR','MEAN_MOTION_DOT','MEAN_MOTION_DDOT'] as const;
 const numeric=Object.fromEntries(keys.map(k=>{const v=raw[k];if((typeof v!=='number'&&typeof v!=='string')||String(v).trim()===''||!Number.isFinite(Number(v)))throw Error('Invalid '+k);return [k,Number(v)];})) as Record<typeof keys[number],number>;
 if(numeric.MEAN_MOTION<10||numeric.MEAN_MOTION>18||numeric.ECCENTRICITY<0||numeric.ECCENTRICITY>=.2||numeric.INCLINATION<0||numeric.INCLINATION>180||['RA_OF_ASC_NODE','ARG_OF_PERICENTER','MEAN_ANOMALY'].some(k=>numeric[k as keyof typeof numeric]<0||numeric[k as keyof typeof numeric]>360))throw Error('Unsupported orbit parameters');
 const elements={...raw,...numeric,NORAD_CAT_ID:id,EPOCH:new Date(epoch*1000).toISOString().replace('Z',''),EPHEMERIS_TYPE:0,CLASSIFICATION_TYPE:'U'} as Omm;
 const sat=json2satrec(elements);const check=positionAt(epoch,sat);
 if(!Number.isFinite(check.altitude)||check.altitude<100||check.altitude>2500)throw Error('Unsupported altitude');
 return {id,elements,epoch,fetchedAt};
}
export function parseFeed(raw:unknown):OrbitFeed{
 if(!raw||typeof raw!=='object')throw Error('Invalid feed');
 const data=raw as Record<string,unknown>;if(!Array.isArray(data.records)||typeof data.attemptedAt!=='string'||!Number.isFinite(Date.parse(data.attemptedAt)))throw Error('Invalid feed metadata');
 const records:OrbitRecord[]=[];for(const item of data.records){try{if(!item||typeof item!=='object')continue;const r=parseRecord(item.elements,Number(item.id),item.fetchedAt);if(!records.some(x=>x.id===r.id))records.push(r);}catch{/* Invalid records are excluded, not replaced with fabricated data. */}}
 return {records,attemptedAt:data.attemptedAt,errors:data.errors&&typeof data.errors==='object'?data.errors as Record<string,string>:{}};
}
export function makeModel(record:OrbitRecord,receiver:Receiver=DEFAULT_RECEIVER):OrbitModel{
 const sat=json2satrec(record.elements), name=SATELLITES.find(s=>s.id===record.id)?.name||String(record.id);
 return {name,historical:false,receiver,positionAt:t=>positionAt(t,sat,receiver),orbitGuideAt:t=>orbitGuideAt(t,sat)};
}
export function epochState(epoch:number,now:number){const age=now-epoch;return age< -3600||age>MAX_EPOCH_AGE?'expired':age>FRESH_EPOCH_AGE?'stale':'recent';}
export function predictWindows(model:OrbitModel,start:number,horizon=86400,mask=ELEVATION_MASK):Pass[]{
 const result:Pass[]=[];const elevation=(t:number)=>model.positionAt(t).elevation;
 const crossing=(a:number,b:number)=>{const above=elevation(a)>=mask;for(let i=0;i<13;i++){const mid=(a+b)/2;if((elevation(mid)>=mask)===above)a=mid;else b=mid;}return(a+b)/2;};
 let prev=elevation(start),rise:number|null=prev>=mask?start:null,peak=start,max=prev;
 for(let t=start+15;t<=start+horizon;t+=15){
  const el=elevation(t);
  if(rise===null&&prev<mask&&el>=mask){rise=crossing(t-15,t);peak=t;max=el;}
  if(rise!==null&&el>max){peak=t;max=el;}
  if(rise!==null&&prev>=mask&&el<mask){result.push({rise,set:crossing(t-15,t),peak,peakElevation:max});rise=null;if(result.length>=8)break;}
  prev=el;
 }
 return result;
}
export function contactPlan(pass:Pass,size:number,rate:number,now:number){
 const start=Math.max(now,pass.rise), usable={...pass,rise:Math.min(start,pass.set)};
 return calculateDelivery(size,rate,pass.set,usable);
}

// Preserve the most recent usable per-satellite elements, even if a newer feed is partial.
export function mergeOrbitFeeds(previous:OrbitFeed|null,next:OrbitFeed):OrbitFeed{
 const records=new Map((previous?.records??[]).map(r=>[r.id,r]));
 for(const r of next.records){const old=records.get(r.id);if(!old||r.epoch>old.epoch||(r.epoch===old.epoch&&Date.parse(r.fetchedAt)>Date.parse(old.fetchedAt)))records.set(r.id,r);}
 return {records:[...records.values()],attemptedAt:previous&&Date.parse(previous.attemptedAt)>Date.parse(next.attemptedAt)?previous.attemptedAt:next.attemptedAt,errors:next.errors};
}
