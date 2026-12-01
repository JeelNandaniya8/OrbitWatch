import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFirmsSnapshot } from './firms';

const snapshot = {
  schemaVersion: 1, source: 'NASA FIRMS', dataset: 'VIIRS_NOAA20_NRT', satellite: 'NOAA-20', instrument: 'VIIRS',
  bounds: [68, 7, 98, 37], dayRange: 1, fetchedAt: '2026-12-01T10:05:13.617976Z',
  totalObservations: 1, returnedObservations: 1, rejectedRows: 0, groundStation: 'not-connected',
  observations: [{ latitude: 23.64859, longitude: 90.42747, acquiredAt: '2026-12-01T06:29:00Z', confidence: 'n', frpMW: 2.6 }]
};
test('accepts a valid published observation snapshot', () => assert.deepEqual(parseFirmsSnapshot(snapshot), snapshot));
test('accepts an empty result without inventing detections', () => assert.equal(parseFirmsSnapshot({...snapshot, totalObservations:0, returnedObservations:0, observations:[]}).observations.length,0));
test('rejects unexpected dataset and station claims', () => {
  assert.throws(() => parseFirmsSnapshot({...snapshot, dataset:'other'}));
  assert.throws(() => parseFirmsSnapshot({...snapshot, groundStation:'connected'}));
});
test('rejects incorrect counts and coordinates', () => {
  assert.throws(() => parseFirmsSnapshot({...snapshot, totalObservations:2}));
  assert.throws(() => parseFirmsSnapshot({...snapshot, observations:[{...snapshot.observations[0], longitude:99}]}));
});
test('rejects future acquisitions, negative power and invalid confidence', () => {
  for (const override of [{acquiredAt:'2026-12-02T00:00:00Z'},{frpMW:-1},{confidence:'unknown'}]) {
    assert.throws(() => parseFirmsSnapshot({...snapshot, observations:[{...snapshot.observations[0],...override}]}));
  }
});
test('accepts a capped snapshot and rejects an over-limit response', () => {
  const observations = Array.from({length:200},()=>snapshot.observations[0]);
  assert.equal(parseFirmsSnapshot({...snapshot,totalObservations:350,returnedObservations:200,observations}).observations.length,200);
  assert.throws(()=>parseFirmsSnapshot({...snapshot,totalObservations:350,returnedObservations:201,observations:[...observations,observations[0]]}));
});
