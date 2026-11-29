import { useEffect, useRef, useState } from 'react';
import earthImageUrl from '/images/earth.jpg?url';
import { projectEarth } from './earthView';
import { bindEarthNavigation, clampLatitude, clampZoom, createEarthFlight, dragEarth, wrapLongitude, type EarthActions } from './earthNavigation';
import { drawPlaceLabels } from './earthPlaces';
import { borders } from './earthBorders';
import GlobeTools from './GlobeTools';
import { ELEVATION_MASK, OBSERVER, DEFAULT_RECEIVER, REPLAY_MODEL, VISUAL_EARTH_RADIUS_KM, type OrbitPoint, type OrbitModel } from './mission';

let earthImage: Promise<HTMLImageElement> | undefined;

const decodeImage = (url: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Earth basemap image could not be loaded.'));
  image.src = url;
});

export function loadEarthImage() {
  if (!earthImage) {
    // Normally Vite resolves the JPEG relative to its deployed bundle. Embedded previews
    // can block that request. Their fallback chunk carries the identical image bytes.
    earthImage = decodeImage(new URL(import.meta.env.BASE_URL + 'images/earth-hd.jpg', document.baseURI).href)
      .catch(() => decodeImage(earthImageUrl))
      .catch(async () => decodeImage((await import('../public/images/earth.jpg?inline')).default))
      .catch(error => { earthImage = undefined; throw error; });
  }
  return earthImage;
}

const DEG = Math.PI / 180;
export const HOME_VIEW = { latitude: 17, longitude: 65 };
export const EARTH_RADIUS_KM = VISUAL_EARTH_RADIUS_KM;

const maskRadians = ELEVATION_MASK * DEG;
const coverageAngle = Math.acos(Math.cos(maskRadians) / (1 + 830 / EARTH_RADIUS_KM)) - maskRadians;
export const coverageRim = Array.from({ length: 121 }, (_, index) => {
  const bearing = index * 2 * Math.PI / 120;
  const latitude = OBSERVER.latitude * DEG;
  const targetLatitude = Math.asin(Math.sin(latitude) * Math.cos(coverageAngle)
    + Math.cos(latitude) * Math.sin(coverageAngle) * Math.cos(bearing));
  const targetLongitude = OBSERVER.longitude * DEG + Math.atan2(Math.sin(bearing) * Math.sin(coverageAngle) * Math.cos(latitude),
    Math.cos(coverageAngle) - Math.sin(latitude) * Math.sin(targetLatitude));
  return { latitude: targetLatitude / DEG, longitude: targetLongitude / DEG };
});

const graticule = [
  ...Array.from({ length: 5 }, (_, line) => Array.from({ length: 121 }, (_, i) => ({ latitude: line * 30 - 60, longitude: i * 3 - 180 }))),
  ...Array.from({ length: 8 }, (_, line) => Array.from({ length: 61 }, (_, i) => ({ latitude: i * 3 - 90, longitude: line * 45 - 180 }))),
];

type ScreenPoint = { x: number; y: number; visible: boolean };

