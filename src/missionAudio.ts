// Original, short synthesized UI cues. No media requests or continuous playback.
export type MissionCue='contact'|'transfer'|'complete'|'closed';
export function crossedCues(previous:number,current:number,rise:number,start:number,end:number,fits:boolean):MissionCue[]{
 if(current<=previous)return [];
 if(current>=end&&previous<end)return [fits?'complete':'closed'];
 const cues:MissionCue[]=[];
 if(previous<rise&&current>=rise)cues.push('contact');
 if(previous<start&&current>=start)cues.push('transfer');
 return cues;
}
const notes:Record<MissionCue,number[]>={contact:[440,660],transfer:[520,780],complete:[523.25,659.25,783.99],closed:[330,220]};
export class MissionAudio{
 private context:AudioContext|null=null;
 private active=new Set<OscillatorNode>();
 async enable(){if(!this.context||this.context.state==='closed')this.context=new AudioContext();await this.context.resume();return this.context.state==='running';}
 play(cue:MissionCue){
  const ctx=this.context;if(!ctx||ctx.state!=='running')return;
  this.stop();
  notes[cue].forEach((frequency,i)=>{
   const oscillator=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime+i*.105;
   oscillator.type='sine';oscillator.frequency.value=frequency;
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.055,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+.14);
   oscillator.connect(gain);gain.connect(ctx.destination);this.active.add(oscillator);
   oscillator.onended=()=>{this.active.delete(oscillator);oscillator.disconnect();gain.disconnect();};
   oscillator.start(t);oscillator.stop(t+.15);
  });
 }
 stop(){for(const oscillator of this.active){try{oscillator.stop();}catch{} }this.active.clear();}
 dispose(){this.stop();const context=this.context;this.context=null;if(context&&context.state!=='closed')void context.close().catch(()=>{});}
}
