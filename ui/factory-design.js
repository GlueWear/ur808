/* Factory-only voicing. Saved songs/presets carry their complete patch and are
   never upgraded by name: even legacy songs keep their original DSP path. */
const FACTORY_ADDITIONS={
 Drums:[
  ['Pressure Kick','kick',[.2,.7,.28,.29],{transient:820,filterEnv:680,noise:12,gain:800}],
  ['Wireframe Snare','snare',[.67,.43,.87,.22],{transient:920,noise:420,gain:760},{space:65,reverbSize:0}],
  ['Ion Rattle','perc',[.69,.63,.93,.18],{fmRatio:735,fmIndex:810,noise:360,transient:210,gain:740},{echo:95,delayTime:2,feedback:230}]
 ],
 Piano:[
  ['Ivory Bloom','fm',[.68,.85,.31,.045],{fmRatio:100,fmIndex:300,filterEnv:380,release:540},{space:170,reverbSize:2}],
  ['Prepared Circuit','fm',[.57,.48,.72,.1],{fmRatio:257,fmIndex:680,fmFeedback:190,noise:45,release:200},{space:85}],
  ['Felt Harmonics','fm',[.46,.91,.28,.025],{fmRatio:200,fmIndex:230,noise:20,attack:8,release:660},{chorus:95,space:190,reverbSize:3}]
 ],
 'Electric Piano':[
  ['Copper Reed','fm',[.58,.66,.6,.16],{fmRatio:200,fmIndex:480,fmFeedback:220,filterEnv:430},{drive:75,driveType:3,space:95}],
  ['Suitcase Velvet','fm',[.4,.88,.29,.07],{fmRatio:100,fmIndex:310,release:460,lfoDepth:330,lfoTarget:2,lfoRate:400},{chorus:250,space:130}],
  ['Prism Tines','fm',[.86,.76,.7,.04],{fmRatio:300,fmIndex:580,release:520,fmFeedback:65},{echo:135,delayTime:4,feedback:310,space:140}]
 ],
 Organ:[
  ['Drawbar Fifths','synth',[.55,.8,.14,.12],{wave:1,oscTune:43,oscMix:760,sub:420},{chorus:290}],
  ['Reed Console','synth',[.46,.72,.72,.18],{wave:5,oscTune:36,oscMix:290,sub:180,attack:6},{drive:90,driveType:3,chorus:140}],
  ['Night Chapel','synth',[.68,.92,.17,.025],{wave:1,oscTune:36,oscMix:810,sub:570,attack:160,release:470},{space:380,reverbSize:4,chorus:85}]
 ],
 Bass:[
  ['Rail Voltage','bass',[.51,.49,.63,.31],{wave:3,oscTune:12,oscMix:420,sub:560,resonance:430,filterEnv:810,sustain:360},{drive:180,driveType:1}],
  ['Hollow Current','bass',[.31,.77,.83,.12],{wave:4,oscTune:31,oscMix:180,sub:620,filterEnv:190,lfoDepth:180,lfoRate:100},{chorus:65}],
  ['Ferro Sub','fm',[.3,.55,.65,.14],{fmRatio:100,fmIndex:590,sub:680,filterEnv:620,sustain:320,fmFeedback:130},{drive:110,driveType:3}]
 ],
 Strings:[
  ['Rosin Ensemble','pad',[.66,.87,.46,.055],{attack:310,release:710,detune:330,oscMix:770,noise:35,lfoDepth:140},{chorus:320,space:280,reverbSize:3}],
  ['Silver Spiccato','synth',[.78,.24,.42,.07],{wave:3,attack:1,release:130,sustain:0,oscMix:460,detune:160,filterEnv:780},{space:185,reverbSize:1}],
  ['Orbit Cello','pad',[.34,.83,.37,.08],{wave:3,attack:230,release:610,oscMix:190,oscTune:12,sub:240,lfoDepth:160},{chorus:110,space:220}]
 ],
 Brass:[
  ['Titan Horns','synth',[.61,.8,.52,.16],{wave:3,attack:190,filterEnv:870,oscMix:770,detune:210,sub:290},{space:240,reverbSize:3}],
  ['Muted Circuit','synth',[.29,.59,.62,.12],{wave:5,attack:45,filterType:2,resonance:420,filterEnv:380,oscMix:220},{space:120}],
  ['Copper Fanfare','synth',[.83,.57,.49,.2],{attack:65,filterEnv:960,oscTune:36,oscMix:440,release:270},{drive:85,space:170}]
 ],
 Winds:[
  ['Glass Flute','fm',[.76,.82,.19,.025],{fmRatio:200,fmIndex:190,noise:45,attack:120,lfoDepth:110,release:320},{space:240,reverbSize:2}],
  ['Bass Reed','synth',[.31,.77,.79,.095],{wave:4,oscTune:12,oscMix:170,sub:130,attack:85,noise:55,lfoDepth:140},{space:160}],
  ['Air Column','synth',[.51,.91,.13,.025],{wave:2,noise:220,oscMix:65,attack:210,filterEnv:430,release:410},{chorus:80,space:260}]
 ],
 'Guitar & Plucked':[
  ['Carbon Pluck','synth',[.67,.39,.43,.13],{wave:3,oscTune:31,oscMix:260,sub:80,filterEnv:920,sustain:0},{echo:110,delayTime:4,space:130}],
  ['Electric Harmonics','fm',[.82,.74,.56,.07],{fmRatio:400,fmIndex:420,release:400,fmFeedback:110},{chorus:260,echo:90}],
  ['Glass Zither','fm',[.88,.53,.81,.055],{fmRatio:500,fmIndex:690,release:270,fmFeedback:240},{space:230,reverbSize:3}]
 ],
 'Keys & Mallets':[
  ['Bowed Vibra','fm',[.69,.95,.39,.03],{fmRatio:300,fmIndex:330,attack:320,sustain:570,release:650,lfoDepth:230,lfoTarget:2,lfoRate:460},{space:240,chorus:130}],
  ['Ceramic Keys','fm',[.85,.37,.68,.055],{fmRatio:560,fmIndex:520,release:190,noise:25},{space:160,reverbSize:1}],
  ['Copper Kalimba','fm',[.57,.61,.47,.075],{fmRatio:350,fmIndex:380,fmFeedback:160,release:290},{echo:95,delayTime:4,space:180}]
 ],
 Leads:[
  ['Arc Ribbon','synth',[.65,.7,.85,.15],{wave:5,oscTune:24,oscMix:410,detune:140,filterEnv:620,lfoDepth:170,lfoTarget:1,lfoRate:380},{echo:150,delayTime:4,chorus:130}],
  ['Twin Comet','synth',[.84,.59,.46,.19],{wave:3,oscTune:36,oscMix:780,detune:220,filterEnv:490},{echo:180,space:100}],
  ['Glass Siren','fm',[.73,.81,.57,.055],{fmRatio:300,fmIndex:410,attack:75,lfoDepth:170,lfoTarget:1,lfoRate:280,sub:0},{echo:220,delayTime:5,space:180}]
 ],
 Pads:[
  ['Neon Cathedral','pad',[.49,.94,.43,.085],{wave:3,attack:640,release:870,oscTune:31,oscMix:630,detune:310,lfoDepth:330,lfoRate:90},{chorus:310,space:400,reverbSize:4,echo:130}],
  ['Polar Veil','fm',[.8,.93,.38,.025],{fmRatio:275,fmIndex:390,attack:750,release:920,fmFeedback:100,noise:70,sub:0,lfoDepth:240,lfoTarget:2},{space:380,reverbSize:3,chorus:190}],
  ['Tidal Circuit','pad',[.38,.9,.84,.12],{wave:5,attack:480,release:790,oscTune:24,oscMix:810,detune:340,lfoDepth:580,lfoRate:65},{chorus:370,echo:190,feedback:370,space:280}]
 ],
 Bells:[
  ['Orbital Bronze','fm',[.69,.97,.87,.055],{fmRatio:375,fmIndex:870,fmFeedback:280,release:850},{space:320,reverbSize:4,echo:85}],
  ['Ice Filigree','fm',[.92,.7,.58,.02],{fmRatio:700,fmIndex:490,fmFeedback:65,release:580},{echo:190,delayTime:4,feedback:360,space:240}],
  ['Bell Chamber','fm',[.52,.94,.42,.045],{fmRatio:250,fmIndex:370,attack:90,release:830,lfoDepth:90,lfoTarget:2},{space:360,reverbSize:3}]
 ],
 Voices:[
  ['Glass Choir','fm',[.64,.92,.51,.03],{fmRatio:200,fmIndex:450,attack:430,release:760,filterType:2,resonance:320,noise:65,sub:0},{chorus:270,space:330}],
  ['Breath Formant','pad',[.36,.89,.71,.045],{wave:5,noise:270,filterType:2,resonance:590,attack:540,release:780,lfoDepth:230,lfoTarget:0},{space:340,chorus:210}],
  ['Synthetic Vowel','pad',[.49,.86,.84,.07],{wave:4,filterType:2,resonance:660,oscTune:31,oscMix:400,attack:280,lfoDepth:290,lfoRate:130},{chorus:330,echo:120,space:260}]
 ],
 'Textures & FX':[
  ['Deep Beacon','fm',[.33,.97,.61,.09],{fmRatio:150,fmIndex:530,sub:480,attack:410,release:900,lfoDepth:470,lfoTarget:1,lfoRate:65},{echo:330,feedback:490,space:350}],
  ['Ion Wake','synth',[.72,.85,.9,.17],{wave:5,noise:480,filterType:2,resonance:620,lfoDepth:680,lfoRate:180,attack:180,filterEnv:880},{echo:240,space:320,chorus:220}],
  ['Relay Dust','synth',[.41,.58,.57,.14],{wave:4,noise:710,oscTune:25,oscMix:280,lfoDepth:730,lfoRate:540,attack:10,sustain:280,release:470},{crush:220,echo:250,delayTime:2,space:210}]
 ]
};
for(const [family,rows]of Object.entries(FACTORY_ADDITIONS))for(const [n,[name,engine,macro,extra,fx]]of rows.entries()){
 const d=FACTORY_DEFAULTS[family]||{};
 FACTORY_SOUNDS.push({...voicePatch(patch(name,engine,macro,{...d.extra,...extra})),id:family==='Drums'?'drum-'+engine+'-6-0':'program-'+FACTORY_FOLDERS.indexOf(family)+'-'+((FACTORY_RECIPES[family]?.length||0)+n)+'-0',name,family,category:family,mode:d.mode||'poly',root:d.root||48,fx:effects({...d.fx,...fx})});
}
function refineFactoryPatch(p,family=factoryFamily(p)){
 const e=p.extra,m=p.macro.map(n=>n/1000),fm=p.engine==='fm',drum=drumEngine(p),env=(a,d,s,r)=>({attack:Math.round(a),decay:Math.round(d),sustain:Math.round(clamp(s,0,1000)),release:Math.round(r)});
 let amp;
 if(drum)amp=env(1+e.attack*.018,Math.max(p.engine==='clap'?110:45,45+m[1]**2*1750),0,35+e.release*.15);
 else switch(family){
  case'Piano':amp=env(1+e.attack*.16,900+m[1]**2*2400,15+e.sustain*.18,180+e.release*1.2);break;
  case'Electric Piano':amp=env(2+e.attack*.3,850+m[1]**2*2400,40+e.sustain*.32,150+e.release*1.15);break;
  case'Organ':amp=env(4+e.attack*.65,80,1000,45+e.release*.3);break;
  case'Bass':amp=env(2+e.attack*.03,140+m[1]**2*750,90+e.sustain*.85,40+e.release*.35);break;
  case'Strings':amp=/Pizzicato|Spiccato/.test(p.name)?env(2,160+m[1]**2*500,0,90+e.release*.2):env(10+(e.attack/1000)**1.35*1700,450+m[1]*1000,180+e.sustain*.75,200+e.release*.9);break;
  case'Brass':amp=env(8+e.attack*.7,180+m[1]**2*1100,/Stab/.test(p.name)?0:120+e.sustain*.72,80+e.release*.6);break;
  case'Winds':amp=env(8+e.attack*.3,500+m[1]**2*900,100+e.sustain*.83,70+e.release*.75);break;
  case'Guitar & Plucked':amp=env(1+e.attack*.05,180+m[1]**2*1700,e.sustain*.3,40+e.release*.7);break;
  case'Keys & Mallets':amp=env(1+e.attack*.65,160+m[1]**2*1850,e.sustain*.6,50+e.release*.9);break;
  case'Leads':amp=env(3+e.attack*.18,260+m[1]**2*950,130+e.sustain*.78,70+e.release*.75);break;
  case'Pads':amp=env(40+(e.attack/1000)**1.35*2300,900+m[1]**2*1800,140+e.sustain*.75,250+e.release*1.6);break;
  case'Bells':amp=env(1+e.attack*.2,650+m[1]**2*2500,0,180+e.release*1.25);break;
  case'Voices':amp=env(30+e.attack*1.15,850+m[1]**2*1200,280+e.sustain*.65,240+e.release*1.3);break;
  default:amp=env(5+e.attack*1.2,300+m[1]**2*2000,120+e.sustain*.65,180+e.release*1.4);
 }
 const wave=e.wave||(m[2]<.18?2:m[2]>.7?4:3),spread=Math.round(e.detune*.14),routes=[];
 if(!drum){
  routes.push({source:'velocity',target:'cutoff',amount:family==='Bass'?1090:['Piano','Electric Piano','Guitar & Plucked','Keys & Mallets'].includes(family)?1190:1110});
  if(e.lfoDepth)routes.push({source:'lfo',target:['cutoff','pitch','pan'][e.lfoTarget||0],amount:Math.round(1000+e.lfoDepth*(e.lfoTarget===1?.018:e.lfoTarget===2?.65:.25))});
  if(fm)routes.push({source:'velocity',target:'fm',amount:family==='Bells'?1110:1070},{source:'filter',target:'fm',amount:['Piano','Electric Piano','Guitar & Plucked','Keys & Mallets'].includes(family)?1060:1025});
  else if(['Strings','Pads','Voices'].includes(family))routes.push({source:'filter',target:'mix',amount:1120});
 }else routes.push({source:'velocity',target:'drive',amount:1030});
 while(routes.length<4)routes.push({source:'off',target:'cutoff',amount:1000});
 const drumHz=({kick:1600+m[2]*6500,snare:2200+m[2]*9500,hat:2600+m[2]*6000,clap:1100+m[2]*2700,tom:1600+m[2]*6500,perc:1700+m[2]*10000})[p.engine],cutoff=drum?Math.round(clamp(((drumHz-90)/14500)**(1/2.4)*1000,0,1000)):p.macro[0];
 const filter=drum?env(0,Math.max(35,amp.decay*.55),0,35):env(amp.attack*.6,Math.max(100,amp.decay*.6),['Organ','Pads','Strings','Voices'].includes(family)?300:0,Math.min(amp.release,900));
 p.design=normalizeDesign({v:1,amp,filter,oscillators:[{wave:fm?1:wave,tune:24,detune:1000-spread,level:1000},{wave:fm?1:(family==='Strings'&&wave===3?5:wave),tune:fm?24:e.oscTune,detune:1000+spread,level:fm?850:e.oscMix}],routes:routes.slice(0,4),cutoff,envAmount:Math.round(drum?(p.engine==='hat'?30:e.filterEnv*.15):e.filterEnv*.55),filterType:drum?(p.engine==='hat'?1:p.engine==='clap'?2:0):e.filterType,lfoWave:family==='Textures & FX'?1:0});
 return p;
}
// New patches use individual oscillator shapes as well as their family voicing.
for(const p of FACTORY_SOUNDS){
 refineFactoryPatch(p,p.family);
 const fx=effects(p.fx),warm=['Piano','Electric Piano','Guitar & Plucked','Keys & Mallets'].includes(p.family),wide=['Strings','Pads','Voices'].includes(p.family);
 if(warm){fx.space=Math.max(fx.space,75);fx.high=Math.min(fx.high,485)}
 if(wide){fx.chorus=Math.max(fx.chorus,160);fx.space=Math.max(fx.space,180)}
 if(p.family==='Brass'||p.family==='Winds')fx.space=Math.max(fx.space,110);
 if(p.family==='Bass'){fx.low=Math.max(fx.low,525);fx.high=Math.min(fx.high,470)}
 p.fx=fx;
}
for(const [name,wave,level]of [['Prepared Circuit',2,700],['Copper Reed',2,650],['Prism Tines',2,740],['Carbon Pluck',5,260],['Orbit Cello',2,190],['Titan Horns',5,770],['Glass Siren',2,610],['Neon Cathedral',2,630],['Polar Veil',2,560],['Glass Choir',2,680],['Deep Beacon',2,700]]){const p=FACTORY_SOUNDS.find(p=>p.name===name);p.design.oscillators[1].wave=wave;p.design.oscillators[1].level=level}
NEW_KIT_RECIPES.push({id:'kit-orbital-foundry',name:'Orbital Foundry Drum Kit',rows:['Pressure Kick','Wireframe Snare','Electro Closed Hat','Trash Cymbal','Electro Clap','Electro Low Tom','Electro Mid Tom','Electro High Tom','Ion Rattle','Claves Circuit','Conga Pulse','Glass Pings','Zap Tom','Finger Snap','Copper Ride','Rattle Metal'],fx:{drive:95,driveType:3,space:60,reverbSize:0,high:475}});
FACTORY_KITS.push({id:'kit-orbital-foundry',source:'kit-orbital-foundry',name:'Orbital Foundry Drum Kit'});
const loadFactoryRecipe=U808.makeFactorySound;
function designedFactorySound(source){
 const old=FACTORY_KITS.slice(0,KIT_NAMES.length).find(k=>[k.id,k.source,k.name].includes(source));
 if(old){const i=soundFrom(makeInstrument(old.source));i.name=old.name;for(const pad of i.pads){if(pad.patch)refineFactoryPatch(pad.patch)}i.patch=voicePatch(i.pads[0].patch);return i}
 const i=loadFactoryRecipe(source);if(i?.kind==='kit')i.patch=voicePatch(i.pads[0].patch);return i;
}
Object.assign(U808,{refineFactoryPatch,makeFactorySound:designedFactorySound});
