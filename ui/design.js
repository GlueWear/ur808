// Optional synthesis design. Patches without it retain the original DSP path.
const MOD_SOURCES=['off','velocity','lfo','amp','filter'];
const MOD_TARGETS=['cutoff','pitch','mix','fm','pan','drive'];
const WAVE_NAMES=['AUTO','SINE','TRIANGLE','SAW','SQUARE','PULSE'];
const drumEngine=p=>['kick','snare','hat','clap','tom','perc'].includes(p.engine);
function designObject(x,keys){return !!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k))}
function designNumber(x,min,max){if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)throw Error('Invalid synthesis value');return Math.round(x)}
function normalizeEnvelope(x){if(!designObject(x,['attack','decay','sustain','release']))throw Error('Invalid envelope');return{attack:designNumber(x.attack,0,10000),decay:designNumber(x.decay,0,10000),sustain:designNumber(x.sustain,0,1000),release:designNumber(x.release,0,10000)}}
function normalizeDesign(x){
 if(!designObject(x,['v','amp','filter','oscillators','routes','cutoff','envAmount','filterType','lfoWave'])||x.v!==1||!Array.isArray(x.oscillators)||x.oscillators.length!==2||!Array.isArray(x.routes)||x.routes.length!==4)throw Error('Unsupported synthesis design');
 return{v:1,amp:normalizeEnvelope(x.amp),filter:normalizeEnvelope(x.filter),oscillators:x.oscillators.map(o=>{if(!designObject(o,['wave','tune','detune','level']))throw Error('Invalid oscillator');return{wave:designNumber(o.wave,0,5),tune:designNumber(o.tune,0,48),detune:designNumber(o.detune,0,2000),level:designNumber(o.level,0,1000)}}),routes:x.routes.map(r=>{if(!designObject(r,['source','target','amount'])||!MOD_SOURCES.includes(r.source)||!MOD_TARGETS.includes(r.target))throw Error('Invalid modulation route');return{source:r.source,target:r.target,amount:designNumber(r.amount,0,2000)}}),cutoff:designNumber(x.cutoff,0,1000),envAmount:designNumber(x.envAmount,0,1000),filterType:designNumber(x.filterType,0,3),lfoWave:designNumber(x.lfoWave,0,3)};
}
function legacyDesign(p){
 const e=p.extra,m=p.macro.map(n=>n/1000),drum=drumEngine(p),fm=p.engine==='fm',attack=Math.round(drum?1+(e.attack/1000)**2*40:2+(e.attack/1000)**2*2000),decay=Math.round(drum?(40+m[1]**2*1700)*(.75+e.release/1000*1.4):80+m[1]**2*2200),wave=e.wave||((m[2]<.18)?2:m[2]>.7?4:3),routes=Array.from({length:4},()=>({source:'off',target:'cutoff',amount:1000}));
 if(e.lfoDepth)routes[0]={source:'lfo',target:['cutoff','pitch','pan'][e.lfoTarget||0],amount:Math.round(clamp(1000+e.lfoDepth*(e.lfoTarget===1?.04:e.lfoTarget===2?.75:.4),0,2000))};
 return normalizeDesign({v:1,amp:{attack,decay,sustain:drum?0:Math.round(50+e.sustain*.8),release:drum?60:Math.round(20+(e.release/1000)**2*3000)},filter:{attack:0,decay:Math.min(10000,attack+decay),sustain:0,release:150},oscillators:[{wave:fm?1:wave,tune:24,detune:Math.round(clamp(e.detune+920,0,2000)),level:1000},{wave:fm?1:wave,tune:fm?24:e.oscTune??24,detune:fm||p.engine==='bass'?1000:Math.round(1030+e.detune*.35),level:fm?1000:e.oscMix??350}],routes,cutoff:drum?Math.round(clamp(((1800+m[2]*15000-90)/14500)**(1/2.4)*1000,0,1000)):p.macro[0],envAmount:e.filterEnv,filterType:drum?(p.engine==='hat'?1:p.engine==='clap'?2:0):e.filterType||0,lfoWave:0});
}
function patchDesign(p){return p.design||legacyDesign(p)}
function activateDesign(p){if(!p.design)p.design=legacyDesign(p);return p.design}
function envelopeValue(e,seconds){const a=Math.max(.001,e.attack/1000),d=Math.max(.001,e.decay/1000),s=e.sustain/1000;if(seconds<a)return seconds/a;if(seconds<a+d)return Math.exp(Math.log(Math.max(.0001,s))*(seconds-a)/d);return s}
Object.assign(U808,{MOD_SOURCES,MOD_TARGETS,WAVE_NAMES,normalizeDesign,legacyDesign,patchDesign,activateDesign,envelopeValue});
