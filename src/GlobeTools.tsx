import {useId,useState,type RefObject} from 'react';
import {places,placeName,type Place} from './earthPlaces';
import type {EarthActions} from './earthNavigation';
export default function GlobeTools({actions,imagery,satelliteName='NOAA-20'}:{actions:RefObject<EarthActions|null>;imagery:string;satelliteName?:string}) {
 const id=useId(),[open,setOpen]=useState(false),[query,setQuery]=useState(''),[labels,setLabels]=useState(true),[borders,setBorders]=useState(true),[orbit,setOrbit]=useState(true),[following,setFollowing]=useState(false),[message,setMessage]=useState('');
 const matches=query.trim()?places.filter(p=>placeName(p).toLowerCase().includes(query.trim().toLowerCase())).slice(0,12):places.slice(0,8);
 const go=(p:Place)=>{setFollowing(false);actions.current?.focus(p.latitude,p.longitude,placeName(p));actions.current?.labels(true);setLabels(true);setQuery(placeName(p));setMessage('Centered on '+placeName(p));setOpen(false);};
 return <div className="globe-controls" aria-label="Earth view controls">
 <button onClick={()=>{actions.current?.reset();setFollowing(false);setQuery('');setMessage('Earth recentered');}}>Recenter</button>
 <button aria-label="Zoom in on Earth" onClick={()=>actions.current?.zoom(1.2)}>+</button>
 <button aria-label="Zoom out from Earth" onClick={()=>actions.current?.zoom(1/1.2)}>−</button>
 <button className="globe-places-toggle" type="button" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>Places</button>
 {following&&<span className="globe-follow-indicator">Following {satelliteName}</span>}
 {open&&<div className="globe-places-panel" id={id}>
 <label htmlFor={id+'-search'}>Find a city</label><input id={id+'-search'} value={query} onChange={e=>setQuery(e.target.value)} placeholder="Ahmedabad, Tokyo…" onKeyDown={e=>{if(e.key==='Enter'&&matches.length){e.preventDefault();go(matches[0]);}if(e.key==='Escape'){e.stopPropagation();setOpen(false);}}}/>
 <label className="globe-label-toggle"><input type="checkbox" checked={labels} onChange={e=>{setLabels(e.target.checked);actions.current?.labels(e.target.checked);}}/> Show city labels</label>
 <label className="globe-label-toggle"><input type="checkbox" checked={borders} onChange={e=>{setBorders(e.target.checked);actions.current?.borders(e.target.checked);}}/> Show country boundaries</label>
 <label className="globe-label-toggle"><input type="checkbox" checked={orbit} onChange={e=>{setOrbit(e.target.checked);actions.current?.orbit(e.target.checked);}}/> Show orbit guide</label>
 <label className="globe-label-toggle"><input type="checkbox" checked={following} onChange={e=>{setFollowing(e.target.checked);actions.current?.follow(e.target.checked);setMessage(e.target.checked?'Following calculated '+satelliteName+' position. Turn off to drag.':'Manual Earth navigation enabled');}}/> Follow {satelliteName}</label>
 {following&&<small>Turn off follow to rotate manually.</small>}
 <div className="globe-place-results">{matches.map(p=><button type="button" key={placeName(p)+p.latitude} onClick={()=>go(p)}>{p.name}<small>{p.country}</small></button>)}{!matches.length&&<p>No matching city in the offline catalogue.</p>}</div><small>Earth texture: {imagery}</small><small>Natural Earth · selected world cities</small>
 </div>}<span className="sr-only" aria-live="polite">{message}</span></div>;
}
