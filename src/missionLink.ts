import { EARLY_DEADLINE, LATE_DEADLINE, type PackageId } from './mission';

export type MissionSettings = { payload: PackageId; deadline: number; rate: number };
export const SUPPORTED_RATES = [.05, .10, .15, .20] as const;
export const MISSION_FIXTURE = 'NOAA20-2026-11-28';
export const DEFAULT_MISSION_SETTINGS: MissionSettings = {
  payload: 'brief', deadline: EARLY_DEADLINE, rate: .10,
};

export function readMissionLink(hash: string): MissionSettings {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const rate = Number(params.get('rate'));
  return {
    payload: params.get('payload') === 'context' ? 'context' : 'brief',
    deadline: params.get('briefing') === 'late' ? LATE_DEADLINE : EARLY_DEADLINE,
    rate: SUPPORTED_RATES.some(value => value === rate) ? rate : .10,
  };
}

export function missionHash(settings: MissionSettings) {
  return '#' + new URLSearchParams({
    view: 'mission', payload: settings.payload,
    briefing: settings.deadline === LATE_DEADLINE ? 'late' : 'early',
    rate: settings.rate.toFixed(2),
  }).toString();
}

export function parseMissionSettings(text: string): MissionSettings {
  let parsed: unknown;
  try { parsed = JSON.parse(text); }
  catch { throw new Error('This file is not valid JSON. Choose an OrbitOps mission settings file.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Choose an OrbitOps mission settings file.');
  }
  const value = parsed as Record<string, unknown>;
  if (value.version !== 1 || value.fixture !== MISSION_FIXTURE) {
    throw new Error('These settings belong to an unsupported mission or file version.');
  }
  if ((value.payload !== 'brief' && value.payload !== 'context')
    || (value.deadline !== EARLY_DEADLINE && value.deadline !== LATE_DEADLINE)
    || !SUPPORTED_RATES.some(rate => rate === value.rate)) {
    throw new Error('The payload, deadline or transfer rate is not supported by this mission.');
  }
  return { payload: value.payload, deadline: value.deadline, rate: value.rate as number };
}

export function serializeMissionSettings(settings: MissionSettings) {
  const json = JSON.stringify({
    version: 1, developedBy: 'Team OrbitOps', fixture: MISSION_FIXTURE, ...settings,
  }, null, 2);
  parseMissionSettings(json);
  return json;
}
