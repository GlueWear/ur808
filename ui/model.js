'use strict';
const U808=globalThis.U808={};
const ENGINES=['kick','snare','hat','clap','tom','perc','bass','synth','fm','pad'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,Number(n)||0));
const copy=x=>JSON.parse(JSON.stringify(x));
const DEFAULT_EXTRA={attack:5,release:180,resonance:160,detune:80,noise:0,sustain:650,fmRatio:200,fmIndex:300,filterEnv:400,pan:500,gain:800};
function patch(name,engine,macro,extra={}){return{name,engine,macro:macro.map(n=>Math.round(n*1000)),extra:{...DEFAULT_EXTRA,...extra}}}
const PRESETS=[];
function add(category,engine,rows){for(const [name,macro,extra]of rows)PRESETS.push({id:'factory-'+PRESETS.length,category,...patch(name,engine,macro,extra)})}
add('Drums','kick',[
 ['808 Round',[.24,.63,.18,.15]],['909 Punch',[.4,.38,.61,.34]],['Submarine',[.12,.91,.08,.12]],['Tape Thump',[.28,.47,.3,.62]],['Dry Knock',[.45,.17,.74,.21]],['Acid Kick',[.3,.68,.9,.78]]]);
add('Drums','snare',[
 ['Studio Snap',[.4,.32,.66,.23]],['808 Wire',[.3,.44,.82,.1]],['Dusty Rim',[.67,.13,.25,.5]],['Industrial Snare',[.55,.71,.95,.8]],['Brush Circuit',[.2,.58,.93,.05]],['Gated Chrome',[.6,.24,.54,.65]]]);
add('Drums','hat',[
 ['Closed Circuit',[.66,.09,.73,.1]],['Open Circuit',[.62,.67,.69,.14]],['Silk Hat',[.4,.18,.32,.1]],['909 Metal',[.79,.24,.98,.3]],['Shaker Dust',[.3,.37,.6,.18]],['Long Ride',[.85,.93,.85,.2]]]);
add('Drums','clap',[
 ['Handclap 808',[.45,.33,.7,.12]],['Warehouse Clap',[.37,.76,.6,.32]],['Clipped Hands',[.66,.16,.9,.58]],['Soft Crowd',[.2,.66,.38,.06]]]);
add('Drums','tom',[
 ['Low Tom',[.16,.64,.22,.2]],['Mid Tom',[.4,.49,.3,.15]],['High Tom',[.72,.36,.45,.1]],['Laser Tom',[.55,.8,.9,.46]]]);
add('Percussion','perc',[
 ['FM Cowbell',[.5,.26,.77,.25]],['Glass Drop',[.78,.56,.92,.1]],['Wood Block',[.42,.14,.2,.12]],['Clave',[.69,.1,.38,.22]],['Bongo Voltage',[.27,.38,.49,.15]],['Alien Bell',[.58,.87,.99,.35]],['Click Track',[.91,.04,.3,.05]],['Dub Ping',[.4,.9,.62,.25]]]);
add('Bass','bass',[
 ['Rubber Sub',[.23,.53,.12,.25]],['Acid Ladder',[.6,.3,.76,.66],{resonance:800,filterEnv:870}],['Warm Mono',[.39,.58,.31,.2]],['Square Basement',[.48,.46,.92,.4]],['Reese Motion',[.61,.8,.45,.63],{detune:390}],['Pluck Bass',[.72,.16,.51,.15],{sustain:80}],['Velvet Sine',[.18,.7,.02,.1]],['Overdrive 303',[.78,.4,.8,.92],{resonance:660}]]);
add('Leads','synth',[
 ['Analog Sun',[.67,.58,.31,.2]],['Pulse Runner',[.72,.38,.84,.3]],['Neon Lead',[.91,.46,.48,.38],{detune:220}],['Muted Brass',[.46,.34,.28,.18],{attack:90,filterEnv:850}],['Circuit Pluck',[.83,.16,.44,.25],{sustain:120}],['Soft Triangle',[.43,.6,.08,.09]],['Arcade Square',[.89,.29,.98,.28]],['Octave Saw',[.71,.67,.38,.42],{detune:130}]]);
add('Keys','fm',[
 ['Electric Tines',[.65,.68,.35,.12],{fmRatio:200,fmIndex:320}],['Glass Keys',[.86,.75,.77,.18],{fmRatio:300,fmIndex:540}],['Marimba FM',[.54,.29,.33,.15],{fmRatio:400,sustain:50}],['Dusty Organ',[.5,.55,.16,.24],{sustain:960,release:100}],['Celeste',[.88,.84,.64,.08],{fmRatio:500}],['Digital Clav',[.69,.18,.68,.36],{sustain:80}],['Soft Piano',[.59,.7,.2,.12],{fmRatio:100,fmIndex:120}],['Steel Chime',[.8,.9,.95,.2],{fmRatio:700,fmIndex:680}]]);
