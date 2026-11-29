import { useState } from 'react';
import './evidence-check.css';

const answers = [
  { label: 'The 2026 pass received these fire observations live.', correct: false, explanation: 'The pass is a calculated 2026 replay. The observations were acquired in 2018 and are preloaded independently.' },
  { label: 'The archive records satellite thermal detections in the selected area and time.', correct: true, explanation: 'Yes. The source records support where and when thermal anomalies were detected. They do not by themselves establish damage, cause or current conditions.' },
  { label: 'Every detection confirms a separate wildfire.', correct: false, explanation: 'A detection is a sensor pixel with a thermal anomaly. Multiple pixels can belong to one event, and a detection alone does not identify its cause.' },
];

export default function EvidenceCheck() {
  const [selected, setSelected] = useState<number | null>(null);
  return <section className="evidence-check" aria-labelledby="evidence-check-title">
    <div className="evidence-check-intro"><p className="eyebrow">The observation behind the decision</p><h2 id="evidence-check-title">What can this evidence tell you?</h2><p>Delivery is one part of the mission. Interpretation is the next. Choose the claim supported by the historical archive.</p></div>
    <div className="evidence-check-answers">{answers.map((answer, index) => <button key={answer.label} aria-pressed={selected === index} onClick={() => setSelected(index)} className={selected === index ? 'selected' : ''}><span aria-hidden="true">{String.fromCharCode(65 + index)}</span>{answer.label}</button>)}
      {selected !== null && <div className={'evidence-check-feedback ' + (answers[selected].correct ? 'correct' : '')} role="status"><strong>{answers[selected].correct ? 'Supported by the source records' : 'Take a closer look'}</strong><p>{answers[selected].explanation}</p><button onClick={() => setSelected(null)}>Reset question</button></div>}
    </div>
  </section>;
}
