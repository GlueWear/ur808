// Effect automation lives in the browser audio graph. Saved patches stay unchanged.
SoundEngine.prototype.effectOverride=function(track,a){return this.effectOverrides?.get(track)?.get(automationKey(a))};
SoundEngine.prototype.effectAutomationKeys=function(control){
 const keys=new Set;if(!control?.track)return keys;const same=a=>a.target===control.target&&a.inst===control.inst&&a.pad===control.pad;
 if(this.running)for(const a of control.track.automation||[])if(a.param!=='pitchBend'&&same(a)&&!(a.target==='pad'&&a.param==='pan'))keys.add(a.param);
 for(const a of this.effectOverrides?.get(control.track)?.values()||[])if(a.param!=='pitchBend'&&same(a)&&!(a.target==='pad'&&a.param==='pan'))keys.add(a.param);return keys;
};
SoundEngine.prototype.hasPadEffectAutomation=function(track,inst,pad){return(track?.automation||[]).some(a=>a.target==='pad'&&a.inst===inst&&a.pad===pad&&a.param!=='pan')||[...this.effectOverrides?.get(track)?.values()||[]].some(a=>a.target==='pad'&&a.inst===inst&&a.pad===pad&&a.param!=='pan')};
SoundEngine.prototype.effectBindings=function(b,param){
 if(b.nativeDisabled&&param!=='pan')return[];
 if(param==='tone')return[{param:b.filter.frequency,map:v=>Math.min(this.ctx.sampleRate*.45,180+(v/1000)**2*20000)}];
 if(param==='pan')return[{param:b.panner.pan,map:v=>(v-500)/500},...[...(b.sends?.values()||[])].flatMap(w=>[{param:w.left.gain,map:v=>this.reverbBalance((v-500)/500)[0]},{param:w.right.gain,map:v=>this.reverbBalance((v-500)/500)[1]}])];
 if(param==='echo')return b.wet?[{param:b.wet.gain,map:v=>v/1000*.65}]:[];
 if(param==='space')return b.reverb?[{param:b.reverb.gain,map:v=>v/1000*.65}]:[];
 if(param==='drive'&&b.autoDrive)return this.driveBindings(b);return[];
};
SoundEngine.prototype.releaseEffectParameter=function(b,param){for(const binding of this.effectBindings(b,param)){binding.param.cancelAndHoldAtTime(this.ctx.currentTime);this.effectStates?.delete(binding.param)}};
SoundEngine.prototype.effectBus=function(track,a,monitor=false){
 const suffix=monitor?':monitor':'',key=this.trackKey(track),s=this.getSession();
 if(a.target==='track'){
  const q=this.contextOf(track),refresh=()=>this.fxBus('t'+key+suffix,track.fx,!monitor&&(track.mute||q?.tracks.some(t=>t?.solo)&&!track.solo)?0:track.level,track.pan,monitor?this.master:this.volumeBus(track).node,{track,target:'track',inst:null,pad:null,monitor});refresh();this.buses.get('t'+key+suffix).refresh=refresh;return this.buses.get('t'+key+suffix);
 }
 const i=s.instruments[a.inst];if(!i)return null;const input=this.soundBus(i,a.inst,track,-1,monitor);if(a.target==='instrument')return this.buses.get('i'+a.inst+':'+key+suffix);
 const pad=i.pads[a.pad],id='p'+a.inst+':'+a.pad+':'+key+suffix,control={track,target:'pad',inst:a.inst,pad:a.pad,monitor},refresh=()=>{
  const bus=this.fxBus(id,pad.fx||FX3,1000,500,input,control),destination=pad.fx||this.effectAutomationKeys(control).size?bus:input;
  for(const voice of this.voices)if(voice.track===track&&voice.instrument===a.inst&&voice.pad===a.pad&&voice.monitor===monitor&&voice.outputNode&&voice.destination!==destination){voice.outputNode.disconnect();voice.outputNode.connect(destination);voice.destination=destination}
  return destination;
 };refresh();this.buses.get(id).refresh=refresh;return this.buses.get(id);
};
SoundEngine.prototype.scheduleEffectBinding=function(binding,track,a,win,from,to,epoch=0){
 this.effectStates??=new Map;const param=binding.param,override=this.effectOverride(track,a),curve=automationLane(track,a),points=curve?.points;let state=this.effectStates.get(param);
 if(!state){state={until:-Infinity};this.effectStates.set(param,state)}
 const changed=state.points!==points||state.override!==override?.value||state.epoch!==epoch||state.generation!==this.effectGeneration;
 if(changed){param.cancelAndHoldAtTime(from);state.until=from;state.points=points;state.override=override?.value;state.epoch=epoch;state.generation=this.effectGeneration}
 if(override){if(changed)param.setTargetAtTime(binding.map(override.value),from,.005);state.until=to;return}
 if(!points?.length)return;const loop=sequenceTicks(this.getSession(),win.seq),begin=Math.max(from,state.until),hi=this.tickAt(to),first=Math.max(0,Math.floor((this.tickAt(begin)-win.start)/loop)),last=Math.floor((hi-win.start)/loop);
 for(let cycle=first;cycle<=last;cycle++){const start=win.start+cycle*loop,end=Math.min(start+loop,win.end),lo=Math.max(start,this.tickAt(begin)),z=Math.min(end,hi);if(z<=lo)continue;
  const joining=cycle>0||win.start>0,value=tick=>binding.map(this.automationJoin(points,tick-start,loop,joining));param.setValueAtTime(value(lo),this.timeAt(lo));const ticks=new Set([z]),seam=start+Math.min(.004/this.secondsPerTick,loop/4);if(joining&&seam>lo&&seam<z)ticks.add(seam);for(const p of points)if(p.tick>lo-start&&p.tick<z-start)ticks.add(start+p.tick);
  for(let tick=Math.ceil((lo+1e-7)/30)*30;tick<z;tick+=30)ticks.add(tick);
  for(const tick of [...ticks].sort((a,b)=>a-b))param.linearRampToValueAtTime(value(tick),this.timeAt(tick));
 }state.until=Math.max(state.until,Math.min(to,this.timeAt(win.end)));
};
SoundEngine.prototype.schedulePadPan=function(voice,from,to,win){
 if(!voice.panParam||!voice.track||voice.endTime<=from)return;const a={target:'pad',inst:voice.instrument,pad:voice.pad,param:'pan'},lane=this.running?automationLane(voice.track,a):null,override=this.effectOverride(voice.track,a);
 if(!lane&&!override){if(this.effectStates?.has(voice.panParam)){voice.panParam.cancelAndHoldAtTime(from);voice.panParam.setTargetAtTime((voice.panBase-500)/500,from,.005);this.effectStates.delete(voice.panParam)}return}
 this.scheduleEffectBinding({param:voice.panParam,map:v=>(v-500)/500},voice.track,a,win,Math.max(from,voice.time),Math.min(to,voice.endTime));const state=this.effectStates?.get(voice.panParam);if(state)state.voice=voice;
};
SoundEngine.prototype.scheduleEffectAutomation=function(from,to){
 if(!this.master||!this.getSession||to<=from)return;this.preparingEffectAutomation=true;
 try{
  const s=this.getSession(),lo=this.tickAt(from),hi=this.tickAt(to),windows=this.running?(this.playMode==='song'?this.plan.filter(w=>w.end>lo&&w.start<hi):[{seq:this.currentSequence(),start:0,end:Infinity}]):[];
  for(const win of windows)for(const track of win.seq.tracks){if(!track)continue;const rows=new Map((track.automation||[]).map(a=>[automationKey(a),a]));for(const a of this.effectOverrides?.get(track)?.values()||[])rows.set(automationKey(a),a);
   for(const a of rows.values()){if(a.param==='pitchBend'||a.target==='pad'&&a.param==='pan')continue;for(const monitor of [false,true]){const key=(a.target==='track'?'t':a.target==='instrument'?'i'+a.inst+':':'p'+a.inst+':'+a.pad+':')+this.trackKey(track)+(monitor?':monitor':'');if(monitor&&!this.buses.has(key))continue;const b=this.effectBus(track,a,monitor);if(b)for(const binding of this.effectBindings(b,a.param))this.scheduleEffectBinding(binding,track,a,win,from,to,b.autoEpoch)}}
   for(const voice of this.voices)if(voice.track===track)this.schedulePadPan(voice,from,to,win);
  }
  if(!this.running)for(const [track,rows]of this.effectOverrides||[])for(const a of rows.values()){
   const win={seq:this.contextOf(track)||this.currentSequence(),start:0,end:Infinity};if(a.target==='pad'&&a.param==='pan'){for(const voice of this.voices)if(voice.track===track)this.schedulePadPan(voice,from,to,win);continue}
   for(const monitor of [false,true]){const key=(a.target==='track'?'t':a.target==='instrument'?'i'+a.inst+':':'p'+a.inst+':'+a.pad+':')+this.trackKey(track)+(monitor?':monitor':'');if(monitor&&!this.buses.has(key))continue;const b=this.effectBus(track,a,monitor);if(b)for(const binding of this.effectBindings(b,a.param))this.scheduleEffectBinding(binding,track,a,win,from,to,b.autoEpoch)}
  }
 }finally{this.preparingEffectAutomation=false;for(const [param,state]of this.effectStates||[])if(state.voice&&(!this.voices.has(state.voice)||state.voice.endTime<=this.ctx.currentTime))this.effectStates.delete(param)}
};
SoundEngine.prototype.setEffectOverride=function(track,a,value){this.effectOverrides??=new Map;let rows=this.effectOverrides.get(track);if(!rows){rows=new Map;this.effectOverrides.set(track,rows)}rows.set(automationKey(a),{...a,value});this.updateBuses()};
SoundEngine.prototype.removeEffectOverride=function(track,a){const rows=this.effectOverrides?.get(track);rows?.delete(automationKey(a));if(!rows?.size)this.effectOverrides?.delete(track);this.updateBuses();if(!this.running)for(const voice of this.voices)if(voice.track===track)this.schedulePadPan(voice,this.ctx.currentTime+.0005,this.ctx.currentTime+.06,{seq:this.contextOf(track),start:0,end:Infinity})};
SoundEngine.prototype.resetEffectAutomation=function(){this.effectGeneration=(this.effectGeneration||0)+1;for(const [param,state]of this.effectStates||[]){param.cancelAndHoldAtTime(this.ctx.currentTime);state.until=this.ctx.currentTime}};
SoundEngine.prototype.clearEffectAutomation=function(){this.effectOverrides?.clear();this.effectStates?.clear()};
const playPadBeforeAutomation=SoundEngine.prototype.playPad;
SoundEngine.prototype.playPad=function(...args){const voice=playPadBeforeAutomation.apply(this,args);if(voice?.track&&voice.panParam){const from=voice.time,to=Math.min(voice.endTime,from+.06),tick=this.tickAt(from),win=this.playMode==='song'?this.plan.find(w=>tick>=w.start&&tick<w.end):{seq:this.contextOf(voice.track),start:0,end:Infinity};if(win)this.schedulePadPan(voice,from,to,win)}return voice};