add('Pads','pad',[
 ['Cloud Choir',[.48,.83,.27,.14],{attack:580,release:800,detune:280}],['Polar Lights',[.72,.93,.42,.16],{attack:440,release:900,detune:390}],['Warm VHS',[.38,.78,.2,.35],{attack:280,release:700,detune:310}],['Glass Horizon',[.82,.87,.66,.1],{attack:610,release:850}],['Slow Strings',[.65,.88,.37,.24],{attack:700,release:780}],['Night Air',[.36,.94,.12,.08],{attack:800,release:950}]]);
add('FX','perc',[
 ['Space Buoy',[.2,.96,.95,.65]],['Tin Satellite',[.92,.64,.99,.5]],['Spring Hit',[.57,.61,.67,.72]],['Robot Cricket',[.89,.13,.85,.38]]]);
const preset=id=>PRESETS.find(p=>p.id===id)||PRESETS.find(p=>p.name===id)||PRESETS[0];
const DRUM_KEYS=['808 Round','Studio Snap','Closed Circuit','Open Circuit','Handclap 808','Low Tom','Mid Tom','High Tom','FM Cowbell','Glass Drop','Wood Block','Clave','Bongo Voltage','Alien Bell','Click Track','Long Ride'];
function padFrom(p,note=48){const data=copy(p);delete data.id;delete data.category;return{patch:data,note,chord:'single',level:800,mute:false}}
function blankPatterns(){return Array.from({length:4},()=>Array.from({length:16},()=>Array(16).fill(0)))}
function makeLegacySession(bank='hybrid',demo=false){
 const scale=[0,2,3,5,7,8,10,12,14,15,17,19,20,22,24,26];
 const pads=Array.from({length:16},(_,i)=>bank==='drums'?padFrom(preset(DRUM_KEYS[i]),48):bank==='melodic'?padFrom(preset('Electric Tines'),48+scale[i]):i<8?padFrom(preset(DRUM_KEYS[i]),48):padFrom(preset(i<12?'Rubber Sub':'Analog Sun'),(i<12?36:48)+scale[i-8]));
 const s={v:1,title:'Warm start',bpm:112,swing:12,master:760,bank,pads,patterns:blankPatterns(),chain:[0],root:48,scale:'minor'};
 if(demo){for(const i of [0,4,8,12])s.patterns[0][0][i]=105;for(const i of [4,12])s.patterns[0][1][i]=100;for(const i of [0,2,4,6,8,10,12,14])s.patterns[0][2][i]=i%4?65:90;for(const i of [0,7,10])s.patterns[0][8][i]=90;s.patterns[0][10][14]=80;}
 return s;
}
function normalizePatch(x){
 if(!x||!ENGINES.includes(x.engine)||!Array.isArray(x.macro)||x.macro.length!==4)throw Error('Unsupported instrument');
 return{name:Array.from(String(x.name||'Custom sound')).slice(0,40).join(''),engine:x.engine,macro:x.macro.map(n=>Math.round(clamp(n,0,1000))),extra:Object.fromEntries(Object.keys(DEFAULT_EXTRA).map(k=>[k,Math.round(clamp(x.extra?.[k]??DEFAULT_EXTRA[k],0,k==='fmRatio'?800:1000))]))};
}
function normalizeLegacySession(x){
 if(!x||x.v!==1||!Array.isArray(x.pads)||x.pads.length!==16||!Array.isArray(x.patterns)||x.patterns.length!==4)throw Error('Unsupported song');
 const pads=x.pads.map(p=>({patch:normalizePatch(p.patch),note:Math.round(clamp(p.note,12,108)),chord:['single','major','minor','fifth','seventh'].includes(p.chord)?p.chord:'single',level:Math.round(clamp(p.level??800,0,1000)),mute:!!p.mute}));
 const patterns=x.patterns.map(p=>{if(!Array.isArray(p)||p.length!==16)throw Error('Invalid pattern');return p.map(row=>{if(!Array.isArray(row)||row.length!==16)throw Error('Invalid track');return row.map(n=>Math.round(clamp(n,0,127)))})});
 return{v:1,title:String(x.title||'Untitled').slice(0,64),bpm:Math.round(clamp(x.bpm,40,220)),swing:Math.round(clamp(x.swing,0,65)),master:Math.round(clamp(x.master??760,0,1000)),bank:['hybrid','drums','melodic'].includes(x.bank)?x.bank:'hybrid',pads,patterns,chain:Array.isArray(x.chain)&&x.chain.length?x.chain.slice(0,16).map(n=>Math.round(clamp(n,0,3))):[0],root:Math.round(clamp(x.root??48,24,84)),scale:['minor','major','pentatonic'].includes(x.scale)?x.scale:'minor'};
}
function noteName(n){return['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'][n%12]+(Math.floor(n/12)-1)}
Object.assign(U808,{ENGINES,PRESETS,DEFAULT_EXTRA,preset,padFrom,makeLegacySession,normalizePatch,normalizeLegacySession,blankPatterns,noteName,clamp,copy});
