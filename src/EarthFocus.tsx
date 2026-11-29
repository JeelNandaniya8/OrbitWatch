import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Globe from './Globe';

export default function EarthFocus({ time, onExpand }: { time: number; onExpand: () => void }) {
  const viewerId = useId();
  const inline = useRef<HTMLDivElement>(null);
  const expanded = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [surface] = useState(() => {
    const element = document.createElement('div');
    element.className = 'globe-portal-root';
    element.id = viewerId;
    return element;
  });

  useLayoutEffect(() => {
    inline.current?.appendChild(surface);
    return () => surface.remove();
  }, [surface]);

  function expand() {
    onExpand();
    dialog.current?.showModal();
    // The portal container stays the same, so camera and renderer state survive.
    expanded.current?.appendChild(surface);
  }

  function restore() {
    inline.current?.appendChild(surface);
    trigger.current?.focus();
  }

  return <>
    <div ref={inline} className="globe-surface" />
    {createPortal(<Globe time={time} />, surface)}
    <button ref={trigger} className="earth-focus-trigger" onClick={expand} aria-haspopup="dialog">
      Expand Earth <span aria-hidden="true">⤢</span>
    </button>
    <dialog ref={dialog} className="earth-focus-dialog" onClose={restore} aria-labelledby={viewerId + '-heading'}>
      <div className="earth-focus-toolbar">
        <div><p className="eyebrow">ORBITAL VIEW / NOAA-20</p><h2 id={viewerId + '-heading'}>A wider perspective.</h2></div>
        <button onClick={() => dialog.current?.close()} aria-label="Close expanded Earth">Close ×</button>
      </div>
      <div ref={expanded} className="earth-focus-scene" />
      <p className="earth-focus-note">Calculated satellite position · fictional Ahmedabad receiver · click and drag to rotate · focus and scroll to zoom</p>
    </dialog>
  </>;
}
