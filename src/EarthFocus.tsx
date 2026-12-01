import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Globe from './Globe';
import { earthSpring } from './earthNavigation';

export default function EarthFocus({ time, onExpand }: { time: number; onExpand: () => void }) {
  const viewerId = useId();
  const inline = useRef<HTMLDivElement>(null);
  const expanded = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const motion = useRef<Animation | null>(null);
  const closing = useRef(false);
  const [surface] = useState(() => {
    const element = document.createElement('div');
    element.className = 'globe-portal-root';
    element.id = viewerId;
    return element;
  });

  useLayoutEffect(() => {
    inline.current?.appendChild(surface);
    return () => { motion.current?.cancel(); surface.remove(); };
  }, [surface]);

  // Sample the same unit-mass 360/32 spring as the camera, rather than use an ease curve.
  function animateDialog(element: HTMLDialogElement, opening: boolean) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !element.animate) return null;
    const frames = Array.from({ length: 25 }, (_, i) => {
      const p = i === 24 ? 1 : earthSpring(i * .44 / 24);
      const progress = opening ? p : 1 - p;
      return { offset: i / 24, opacity: Math.max(0, Math.min(1, progress)), transform: 'scale(' + (.97 + .03 * progress) + ')' };
    });
    return element.animate(frames, { duration: 440, fill: 'both' });
  }

  function expand() {
    const element = dialog.current;
    if (!element || element.open) return;
    onExpand();
    closing.current = false;
    element.showModal();
    // The portal container stays the same, so camera and renderer state survive.
    expanded.current?.appendChild(surface);
    const animation = animateDialog(element, true);
    motion.current = animation;
    if (animation) void animation.finished.then(() => {
      if (motion.current === animation) { animation.cancel(); motion.current = null; }
    }).catch(() => {});
  }

  function close() {
    const element = dialog.current;
    if (!element?.open || closing.current) return;
    closing.current = true;
    motion.current?.cancel();
    const animation = animateDialog(element, false);
    motion.current = animation;
    if (!animation) { element.close(); return; }
    void animation.finished.then(() => {
      if (motion.current === animation && element.open) element.close();
    }).catch(() => {});
  }

  function restore() {
    motion.current?.cancel();
    motion.current = null;
    closing.current = false;
    inline.current?.appendChild(surface);
    trigger.current?.focus();
  }

  return <>
    <div ref={inline} className="globe-surface" />
    {createPortal(<Globe time={time} />, surface)}
    <button ref={trigger} className="earth-focus-trigger" onClick={expand} aria-haspopup="dialog">
      Expand Earth <svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d="M9 3h4v4M13 3 9 7M7 13H3V9M3 13l4-4"/></svg>
    </button>
    <dialog ref={dialog} className="earth-focus-dialog" onClose={restore} onCancel={event=>{event.preventDefault();close();}} aria-labelledby={viewerId + '-heading'}>
      <div className="earth-focus-toolbar">
        <div><p className="eyebrow">ORBITAL VIEW / NOAA-20</p><h2 id={viewerId + '-heading'}>Earth viewer</h2></div>
        <button onClick={close} aria-label="Close expanded Earth">Close <svg viewBox="0 0 16 16" width="16" height="16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>
      </div>
      <div ref={expanded} className="earth-focus-scene" />
      <p className="earth-focus-note">Calculated satellite position · fictional Ahmedabad receiver · click and drag to rotate · focus and scroll to zoom</p>
    </dialog>
  </>;
}
