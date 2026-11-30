import Globe from './Globe';
import Onboarding from './Onboarding';
import type {AppView} from './appRoute';
import {formatDuration,formatTime,PASS,REPLAY_START} from './mission';
import './welcome.css';

export default function Welcome({onMission,onNavigate}:{onMission:()=>void;onNavigate:(view:AppView)=>void}){
 return <section className="welcome" aria-label="Mission overview">
   <header className="overview-heading"><div><h1>Mission overview</h1><p>Plan satellite data delivery and explore historical Earth observations.</p></div><span className="overview-state"><i aria-hidden="true"/>Simulation</span></header>
   <div className="welcome-hero">
     <div className="welcome-stage">
       <div className="welcome-planet"><Globe time={REPLAY_START}/></div>
       <div className="home-stage-label">NOAA-20 / Calculated orbit</div>
       <div className="home-window-label"><span>Receiver window (UTC)</span><strong>{formatTime(PASS.rise)}–{formatTime(PASS.set)}</strong></div>
     </div>
     <div className="welcome-copy">
       <p className="home-kicker">REPLAY / 28 NOV 2026</p>
       <h2>NOAA-20</h2>
       <p className="welcome-description">Choose a payload and briefing deadline, then simulate the pass.</p>
       <dl className="home-mission-specs">
         <div><dt>Receiver</dt><dd>Ahmedabad (fictional)</dd></div>
         <div><dt>Contact window</dt><dd>{formatDuration(PASS.set-PASS.rise)}</dd></div>
         <div><dt>Orbital model</dt><dd>SGP4</dd></div>
         <div><dt>Case study</dt><dd>Camp Fire, 2018</dd></div>
       </dl>
       <p className="home-replay-note">Calculated pass. Historical evidence is independent; no actual satellite downlink.</p>
       <div className="welcome-actions"><button className="primary" onClick={onMission}>Open mission control <span aria-hidden="true">→</span></button></div>
     </div>
   </div>
   <nav className="overview-tools" aria-label="Mission resources">
     <a href="#presentation" onClick={e=>{e.preventDefault();onNavigate('presentation');}}>Watch the demo <span aria-hidden="true">→</span></a>
     <Onboarding onNavigate={onNavigate}/>
     <button className="directory-guide-link" onClick={()=>{const target=document.getElementById('cloud-services');target?.focus();target?.scrollIntoView({block:'start'});}}>AWS cloud services <span aria-hidden="true">↓</span></button>
   </nav>
 </section>;
}
