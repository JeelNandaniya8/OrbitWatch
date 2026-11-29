import {
  json2satrec,
  propagate,
  gstime,
  eciToEcf,
  ecfToLookAngles,
  eciToGeodetic,
  degreesLat,
  degreesLong,
} from 'satellite.js';
import elements from './ephemeris.json';

export const REPLAY_START = Date.parse('2026-11-28T07:19:00Z') / 1000;
export const REPLAY_END = Date.parse('2026-11-28T07:30:00Z') / 1000;
export const OBSERVER = { latitude: 23.03, longitude: 72.58, height: 0 };
export type Receiver = typeof OBSERVER & {name:string};
export const DEFAULT_RECEIVER:Receiver = {...OBSERVER,name:'Ahmedabad'};
export const ELEVATION_MASK = 10;
export const SETUP_SECONDS = 60;
export const EARLY_DEADLINE = Date.parse('2026-11-28T07:24:00Z') / 1000;
export const LATE_DEADLINE = Date.parse('2026-11-28T07:27:00Z') / 1000;
export const PACKAGE_SIZES = { brief: 3, context: 27 } as const;
export type PackageId = keyof typeof PACKAGE_SIZES;
export type Pass = { rise: number; set: number; peak: number; peakElevation: number };
export type Position = {
  latitude: number;
  longitude: number;
  altitude: number;
  elevation: number;
  azimuth: number;
  range: number;
};

const satellite = json2satrec({ ...elements, EPHEMERIS_TYPE: 0, CLASSIFICATION_TYPE: 'U' });

export function positionAt(seconds: number, record: ReturnType<typeof json2satrec> = satellite, receiver:typeof OBSERVER=OBSERVER): Position {
  const date = new Date(seconds * 1000);
  const result = propagate(record, date);
  if (!result || !result.position || typeof result.position === 'boolean') {
    throw new Error('Orbit propagation failed for this time.');
  }
  const siderealTime = gstime(date);
  const geographic = eciToGeodetic(result.position, siderealTime);
  const fixed = eciToEcf(result.position, siderealTime);
  const look = ecfToLookAngles({
    latitude: receiver.latitude * Math.PI / 180,
    longitude: receiver.longitude * Math.PI / 180,
    height: receiver.height,
  }, fixed);
  return {
    latitude: degreesLat(geographic.latitude),
    longitude: degreesLong(geographic.longitude),
    altitude: geographic.height,
    elevation: look.elevation * 180 / Math.PI,
    azimuth: look.azimuth * 180 / Math.PI,
    range: look.rangeSat,
  };
}

// An instantaneous two-body (osculating) guide from the SGP4 state.
// Freeze Earth's orientation at the selected replay instant for the whole ring.
export const VISUAL_EARTH_RADIUS_KM = 6378.137;
export type OrbitPoint = { latitude:number; longitude:number; altitude:number };
export function orbitGuideAt(seconds:number, record: ReturnType<typeof json2satrec> = satellite):OrbitPoint[] {
  const date=new Date(seconds*1000), state=propagate(record,date);
  if(!state || !state.position || !state.velocity || typeof state.position==='boolean' || typeof state.velocity==='boolean') throw new Error('Orbit guide state unavailable');
  const angle=gstime(date), r=eciToEcf(state.position,angle), v=eciToEcf(state.velocity,angle);
  const radius=Math.hypot(r.x,r.y,r.z), u={x:r.x/radius,y:r.y/radius,z:r.z/radius};
  const radial=v.x*u.x+v.y*u.y+v.z*u.z;
  const tangent={x:v.x-radial*u.x,y:v.y-radial*u.y,z:v.z-radial*u.z};
  const speed=Math.hypot(tangent.x,tangent.y,tangent.z);
  const q={x:tangent.x/speed,y:tangent.y/speed,z:tangent.z/speed};
  const mu=398600.8, h=radius*speed, p=h*h/mu, ex=p/radius-1, ey=-radial*h/mu;
  const points=Array.from({length:240},(_,i)=>{
    const a=i*2*Math.PI/240, ca=Math.cos(a), sa=Math.sin(a), length=p/(1+ex*ca+ey*sa);
    const x=u.x*ca+q.x*sa,y=u.y*ca+q.y*sa,z=u.z*ca+q.z*sa;
    return {latitude:Math.atan2(z,Math.hypot(x,y))*180/Math.PI,longitude:Math.atan2(y,x)*180/Math.PI,altitude:length-VISUAL_EARTH_RADIUS_KM};
  });
  return [...points,points[0]];
}

