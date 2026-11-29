import {useEffect,useRef,useState} from 'react';
import QuickNavigation from './QuickNavigation';
import type {AppView} from './appRoute';

export default function HeaderControls({view,onNavigate,onNewMission,archiveState}:{view:AppView;onNavigate:(view:AppView)=>void;onNewMission:()=>void;archiveState:'ready'|'loading'|'unavailable'}){
 const [open,setOpen]=useState<'notifications'|'workspace'|null>(null);
 const root=useRef<HTMLDivElement>(null),bell=useRef<HTMLButtonElement>(null),account=useRef<HTMLButtonElement>(null);
 useEffect(()=>{setOpen(null);},[view]);
 useEffect(()=>{if(!open)return;const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))setOpen(null);};
 const key=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!document.querySelector('dialog[open]')){setOpen(null);(open==='notifications'?bell:account).current?.focus();}};
 document.addEventListener('pointerdown',outside);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',key);};},[open]);
 const go=(next:AppView)=>{setOpen(null);onNavigate(next);};
 return <div className="header-right approved-header-controls" data-workspace-open={open==='workspace'} ref={root}>
  <button ref={bell} className="header-icon-button" aria-label="Notifications" aria-expanded={open==='notifications'} aria-controls="orbitwatch-notifications" onClick={()=>setOpen(open==='notifications'?null:'notifications')}>
   <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
   {archiveState==='unavailable'&&<i className="header-notification-dot" aria-hidden="true"/>}
  </button>
  <button ref={account} className="header-icon-button header-avatar-button" aria-label="Workspace menu" aria-expanded={open==='workspace'} aria-controls="orbitwatch-workspace-menu" onClick={()=>setOpen(open==='workspace'?null:'workspace')}>
   <span className="header-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1.5a7 7 0 0 1 14 0V20z"/></svg></span><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="m3 6 5 5 5-5"/></svg>
  </button>
  <section id="orbitwatch-notifications" className="header-popover" hidden={open!=='notifications'} aria-label="Notifications">
   <h2>Notifications</h2><p className="header-popover-note">Local workspace status · no live alerts</p>
   <p className="header-popover-status"><strong>Historical archive</strong><span>{archiveState==='ready'?'Local archive loaded':archiveState==='loading'?'Loading local archive…':'Local archive unavailable'}</span></p>
   <p className="header-popover-status"><strong>Ground Station</strong><span>Not connected</span></p>
  </section>
  <section id="orbitwatch-workspace-menu" className="header-popover" hidden={open!=='workspace'} aria-label="Workspace menu">
   <h2>Team OrbitOps</h2><p className="header-popover-note">Local workspace · no sign-in</p>
   <button className="header-menu-item" onClick={()=>{setOpen(null);onNewMission();}}>New mission <span aria-hidden="true">↗</span></button>
   <button className="header-menu-item" aria-current={view==='history'?'page':undefined} onClick={()=>go('history')}>History <span aria-hidden="true">↗</span></button>
   <button className="header-menu-item" aria-current={view==='methods'?'page':undefined} onClick={()=>go('methods')}>Methods <span aria-hidden="true">↗</span></button>
  </section>
  <QuickNavigation onNavigate={go} triggerVisible={open==='workspace'}/>
 </div>;
}
