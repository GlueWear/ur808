// WAM executables/assets are fetched by the browser. Only wamRecipe data enters
// Gall, the outbox, saved instruments, song files, or Pals messages.
const wamTimeout=(promise,label,ms=20000)=>{let timer;return Promise.race([promise,new Promise((_,reject)=>timer=setTimeout(()=>reject(Error(label+' timed out. Check its download source and retry.')),ms))]).finally(()=>clearTimeout(timer))};
const wamDigest=async bytes=>{if(!crypto.subtle)throw Error('Plug-ins need HTTPS or localhost.');return[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('')};
const wamValue=v=>typeof v==='number'?v:v?.value;
function wamSource(value){const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('Use a public HTTPS plug-in URL.');if(/^(www\.)?webaudiomodules\.org$/i.test(u.hostname)&&/^\/wamsynths(?:\/|$)/i.test(u.pathname))throw Error('This is a legacy WAM demo page. ur-808 needs a WAM 2 module URL, usually ending in index.js.');if(u.pathname.endsWith('/descriptor.json'))u.pathname=u.pathname.replace(/descriptor\.json$/,'index.js');else if(u.pathname.endsWith('/'))u.pathname+='index.js';return u.href}
function wamRefs(project){const rows=[];for(const [inst,i]of project.instruments.entries())if(i){if(i.wam)rows.push({ref:i.wam,inst,target:'instrument'});for(const ref of i.plugins||[])rows.push({ref,inst,target:'instrument'})}for(const q of project.sequences)for(const t of q.tracks)if(t)for(const ref of t.plugins||[])rows.push({ref,inst:null,target:'track',track:t});return rows}

class WamHost{
 constructor(engine){
  this.audio=engine;this.modules=new Map;this.moduleVersions=new Map;this.instances=new Map;this.pending=new Map;this.chains=new Map;this.project=null;this.generation=0;this.loading=0;this.warming=0;this.error='';this.playToken=0;this.gui=null;
  try{this.registry=JSON.parse(localStorage.getItem('ur808:wams:v1')||'[]').map(wamRecipe).filter(p=>!WAM_BUNDLED.some(b=>b.id===p.id&&b.hash===p.hash))}catch{this.registry=[]}
  try{this.trusted=new Set(JSON.parse(localStorage.getItem('ur808:wam-trust:v1')||'[]'))}catch{this.trusted=new Set}
 }
 get bundled(){return WAM_BUNDLED.map(p=>({v:1,uid:'bundled-'+p.folder,id:p.id,name:p.name,version:p.version,url:p.url,hash:p.hash,kind:p.kind,state:{},params:{},bypass:false}))}
 get available(){return[...this.bundled,...this.registry]}
 persistRegistry(){try{localStorage.setItem('ur808:wams:v1',JSON.stringify(this.registry));localStorage.setItem('ur808:wam-trust:v1',JSON.stringify([...this.trusted]))}catch{toast('Browser plug-in storage is full.','error')}}
 isBundled(ref){return WAM_BUNDLED.find(b=>b.id===ref.id&&b.version===ref.version&&b.hash===ref.hash)}
 async authorize(ref){
  if(this.isBundled(ref)||this.trusted.has(ref.url+'#'+ref.hash))return;
  const generation=this.generation,ask=async()=>{if(generation!==this.generation)throw Error('Plug-in loading cancelled.');if(this.trusted.has(ref.url+'#'+ref.hash))return;
   const ok=await new Promise(resolve=>{let done=false;const finish=v=>{if(done)return;done=true;$('confirm').removeEventListener('close',closed);resolve(v)},closed=()=>finish(false);$('confirm').addEventListener('close',closed);confirmAction('Load '+ref.name+'?',new URL(ref.url).host+' supplies executable plug-in code. Load this source only if you trust it. Your song stays available if you cancel.',()=>finish(true),'LOAD PLUG-IN',()=>finish(false))});
   if(!ok||generation!==this.generation)throw Error('Plug-in loading cancelled.');this.trusted.add(ref.url+'#'+ref.hash);this.persistRegistry();
  };const task=(this.authQueue||Promise.resolve()).then(ask);this.authQueue=task.catch(()=>{});return task;
 }
 async init(){
  this.audio.unlock();if(!this.audio.ctx.audioWorklet)throw Error('This browser needs an HTTPS connection with AudioWorklet support.');
  if(!this.initializing)this.initializing=(async()=>{const sdk=await import('/apps/ur808/wam/v1/sdk/index.js');[this.groupId]=await sdk.initializeWamHost(this.audio.ctx,'ur808-'+uid());})().catch(e=>{this.initializing=null;throw e});return this.initializing;
 }
 async fetchEntry(url,bundled=false){
  const r=await fetch(url,{credentials:bundled?'same-origin':'omit',cache:'force-cache',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(r.status===404?'No plug-in module was found at '+url+' (HTTP 404). Use the WAM 2 JavaScript entry URL, usually index.js.':'Plug-in source returned HTTP '+r.status+'.');
  if(!/javascript|ecmascript|text\/plain|octet-stream/.test(r.headers.get('content-type')||''))throw Error('This address serves a web page or another file type. Use the WAM 2 JavaScript entry URL, usually index.js.');
  const reader=r.body?.getReader();let size=0,parts=[];if(reader){try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8*1024*1024)throw Error('The plug-in entry exceeds 8 MiB.');parts.push(value)}}catch(e){await reader.cancel();throw e}const bytes=new Uint8Array(size);let at=0;for(const part of parts){bytes.set(part,at);at+=part.length}return bytes}const bytes=new Uint8Array(await r.arrayBuffer());if(bytes.length>8*1024*1024)throw Error('The plug-in entry exceeds 8 MiB.');return bytes;
 }
 async inspect(source){
  const url=wamSource(source),bytes=await this.fetchEntry(url),hash=await wamDigest(bytes),descriptorURL=new URL('descriptor.json',url),r=await fetch(descriptorURL,{credentials:'omit',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('The plug-in needs a descriptor.json beside its entry module.');const descriptor=await r.json();
  if(!descriptor||typeof descriptor!=='object'||Array.isArray(descriptor))throw Error('The source did not provide a WAM 2 plug-in descriptor.');
  if(descriptor.apiVersion!=null&&(typeof descriptor.apiVersion!=='string'||!/^2\./.test(descriptor.apiVersion)))throw Error('This plug-in uses an incompatible WAM API. ur-808 needs a WAM 2 build.');
  const compatible=obxdDescriptor(url,hash,descriptor);
  if(typeof compatible.identifier!=='string'||!compatible.identifier.trim())throw Error('This descriptor has no plug-in identifier. Use a complete WAM 2 distribution with a descriptor identifier.');
  return wamRecipe({v:1,uid:projectId('wam'),id:compatible.identifier,name:compatible.name,version:compatible.version,url,hash,kind:compatible.isInstrument?'instrument':'effect',state:{},params:{},bypass:false});
 }
 async loadModule(ref){
  const key=ref.url+'#'+ref.hash;if(this.modules.has(key))return this.modules.get(key);await this.authorize(ref);if(this.modules.has(key))return this.modules.get(key);
  const task=(async()=>{const bundled=this.isBundled(ref),source=bundled?.local||wamSource(ref.url);const bytes=await this.fetchEntry(source,!!bundled);if(await wamDigest(bytes)!==ref.hash)throw Error(ref.name+' changed at its source. Restore the saved version or explicitly load a new version.');
   const loaded=await wamTimeout(import(source),ref.name+' module');if(typeof loaded.default?.createInstance!=='function')throw Error(ref.name+' is not a compatible WAM 2 instrument/effect.');return compatibleObxdModule(ref,loaded.default);
  })();this.modules.set(key,task);try{return await task}catch(e){this.modules.delete(key);throw e}
 }
 useProject(project){if(this.project===project)return;this.cancelPlay();if(typeof closeWamEditor==='function')closeWamEditor();this.generation++;this.warming=0;this.panic();for(const rt of this.instances.values())this.destroyInstance(rt);this.instances.clear();this.pending.clear();this.disconnectChains();this.project=project;this.error=''}
 prune(){const refs=new Set(wamRefs(S.session).map(x=>x.ref)),tracks=new Set(S.session.sequences.flatMap(q=>q.tracks.filter(Boolean)));for(const [key,rt]of this.instances)if(rt.inst!==99&&(!refs.has(rt.ref)||rt.track&&!tracks.has(rt.track))){this.destroyInstance(rt);this.instances.delete(key)}}
 clearAudition(){const chain=this.chains.get('i99:live');if(chain){chain.revision++;chain.output.gain.cancelAndHoldAtTime(this.audio.ctx.currentTime);chain.output.gain.linearRampToValueAtTime(0,this.audio.ctx.currentTime+.004);this.chains.delete('i99:live');this.audio.afterAudio(.01,()=>this.detachChain(chain))}for(const [key,rt]of this.instances)if(rt.inst===99&&!rt.track){for(const v of [...rt.voices])v.stop();this.destroyInstance(rt);this.instances.delete(key)}}
 cancelPlay(){this.playToken++;this.loading=0;if(typeof renderWamStatus==='function')renderWamStatus()}
 key(ref,inst,track,monitor=false){return(ref.kind==='instrument'?'engine:'+inst:'effect:'+(inst??'track')+':'+ref.uid)+':'+(track?this.audio.trackKey(track):'live:'+inst)+(monitor?':monitor':'')}
 async instance(ref,inst,track,monitor=false){
  const key=this.key(ref,inst,track,monitor),existing=this.instances.get(key);if(existing&&existing.ref===ref)return existing;if(existing){this.destroyInstance(existing);this.instances.delete(key)}if(this.pending.has(key))return this.pending.get(key);
  const generation=this.generation,task=(async()=>{
   await this.init();const C=await this.loadModule(ref);if(generation!==this.generation)throw Error('Plug-in loading cancelled.');if(this.instances.size>=96)throw Error('This browser session has reached its 96 active plug-in limit.');
   // One version per module identifier avoids AudioWorklet processor collisions.
   const version=this.moduleVersions.get(ref.id);if(version&&version!==ref.hash)throw Error('Reload ur-808 before using a different version of '+ref.name+'.');this.moduleVersions.set(ref.id,ref.hash);
   const module=await wamTimeout(C.createInstance(this.groupId,this.audio.ctx),ref.name+' initialization'),node=module.audioNode;
   const rt={key,ref,module,node,inst,track,monitor,generation,voices:new Set,writing:0,until:-Infinity,destination:null};
   try{
    if(!node?.connect||!node.scheduleEvents||!node.getState||!node.getParameterValues||!node.setParameterValues)throw Error(ref.name+' does not expose the required WAM audio/state API.');
    const d=module.descriptor;if(d?.identifier!==ref.id||d?.version!==ref.version||!!d.isInstrument!==(ref.kind==='instrument'))throw Error(ref.name+' does not match the saved plug-in identity/version.');
    rt.info=await wamTimeout(node.getParameterInfo(),ref.name+' parameters');if(!rt.info||Object.prototype.toString.call(rt.info)!=='[object Object]')throw Error(ref.name+' does not provide usable parameter descriptions. This WAM build is incomplete or incompatible.');if(Object.keys(rt.info).length>256)throw Error('This plug-in exposes more than 256 parameters.');
    if(ref.state!==null&&Object.keys(Object(ref.state)).length)await wamTimeout(node.setState(copy(ref.state)),ref.name+' preset');
    if(Object.keys(ref.params).length)await this.setValues(rt,ref.params);
    // Compatibility correction for the included package: its output skipped
    // its own Level gain. Keep its original source/hash portable and untouched.
    if(this.isBundled(ref)&&ref.id==='com.sequencerParty.simpleDistortion'&&node.level&&node.shaper){
     node._output=node.level;
     // Symmetry biases the input. Subtract the same curve's bias-only output:
     // f(signal + bias) - f(bias). Silence then stays zero even while Symmetry
     // or Flavor changes, instead of relying on a filter to remove a DC step.
     const bias=this.audio.ctx.createWaveShaper(),subtract=this.audio.ctx.createGain();bias.curve=node.shaper.curve;subtract.gain.value=-1;node.offsetGain.connect(bias).connect(subtract).connect(node.level);rt.adapterNodes=[bias,subtract];
     const update=node.updateFlavor;node.updateFlavor=function(...args){const result=update.apply(this,args);bias.curve=this.shaper.curve;return result};
    }
    rt.dc=this.audio.dcBlock();rt.gate=this.audio.ctx.createGain();rt.gate.gain.value=ref.kind==='instrument'?0:1;node.connect(rt.dc).connect(rt.gate);
    if(generation!==this.generation)throw Error('Plug-in loading cancelled.');this.instances.set(key,rt);this.observe(rt);return rt;
   }catch(e){this.destroyInstance(rt);throw e}
  })();this.pending.set(key,task);try{return await task}finally{if(this.pending.get(key)===task)this.pending.delete(key)}
 }
 async setValues(rt,values){rt.writing++;try{await rt.node.setParameterValues(Object.fromEntries(Object.entries(values).map(([id,value])=>[id,{id,value,normalized:false}])))}finally{rt.writing--}}
 values(rt){return wamTimeout(rt.node.getParameterValues(false),rt.ref.name+' values').then(values=>{if(!values||Object.prototype.toString.call(values)!=='[object Object]')throw Error(rt.ref.name+' does not provide usable parameter data. This WAM build is incomplete or incompatible.');return Object.fromEntries(Object.entries(values).map(([id,v])=>[id,wamValue(v)]))})}
 async state(rt){const state=await wamTimeout(rt.node.getState(),rt.ref.name+' state');if(state===undefined)throw Error(rt.ref.name+' does not provide preset-state data. This WAM build cannot be saved or shared in ur-808.');return wamState(state)}
 normalized(rt,id,value){const p=rt.info[id],lo=p?.minValue??0,hi=p?.maxValue??1,v=typeof p?.normalize==='function'?p.normalize(value):(value-lo)/(hi-lo||1);return Math.round(clamp(v,0,1)*1000)}
 raw(rt,id,value){const p=rt.info[id],lo=p?.minValue??0,hi=p?.maxValue??1,v=typeof p?.denormalize==='function'?p.denormalize(value/1000):lo+(hi-lo)*value/1000,step=p?.discreteStep||(p?.type==='choice'||p?.type==='boolean'?1:0);return step?clamp(lo+Math.round((v-lo)/step)*step,lo,hi):v}
 observe(rt){
  // ParamMgr GUIs write directly, rather than emitting a WAM automation event.
  const mgr=rt.node.paramMgr;rt.observed=typeof mgr?.setParamValue==='function';for(const method of ['setParamValue','setNormalizedParamValue'])if(typeof mgr?.[method]==='function'){
   const original=mgr[method];mgr[method]=(...args)=>{const user=!rt.writing&&this.gui?.rt===rt,result=original.apply(mgr,args);if(user){const [id,value]=args;this.parameterChanged(rt,id,method==='setNormalizedParamValue'?this.raw(rt,id,value*1000):value)}return result};
  }
 }
 parameterChanged(rt,id,value){
  if(S.preview||rt.generation!==this.generation||!Object.hasOwn(rt.info,id)||!Number.isFinite(value))return;
  const a={target:rt.track&&rt.inst===null?'track':'instrument',inst:rt.inst,pad:null,param:'wam:'+rt.ref.uid+':'+id,base:this.normalized(rt,id,rt.ref.params[id]??value),seq:rt.track?this.audio.contextOf(rt.track):sequence(),track:rt.track||track()};
  if(a.track&&(S.autoRecord||automationPosition(a)&&automationLane(a.track,a))){setAutomationValue(a,this.normalized(rt,id,value));return}
  if(this.gui&&!this.gui.undo){rememberUndo();this.gui.undo=true}rt.ref.params[id]=value;
  for(const other of this.instances.values())if(other.ref===rt.ref&&other!==rt)this.setValues(other,{[id]:value}).catch(e=>this.report(e));
  clearTimeout(rt.captureTimer);rt.captureTimer=setTimeout(()=>this.capture(rt).catch(e=>this.report(e)),80);if(typeof renderWamParameters==='function')renderWamParameters();
 }
 async capture(rt){
  if(rt.generation!==this.generation||S.preview||!wamRefs(S.session).some(x=>x.ref===rt.ref))return;
  try{const automated=this.audio.running&&(S.autoRecord||(rt.track?.automation||[]).some(a=>wamParameter(a.param)?.uid===rt.ref.uid)),state=automated?copy(rt.ref.state):await this.state(rt),params=await this.values(rt);
  // Automated values belong to a track, not the shared starting patch.
  for(const [id,base]of Object.entries(rt.ref.params)){const a={target:rt.inst===null?'track':'instrument',inst:rt.inst,pad:null,param:'wam:'+rt.ref.uid+':'+id};if(S.autoRecord||rt.track&&automationLane(rt.track,a))params[id]=base}
  const normalized=wamRecipe({...rt.ref,state,params});if(rt.generation!==this.generation||S.preview)return;
  if(JSON.stringify(rt.ref.state)!==JSON.stringify(state)||JSON.stringify(rt.ref.params)!==JSON.stringify(params)){Object.assign(rt.ref,normalized);changed()}rt.saveError=null;
  }catch(e){if(rt.generation!==this.generation)return;rt.saveError=e;throw e}
 }
 async snapshot(){if(S.preview)return;const rows=new Map;for(const rt of this.instances.values())if(rt.generation===this.generation){if(!rows.has(rt.ref)||this.gui?.rt===rt)rows.set(rt.ref,rt)}for(const rt of rows.values())await this.capture(rt)}
 async prepareSound(sound,index,track,monitor=false){
  if(!sound)return;const jobs=[];if(sound.wam)jobs.push(this.instance(sound.wam,index,track,monitor));for(const p of sound.plugins||[])jobs.push(this.instance(p,index,track,monitor));for(const p of track?.plugins||[])jobs.push(this.instance(p,null,track,monitor));await Promise.all(jobs);this.audio.soundBus(sound,index,track,-1,monitor);
 }
 async prepareProject(project,seqId,mode='sequence',current=()=>true){
  this.useProject(project);this.prune();const wanted=mode==='song'?new Set(project.arrangement.map(c=>c.seq)):new Set([seqId]);
  // Sequential preparation bounds concurrent compilation and gives one clear failure.
  for(const q of project.sequences)if(wanted.has(q.id))for(const t of q.tracks)if(t){const ids=new Set([t.instrument,...t.events.map(e=>e.inst)].filter(n=>n!==null));for(const n of ids){if(!current())throw Error('Plug-in loading cancelled.');await this.prepareSound(project.instruments[n],n,t,false)}}
  if(instrument())await this.prepareSound(instrument(),S.inst,track(),true);
 }
 connect(rt,target){if(rt.destination===target)return;const old=rt.destination;rt.gate.connect(target);rt.destination=target;if(old)this.audio.afterAudio(.012,()=>{try{rt.gate.disconnect(old)}catch{}})}
 detachChain(row){clearTimeout(row.timer);for(const [from,to]of row.edges||[])try{from.disconnect(to)}catch{}row.edges=[]}
 chain(key,refs,target,inst,track,monitor){
  let row=this.chains.get(key);if(!refs?.length&&!row)return target;const active=(refs||[]).filter(p=>!p.bypass),signature=active.map(p=>p.uid+':'+p.hash).join('|');if(row&&row.signature===signature&&row.target===target)return row.input;
  const runtimes=active.map(ref=>this.instances.get(this.key(ref,inst,track,monitor)));if(runtimes.some(rt=>!rt))return row?.input||target;
  const fresh=!row;if(fresh){row={input:this.audio.ctx.createGain(),output:this.audio.ctx.createGain(),edges:[],revision:0};this.chains.set(key,row)}
  row.signature=signature;row.target=target;row.runtimes=runtimes;const revision=++row.revision;
  const apply=()=>{if(this.chains.get(key)!==row||row.revision!==revision)return;this.detachChain(row);let tail=row.input;for(const rt of runtimes){tail.connect(rt.node);row.edges.push([tail,rt.node]);tail=rt.gate}tail.connect(row.output);row.output.connect(target);row.edges.push([tail,row.output],[row.output,target]);row.output.gain.cancelAndHoldAtTime(this.audio.ctx.currentTime);row.output.gain.linearRampToValueAtTime(1,this.audio.ctx.currentTime+.004)};
  // Muting a stable insertion point before rewiring prevents a live waveform
  // from being severed. It also avoids parallel routes through shared effects.
  clearTimeout(row.timer);if(fresh||this.audio.ctx.state!=='running'){apply()}else{row.output.gain.cancelAndHoldAtTime(this.audio.ctx.currentTime);row.output.gain.linearRampToValueAtTime(0,this.audio.ctx.currentTime+.004);this.audio.afterAudio(.005,apply)}return row.input;
 }
 batchLive(rt,fn){
  if(rt.liveBatch)return fn();rt.liveBatch=[];try{return fn()}finally{const events=rt.liveBatch;rt.liveBatch=null;if(events.length)this.dispatchMidi(rt,events,true)}
 }
 dispatchMidi(rt,events,live=false){
  if(live&&rt.liveBatch){rt.liveBatch.push(...events);return}
  // Synth-101 builds its synth on the main thread. Its standard MIDI path sends
  // live input to a worklet and back before calling this same MIDI handler.
  // Skip that round trip for immediate monitoring only; future events and all
  // other packages retain the WAM hardware-clock scheduler.
  const direct=live&&this.isBundled(rt.ref)&&rt.ref.id==='com.sequencerParty.synth101'&&typeof rt.node.processMIDIEvents==='function',queued=[];
  const immediate=[];for(const event of events){if(direct&&event.time<=this.audio.ctx.currentTime)immediate.push({event:event.data.bytes,time:0});else queued.push(event)}
  if(immediate.length){
   const node=rt.node,update=node.noteUpdate,prior=node.currentNote,retrigger=immediate.some(m=>(m.event[0]&0xf0)===0x90&&m.event[2]>0);node.noteUpdate=()=>{};
   try{node.processMIDIEvents(immediate)}finally{node.noteUpdate=update;update.call(node,0)}
   // A fresh key needs an attack even when another key is still held. The
   // hosted envelope retriggers from its current level, preserving continuity.
   if(prior>=0&&node.currentNote>=0&&retrigger)node.env.port.postMessage({event:'trigger',high:true,time:0});
  }
  if(queued.length)rt.node.scheduleEvents(...queued);
 }
 note(sound,index,pad,time,velocity,duration,note,track,monitor){
  const ref=sound.wam,rt=this.instances.get(this.key(ref,index,track,monitor));if(!rt){this.report(Error(ref.name+' is loading. Try the pad again when ready.'));this.warm(sound,index,track,monitor);return null}
  const p=resolvedPad(sound,pad,note);if(p.mute)return null;const mono=sound.mode==='mono'&&sound.kind!=='kit',live=monitor&&duration==null;if(mono)p.chord='single';const at=Math.max(time,this.audio.ctx.currentTime),intervals=({single:[0],major:[0,4,7],minor:[0,3,7],fifth:[0,7],seventh:[0,4,7,10]})[p.chord]||[0],notes=intervals.map(n=>Math.round(clamp(p.note+n,0,127))),v=Math.round(clamp(velocity*p.level/850*127,1,127));
  // Last pressed key wins, including descending runs. Release superseded live
  // notes before the new note-on; liveUp can then restore the last held key.
  const legato=live&&mono&&this.isBundled(ref)&&ref.id==='com.sequencerParty.synth101',outerBatch=rt.liveBatch;if(legato&&!outerBatch)rt.liveBatch=[];if(live&&mono)for(const prior of [...rt.voices])prior.stop(at);
  this.connect(rt,this.audio.soundBus(sound,index,track,-1,monitor));rt.gate.gain.cancelAndHoldAtTime(at);rt.gate.gain.setTargetAtTime(.28,at,.001);const events=notes.map(n=>({type:'wam-midi',time:at,data:{bytes:[0x90,n,v]}}));if(duration!=null)for(const n of notes)events.push({type:'wam-midi',time:at+duration,data:{bytes:[0x80,n,0]}});this.dispatchMidi(rt,events,live);if(legato&&!outerBatch){const batch=rt.liveBatch;rt.liveBatch=null;this.dispatchMidi(rt,batch,true)}
  let done=false;const finish=(when=this.audio.ctx.currentTime)=>{if(done)return;done=true;clearTimeout(voice.timer);this.dispatchMidi(rt,notes.map(n=>({type:'wam-midi',time:Math.max(when,this.audio.ctx.currentTime),data:{bytes:[0x80,n,0]}})),live);voice.endTime=Math.min(voice.endTime,when+.1);rt.voices.delete(voice);this.audio.voices.delete(voice)};
  const voice={time:at,endTime:duration==null?Infinity:at+duration+.1,endTick:duration==null?null:this.audio.tickAt(at+duration),instrument:index,pad,note:p.note,chord:p.chord,track,trackId:track?.id,monitor,rt,notes,velocity:v,release:finish,stop:finish,expire:()=>{done=true;rt.voices.delete(voice);this.audio.voices.delete(voice)}};rt.voices.add(voice);this.audio.voices.add(voice);if(duration!=null)voice.timer=setTimeout(voice.expire,Math.max(0,at+duration-this.audio.ctx.currentTime)*1000+200);return voice;
 }
 warm(sound,index,track,monitor=true){if(!sound||!sound.wam&&!sound.plugins?.length&&!track?.plugins?.length)return Promise.resolve();this.useProject(S.session);const generation=this.generation;this.warming++;if(typeof renderWamStatus==='function')renderWamStatus();return this.prepareSound(sound,index,track,monitor).then(()=>{if(generation===this.generation)this.error=''}).catch(e=>{if(generation===this.generation&&!e.message.includes('cancelled'))this.report(e);throw e}).finally(()=>{if(generation===this.generation)this.warming=Math.max(0,this.warming-1);if(typeof renderWamStatus==='function')renderWamStatus()})}
 schedule(from,to){
  if(!this.audio.getSession)return;const tempoChanges=this.audio.running?(this.audio.tempoChangesBetween?.(from,to)||[]):[];for(const rt of this.instances.values()){
   const at=Math.max(from,this.audio.ctx.currentTime),position=this.audio.running?this.audio.positionAt(this.audio.tickAt(at)):null;this.transport(rt,at,position,this.audio.running&&this.audio.tickAt(at)>=0);
   rt.tempoEvents??=new Set;for(const tick of [...rt.tempoEvents])if(tick<this.audio.tickAt(from)-1)rt.tempoEvents.delete(tick);for(const tick of tempoChanges)if(!rt.tempoEvents.has(tick)){const time=this.audio.timeAt(tick);this.transport(rt,time,this.audio.positionAt(tick),true,true);rt.tempoEvents.add(tick)}
   if(!rt.track)continue;const scope=rt.inst===null?'track':'instrument',lanes=(rt.track.automation||[]).filter(a=>a.target===scope&&a.inst===rt.inst&&wamParameter(a.param)?.uid===rt.ref.uid),overrides=[...this.audio.effectOverrides?.get(rt.track)?.values()||[]].filter(a=>wamParameter(a.param)?.uid===rt.ref.uid);
   const rows=new Map(lanes.map(a=>[a.param,a]));for(const a of overrides)rows.set(a.param,a);if(!rows.size){rt.until=from;continue}
   const begin=Math.max(from,rt.until);if(to<=begin)continue;const events=[];
   for(let at=begin;at<to;at+=1/60){const pos=this.audio.running?this.audio.positionAt(this.audio.tickAt(at)):null;for(const a of rows.values()){
    const id=wamParameter(a.param).id;if(!Object.hasOwn(rt.info,id))continue;const override=this.audio.effectOverride(rt.track,a),curve=automationLane(rt.track,a);let value;
    if(override)value=override.value;else if(pos?.seq===this.audio.contextOf(rt.track)&&curve)value=volumeAt(curve.points,pos.local);else continue;
    events.push({type:'wam-automation',time:at,data:{id,value:this.raw(rt,id,value),normalized:false}});
   }}if(events.length)rt.node.scheduleEvents(...events);rt.until=to;
  }
 }
 transport(rt,at,pos,playing,scheduled=false){const s=this.audio.getSession(),q=rt.track?this.audio.contextOf(rt.track):pos?.seq,bar=ticksPerBar(s),local=pos?.local||0,active=!!playing&&(!q||q===pos?.seq),number=Math.floor(local/bar)+1,start=active?this.audio.timeAt(this.audio.tickAt(at)-local%bar):at,key=[active,this.audio.tempoNow(at),s.meter.beats,s.meter.unit,number,Math.round(start*1e6)].join(':');if(!scheduled){if(rt.transportKey===key)return;rt.transportKey=key}rt.node.scheduleEvents({type:'wam-transport',time:at,data:{currentBar:number,currentBarStarted:start,tempo:this.audio.tempoNow(at),timeSigNumerator:s.meter.beats,timeSigDenominator:s.meter.unit,playing:active}})}
 resetClock(){for(const rt of this.instances.values()){rt.until=-Infinity;rt.transportKey=null;rt.tempoEvents?.clear();rt.node.clearEvents?.();const events=[];for(const v of rt.voices){if(v.time>this.audio.ctx.currentTime)continue;if(v.endTick!==null){const time=this.audio.timeAt(v.endTick);clearTimeout(v.timer);v.endTime=time+.1;v.timer=setTimeout(v.expire,Math.max(0,time-this.audio.ctx.currentTime)*1000+200);for(const n of v.notes)events.push({type:'wam-midi',time:Math.max(time,this.audio.ctx.currentTime),data:{bytes:[0x80,n,0]}})}}if(events.length)rt.node.scheduleEvents(...events)}}
 panic(){for(const rt of this.instances.values()){try{rt.node.clearEvents?.();const events=[];for(const v of rt.voices){clearTimeout(v.timer);for(const n of v.notes)events.push({type:'wam-midi',time:this.audio.ctx.currentTime,data:{bytes:[0x80,n,0]}});this.audio.voices.delete(v)}rt.voices.clear();rt.tempoEvents?.clear();this.transport(rt,this.audio.ctx.currentTime,null,false);events.push({type:'wam-midi',time:this.audio.ctx.currentTime,data:{bytes:[0xe0,0,64]}},{type:'wam-midi',time:this.audio.ctx.currentTime,data:{bytes:[0xb0,120,0]}},{type:'wam-midi',time:this.audio.ctx.currentTime,data:{bytes:[0xb0,123,0]}});rt.node.scheduleEvents(...events);if(rt.ref.kind==='instrument')(rt.gate.gain.cancelAndHoldAtTime(this.audio.ctx.currentTime),rt.gate.gain.setTargetAtTime(0,this.audio.ctx.currentTime,.002));this.setValues(rt,rt.ref.params).catch(e=>this.report(e));rt.until=-Infinity}catch{}}}
 disconnectChains(){
  const rows=[...this.chains.values()],destinations=[...this.instances.values()].map(rt=>[rt,rt.destination]);this.chains.clear();for(const row of rows){row.revision++;clearTimeout(row.timer)}
  this.audio.afterAudio(.012,()=>{for(const row of rows)this.detachChain(row);for(const [rt,target]of destinations)if(target)try{rt.gate.disconnect(target);if(rt.destination===target)rt.destination=null}catch{}});
 }
 destroyInstance(rt){clearTimeout(rt.captureTimer);try{if(rt.gui)rt.module?.destroyGui?.(rt.gui)}catch{}if(rt.gate){rt.gate.gain.cancelAndHoldAtTime(this.audio.ctx.currentTime);rt.gate.gain.linearRampToValueAtTime(0,this.audio.ctx.currentTime+.004)}this.audio.afterAudio(.01,()=>{try{rt.node?.destroy?.()}catch{}try{rt.node?.disconnect?.();for(const node of rt.adapterNodes||[])node.disconnect();rt.dc?.disconnect();rt.gate?.disconnect()}catch{}})}
 report(error){this.error=error.message;if(this.lastError!==error.message||Date.now()-this.errorAt>5000){this.lastError=error.message;this.errorAt=Date.now();toast(error.message,'error')}if(typeof renderWamStatus==='function')renderWamStatus()}
}
const wamHost=new WamHost(audio);
const wamOriginalFxBus=SoundEngine.prototype.fxBus;
SoundEngine.prototype.fxBus=function(key,fx,level,pan,target,control){const input=wamOriginalFxBus.call(this,key,fx,level,pan,target,control);if(!control||control.target==='pad')return input;const refs=control.target==='track'?control.track?.plugins:this.getSession?.().instruments[control.inst]?.plugins;return wamHost.chain(key,refs,input,control.target==='track'?null:control.inst,control.track,control.monitor)};
const wamOriginalPlayPad=SoundEngine.prototype.playPad;
SoundEngine.prototype.playPad=function(i,index,pad,time=this.ctx.currentTime,velocity=.83,duration=null,note,track=null,trackIndex=-1,monitor=false){return i?.wam&&!i.mute?wamHost.note(i,index,pad,time,velocity,duration,note,track,monitor):wamOriginalPlayPad.call(this,i,index,pad,time,velocity,duration,note,track,trackIndex,monitor)};
const wamOriginalClear=SoundEngine.prototype.clearBuses;SoundEngine.prototype.clearBuses=function(){wamHost.disconnectChains();return wamOriginalClear.call(this)};
// Plug-in chains are wired to a bus when it is made, so stop still rebuilds buses while chains exist,
// and live-play buses a plug-in still plays into are kept.
const wamOriginalQuiet=SoundEngine.prototype.quietBuses;SoundEngine.prototype.quietBuses=function(){return wamHost.chains.size?this.clearBuses():wamOriginalQuiet.call(this)};
SoundEngine.prototype.keepBus=function(key,b){if(wamHost.chains.has(key))return true;for(const rt of wamHost.instances.values())if(rt.destination===b.input)return true;return false};
const wamOriginalStop=SoundEngine.prototype.stop;SoundEngine.prototype.stop=function(){wamHost.cancelPlay();const result=wamOriginalStop.call(this);wamHost.panic();return result};
const wamOriginalScheduleFx=SoundEngine.prototype.scheduleEffectAutomation;SoundEngine.prototype.scheduleEffectAutomation=function(from,to){wamOriginalScheduleFx.call(this,from,to);wamHost.schedule(from,to)};
const wamOriginalTempo=SoundEngine.prototype.syncTempo;SoundEngine.prototype.syncTempo=function(){const before=this.tempoRevision;wamOriginalTempo.call(this);if(before!==this.tempoRevision)wamHost.resetClock()};
Object.assign(U808,{wamHost,wamSource,wamRefs});
