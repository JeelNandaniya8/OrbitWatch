import { useId, useMemo, useState } from 'react';
import {
  calculateDelivery, ELEVATION_MASK, findPass, formatDuration, formatTime,
  PACKAGE_SIZES, PASS, REPLAY_END, REPLAY_START, SETUP_SECONDS,
} from './mission';
import './receiver-experiment.css';

const masks = [5, 10, 15, 20];
const rateMBps = 0.10;

export default function ReceiverExperiment() {
  const id = useId();
  const [mask, setMask] = useState(ELEVATION_MASK);
  const pass = useMemo(() => findPass(REPLAY_START, REPLAY_END, mask), [mask]);
  const brief = pass && calculateDelivery(PACKAGE_SIZES.brief, rateMBps, pass.set, pass);
  const bundle = pass && calculateDelivery(PACKAGE_SIZES.context, rateMBps, pass.set, pass);
  const duration = pass ? pass.set - pass.rise : 0;
  const replaySeconds = REPLAY_END - REPLAY_START;

  return (
    <section className="receiver-experiment" aria-labelledby={id + '-heading'}>
      <div className="rx-controls">
        <h2 id={id + '-heading'}>Receiver experiment</h2>
        <p>Change the lowest elevation the fictional Ahmedabad receiver can use. The main mission keeps its {ELEVATION_MASK}° mask.</p>
        <fieldset>
          <legend>Minimum elevation</legend>
          <div className="rx-masks">
            {masks.map((degrees) => (
              <label key={degrees}>
                <input type="radio" name={id + '-mask'} checked={mask === degrees}
                  onChange={() => setMask(degrees)} value={degrees} />
                <span>{degrees}°</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="rx-results" role="status" aria-live="polite" aria-atomic="true">
        <div className="rx-result-heading">
          <h3>{pass ? 'Window above ' + mask + '°' : 'No pass above ' + mask + '°'}</h3>
          {pass && <span>{formatTime(pass.rise)}–{formatTime(pass.set)} UTC</span>}
        </div>
        <div className="rx-track" aria-hidden="true">
          {pass && <div className="rx-track-window" style={{
            insetInlineStart: (pass.rise - REPLAY_START) / replaySeconds * 100 + '%',
            width: duration / replaySeconds * 100 + '%',
          }} />}
        </div>
        <div className="rx-axis" aria-hidden="true"><span>{formatTime(REPLAY_START, false)} UTC</span><span>{formatTime(REPLAY_END, false)} UTC</span></div>
        {!pass && <p className="rx-limit">NOAA-20 peaks at {PASS.peakElevation.toFixed(1)}° during this replay.</p>}
        <dl className="rx-metrics">
          <div><dt>Pass duration</dt><dd>{formatDuration(duration)}</dd></div>
          <div><dt>Simulated capacity</dt><dd>{(brief?.capacityMB ?? 0).toFixed(1)} MB</dd></div>
        </dl>
        <p className="rx-fits"><strong>{PACKAGE_SIZES.brief} MB brief</strong> {brief?.fits ? 'fits' : 'does not fit'}<span aria-hidden="true"> · </span>
          <strong>{PACKAGE_SIZES.context} MB bundle</strong> {bundle?.fits ? 'fits' : 'does not fit'}</p>
        <p className="rx-assumptions">Each file is tested separately at {rateMBps.toFixed(2)} MB/s after {SETUP_SECONDS} seconds of setup. Fit is measured at pass close.</p>
      </div>
    </section>
  );
}
