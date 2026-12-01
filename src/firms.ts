import {fetchEvidence,isUtcStamp as stamp} from './sourceSafety';
export type FirmsObservation = { latitude: number; longitude: number; acquiredAt: string; confidence: 'l' | 'n' | 'h'; frpMW: number };
export type FirmsSnapshot = {
  schemaVersion: 1; source: 'NASA FIRMS'; dataset: 'VIIRS_NOAA20_NRT'; satellite: 'NOAA-20'; instrument: 'VIIRS';
  bounds: [68, 7, 98, 37]; dayRange: 1; fetchedAt: string; totalObservations: number;
  rejectedRows: number; returnedObservations: number; observations: FirmsObservation[]; groundStation: 'not-connected';
};

const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function parseFirmsSnapshot(value: unknown): FirmsSnapshot {
  if (!record(value)) throw new Error('Invalid FIRMS response');
  if (value.schemaVersion !== 1 || value.source !== 'NASA FIRMS' || value.dataset !== 'VIIRS_NOAA20_NRT' ||
      value.satellite !== 'NOAA-20' || value.instrument !== 'VIIRS' || value.dayRange !== 1 ||
      value.groundStation !== 'not-connected' || !stamp(value.fetchedAt) ||
      !Array.isArray(value.bounds) || value.bounds.length !== 4 || ![68, 7, 98, 37].every((n,i) => value.bounds instanceof Array && value.bounds[i] === n) ||
      !count(value.totalObservations) || !count(value.rejectedRows) || !count(value.returnedObservations) ||
      !Array.isArray(value.observations) || value.returnedObservations !== value.observations.length ||
      value.returnedObservations !== Math.min(value.totalObservations, 200)) throw new Error('Unexpected FIRMS snapshot');
  for (const point of value.observations) {
    if (!record(point) || !finite(point.latitude) || point.latitude < 7 || point.latitude > 37 ||
        !finite(point.longitude) || point.longitude < 68 || point.longitude > 98 ||
        !finite(point.frpMW) || point.frpMW < 0 || !stamp(point.acquiredAt) ||
        Date.parse(point.acquiredAt) > Date.parse(value.fetchedAt) ||
        (point.confidence !== 'l' && point.confidence !== 'n' && point.confidence !== 'h')) throw new Error('Invalid FIRMS observation');
  }
  return value as FirmsSnapshot;
}

export async function fetchFirmsSnapshot(signal: AbortSignal): Promise<FirmsSnapshot> {
  return parseFirmsSnapshot(await fetchEvidence('/observations/firms',signal));
}
