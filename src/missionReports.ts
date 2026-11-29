import {downloadFile} from './mission';
export type Report={kind:'replay'|'plan';title:string;generated:string;outcome:'on-time'|'late'|'incomplete';satellite:string;receiver:string;payloadMB:number;capacityMB:number;rate:number;lines:string[]};
const KEY='orbitwatch-mission-history-v1';
const MAX=50;
export function validReport(raw:unknown):raw is Report{
 if(!raw||typeof raw!=='object')return false;
 const r=raw as Report;
 return ['replay','plan'].includes(r.kind)&&['on-time','late','incomplete'].includes(r.outcome)&&[r.title,r.generated,r.satellite,r.receiver].every(v=>typeof v==='string'&&v.length>0&&v.length<=150)&&Number.isFinite(Date.parse(r.generated))&&[r.payloadMB,r.capacityMB,r.rate].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0)&&r.rate>0&&Array.isArray(r.lines)&&r.lines.length<=60&&r.lines.every(v=>typeof v==='string'&&v.length<=600);
}
export function parseHistory(text:string):Report[]{try{const raw=JSON.parse(text);return Array.isArray(raw)?raw.filter(validReport).slice(0,MAX):[];}catch{return[];}}
export function readHistory(){try{return parseHistory(localStorage.getItem(KEY)||'[]');}catch{return[];}}
export function saveHistory(r:Report){if(!validReport(r))throw Error('Invalid report');const history=readHistory();const duplicate=history.some(x=>x.kind===r.kind&&x.title===r.title&&x.outcome===r.outcome&&x.lines.join('\n')===r.lines.join('\n'));if(duplicate)return false;localStorage.setItem(KEY,JSON.stringify([r,...history].slice(0,MAX)));return true;}
export function clearHistory(){localStorage.removeItem(KEY);}
const ascii=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/°/g,' deg').replace(/×/g,'x').replace(/[^\x20-\x7e]/g,'?');
const escape=(s:string)=>ascii(s).replace(/([\\()])/g,'\\$1');
function wrap(value:string,limit=80){const result:string[]=[];let current='';for(const word of ascii(value).split(/\s+/)){if(word.length>limit){if(current){result.push(current);current='';}for(let i=0;i<word.length;i+=limit)result.push(word.slice(i,i+limit));continue;}if(current.length+word.length+1>limit){result.push(current);current=word;}else current+=(current?' ':'')+word;}if(current)result.push(current);return result;}
export function createReportPdf(report:Report){
 if(!validReport(report))throw Error('Invalid report');
 const lines=[...wrap(report.title,68),'',...wrap('Generated UTC: '+report.generated),...wrap('Mode: '+(report.kind==='replay'?'Historical replay simulation':'Predicted contact plan (not booked)')),'',...wrap('Satellite: '+report.satellite+' | Receiver: '+report.receiver),...wrap('Payload: '+report.payloadMB.toFixed(2)+' MB | Capacity: '+report.capacityMB.toFixed(2)+' MB | Rate: '+report.rate.toFixed(2)+' MB/s'),...wrap('Model outcome: '+report.outcome.toUpperCase()),'',...report.lines.flatMap(line=>line?wrap(line):[''])];
 const pages:string[][]=[];for(let i=0;i<lines.length;i+=37)pages.push(lines.slice(i,i+37));
 const objects:string[]=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
 const ids:number[]=[];
 for(let i=0;i<pages.length;i++){
  const pageId=objects.length+1,streamId=pageId+1;ids.push(pageId);
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamId+' 0 R >>');
  const text=(font:string,size:number,x:number,y:number,value:string,color:string)=>'BT /'+font+' '+size+' Tf '+color+' rg 1 0 0 1 '+x+' '+y+' Tm ('+escape(value)+') Tj ET\n';
  let stream='0.08 0.10 0.18 rg 0 748 595 94 re f\n'+text('F2',25,42,796,'ORBITWATCH','1 1 1')+text('F1',11,43,772,'TEAM ORBITOPS / MISSION ANALYSIS','0.76 0.81 1');
  let y=717;for(const line of pages[i]){stream+=text('F1',11,42,y,line,'0.12 0.15 0.22');y-=17;}
  stream+='0.77 0.81 0.88 RG 42 62 m 553 62 l S\n'+text('F1',9,42,45,'Simulation only | No actual satellite contact or telemetry','0.31 0.36 0.44')+text('F1',9,495,45,(i+1)+' / '+pages.length,'0.31 0.36 0.44');
  objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
 }
 objects[1]='<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(id=>id+' 0 R').join(' ')+'] >>';
 let pdf='%PDF-1.4\n';const offsets=[0];objects.forEach((object,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+object+'\nendobj\n';});
 const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return pdf;
}
export function downloadReportPdf(r:Report){downloadFile('orbitwatch-'+r.kind+'-report.pdf',createReportPdf(r),'application/pdf');}
export function summarizeHistory(history:Report[]){return {total:history.length,onTime:history.filter(r=>r.outcome==='on-time').length,late:history.filter(r=>r.outcome==='late').length,incomplete:history.filter(r=>r.outcome==='incomplete').length,replays:history.filter(r=>r.kind==='replay').length,plans:history.filter(r=>r.kind==='plan').length};}
