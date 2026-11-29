import type { CaseData } from './Evidence';

export const CASE_SOURCE_SHA256 = '38963a7315959b2d6db42246c88ba06735e280507e47a70b16ead0620f967b79';

export function validateCaseData(value: unknown): CaseData {
  const data = value as Partial<CaseData> | null;
  const bounds = data?.bounds;
  if (!data || data.sha256 !== CASE_SOURCE_SHA256 || data.date !== '2018-11-08T19:50:00Z'
    || data.satellite !== 'Suomi NPP' || data.instrument !== 'VIIRS'
    || typeof data.source !== 'string' || !data.source.startsWith('https://firms.modaps.eosdis.nasa.gov/')
    || !bounds || bounds.west !== -121.75 || bounds.east !== -121.4
    || bounds.south !== 39.65 || bounds.north !== 39.9
    || !Array.isArray(data.points) || data.points.length !== 350) {
    throw new Error('The archive does not match the verified case.');
  }
  const validPoints = data.points.every((point) => point
    && ['l', 'n', 'h'].includes(point.confidence)
    && [point.id, point.latitude, point.longitude, point.frp, point.scan, point.track, point.brightness].every(Number.isFinite)
    && point.latitude >= bounds.south && point.latitude <= bounds.north
    && point.longitude >= bounds.west && point.longitude <= bounds.east);
  if (!validPoints || data.points.filter((point) => point.confidence !== 'l').length !== 303) {
    throw new Error('The archive observations do not match the verified case.');
  }
  return data as CaseData;
}
