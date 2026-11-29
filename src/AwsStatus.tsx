import { useEffect,useRef,useState } from 'react';
import './aws-status.css';

type Status = { schemaVersion: 1; source: 'aws-lambda'; checkedAt: string; groundStation: 'not-connected'; archive: { status: 'available' | 'unavailable'; retained?: number; observations?: number } };

export default function AwsStatus() {
  const [message, setMessage] = useState('Not checked in this session.');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Status | null>(null);
  const active=useRef<AbortController|null>(null);
  useEffect(()=>()=>{active.current?.abort();active.current=null;},[]);
  async function check() {
    if(active.current)return;
    setLoading(true);
    setResult(null);
    setMessage('Checking AWS services…');
    const controller = new AbortController();active.current=controller;
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const config = await fetch('./aws-config.json', { cache: 'no-store', signal: controller.signal });
      if (!config.ok) throw new Error('Configuration unavailable');
      const { apiUrl } = await config.json();
      if (!apiUrl) { setMessage('AWS backend not configured. Local simulation remains available.'); return; }
      const url = new URL(apiUrl);
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/' || !/^[a-z0-9]+[.]execute-api[.][a-z0-9-]+[.]amazonaws[.]com$/.test(url.hostname)) throw new Error('Invalid endpoint');
      const response = await fetch(url.origin + '/status', { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error('API unavailable');
      const data = await response.json() as Status;
      if (data.schemaVersion !== 1 || data.source !== 'aws-lambda' || data.groundStation !== 'not-connected' || !Number.isFinite(Date.parse(data.checkedAt)) || !['available', 'unavailable'].includes(data.archive?.status)) throw new Error('Invalid API response');
      if (data.archive.status === 'available' && (data.archive.retained !== 303 || data.archive.observations !== 350)) throw new Error('Unexpected archive');
      if(active.current===controller){setResult(data);setMessage('AWS API responded.');}
    } catch { if(active.current===controller)setMessage('AWS connection could not be verified. Try again.'); }
    finally { window.clearTimeout(timer); if(active.current===controller){active.current=null;setLoading(false);} }
  }
  return <div className="aws-status" data-check-state={loading ? 'checking' : result?.archive.status === 'available' ? 'verified' : result ? 'unavailable' : 'idle'}>
    <p className="aws-kicker">Cloud archive · Mumbai</p>
    <h2>AWS cloud archive</h2>
    <p>Check the independent historical archive. No satellite contact is scheduled.</p>
    <ol className="aws-chain" aria-label="Cloud architecture">
      {['OrbitWatch', 'API Gateway', 'Lambda', 'Amazon S3'].map((service, i) => <li key={service} data-service-state={i === 0 ? 'local' : loading ? 'checking' : !result ? 'idle' : i === 3 && result.archive.status !== 'available' ? 'unavailable' : 'verified'}><span className="archive-node" aria-hidden="true">0{i+1}</span><strong>{service}</strong><small>{i === 0 ? 'Frontend' : !result ? 'Not checked' : i === 3 && result.archive.status !== 'available' ? 'Unavailable' : 'Responded'}</small></li>)}
    </ol>
    {result?.archive.status === 'available' && <dl className="aws-numbers"><div><dt>Historical observations</dt><dd>{result.archive.observations}</dd></div><div><dt>Retained observations</dt><dd>{result.archive.retained}</dd></div></dl>}
    <button className="secondary" disabled={loading} onClick={check}>{loading ? 'Checking…' : 'Check AWS services'}</button>
    <div aria-live="polite"><p>{message}</p>{result && <><p>Historical S3 archive: {result.archive.status === 'available' ? '303 of 350 observations retained' : 'unavailable'}</p><p>Checked {new Date(result.checkedAt).toLocaleString()} · Ground Station not connected.</p></>}</div>
  </div>;
}
