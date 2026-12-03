import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QuickNavigation from './QuickNavigation';
import EarthFocus from './EarthFocus';
import Onboarding from './Onboarding';
import MissionShare from './MissionShare';
import { DEFAULT_MISSION_SETTINGS, type MissionSettings } from './missionLink';
import { appRouteHash, readAppRoute, type AppView } from './appRoute';
import ReceiverExperiment from './ReceiverExperiment';
import EvidenceCheck from './EvidenceCheck';
import { validateCaseData } from './caseData';
import ElevationChart from './ElevationChart';
import type { CaseData } from './Evidence';
import type {FirmsSnapshot} from './firms';
import type {SatnogsSnapshot} from './satnogs';
import type {ImageReceipt} from './intelligenceBrief';

import AwsStatus from './AwsStatus';

import MissionDebrief from './MissionDebrief';


import {downloadReportPdf,saveHistory,type Report} from './missionReports';
import {
  calculateDelivery, calculateTransferProgress, downloadFile, EARLY_DEADLINE, ELEVATION_MASK, formatDuration, formatTime,
  LATE_DEADLINE, PACKAGE_SIZES, type PackageId, PASS, positionAt, REPLAY_END, REPLAY_START, SETUP_SECONDS,
} from './mission';

const Evidence=lazy(()=>import('./Evidence'));
const RecentObservations=lazy(()=>import('./RecentObservations'));
const SatelliteImagery=lazy(()=>import('./SatelliteImagery'));
const LiveTracker=lazy(()=>import('./LiveTracker'));
const MissionHistory=lazy(()=>import('./MissionHistory'));
const Presentation=lazy(()=>import('./Presentation'));
const Methods=lazy(()=>import('./Methods'));

type View = AppView;
const viewLabels: Record<View, string> = {
  cloud: 'Cloud', mission: 'Replay', tracker: 'Live Tracker', history:'History', presentation:'Demo', lab: 'Lab', evidence: 'Archive', methods: 'Methods',
};

const navIcons: Record<View,string> = {"cloud":"M6 18h12a4 4 0 0 0 1-8 7 7 0 0 0-13-2 5 5 0 0 0 0 10","mission":"M12 3v4M12 17v4M3 12h4M17 12h4M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0","tracker":"M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M3 19L21 5","lab":"M9 3h6M10 3v6L4 19a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2L14 9V3M7 15h10","evidence":"M3 5h18v4H3zM5 9v12h14V9M9 13h6","history":"M12 7v6l4 2M4 4v5h5M4 9a9 9 0 1 1 0 6","presentation":"M3 4h18v13H3zM12 17v4M8 21h8M10 8l5 3-5 3z","methods":"M5 3h12l2 2v16H5zM8 8h8M8 12h8M8 16h5"};

const initialRoute = readAppRoute(window.location.hash);
const initialSettings = initialRoute.settings;

