import { useEffect,useRef,useState } from 'react';
import './aws-status.css';
import CloudMissionCheck from './CloudMissionCheck';

type Status = { schemaVersion: 1; source: 'aws-lambda'; checkedAt: string; groundStation: 'not-connected'; archive: { status: 'available' | 'unavailable'; retained?: number; observations?: number } };

export default function AwsStatus() {
  const [message, setMessage] = useState('No connection check has been requested. The service status is unknown, not offline.');
  const [attempt, setAttempt] = useState<'idle'|'checking'|'verified'|'unavailable'|'failed'|'unconfigured'>('idle');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Status | null>(null);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
  async function check() {
    if(active.current)return;
    setLoading(true);
    setAttempt('checking');
    setResult(null);
    setMessage('Checking AWS services…');
    const controller = new AbortController();active.current=controller;
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const config = await fetch('./aws-config.json', { cache: 'no-store', signal: controller.signal });
      if (!config.ok) throw new Error('Configuration unavailable');
      const { apiUrl } = await config.json();
      if (!apiUrl) { if(active.current===controller){setAttempt('unconfigured');setMessage('AWS backend not configured. Local simulation remains available.');} return; }
      const url = new URL(apiUrl);
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' || !/^[a-z0-9]+[.]execute-api[.][a-z0-9-]+[.]amazonaws[.]com$/.test(url.hostname)) throw new Error('Invalid endpoint');
      const response = await fetch(url.origin + '/status', { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error('API unavailable');
      const data = await response.json() as Status;
      if (data.schemaVersion !== 1 || data.source !== 'aws-lambda' || data.groundStation !== 'not-connected' || !Number.isFinite(Date.parse(data.checkedAt)) || !['available', 'unavailable'].includes(data.archive?.status)) throw new Error('Invalid API response');
      if (data.archive.status === 'available' && (data.archive.retained !== 303 || data.archive.observations !== 350)) throw new Error('Unexpected archive');
      if(active.current===controller){setResult(data);setAttempt(data.archive.status==='available'?'verified':'unavailable');setMessage('AWS API responded.');}
    } catch { if(active.current===controller){setAttempt('failed');setMessage('AWS connection could not be verified. Try again.');} }
    finally { window.clearTimeout(timer); if(active.current===controller){active.current=null;setLoading(false);} }
  }
  const statusLabel={idle:'Awaiting connection check',checking:'Checking connection',verified:'Archive verified',unavailable:'API reached · archive unavailable',failed:'Connection not verified',unconfigured:'Backend not configured'}[attempt];
  const serviceState=(index:number)=>index===0?'local':attempt==='checking'?'checking':!result?attempt: index===3&&result.archive.status!=='available'?'unavailable':'verified';
  const serviceLabel=(index:number)=>index===0?'Frontend loaded':attempt==='checking'?'Checking…':attempt==='failed'?'Unverified':attempt==='unconfigured'?'Not configured':!result?'Awaiting check':index===3&&result.archive.status!=='available'?'Unavailable':'Responded';
  return <div className="aws-status" data-check-state={attempt}>
    <header className="cloud-overview"><div><p className="aws-kicker">Infrastructure / Mumbai</p><h2>AWS cloud services</h2><p>Two independent checks of the deployed backend. The mission simulation works locally.</p></div><span className="cloud-mode">Read-only access</span></header>
    <div className="cloud-service-grid"><section className="cloud-archive-check" aria-label="Historical cloud archive"><p className="aws-kicker">01 / Historical evidence</p><h3>AWS cloud archive</h3><p>Retrieve the status of the independent historical archive.</p>
    <div className="aws-check-summary" role="status"><span className="aws-check-dot" aria-hidden="true"/><strong>{statusLabel}</strong><span>Ground Station not connected</span></div>
    <ol className="aws-chain" aria-label="Cloud architecture">
      {['OrbitWatch', 'API Gateway', 'Lambda', 'Amazon S3'].map((service, i) => <li key={service} data-service-state={serviceState(i)}><span className="archive-node" aria-hidden="true">0{i+1}</span><strong>{service}</strong><small>{serviceLabel(i)}</small></li>)}
    </ol>
    {result?.archive.status === 'available' && <dl className="aws-numbers"><div><dt>Historical observations</dt><dd>{result.archive.observations}</dd></div><div><dt>Retained observations</dt><dd>{result.archive.retained}</dd></div></dl>}
    <button className="secondary" disabled={loading} onClick={check}>{loading ? 'Checking…' : 'Check AWS services'}</button>
    <p className="aws-check-policy">Checks are on demand; the simulation works without AWS.</p>
    <div aria-live="polite"><p>{message}</p>{result && <><p>Historical S3 archive: {result.archive.status === 'available' ? '303 of 350 observations retained' : 'unavailable'}</p><p>Checked {new Date(result.checkedAt).toLocaleString()} · Ground Station not connected.</p></>}</div>
    </section>
    <CloudMissionCheck />
    </div>
    <div className="cloud-workflow-note"><strong>Mission validation workflow</strong><p>Authorized Lambda save → DynamoDB → EventBridge → Step Functions → SNS. The notification path was tested by the operator; these public checks do not test that workflow or a satellite contact.</p></div>
  </div>;
}
