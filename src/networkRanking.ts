// Pure geometry-based single-contact ranking; no network or station control.
export type ContactOption = { satelliteId:number; satelliteName:string; receiverIndex:number; receiverName:string; rise:number; set:number; peakElevation:number };
export type NetworkRequest = { now:number; deadline:number; size:number; rate:number };
export type RankedContact = ContactOption & { start:number; completion:number; deadlineCapacityMB:number; windowCapacityMB:number; slackSeconds:number; fits:boolean; onTime:boolean };
export function rankNetworkContacts(options:readonly ContactOption[], request:NetworkRequest) {
  const {now,deadline,size,rate}=request;
  if(![now,deadline,size,rate].every(Number.isFinite)||size<=0||rate<=0) throw Error('Invalid planning assumptions');
  const ranked:RankedContact[]=[];
  for(const option of options){
    if(![option.rise,option.set,option.peakElevation].every(Number.isFinite)||option.set<=Math.max(now,option.rise)||option.set<=option.rise)continue;
    const start=Math.max(now,option.rise)+60;
    const completion=start+size/rate;
    const windowCapacityMB=Math.max(0,option.set-start)*rate;
    const deadlineCapacityMB=Math.max(0,Math.min(option.set,deadline)-start)*rate;
    const fits=completion<=option.set;
    const onTime=fits&&completion<=deadline;
    ranked.push({...option,start,completion,windowCapacityMB,deadlineCapacityMB,slackSeconds:Math.min(option.set,deadline)-completion,fits,onTime});
  }
  ranked.sort((a,b)=>Number(b.onTime)-Number(a.onTime)||Number(b.fits)-Number(a.fits)||
    (a.onTime&&b.onTime?a.completion-b.completion:a.fits&&b.fits?a.completion-b.completion:b.deadlineCapacityMB-a.deadlineCapacityMB)||
    b.slackSeconds-a.slackSeconds||a.satelliteId-b.satelliteId||a.receiverIndex-b.receiverIndex||a.rise-b.rise);
  const feasible=ranked.filter(r=>r.onTime);
  const bestCapacity=ranked.reduce<RankedContact|null>((best,r)=>!best||r.deadlineCapacityMB>best.deadlineCapacityMB?r:best,null);
  return {best:ranked[0]??null,alternatives:feasible.slice(1,4),feasibleCount:feasible.length,considered:ranked.length,bestCapacity};
}