export function drawStarfield(ctx: CanvasRenderingContext2D, width: number, height: number) {
  // The fixed seed keeps the illustration stable while the replay clock advances.
  let seed = 31671;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let index = 0; index < Math.round(width * height / 2150); index += 1) {
    const x = random() * width;
    const y = random() * height;
    const brightness = random();
    ctx.fillStyle = `rgba(177,209,236,${0.14 + brightness * 0.46})`;
    ctx.beginPath();
    ctx.arc(x, y, 0.35 + brightness ** 3 * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Same projected guide for WebGL and software. The far-side arc is deliberately
// dashed and subdued, so it reads as hidden rather than an abrupt broken line.
export function drawOrbitGuide(ctx:CanvasRenderingContext2D, points:OrbitPoint[], project:(lat:number,lon:number,alt:number)=>ScreenPoint) {
  const projected=points.map(p=>project(p.latitude,p.longitude,p.altitude));
  ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
  for(const hidden of [true,false]){
    ctx.beginPath();
    let drawing=false;
    for(let i=1;i<projected.length;i++){
      const a=projected[i-1],b=projected[i],aMatch=(!a.visible)===hidden,bMatch=(!b.visible)===hidden;
      if(!aMatch&&!bMatch){drawing=false;continue;}
      const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if(!drawing)ctx.moveTo(aMatch?a.x:mx,aMatch?a.y:my);
      ctx.lineTo(bMatch?b.x:mx,bMatch?b.y:my);drawing=bMatch;
    }
    ctx.strokeStyle=hidden?'rgba(195,220,246,.25)':'rgba(206,231,255,.92)';
    ctx.lineWidth=hidden?1:1.55;ctx.setLineDash(hidden?[3,5]:[]);ctx.stroke();
  }
  ctx.restore();
}

export function drawMissionMarkers(ctx: CanvasRenderingContext2D, station: ScreenPoint, spacecraft: ScreenPoint, width: number, height: number, satelliteName='NOAA-20',receiverName='Ahmedabad') {
  const label = (point: ScreenPoint, title: string, accent: string, side: number, lift: number) => {
    ctx.font = '500 10px "IBM Plex Mono", monospace';
    const padding = 7;
    const w = ctx.measureText(title).width + padding * 2;
    if ((side < 0 && point.x < w + 25) || (side > 0 && point.x > width - w - 25)) side *= -1;
    const end = point.x + side * 19;
    const y = Math.min(height - 12, Math.max(12, point.y + lift));
    const left = side < 0 ? end - w : end;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.78;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(point.x + side * 5, point.y);
    ctx.lineTo(point.x + side * 14, y);
    ctx.lineTo(end, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(5,17,30,0.87)';
    ctx.beginPath();
    ctx.roundRect(left, y - 9, w, 18, 3);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, left + padding, y + 0.5);
  };
  ctx.save();
  if (station.visible) {
    ctx.fillStyle = 'rgba(5,34,47,0.85)';
    ctx.strokeStyle = '#83eaf0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(station.x, station.y, 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c7fbff';
    ctx.beginPath();
    ctx.arc(station.x, station.y, 2, 0, Math.PI * 2);
    ctx.fill();
    label(station, receiverName, '#bbf3f7', -1, -12);
  }
  if (spacecraft.visible) {
    ctx.save();
    ctx.translate(spacecraft.x, spacecraft.y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = '#efb96d';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.fillStyle = '#a66e37';
    ctx.fillRect(-10, -2.4, 5, 4.8);
    ctx.fillRect(5, -2.4, 5, 4.8);
    ctx.strokeStyle = '#f2bd79';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-10, -2.4, 5, 4.8);
    ctx.strokeRect(5, -2.4, 5, 4.8);
    ctx.fillStyle = '#ffd491';
    ctx.shadowColor = '#ffc776';
    ctx.shadowBlur = 8;
    ctx.fillRect(-2.6, -3.8, 5.2, 7.6);
    ctx.restore();
    label(spacecraft, satelliteName, '#ffda9f', 1, -16);
  }
  ctx.restore();
}

export default function CanvasGlobe({ time, model=REPLAY_MODEL }: { time: number; model?:OrbitModel }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [textureError, setTextureError] = useState(false);
  const [imagery, setImagery] = useState('Loading imagery…');
  const retryImage = useRef<(() => void) | null>(null);
  const clock = useRef(time);
  const receiver=model.receiver??DEFAULT_RECEIVER;
  const redraw = useRef<(() => void) | null>(null);
  const actions = useRef<EarthActions | null>(null);
  clock.current = time;
  useEffect(() => { redraw.current?.(); }, [time]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const context = element.getContext('2d');
    if (!context) return;
    const planet = document.createElement('canvas');
    const surface = planet.getContext('2d')!;
    const scenery = document.createElement('canvas');
    const background = scenery.getContext('2d')!;
    let { latitude, longitude } = HOME_VIEW;
    let zoom = 1;
    let width = 0, height = 0, radius = 0, cx = 0, cy = 0, ratio = 1;
    let frame = 0, disposed = false, dirty = true;
    let texture: ImageData | null = null;
    let dragging=false, flying=false, following=false, showOrbit=true, showBorders=true, showLabels=true, focusedPlace='';

    const drawSurface = () => {
      const size = Math.min(dragging || flying || following ? 400 : 1200, Math.max(100, Math.ceil(2 * radius * ratio)));
      if (planet.width !== size || planet.height !== size) {
        planet.width = size;
        planet.height = size;
      }
      const pixels = surface.createImageData(size, size);
      const data = pixels.data;
      const half = size / 2;
      const sinTilt = Math.sin(latitude * DEG), cosTilt = Math.cos(latitude * DEG);
      const tw = texture?.width ?? 0, th = texture?.height ?? 0, texels = texture?.data;
      for (let row = 0; row < size; row += 1) {
        const y = (half - row - 0.5) / half;
        const halfScan = Math.sqrt(1 - y * y) * half;
        const first = Math.max(0, Math.ceil(half - halfScan - 0.5));
        const last = Math.min(size - 1, Math.floor(half + halfScan - 0.5));
        for (let col = first; col <= last; col += 1) {
          const x = (col + 0.5 - half) / half;
          const z = Math.sqrt(Math.max(0, 1 - y * y - x * x));
          let r = 22, g = 60, b = 89;
          if (texels) {
            const lon = longitude * DEG + Math.atan2(x, z * cosTilt - y * sinTilt);
            const lat = Math.asin(Math.min(1, Math.max(-1, y * cosTilt + z * sinTilt)));
            const u = ((lon / (2 * Math.PI) + 1.5) % 1) * tw;
            const v = Math.min(th - 1, (0.5 - lat / Math.PI) * th);
            const col0 = Math.floor(u), row0 = Math.max(0, Math.floor(v));
            const col1 = (col0 + 1) % tw, row1 = Math.min(row0 + 1, th - 1);
            const p00 = 4 * (row0 * tw + col0), p01 = 4 * (row0 * tw + col1);
            const p10 = 4 * (row1 * tw + col0), p11 = 4 * (row1 * tw + col1);
            const fu = u - col0, fv = v - row0;
            const a = (1 - fu) * (1 - fv), b0 = fu * (1 - fv), c = (1 - fu) * fv, d = fu * fv;
            r = texels[p00] * a + texels[p01] * b0 + texels[p10] * c + texels[p11] * d;
            g = texels[p00 + 1] * a + texels[p01 + 1] * b0 + texels[p10 + 1] * c + texels[p11 + 1] * d;
            b = texels[p00 + 2] * a + texels[p01 + 2] * b0 + texels[p10 + 2] * c + texels[p11 + 2] * d;
          }
          // Fixed display lighting gives shape to the basemap; it does not model sunlight at replay time.
          const key = Math.max(0, -0.54 * x + 0.48 * y + 0.68 * z);
          const light = 0.48 + 0.58 * key;
          const rim = (1 - z) ** 3 * (0.5 + 0.5 * key);
          const index = 4 * (row * size + col);
          data[index] = r * light * 0.92 + rim * 19;
          data[index + 1] = g * light + rim * 51;
          data[index + 2] = b * (light * 0.95 + 0.09) + rim * 74;
          data[index + 3] = Math.min(255, z * z * half * 190);
        }
      }
      surface.putImageData(pixels, 0, 0);
    };

    const project = (lat: number, lon: number, altitude = 0) => {
      const point = projectEarth(lat, lon, latitude, longitude, 1 + altitude / EARTH_RADIUS_KM);
      return { x: cx + point.x * radius, y: cy - point.y * radius, visible: point.visible };
    };
    const path = (points: { latitude: number; longitude: number; altitude?: number }[], color: string, weight: number, dash: number[] = []) => {
      background.beginPath();
      let continuous = false;
      for (const point of points) {
        const screen = project(point.latitude, point.longitude, point.altitude);
        if (!screen.visible) { continuous = false; continue; }
        if (continuous) background.lineTo(screen.x, screen.y);
        else background.moveTo(screen.x, screen.y);
        continuous = true;
      }
      background.strokeStyle = color;
      background.lineWidth = weight;
      background.setLineDash(dash);
      background.stroke();
      background.setLineDash([]);
    };

    const drawScenery = () => {
      background.clearRect(0, 0, width, height);
      drawStarfield(background, width, height);
      const atmosphere = background.createRadialGradient(cx, cy, radius * 0.985, cx, cy, radius * 1.10);
      atmosphere.addColorStop(0, 'rgba(85,190,243,0.46)');
      atmosphere.addColorStop(0.10, 'rgba(48,153,214,0.27)');
      atmosphere.addColorStop(0.30, 'rgba(42,129,197,0.11)');
      atmosphere.addColorStop(0.72, 'rgba(30,107,175,0.025)');
      atmosphere.addColorStop(1, 'rgba(25,90,165,0)');
      background.fillStyle = atmosphere;
      background.beginPath();
      background.arc(cx, cy, radius * 1.10, 0, Math.PI * 2);
      background.fill();
      drawSurface();
      background.drawImage(planet, cx - radius, cy - radius, radius * 2, radius * 2);
      graticule.forEach((line) => path(line, 'rgba(174,219,239,0.025)', 0.7));
      if(showBorders) borders.forEach(line=>path(line,'rgba(212,223,242,.42)',.7));
      if(model.historical) path(coverageRim, 'rgba(135,235,229,0.66)', 0.95, [2, 4]);
    };
    const draw = () => {
      frame = 0;
      if (disposed || !width || !height) return;
      const sat = model.positionAt(clock.current);
      if(following){const lat=clampLatitude(sat.latitude),lon=wrapLongitude(sat.longitude);if(Math.abs(lat-latitude)+Math.abs(wrapLongitude(lon-longitude))>.12){latitude=lat;longitude=lon;dirty=true;}}
      if (dirty) { drawScenery(); dirty = false; }
      context.clearRect(0, 0, width, height);
      context.drawImage(scenery, 0, 0, width, height);
      const guide=model.orbitGuideAt(clock.current), current=guide[0];
      if(showOrbit)drawOrbitGuide(context,guide,project);
      const spacecraft = project(current.latitude,current.longitude,current.altitude);
      const station = project(receiver.latitude, receiver.longitude);
      if (station.visible && spacecraft.visible && sat.elevation >= ELEVATION_MASK) {
        context.beginPath();
        context.moveTo(station.x, station.y);
        context.lineTo(spacecraft.x, spacecraft.y);
        context.strokeStyle = 'rgba(140,242,234,0.9)';
        context.setLineDash([2.5, 4]);
        context.lineWidth = 1.15;
        context.stroke();
        context.setLineDash([]);
      }
      if(showLabels) drawPlaceLabels(context,project,width,height,zoom,focusedPlace,[station,spacecraft]);
      drawMissionMarkers(context, station, spacecraft, width, height, model.name,receiver.name);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
    redraw.current = schedule;
    const invalidate = () => { dirty = true; schedule(); };
    const resize = () => {
      width = element.clientWidth;
      height = element.clientHeight;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      cx = width * (width > 500 ? 0.535 : 0.5);
      cy = height * 0.505;
      radius = Math.min(width * 0.436, height * 0.448) * zoom;
      const pixelWidth = Math.round(width * ratio), pixelHeight = Math.round(height * ratio);
      // The visible canvas can outlive the offscreen cache across a React effect remount.
      for (const layer of [element, scenery]) {
        if (layer.width !== pixelWidth) layer.width = pixelWidth;
        if (layer.height !== pixelHeight) layer.height = pixelHeight;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      background.setTransform(ratio, 0, 0, ratio, 0, 0);
      invalidate();
    };
    const flight=createEarthFlight((next,moving)=>{flying=moving;latitude=next.latitude;longitude=next.longitude;zoom=next.zoom;radius=Math.min(width*.436,height*.448)*zoom;invalidate();});
    const cancelFlight=()=>{flight.cancel();flying=false;};
    const zoomBy=(factor:number)=>{cancelFlight();zoom=clampZoom(zoom*factor);resize();};
    actions.current={
      reset:()=>{following=false;focusedPlace='';flight.fly({latitude,longitude,zoom},{...HOME_VIEW,zoom:1});},
      zoom:zoomBy,focus:(lat,lon,name)=>{following=false;focusedPlace=name;flight.fly({latitude,longitude,zoom},{latitude:clampLatitude(lat),longitude:wrapLongitude(lon),zoom:2.5});},
      labels:visible=>{showLabels=visible;schedule();},
      borders:visible=>{showBorders=visible;invalidate();},
      orbit:visible=>{showOrbit=visible;schedule();},
      follow:enabled=>{cancelFlight();following=enabled;focusedPlace='';invalidate();},
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    const loadTexture = () => {
      setTextureError(false);
      setImagery('Loading imagery…');
      loadEarthImage().then(image => {
        if (disposed) return;
        setImagery(image.naturalWidth + ' × ' + image.naturalHeight + ' source');
        const source = document.createElement('canvas');
        source.width = image.naturalWidth;
        source.height = image.naturalHeight;
        const sourceContext = source.getContext('2d')!;
        sourceContext.drawImage(image, 0, 0);
        texture = sourceContext.getImageData(0, 0, source.width, source.height);
        invalidate();
      }).catch(() => { if (!disposed) { setTextureError(true); setImagery('Imagery unavailable'); } });
    };
    retryImage.current = loadTexture;
    loadTexture();
    const unbind=bindEarthNavigation(element,{drag:(dx,dy)=>{if(following)return;cancelFlight();dragging=true;const next=dragEarth({latitude,longitude,zoom},dx,dy,height);latitude=next.latitude;longitude=next.longitude;invalidate();},zoom:zoomBy,release:()=>{if(dragging){dragging=false;invalidate();}}});
    const key = (event: KeyboardEvent) => {
      const steps: Record<string, [number, number]> = { ArrowLeft: [0, 8], ArrowRight: [0, -8], ArrowUp: [8, 0], ArrowDown: [-8, 0] };
      const step = steps[event.key];
      if (!step) return;
      event.preventDefault();if(following)return;cancelFlight();
      latitude = Math.max(-85, Math.min(85, latitude + step[0]));
      longitude = ((longitude + step[1] + 540) % 360) - 180;
      invalidate();
    };
    element.addEventListener('keydown', key);
    resize();
    return () => {
      disposed = true;
      retryImage.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      unbind();
      cancelFlight();
      element.removeEventListener('keydown', key);
      redraw.current = null;
      actions.current = null;
    };
  }, [model,receiver]);

  return <>
    <canvas className="software-globe" ref={canvas} tabIndex={0} role="img"
      aria-label={`Interactive Earth with calculated ${model.name} position and ${receiver.name} receiver. Click and drag to rotate. Focus and scroll to zoom.`} />
    {textureError && <p className="texture-error">Earth imagery unavailable. Orbit geometry is still calculated. <button type="button" onClick={() => retryImage.current?.()}>Retry image</button></p>}
    <GlobeTools actions={actions} imagery={imagery} satelliteName={model.name} />
    <p className="globe-instruction">Click and drag to rotate. Focus and scroll to zoom</p>
  </>;
}
