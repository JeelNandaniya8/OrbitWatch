import { useEffect, useRef, useState } from 'react';

const destinations = [
  { id: 'cloud', title: 'Cloud services', description: 'Verify AWS archive and saved simulation record', mark: '08' },
  { id: 'mission', title: 'Mission control', description: 'Plan a payload and replay the pass', mark: '01' },
  { id: 'tracker', title: 'Satellite tracker', description: 'Current orbital elements and contact prediction', mark: '05' },
  { id: 'history', title: 'Mission history', description: 'Saved simulations and predicted contact plans', mark: '06' },
  { id: 'presentation', title: 'Stage presentation', description: 'Fullscreen guided demonstration', mark: '07' },
  { id: 'lab', title: 'Experiment lab', description: 'Explore receiver limits and save settings', mark: '02' },
  { id: 'evidence', title: 'Historical archive', description: 'Inspect the observations and imagery', mark: '03' },
  { id: 'methods', title: 'Sources & methods', description: 'Understand the model and its boundaries', mark: '04' },
] as const;

export default function QuickNavigation({ onNavigate }: {
  onNavigate: (id: typeof destinations[number]['id']) => void;
}) {
  const [query, setQuery] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const navigating = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const filtered = destinations.filter(item =>
    (item.title + ' ' + item.description).toLowerCase().includes(query.toLowerCase().trim()));
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

  const openNavigation = () => {
    if (document.querySelector('dialog[open]')) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : trigger.current;
    navigating.current = false;
    setQuery('');
    dialog.current?.showModal();
  };

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else openNavigation();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return <>
    <button ref={trigger} className="quick-nav-trigger" onClick={openNavigation}
      aria-label="Open quick navigation" aria-haspopup="dialog"><span className="quick-nav-desktop">Tools</span><span className="quick-nav-mobile">More</span><kbd>{shortcut}</kbd></button>
    <dialog ref={dialog} className="quick-nav-dialog" aria-labelledby="quick-nav-heading"
      onClose={() => { if (!navigating.current) (returnFocus.current?.isConnected ? returnFocus.current : trigger.current)?.focus(); }}>
      <div className="quick-nav-header">
        <div><p className="eyebrow">ORBITWATCH</p><h2 id="quick-nav-heading">All workspaces</h2></div>
        <button aria-label="Close navigation" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <label className="quick-search-label">Find a workspace
        <input autoFocus type="search" placeholder="Search mission, archive, methods…"
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <nav aria-label="Quick navigation">{filtered.map(destination =>
        <button key={destination.id} onClick={() => {
          navigating.current = true;
          dialog.current?.close();
          onNavigate(destination.id);
        }}>
          <span>{destination.mark}</span>
          <div><strong>{destination.title}</strong><small>{destination.description}</small></div>
          <i aria-hidden="true">↗</i>
        </button>)}
      </nav>
      {filtered.length === 0 && <p className="quick-empty" role="status">No workspace found. Try “mission” or “archive”.</p>}
      <p className="quick-nav-hint">Escape to close · Tab to explore</p>
    </dialog>
  </>;
}
