export type CloudMission = {
  missionId: string; createdAt: string; satellite: string; receiver: string;
  payload: string; missionType: 'simulation'; source: 'OrbitWatch';
  groundStation: 'not-connected';
};

export function missionEndpoint(apiUrl: unknown): string {
  if (typeof apiUrl !== 'string' || !apiUrl) throw new Error('Backend not configured');
  const url = new URL(apiUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      url.search || url.hash || url.pathname !== '/' ||
      !/^[a-z0-9]+[.]execute-api[.][a-z0-9-]+[.]amazonaws[.]com$/.test(url.hostname)) {
    throw new Error('Invalid endpoint');
  }
  return url.origin + '/missions/demo';
}

export function parseCloudMission(value: unknown): CloudMission {
  if (!value || typeof value !== 'object') throw new Error('Invalid response');
  const response = value as {ok?: unknown; mission?: unknown};
  if (response.ok !== true || !response.mission || typeof response.mission !== 'object') throw new Error('Invalid response');
  const m = response.mission as Record<string, unknown>;
  if (typeof m.missionId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(m.missionId) ||
      typeof m.createdAt !== 'string' || !Number.isFinite(Date.parse(m.createdAt)) ||
      m.satellite !== 'NOAA-20' || m.receiver !== 'Ahmedabad' || m.payload !== 'Wildfire observation' ||
      m.missionType !== 'simulation' || m.source !== 'OrbitWatch' || m.groundStation !== 'not-connected') {
    throw new Error('Unexpected demonstration record');
  }
  return {missionId:m.missionId,createdAt:m.createdAt,satellite:m.satellite,receiver:m.receiver,payload:m.payload,missionType:m.missionType,source:m.source,groundStation:m.groundStation};
}
