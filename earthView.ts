const DEG = Math.PI / 180;

export function projectEarth(latitude: number, longitude: number, centreLat: number, centreLon: number, radius = 1) {
  const lat = latitude * DEG;
  const delta = (longitude - centreLon) * DEG;
  const tilt = centreLat * DEG;
  const x = radius * Math.cos(lat) * Math.sin(delta);
  const y = radius * (Math.sin(lat) * Math.cos(tilt) - Math.cos(lat) * Math.cos(delta) * Math.sin(tilt));
  const depth = radius * (Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(delta) * Math.cos(tilt));
  return { x, y, visible: depth >= 0 || x * x + y * y > 1 };
}

export function earthLocation(x: number, y: number, centreLat: number, centreLon: number) {
  const disk = x * x + y * y;
  if (disk > 1) return null;
  const tilt = centreLat * DEG;
  const depth = Math.sqrt(1 - disk);
  const latitude = Math.asin(Math.max(-1, Math.min(1, y * Math.cos(tilt) + depth * Math.sin(tilt)))) / DEG;
  const longitude = centreLon + Math.atan2(x, depth * Math.cos(tilt) - y * Math.sin(tilt)) / DEG;
  return { latitude, longitude: ((longitude + 540) % 360) - 180 };
}
