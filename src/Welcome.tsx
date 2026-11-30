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
        <p className="home-kicker"><span />MISSION SIMULATION / NOAA-20</p>
        <h1><span>Earth moves.</span><span className="home-headline-accent">You decide.</span></h1>
        <p className="welcome-description">Plan a satellite pass, choose the right payload, and see whether your data reaches the receiver before the briefing.</p>
        <div className="welcome-actions">
          <button className="primary" onClick={onMission}>Enter mission control <span aria-hidden="true">→</span></button>
        </div>
        <p className="home-replay-note">28 November 2026 replay · Calculated orbit, not a live downlink.</p>
      </div>
      <div className="welcome-stage">
        <div className="welcome-halo" aria-hidden="true" />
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
    <dl className="home-mission-specs mission-facts" aria-label="Mission overview">
      <div><dt>Spacecraft</dt><dd>NOAA-20</dd><small>Earth observation</small></div>
      <div><dt>Receiver</dt><dd>Ahmedabad</dd><small>Fictional ground site</small></div>
      <div><dt>Calculated window</dt><dd>{formatDuration(PASS.set - PASS.rise)}</dd><small>SGP4 prediction</small></div>
      <div><dt>Evidence</dt><dd>2018 Camp Fire</dd><small>Independent NASA archive</small></div>
    </dl>
    <section className="observatory-directory" aria-label="Explore OrbitWatch">
      <div className="directory-intro"><div><p className="eyebrow">WORKSPACES</p><h2>Explore the mission.</h2><p>Choose a workspace to plan, track or investigate the evidence.</p></div><div className="directory-help"><a href="#presentation" onClick={event=>{event.preventDefault();onNavigate('presentation');}}>Watch the demo <span aria-hidden="true">→</span></a><Onboarding onNavigate={onNavigate}/><button className="directory-guide-link" onClick={() => {const section=document.getElementById("cloud-services");section?.focus();section?.scrollIntoView({block:"start"});}}>AWS cloud services <span aria-hidden="true">↓</span></button></div></div>
      <div className="welcome-paths">
        {([
          ['01','Mission control','Plan a payload and replay a satellite pass.',onMission,'M3 12h18M12 3v18M5 5l14 14M19 5L5 19'],
          ['02','Satellite tracker','Explore four spacecraft and predicted contact windows.',()=>onNavigate('tracker'),'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M3 19L21 5'],
          ['03','Experiment lab','Compare receiver constraints and delivery outcomes.',onLab,'M9 3h6M10 3v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10'],
          ['04','Historical archive','Inspect thermal detections, imagery and source records.',onArchive,'M3 5h18v4H3zM5 9v12h14V9M9 13h6'],
          ['05','Mission history','Revisit saved plans and export your reports.',()=>onNavigate('history'),'M12 7v6l4 2M4 4v5h5M4 9a9 9 0 1 1 0 6'],
          ['06','Sources & methods','Read the scientific assumptions and data provenance.',()=>onNavigate('methods'),'M5 3h12l2 2v16H5zM8 8h8M8 12h8M8 16h5']
        ] as const).map(([number,title,description,action,path])=><button key={number} onClick={action}><span className="workspace-card-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg></span><span className="home-path-number" aria-hidden="true">{number}</span><div><h2>{title}</h2><p>{description}</p></div><i aria-hidden="true">→</i></button>)}
      </div>
    </section>
  </section>;
}
