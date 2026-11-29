import { useEffect, useState, type PointerEvent } from 'react';
import Globe from './Globe';
import WorkspaceIcon from './WorkspaceIcon';
import Onboarding from './Onboarding';
import type {AppView} from './appRoute';
import { formatDuration, formatTime, PASS, REPLAY_START } from './mission';
import './welcome.css';

function moveSpotlight(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
  const card = event.target.closest<HTMLButtonElement>('button');
  if (!card || !event.currentTarget.contains(card)) return;
  const bounds = card.getBoundingClientRect();
  card.style.setProperty('--spot-x', (event.clientX - bounds.left) + 'px');
  card.style.setProperty('--spot-y', (event.clientY - bounds.top) + 'px');
}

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
        <p className="home-kicker"><span />MISSION 001 <i>/</i> A NEW PERSPECTIVE</p>
        <h1><span>Earth moves.</span><span className="home-headline-accent">You decide.</span></h1>
        <p className="welcome-description">A satellite has minutes to connect. Make the call on what reaches Earth before the briefing.</p>
        <div className="welcome-actions">
          <button className="primary" onClick={onMission}>Enter mission control <span aria-hidden="true">↗</span></button>
          <button className="welcome-secondary" onClick={onArchive}>Explore the evidence <span aria-hidden="true">↗</span></button>
        </div>
        <div className="welcome-extra-actions"><button className="welcome-secondary" onClick={()=>onNavigate('presentation')}>Stage presentation ↗</button><Onboarding onNavigate={onNavigate}/></div>
        <dl className="home-mission-specs">
          <div><dt>Spacecraft</dt><dd>NOAA-20</dd></div>
          <div><dt>Receiver</dt><dd>Ahmedabad<small>Fictional site</small></dd></div>
          <div><dt>Calculated window</dt><dd>{formatDuration(PASS.set - PASS.rise)}</dd></div>
        </dl>
        <p className="home-replay-note">28 NOV 2026 <span>/</span> Dated orbit replay · Historical evidence</p>
      </div>
      <div className="welcome-stage">
        <div className="welcome-halo" aria-hidden="true" />
        <div className="cinema-stars" aria-hidden="true">
          {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ left: ((i * 37 + 13) % 97) + '%', top: ((i * 53 + 9) % 91) + '%' }} />)}
        </div>
        <svg className="cinema-hud" viewBox="0 0 600 600" fill="none" aria-hidden="true">
          <circle cx="300" cy="300" r="281" strokeDasharray="2 13" className="hud-ticks" />
          <path d="M300 14 A286 286 0 0 1 586 300 M300 586 A286 286 0 0 1 14 300" className="hud-arcs" />
          <path d="M300 6v21 M300 573v21 M6 300h21 M573 300h21" className="hud-cross" />
        </svg>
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
    <div className="home-section-rule"><span>WORKSPACE DIRECTORY</span><i /><span>CHOOSE YOUR PERSPECTIVE</span></div>
    <div className="welcome-paths" onPointerMove={motion && !reducedMotion ? moveSpotlight : undefined}>
      {([
        {view:'mission',number:'01',kicker:'MISSION CONTROL',title:'Make the call.',description:'Choose a payload. Beat the briefing.',action:onMission},
        {view:'tracker',number:'02',kicker:'SATELLITE TRACKER',title:'Track the orbit.',description:'Compare four spacecraft and predicted contacts.',action:()=>onNavigate('tracker')},
        {view:'lab',number:'03',kicker:'EXPERIMENT LAB',title:'Test the limits.',description:'Change one constraint. See the difference.',action:onLab},
        {view:'evidence',number:'04',kicker:'HISTORICAL ARCHIVE',title:'Follow the evidence.',description:'Inspect the independent NASA observations.',action:onArchive},
        {view:'history',number:'05',kicker:'MISSION LOGBOOK',title:'Review your decisions.',description:'Saved exercises and downloadable reports.',action:()=>onNavigate('history')},
        {view:'presentation',number:'06',kicker:'STAGE DEMO',title:'Tell the story.',description:'A guided fullscreen presentation.',action:()=>onNavigate('presentation')}
      ] as const).map(item=><button key={item.view} onClick={item.action}><span className="home-path-icon"><WorkspaceIcon view={item.view}/></span><span className="home-path-number">{item.number} / {item.kicker}</span><div><h2>{item.title}</h2><p>{item.description}</p></div><i aria-hidden="true">↗</i></button>)}
    </div>
  </section>;
}
