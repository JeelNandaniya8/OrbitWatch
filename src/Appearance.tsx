import {useEffect,useState} from 'react';
type Preference='system'|'light'|'dark';
const key='orbitwatch-appearance';
function read():Preference{try{const value=localStorage.getItem(key);return value==='light'||value==='dark'?value:'system';}catch{return 'system';}}
function apply(preference:Preference){const mode=preference==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):preference;document.documentElement.dataset.theme=mode;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',mode==='dark'?'#101113':'#f5f4f0');}
apply(read());
export default function Appearance(){
 const [preference,setPreference]=useState<Preference>(read);
 useEffect(()=>{apply(preference);const media=window.matchMedia('(prefers-color-scheme: dark)');const change=()=>apply(preference);media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[preference]);
 return <label className="appearance-control" title="Choose appearance"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path fill="currentColor" stroke="none" d="M12 3a9 9 0 0 1 0 18z"/></svg><span className="sr-only">Appearance</span><select aria-label="Appearance" value={preference} onChange={e=>{const next=e.target.value as Preference;setPreference(next);apply(next);try{localStorage.setItem(key,next);}catch{}}}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>;
}
