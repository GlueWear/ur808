// Track bends use MIDI's full 14-bit value; the shared instrument stays unchanged.
const BEND_AUTOMATION={target:'track',inst:null,pad:null,param:'pitchBend',base:BEND_CENTER};
SoundEngine.prototype.tempoChangesBetween=function(from,to){
 const clock=this.tempoClock;if(!clock)return[];const lo=this.tickAt(from),hi=this.tickAt(to),result=[],first=clock.loop?Math.max(0,Math.floor(lo/clock.loop)):0,last=clock.loop?Math.max(0,Math.floor(hi/clock.loop)):0;
 for(let cycle=first;cycle<=last;cycle++){const start=cycle*clock.loop,local=lo-start;let a=0,b=clock.rows.length;while(a<b){const mid=(a+b)>>1;if(clock.rows[mid].tick<=local)a=mid+1;else b=mid}for(let n=a;n<clock.rows.length;n++){const tick=start+clock.rows[n].tick;if(tick>=hi)break;if(tick>=0)result.push(tick)}}return result;
};
SoundEngine.prototype.pitchWindow=function(track,time){
 const seq=this.contextOf(track),tick=this.tickAt(time);
 return this.playMode==='song'?this.plan.find(w=>w.seq===seq&&tick>=w.start&&tick<w.end):{seq,start:0,end:Infinity};
};
SoundEngine.prototype.pitchValue=function(track,time=this.ctx.currentTime){
 const held=this.effectOverride(track,BEND_AUTOMATION);if(held)return held.value;
 const pos=this.running?this.positionAt(this.tickAt(time)):null,lane=automationLane(track,BEND_AUTOMATION);
 return pos?.seq===this.contextOf(track)&&lane?Math.round(volumeAt(lane.points,pos.local)):BEND_CENTER;
};
SoundEngine.prototype.schedulePitchParameter=function(param,track,from,to,voice=null){
 const lane=this.running?automationLane(track,BEND_AUTOMATION):null,held=this.effectOverride(track,BEND_AUTOMATION),win=this.running?this.pitchWindow(track,from):{seq:this.contextOf(track),start:0,end:Infinity};
 if(!held&&(!lane||!win)){if(this.effectStates?.has(param)){param.cancelAndHoldAtTime(from);param.setTargetAtTime(0,from,.004);this.effectStates.delete(param)}return}
 this.scheduleEffectBinding({param,map:v=>bendSemitones(v,track.bendRange||2)*100},track,BEND_AUTOMATION,win||{seq:this.contextOf(track),start:0,end:Infinity},from,to,track.bendRange||2);
 const state=this.effectStates?.get(param);if(state&&voice)state.voice=voice;
};
SoundEngine.prototype.schedulePitchBends=function(from,to){
 if(!this.ctx||!this.getSession)return;
 for(const voice of this.voices){
  if(!voice.track||voice.rt||voice.endTime<=from)continue;
  const active=this.effectOverride(voice.track,BEND_AUTOMATION)||this.running&&automationLane(voice.track,BEND_AUTOMATION);
  if(!voice.pitchParam&&active&&voice.makePitchParam)voice.pitchParam=voice.makePitchParam();
  if(voice.pitchParam)this.schedulePitchParameter(voice.pitchParam,voice.track,Math.max(from,voice.time),Math.min(to,voice.endTime),voice);
 }
 for(const rt of wamHost.instances.values()){
  if(rt.ref.kind!=='instrument'||!rt.track)continue;
  const track=rt.track,active=this.effectOverride(track,BEND_AUTOMATION)||this.running&&automationLane(track,BEND_AUTOMATION);
  // Synth-101 ignores MIDI pitch bend. Add an independent cents signal to its
  // two oscillators, preserving its own tuning, portamento and modulation.
  if(!rt.pitchParam&&active&&wamHost.isBundled(rt.ref)&&rt.ref.id==='com.sequencerParty.synth101'){
   const source=this.ctx.createConstantSource();source.offset.value=0;source.connect(rt.node.oscillator.detune);source.connect(rt.node.subOsc.detune);source.start();rt.pitchSource=source;rt.pitchParam=source.offset;
  }
  if(rt.pitchParam){this.schedulePitchParameter(rt.pitchParam,track,from,to);continue}
  const value=this.pitchValue(track),range=track.bendRange||2;
  if(rt.lastBend===value&&rt.lastBendRange===range||!active&&rt.lastBend==null)continue;
  const at=this.ctx.currentTime,events=[];
  if(rt.lastBendRange!==range)for(const [cc,v]of [[101,0],[100,0],[6,range],[38,0],[101,127],[100,127]])events.push({type:'wam-midi',time:at,data:{bytes:[0xb0,cc,v]}});
  events.push({type:'wam-midi',time:at,data:{bytes:[0xe0,value&127,value>>7]}});wamHost.dispatchMidi(rt,events,true);rt.lastBend=value;rt.lastBendRange=range;
 }
};
SoundEngine.prototype.resetPitchBends=function(){for(const rt of wamHost.instances.values()){rt.lastBend=null;rt.lastBendRange=null}};
const performanceSetOverride=SoundEngine.prototype.setEffectOverride;
SoundEngine.prototype.setEffectOverride=function(track,a,value){
 if(a.param!=='pitchBend')return performanceSetOverride.call(this,track,a,value);
 this.effectOverrides??=new Map;let rows=this.effectOverrides.get(track);if(!rows){rows=new Map;this.effectOverrides.set(track,rows)}rows.set(automationKey(a),{...a,value});this.schedulePitchBends(this.ctx.currentTime,this.ctx.currentTime+.15);
};
const performanceRemoveOverride=SoundEngine.prototype.removeEffectOverride;
SoundEngine.prototype.removeEffectOverride=function(track,a){
 if(a.param!=='pitchBend')return performanceRemoveOverride.call(this,track,a);
 const rows=this.effectOverrides?.get(track);rows?.delete(automationKey(a));if(!rows?.size)this.effectOverrides?.delete(track);if(this.ctx)this.schedulePitchBends(this.ctx.currentTime,this.ctx.currentTime+.15);
};
const performanceEffects=SoundEngine.prototype.scheduleEffectAutomation;
SoundEngine.prototype.scheduleEffectAutomation=function(from,to){performanceEffects.call(this,from,to);this.schedulePitchBends(from,to)};
const performancePlayPad=SoundEngine.prototype.playPad;
SoundEngine.prototype.playPad=function(...args){const voice=performancePlayPad.apply(this,args);if(voice?.track&&(this.effectOverride(voice.track,BEND_AUTOMATION)||this.running&&automationLane(voice.track,BEND_AUTOMATION)))this.schedulePitchBends(voice.time,Math.min(voice.endTime,voice.time+.15));return voice};
const performanceClear=SoundEngine.prototype.clearEffectAutomation;
SoundEngine.prototype.clearEffectAutomation=function(){
 performanceClear.call(this);this.tempoOverride=null;
 for(const rt of wamHost.instances.values()){
  if(rt.pitchParam){rt.pitchParam.cancelAndHoldAtTime(this.ctx.currentTime);rt.pitchParam.setTargetAtTime(0,this.ctx.currentTime,.004)}
  else if(rt.lastBend!=null&&rt.lastBend!==BEND_CENTER)wamHost.dispatchMidi(rt,[{type:'wam-midi',time:this.ctx.currentTime,data:{bytes:[0xe0,0,64]}}],true);
  rt.lastBend=null;rt.lastBendRange=null;
 }
};
const performanceDestroy=WamHost.prototype.destroyInstance;
WamHost.prototype.destroyInstance=function(rt){if(rt.pitchSource){try{rt.pitchSource.stop();rt.pitchSource.disconnect()}catch{}}return performanceDestroy.call(this,rt)};
