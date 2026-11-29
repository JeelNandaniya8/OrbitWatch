import { useState } from 'react';

type Status = { schemaVersion: 1; source: 'aws-lambda'; checkedAt: string; groundStation: 'not-connected'; archive: { status: 'available' | 'unavailable'; retained?: number; observations?: number } };

export default function AwsStatus() {
  const [message, setMessage] = useState('Not checked in this session.');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Status | null>(null);
  async function check() {
    setLoading(true);
    setResult(null);
    setMessage('Checking AWS services…');
    const controller = new AbortController();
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
      setResult(data);
      setMessage('AWS API responded.');
    } catch { setMessage('AWS connection could not be verified. Try again.'); }
    finally { window.clearTimeout(timer); setLoading(false); }
  }
  return <div className="mw-status" style={{display:'block', marginTop:'1rem'}}>
    <h3>AWS cloud archive</h3>
    <p>Read-only API Gateway, Lambda and S3 integration. No satellite contact is scheduled.</p>
    <button className="secondary" disabled={loading} onClick={check}>{loading ? 'Checking…' : 'Check AWS services'}</button>
    <div aria-live="polite"><p>{message}</p>{result && <><p>Historical S3 archive: {result.archive.status === 'available' ? '303 of 350 observations retained' : 'unavailable'}</p><p>Checked {new Date(result.checkedAt).toLocaleString()} · Ground Station not connected.</p></>}</div>
  </div>;
}
