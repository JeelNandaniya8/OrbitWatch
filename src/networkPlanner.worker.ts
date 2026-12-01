import { RECEIVERS } from './contactStrategy';
import { SATELLITES, epochState, makeModel, predictWindows, type OrbitRecord } from './liveOrbit';
import { rankNetworkContacts, type ContactOption, type NetworkRequest } from './networkRanking';
export type NetworkJob = NetworkRequest & { records:OrbitRecord[] };
self.addEventListener('message',(event:MessageEvent<NetworkJob>)=>{
  const job=event.data;
  try{
    const options:ContactOption[]=[];
    let attempted=0,failed=0;
    const eligible=job.records.filter(record=>epochState(record.epoch,job.now)==='recent'&&SATELLITES.some(s=>s.id===record.id&&s.type==='Earth observation'));
    for(const record of eligible){
      const satellite=SATELLITES.find(s=>s.id===record.id)!;
      for(const [receiverIndex,receiver] of RECEIVERS.entries()){
        attempted++;
        try{
          for(const window of predictWindows(makeModel(record,receiver),job.now,86400)){
            options.push({satelliteId:record.id,satelliteName:satellite.name,receiverIndex,receiverName:receiver.name,rise:window.rise,set:window.set,peakElevation:window.peakElevation});
          }
        }catch{failed++;}
      }
    }
    self.postMessage({ok:true,result:{...rankNetworkContacts(options,job),attempted,failed,eligible:eligible.length}});
  }catch{self.postMessage({ok:false});}
});
