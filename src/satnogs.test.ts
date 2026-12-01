import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSatnogsSnapshot } from './satnogs';

const observation = {id:1,noradId:43013,stationId:1,stationName:'Test station',latitude:20,longitude:70,start:'2026-12-01T17:09:59Z',end:'2026-12-01T17:15:18Z',status:'future',maxElevationDeg:84,hasWaterfall:false,hasDecodedData:false};
const dataset = {noradId:43013,filter:'all',fetchedAt:'2026-12-01T11:18:40.096167Z',returnedObservations:1,rejectedRows:0,observations:[observation]};
const base = {schemaVersion:1,source:'SatNOGS Network',groundStation:'not-connected',scope:'public community observation records',datasets:[dataset],unavailableNoradIds:[25544]};
test('accepts partial availability and preserves scheduled status',()=>assert.deepEqual(parseSatnogsSnapshot(base),base));
test('accepts an empty page',()=>assert.equal(parseSatnogsSnapshot({...base,datasets:[{...dataset,returnedObservations:0,observations:[]}]}).datasets[0].observations.length,0));
test('rejects false station connection claims',()=>assert.throws(()=>parseSatnogsSnapshot({...base,groundStation:'connected'})));
test('rejects invalid counts and duplicate dataset IDs',()=>{
  assert.throws(()=>parseSatnogsSnapshot({...base,datasets:[{...dataset,returnedObservations:2}]}));
  assert.throws(()=>parseSatnogsSnapshot({...base,datasets:[dataset,dataset]}));
});
test('rejects invalid coordinates and inverted windows',()=>{
  for(const change of [{longitude:181},{end:'2026-12-01T00:00:00Z'},{status:'invented'},{noradId:25544}]){
    assert.throws(()=>parseSatnogsSnapshot({...base,datasets:[{...dataset,observations:[{...observation,...change}]}]}));
  }
});
test('enforces ISS good-only filter and accounts for both datasets',()=>{
  const iss={...dataset,noradId:25544,filter:'good',observations:[{...observation,noradId:25544,status:'good'}]};
  assert.equal(parseSatnogsSnapshot({...base,datasets:[dataset,iss],unavailableNoradIds:[]}).datasets.length,2);
  assert.throws(()=>parseSatnogsSnapshot({...base,datasets:[dataset,{...iss,observations:[{...iss.observations[0],status:'bad'}]}],unavailableNoradIds:[]}));
  assert.throws(()=>parseSatnogsSnapshot({...base,unavailableNoradIds:[]}));
});
