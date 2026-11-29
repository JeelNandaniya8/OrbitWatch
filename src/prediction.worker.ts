import {calculatePredictions,type PredictionRequest} from './predictionJob';
self.addEventListener('message',(event:MessageEvent<PredictionRequest>)=>{self.postMessage(calculatePredictions(event.data));});
