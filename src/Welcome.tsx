import { useEffect, useState } from 'react';
import Globe from './Globe';
import Onboarding from './Onboarding';
import type {AppView} from './appRoute';
import { formatDuration, formatTime, PASS, REPLAY_START } from './mission';
import './welcome.css';

function initialMotion() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try { return window.localStorage.getItem('orbitwatch-frame-motion') !== 'paused'; }
  catch { return true; }
}

export default function Welcome({ onMission, onArchive, onLab,onNavigate }: {
  onMission: () => void; onArchive: () => void; onLab: () => void; onNavigate:(view:AppView)=>void;
}) {
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [motion, setMotion] = useState(initialMotion);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => { setReducedMotion(media.matches); if (media.matches) setMotion(false); };
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  function toggleMotion() {
    const next = !motion;
    setMotion(next);
    try { window.localStorage.setItem('orbitwatch-frame-motion', next ? 'playing' : 'paused'); }
    catch { /* The visible control still works when browser storage is unavailable. */ }
  }

  return <section className={'welcome ' + (motion && !reducedMotion ? 'welcome-motion' : '')} aria-label="Welcome to OrbitWatch">
    <div className="welcome-hero">
      <div className="welcome-copy">
        <p className="home-kicker"><span />28 November 2026 · Mission replay</p>
        <h1><span>Earth moves.</span><span className="home-headline-accent">You decide.</span></h1>
        <p className="welcome-description">One satellite pass. Two possible payloads. Explore what can reach a receiver before the briefing deadline.</p>
        <div className="welcome-actions">
          <button className="primary" onClick={onMission}>Enter mission control <span aria-hidden="true">↗</span></button>
        </div>
        <dl className="home-mission-specs">
          <div><dt>Spacecraft</dt><dd>NOAA-20</dd></div>
          <div><dt>Receiver</dt><dd>Ahmedabad<small>Fictional site</small></dd></div>
          <div><dt>Calculated window</dt><dd>{formatDuration(PASS.set - PASS.rise)}</dd></div>
        </dl>
        <p className="home-replay-note">SGP4 simulation · Independent 2018 NASA archive</p>
      </div>
      <div className="welcome-stage">
        <div className="welcome-halo" aria-hidden="true" />
        <svg className="observatory-reticle" viewBox="0 0 600 600" fill="none" aria-hidden="true"><circle cx="300" cy="300" r="276" strokeDasharray="1 11"/><path d="M300 8v14M300 578v14M8 300h14M578 300h14"/></svg>
        <div className="welcome-planet"><Globe time={REPLAY_START} /></div>
        <div className="home-stage-label"><span />NOAA-20 <i>/</i> PAUSED REPLAY</div>
        <div className="home-window-label"><span>AHMEDABAD RECEIVER WINDOW</span><strong>{formatTime(PASS.rise)}—{formatTime(PASS.set)} <small>UTC</small></strong></div>
        <button className="welcome-motion-button" aria-pressed={motion && !reducedMotion} disabled={reducedMotion} onClick={toggleMotion}>
          <span aria-hidden="true">{motion && !reducedMotion ? 'Ⅱ' : '▷'}</span>
          {reducedMotion ? 'Reduced motion' : motion ? 'Pause ambience' : 'Animate ambience'}
        </button>
        <span className="welcome-earth-caption">Click and drag Earth · scroll to zoom after focus</span>
      </div>
    </div>
    <section className="observatory-directory" aria-label="Explore OrbitWatch">
      <div className="directory-intro"><p className="eyebrow">The observatory</p><h2>From orbit<br/>to evidence.</h2><p>Follow a calculated pass, then investigate the independent observations behind the exercise.</p><div className="directory-help"><a href="#presentation" onClick={event=>{event.preventDefault();onNavigate('presentation');}}>Watch the demo <span aria-hidden="true">↗</span></a><Onboarding onNavigate={onNavigate}/><button className="directory-guide-link" onClick={() => {const section=document.getElementById("cloud-services");section?.focus();section?.scrollIntoView({block:"start"});}}>AWS cloud services <span aria-hidden="true">↓</span></button></div></div>
      <div className="welcome-paths">
        {([
          ['01','Mission control','Decide which file to send before the briefing.',onMission],
          ['02','Satellite tracker','Explore four spacecraft and predicted visibility.',()=>onNavigate('tracker')],
          ['03','Experiment lab','Change receiver constraints and compare outcomes.',onLab],
          ['04','Historical archive','Inspect NASA thermal detections and imagery.',onArchive],
          ['05','Mission history','Revisit saved plans and export your results.',()=>onNavigate('history')]
        ] as const).map(([number,title,description,action])=><button key={number} onClick={action}><span className="home-path-number">{number}</span><div><h2>{title}</h2><p>{description}</p></div><i aria-hidden="true">↗</i></button>)}
      </div>
    </section>
  </section>;
}
