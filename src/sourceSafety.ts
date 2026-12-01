// Keep external evidence requests limited to the existing configured API.
export const API_ORIGIN = 'https://po6bftxlcj.execute-api.ap-south-1.amazonaws.com';
const MAX_JSON_BYTES = 512 * 1024;
export function checkedApiOrigin(value: unknown): string {
  if (typeof value !== 'string') throw Error('AWS backend not configured');
  const url = new URL(value);
  if (url.origin !== API_ORIGIN || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Invalid AWS endpoint');
  return url.origin;
}
export function isUtcStamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$/.test(value)) return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,19) === value.slice(0,19);
}
export async function readBoundedJson(response: Response, limit = MAX_JSON_BYTES): Promise<unknown> {
  if (!response.ok || !/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) throw Error('Invalid JSON response');
  const advertised = response.headers.get('content-length');
  if (advertised !== null && (!/^\d+$/.test(advertised) || Number(advertised) > limit)) throw Error('Response too large');
  if (!response.body) throw Error('Missing response body');
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', {fatal:true});
  let total = 0, text = '';
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) throw Error('Response too large');
      text += decoder.decode(value,{stream:true});
    }
    text += decoder.decode();
    return JSON.parse(text);
  } catch (error) {
    void reader.cancel().catch(()=>{});
    throw error;
  } finally { reader.releaseLock(); }
}
export async function fetchEvidence(path: '/observations/firms'|'/observations/satnogs', signal: AbortSignal): Promise<unknown> {
  const config = await fetch('./aws-config.json',{cache:'no-store',signal,redirect:'error'});
  const settings = await readBoundedJson(config,4096);
  if (!settings || typeof settings !== 'object' || !('apiUrl' in settings)) throw Error('AWS backend not configured');
  const origin = checkedApiOrigin(settings.apiUrl);
  const response = await fetch(origin+path,{cache:'no-store',signal,redirect:'error',credentials:'omit'});
  return readBoundedJson(response);
}
