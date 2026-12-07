// Designed voices use independent envelopes and oscillators. Legacy voices are
// dispatched through audio.js unchanged, including their original envelopes.
function scheduleDesignEnvelope(param,env,time,gate=null){
 const a=Math.max(.001,env.attack/1000),d=Math.max(.001,env.decay/1000),s=Math.max(.0001,env.sustain/1000);
 param.setValueAtTime(.0001,time);
 if(gate===null||gate>=a)param.linearRampToValueAtTime(1,time+a);
 if(gate===null||gate>=a+d)param.exponentialRampToValueAtTime(s,time+a+d);
 if(gate!==null){const value=Math.max(.0001,envelopeValue(env,gate));if(gate<a)param.linearRampToValueAtTime(value,time+gate);else if(gate<a+d)param.exponentialRampToValueAtTime(value,time+gate);else param.setValueAtTime(s,time+gate);param.exponentialRampToValueAtTime(.0001,time+gate+Math.max(.003,env.release/1000))}
}
// Re-time only the pending gate when a live tempo edit moves a held note's end.
function rescheduleHeldEnvelope(param,env,on,off,now,level=1,target=false){
 const a=Math.max(.001,env.attack/1000),d=Math.max(.001,env.decay/1000),s=Math.max(.0001,env.sustain/1000),gate=Math.max(now,off);
 param.cancelAndHoldAtTime(now);if(on+a>now&&on+a<gate)param.linearRampToValueAtTime(level,on+a);if(on+a+d>now&&on+a+d<gate)param.exponentialRampToValueAtTime(Math.max(.0001,level*s),on+a+d);
 const value=Math.max(.0001,level*envelopeValue(env,gate-on));if(gate<on+a)param.linearRampToValueAtTime(value,gate);else if(gate<on+a+d)param.exponentialRampToValueAtTime(value,gate);else param.setValueAtTime(value,gate);
 if(target)param.setTargetAtTime(.0001,gate,Math.max(.003,env.release/4000));else param.exponentialRampToValueAtTime(.0001,gate+Math.max(.003,env.release/1000));
}
VoiceEngine.prototype.triggerDesigned=function(pad,time,velocity=.85,duration=null,destination=null,group=0){
 const c=this.ctx;if(!c||!this.master||pad.mute)return null;
 const p=pad.patch,e=p.extra,m=p.macro.map(n=>n/1000),design=normalizeDesign(p.design),drum=drumEngine(p),t=Math.max(time??c.currentTime,c.currentTime),gate=drum?Math.max(.04,(design.amp.attack+design.amp.decay)/1000):duration??300,tail=Math.max(design.amp.release,design.filter.release)/1000;
 let end=t+gate+tail+.08,released=false,timer=null,cleaned=false;
 const nodes=[],sources=[],tones=[],fmTargets=[],mixTargets=[],amp=c.createGain(),filter=c.createBiquadFilter(),pre=c.createGain(),drive=c.createWaveShaper(),pan=c.createStereoPanner(),level=c.createGain();nodes.push(amp,filter,pre,drive,pan,level);
 amp.gain.value=0;filter.type=['lowpass','highpass','bandpass','notch'][design.filterType];filter.frequency.value=0;filter.Q.value=.5+e.resonance/1000*(drum?3:16);pre.gain.value=1+m[3]*12;drive.curve=this.driveCurve(30);pan.pan.value=(e.pan/1000-.5)*2;
 const intervals=drum?[0]:({single:[0],major:[0,4,7],minor:[0,3,7],fifth:[0,7],seventh:[0,4,7,10]}[pad.chord]||[0]);level.gain.value=clamp(velocity,0,1)*pad.level/1000*e.gain/1000*(drum?.7:.23)/Math.sqrt(intervals.length);amp.connect(filter).connect(pre).connect(drive).connect(pan).connect(level).connect(destination||this.master);
 const constant=value=>{const s=c.createConstantSource();s.offset.value=value;s.start(t);s.stop(end);sources.push(s);nodes.push(s);return s};
 const envelope=env=>{const s=constant(1),g=c.createGain();nodes.push(g);s.connect(g);scheduleDesignEnvelope(g.gain,env,t,duration===null&&!drum?null:gate);return g};
 const ampSignal=envelope(design.amp),filterSignal=envelope(design.filter);ampSignal.connect(amp.gain);
 const baseHz=(90+(design.cutoff/1000)**2.4*14500)*2**((pad.note-48)/12*(e.keyTrack??300)/1000),maxHz=c.sampleRate*.43,octaves=Math.log2(maxHz/40),cutoffSum=c.createGain(),cutoff=c.createWaveShaper();nodes.push(cutoffSum,cutoff);constant(clamp(Math.log2(Math.max(40,baseHz)/40)/octaves,0,1)).connect(cutoffSum);
 if(!this.designCurves)this.designCurves=new Map;if(!this.designCurves.has(c.sampleRate)){const curve=new Float32Array(2048);for(let n=0;n<curve.length;n++){const x=n/(curve.length-1)*2-1;curve[n]=40*(maxHz/40)**clamp(x,0,1)}this.designCurves.set(c.sampleRate,curve)}cutoff.curve=this.designCurves.get(c.sampleRate);cutoffSum.connect(cutoff).connect(filter.frequency);
 const scale=(source,target,amount)=>{const g=c.createGain();g.gain.value=amount;source.connect(g).connect(target);nodes.push(g);return g};scale(filterSignal,cutoffSum,design.envAmount/1000*4/octaves);
 // Anchor source levels to the note onset so decay ramps cannot run during lookahead.
 const oscillator=(wave,hz,gain=1,detune=1000,target=amp)=>{const o=c.createOscillator(),g=c.createGain();if(wave===5){if(!this.pulseWaves.has(35)){const re=new Float32Array(48),im=new Float32Array(48);for(let n=1;n<48;n++)im[n]=2/(n*Math.PI)*Math.sin(n*Math.PI*.35);this.pulseWaves.set(35,c.createPeriodicWave(re,im))}o.setPeriodicWave(this.pulseWaves.get(35))}else o.type=['sawtooth','sine','triangle','sawtooth','square'][wave]||'sawtooth';o.frequency.setValueAtTime(Math.min(c.sampleRate*.45,hz),t);o.detune.value=(detune-1000)/10;g.gain.setValueAtTime(gain,t);o.connect(g);if(target)g.connect(target);o.start(t);o.stop(end);sources.push(o);nodes.push(o,g);tones.push(o);return{o,g}};
 const noise=(gain=1,hp=0,until=end,target=amp)=>{const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.noise(1);s.loop=true;f.type='highpass';f.frequency.value=Math.min(c.sampleRate*.4,hp);g.gain.setValueAtTime(gain,t);s.connect(f).connect(g).connect(target);s.start(t);s.stop(until);sources.push(s);nodes.push(s,f,g);return g};
 if(drum){
  if(e.noise)noise(e.noise/1000*.2,1800);if(e.transient&&p.engine!=='hat'){const g=noise(e.transient/1000*.22,2400,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.011)}
  const pitch=2**((pad.note-48)/12),body=Math.max(.04,.04+m[1]**2*1.7);
  if(p.engine==='kick'||p.engine==='tom'){const hz=((p.engine==='kick'?30:65)+m[0]*(p.engine==='kick'?65:300))*pitch,{o,g}=oscillator(1,hz*(1.4+m[2]*5*(.5+e.filterEnv/800)),.96);g.gain.exponentialRampToValueAtTime(.0001,t+body);o.frequency.exponentialRampToValueAtTime(hz,t+.014+m[2]*.08);if(m[2]>.3){const g=noise(m[2]*.3,800,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+.017)}}
  else if(p.engine==='snare'){const n=noise(.45+m[2]*.55,900+m[2]*3000),a=oscillator(1,(165+m[0]*90)*pitch,.2),{o,g}=oscillator(2,(100+m[0]*250)*pitch,.55);for(const gain of [n,a.g,g])gain.gain.exponentialRampToValueAtTime(.0001,t+body);o.frequency.exponentialRampToValueAtTime((90+m[0]*160)*pitch,t+.07)}
  else if(p.engine==='hat'){for(const h of this.hats)if(h.group===group)h.stop(t+.003);const n=noise(.6,3500+m[0]*5500);n.gain.exponentialRampToValueAtTime(.0001,t+body);for(const f of [1,1.342,1.781,2.137,2.759,3.311]){const a=oscillator(4,(220+m[0]*350)*f,.055+m[2]*.055);a.g.gain.exponentialRampToValueAtTime(.0001,t+body)}}
  else if(p.engine==='clap'){const g=noise(.8,(650+m[0]*1400)*(.5+m[2]));g.gain.setValueAtTime(.0001,t);for(const [dt,v]of [[0,1],[.013,.78],[.027,.65]]){g.gain.setValueAtTime(.0001,t+dt);g.gain.linearRampToValueAtTime(v,t+dt+.001);g.gain.exponentialRampToValueAtTime(.0001,t+dt+.011)}g.gain.setValueAtTime(.6,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.045+body*.6)}
  else{const hz=(90+m[0]**2*2300)*pitch,{o}=oscillator(1,hz,.8),mod=oscillator(1,hz*(1.3+m[2]*3)*Math.max(.25,e.fmRatio/200),1,1000,null);mod.g.disconnect();mod.g.connect(o.frequency);mod.g.gain.setValueAtTime(hz*m[2]*3*(e.fmIndex/300),t);mod.g.gain.exponentialRampToValueAtTime(.001,t+body*.7);fmTargets.push({param:mod.g.gain,scale:hz*7});if(e.fmFeedback)oscillator(2,hz*2,e.fmFeedback/1000*.3)}
 }else for(const interval of intervals){
  const hz=440*2**((pad.note+interval-69)/12),[a,b]=design.oscillators;
  if(p.engine==='fm'){
   const carrier=oscillator(a.wave,hz*2**((a.tune-24)/12),a.level/1000*.8,a.detune),mod=oscillator(b.wave,hz*Math.max(.5,e.fmRatio/100)*2**((b.tune-24)/12),b.level/1000,b.detune,null),depth=c.createGain();nodes.push(depth);mod.g.disconnect();mod.g.connect(depth).connect(carrier.o.frequency);depth.gain.setValueAtTime(hz*(.1+e.fmIndex/1000*7)*m[2],t);depth.gain.exponentialRampToValueAtTime(.001,t+Math.max(.02,design.amp.decay/1000));mixTargets.push({param:mod.g.gain,base:b.level/1000,scale:1});fmTargets.push({param:depth.gain,scale:hz*7});if(e.fmFeedback)oscillator(2,hz*2,e.fmFeedback/1000*.3);if(e.sub)oscillator(1,hz/2,e.sub/1000*.5);
  }else{oscillator(a.wave,hz*2**((a.tune-24)/12),a.level/1000*.75,a.detune);const second=oscillator(b.wave,hz*2**((b.tune-24)/12),b.level/1000*.65,b.detune);mixTargets.push({param:second.g.gain,base:b.level/1000*.65,scale:.65});if(e.sub)oscillator(1,hz/2,e.sub/1000*.5);}
 }
 if(!drum&&e.noise)noise(e.noise/1000*.1,1800);
 let lfo=null,velocitySignal=null;
 for(const route of design.routes){if(route.source==='off'||route.amount===1000)continue;let source;
  if(route.source==='amp')source=ampSignal;else if(route.source==='filter')source=filterSignal;else if(route.source==='velocity')source=velocitySignal||(velocitySignal=constant(clamp(velocity,0,1)));else{if(!lfo){lfo=c.createOscillator();lfo.type=['sine','triangle','square','sawtooth'][design.lfoWave];lfo.frequency.value=.05+(e.lfoRate/1000)**2*18;lfo.start(t);lfo.stop(end);sources.push(lfo);nodes.push(lfo)}source=lfo}
  const amount=(route.amount-1000)/1000;
  if(route.target==='cutoff')scale(source,cutoffSum,amount*4/octaves);else if(route.target==='pitch')for(const o of tones)scale(source,o.detune,amount*1200);else if(route.target==='mix')for(const m of mixTargets)scale(source,m.param,amount*m.scale);else if(route.target==='fm')for(const f of fmTargets)scale(source,f.param,amount*f.scale);else if(route.target==='pan')scale(source,pan.pan,amount);else if(route.target==='drive')scale(source,pre.gain,amount*8);
 }
 const offline=typeof OfflineAudioContext!=='undefined'&&c instanceof OfflineAudioContext;
 const cleanup=()=>{if(cleaned)return;cleaned=true;for(const n of nodes)try{n.disconnect()}catch{}this.voices.delete(voice);this.hats.delete(voice)};
 const stopSources=at=>{for(const s of sources)try{s.stop(at)}catch{}};
 const voice={time:t,endTime:end,group,makePitchParam:()=>{const bend=constant(0);for(const source of sources)if(source.detune&&source!==lfo)bend.connect(source.detune);return bend.offset},outputNode:level,panParam:pan.pan,panBase:e.pan,release:(at=c.currentTime)=>{if(released||drum)return;released=true;for(const [param,env]of [[ampSignal.gain,design.amp],[filterSignal.gain,design.filter]]){param.cancelAndHoldAtTime(at);param.exponentialRampToValueAtTime(.0001,at+Math.max(.003,env.release/1000))}voice.endTime=Math.min(voice.endTime,at+tail+.08);stopSources(voice.endTime);clearTimeout(timer);if(!offline)timer=setTimeout(cleanup,Math.max(0,voice.endTime-c.currentTime)*1000+100)},stop:(at=c.currentTime)=>{released=true;voice.endTime=Math.min(voice.endTime,at+.025);level.gain.cancelScheduledValues(at);level.gain.setTargetAtTime(.0001,at,.003);stopSources(at+.025);this.voices.delete(voice);this.hats.delete(voice);clearTimeout(timer);if(!offline)timer=setTimeout(cleanup,Math.max(0,at-c.currentTime)*1000+70)}};
 voice.retime=off=>{if(released||drum||duration===null)return;const now=c.currentTime;for(const [param,env]of [[ampSignal.gain,design.amp],[filterSignal.gain,design.filter]])rescheduleHeldEnvelope(param,env,t,off,now);end=Math.max(now+.01,off+tail+.08);voice.endTime=end;stopSources(end);clearTimeout(timer);if(!offline)timer=setTimeout(cleanup,Math.max(1,(end-now)*1000)+100)};
 this.voices.add(voice);if(p.engine==='hat')this.hats.add(voice);if(this.voices.size>this.maxVoices)this.voices.values().next().value.stop(t);if(!offline)timer=setTimeout(cleanup,Math.max(1,(end-c.currentTime)*1000)+100);return voice;
};