function crossingBetween(left: number, right: number, mask: number): number {
  const startsAbove = positionAt(left).elevation >= mask;
  for (let step = 0; step < 20; step += 1) {
    const middle = (left + right) / 2;
    if ((positionAt(middle).elevation >= mask) === startsAbove) {
      left = middle;
    } else {
      right = middle;
    }
  }
  return (left + right) / 2;
}

export function findPass(start: number, end: number, mask: number = ELEVATION_MASK): Pass | null {
  let previous = positionAt(start).elevation;
  let rise = previous >= mask ? start : null;
  let peak = start;
  let peakElevation = previous;
  for (let time = start + 5; time <= end; time += 5) {
    const elevation = positionAt(time).elevation;
    if (rise === null && previous < mask && elevation >= mask) {
      rise = crossingBetween(time - 5, time, mask);
    }
    if (rise !== null && elevation > peakElevation) {
      peak = time;
      peakElevation = elevation;
    }
    if (rise !== null && previous >= mask && elevation < mask) {
      return { rise, set: crossingBetween(time - 5, time, mask), peak, peakElevation };
    }
    previous = elevation;
  }
  return null;
}

const calculatedPass = findPass(REPLAY_START, REPLAY_END);
if (!calculatedPass) {
  throw new Error('The frozen orbit fixture contains no complete pass.');
}
export const PASS: Pass = calculatedPass;

export function calculateDelivery(
  sizeMB: number,
  rateMBps: number,
  deadline: number,
  pass: Pass = PASS,
  setupSeconds: number = SETUP_SECONDS,
) {
  if (![sizeMB, rateMBps, deadline, setupSeconds, pass.rise, pass.set].every(Number.isFinite)
    || sizeMB < 0 || rateMBps <= 0 || setupSeconds < 0 || pass.set < pass.rise) {
    throw new Error('Invalid delivery settings.');
  }
  const transferStart = pass.rise + setupSeconds;
  const completion = transferStart + sizeMB / rateMBps;
  const fits = completion <= pass.set;
  return {
    transferStart,
    completion,
    fits,
    onTime: fits && completion <= deadline,
    margin: deadline - completion,
    capacityMB: Math.max(0, (pass.set - transferStart) * rateMBps),
  };
}

export function calculateTransferProgress(
  time: number,
  delivery: ReturnType<typeof calculateDelivery>,
  passEnd: number = PASS.set,
) {
  const duration = delivery.completion - delivery.transferStart;
  const elapsed = Math.max(0, Math.min(time, passEnd) - delivery.transferStart);
  if (duration === 0) return time >= delivery.completion && delivery.fits ? 100 : 0;
  return Math.min(100, elapsed / duration * 100);
}

export function formatTime(seconds: number, showSeconds = true) {
  return new Date(Math.round(seconds) * 1000).toISOString().slice(11, showSeconds ? 19 : 16);
}

export function formatDuration(seconds: number) {
  const rounded = Math.max(0, Math.round(seconds));
  return `${Math.floor(rounded / 60)}m ${String(rounded % 60).padStart(2, '0')}s`;
}

export function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type OrbitModel={name:string;positionAt:(seconds:number)=>Position;orbitGuideAt:(seconds:number)=>OrbitPoint[];historical:boolean;receiver?:Receiver};
export const REPLAY_MODEL:OrbitModel={name:'NOAA-20',positionAt,orbitGuideAt,historical:true,receiver:DEFAULT_RECEIVER};
