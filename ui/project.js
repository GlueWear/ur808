// v4: independent synthesis designs and optional track-volume curves; sounds are shared resources.
const SOUND_EXTRA={...DEFAULT_EXTRA,wave:0,oscMix:350,oscTune:24,sub:240,lfoRate:220,lfoDepth:0,lfoTarget:0,filterType:0,keyTrack:300,transient:450,fmFeedback:0};
const FX3={drive:0,tone:1000,echo:0,space:0,driveType:0,crush:0,chorus:0,delayTime:3,feedback:420,reverbSize:2,low:500,high:500,comp:0};
// Plug-in executables and audio assets never enter project JSON. A WAM recipe
// carries a public source, entry digest, compact state and parameter values.
const WAM_STATE_LIMIT=32768,WAM_CHAIN_LIMIT=4;
function wamState(x){
 let nodes=0;const walk=(v,depth=0)=>{if(++nodes>4096||depth>12)throw Error('Plug-in state is too complex to save.');if(v===null||typeof v==='boolean')return v;if(typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12)return v;if(typeof v==='string'&&v.length<=4096&&!/^(data:|blob:|file:)/i.test(v))return v;if(Array.isArray(v)&&v.length<=1024)return v.map(a=>walk(a,depth+1));if(v&&Object.prototype.toString.call(v)==='[object Object]'){const out={};for(const [k,a]of Object.entries(v)){if(k.length>128||['__proto__','prototype','constructor'].includes(k))throw Error('Invalid plug-in state key.');out[k]=walk(a,depth+1)}return out}throw Error('This plug-in needs external asset storage before its sound can be saved.');};
 const state=walk(x);if(unescape(encodeURIComponent(JSON.stringify(state))).length>WAM_STATE_LIMIT)throw Error('Plug-in state exceeds 32 KiB. Audio assets must stay outside Urbit.');return state;
}
function wamRecipe(x){
 const keys=['v','uid','id','name','version','url','hash','kind','state','params','bypass'];
 if(!designObject(x,keys)||x.v!==1||typeof x.uid!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(x.uid)||typeof x.id!=='string'||!x.id||x.id.length>128||typeof x.name!=='string'||!x.name||x.name.length>80||typeof x.version!=='string'||!x.version||x.version.length>40||typeof x.url!=='string'||x.url.length>2048||!/^https:\/\/[^/\s?#@]+(?:[/?][^\s#]*)?$/i.test(x.url)||typeof x.hash!=='string'||!/^[0-9a-f]{64}$/.test(x.hash)||!['instrument','effect'].includes(x.kind)||typeof x.bypass!=='boolean'||!x.params||Array.isArray(x.params)||Object.prototype.toString.call(x.params)!=='[object Object]'||Object.keys(x.params).length>256)throw Error('Invalid WAM plug-in recipe.');
 const params={};for(const [k,v]of Object.entries(x.params)){if(!k||k.length>128||['__proto__','prototype','constructor'].includes(k)||!Number.isFinite(v)||Math.abs(v)>1e9)throw Error('Invalid WAM parameter.');params[k]=v}return{v:1,uid:x.uid,id:x.id,name:x.name,version:x.version,url:x.url,hash:x.hash,kind:x.kind,state:wamState(x.state),params,bypass:x.bypass};
}
function wamChain(rows){if(!Array.isArray(rows)||rows.length>WAM_CHAIN_LIMIT)throw Error('An effects chain holds four WAMs.');const seen=new Set;return rows.map(x=>{const p=wamRecipe(x);if(p.kind!=='effect'||seen.has(p.uid))throw Error('Invalid WAM effects chain.');seen.add(p.uid);return p})}
function wamParameter(param){if(typeof param!=='string'||param.length>512||!param.startsWith('wam:'))return null;const at=param.indexOf(':',4);if(at<5)return null;const uid=param.slice(4,at),id=param.slice(at+1);return/^[a-zA-Z0-9_-]{1,64}$/.test(uid)&&id&&id.length<=128?{uid,id}:null}
function wamForLane(a,sounds,track=null){const p=wamParameter(a.param);if(!p)return null;const i=sounds[a.inst],list=a.target==='track'?track?.plugins||[]:a.target==='instrument'?[i?.wam,...i?.plugins||[]]:[];return list.find(x=>x?.uid===p.uid&&Object.hasOwn(x.params,p.id))||null}
const DELAYS=[.125,.25,1/3,.5,.75,1,1.5,2],DELAY_NAMES=['1/32','1/16','1/8T','1/8','1/8D','1/4','1/4D','1/2'];
let projectSerial=0;
const projectId=prefix=>prefix+'-'+Date.now().toString(36)+'-'+(++projectSerial).toString(36)+'-'+Math.random().toString(36).slice(2,7);
const percent=v=>Math.round(v/10)+'%';
const VOLUME_POINT_LIMIT=1024;
const AUTO_PARAMS=['tone','drive','pan','echo','space','pitchBend'],AUTO_LABELS={tone:'CUTOFF',drive:'DRIVE',pan:'PAN',echo:'ECHO',space:'REVERB',pitchBend:'PITCH BEND'},AUTO_LANE_LIMIT=64;
const BEND_CENTER=8192,BEND_MAX=16383,TEMPO_TICK_LIMIT=38000000000;
const automationMaximum=a=>a?.param==='pitchBend'?BEND_MAX:1000;
const bendSemitones=(value,range=2)=>(value-BEND_CENTER)/(value<BEND_CENTER?8192:8191)*range;
function automationKey(a){return[a.target,a.inst??'-',a.pad??'-',a.param].join(':')}
function normalizeAutomation(rows,limit,sounds){
 if(!Array.isArray(rows)||rows.length>AUTO_LANE_LIMIT)throw Error('Invalid automation lanes');const keys=new Set;
 return rows.map(a=>{if(!a||Array.isArray(a)||Object.keys(a).length!==7||!['target','inst','pad','param','base','points','v'].every(k=>Object.hasOwn(a,k))||a.v!==1||!['track','instrument','pad'].includes(a.target)||!(AUTO_PARAMS.includes(a.param)||wamParameter(a.param))||!Number.isInteger(a.base)||a.base<0||a.base>automationMaximum(a)||a.param==='pitchBend'&&a.target!=='track')throw Error('Invalid automation lane');
  if(a.target==='track'){if(a.inst!==null||a.pad!==null)throw Error('Invalid track automation target')}
  else if(!Number.isInteger(a.inst)||a.inst<0||a.inst>63||!sounds[a.inst]||(a.target==='pad'?!Number.isInteger(a.pad)||a.pad<0||a.pad>63:a.pad!==null))throw Error('Invalid instrument automation target');
  const key=automationKey(a);if(keys.has(key)||!a.points?.length)throw Error('Duplicate or empty automation lane');keys.add(key);return{v:1,target:a.target,inst:a.inst,pad:a.pad,param:a.param,base:a.base,points:normalizeVolume(a.points,limit,automationMaximum(a))};
 });
}
function trimTrackAutomation(t,limit){for(const a of t.automation||[]){const row={volume:a.points};trimTrackVolume(row,limit);a.points=row.volume}}
function automationLane(t,a){const key=automationKey(a);return t?.automation?.find(row=>automationKey(row)===key)}
function writeAutomation(t,a,start,end,limit){
 const current=automationLane(t,a),lane=current?{...current}:{v:1,target:a.target,inst:a.inst,pad:a.pad,param:a.param,base:a.base,points:[{tick:0,value:a.base},{tick:limit,value:a.base}]};lane.points=paintVolume(lane.points,start,end,limit,automationMaximum(a));
 const next=(t.automation||[]).slice(),index=next.findIndex(row=>automationKey(row)===automationKey(a));if(index>=0)next[index]=lane;else{if(next.length>=AUTO_LANE_LIMIT)throw Error('This track has too many automation lanes');next.push(lane)}return next;
}
function volumeAt(points,tick){
 if(!points?.length)return 1000;if(tick<=points[0].tick)return points[0].value;
 let lo=0,hi=points.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(points[mid].tick<=tick)lo=mid;else hi=mid-1}
 const a=points[lo],b=points[lo+1];return b?a.value+(b.value-a.value)*(tick-a.tick)/(b.tick-a.tick):a.value;
}
function normalizeVolume(points,limit,maximum=1000,minimum=0){
 if(!Array.isArray(points)||points.length>VOLUME_POINT_LIMIT)throw Error('Invalid track volume curve');let last=-1;
 return points.map(p=>{if(!p||Array.isArray(p)||Object.keys(p).length!==2||!Object.hasOwn(p,'tick')||!Object.hasOwn(p,'value')||!Number.isInteger(p.tick)||p.tick<=last||p.tick<0||p.tick>limit||!Number.isInteger(p.value)||p.value<minimum||p.value>maximum)throw Error('Invalid track volume point');last=p.tick;return{tick:p.tick,value:p.value}});
}
function trimTrackVolume(t,limit){if(t.volume?.some(p=>p.tick>limit)){const value=Math.round(volumeAt(t.volume,limit));t.volume=t.volume.filter(p=>p.tick<limit);t.volume.push({tick:limit,value})}if(t.automation)trimTrackAutomation(t,limit)}
function paintVolume(points,a,b,limit,maximum=1000){
 const old=points?.length?points:[{tick:0,value:1000},{tick:limit,value:1000}],left=Math.min(a.tick,b.tick),right=Math.max(a.tick,b.tick),rows=old.filter(p=>p.tick<left||p.tick>right).map(p=>({...p}));
 // Short edge ramps avoid clicks while leaving the rest of the curve intact.
 for(const tick of [Math.max(0,left-12),Math.min(limit,right+12)])if(tick<left||tick>right)rows.push({tick,value:Math.round(volumeAt(old,tick))});
 rows.push({...a},{...b});const unique=[...new Map(rows.map(p=>[p.tick,p])).values()].sort((a,b)=>a.tick-b.tick),simple=[];
 for(const p of unique){simple.push(p);while(simple.length>2){const [a,b,c]=simple.slice(-3),line=a.value+(c.value-a.value)*(b.tick-a.tick)/(c.tick-a.tick);if(Math.abs(b.value-line)>1)break;simple.splice(simple.length-2,1)}}
 return normalizeVolume(simple,limit,maximum);
}
// Tempo points are MIDI-style changes: the new BPM holds until the next point.
function startingTempo(project){return project.tempo?.[0]?.tick===0?project.tempo[0].value:project.bpm}
function makeTempoClock(project,loop=0){
 const rows=[{tick:0,value:project.bpm,seconds:0}];for(const p of project.tempo||[]){if(loop&&p.tick>=loop)break;if(!p.tick)rows[0].value=p.value;else rows.push({tick:p.tick,value:p.value,seconds:0})}
 for(let n=1;n<rows.length;n++){const a=rows[n-1],b=rows[n];b.seconds=a.seconds+(b.tick-a.tick)*60/a.value/PPQ}
 const clock={rows,loop,loopSeconds:0};if(loop)clock.loopSeconds=tempoSeconds(clock,loop,true);return clock;
}
function tempoSegment(rows,value,key){let lo=0,hi=rows.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(rows[mid][key]<=value)lo=mid;else hi=mid-1}return rows[lo]}
function tempoSeconds(clock,tick,local=false){
 if(tick<0)return tick*60/clock.rows[0].value/PPQ;
 let cycles=0;if(clock.loop&&!local){cycles=Math.floor(tick/clock.loop);tick-=cycles*clock.loop}const a=tempoSegment(clock.rows,tick,'tick');return cycles*clock.loopSeconds+a.seconds+(tick-a.tick)*60/a.value/PPQ;
}
function tempoTick(clock,seconds){
 if(seconds<0)return seconds*clock.rows[0].value*PPQ/60;
 let cycles=0;if(clock.loop){cycles=Math.floor(seconds/clock.loopSeconds);seconds-=cycles*clock.loopSeconds}const a=tempoSegment(clock.rows,seconds,'seconds');return cycles*clock.loop+a.tick+(seconds-a.seconds)*a.value*PPQ/60;
}
function tempoBpm(clock,tick){if(clock.loop&&tick>=0){tick%=clock.loop;if(clock.loop-tick<1e-7)tick=0}return tempoSegment(clock.rows,Math.max(0,tick)+1e-7,'tick').value}
function putTempoPoint(project,tick,value){
 tick=Math.round(clamp(tick,0,TEMPO_TICK_LIMIT));value=Math.round(clamp(value,40,220));const points=[...(project.tempo||[]).filter(p=>p.tick!==tick),{tick,value}].sort((a,b)=>a.tick-b.tick);
 return normalizeVolume(points,TEMPO_TICK_LIMIT,220,40);
}
Object.assign(U808,{BEND_CENTER,BEND_MAX,TEMPO_TICK_LIMIT,automationMaximum,bendSemitones,startingTempo,makeTempoClock,tempoSeconds,tempoTick,tempoBpm,putTempoPoint});
function nextName(prefix,rows,key='name'){const used=new Set(rows.filter(Boolean).map(r=>r[key]));let n=1;while(used.has(prefix+' '+n))n++;return prefix+' '+n}
function voicePatch(x){const p=normalizePatch(x);p.extra=Object.fromEntries(Object.entries(SOUND_EXTRA).map(([k,v])=>[k,Math.round(clamp(x.extra?.[k]??v,0,({wave:5,oscTune:48,lfoTarget:2,filterType:3,fmRatio:800})[k]??1000))]));if(Object.hasOwn(x,'design'))p.design=normalizeDesign(x.design);return p}
function effects(x){return Object.fromEntries(Object.entries(FX3).map(([k,v])=>[k,Math.round(clamp(x?.[k]??v,0,({driveType:4,delayTime:7,reverbSize:4})[k]??1000))]))}
function soundFrom(x){
 if(!x||!Array.isArray(x.pads)||x.pads.length!==64)throw Error('Invalid sound');
 const sound={name:textLimit(x.name||'Instrument',40),kind:x.kind==='kit'?'kit':'melodic',mode:x.kind==='kit'?'poly':x.mode==='mono'?'mono':'poly',patch:voicePatch(x.patch),root:Math.round(clamp(x.root??48,12,72)),scale:Object.hasOwn(SCALES,x.scale)?x.scale:'chromatic',level:Math.round(clamp(x.level??850,0,1000)),pan:Math.round(clamp(x.pan??500,0,1000)),mute:!!x.mute,solo:!!x.solo,fx:effects(x.fx),pads:x.pads.map(p=>({patch:p.patch?voicePatch(p.patch):null,note:Math.round(clamp(p.note,12,127)),chord:CHORDS.includes(p.chord)?p.chord:'single',level:Math.round(clamp(p.level??850,0,1000)),mute:!!p.mute,fx:p.fx?effects(p.fx):null}))};
 if(Object.hasOwn(x,'wam')){sound.wam=wamRecipe(x.wam);if(sound.wam.kind!=='instrument'||sound.kind==='kit')throw Error('A WAM engine belongs to a melodic instrument.');}if(Object.hasOwn(x,'plugins'))sound.plugins=wamChain(x.plugins);return sound;
}
function makeSound(source='808 Circuit'){return U808.makeFactorySound?.(source)||soundFrom(makeInstrument(source))}
function makeTrack(name='Track 1',inst=0){return{id:projectId('track'),name,instrument:inst,quantize:240,swing:50,level:850,pan:500,mute:false,solo:false,fx:effects(),events:[]}}
function makeSequence(name='Seq 1',bars=2){return{id:projectId('seq'),name,bars,tracks:Array(64).fill(null)}}
function newProject(title='Song 1'){const instruments=Array(64).fill(null);instruments[0]=makeSound();instruments[0].name='UR-808 Drum Kit';instruments[1]=makeSound('Rubber Sub');instruments[2]=makeSound('Electric Tines');return{v:4,title,bpm:120,master:760,meter:{beats:4,unit:4},countIn:1,click:'rec',clickLevel:720,instruments,sequences:[makeSequence()],arrangement:[],songUid:newSongIdentity()}}
function normalizeLineage(x){
 const ship=p=>typeof p==='string'&&/^~[a-z-]{3,180}$/.test(p);
 if(!designObject(x,['source','contributors','fingerprint'])||!designObject(x.source,['host','id','title'])||!ship(x.source.host)||typeof x.source.id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(x.source.id)||typeof x.source.title!=='string'||x.source.title.length>64||!Array.isArray(x.contributors)||!x.contributors.length||x.contributors.length>64||!x.contributors.every(ship)||new Set(x.contributors).size!==x.contributors.length||typeof x.fingerprint!=='string'||!/^[0-9a-f]{16}$/.test(x.fingerprint))throw Error('Invalid song credits');
 return{source:{...x.source},contributors:[...x.contributors],fingerprint:x.fingerprint};
}
// This identifies musical changes, not ownership or authenticity. Listening,
// renaming, master volume and metronome preferences do not add contributors.
function songHash(text){let a=2166136261,b=2654435769;for(let n=0;n<text.length;n++){const c=text.charCodeAt(n);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519)}return(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0')}
function songFingerprint(p){const {title,master,countIn,click,clickLevel,lineage,songUid,...music}=p;return songHash(JSON.stringify(music))}
// A permanent ID follows manual revisions. Normalization never invents one:
// old previews stay deterministic, and old saves acquire an ID when written.
function newSongIdentity(){return typeof globalThis.crypto?.randomUUID==='function'?'song-'+globalThis.crypto.randomUUID():projectId('song')}
function songIdentity(p,ref=null){if(p.songUid)return p.songUid;const source=p.lineage?.source||ref;return source?.host&&source.id?'legacy-'+songHash(JSON.stringify([source.host,source.id])):null}
function ensureSongIdentity(p,ref=null,fresh=false){const id=fresh?newSongIdentity():songIdentity(p,ref)||newSongIdentity(),lineage=p.lineage;delete p.lineage;p.songUid=id;if(lineage)p.lineage=lineage;return p}
function creditProject(p,ship){if(!p.lineage||!ship)return p;const fingerprint=songFingerprint(p);if(fingerprint!==p.lineage.fingerprint){const authors=p.lineage.contributors;if(!authors.includes(ship))p.lineage.contributors=authors.length<64?[...authors,ship]:[authors[0],...authors.slice(-62),ship];p.lineage.fingerprint=fingerprint}return p}
function downloadedProject(data,source){const p=ensureSongIdentity(normalizeProject(data),source),contributors=p.lineage?[...p.lineage.contributors]:[source.host];p.lineage=normalizeLineage({source:{host:source.host,id:source.id,title:textLimit(source.title||p.title,64)},contributors,fingerprint:songFingerprint(p)});return p}
function sequenceTicks(s,q){return ticksPerBar(s)*q.bars}
function trackTick(s,q,t,tick){const loop=sequenceTicks(s,q),grid=t.quantize;return((grid?Math.round(tick/grid)*grid:Math.round(tick))%loop+loop)%loop}
function migrateProject(x){
 const old=normalizeSession(x),p=newProject(old.title);delete p.songUid;p.bpm=old.bpm;p.master=old.master;p.meter=old.meter;p.countIn=old.countIn;p.click=old.click;p.instruments.fill(null);
 const lengths=old.instruments.filter(Boolean).map(i=>i.bars),gcd=(a,b)=>b?gcd(b,a%b):a;let bars=1;for(const n of lengths){const lcm=bars*n/gcd(bars,n);bars=lcm<=128?lcm:Math.max(...lengths)}const q=p.sequences[0];q.id='import-seq-1';q.bars=bars;
 for(let n=0;n<16;n++){const i=old.instruments[n];if(!i)continue;p.instruments[n]=soundFrom(i);const t=makeTrack('Track '+(n+1),n);t.id='import-track-'+n;t.quantize=i.quantize;t.swing=i.swing;t.mute=i.mute;t.solo=i.solo;p.instruments[n].mute=false;p.instruments[n].solo=false;const oldLoop=ticksPerBar(old)*i.bars;for(let at=0;at<sequenceTicks(p,q);at+=oldLoop)for(const [ei,e]of i.events.entries())if(at+e.tick<sequenceTicks(p,q))t.events.push({...e,id:'import-'+n+'-'+(at/oldLoop)+'-'+ei,inst:n,tick:at+e.tick});q.tracks[n]=t}
 return normalizeProject(p);
}
function normalizeProject(x){
 if(x?.v===1||x?.v===2)return migrateProject(x);
 if(!x||![3,4].includes(x.v)||!Array.isArray(x.instruments)||x.instruments.length!==64||!Array.isArray(x.sequences)||!x.sequences.length||x.sequences.length>64||!Array.isArray(x.arrangement)||x.arrangement.length>256)throw Error('Unsupported song');
 const p={v:4,title:textLimit(x.title||'Song 1',64),bpm:Math.round(clamp(x.bpm,40,220)),master:Math.round(clamp(x.master??760,0,1000)),meter:{beats:Math.round(clamp(x.meter?.beats??4,1,12)),unit:x.meter?.unit===8?8:4},countIn:x.countIn?1:0,click:['off','rec','on'].includes(x.click)?x.click:'rec',clickLevel:Math.round(clamp(x.clickLevel??720,0,1000)),instruments:x.instruments.map(i=>i?soundFrom(i):null),sequences:[],arrangement:[]},ids=new Set;let count=0;
 const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id);
 if(Object.hasOwn(x,'tempo'))p.tempo=normalizeVolume(x.tempo,TEMPO_TICK_LIMIT,220,40);
 if(Object.hasOwn(x,'songUid')){if(!validId(x.songUid))throw Error('Invalid song identifier.');p.songUid=x.songUid}
 for(const q of x.sequences){if(!validId(q.id)||ids.has(q.id)||!Array.isArray(q.tracks)||q.tracks.length!==64)throw Error('Invalid sequence');ids.add(q.id);const seq={id:q.id,name:textLimit(q.name||'Seq '+(p.sequences.length+1),40),bars:Math.round(clamp(q.bars,1,128)),tracks:[]},trackIds=new Set;
  seq.tracks=q.tracks.map((t,n)=>{if(!t)return null;if(!validId(t.id)||trackIds.has(t.id)||!Array.isArray(t.events)||t.events.length>1024)throw Error('Invalid track');trackIds.add(t.id);const track={id:t.id,name:textLimit(t.name||'Track '+(n+1),40),instrument:t.instrument===null?null:Math.round(clamp(t.instrument,0,63)),quantize:QUANTIZE.includes(t.quantize)?t.quantize:240,swing:Math.round(clamp(t.swing,50,75)),level:Math.round(clamp(t.level??850,0,1000)),pan:Math.round(clamp(t.pan??500,0,1000)),mute:!!t.mute,solo:!!t.solo,fx:effects(t.fx),events:[]},noteIds=new Set;if(track.instrument!==null&&!p.instruments[track.instrument])throw Error('A track selects a missing instrument');
   if(Object.hasOwn(t,'bendRange')){if(!Number.isInteger(t.bendRange)||t.bendRange<1||t.bendRange>24)throw Error('Pitch bend range must be 1–24 semitones.');track.bendRange=t.bendRange}
   if(Object.hasOwn(t,'plugins'))track.plugins=wamChain(t.plugins);
   if(Object.hasOwn(t,'volume'))track.volume=normalizeVolume(t.volume,sequenceTicks(p,seq));
   if(Object.hasOwn(t,'automation'))track.automation=normalizeAutomation(t.automation,sequenceTicks(p,seq),p.instruments);
   for(const a of track.automation||[])if(wamParameter(a.param)&&!wamForLane(a,p.instruments,track))throw Error('Automation selects a missing WAM parameter.');
   track.events=t.events.map(e=>{if(!validId(e.id)||noteIds.has(e.id))throw Error('Invalid note');noteIds.add(e.id);const inst=Math.round(clamp(e.inst,0,63));if(!p.instruments[inst])throw Error('A note uses a missing instrument');return{id:e.id,inst,pad:Math.round(clamp(e.pad,0,63)),note:Math.round(clamp(e.note,12,127)),tick:Math.round(clamp(e.tick,0,sequenceTicks(p,seq)-1)),len:Math.round(clamp(e.len,1,sequenceTicks(p,seq)*2)),velocity:Math.round(clamp(e.velocity,1,127))}}).sort((a,b)=>a.tick-b.tick);count+=track.events.length;return track});p.sequences.push(seq)
 }
 const clipIds=new Set;for(const c of x.arrangement){if(!validId(c.id)||clipIds.has(c.id)||!ids.has(c.seq))throw Error('Invalid arrangement');clipIds.add(c.id);p.arrangement.push({id:c.id,seq:c.seq,repeats:Math.round(clamp(c.repeats,1,99))})}
 if(Object.hasOwn(x,'lineage'))p.lineage=normalizeLineage(x.lineage);
 const autoPoints=p.sequences.reduce((n,q)=>n+q.tracks.reduce((n,t)=>n+(t?.automation||[]).reduce((n,a)=>n+a.points.length,0),0),0);if(autoPoints+(p.tempo?.length||0)>16384)throw Error('This song exceeds the automation point limit');
 if(count>16384||unescape(encodeURIComponent(JSON.stringify(p))).length>1048576)throw Error('This song exceeds the note or storage limit');return p;
}
function copyTrack(t,name){const next=copy(t);next.id=projectId('track');next.name=name;next.events.forEach(e=>e.id=projectId('note'));return next}
function copySequence(q,name){return{id:projectId('seq'),name,bars:q.bars,tracks:q.tracks.map(t=>t?copyTrack(t,t.name):null)}}
function workingProject(x,songId){if(x?.v===3||x?.v===4)return{data:normalizeProject(x),cleaned:false};const legacy=workingSession(x,songId);return{data:migrateProject(legacy.data),cleaned:legacy.cleaned}}
function songPlan(p){let start=0;return p.arrangement.map((c,index)=>{const seq=p.sequences.find(q=>q.id===c.seq),len=sequenceTicks(p,seq)*c.repeats,item={index,seq,start,end:start+len,repeats:c.repeats};start+=len;return item})}
Object.assign(U808,{SOUND_EXTRA,FX3,DELAYS,DELAY_NAMES,VOLUME_POINT_LIMIT,AUTO_PARAMS,AUTO_LABELS,AUTO_LANE_LIMIT,automationKey,automationLane,normalizeAutomation,writeAutomation,trimTrackAutomation,volumeAt,normalizeVolume,trimTrackVolume,paintVolume,voicePatch,effects,soundFrom,makeSound,makeTrack,makeSequence,newProject,normalizeProject,migrateProject,sequenceTicks,trackTick,copyTrack,copySequence,workingProject,songPlan,normalizeLineage,songFingerprint,songIdentity,ensureSongIdentity,creditProject,downloadedProject});
Object.assign(U808,{WAM_STATE_LIMIT,WAM_CHAIN_LIMIT,wamState,wamRecipe,wamChain,wamParameter,wamForLane});
const FACTORY_SOUNDS=PRESETS.map(p=>({...p,...voicePatch(p)}));
for(const [name,base,extra,fx]of [
 ['Twin Saw','Analog Sun',{wave:3,oscMix:720,oscTune:24,detune:270,lfoDepth:90,lfoRate:160},{chorus:220}],
 ['Pulse Width City','Pulse Runner',{wave:5,oscMix:570,oscTune:36,lfoDepth:190,lfoTarget:0},{echo:180}],
 ['Deep Foundation','Rubber Sub',{wave:1,oscMix:160,sub:850,filterEnv:120},{drive:180}],
 ['Folded Reactor','Reese Motion',{wave:3,oscMix:850,detune:510,lfoDepth:310,lfoRate:240},{drive:580,driveType:2}],
 ['Broken Transistor','Industrial Snare',{transient:930,noise:600},{drive:650,driveType:3,crush:560}],
 ['Steel Rain','909 Metal',{transient:600,noise:220},{chorus:220,space:220,reverbSize:1}],
 ['Ribbon Choir','Cloud Choir',{wave:2,oscMix:760,sub:120,lfoDepth:380,lfoTarget:2,attack:620,release:850},{chorus:630,space:420,reverbSize:4}],
 ['Shimmer Glass','Glass Keys',{fmFeedback:440,fmRatio:400,fmIndex:670},{echo:340,delayTime:4,space:350}],
 ['Muted Broadcast','Warm VHS',{wave:3,lfoDepth:310,lfoTarget:1,lfoRate:75,noise:130},{drive:320,driveType:3,high:330,chorus:330}],
 ['Velvet Brass','Muted Brass',{wave:3,oscMix:730,oscTune:24,filterEnv:970},{chorus:180,space:120}],
 ['Fifth Dimension','Octave Saw',{wave:3,oscMix:700,oscTune:31,sub:210},{echo:270,delayTime:3}],
 ['Unstable Bell','Steel Chime',{fmRatio:660,fmIndex:850,fmFeedback:500,lfoDepth:140,lfoTarget:1},{space:400,reverbSize:3}],
 ['Dry Concrete','Dry Knock',{transient:950,release:80},{drive:330,driveType:1,low:620}],
 ['Dub Current','Dub Ping',{fmRatio:370,fmIndex:550,filterEnv:890},{echo:680,delayTime:4,feedback:720,space:260}],
 ['Sine Garden','Soft Triangle',{wave:1,oscMix:580,oscTune:36,sub:180,attack:140,lfoDepth:300},{chorus:470,space:280}],
 ['Rusted Clav','Digital Clav',{fmFeedback:330,noise:90,attack:2},{drive:450,driveType:3,crush:350}]
]){const source=preset(base);FACTORY_SOUNDS.push({...source,id:'signature-'+FACTORY_SOUNDS.length,name,extra:{...voicePatch(source).extra,...extra},fx:effects(fx)})}
Object.assign(U808,{FACTORY_SOUNDS});
