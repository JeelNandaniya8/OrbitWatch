import {
  calculateDelivery, EARLY_DEADLINE, formatDuration, formatTime, LATE_DEADLINE,
  PACKAGE_SIZES, PASS, type PackageId,
} from './mission';
import './debrief.css';

type DebriefProps = {
  choice: PackageId;
  rate: number;
  deadline: number;
  onDeadlineChange: (deadline: number) => void;
  onInspect: () => void;
  onReport: () => void;
  onPdf:()=>void;
  onSave:()=>void;
  historyNotice:string;
};

const labels: Record<PackageId, string> = { brief: 'Detection brief', context: 'Brief + image' };

export default function MissionDebrief({
  choice, rate, deadline, onDeadlineChange, onInspect, onReport, onPdf,onSave,historyNotice,
}: DebriefProps) {
  const outcomes = {
    brief: calculateDelivery(PACKAGE_SIZES.brief, rate, deadline),
    context: calculateDelivery(PACKAGE_SIZES.context, rate, deadline),
  };
  const chosen = outcomes[choice];
  const best = outcomes.context.onTime ? 'context' : outcomes.brief.onTime ? 'brief' : null;
  const transferStart = chosen.transferStart;
  const transferWindow = PASS.set - transferStart;
  const deadlinePosition = (deadline - transferStart) / transferWindow;
  const nextDeadline = deadline === EARLY_DEADLINE ? LATE_DEADLINE : EARLY_DEADLINE;

  let title = 'Neither file can make this briefing.';
  let detail = 'Only complete files can be used. Try a later deadline or a higher transfer rate.';
  if (best === choice) {
    title = choice === 'brief' ? 'The brief was the right call.' : 'The image made the briefing.';
    detail = choice === 'brief'
      ? 'Your detection brief was the only complete file available by the deadline.'
      : 'Both files fit the deadline. Your selection delivers the same detections with the Landsat image.';
  } else if (!chosen.fits) {
    title = 'Your file was incomplete at pass close.';
    detail = best ? 'The smaller detection brief could have reached the briefing.' : detail;
  } else if (best) {
    title = chosen.onTime ? 'There was time for the image, too.' : 'Your file missed the briefing.';
    detail = chosen.onTime
      ? 'The brief arrived on time. The larger file could have added the Landsat image before the deadline.'
      : 'The image bundle finished after the deadline. The detection brief was ready in time.';
  }

  return <section className="ow-debrief" id="mission-debrief" tabIndex={-1} aria-label="Mission debrief">
    <header className="ow-debrief-heading">
      <div aria-live="polite" aria-atomic="true">
        <p className="ow-debrief-kicker">Mission debrief · simulation</p>
        <h2>{title}</h2>
        <p className="ow-debrief-summary">{detail}</p>
      </div>
      <div className="ow-debrief-deadline">
        <span>Briefing deadline</span>
        <strong>{formatTime(deadline, false)} <small>UTC</small></strong>
      </div>
    </header>
    <div className="ow-debrief-plot" role="group" aria-label="Simulated delivery comparison">
      <div className="ow-debrief-grid ow-debrief-columns" aria-hidden="true">
        <span>Payload</span><span>Transfer after setup</span><span>Complete file · UTC</span>
      </div>
      {(['brief', 'context'] as const).map((id) => {
        const result = outcomes[id];
        const width = Math.min(100, (result.completion - transferStart) / transferWindow * 100);
        const margin = Math.round(result.margin);
        const timing = !result.fits ? 'Window closed' : margin === 0 && result.onTime
          ? 'At the deadline' : formatDuration(Math.abs(result.margin)) + (result.onTime ? ' early' : ' late');
        return <div className="ow-debrief-grid ow-debrief-row" key={id} data-chosen={choice === id}>
          <div className="ow-debrief-payload">
            <strong>{labels[id]}</strong>
            <span>{PACKAGE_SIZES[id]} MB{choice === id && <em> · Your choice</em>}</span>
          </div>
          <div className="ow-debrief-track" aria-hidden="true">
            <div className="ow-debrief-bar" data-complete={result.fits} style={{ width: width + '%' }} />
            {deadlinePosition >= 0 && deadlinePosition <= 1 &&
              <i className="ow-debrief-marker" style={{ left: deadlinePosition * 100 + '%' }} />}
          </div>
          <div className="ow-debrief-receipt">
            <strong>
              <span className="sr-only">{choice === id ? 'Selected file' : 'Alternative file'} · </span>
              {result.fits ? formatTime(result.completion) : 'Incomplete'}
              {result.fits && <span className="sr-only"> UTC</span>}
            </strong>
            <span data-ontime={result.onTime}>{timing}</span>
          </div>
        </div>;
      })}
      <div className="ow-debrief-grid ow-debrief-axis" aria-hidden="true">
        <div><span>{formatTime(transferStart)} start</span><span>{formatTime(PASS.set)} close</span></div>
      </div>
    </div>
    <div className="ow-debrief-actions">
      <button className="ow-debrief-change" onClick={() => onDeadlineChange(nextDeadline)}>
        Move briefing to {formatTime(nextDeadline, false)}
      </button>
      {chosen.fits && <button className="ow-debrief-archive" onClick={onInspect}>Explore the 2018 archive</button>}
      <button className="ow-debrief-report" onClick={onReport}>Download JSON</button>
      <button className="ow-debrief-report" onClick={onPdf}>Download PDF</button>
      <button className="ow-debrief-report" onClick={onSave}>Save to history</button>
    </div>
    <p className="report-feedback" role="status">{historyNotice}</p>
  </section>;
}
