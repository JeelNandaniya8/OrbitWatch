import {useState} from 'react';
import {readHistory,clearHistory,downloadReportPdf,summarizeHistory} from './missionReports';
import {downloadFile} from './mission';
export default function MissionHistory(){
 const [history,setHistory]=useState(readHistory),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(false);
 const summary=summarizeHistory(history);
 return <section className="live-tracker"><header className="live-title"><div><p className="eyebrow">ORBITOPS / LOCAL LOGBOOK</p><h1>Mission history<span>.</span></h1><p>Saved simulations and predicted contact plans on this browser. Not actual contacts or delivered satellite data.</p></div></header>
 <div className="history-metrics">{[['Saved',summary.total],['On time',summary.onTime],['Late',summary.late],['Incomplete',summary.incomplete],['Replays',summary.replays],['Plans',summary.plans]].map(([label,n])=><div key={label}><small>{label}</small><strong>{n}</strong></div>)}</div>
 <section className="live-windows"><h2>Saved mission records</h2><p>Up to 50 records; no account or cloud storage. Save from the mission debrief or Tracker.</p>
 {history.length?<><div className="history-actions"><button className="secondary" onClick={()=>downloadFile('orbitwatch-history.json',JSON.stringify(history,null,2),'application/json')}>Export history JSON</button><button className="text-button" onClick={()=>setConfirm(v=>!v)}>Clear history</button></div>{confirm&&<div className="history-actions"><span>Delete all saved records on this browser?</span><button className="secondary" onClick={()=>{try{clearHistory();setHistory([]);setNotice('History cleared.');setConfirm(false);}catch{setNotice('Could not clear browser storage.');}}}>Confirm clear</button><button className="text-button" onClick={()=>setConfirm(false)}>Cancel</button></div>}
 <div className="live-table-wrap"><table><thead><tr><th>Record</th><th>Satellite / receiver</th><th>Payload</th><th>Model outcome</th><th>Saved UTC</th><th>Report</th></tr></thead><tbody>{history.map((r,i)=><tr key={r.generated+'-'+i}><td>{r.title}<small className="history-kind">{r.kind==='replay'?'Replay':'Predicted plan'}</small></td><td>{r.satellite} / {r.receiver}</td><td>{r.payloadMB} MB</td><td>{r.outcome}</td><td>{r.generated.slice(0,19).replace('T',' ')}</td><td><button className="text-button" onClick={()=>downloadReportPdf(r)}>PDF</button></td></tr>)}</tbody></table></div></>:<p>No records saved yet.</p>}
 <p role="status">{notice}</p></section></section>;
}
