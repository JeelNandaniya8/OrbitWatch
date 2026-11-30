import {test} from 'node:test';
import assert from 'node:assert/strict';
import {missionEndpoint,parseCloudMission} from './cloudMission';
const mission={missionId:'12345678-1234-4234-8234-123456789abc',createdAt:'2026-11-30T16:53:19Z',satellite:'NOAA-20',receiver:'Ahmedabad',payload:'Wildfire observation',missionType:'simulation',source:'OrbitWatch',groundStation:'not-connected'};
test('mission endpoint accepts only HTTPS API Gateway root URLs',()=>{
  assert.equal(missionEndpoint('https://example.execute-api.ap-south-1.amazonaws.com'),'https://example.execute-api.ap-south-1.amazonaws.com/missions/demo');
  for(const url of [null,'','http://example.execute-api.ap-south-1.amazonaws.com','https://example.execute-api.ap-south-1.amazonaws.com:8443','https://example.execute-api.ap-south-1.amazonaws.com/status','https://example.execute-api.ap-south-1.amazonaws.com/?x=1','https://example.execute-api.ap-south-1.amazonaws.com.evil.test','https://user@example.execute-api.ap-south-1.amazonaws.com'])assert.throws(()=>missionEndpoint(url));
});
test('validates simulation provenance and rejects malformed records',()=>{
  assert.deepEqual(parseCloudMission({ok:true,mission}),mission);
  for(const value of [null,{ok:false,mission},{ok:true,mission:{...mission,groundStation:'connected'}},{ok:true,mission:{...mission,missionId:'invalid'}},{ok:true,mission:{...mission,createdAt:'invalid'}},{ok:true,mission:{...mission,missionType:'live'}},{ok:true,mission:{...mission,payload:'unexpected'}}])assert.throws(()=>parseCloudMission(value));
});