function App() {
  const [view, setView] = useState<View>(initialRoute.view);
  const [firmsSnapshot,setFirmsSnapshot]=useState<FirmsSnapshot|null>(null);
  const [stationSnapshot,setStationSnapshot]=useState<SatnogsSnapshot|null>(null);
  const [imageReceipt,setImageReceipt]=useState<ImageReceipt|null>(null);
  const [time, setTime] = useState(REPLAY_START);
  const [playing, setPlaying] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<PackageId>(initialSettings.payload);
  const [deadline, setDeadline] = useState(initialSettings.deadline);
  const [rate, setRate] = useState(initialSettings.rate);
  const [started, setStarted] = useState(false);
  const [speed, setSpeed] = useState(20);
  const [caseData, setCaseData] = useState<CaseData | null>(null);
  const [caseFailed, setCaseFailed] = useState(false);
  const [loadKey, setLoadKey] = useState(0);
  const [guide, setGuide] = useState(false);
  const [earthFocus, setEarthFocus] = useState(false);
  const [historyNotice,setHistoryNotice]=useState('');
  const briefTrigger = useRef<HTMLButtonElement>(null);
  const currentSetup = useRef<MissionSettings>({ payload: selectedPackage, deadline, rate });
  currentSetup.current = { payload: selectedPackage, deadline, rate };

  useEffect(() => {
    const abort = new AbortController();
    setCaseFailed(false);
    fetch('./data/camp-fire.json', { signal: abort.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Case file unavailable');
        return response.json();
      })
      .then(validateCaseData)
      .then(setCaseData)
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setCaseFailed(true);
      });
    return () => abort.abort();
  }, [loadKey]);

  const delivery = useMemo(() => calculateDelivery(PACKAGE_SIZES[selectedPackage], rate, deadline), [selectedPackage, rate, deadline]);
  const position = useMemo(() => positionAt(time), [time]);
  const inView = time >= PASS.rise && time < PASS.set;
  const released = started && delivery.fits && time >= delivery.completion;
  const resultReady = started && (time >= Math.min(delivery.completion, PASS.set));
  const transferProgress = started ? calculateTransferProgress(time, delivery) : 0;
  const phase = !started ? 'Ready for your decision'
    : time < PASS.rise ? 'Waiting for the pass'
      : time < delivery.transferStart ? 'Setting up the receiver'
        : released ? 'Complete file received'
          : time >= PASS.set ? 'Window closed · file incomplete'
            : 'Simulating the transfer';

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = 0;
    const end = started ? Math.min(delivery.completion + 12, PASS.set + 10) : REPLAY_END;
    const tick = (now: number) => {
      if (last > 0) {
        const elapsed = Math.min((now - last) / 1000, 0.2) * speed;
        setTime((previous) => {
          const next = previous + elapsed;
          return Math.min(next, end);
        });
      }
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, speed, started, delivery.completion]);

  useEffect(() => {
    const end = started ? Math.min(delivery.completion + 12, PASS.set + 10) : REPLAY_END;
    if (time >= end && playing) setPlaying(false);
  }, [time, playing, started, delivery.completion]);

  const reset = useCallback(() => {
    setHistoryNotice('');
    setPlaying(false);
    setTime(REPLAY_START);
    setStarted(false);
  }, []);

  const changeView = (next: View, setup?: MissionSettings) => {
    const hash = appRouteHash(next, setup ?? { payload: selectedPackage, deadline, rate });
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    setView(next);
    setPlaying(false);
    requestAnimationFrame(() => document.getElementById('main-content')?.focus({ preventScroll: true }));
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  useEffect(() => {
    document.title = (viewLabels[view] + ' — OrbitWatch') + ' | Team OrbitOps';
    const hash = appRouteHash(view, { payload: selectedPackage, deadline, rate });
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  }, [view, selectedPackage, deadline, rate]);

  useEffect(() => {
    let frame = 0;
    const restoreLocation = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const restored = readAppRoute(window.location.hash);
        setView(restored.view);
        const previous = currentSetup.current;
        const changed = previous.payload !== restored.settings.payload
          || previous.deadline !== restored.settings.deadline || previous.rate !== restored.settings.rate;
        setSelectedPackage(restored.settings.payload);
        setDeadline(restored.settings.deadline);
        setRate(restored.settings.rate);
        setPlaying(false);
        if (changed) {
          setStarted(false);
          setTime(REPLAY_START);
        }
        setGuide(false);
        window.scrollTo({ top: 0, behavior: 'instant' });
        frame = requestAnimationFrame(() => document.getElementById('main-content')?.focus({ preventScroll: true }));
      });
    };
    window.addEventListener('popstate', restoreLocation);
    window.addEventListener('hashchange', restoreLocation);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('popstate', restoreLocation);
      window.removeEventListener('hashchange', restoreLocation);
    };
  }, []);

  const restoreSettings = (settings: MissionSettings) => {
    reset();
    setGuide(false);
    setSelectedPackage(settings.payload);
    setDeadline(settings.deadline);
    setRate(settings.rate);
    changeView('mission', settings);
  };
  const begin = () => {
    setTime(PASS.rise);
    setStarted(true);
    setPlaying(true);
    setGuide(false);
  };
  const skip = () => {
    setTime(Math.min(delivery.completion + 1, PASS.set + 1));
    setStarted(true);
    setPlaying(false);
  };

  const replayReport=():Report=>({kind:'replay',title:'Camp Fire delivery exercise',generated:new Date().toISOString(),outcome:delivery.onTime?'on-time':delivery.fits?'late':'incomplete',satellite:'NOAA-20',receiver:'Ahmedabad (fictional)',payloadMB:PACKAGE_SIZES[selectedPackage],capacityMB:delivery.capacityMB,rate,lines:[
    'Historical replay: 28 Nov 2026; independent Camp Fire evidence from 8 Nov 2018.',
    'Selected payload: '+(selectedPackage==='brief'?'Detection brief':'Brief + Landsat image'),
    'Receiver window UTC: '+formatTime(PASS.rise)+' to '+formatTime(PASS.set),
    'Briefing UTC: '+formatTime(deadline)+'; assumed setup: '+SETUP_SECONDS+' seconds.',
    'Simulated file completion: '+(delivery.fits?formatTime(delivery.completion)+' UTC':'Incomplete at window close'),
    'Simulated received: '+(PACKAGE_SIZES[selectedPackage]*transferProgress/100).toFixed(2)+' MB.',
    'Source: historical NASA FIRMS / Landsat archive; SGP4 via satellite.js 6.0.1.',
    'Orbital epoch: 2026-11-27T14:21:59.346720Z.',
    'Historical imagery was preloaded, not downloaded from NOAA-20.',
    'No actual Ground Station, Digital Twin, RF link or booked contact.'
  ]});
  const saveReplay=()=>{try{setHistoryNotice(saveHistory(replayReport())?'Saved to local mission history.':'This result is already saved.');}catch{setHistoryNotice('Browser storage unavailable. You can still download a PDF.');}};
  const exportReport = () => {
    const outcomes = (Object.entries(PACKAGE_SIZES) as [PackageId, number][]).map(([id, size]) => {
      const outcome = calculateDelivery(size, rate, deadline);
      return {
        package: id, assumedSizeDecimalMB: size,
        completionUTC: outcome.fits ? new Date(outcome.completion * 1000).toISOString() : null,
        modelEstimateUTC: new Date(outcome.completion * 1000).toISOString(),
        fitsWindow: outcome.fits, onTime: outcome.onTime,
      };
    });
    downloadFile('orbitwatch-mission-report.json', JSON.stringify({
      project: 'OrbitWatch', team: 'OrbitOps', developedBy: 'Team OrbitOps', mode: 'local simulation',
      reportType: 'delivery model analysis',
      runState: !started ? 'not run' : resultReady ? 'finished' : 'in progress',
      receipt: released ? { package: selectedPackage, usableAtUTC: new Date(delivery.completion * 1000).toISOString(), contents: selectedPackage === 'brief' ? ['hotspot brief', 'source records'] : ['hotspot brief', 'source records', 'Landsat image'] } : null,
      generatedUTC: new Date().toISOString(),
      geometry: {
        spacecraft: 'NOAA-20', catalogueId: 43013, replayDate: '2026-11-28',
        elementEpochUTC: '2026-11-27T14:21:59.346720Z',
        model: 'SGP4 via satellite.js 6.0.1',
        observer: { latitude: 23.03, longitude: 72.58, heightKm: 0, installedAntenna: false },
        elevationMaskDegrees: ELEVATION_MASK,
        riseUTC: new Date(PASS.rise * 1000).toISOString(),
        setUTC: new Date(PASS.set * 1000).toISOString(),
      },
      assumptions: {
        setupSeconds: SETUP_SECONDS, payloadRateDecimalMBps: rate,
        briefingUTC: new Date(deadline * 1000).toISOString(),
        fileUsableAfterCompleteTransfer: true,
      },
      choice: selectedPackage, outcomes,
      historicalEvidence: caseData ? {
        acquisitionUTC: caseData.date, satellite: caseData.satellite, instrument: caseData.instrument,
        retainedPixels: 303, rawPixels: 350, confidenceFilter: ['nominal', 'high'],
        source: caseData.source, sourceCSV_SHA256: caseData.sha256, bounds: caseData.bounds,
        image: { instrument: 'Landsat 8 OLI', approximateAcquisitionUTC: '2018-11-08T18:45:00Z',
          source: 'https://science.nasa.gov/earth/earth-observatory/camp-fire-rages-in-california-144225/' },
      } : { status: 'Historical evidence unavailable in this run' },
      limitations: [
        'Historical evidence was preloaded and was not received from NOAA-20.',
        'Simulated delivery dates and historical acquisition times are independent.',
        'Geometric visibility does not establish RF availability or an authorized contact.',
        'The current app has no actual AWS Ground Station or Digital Twin connection.',
      ],
    }, null, 2), 'application/json');
  };

  const revealDebrief = () => {
    const section = document.getElementById('mission-debrief');
    if (!section) return;
    section.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start',
    });
    section.focus({ preventScroll: true });
  };

  const newMission = () => {
    setEarthFocus(false);
    reset();
    setGuide(false);
    setSelectedPackage('brief');
    setDeadline(EARLY_DEADLINE);
    setRate(0.1);
    setSpeed(20);
    changeView('mission', DEFAULT_MISSION_SETTINGS);
  };

  const togglePlayback = () => {
    const replayFinished = started && time >= Math.min(delivery.completion + 12, PASS.set + 10);
    if (replayFinished) {
      begin();
      return;
    }
    if (time >= REPLAY_END) setTime(REPLAY_START);
    setPlaying(!playing);
  };

  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); const main = document.getElementById('main-content'); main?.focus(); main?.scrollIntoView(); }}>Skip to workspace</a>
    <div className="workspace-shell">
      <header className="app-header">
        <a className="brand" href="#tracker" onClick={(event) => { event.preventDefault(); changeView('tracker'); }} aria-label="OrbitWatch home">
          <span className="brand-mark" aria-hidden="true"><i /></span>
          <span className="brand-copy"><strong>OrbitWatch</strong><small>ORBITAL OPERATIONS</small></span>
        </a>
        <nav className="header-nav" aria-label="Main navigation">
          {([{title:'Workspace',items:['tracker','mission','evidence','cloud']},{title:'Tools',items:['lab','history','presentation','methods']}] as {title:string;items:View[]}[]).map(group=><div className="nav-group" key={group.title}><span className="nav-group-title" aria-hidden="true">{group.title}</span>{group.items.map(item=><button key={item} data-workspace={item}
            className={view===item?'active':''} aria-current={view===item?'page':undefined} onClick={()=>changeView(item)}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={navIcons[item]}/></svg><span>{viewLabels[item]}</span></button>)}</div>)}
        </nav>
        <div className="header-right">
          <QuickNavigation onNavigate={changeView} currentView={view} />

        </div>
      </header>

      <main id="main-content" tabIndex={-1} key={view} className="studio-page" data-view={view}>
        {view === 'cloud' && <section className="cloud-workspace" aria-labelledby="cloud-heading"><header className="page-intro"><h1 id="cloud-heading">Cloud services</h1><p>Verify the deployed archive and stored simulation record. Ground Station is not connected.</p></header><section className="aws-home" id="cloud-services" tabIndex={-1} aria-label="AWS cloud integration"><AwsStatus /></section></section>}
        {view === 'mission' && <>
          <header className="mission-intro page-intro mission-command">
            <div><p className="mission-eyeline">NOAA-20 / 28 NOV 2026</p><h1>Mission Lab</h1><p>Ahmedabad fictional receiver · Historical replay</p></div>
            <div className="mission-command-tools"><button ref={briefTrigger} className="brief-trigger" onClick={()=>setGuide(!guide)} aria-expanded={guide} aria-controls="mission-brief">{guide?'Close briefing':'Briefing'}</button><details className="mission-utility"><summary aria-label="Mission tools"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg></summary><div><Onboarding onNavigate={changeView}/><button className="secondary" onClick={event=>{event.currentTarget.closest('details')?.removeAttribute('open');newMission();}}>New mission</button></div></details></div>
          </header>
          <div className="mission-brief-region" data-open={guide} inert={!guide} aria-hidden={!guide || undefined}><div><section className="mission-brief" id="mission-brief" aria-label="Mission brief"><div><h2>Deliver a complete file before the briefing.</h2><p>Compare the two payloads, select a deadline and run the simulated pass. The historical wildfire archive is independent of the 2026 orbit replay.</p></div><button className="text-button" onClick={()=>{setGuide(false);briefTrigger.current?.focus();}}>Got it</button></section></div></div>
          <div className="mission-taskbar">
            <div><span className="taskbar-indicator" data-running={playing}/><strong aria-live="polite">{phase}</strong><small>Simulation only</small></div>
            <div className="mission-view-tools">
              <button type="button" className="mission-focus-toggle" aria-pressed={earthFocus} aria-controls="delivery-plan" onClick={()=>setEarthFocus(value=>!value)}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/>{!earthFocus && <path d="M15 5v14"/>}</svg>
                {earthFocus?'Show delivery plan':'Focus on Earth'}
              </button>
              {!earthFocus && <button className="text-button mission-plan-jump" onClick={()=>{const plan=document.getElementById("delivery-plan");plan?.focus({preventScroll:true});plan?.scrollIntoView({block:"start"});}}>Delivery plan ↓</button>}
            </div>
          </div>
          <div className="mission-workspace" data-earth-focus={earthFocus}>
            <section className="orbit-workspace" aria-label="Orbit and receiver">
              <div className="globe-stage">
                <EarthFocus time={time} onExpand={() => setPlaying(false)} />
                <div className="scene-identity">
                  <p className="eyebrow">Earth observation satellite</p>
                  <h2>NOAA-20 <span>JPSS-1</span></h2>
                  <p className="catalogue-line">NORAD 43013 <span>/</span> SGP4 prediction</p>
                </div>
                <div className={'visibility-tag ' + (inView ? 'in-view' : '')}><i />{time >= PASS.set ? 'Receiver window closed' : inView ? 'Within receiver window' : 'Below receiver mask'}</div>
                </div>
              <div className="orbit-caption"><span>Ahmedabad · fictional receiver · 10° mask</span><span>Orbit guide · illustrative coverage</span></div>

              <details className="orbital-disclosure"><summary>Orbital telemetry</summary><dl className="orbital-readouts">
                <div><dt>Altitude</dt><dd>{position.altitude.toFixed(0)}<small>km</small></dd></div>
                <div><dt>Elevation</dt><dd>{position.elevation.toFixed(1)}<small>deg</small></dd></div>
                <div><dt>Latitude</dt><dd>{Math.abs(position.latitude).toFixed(2)}<small>°{position.latitude >= 0 ? 'N' : 'S'}</small></dd></div>
                <div><dt>Longitude</dt><dd>{Math.abs(position.longitude).toFixed(2)}<small>°{position.longitude >= 0 ? 'E' : 'W'}</small></dd></div>
              </dl></details>
            </section>

            <section className="timeline-panel" aria-label="Pass timeline">
              <div className="timeline-heading">
                <div><h2>Receiver window</h2><span><span className="instrument-data">{formatTime(PASS.rise)}–{formatTime(PASS.set)}</span> UTC</span></div>
                <div className="replay-clock"><strong className="instrument-data">{formatTime(time)}</strong><span>UTC</span></div>
              </div>
              <ElevationChart time={time} deadline={deadline} />
              <details className="timeline-disclosure"><summary>Pass milestones</summary><p className="choice-note"><span className="instrument-data">{formatDuration(PASS.set - PASS.rise)}</span> above mask</p><div className="timeline-moments" role="group" aria-label="Jump to a pass milestone">
                {([
                  { label: 'Rise', at: PASS.rise, hint: 'Receiver reaches the 10 degree elevation mask.' },
                  { label: 'Peak', at: PASS.peak, hint: 'Highest elevation during this replay.' },
                  { label: 'Set', at: PASS.set, hint: 'The receiver window closes.' },
                ]).map(moment => <button key={moment.label} title={moment.hint}
                  aria-pressed={Math.abs(time - moment.at) < 0.5}
                  onClick={() => { setPlaying(false); setTime(moment.at); }}>
                  <strong>{moment.label}</strong><time>{formatTime(moment.at)}</time>
                </button>)}
              </div></details>
              <div className="playback-controls">
                <button className={'play-button ' + (playing ? 'is-playing' : '')} aria-label={playing ? 'Pause replay' : 'Play replay'} onClick={togglePlayback}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{playing?<path d="M9 5v14M15 5v14"/>:<path d="m8 5 12 7-12 7z"/>}</svg>
                </button>
                <label className="sr-only" htmlFor="timeline">Replay time</label>
                <input id="timeline" type="range" min={0} max={REPLAY_END - REPLAY_START} step={1}
                  value={time - REPLAY_START} aria-valuetext={formatTime(time) + ' UTC'}
                  onChange={(event) => { setPlaying(false); setTime(REPLAY_START + Number(event.target.value)); }} />
                <select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
                  <option value={1}>1×</option><option value={20}>20×</option><option value={60}>60×</option>
                </select>
                <button className="replay-reset" onClick={reset}>Reset replay</button>
              </div>
            </section>

            <div className="mission-inspector-slot" inert={earthFocus} aria-hidden={earthFocus || undefined}><div className="mission-inspector-inner"><aside className="mission-console" id="delivery-plan" tabIndex={-1} aria-label="Delivery plan">
              <div className="decision-summary" data-outcome={delivery.onTime?'success':'warning'} role="status" aria-atomic="true">
                <span>Estimated outcome</span>
                <strong key={!delivery.fits?'incomplete':delivery.onTime?'on-time':'late'}>{!delivery.fits?'Incomplete':delivery.onTime?'On time':'Late'}</strong>
              </div>
              <div className="console-header"><h2>Deliver before briefing?</h2></div>
              <fieldset className="decision-payloads"><legend>Payload</legend>
                {(['brief','context'] as const).map(id=><label key={id} className="payload-choice" data-selected={selectedPackage===id}>
                    <input type="radio" name="package" value={id} checked={selectedPackage===id} onChange={()=>{setSelectedPackage(id);reset();}}/>
                    <span className="payload-description"><strong>{id==='brief'?'Detection brief':'Brief + image'}</strong></span>
                  </label>)}
              </fieldset>
              <fieldset className="decision-deadlines"><legend>Briefing deadline (UTC)</legend><div className="deadline-segments">{([EARLY_DEADLINE,LATE_DEADLINE] as const).map(value=><label key={value} data-selected={deadline===value}><input type="radio" name="deadline" value={value} checked={deadline===value} onChange={()=>{setDeadline(value);reset();}}/><strong className="instrument-data">{formatTime(value,false)}</strong></label>)}</div></fieldset>


              <div className="mission-actions">
                <button className="primary" onClick={() => {
                  if (started && playing) setPlaying(false);
                  else if (started && !resultReady) setPlaying(true);
                  else begin();
                }}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{started && playing?<path d="M9 5v14M15 5v14"/>:<path d="m8 5 12 7-12 7z"/>}</svg>
                  {started && playing ? 'Pause mission' : started && !resultReady ? 'Resume mission' : started ? 'Run mission again' : 'Run mission'}
                </button>
              </div>
              <details className="mission-rate-disclosure">
                <summary><span>Details &amp; settings</span></summary>
                <div className="mission-detail-content">
                  <dl className="decision-metrics">
                    <div><dt>Estimated completion</dt><dd className="instrument-data">{delivery.fits?formatTime(delivery.completion)+' UTC':'Incomplete'}</dd></div>
                    <div><dt>Briefing margin</dt><dd className="instrument-data">{delivery.fits?formatDuration(Math.abs(delivery.margin))+(delivery.onTime?' early':' late'):'—'}</dd></div>
                    <div><dt>Pass capacity</dt><dd className="instrument-data">{delivery.capacityMB.toFixed(2)} MB</dd></div>
                    {started && <div><dt>Received / planned</dt><dd className="instrument-data">{(PACKAGE_SIZES[selectedPackage]*transferProgress/100).toFixed(2)} / {PACKAGE_SIZES[selectedPackage]} MB</dd></div>}
                  </dl>
                  <div className="comparison-detail">
                    <h3>Payload comparison</h3>
                    {(['brief','context'] as const).map(id=>{const forecast=calculateDelivery(PACKAGE_SIZES[id],rate,deadline);return <div key={id}><span>{id==='brief'?'Detection brief':'Brief + image'}</span><span className="instrument-data">{PACKAGE_SIZES[id]} MB</span><small>{id==='brief'?'303 retained detections':'Includes Landsat image'} · {!forecast.fits?'Incomplete':forecast.onTime?'On time':'Late'}</small><small className="instrument-data">{forecast.fits?formatTime(forecast.completion)+' UTC':'Incomplete'}</small></div>;})}
                    <p className="choice-note">Estimated completion · assumed file sizes</p>
                  </div>
                  <div className="decision-rate"><div className="rate-label"><label htmlFor="rate">Transfer rate</label><strong className="instrument-data">{rate.toFixed(2)} MB/s</strong></div><input id="rate" type="range" min={0.05} max={0.2} step={0.05} value={rate} aria-valuetext={rate.toFixed(2)+' MB/s'} onChange={event=>{setRate(Number(event.target.value));reset();}}/><div className="range-endpoints instrument-data"><span>0.05</span><span>0.20 MB/s</span></div><p className="choice-note">60 seconds of receiver setup is included.</p></div>
                </div>
              </details>
              <details className="mission-secondary"><summary>More actions</summary><div className="mission-secondary-content"><button className="text-button" onClick={skip}>Skip to result</button><button className="text-button" onClick={()=>changeView('methods')}>Ground Station connection</button></div></details>
              {started && <div className="transfer-status" data-transmitting={playing&&time>=delivery.transferStart&&!resultReady}>
                <div className="status-heading"><span aria-live="polite">{!playing && !resultReady ? 'Paused · ' : ''}{phase}</span><strong className="instrument-data">{Math.floor(transferProgress)}%</strong></div>
                <div className="progress-track" role="progressbar" aria-label="Simulated file transfer" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(transferProgress)}><span style={{ transform: `scaleX(${transferProgress / 100})` }} /></div>
              </div>}

              {resultReady && <div className={'mission-result ' + (delivery.onTime ? 'success' : 'late')} role="status">
                <strong>{!delivery.fits ? 'Receiving window closed.' : delivery.onTime ? 'File delivered before briefing.' : 'File arrived after the briefing.'}</strong>
                <p>{delivery.fits ? <span className="instrument-data">{formatTime(delivery.completion)} UTC</span> : 'The full file could not be delivered in this pass.'}</p>
                <button className="text-button" onClick={revealDebrief}>Review both outcomes</button>
              </div>}

              <p className="instrument-source">Simulation only · Ground Station not connected</p>
            </aside></div></div>

          </div>

          {resultReady && <MissionDebrief choice={selectedPackage} rate={rate} deadline={deadline}
            onDeadlineChange={(next) => { setDeadline(next); setPlaying(false); }}
            onInspect={() => changeView('evidence')} onReport={exportReport} onPdf={()=>downloadReportPdf(replayReport())} onSave={saveReplay} historyNotice={historyNotice} />}

          {resultReady && <EvidenceCheck />}


        </>}

        {view === 'lab' && <section className="lab-view"><div className="studio-section-heading"><p className="eyebrow">THE EXPERIMENT LAB</p><h1>Receiver experiment</h1><p>Explore receiver constraints separately from your main mission.</p></div><ReceiverExperiment /><MissionShare settings={{ payload: selectedPackage, deadline, rate }} onRestore={restoreSettings} /></section>}
        <Suspense fallback={<div className="workspace-loading" role="status">Loading workspace…</div>}>
        {view === 'evidence' && <><RecentObservations snapshot={firmsSnapshot} onSnapshot={setFirmsSnapshot}/><SatelliteImagery onReceipt={setImageReceipt}/><Evidence data={caseData} failed={caseFailed} onRetry={() => setLoadKey(loadKey + 1)} /></>}
        {view === 'tracker' && <LiveTracker firms={firmsSnapshot} stations={stationSnapshot} imagery={imageReceipt} onStations={setStationSnapshot} onArchive={()=>changeView('evidence')}/>}
        {view === 'history' && <MissionHistory />}
        {view === 'presentation' && <Presentation onNavigate={changeView} />}
        {view === 'methods' && <Methods />}
        </Suspense>
      </main>
      <footer className="app-footer"><span>Developed by <strong>Team OrbitOps</strong></span><span className="footer-environment"><i />Local simulation · Independent observation dates</span><button className="text-button" onClick={() => changeView('methods')}>Sources & methodology</button></footer>
    </div>
  </div>;
}

export default App;
