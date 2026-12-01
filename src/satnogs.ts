export type NoradId = 43013 | 25544;
export type ObservationStatus = 'good' | 'bad' | 'failed' | 'future' | 'unknown' | 'non-vetted';
export type StationObservation = {
  id: number; noradId: NoradId; stationId: number; stationName: string;
  latitude: number; longitude: number; start: string; end: string; status: ObservationStatus;
  maxElevationDeg: number | null; hasWaterfall: boolean; hasDecodedData: boolean;
};
export type StationDataset = { noradId: NoradId; filter: 'all' | 'good'; fetchedAt: string;
  returnedObservations: number; rejectedRows: number; observations: StationObservation[] };
export type SatnogsSnapshot = { schemaVersion: 1; source: 'SatNOGS Network'; groundStation: 'not-connected';
  scope: 'public community observation records'; datasets: StationDataset[]; unavailableNoradIds: NoradId[] };

const record = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const positive = (v: unknown): v is number => count(v) && v > 0;
const within = (v: unknown, low: number, high: number) => typeof v === 'number' && Number.isFinite(v) && v >= low && v <= high;
const stamp = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) && Number.isFinite(Date.parse(v));
const norad = (v: unknown): v is NoradId => v === 43013 || v === 25544;
const statuses = ['good','bad','failed','future','unknown','non-vetted'];

export function parseSatnogsSnapshot(value: unknown): SatnogsSnapshot {
  if (!record(value) || value.schemaVersion !== 1 || value.source !== 'SatNOGS Network' ||
      value.groundStation !== 'not-connected' || value.scope !== 'public community observation records' ||
      !Array.isArray(value.datasets) || value.datasets.length < 1 || value.datasets.length > 2 ||
      !Array.isArray(value.unavailableNoradIds)) throw Error('Invalid SatNOGS response');
  const seen = new Set<NoradId>();
  for (const ds of value.datasets) {
    if (!record(ds) || !norad(ds.noradId) || seen.has(ds.noradId) ||
        ds.filter !== (ds.noradId === 25544 ? 'good' : 'all') || !stamp(ds.fetchedAt) ||
        !count(ds.returnedObservations) || !count(ds.rejectedRows) ||
        !Array.isArray(ds.observations) || ds.observations.length > 25 ||
        ds.returnedObservations !== ds.observations.length) throw Error('Invalid observation dataset');
    seen.add(ds.noradId);
    const ids = new Set<number>();
    for (const p of ds.observations) {
      if (!record(p) || !positive(p.id) || ids.has(p.id) || p.noradId !== ds.noradId ||
          !positive(p.stationId) || typeof p.stationName !== 'string' || !p.stationName.trim() || p.stationName.length > 250 ||
          !within(p.latitude,-90,90) || !within(p.longitude,-180,180) ||
          !stamp(p.start) || !stamp(p.end) || Date.parse(p.end) <= Date.parse(p.start) ||
          typeof p.status !== 'string' || !statuses.includes(p.status) ||
          (ds.filter === 'good' && p.status !== 'good') ||
          (p.maxElevationDeg !== null && !within(p.maxElevationDeg,-90,90)) ||
          typeof p.hasWaterfall !== 'boolean' || typeof p.hasDecodedData !== 'boolean') throw Error('Invalid observation record');
      ids.add(p.id);
    }
  }
  for (const id of value.unavailableNoradIds) {
    if (!norad(id) || seen.has(id)) throw Error('Invalid unavailable dataset');
    seen.add(id);
  }
  if (seen.size !== 2) throw Error('Missing dataset status');
  return value as SatnogsSnapshot;
}

export async function fetchSatnogsSnapshot(signal: AbortSignal): Promise<SatnogsSnapshot> {
  const config = await fetch('./aws-config.json',{cache:'no-store',signal});
  if (!config.ok) throw Error('Configuration unavailable');
  const settings: unknown = await config.json();
  if (!record(settings) || typeof settings.apiUrl !== 'string') throw Error('AWS backend not configured');
  const url = new URL(settings.apiUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' ||
      !/^[a-z0-9]+[.]execute-api[.][a-z0-9-]+[.]amazonaws[.]com$/.test(url.hostname)) throw Error('Invalid AWS endpoint');
  const response = await fetch(url.origin+'/observations/satnogs',{cache:'no-store',signal,redirect:'error'});
  if (!response.ok) throw Error('SatNOGS service unavailable');
  return parseSatnogsSnapshot(await response.json());
}
