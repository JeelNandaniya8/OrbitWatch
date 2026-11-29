import { useRef, useState, type ChangeEvent } from 'react';
import {
  missionHash, parseMissionSettings, serializeMissionSettings, type MissionSettings,
} from './missionLink';
import { downloadFile, formatTime } from './mission';

export default function MissionShare({ settings, onRestore }: {
  settings: MissionSettings;
  onRestore: (settings: MissionSettings) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const requestNumber = useRef(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showLink, setShowLink] = useState(false);
  const [pending, setPending] = useState<MissionSettings | null>(null);
  const [reading, setReading] = useState(false);
  const url = new URL(window.location.href);
  url.hash = missionHash(settings);
  const link = url.toString();

  async function copy() {
    setError('');
    try {
      await navigator.clipboard.writeText(link);
      setShowLink(true);
      setMessage('Mission link copied.');
    } catch {
      setShowLink(true);
      requestAnimationFrame(() => { linkInput.current?.focus(); linkInput.current?.select(); });
      setMessage('Select and copy the link below.');
    }
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    const request = ++requestNumber.current;
    setPending(null);
    setMessage('');
    setError('');
    if (file.size > 64 * 1024) {
      setReading(false);
      setError('This file is too large. Mission settings must be smaller than 64 KB.');
      return;
    }
    setReading(true);
    try {
      const restored = parseMissionSettings(await file.text());
      if (request !== requestNumber.current) return;
      setPending(restored);
      setMessage('Settings checked. Review the setup below before applying it.');
    } catch (failure) {
      if (request !== requestNumber.current) return;
      setError(failure instanceof Error ? failure.message : 'The settings file could not be read.');
    } finally {
      if (request === requestNumber.current) setReading(false);
    }
  }

  return <section className="mission-share" aria-label="Save and restore mission settings">
    <div>
      <p className="eyebrow">Keep the same starting point</p>
      <h2>Your mission, ready to revisit.</h2>
      <p>Save a setup, restore a saved file, or copy a link to a fresh replay.</p>
    </div>
    <div className="mission-share-actions">
      <button className="secondary" onClick={copy}>Copy mission link</button>
      <button className="secondary" onClick={() => {
        setError('');
        downloadFile('OrbitOps-mission-settings.json', serializeMissionSettings(settings), 'application/json');
        setMessage('Settings file prepared.');
      }}>Download settings</button>
      <button ref={importButton} className="secondary" disabled={reading} onClick={() => input.current?.click()}>
        {reading ? 'Checking file…' : 'Import settings'}
      </button>
      <input ref={input} className="sr-only" type="file" accept=".json,application/json"
        tabIndex={-1} aria-label="Choose mission settings file" onChange={readFile} />
    </div>
    <p className="mission-share-note">Localhost links need OrbitWatch running at that address. Imported files are read on your device and are not uploaded.</p>
    <p role="status">{message}</p>
    {error && <p className="mission-import-error" role="alert">{error}</p>}
    {pending && <div className="mission-import-preview">
      <div><span>Payload</span><strong>{pending.payload === 'brief' ? 'Detection brief · 3 MB' : 'Brief + image · 27 MB'}</strong></div>
      <div><span>Briefing</span><strong>{formatTime(pending.deadline, false)} UTC</strong></div>
      <div><span>Transfer rate</span><strong>{pending.rate.toFixed(2)} MB/s</strong></div>
      <button className="primary" onClick={() => onRestore(pending)}>Use this setup</button>
      <button className="text-button" onClick={() => { setPending(null); setMessage('Import dismissed. Your mission settings have not changed.'); importButton.current?.focus(); }}>Dismiss</button>
    </div>}
    {showLink && <label className="mission-share-link">Mission link
      <input ref={linkInput} readOnly value={link} onFocus={event => event.target.select()} />
    </label>}
  </section>;
}
