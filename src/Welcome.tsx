import Globe from './Globe';
import Onboarding from './Onboarding';
import type {AppView} from './appRoute';
import {calculateDelivery,formatDuration,formatTime,PACKAGE_SIZES,PASS,REPLAY_START,type PackageId} from './mission';
import './welcome.css';

export default function Welcome({onMission,onNavigate,payload,deadline,rate}:{onMission:()=>void;onNavigate:(view:AppView)=>void;payload:PackageId;deadline:number;rate:number}){
 const estimate=calculateDelivery(PACKAGE_SIZES[payload],rate,deadline);
 const outcome=!estimate.fits?'Incomplete pass':estimate.onTime?'Before briefing':'After briefing';
 return <section className="welcome" aria-label="Mission overview">
   <header className="overview-heading"><div><h1>Mission overview</h1><p>Plan a delivery, track spacecraft and inspect Earth observation data.</p></div><span className="overview-state"><i aria-hidden="true"/>Simulation</span></header>
   <div className="welcome-hero">
     <div className="welcome-stage">
       <div className="welcome-planet"><Globe time={REPLAY_START}/></div>
       <div className="home-stage-label"><strong>NOAA-20</strong><span>Calculated orbit · 28 Nov 2026</span></div>
       <div className="home-window-label"><span>Receiver window (UTC)</span><strong>{formatTime(PASS.rise)}–{formatTime(PASS.set)}</strong></div>
     </div>
     <div className="welcome-copy">
       <div className="inspector-title"><h2>Mission plan</h2><span>Not a live contact</span></div>
       <dl className="home-mission-specs">
         <div><dt>Receiver</dt><dd>Ahmedabad (fictional)</dd></div>
         <div><dt>Contact duration</dt><dd>{formatDuration(PASS.set-PASS.rise)}</dd></div>
         <div><dt>Payload</dt><dd>{payload==='brief'?'Detection brief':'Brief + image'} · {PACKAGE_SIZES[payload]} MB</dd></div>
         <div><dt>Briefing (UTC)</dt><dd>{formatTime(deadline,false)}</dd></div>
       </dl>
       <div className="overview-estimate" data-outcome={estimate.onTime?'success':'warning'}><span>Estimated delivery</span><strong>{estimate.fits?formatTime(estimate.completion)+' UTC':'Not completed'}</strong><small>{outcome} · simulated</small></div>
       <div className="welcome-actions"><button className="primary" onClick={onMission}>Open mission control <span aria-hidden="true">›</span></button></div>
       <p className="home-replay-note">Based on the current payload and link assumptions. The 2018 Camp Fire archive is independent of this replay.</p>
     </div>
   </div>
   <nav className="overview-tools" aria-label="Mission resources">
     <a href="#presentation" onClick={e=>{e.preventDefault();onNavigate('presentation');}}>Watch the demo <span aria-hidden="true">›</span></a>
     <Onboarding onNavigate={onNavigate}/>
     <button className="directory-guide-link" onClick={()=>{const target=document.getElementById('cloud-services');target?.focus({preventScroll:true});target?.scrollIntoView({block:'start'});}}>AWS cloud services <span aria-hidden="true">↓</span></button>
   </nav>
 </section>;
}
