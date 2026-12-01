import { useEffect, useRef, useState } from 'react';
import { earthSpring } from './earthNavigation';

const destinations = [
  { id: 'cloud', title: 'Cloud services', description: 'Verify AWS archive and saved simulation record' },
  { id: 'mission', title: 'Mission control', description: 'Plan a payload and replay the pass' },
  { id: 'tracker', title: 'Satellite tracker', description: 'Current orbital elements and contact prediction' },
  { id: 'history', title: 'Mission history', description: 'Saved simulations and predicted contact plans' },
  { id: 'presentation', title: 'Stage presentation', description: 'Fullscreen guided demonstration' },
  { id: 'lab', title: 'Experiment lab', description: 'Explore receiver limits and save settings' },
  { id: 'evidence', title: 'Historical archive', description: 'Inspect the observations and imagery' },
  { id: 'methods', title: 'Sources & methods', description: 'Understand the model and its boundaries' },
] as const;

type Destination = typeof destinations[number];
type DestinationId = Destination['id'];
const primaryIds: DestinationId[] = ['history', 'lab', 'presentation'];

export default function QuickNavigation({ onNavigate, currentView }: {
  onNavigate: (id: DestinationId) => void;
  currentView?: DestinationId;
}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const more = useRef<HTMLDetailsElement>(null);
  const navigating = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const motion = useRef<Animation | null>(null);
  const closing = useRef(false);

  const term = query.toLowerCase().trim();
  const filtered = destinations.filter(item =>
    (item.title + ' ' + item.description).toLowerCase().includes(term));
  const primary = primaryIds.map(id => destinations.find(item => item.id === id)!);
  const secondary = destinations.filter(item => !primaryIds.includes(item.id));
  const shortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K';

  // Same sampled 360/32 spring as EarthFocus, including an interrupted opening.
  function animatePanel(element: HTMLDialogElement, opening: boolean) {
    if (!element.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      motion.current?.cancel(); motion.current = null; return null;
    }
    const from = opening ? 0 : Math.max(0, Math.min(1, Number(getComputedStyle(element).opacity)));
    motion.current?.cancel();
    const frames = Array.from({ length: 25 }, (_, i) => {
      const p = i === 24 ? 1 : earthSpring(i * .44 / 24);
      const progress = opening ? p : from * (1 - p);
      return { offset: i / 24, opacity: Math.max(0, Math.min(1, progress)),
        transform: 'translateY(' + (4 * (progress - 1)) + 'px) scale(' + (.98 + .02 * progress) + ')' };
    });
    return element.animate(frames, { duration: 440, fill: 'both' });
  }

  function openNavigation() {
    const element = dialog.current;
    if (!element || document.querySelector('dialog[open]')) return;
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : trigger.current;
    navigating.current = false;
    closing.current = false;
    setQuery('');
    if (more.current) more.current.open = false;
    element.showModal();
    setIsOpen(true);
    search.current?.focus();
    const animation = animatePanel(element, true);
    motion.current = animation;
    if (animation) void animation.finished.then(() => {
      if (motion.current === animation) { animation.cancel(); motion.current = null; }
    }).catch(() => {});
  }

  function closeNavigation(destination?: DestinationId) {
    const element = dialog.current;
    if (!element?.open || closing.current) return;
    closing.current = true;
    navigating.current = destination !== undefined;
    const finish = () => {
      if (!element.open) return;
      element.close();
      if (destination !== undefined) onNavigate(destination);
    };
    const animation = animatePanel(element, false);
    motion.current = animation;
    if (!animation) { finish(); return; }
    void animation.finished.then(() => {
      if (motion.current === animation) finish();
    }).catch(() => {});
  }

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (dialog.current?.open) closeNavigation();
        else openNavigation();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onNavigate]);
  useEffect(() => () => { motion.current?.cancel(); }, []);

  function item(destination: Destination) {
    return <button type="button" key={destination.id}
      aria-current={currentView === destination.id ? 'page' : undefined}
      title={destination.description}
      onClick={() => closeNavigation(destination.id)}>
      <strong>{destination.title}</strong>
    </button>;
  }

  return <>
    <button ref={trigger} className="quick-nav-trigger" onClick={openNavigation}
      aria-label="Tools" aria-haspopup="dialog" aria-expanded={isOpen} aria-controls="quick-nav-panel"
      aria-keyshortcuts="Control+K Meta+K"><span className="quick-nav-desktop">Tools</span><span className="quick-nav-mobile">More</span><kbd>{shortcut}</kbd></button>
    <dialog ref={dialog} id="quick-nav-panel" className="quick-nav-dialog" aria-labelledby="quick-nav-heading"
      onCancel={event => { event.preventDefault(); closeNavigation(); }}
      onClose={() => {
        motion.current?.cancel(); motion.current = null; closing.current = false; setIsOpen(false);
        if (!navigating.current) (returnFocus.current?.isConnected ? returnFocus.current : trigger.current)?.focus();
      }}>
      <div className="quick-nav-header">
        <h2 id="quick-nav-heading">Tools</h2>
        <button type="button" aria-label="Close navigation" onClick={() => closeNavigation()}>
          <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
        </button>
      </div>
      <label className="quick-search-label">Find a workspace
        <input ref={search} autoFocus type="search" placeholder="Search workspaces"
          value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <nav aria-label="Quick navigation">
        {term ? filtered.map(item) : <>
          <div className="quick-primary-list">{primary.map(item)}</div>
          <details ref={more} className="quick-secondary">
            <summary>Other workspaces</summary>
            <div className="quick-secondary-list">{secondary.map(item)}</div>
          </details>
        </>}
      </nav>
      {filtered.length === 0 && <p className="quick-empty" role="status">No workspace found.</p>}
      <p className="quick-nav-hint">Esc to close · {shortcut} to open or close</p>
    </dialog>
  </>;
}
