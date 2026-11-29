import {DEFAULT_RECEIVER, type Receiver, type Pass} from './mission';
import {SATELLITES,contactPlan,epochState,type OrbitRecord} from './liveOrbit';
export const RECEIVERS: readonly Receiver[]=[
 DEFAULT_RECEIVER,
 {name:'Bengaluru',latitude:12.97,longitude:77.59,height:0},
 {name:'Sriharikota',latitude:13.72,longitude:80.23,height:0},
 {name:'Singapore',latitude:1.35,longitude:103.82,height:0},
 {name:'Svalbard',latitude:78.22,longitude:15.65,height:0},
 {name:'Alaska (Fairbanks)',latitude:64.84,longitude:-147.72,height:0}
];
export const SCENARIOS=[
 {id:'wildfire',name:'Wildfire response',description:'Prioritize a compact hotspot brief for the response team.',size:3,hours:2},
 {id:'flood',name:'Flood response',description:'Plan delivery of an assumed flood extent map and briefing.',size:12,hours:4},
 {id:'cyclone',name:'Cyclone response',description:'Plan delivery of an assumed storm context image bundle.',size:27,hours:6},
 {id:'earthquake',name:'Earthquake response',description:'Plan delivery of an assumed damage overview and briefing.',size:12,hours:4}
] as const;
export type Candidate={record:OrbitRecord;windows:Pass[]};
export function compareContacts(candidates:Candidate[],size:number,rate:number,now:number,deadline:number){
 return SATELLITES.map(satellite=>{
  const candidate=candidates.find(c=>c.record.id===satellite.id);
  const quality=candidate?epochState(candidate.record.epoch,now):'expired';
  const eligible=satellite.type==='Earth observation';
  const available=candidate&&quality!=='expired';
  const future=available?candidate.windows.filter(p=>p.set>now):[];
  const options=future.map(window=>({window,plan:contactPlan(window,size,rate,now)}));
  const feasible=options.filter(o=>o.plan.fits&&o.plan.completion<=deadline).sort((a,b)=>a.plan.completion-b.plan.completion)[0];
  const best=feasible||options.find(o=>o.plan.fits)||options[0]||null;
  return {satellite,quality,eligible,best,meetsDeadline:!!feasible,recommendable:eligible&&!!feasible&&quality==='recent'};
 }).sort((a,b)=>Number(b.recommendable)-Number(a.recommendable)||Number(b.eligible&&b.meetsDeadline)-Number(a.eligible&&a.meetsDeadline)||(a.best?.plan.completion??Infinity)-(b.best?.plan.completion??Infinity)||a.satellite.id-b.satellite.id);
}
