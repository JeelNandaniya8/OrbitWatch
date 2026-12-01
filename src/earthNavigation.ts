export type EarthView = { latitude: number; longitude: number; zoom: number };
export const clampLatitude = (lat:number) => Math.max(-85,Math.min(85,lat));
export const wrapLongitude = (lon:number) => ((lon+180)%360+360)%360-180;
export const clampZoom = (zoom:number) => Math.max(.72,Math.min(4,zoom));
export function dragEarth(v:EarthView,dx:number,dy:number,height:number):EarthView {
  const speed=140/Math.max(180,height)/v.zoom;
  return {...v,longitude:wrapLongitude(v.longitude-dx*speed),latitude:clampLatitude(v.latitude+dy*speed)};
}
export type EarthActions={reset:()=>void;zoom:(factor:number)=>void;focus:(lat:number,lon:number,name:string)=>void;labels:(visible:boolean)=>void;borders:(visible:boolean)=>void;orbit:(visible:boolean)=>void;follow:(enabled:boolean)=>void};
export function bindEarthNavigation(el:HTMLElement, cb:{drag:(dx:number,dy:number)=>void;zoom:(factor:number)=>void;release:()=>void}) {
  const pointers=new Map<number,{x:number;y:number}>(); let moved=false;
  const distance=()=>{const [a,b]=[...pointers.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;};
  const down=(e:PointerEvent)=>{if(e.button!==0||pointers.size>=2||(e.pointerType!=='touch'&&pointers.size))return;if(!pointers.size)moved=false;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});el.setPointerCapture(e.pointerId);el.focus({preventScroll:true});el.classList.add('dragging');};
  const up=(e:PointerEvent)=>{pointers.delete(e.pointerId);if(!pointers.size){el.classList.remove('dragging');cb.release();}};
  const move=(e:PointerEvent)=>{const prev=pointers.get(e.pointerId);if(!prev)return;if(e.pointerType!=='touch'&&!(e.buttons&1)){up(e);return;}const dx=e.clientX-prev.x,dy=e.clientY-prev.y;if(pointers.size===1&&!moved&&Math.hypot(dx,dy)<3)return;moved=true;const before=distance();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const after=distance();if(before>1&&after>1)cb.zoom(after/before);}else cb.drag(dx,dy);};
  const wheel=(e:WheelEvent)=>{if(document.activeElement!==el&&!e.ctrlKey&&!e.metaKey)return;e.preventDefault();const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?120:1);cb.zoom(Math.exp(-Math.max(-200,Math.min(200,dy))*.002));};
  const double=(e:MouseEvent)=>{if(e.button===0)cb.zoom(1.5);};
  const blur=()=>{pointers.clear();el.classList.remove('dragging');cb.release();};
  el.addEventListener('pointerdown',down);el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up);el.addEventListener('lostpointercapture',up);el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('dblclick',double);window.addEventListener('blur',blur);
  return ()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('lostpointercapture',up);el.removeEventListener('wheel',wheel);el.removeEventListener('dblclick',double);window.removeEventListener('blur',blur);pointers.clear();el.classList.remove('dragging');};
}

// Interpolate along the shortest longitude arc, including across the antimeridian.
export function interpolateEarth(from:EarthView,to:EarthView,progress:number):EarthView {
  const t=Math.max(0,Math.min(1,progress));
  return {latitude:from.latitude+(to.latitude-from.latitude)*t,longitude:wrapLongitude(from.longitude+wrapLongitude(to.longitude-from.longitude)*t),zoom:from.zoom*Math.pow(to.zoom/from.zoom,t)};
}
// Unit-mass damped spring, stiffness 360 N/m and damping 32 Ns/m.
export function earthSpring(seconds:number):number {
  const t=Math.max(0,seconds), damping=32, stiffness=360;
  const w=Math.sqrt(stiffness-damping*damping/4);
  return 1-Math.exp(-damping*t/2)*(Math.cos(w*t)+damping/(2*w)*Math.sin(w*t));
}
export function createEarthFlight(apply:(view:EarthView,moving:boolean)=>void){
 let frame=0;
 const cancel=()=>{cancelAnimationFrame(frame);frame=0;};
 const fly=(from:EarthView,to:EarthView)=>{
   cancel();
   if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){apply(to,false);return;}
   const start=performance.now(),duration=440;
   const tick=(now:number)=>{
     const elapsed=Math.max(0,now-start);
     const done=elapsed>=duration;
     apply(done?to:interpolateEarth(from,to,earthSpring(elapsed/1000)),!done);
     if(!done)frame=requestAnimationFrame(tick);else frame=0;
   };
   frame=requestAnimationFrame(tick);
 };
 return {fly,cancel};
}
