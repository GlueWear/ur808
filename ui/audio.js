class VoiceEngine{
 constructor(context){this.ctx=context||null;this.voices=new Set;this.hats=new Set;this.running=false;this.step=0;this.pattern=0;this.chainIndex=0;this.events=[];this.getSession=null;this.onSchedule=null;this.worker=null;this.master=null;this.maxVoices=40;this.scheduled=[];this.curves=new Map;this.buses=new Map;this.noiseBuffer=null;this.pulseWaves=new Map;}
 unlock(){if(!this.ctx)this.ctx=new(window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});this.buildMaster();if(this.ctx.state!=='running'&&this.ctx.resume)this.ctx.resume().catch(()=>{});return this.ctx}
 buildMaster(){
  if(this.master)return;const c=this.ctx;this.master=c.createGain();
  // Keep the mix linear at normal levels. The old shaper clamped inputs above
  // one to a flat ceiling. Scale into a wider curve before a smooth safety knee.
  const headroom=c.createGain(),safety=c.createWaveShaper(),curve=new Float32Array(16385);headroom.gain.value=1/16;
  for(let i=0;i<curve.length;i++){const x=(i/(curve.length-1)*2-1)*16,a=Math.abs(x);curve[i]=Math.sign(x)*(a<=.7?a:.7+.25*(1-Math.exp(-(a-.7)/.25)))}
  safety.curve=curve;this.analyser=c.createAnalyser();this.analyser.fftSize=256;this.master.connect(headroom).connect(safety).connect(this.analyser).connect(c.destination);this.master.gain.value=.65;this.noise(1);
 }
 dcBlock(){const node=this.ctx.createBiquadFilter();node.type='highpass';node.frequency.value=8;node.Q.value=Math.SQRT1_2;return node}
 offline(){return typeof OfflineAudioContext!=='undefined'&&this.ctx instanceof OfflineAudioContext}
 afterAudio(seconds,fn){if(!this.ctx)return fn();if(this.offline())return;const at=this.ctx.currentTime+seconds;const check=()=>{if(this.ctx.state==='closed'||this.ctx.currentTime>=at-.001)fn();else setTimeout(check,this.ctx.state==='suspended'?1000:Math.max(10,(at-this.ctx.currentTime)*1000))};setTimeout(check,seconds*1000+5)}
 driveCurve(amount){const key=Math.round(clamp(amount,0,1000));if(!this.curves.has(key)){const curve=new Float32Array(512),k=key/1000*35;for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=(1+k)*x/(1+k*Math.abs(x))}this.curves.set(key,curve)}return this.curves.get(key)}
 setVolume(n){if(!this.master||this.volume===n)return;const value=clamp(n,0,1000)/1000*.82;if(this.volume==null)this.master.gain.value=value;else this.master.gain.setTargetAtTime(value,this.ctx.currentTime,.015);this.volume=n}
 noise(seconds){if(this.noiseBuffer)return this.noiseBuffer;const c=this.ctx,b=c.createBuffer(1,c.sampleRate,c.sampleRate),a=b.getChannelData(0);let seed=0x39a6f13;for(let i=0;i<a.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;a[i]=(seed>>>0)/2147483648-1}return this.noiseBuffer=b}
 trigger(pad,time,velocity=.85,duration=null,destination=null,group=0){
  const c=this.ctx;if(!c||!this.master||pad.mute)return null;
  if(pad.patch.design)return this.triggerDesigned(pad,time,velocity,duration,destination,group);
  const t=Math.max(time??c.currentTime,c.currentTime),p=pad.patch,m=p.macro.map(x=>x/1000),e=p.extra,v=clamp(velocity,0,1)*pad.level/1000,drum=['kick','snare','hat','clap','tom','perc'].includes(p.engine);
  const out=c.createGain(),pan=c.createStereoPanner(),filter=c.createBiquadFilter(),drive=c.createWaveShaper(),nodes=[],sources=[];
  filter.type=drum?'lowpass':['lowpass','highpass','bandpass','notch'][e.filterType||0];filter.frequency.value=clamp(100+Math.pow(m[0],2.4)*16500,40,c.sampleRate*.45);filter.Q.value=drum?.5+e.resonance/1000*3:.5+e.resonance/1000*16;
  drive.curve=this.driveCurve(p.macro[3]);
  pan.pan.value=(e.pan/1000-.5)*2;out.connect(filter).connect(drive).connect(pan).connect(destination||this.master);nodes.push(out,filter,drive,pan);
  const level=v*e.gain/1000*(drum?.7:.23),decay=(drum?.04+m[1]**2*1.7:.08+m[1]**2*2.2)*(drum?.75+e.release/1000*1.4:1);
  let end=t+decay+.1,released=false,releaseTimer=null,gateShape=null;
  const env=(at,attack,hold,tail,gain=level)=>{if(drum)attack=Math.max(attack,.001+(e.attack/1000)**2*.04);out.gain.setValueAtTime(.0001,at);out.gain.linearRampToValueAtTime(gain,at+attack);out.gain.exponentialRampToValueAtTime(Math.max(.0001,gain*hold),at+attack+tail)};
  // Preserve the full transient when the sequencer creates a source ahead of its onset.
  const osc=(type,freq,gain=1,at=t,until=end)=>{const o=c.createOscillator(),g=c.createGain();if(type==='pulse'){if(!this.pulseWaves.has(35)){const real=new Float32Array(48),imag=new Float32Array(48);for(let n=1;n<48;n++)imag[n]=2/(n*Math.PI)*Math.sin(n*Math.PI*.35);this.pulseWaves.set(35,c.createPeriodicWave(real,imag))}o.setPeriodicWave(this.pulseWaves.get(35))}else o.type=type;o.detune.value=(e.detune-80)/1000*100;o.frequency.setValueAtTime(freq,at);g.gain.setValueAtTime(gain,at);o.connect(g).connect(out);o.start(at);o.stop(until);sources.push(o);nodes.push(o,g);return o};
  const noise=(at,until,hp=0,gain=1)=>{const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=this.noise(1);n.loop=true;f.type='highpass';f.frequency.value=hp;g.gain.setValueAtTime(gain,at);n.connect(f).connect(g).connect(out);n.start(at);n.stop(until);sources.push(n);nodes.push(n,f,g);return g};
  if(drum){
   if(e.noise>0)noise(t,end,1800,e.noise/1000*.2);if((e.transient||0)>0&&p.engine!=='hat'){const g=noise(t,t+.012,2400,e.transient/1000*.22);g.gain.exponentialRampToValueAtTime(.0001,t+.011)}
   filter.frequency.setValueAtTime(Math.min(c.sampleRate*.45,1800+m[2]*15000),t);if(['snare','perc'].includes(p.engine))filter.frequency.exponentialRampToValueAtTime(Math.min(c.sampleRate*.45,(1800+m[2]*15000)*(.8+e.filterEnv/1000*.5)),t+decay*.5);
   if(p.engine==='kick'||p.engine==='tom'){
    const base=((p.engine==='kick'?30:65)+m[0]*(p.engine==='kick'?65:300))*2**((pad.note-48)/12);const o=osc('sine',base*(1.4+m[2]*5*(.5+e.filterEnv/800)),.96,t,end);o.frequency.exponentialRampToValueAtTime(base,t+.014+m[2]*.08);env(t,.002,.0002,decay);if(m[2]>.3){const g=noise(t,t+.018,800,m[2]*.3);g.gain.exponentialRampToValueAtTime(.0001,t+.017)}
   }else if(p.engine==='snare'){
    noise(t,end,900+m[2]*3000,.45+m[2]*.55);osc('sine',(165+m[0]*90)*2**((pad.note-48)/12),.2,t,end);const o=osc('triangle',(100+m[0]*250)*2**((pad.note-48)/12),.55,t,end);o.frequency.exponentialRampToValueAtTime((90+m[0]*160)*2**((pad.note-48)/12),t+.07);env(t,.001,.0001,decay*.6);
   }else if(p.engine==='hat'){
    for(const h of this.hats)if(h.group===group)h.stop(t+.003);noise(t,end,3500+m[0]*5500,.6);for(const f of [1,1.342,1.781,2.137,2.759,3.311])osc('square',(220+m[0]*350)*f,.055+m[2]*.055,t,end);filter.type='highpass';filter.frequency.setValueAtTime(2500+m[2]*4500,t);filter.frequency.exponentialRampToValueAtTime((2500+m[2]*4500)*(.8+e.filterEnv/1000*.5),t+decay*.5);env(t,.001,.0001,decay*.65);
   }else if(p.engine==='clap'){
    noise(t,end,650+m[0]*1400,.8);filter.type='bandpass';filter.frequency.setValueAtTime(Math.min(c.sampleRate*.45,(1000+m[2]*3000)*(.7+e.filterEnv/1000*.75)),t);filter.Q.value=.4+e.resonance/1000*2;out.gain.setValueAtTime(.0001,t);for(const [dt,g]of [[0,1],[.013,.78],[.027,.65]]){out.gain.setValueAtTime(.0001,t+dt);out.gain.linearRampToValueAtTime(level*g,t+dt+.0003+(e.attack/1000)**2*.004);out.gain.exponentialRampToValueAtTime(.0001,t+dt+.011)}out.gain.setValueAtTime(level*.6,t+.04);out.gain.exponentialRampToValueAtTime(.0001,t+.045+decay*.6);
   }else{
    const base=(90+m[0]**2*2300)*2**((pad.note-48)/12),o=osc('sine',base,.8,t,end),mod=c.createOscillator(),g=c.createGain();mod.frequency.value=base*(1.3+m[2]*3)*Math.max(.25,e.fmRatio/200);g.gain.setValueAtTime(base*m[2]*3*(e.fmIndex/300),t);g.gain.exponentialRampToValueAtTime(.001,t+decay*.7);mod.connect(g).connect(o.frequency);mod.start(t);mod.stop(end);sources.push(mod);nodes.push(mod,g);env(t,.001,.0001,decay);
   }
  }else{
   const intervals={single:[0],major:[0,4,7],minor:[0,3,7],fifth:[0,7],seventh:[0,4,7,10]}[pad.chord]||[0],release=.02+(e.release/1000)**2*3,sustain=.05+e.sustain/1000*.8;
   const gate=duration??300,attack=Math.min(.002+(e.attack/1000)**2*2,gate*.7);end=t+Math.max(gate,attack)+release+.1;const gain=level/Math.sqrt(intervals.length);gateShape={attack:attack*1000,decay:decay*1000,sustain:sustain*1000,release:release*1000,gain};
   out.gain.setValueAtTime(.0001,t);out.gain.linearRampToValueAtTime(gain,t+attack);out.gain.exponentialRampToValueAtTime(Math.max(.0001,gain*sustain),t+attack+decay);
   for(const interval of intervals){
    const hz=440*2**((pad.note+interval-69)/12);
    if(p.engine==='fm'){
     const carrier=osc('sine',hz,.8,t,end),mod=c.createOscillator(),g=c.createGain();mod.frequency.value=hz*Math.max(.5,e.fmRatio/100);g.gain.setValueAtTime(hz*(.1+e.fmIndex/1000*7)*m[2],t);if((e.fmFeedback||0)>0)osc('triangle',hz*2,e.fmFeedback/1000*.3,t,end);g.gain.exponentialRampToValueAtTime(.001,t+Math.min(gate,decay)+.01);mod.connect(g).connect(carrier.frequency);mod.start(t);mod.stop(end);sources.push(mod);nodes.push(mod,g);
    }else{
     const wave=['auto','sine','triangle','sawtooth','square','pulse'][e.wave||0],primary=wave==='auto'?(m[2]<.18?'triangle':m[2]>.7?'square':'sawtooth'):wave;osc(primary,hz,.75,t,end);
     const tune=(e.oscTune??24)-24,o=osc(primary,hz*2**(tune/12),(e.oscMix??350)/1000*.65,t,end);if((e.sub??240)>0)osc('sine',hz/2,e.sub/1000*.5,t,end);o.detune.value=p.engine==='bass'?0:3+e.detune/1000*35;
     if(p.engine==='pad'){const third=osc('triangle',hz,.22,t,end);third.detune.value=-6-e.detune/1000*35;}
    }
   }
   if(e.noise>0)noise(t,end,1800,e.noise/1000*.1);
   const keyFollow=2**((pad.note-48)/12*(e.keyTrack??300)/1000),base=Math.min(c.sampleRate*.42,(90+Math.pow(m[0],2.4)*14500)*keyFollow),peak=Math.min(c.sampleRate*.44,base+e.filterEnv/1000*8000);filter.frequency.setValueAtTime(peak,t);filter.frequency.exponentialRampToValueAtTime(Math.max(40,base),t+attack+decay);
   if((e.lfoDepth||0)>0){const lfo=c.createOscillator(),lg=c.createGain();lfo.ur808Modulator=true;lfo.frequency.value=.05+Math.pow((e.lfoRate??220)/1000,2)*18;const target=e.lfoTarget||0;lg.gain.value=e.lfoDepth/1000*(target===0?Math.min(4500,base*.6):target===1?45:.75);lfo.connect(lg);if(target===0)lg.connect(filter.frequency);else if(target===1){for(const node of nodes)if(node instanceof OscillatorNode)lg.connect(node.detune)}else lg.connect(pan.pan);lfo.start(t);lfo.stop(end);sources.push(lfo);nodes.push(lfo,lg)}
   if(duration!=null){out.gain.cancelScheduledValues(t+gate);out.gain.setTargetAtTime(.0001,t+gate,release/4)}
  }
  const offline=typeof OfflineAudioContext!=='undefined'&&c instanceof OfflineAudioContext;
  const voice={time:t,endTime:end,group,makePitchParam:()=>{const bend=c.createConstantSource();bend.offset.value=0;for(const source of sources)if(source.detune&&!source.ur808Modulator)bend.connect(source.detune);bend.start(Math.max(t,c.currentTime));bend.stop(voice.endTime);sources.push(bend);nodes.push(bend);return bend.offset},outputNode:pan,panParam:pan.pan,panBase:e.pan,release:(at=c.currentTime)=>{if(released||drum)return;released=true;const tail=.02+(e.release/1000)**2*3;voice.endTime=Math.min(voice.endTime,at+tail+.03);out.gain.cancelAndHoldAtTime(at);out.gain.setTargetAtTime(.0001,at,tail/4);for(const s of sources)try{s.stop(at+tail+.03)}catch{};if(releaseTimer)clearTimeout(releaseTimer);if(!offline)releaseTimer=setTimeout(cleanup,Math.max(0,at-c.currentTime)*1000+tail*1000+100)},stop:(at=c.currentTime)=>{released=true;voice.endTime=Math.min(voice.endTime,at+.025);out.gain.cancelScheduledValues(at);out.gain.setTargetAtTime(.0001,at,.003);for(const s of sources)try{s.stop(at+.025)}catch{};this.voices.delete(voice);this.hats.delete(voice);if(releaseTimer)clearTimeout(releaseTimer);if(!offline)releaseTimer=setTimeout(cleanup,Math.max(0,at-c.currentTime)*1000+65)}};
  const cleanup=()=>{for(const n of nodes)try{n.disconnect()}catch{};this.voices.delete(voice);this.hats.delete(voice)};
  voice.retime=off=>{if(released||!gateShape||duration===null)return;const now=c.currentTime;rescheduleHeldEnvelope(out.gain,gateShape,t,off,now,gateShape.gain,true);end=Math.max(now+.01,off+gateShape.release/1000+.1);voice.endTime=end;for(const source of sources)try{source.stop(end)}catch{}clearTimeout(releaseTimer);if(!offline)releaseTimer=setTimeout(cleanup,Math.max(1,(end-now)*1000)+100)};
  this.voices.add(voice);if(p.engine==='hat')this.hats.add(voice);if(this.voices.size>this.maxVoices)this.voices.values().next().value.stop(t);
  if(!offline)releaseTimer=setTimeout(cleanup,Math.max(1,(end-c.currentTime)*1000)+100);
  return voice;
 }
}
