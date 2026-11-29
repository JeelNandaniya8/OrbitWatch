import {useRef,useState} from 'react';
import type {AppView} from './appRoute';
const steps=[
 {title:'Start with the decision',text:'Choose a training payload and briefing deadline. Run the dated NOAA-20 simulation to see whether a complete file arrives in time.',view:'mission'},
 {title:'Explore the Earth',text:'Click and drag to rotate. Focus the globe to scroll-zoom. Open Places to search cities, show borders or follow the calculated spacecraft.',view:'mission'},
 {title:'Compare current satellites',text:'In Tracker, select a satellite, fictional receiver and training scenario. Published orbital elements produce current-time predictions; they are not live telemetry.',view:'tracker'},
 {title:'Review and save',text:'Inspect the independent historical archive, save a simulated mission report or open the stage presentation. No actual satellite contact is booked.',view:'history'}
] as const;
export default function Onboarding({onNavigate}:{onNavigate:(view:AppView)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),[step,setStep]=useState(0),[navigating,setNavigating]=useState(false);
 const open=()=>{setStep(0);setNavigating(false);dialog.current?.showModal();};
 const item=steps[step];
 return <><button ref={trigger} className="directory-guide-link" onClick={open}>Quick start guide <span aria-hidden="true">↗</span></button><dialog ref={dialog} className="onboarding-dialog" aria-labelledby="onboarding-title" onClose={()=>{if(!navigating)trigger.current?.focus();}}><p className="eyebrow">QUICK START / {step+1} OF {steps.length}</p><h2 id="onboarding-title">{item.title}</h2><p>{item.text}</p><div className="onboarding-progress" aria-hidden="true">{steps.map((_,i)=><i key={i} data-active={i<=step}/>)}</div><div className="presentation-actions"><button className="secondary" disabled={step===0} onClick={()=>setStep(v=>v-1)}>Back</button>{step<steps.length-1?<button className="primary" onClick={()=>setStep(v=>v+1)}>Next</button>:<button className="primary" onClick={()=>dialog.current?.close()}>Finish</button>}<button className="text-button" onClick={()=>{setNavigating(true);dialog.current?.close();onNavigate(item.view);}}>Open workspace ↗</button><button className="text-button" onClick={()=>dialog.current?.close()}>Skip</button></div></dialog></>;
}
