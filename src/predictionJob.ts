import {epochState,makeModel,predictWindows,type OrbitRecord} from './liveOrbit';
import type {Receiver} from './mission';
import type {Candidate} from './contactStrategy';
export type PredictionRequest={records:OrbitRecord[];receiver:Receiver;bucket:number};
export function calculatePredictions(request:PredictionRequest):Candidate[]{
 const result:Candidate[]=[];
 for(const r of request.records){if(epochState(r.epoch,request.bucket)==='expired')continue;try{result.push({record:r,windows:predictWindows(makeModel(r,request.receiver),request.bucket,86400)});}catch{/* failed satellite excluded */}}
 return result;
}
