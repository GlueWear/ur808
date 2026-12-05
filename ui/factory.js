/* Factory programs are recipes, never samples or saved user-library entries.
   IDs and names remain stable; every shared song carries the
   complete patch values so a recipient does not need this catalog installed. */
const FACTORY_FOLDERS=['Drums','Piano','Electric Piano','Organ','Bass','Strings','Brass','Winds','Guitar & Plucked','Keys & Mallets','Leads','Pads','Bells','Voices','Textures & FX'];
const FACTORY_KITS=KIT_NAMES.map(name=>({id:'kit-'+name,source:name,name:({'808 Circuit':'UR-808 Drum Kit','909 Club':'909 Club Drum Kit','Dust & Tape':'Dust & Tape Drum Kit','Industrial':'Industrial Drum Kit','FM Percussion':'FM Percussion Kit','Soft Room':'Soft Room Drum Kit'})[name]}));
function factoryFamily(p){
 if(p.category==='FX'||['Dub Current'].includes(p.name))return'Textures & FX';
 if(['kick','snare','hat','clap','tom','perc'].includes(p.engine))return'Drums';
 if(p.engine==='bass')return'Bass';
 if(/Choir/.test(p.name))return'Voices';if(/Strings/.test(p.name))return'Strings';
 if(/Brass/.test(p.name))return'Brass';if(/Piano/.test(p.name))return'Piano';
 if(p.name==='Electric Tines')return'Electric Piano';if(/Organ/.test(p.name))return'Organ';
 if(/Bell|Chime|Celeste/.test(p.name))return'Bells';
 return p.engine==='pad'?'Pads':p.engine==='fm'?'Keys & Mallets':'Leads';
}
FACTORY_SOUNDS.forEach(p=>p.family=factoryFamily(p));
const FACTORY_DEFAULTS={
 Piano:{engine:'fm',extra:{attack:2,release:360,sustain:110,fmRatio:100,fmIndex:190,filterEnv:220,keyTrack:680,sub:0,gain:870},fx:{space:110,reverbSize:1}},
 'Electric Piano':{engine:'fm',extra:{attack:3,release:330,sustain:230,fmRatio:100,fmIndex:370,filterEnv:250,sub:0,gain:850},fx:{chorus:120,space:90}},
 Organ:{engine:'synth',extra:{attack:12,release:95,sustain:950,wave:1,oscMix:650,oscTune:36,sub:330,filterEnv:80,gain:680},fx:{chorus:170}},
 Bass:{engine:'bass',mode:'mono',root:36,extra:{attack:3,release:150,sustain:650,wave:3,sub:580,oscMix:280,filterEnv:480,gain:740}},
 Strings:{engine:'pad',extra:{attack:390,release:560,sustain:800,wave:3,oscMix:660,detune:240,sub:70,filterEnv:220,lfoDepth:90,lfoTarget:1,lfoRate:100,gain:680},fx:{chorus:240,space:230,reverbSize:2}},
 Brass:{engine:'synth',extra:{attack:140,release:240,sustain:740,wave:3,oscMix:530,detune:120,sub:100,filterEnv:780,gain:740},fx:{space:120}},
 Winds:{engine:'synth',extra:{attack:100,release:230,sustain:730,wave:2,oscMix:80,sub:0,filterEnv:250,lfoDepth:100,lfoTarget:1,lfoRate:230,gain:830},fx:{space:150,reverbSize:1}},
 'Guitar & Plucked':{engine:'fm',extra:{attack:1,release:230,sustain:60,fmRatio:100,fmIndex:460,filterEnv:310,sub:0,gain:830},fx:{space:120}},
 'Keys & Mallets':{engine:'fm',extra:{attack:2,release:280,sustain:60,fmRatio:200,fmIndex:450,sub:0,gain:850},fx:{space:140}},
 Leads:{engine:'synth',mode:'mono',extra:{attack:4,release:190,sustain:780,wave:3,oscMix:540,sub:190,filterEnv:440,gain:650},fx:{echo:130}},
 Pads:{engine:'pad',extra:{attack:570,release:760,sustain:780,wave:3,oscMix:650,sub:130,detune:290,filterEnv:230,lfoDepth:190,lfoRate:120,gain:620},fx:{chorus:260,space:330,reverbSize:3}},
 Bells:{engine:'fm',extra:{attack:1,release:550,sustain:40,fmRatio:350,fmIndex:650,sub:0,gain:800},fx:{space:240,reverbSize:2}},
 Voices:{engine:'pad',extra:{attack:370,release:640,sustain:840,wave:5,oscMix:670,oscTune:24,filterType:2,resonance:330,sub:80,lfoDepth:100,lfoTarget:1,gain:710},fx:{chorus:240,space:320,reverbSize:3}},
 'Textures & FX':{engine:'synth',extra:{attack:260,release:690,sustain:710,wave:5,noise:150,sub:90,oscMix:600,lfoDepth:400,gain:580},fx:{echo:230,space:320,reverbSize:3}}
};
/* One browser entry per authored design; legacy articulations resolve on demand. */
const FACTORY_RECIPES={
 Piano:[
  ['Felt Upright',[.43,.75,.22,.04],{fmRatio:100,fmIndex:130,noise:24,release:270}],
  ['Concert Grand',[.72,.89,.36,.05],{fmRatio:100,fmIndex:260,keyTrack:830,release:430}],
  ['Close Studio Piano',[.62,.72,.3,.09],{fmIndex:330,filterEnv:430,release:290}],
  ['Midnight Piano',[.32,.83,.18,.08],{fmIndex:170,attack:24,release:510}],
  ['Hammer Piano',[.81,.61,.55,.15],{fmRatio:200,fmIndex:410,noise:40,filterEnv:620}],
  ['Honky Circuit',[.65,.64,.6,.22],{fmRatio:101,fmIndex:350,fmFeedback:150,noise:50}],
  ['Tape Upright',[.46,.78,.31,.24],{fmRatio:100,fmIndex:280,lfoDepth:45,lfoTarget:1,lfoRate:60},{drive:120,high:390}],
  ['Glass Grand',[.87,.88,.57,.02],{fmRatio:300,fmIndex:260,fmFeedback:70,release:480}]
 ],
 'Electric Piano':[
  ['Suitcase Tines',[.63,.79,.38,.1],{fmRatio:100,fmIndex:420}],
  ['Stage Reed',[.54,.63,.56,.22],{fmRatio:200,fmIndex:310,fmFeedback:150}],
  ['Dyno Sparkle',[.89,.85,.62,.09],{fmRatio:100,fmIndex:670,release:440}],
  ['Mellow Tines',[.39,.83,.24,.06],{fmRatio:100,fmIndex:260,attack:23}],
  ['FM Ballad',[.77,.91,.51,.02],{fmRatio:300,fmIndex:430,fmFeedback:100}],
  ['Reed Bite',[.68,.53,.71,.3],{fmRatio:200,fmIndex:560,noise:35},{drive:160,driveType:3}],
  ['Tremolo EP',[.57,.82,.35,.12],{fmRatio:100,fmIndex:380,lfoDepth:550,lfoTarget:2,lfoRate:350}],
  ['Chorus Stage',[.71,.74,.49,.08],{fmRatio:100,fmIndex:520},{chorus:520,space:130}]
 ],
 Organ:[
  ['Tonewheel Full',[.59,.78,.12,.12],{wave:1,oscTune:43,oscMix:730,sub:430}],
  ['Jazz Drawbars',[.41,.68,.11,.14],{wave:1,oscTune:36,oscMix:540,sub:500}],
  ['Gospel Cabinet',[.7,.86,.42,.3],{wave:2,oscTune:43,oscMix:730,sub:360},{drive:170,chorus:330}],
  ['Combo Red',[.69,.66,.84,.17],{wave:4,oscTune:36,oscMix:350,sub:80}],
  ['Transistor Chapel',[.44,.83,.72,.1],{wave:5,oscTune:31,oscMix:310,sub:140}],
  ['Cathedral Pipes',[.81,.92,.1,.03],{wave:1,oscTune:36,oscMix:850,sub:570,attack:110,release:360},{space:360,reverbSize:4}]
 ],
 Bass:[
  ['Pure Sub',[.16,.79,.04,.04],{wave:1,oscMix:0,sub:850,filterEnv:80}],
  ['Round Finger Bass',[.29,.53,.13,.12],{wave:2,oscMix:140,sub:540,filterEnv:590,sustain:340}],
  ['Picked Circuit',[.64,.27,.46,.24],{wave:3,oscMix:250,sub:360,filterEnv:860,sustain:120}],
  ['Rubber Pulse',[.34,.59,.84,.21],{wave:5,oscMix:320,sub:650,resonance:360}],
  ['Acid Coil',[.61,.4,.82,.47],{wave:3,resonance:790,filterEnv:930,sustain:240},{drive:310,driveType:1}],
  ['Reese Tunnel',[.55,.86,.43,.4],{wave:3,oscMix:900,oscTune:24,sub:430,lfoDepth:240,lfoRate:140}],
  ['FM Slap',[.73,.3,.7,.16],{fmRatio:100,fmIndex:630,sustain:90,filterEnv:700},null,'fm'],
  ['Hollow Square',[.48,.64,.91,.2],{wave:4,oscMix:160,sub:490,filterEnv:220}],
  ['Moog Ladder',[.43,.71,.42,.3],{wave:3,oscMix:680,oscTune:12,sub:500,resonance:520,filterEnv:690}],
  ['Dub Foundation',[.24,.92,.17,.18],{wave:2,oscMix:280,sub:900,release:290,filterEnv:140},{drive:120,echo:110}]
 ],
 Strings:[
  ['Chamber Ensemble',[.57,.84,.4,.06],{attack:350,detune:200,release:570}],
  ['Wide Orchestra',[.72,.9,.49,.08],{attack:450,detune:430,oscMix:840},{chorus:390,space:280}],
  ['Solo Cello',[.35,.77,.36,.11],{attack:220,detune:60,oscMix:130,sub:250,lfoDepth:140}],
  ['Solo Violin',[.79,.75,.43,.06],{attack:260,detune:40,oscMix:170,sub:0,lfoDepth:170}],
  ['Pizzicato Strings',[.64,.23,.36,.08],{attack:1,release:170,sustain:80,filterEnv:660}],
  ['Disco Section',[.84,.64,.5,.19],{attack:130,detune:330,release:270,filterEnv:590}],
  ['String Machine',[.61,.91,.74,.13],{wave:5,attack:300,detune:380,oscMix:820},{chorus:590}],
  ['Muted Chamber',[.31,.87,.31,.06],{wave:2,attack:470,detune:150,filterEnv:80,release:660}]
 ],
 Brass:[
  ['Trumpet Section',[.73,.64,.49,.13],{attack:100,filterEnv:860,oscMix:620}],
  ['Muted Horn',[.35,.69,.34,.1],{wave:2,attack:170,filterEnv:490,oscMix:270}],
  ['Trombone Low',[.44,.76,.4,.17],{attack:210,sub:460,filterEnv:680}],
  ['French Horn',[.39,.86,.31,.08],{wave:2,attack:310,filterEnv:400,sub:180}],
  ['Analog Fanfare',[.87,.63,.57,.23],{wave:3,attack:80,oscMix:800,detune:280,filterEnv:940}],
  ['Brass Stab',[.76,.3,.52,.2],{attack:8,release:170,sustain:100,filterEnv:920}]
 ],
 Winds:[
  ['Bamboo Flute',[.59,.78,.13,.02],{wave:1,noise:80,attack:150,lfoDepth:120}],
  ['Concert Flute',[.77,.84,.1,.02],{wave:1,noise:45,attack:110,lfoDepth:100}],
  ['Velvet Clarinet',[.44,.8,.82,.05],{wave:4,oscMix:0,filterEnv:110,lfoDepth:80}],
  ['Oboe Reed',[.59,.68,.74,.1],{wave:5,oscMix:160,resonance:410,noise:35,attack:140}],
  ['Breathy Sax',[.5,.74,.47,.18],{wave:3,noise:130,resonance:330,attack:190,filterEnv:540}],
  ['Pan Pipe',[.67,.39,.14,.04],{wave:2,noise:115,sustain:140,attack:25,filterEnv:470}]
 ],
 'Guitar & Plucked':[
  ['Nylon Circuit',[.46,.48,.3,.04],{fmRatio:100,fmIndex:270,release:220}],
  ['Steel String',[.81,.61,.62,.08],{fmRatio:300,fmIndex:480,fmFeedback:120}],
  ['Muted Guitar',[.57,.22,.43,.12],{fmRatio:100,fmIndex:430,sustain:30,release:90}],
  ['Electric Clean',[.74,.57,.44,.13],{fmRatio:200,fmIndex:360},{chorus:240}],
  ['Harp Wires',[.79,.88,.36,.03],{fmRatio:100,fmIndex:330,release:470},{space:260,reverbSize:3}],
  ['Koto Voltage',[.88,.52,.76,.09],{fmRatio:400,fmIndex:640,fmFeedback:180}],
  ['Analog Pluck',[.67,.26,.48,.12],{wave:3,oscMix:330,sub:90,filterEnv:890,sustain:60},null,'synth']
 ],
 'Keys & Mallets':[
  ['Rosewood Marimba',[.48,.36,.33,.06],{fmRatio:400,fmIndex:300,release:200}],
  ['Concert Vibraphone',[.8,.82,.43,.04],{fmRatio:300,fmIndex:350,lfoDepth:290,lfoTarget:2,lfoRate:350,release:530}],
  ['Xylo Blocks',[.73,.21,.61,.09],{fmRatio:500,fmIndex:550,release:130}],
  ['Clavinet Wire',[.74,.2,.69,.23],{fmRatio:200,fmIndex:610,filterEnv:740,release:130},{drive:150,driveType:3}],
  ['Kalimba Box',[.67,.46,.59,.07],{fmRatio:350,fmIndex:480,fmFeedback:70}],
  ['Digital Harpsichord',[.85,.38,.73,.14],{fmRatio:200,fmIndex:670,fmFeedback:180,release:180}]
 ],
 Leads:[
  ['Single Saw',[.76,.56,.43,.16],{wave:3,oscMix:0,sub:120}],
  ['Pulse Solo',[.69,.48,.86,.18],{wave:5,oscMix:360,lfoDepth:130,lfoRate:260}],
  ['Octave Flight',[.83,.67,.4,.2],{wave:3,oscTune:36,oscMix:780,sub:100}],
  ['Fifth Signal',[.74,.7,.49,.16],{wave:3,oscTune:31,oscMix:740,sub:130}],
  ['Sine Whistle',[.55,.63,.1,.03],{wave:1,oscMix:0,sub:0,filterEnv:110,lfoDepth:80,lfoTarget:1}],
  ['FM Razor',[.89,.46,.85,.25],{fmRatio:200,fmIndex:800,fmFeedback:210,sub:0},null,'fm'],
  ['Acid Laser',[.7,.3,.82,.36],{wave:4,resonance:750,filterEnv:920,sustain:280},{drive:260,echo:160}],
  ['Port Signal',[.4,.84,.24,.12],{wave:2,oscMix:650,oscTune:24,lfoDepth:200,lfoTarget:1,lfoRate:100}]
 ],
 Pads:[
  ['Warm Blanket',[.34,.86,.38,.1],{wave:3,attack:590,detune:260,filterEnv:120}],
  ['Frozen Air',[.8,.94,.56,.03],{wave:2,attack:680,release:870,noise:65,sub:0}],
  ['Slow Orbit',[.57,.92,.45,.12],{attack:740,lfoDepth:490,lfoRate:80,lfoTarget:0},{echo:210,space:420}],
  ['Tape Landscape',[.39,.85,.32,.26],{attack:440,lfoDepth:160,lfoTarget:1,lfoRate:55,noise:80},{drive:180,high:370,chorus:320}],
  ['Spectral Cloud',[.78,.93,.7,.05],{fmRatio:300,fmIndex:530,fmFeedback:150,attack:620,sub:0},null,'fm'],
  ['Fifth Aurora',[.63,.89,.51,.08],{oscTune:31,oscMix:730,attack:510,lfoDepth:200},{chorus:350,space:400}]
 ],
 Bells:[
  ['Temple Bronze',[.72,.94,.88,.09],{fmRatio:350,fmIndex:830,fmFeedback:230,release:720}],
  ['Ice Celesta',[.91,.72,.51,.02],{fmRatio:500,fmIndex:400,release:480}],
  ['Singing Bowl',[.51,.96,.39,.03],{fmRatio:275,fmIndex:350,attack:65,release:830}],
  ['Clockwork Chimes',[.87,.83,.79,.08],{fmRatio:700,fmIndex:680,fmFeedback:120}]
 ],
 Voices:[
  ['Vowel Ah',[.44,.87,.79,.07],{filterType:2,resonance:480,filterEnv:170,attack:360,oscTune:24}],
  ['Vowel Oh',[.29,.9,.71,.05],{filterType:2,resonance:600,filterEnv:70,attack:430,wave:4}],
  ['Air Choir',[.68,.94,.2,.03],{wave:2,filterType:0,resonance:160,noise:190,attack:670,release:840}],
  ['Vocoder Halo',[.57,.83,.84,.14],{wave:5,filterType:2,resonance:720,oscTune:31,lfoDepth:270,lfoTarget:0}]
 ],
 'Textures & FX':[
  ['Orbital Static',[.66,.88,.91,.28],{wave:5,noise:620,filterType:2,resonance:560,lfoDepth:830,lfoRate:270}],
  ['Radio Drift',[.31,.91,.46,.18],{wave:3,noise:260,lfoDepth:640,lfoTarget:1,lfoRate:70,oscTune:25}],
  ['Metal Swarm',[.83,.76,.95,.22],{fmRatio:735,fmIndex:930,fmFeedback:660,attack:160,sub:0},null,'fm'],
  ['Deep Transmission',[.24,.97,.16,.11],{wave:2,oscTune:12,sub:700,lfoDepth:720,lfoRate:110,filterType:0},{echo:440,feedback:600,space:420}]
 ]
};
const FACTORY_VARIANTS=[
 ['Studio',{},{}],
 ['Soft',{cutoff:-140,color:-70,decay:70,attack:35,filterEnv:-120,fmIndex:-90,gain:-40},{high:420}],
 ['Bright',{cutoff:150,color:90,filterEnv:100,fmIndex:130,transient:100},{high:575}],
 ['Short',{decay:-230,release:-160,sustain:-220,attack:-80,filterEnv:100},{}],
 ['Long',{decay:120,release:190,sustain:130,attack:50,fmIndex:70},{space:180}],
 ['Wide',{cutoff:55,oscMix:160,detune:160,fmRatio:25,fmFeedback:100,lfoDepth:85},{chorus:440}],
 ['Driven',{cutoff:-30,color:130,drive:150,filterEnv:90,fmIndex:170,gain:-90},{drive:310,driveType:3,comp:120}],
 ['Space',{cutoff:-60,decay:80,release:120,lfoDepth:160,lfoRate:-45,fmFeedback:75},{echo:300,space:340,reverbSize:3}]
];
function factoryVariant(base,changes){
 const p=voicePatch(base);for(const [key,delta]of Object.entries(changes)){const macro={cutoff:0,decay:1,color:2,drive:3}[key];if(macro!=null)p.macro[macro]=Math.round(clamp(p.macro[macro]+delta,0,1000));else p.extra[key]=Math.round(clamp(p.extra[key]+delta,0,key==='fmRatio'?800:1000))}if(U808.refineFactoryPatch)U808.refineFactoryPatch(p,base.family);return voicePatch(p);
}
for(const [family,recipes]of Object.entries(FACTORY_RECIPES)){
 const d=FACTORY_DEFAULTS[family];for(const [ri,[name,macro,extra,fx,engine]]of recipes.entries()){
  const base=voicePatch(patch(name,engine||d.engine,macro,{...d.extra,...extra}));
  FACTORY_SOUNDS.push({...base,id:'program-'+FACTORY_FOLDERS.indexOf(family)+'-'+ri+'-0',name,family,category:family,root:d.root||48,mode:d.mode||'poly',fx:effects({...d.fx,...fx})})
 }
}
const FACTORY_DRUMS={
 kick:[['Electro Kick',[.28,.57,.32,.2],{transient:760}],['Break Kick',[.37,.37,.53,.35],{transient:900,noise:80}],['Deep Sine Kick',[.12,.88,.1,.12],{transient:260}],['Hard Floor Kick',[.42,.5,.84,.61],{transient:980}],['Cardboard Kick',[.52,.22,.43,.29],{transient:650,noise:120}],['Dome Kick',[.22,.72,.51,.26],{filterEnv:750,transient:670}]],
 snare:[['Electro Snare',[.49,.39,.78,.25],{transient:890}],['Break Snare',[.57,.33,.66,.44],{noise:470,transient:940}],['Brush Snare',[.27,.63,.95,.1],{noise:680,transient:230}],['Piccolo Snare',[.78,.22,.59,.2],{transient:900}],['Dub Snare',[.39,.7,.82,.22],{noise:600,transient:540}],['Rim Circuit',[.86,.12,.28,.38],{noise:90,transient:960}]],
 hat:[['Electro Closed Hat',[.73,.1,.84,.14],{transient:860}],['Electro Open Hat',[.7,.64,.86,.17],{transient:590}],['Break Hat',[.54,.22,.65,.35],{noise:380,transient:740}],['Dust Shaker',[.37,.37,.49,.12],{noise:560,transient:320}],['Copper Ride',[.84,.86,.92,.21],{transient:650}],['Trash Cymbal',[.91,.92,.99,.48],{noise:520,transient:850}]],
 clap:[['Electro Clap',[.53,.38,.78,.19],{transient:850}],['Break Hands',[.42,.47,.61,.4],{noise:430,transient:660}],['Small Room Clap',[.67,.21,.88,.18],{transient:930}],['Big Room Clap',[.33,.82,.71,.26],{noise:620}],['Finger Snap',[.78,.11,.49,.15],{transient:960}],['Crowd Circuit',[.23,.7,.58,.13],{noise:710,transient:270}]],
 tom:[['Electro Low Tom',[.16,.65,.3,.18],{transient:780}],['Electro Mid Tom',[.4,.5,.38,.19],{transient:720}],['Electro High Tom',[.73,.37,.44,.17],{transient:740}],['Break Tom',[.35,.44,.52,.37],{noise:190,transient:860}],['Zap Tom',[.61,.73,.95,.38],{filterEnv:980,transient:900}],['Frame Tom',[.28,.58,.23,.14],{noise:140,transient:410}]],
 perc:[['Electro Cowbell',[.55,.29,.8,.2],{fmRatio:540,fmIndex:700}],['Break Woodblock',[.47,.15,.34,.3],{fmRatio:320,transient:900}],['Claves Circuit',[.78,.09,.42,.17],{transient:960}],['Conga Pulse',[.32,.41,.57,.14],{fmRatio:190}],['Rattle Metal',[.83,.56,.94,.37],{fmRatio:730,fmIndex:850,noise:280}],['Glass Pings',[.7,.83,.86,.09],{fmRatio:650,fmIndex:600}]]
};
const DRUM_VARIANTS=[['Dry',{}],['Tight',{decay:-120,cutoff:75,transient:120}],['Deep',{cutoff:-110,decay:130,color:-110,transient:-100}],['Driven',{color:140,drive:200,noise:100,transient:80}]];
for(const [engine,recipes]of Object.entries(FACTORY_DRUMS))for(const [ri,[name,macro,extra]]of recipes.entries())FACTORY_SOUNDS.push({...voicePatch(patch(name,engine,macro,{...extra,gain:800})),id:'drum-'+engine+'-'+ri+'-0',name,category:'Drums',family:'Drums',fx:effects()});
// Old IDs and names remain loadable without filling the browser with variants.
function factoryPatch(source){
 const direct=FACTORY_SOUNDS.find(p=>p.id===source||p.name===source);if(direct)return direct;
 const id=/^((?:program-\d+|drum-[a-z]+)-\d+)-([0-7])$/.exec(source),named=/^(.+) · ([^·]+)$/.exec(source);
 const base=id?FACTORY_SOUNDS.find(p=>p.id===id[1]+'-0'):named?FACTORY_SOUNDS.find(p=>p.name===named[1]&&/^(program|drum)-/.test(p.id)):null;if(!base)return null;
 const variants=base.id.startsWith('drum-')?DRUM_VARIANTS:FACTORY_VARIANTS,v=id?+id[2]:variants.findIndex(row=>row[0]===named[2]);if(!variants[v])return null;
 const [label,delta,treatment]=variants[v],fx=base.id.startsWith('drum-')?(v===3?{drive:200,driveType:1}:{}):treatment;return{...base,...factoryVariant(base,delta),name:base.name+' · '+label,fx:effects({...base.fx,...fx})};
}
const NEW_KIT_RECIPES=[
 {id:'kit-electro-transit',name:'Electro Transit Drum Kit',rows:['Electro Kick','Electro Snare','Electro Closed Hat','Electro Open Hat','Electro Clap','Electro Low Tom','Electro Mid Tom','Electro High Tom','Electro Cowbell','Claves Circuit','Conga Pulse','Glass Pings','Zap Tom','Small Room Clap','Copper Ride','Trash Cymbal'],fx:{drive:70}},
 {id:'kit-tape-breaks',name:'Tape Breaks Drum Kit',rows:['Break Kick','Break Snare','Break Hat','Electro Open Hat','Break Hands','Break Tom','Frame Tom','Electro High Tom','Break Woodblock','Dust Shaker','Conga Pulse','Rattle Metal','Rim Circuit','Finger Snap','Copper Ride','Crowd Circuit'],fx:{drive:160,driveType:3,high:420,comp:190}}
];
FACTORY_KITS.push(...NEW_KIT_RECIPES.map(k=>({id:k.id,source:k.id,name:k.name})));
function makeFactorySound(source){
 const kit=NEW_KIT_RECIPES.find(k=>k.id===source||k.name===source);
 if(kit){const i=soundFrom(makeInstrument());i.name=kit.name;i.fx=effects(kit.fx);i.pads.forEach((pad,n)=>{const variant=n>>4,p=factoryPatch(kit.rows[n%16]+' · '+DRUM_VARIANTS[variant][0]);pad.patch=voicePatch(p);pad.fx=effects(p.fx);pad.note=48});return i}
 const p=factoryPatch(source);if(!p)return null;
 const i=soundFrom(makeInstrument('Analog Sun'));i.name=p.name;i.patch=voicePatch(p);i.mode=p.mode||(p.engine==='bass'?'mono':'poly');i.root=p.root||(p.engine==='bass'?36:48);i.fx=effects(p.fx);i.pads.forEach((pad,n)=>{pad.patch=null;pad.note=scaleNote(i.root,i.scale,n)});return i;
}
Object.assign(U808,{FACTORY_FOLDERS,FACTORY_KITS,makeFactorySound});
