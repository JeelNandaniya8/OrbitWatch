import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { bindEarthNavigation, clampLatitude, clampZoom, createEarthFlight, dragEarth, wrapLongitude, type EarthActions } from './earthNavigation';
import { drawPlaceLabels } from './earthPlaces';
import { borders } from './earthBorders';
import GlobeTools from './GlobeTools';
import CanvasGlobe, { coverageRim, drawMissionMarkers, drawOrbitGuide, drawStarfield, EARTH_RADIUS_KM, HOME_VIEW, loadEarthImage } from './CanvasGlobe';
import { ELEVATION_MASK, DEFAULT_RECEIVER, REPLAY_MODEL, type OrbitModel } from './mission';

const DEG = Math.PI / 180;

function location(latitude: number, longitude: number, radius = 1) {
  const lat = latitude * DEG, lon = longitude * DEG;
  return new THREE.Vector3(radius * Math.cos(lat) * Math.cos(lon), radius * Math.sin(lat), -radius * Math.cos(lat) * Math.sin(lon));
}

export default function Globe({ time, model=REPLAY_MODEL }: { time: number; model?:OrbitModel }) {
  const container = useRef<HTMLDivElement>(null);
  const clock = useRef(time);
  const receiver=model.receiver??DEFAULT_RECEIVER;
  const redraw = useRef<(() => void) | null>(null);
  const controller = useRef<EarthActions | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [textureError, setTextureError] = useState(false);
  const [imagery, setImagery] = useState('Loading imagery…');
  const retryImage = useRef<(() => void) | null>(null);
  clock.current = time;
  useEffect(() => { redraw.current?.(); }, [time]);

  useEffect(() => {
    const host = container.current;
    if (!host || unavailable) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      setUnavailable(true);
      return;
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setClearColor(0x000000, 0);
    const view = renderer.domElement;
    view.tabIndex = 0;
    view.style.position = 'relative';
    view.setAttribute('aria-label', 'Interactive Earth with calculated '+model.name+' position and '+receiver.name+' receiver. Click and drag to rotate. Focus and scroll to zoom.');
    view.setAttribute('role', 'img');

    const canvasLayer = () => {
      const layer = document.createElement('canvas');
      layer.setAttribute('aria-hidden', 'true');
      layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      return layer;
    };
    const sky = canvasLayer(), markers = canvasLayer();
    const starContext = sky.getContext('2d')!, annotation = markers.getContext('2d')!;
    host.append(sky, view, markers);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
    camera.position.copy(location(HOME_VIEW.latitude, HOME_VIEW.longitude, 5));
    let earthView = { ...HOME_VIEW, zoom: 1 };
    let showLabels = true, showOrbit = true, focusedPlace = '', following = false;
    const updateCamera = () => {
      camera.position.copy(location(earthView.latitude, earthView.longitude, 5));
      camera.lookAt(0,0,0); camera.zoom=earthView.zoom;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
    };
    updateCamera();
    let disposed = false, frame = 0, width = 0, height = 0;
    const schedule = () => { if (!disposed && !frame) frame = requestAnimationFrame(draw); };
    redraw.current = schedule;

    const earthShader = new THREE.ShaderMaterial({
      uniforms: { basemap: { value: null as THREE.Texture | null }, hasMap: { value: 0 } },
      vertexShader: `
        varying vec2 mapUv;
        varying vec3 viewNormal;
        void main() {
          mapUv = uv;
          viewNormal = normalMatrix * normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 mapUv;
        varying vec3 viewNormal;
        uniform sampler2D basemap;
        uniform float hasMap;
        void main() {
          vec3 n = normalize(viewNormal);
          vec3 color = hasMap > 0.5 ? texture2D(basemap, mapUv).rgb : vec3(0.086, 0.235, 0.349);
          float key = max(0.0, dot(n, vec3(-0.54,0.48,0.68)));
          float light = 0.48 + 0.58 * key;
          float rim = pow(1.0 - max(n.z, 0.0), 3.0) * (0.5 + 0.5 * key);
          vec3 shaded = color * vec3(light * 0.92, light, light * 0.95 + 0.09);
          gl_FragColor = vec4(shaded + rim * vec3(0.075,0.20,0.29), 1.0);
        }`,
    });
    const texture = new THREE.Texture();
    const loadTexture = () => {
      setTextureError(false);
      setImagery('Loading imagery…');
      loadEarthImage().then(image => {
        if (disposed) return;
        setImagery(image.naturalWidth + ' × ' + image.naturalHeight + ' source');
        // The display-lighting shader operates on the same raw sRGB samples as the Canvas renderer.
        const max=renderer.capabilities.maxTextureSize;
        if(image.naturalWidth>max||image.naturalHeight>max){
          const fit=Math.min(max/image.naturalWidth,max/image.naturalHeight);
          const scaled=document.createElement('canvas');scaled.width=Math.floor(image.naturalWidth*fit);scaled.height=Math.floor(image.naturalHeight*fit);
          const ctx=scaled.getContext('2d');if(!ctx)throw new Error('Texture scaling unavailable');ctx.drawImage(image,0,0,scaled.width,scaled.height);
          texture.image=scaled;setImagery(scaled.width+' × '+scaled.height+' (GPU limit)');
        }else texture.image = image;
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        texture.needsUpdate = true;
        earthShader.uniforms.basemap.value = texture;
        earthShader.uniforms.hasMap.value = 1;
        schedule();
      }).catch(() => { if (!disposed) { setTextureError(true); setImagery('Imagery unavailable'); } });
    };
    retryImage.current = loadTexture;
    loadTexture();
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96), earthShader));

    const atmosphere = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false,
      vertexShader: `
        varying vec3 viewNormal;
        void main() {
          viewNormal = normalMatrix * normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec3 viewNormal;
        void main() {
          float thickness = smoothstep(0.0,0.375,abs(normalize(viewNormal).z));
          gl_FragColor = vec4(0.18,0.60,0.88,0.3 * pow(thickness,3.5));
        }`,
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.08, 96, 64), atmosphere));

    const grid = new THREE.LineBasicMaterial({ color: 0xafd9ed, transparent: true, opacity: 0.025, depthWrite: false });
    const line = (points: THREE.Vector3[], material: THREE.LineBasicMaterial | THREE.LineDashedMaterial) => {
      const shape = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), material);
      if (material instanceof THREE.LineDashedMaterial) shape.computeLineDistances();
      scene.add(shape);
      return shape;
    };
    for (let lat = -60; lat <= 60; lat += 30) {
      line(Array.from({ length: 121 }, (_, i) => location(lat, i * 3 - 180, 1.001)), grid);
    }
    for (let lon = -180; lon < 180; lon += 45) {
      line(Array.from({ length: 61 }, (_, i) => location(i * 3 - 90, lon, 1.001)), grid);
    }
    const borderPositions:number[]=[];
    for(const points of borders)for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],dl=wrapLongitude(b.longitude-a.longitude),steps=Math.max(1,Math.ceil(Math.max(Math.abs(dl),Math.abs(b.latitude-a.latitude))/1.5));
      for(let j=0;j<steps;j++)for(const t of [j/steps,(j+1)/steps]){
        const point=location(a.latitude+(b.latitude-a.latitude)*t,a.longitude+dl*t,1.002);
        borderPositions.push(point.x,point.y,point.z);
      }
    }
    const boundaryGeometry=new THREE.BufferGeometry();
    boundaryGeometry.setAttribute('position',new THREE.Float32BufferAttribute(borderPositions,3));
    const boundaryMesh=new THREE.LineSegments(boundaryGeometry,new THREE.LineBasicMaterial({color:0xd4dff2,transparent:true,opacity:.38,depthWrite:false}));
    scene.add(boundaryMesh);
    if(model.historical) line(coverageRim.map(p => location(p.latitude, p.longitude, 1.002)),
      new THREE.LineDashedMaterial({ color: 0x87ebe5, dashSize: 0.011, gapSize: 0.019, transparent: true, opacity: 0.66 }));

    const station = location(receiver.latitude, receiver.longitude);
    const signal = line([station, station],
      new THREE.LineDashedMaterial({ color: 0x8cf2ea, dashSize: 0.014, gapSize: 0.020, transparent: true, opacity: 0.9 }));
    signal.frustumCulled = false;
    const look = new THREE.Vector3(), projected = new THREE.Vector3();

    const screenPoint = (point: THREE.Vector3) => {
      const depth = point.dot(look);
      // For an orthographic camera, the projected unit disk occludes points behind its front surface.
      const visible = depth >= 0 || point.lengthSq() - depth * depth > 1;
      projected.copy(point).project(camera);
      return { x: (projected.x + 1) * width / 2, y: (1 - projected.y) * height / 2, visible };
    };
    function draw() {
      frame = 0;
      if (disposed || !width || !height) return;
      const sat = model.positionAt(clock.current);
      if(following){earthView.latitude=clampLatitude(sat.latitude);earthView.longitude=wrapLongitude(sat.longitude);updateCamera();}
      const guide=model.orbitGuideAt(clock.current), current=guide[0];
      const spacecraft = location(current.latitude,current.longitude,1+current.altitude/EARTH_RADIUS_KM);
      signal.visible = sat.elevation >= ELEVATION_MASK;
      if (signal.visible) {
        const positions = signal.geometry.getAttribute('position');
        positions.setXYZ(1, spacecraft.x, spacecraft.y, spacecraft.z);
        positions.needsUpdate = true;
        signal.computeLineDistances();
      }
      renderer.render(scene, camera);
      look.copy(camera.position).normalize();
      annotation.clearRect(0, 0, width, height);
      if(showOrbit)drawOrbitGuide(annotation,guide,(lat,lon,alt)=>screenPoint(location(lat,lon,1+alt/EARTH_RADIUS_KM)));
      if(showLabels) drawPlaceLabels(annotation,(lat,lon)=>screenPoint(location(lat,lon,1)),width,height,earthView.zoom,focusedPlace,[screenPoint(station),screenPoint(spacecraft)]);
      drawMissionMarkers(annotation, screenPoint(station), screenPoint(spacecraft), width, height, model.name,receiver.name);
    }
    const apply=()=>{updateCamera();schedule();};
    const flight=createEarthFlight(next=>{earthView=next;apply();});
    const zoom=(factor:number)=>{flight.cancel();earthView.zoom=clampZoom(earthView.zoom*factor);apply();};
    const reset=()=>{following=false;focusedPlace='';flight.fly(earthView,{...HOME_VIEW,zoom:1});};
    controller.current={reset,zoom,focus:(lat,lon,name)=>{following=false;focusedPlace=name;flight.fly(earthView,{latitude:clampLatitude(lat),longitude:wrapLongitude(lon),zoom:2.5});},labels:visible=>{showLabels=visible;schedule();},borders:visible=>{boundaryMesh.visible=visible;schedule();},orbit:visible=>{showOrbit=visible;schedule();},follow:enabled=>{flight.cancel();following=enabled;focusedPlace='';schedule();}};
    const unbind=bindEarthNavigation(view,{drag:(dx,dy)=>{if(following)return;flight.cancel();earthView=dragEarth(earthView,dx,dy,height);apply();},zoom,release:()=>{}});
    const key=(event:KeyboardEvent)=>{
      const offsets:Record<string,[number,number]>={ArrowLeft:[0,8],ArrowRight:[0,-8],ArrowUp:[8,0],ArrowDown:[-8,0]};
      const delta=offsets[event.key];if(!delta)return;event.preventDefault();if(following)return;flight.cancel();
      earthView.latitude=clampLatitude(earthView.latitude+delta[0]);earthView.longitude=wrapLongitude(earthView.longitude+delta[1]);apply();
    };
    const resize = () => {
      width = host.clientWidth; height = host.clientHeight;
      if (!width || !height) return;
      const radius = Math.min(width * 0.436, height * 0.448);
      const cx = width * (width > 500 ? 0.535 : 0.5), cy = height * 0.505;
      camera.left = -cx / radius;
      camera.right = (width - cx) / radius;
      camera.top = cy / radius;
      camera.bottom = -(height - cy) / radius;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      for (const layer of [sky, markers]) {
        layer.width = Math.round(width * ratio);
        layer.height = Math.round(height * ratio);
      }
      starContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      annotation.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawStarfield(starContext, width, height);
      schedule();
    };
    const lost = (event: Event) => { event.preventDefault(); setUnavailable(true); };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    view.addEventListener('keydown', key);
    view.addEventListener('webglcontextlost', lost);
    resize();
    return () => {
      disposed = true;
      retryImage.current = null;
      redraw.current = null;
      controller.current = null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      view.removeEventListener('keydown', key);
      view.removeEventListener('webglcontextlost', lost);
      unbind();
      flight.cancel();
      texture.dispose();
      const materials = new Set<THREE.Material>();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          object.geometry.dispose();
          const attached = Array.isArray(object.material) ? object.material : [object.material];
          attached.forEach(material => materials.add(material));
        }
      });
      materials.forEach(material => material.dispose());
      renderer.dispose();
      sky.remove();
      markers.remove();
      view.remove();
    };
  }, [unavailable,model,receiver]);

  return (
    <div className="globe-wrapper" data-renderer={unavailable ? 'software' : 'webgl'}>
      <div className="globe-canvas" ref={container} hidden={unavailable} />
      {unavailable && <CanvasGlobe time={time} model={model} />}
      {textureError && !unavailable && <p className="texture-error">Earth imagery unavailable. Orbit geometry is still calculated. <button type="button" onClick={() => retryImage.current?.()}>Retry image</button></p>}
      {!unavailable && <GlobeTools actions={controller} imagery={imagery} satelliteName={model.name} />}
      {!unavailable && <p className="globe-instruction">Click and drag to rotate. Focus and scroll to zoom</p>}
    </div>
  );
}
