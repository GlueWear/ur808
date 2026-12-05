// v2: one instrument owns 64 pad assignments and one independent note loop.
const PPQ=960,CHORDS=['single','major','minor','fifth','seventh'];
const SCALES={minor:[0,2,3,5,7,8,10],major:[0,2,4,5,7,9,11],pentatonic:[0,3,5,7,10],chromatic:[0,1,2,3,4,5,6,7,8,9,10,11]};
const QUANTIZE=[0,960,480,240,120,640,320,160,60],Q_NAMES=['FREE','1/4','1/8','1/16','1/32','1/4T','1/8T','1/16T','1/64'];
const KIT_NAMES=['808 Circuit','909 Club','Dust & Tape','Industrial','FM Percussion','Soft Room'];
const textLimit=(s,n)=>Array.from(String(s||'')).slice(0,n).join('');
const fxDefaults=()=>({drive:0,tone:1000,echo:0,space:0});
function normalizeFx(x){return Object.fromEntries(Object.keys(fxDefaults()).map(k=>[k,Math.round(clamp(x?.[k]??fxDefaults()[k],0,1000))]))}
const ticksPerBar=s=>s.meter.beats*PPQ*4/s.meter.unit;
const loopTicks=(s,i)=>ticksPerBar(s)*i.bars;
function scaleNote(root,scale,index){const a=SCALES[scale]||SCALES.minor;return Math.round(clamp(root+a[index%a.length]+12*Math.floor(index/a.length),12,127))}
function makeInstrument(source='808 Circuit',bars=4){
 const kit=KIT_NAMES.includes(source),base=kit?preset('808 Round'):preset(source),root=base.engine==='bass'?36:48;
 const i={name:kit?source:base.name,kind:kit?'kit':'melodic',patch:normalizePatch(base),root,scale:'chromatic',level:850,pan:500,mute:false,solo:false,fx:fxDefaults(),bars,quantize:240,swing:50,pads:[],events:[]};
 const kitRows=[DRUM_KEYS,['909 Punch','Gated Chrome','909 Metal','Long Ride','Warehouse Clap','Low Tom','Mid Tom','High Tom','FM Cowbell','Glass Drop','Wood Block','Clave','Bongo Voltage','Alien Bell','Click Track','Open Circuit'],['Tape Thump','Dusty Rim','Shaker Dust','Silk Hat','Soft Crowd','Low Tom','Mid Tom','High Tom','Wood Block','Clave','Bongo Voltage','Dub Ping','Spring Hit','Soft Triangle','Click Track','Long Ride'],['Acid Kick','Industrial Snare','909 Metal','Long Ride','Clipped Hands','Laser Tom','High Tom','Mid Tom','Alien Bell','Tin Satellite','Space Buoy','Robot Cricket','Glass Drop','FM Cowbell','Click Track','Dub Ping'],['FM Cowbell','Glass Drop','Wood Block','Clave','Bongo Voltage','Alien Bell','Click Track','Dub Ping','Space Buoy','Tin Satellite','Spring Hit','Robot Cricket','Low Tom','Mid Tom','High Tom','Laser Tom'],['Submarine','Brush Circuit','Silk Hat','Shaker Dust','Soft Crowd','Low Tom','Mid Tom','High Tom','Wood Block','Glass Drop','Bongo Voltage','Clave','Dub Ping','Electric Tines','Click Track','Open Circuit']];
 const row=kitRows[Math.max(0,KIT_NAMES.indexOf(source))];
 i.pads=Array.from({length:64},(_,n)=>{let p=null;if(kit){p=normalizePatch(preset(row[n%16]));if(n>=16){p.macro[0]=Math.round(clamp(p.macro[0]+(Math.floor(n/16)-1)*90,0,1000));p.macro[1]=Math.round(clamp(p.macro[1]+(Math.floor(n/16)-1)*80,0,1000))}}return{patch:p,note:kit?48:scaleNote(root,i.scale,n),chord:'single',level:850,mute:false,fx:null}});
 return i;
}
function makeSession(bank='hybrid',demo=false){
 const s={v:2,title:demo?'Warm start':'Untitled',bpm:112,master:760,bars:4,meter:{beats:4,unit:4},countIn:1,click:'rec',instruments:Array(16).fill(null)};
 s.instruments[0]=makeInstrument('808 Circuit');s.instruments[1]=makeInstrument('Rubber Sub');s.instruments[2]=makeInstrument('Electric Tines');
 if(demo){let id=0;const event=(i,p,t,len=20,v=100)=>s.instruments[i].events.push({id:'demo-'+id++,pad:p,note:s.instruments[i].pads[p].note,tick:t*PPQ/96,len:len*PPQ/96,velocity:v});for(let bar=0;bar<4;bar++){const t=bar*384;for(const n of [0,96,192,288])event(0,0,t+n,16,105);for(const n of [96,288])event(0,1,t+n,16,100);for(let n=0;n<16;n+=2)event(0,2,t+n*24,10,n%4?65:90);for(const [p,n,l]of [[0,0,65],[4,168,36],[2,240,54],[6,336,30]])event(1,p,t+n,l,90)}s.instruments[0].bars=2;s.instruments[0].events=s.instruments[0].events.filter(e=>e.tick<768*PPQ/96)}
 return s;
}
function normalizeInstrument(x){
 if(x==null)return null;if(!Array.isArray(x.pads)||x.pads.length!==64||!Array.isArray(x.events)||x.events.length>1024)throw Error('Invalid instrument');
 const i={name:textLimit(x.name||'Instrument',40),kind:x.kind==='kit'?'kit':'melodic',patch:normalizePatch(x.patch),root:Math.round(clamp(x.root,12,72)),scale:Object.hasOwn(SCALES,x.scale)?x.scale:'chromatic',level:Math.round(clamp(x.level??850,0,1000)),pan:Math.round(clamp(x.pan??500,0,1000)),mute:!!x.mute,solo:!!x.solo,fx:normalizeFx(x.fx),bars:Math.round(clamp(x.bars,1,32)),quantize:QUANTIZE.includes(x.quantize)?x.quantize:240,swing:Math.round(clamp(x.swing??50,50,75)),pads:[],events:[]};
 i.pads=x.pads.map(p=>({patch:p.patch?normalizePatch(p.patch):null,note:Math.round(clamp(p.note,12,127)),chord:CHORDS.includes(p.chord)?p.chord:'single',level:Math.round(clamp(p.level??850,0,1000)),mute:!!p.mute,fx:p.fx?normalizeFx(p.fx):null}));
 const ids=new Set;i.events=x.events.map((e,n)=>{const id=/^[a-zA-Z0-9_-]{1,64}$/.test(e.id)&&!ids.has(e.id)?e.id:'event-'+n;ids.add(id);return{id,pad:Math.round(clamp(e.pad,0,63)),note:Math.round(clamp(e.note,12,127)),tick:Math.round(clamp(e.tick,0,368639)),len:Math.round(clamp(e.len,1,737280)),velocity:Math.round(clamp(e.velocity,1,127))}}).sort((a,b)=>a.tick-b.tick);return i;
}
function migrateSession(x){
 const old=normalizeLegacySession(x),s=makeSession();s.title=old.title;s.bpm=old.bpm;s.master=old.master;s.instruments.fill(null);const i=makeInstrument('808 Circuit');i.name='Imported pads';i.pads=Array.from({length:64},(_,n)=>n<16?{...copy(old.pads[n]),fx:null}:{patch:null,note:48,chord:'single',level:850,mute:false,fx:null});
 const order=[...old.chain];for(let p=0;p<4;p++)if(!order.includes(p)&&old.patterns[p].some(row=>row.some(Boolean)))order.push(p);i.bars=Math.max(1,order.length);i.swing=Math.round(50+old.swing*.33);let id=0;order.forEach((p,bar)=>old.patterns[p].forEach((row,pad)=>row.forEach((v,step)=>{if(v)i.events.push({id:'import-'+id++,pad,note:i.pads[pad].note,tick:(bar*384+step*24)*PPQ/96,len:20*PPQ/96,velocity:v})})));s.bars=i.bars;s.instruments[0]=i;return s;
}
function normalizeSession(x){
 if(x?.v===1)return migrateSession(x);
 if(!x||x.v!==2||!Array.isArray(x.instruments)||x.instruments.length!==16)throw Error('Unsupported song');
 const meter={beats:Math.round(clamp(x.meter?.beats??4,1,12)),unit:[4,8].includes(x.meter?.unit)?x.meter.unit:4};
 const s={v:2,title:textLimit(x.title||'Untitled',64),bpm:Math.round(clamp(x.bpm,40,220)),master:Math.round(clamp(x.master??760,0,1000)),bars:Math.round(clamp(x.bars??4,1,32)),meter,countIn:x.countIn?1:0,click:['off','rec','on'].includes(x.click)?x.click:'rec',instruments:x.instruments.map(normalizeInstrument)};
 let count=0;for(const i of s.instruments)if(i){const max=loopTicks(s,i);i.events=i.events.map(e=>({...e,tick:e.tick%max,len:Math.min(e.len,max*2)}));count+=i.events.length}if(count>8192||JSON.stringify(s).length>1000000)throw Error('Song is too large');return s;
}
function resolvedPad(i,pad,note){const p=i.pads[pad];return{...p,patch:p.patch||i.patch,note:note??p.note}}
// Retire the old auto-seeded working loop only when its complete note recipe is
// untouched. Named saves and any changed/recorded notes remain user material.
function workingSession(x,songId=null){
 const data=normalizeSession(x);let cleaned=false;
 if(!songId&&data.title==='Warm start'){
  const recipe=s=>JSON.stringify(normalizeSession(s).instruments.map(i=>i?.events||[]));
  const notes=recipe(data),defaults=[makeSession('hybrid',true),makeLegacySession('hybrid',true)].map(s=>recipe(normalizeSession(s)));
  if(defaults.includes(notes)){for(const i of data.instruments)if(i)i.events=[];data.title='Untitled';cleaned=true}
 }
 return{data,cleaned};
}
function quantizedTick(s,i,tick){const loop=loopTicks(s,i),q=i.quantize;return((q?Math.round(tick/q)*q:Math.round(tick))%loop+loop)%loop}
function swingTick(tick,i){const grid=i.quantize||240,pair=grid*2,phase=((tick%pair)+pair)%pair,split=pair*i.swing/100;return tick-phase+(phase<grid?phase/grid*split:split+(phase-grid)/grid*(pair-split))}
Object.assign(U808,{PPQ,SCALES,CHORDS,QUANTIZE,Q_NAMES,KIT_NAMES,fxDefaults,normalizeFx,ticksPerBar,loopTicks,scaleNote,makeInstrument,makeSession,normalizeInstrument,normalizeSession,workingSession,migrateSession,resolvedPad,quantizedTick,swingTick});
