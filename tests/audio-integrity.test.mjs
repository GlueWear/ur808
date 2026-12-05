import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const base='http://127.0.0.1:46480',port=9294,out=new URL('./artifacts-audio-integrity/',import.meta.url).pathname;
fs.mkdirSync(out,{recursive:true});let chrome,t;const checks=[];
async function until(fn,label){for(let n=0;n<160;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Timed out: '+label)}
async function check(name,expression){const result=await t.eval(expression);checks.push({name,passed:!!result});if(!result)console.log('STATE',await t.eval('JSON.stringify({state:audio.ctx?.state,time:audio.ctx?.currentTime,chains:[...wamHost.chains].map(([key,r])=>({key,edges:r.edges.length,revision:r.revision,signature:r.signature,gain:r.output.gain.value})),errors:integrityErrors})'));assert.ok(result,name);console.log('PASS '+name)}
// Graph cleanup follows audio time, which can pause during device or plug-in startup.
async function settled(name,expression){await until(()=>t.eval(expression),name);await check(name,expression)}
try{
 await fetch(base+'/control',{method:'POST',body:'{"reset":true}'});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-integrity-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);
 await t.call('Page.enable');await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.integrityErrors=[];addEventListener("error",e=>integrityErrors.push(e.message));addEventListener("unhandledrejection",e=>integrityErrors.push(String(e.reason)))'});
 await t.call('Page.navigate',{url:base+'/apps/ur808'});await t.call('Page.bringToFront');await until(()=>t.eval('S.hydrated&&ship.ready'),'studio');
 const native=await t.eval(`(async()=>{
  const report=[],check=(name,passed,detail={})=>report.push({name,passed:!!passed,...detail}),sr=48000;
  const stats=a=>({peak:a.reduce((n,v)=>Math.max(n,Math.abs(v)),0),rms:Math.sqrt(a.reduce((n,v)=>n+v*v,0)/a.length)});
  async function render(fn,seconds=1){const c=new OfflineAudioContext(2,Math.ceil(seconds*sr),sr),e=new SoundEngine(c),p=newProject();e.getSession=()=>p;e.sequenceId=p.sequences[0].id;e.buildMaster();e.setVolume(760);const data=fn(e,c,p);const b=await c.startRendering();return{a:b.getChannelData(0).slice(),r:b.getChannelData(1).slice(),data}}
  for(let type=0;type<5;type++)for(const crush of [0,850]){const r=await render((e,c)=>{const curve=e.effectCurve(900,type,crush);check('distortion '+type+'/'+crush+' maps exact zero to zero',curve[(curve.length-1)/2]===0);e.fxBus('idle',effects({drive:900,driveType:type,crush}),1000,500,e.master)});check('distortion '+type+'/'+crush+' produces exact digital silence without notes',stats(r.a).peak===0)}
  for(const preset of FACTORY_SOUNDS.filter(p=>p.fx?.driveType===3)){const r=await render((e,c,p)=>e.prepare(makeSound(preset.id),0,0,null));check(preset.name+' stays silent when its routing is prepared',stats(r.a).peak===0)}
  const dc=await render((e,c)=>{const source=c.createConstantSource();source.offset.value=.2;source.connect(e.fxBus('dc',effects({drive:500,driveType:3}),1000,500,e.master));source.start(0)});check('native effect routing rejects sustained DC',stats(dc.a.subarray(sr*.7)).peak<1e-6);
  const loud=await render((e,c)=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=220;g.gain.value=2;o.connect(g).connect(e.master);o.start(0)});const top=stats(loud.a).peak;check('overloaded master stays bounded without the old flat ceiling',top>.8&&top<.95&&!loud.a.some(v=>Math.abs(v)>=.94999),{peak:top});
  for(const count of [24,40]){const mix=await render(e=>{const i=makeSound('Analog Sun');for(let n=0;n<count;n++)e.playPad(i,0,n%16,.01,.95,.35,48+n%12)});check(count+'-voice mix remains finite and bounded',mix.a.every(Number.isFinite)&&stats(mix.a).peak<=.95)}
  const at=Math.floor(.138*sr/128)*128/sr,stopped=await render((e,c)=>{const i=makeSound('Analog Sun');i.fx=effects();e.playPad(i,0,0,.01,.85,.8);c.suspend(at).then(()=>{e.stop();return c.resume()})});const n=Math.round(at*sr),jump=Math.abs(stopped.a[n]-stopped.a[n-1]);check('Stop fades a playing waveform instead of severing it',jump<.006&&stats(stopped.a.subarray(sr*.4)).peak<1e-6,{jump});
  const clickReference=await render(e=>{e.getSession().clickLevel=1000;e.click(.01,true)}),clickStopAt=1280/sr,clickStopped=await render((e,c)=>{e.getSession().clickLevel=1000;e.click(.01,true);c.suspend(clickStopAt).then(()=>{e.stop();return c.resume()})});check('Stop fades an active metronome without chopping its waveform',Math.abs(clickStopped.a[1280]-clickReference.a[1280])<.0001&&stats(clickStopped.a.subarray(2400)).peak===0);
  const queued=await render(e=>{e.playPad(makeSound('Analog Sun'),0,0,.4,.8,.2);e.stop()});check('Stop still cancels future notes completely',stats(queued.a).peak===0);
  const volume=await render((e,c,p)=>{p.bpm=120;p.meter={beats:1,unit:4};p.sequences[0].bars=1;e.originTime=0;e.secondsPerTick=60/p.bpm/PPQ;const tr=p.sequences[0].tracks[0]=makeTrack('loop',1);tr.volume=[{tick:0,value:1000},{tick:960,value:200}];const bus=e.volumeBus(tr);bus.node.disconnect();bus.node.connect(c.destination);const s=c.createConstantSource();s.connect(bus.node);s.start(0);e.scheduleTrackVolumes(0,1)});const seam=.5*sr;check('volume loop seam is continuous and reaches its new value within 4 ms',Math.abs(volume.a[seam]-volume.a[seam-1])<.0001&&volume.a[seam+240]>.99,{jump:Math.abs(volume.a[seam]-volume.a[seam-1])});
  const fx=await render((e,c,p)=>{p.bpm=120;p.meter={beats:1,unit:4};p.sequences[0].bars=1;e.originTime=0;e.secondsPerTick=60/p.bpm/PPQ;const tr=p.sequences[0].tracks[0]=makeTrack('pan',1),a={v:1,target:'track',inst:null,pad:null,param:'pan',base:500,points:[{tick:0,value:0},{tick:960,value:1000}]};tr.automation=[a];const pan=c.createStereoPanner(),source=c.createConstantSource();source.connect(pan).connect(c.destination);source.start(0);e.scheduleEffectBinding({param:pan.pan,map:v=>(v-500)/500},tr,a,{seq:p.sequences[0],start:0,end:Infinity},0,1)});check('effect automation also joins smoothly across loop seams',Math.abs(fx.a[seam]-fx.a[seam-1])<.001&&fx.a[seam+240]>.99);
  const p=newProject();p.bpm=120;p.click='off';p.countIn=0;p.meter={beats:1,unit:4};const q=p.sequences[0];q.bars=1;q.tracks[0]=makeTrack('clock',0);q.tracks[0].events=[0,240,480,720].map((tick,n)=>({id:'n'+n,tick,inst:0,pad:0,note:48,len:120,velocity:100}));
  function schedule(times,song=false){const e=new SoundEngine({currentTime:0}),hits=[];e.getSession=()=>p;e.sequenceId=q.id;e.running=true;e.originTime=.01;e.secondsPerTick=60/p.bpm/PPQ;e.scheduledUntil=.01;e.playPad=(i,inst,pad,time)=>hits.push(time);e.click=()=>{};if(song){p.arrangement=[{id:'clip',seq:q.id,repeats:1}];e.playMode='song';e.plan=songPlan(p)}for(const now of times){e.ctx.currentTime=now;e.schedule()}return{e,hits}}
  const clock=schedule([0,.01,.02,.19,.20,.21]);check('a 170 ms main-thread gap preserves the scheduled notes',clock.hits.length===3&&Math.abs(clock.hits[1]-.135)<1e-9,{hits:clock.hits});
  const end=schedule([0,.40,.49],true);check('song end is not cut at the lookahead boundary',end.e.running);end.e.ctx.currentTime=.52;end.e.schedule();check('song stops when its actual hardware-clock boundary passes',!end.e.running);
  const wp=newProject(),we=new SoundEngine(new OfflineAudioContext(2,sr,sr));we.getSession=()=>wp;we.buildMaster();const wi=wp.instruments[1];wi.wam={id:'example'};wi.fx=effects({drive:900,driveType:3,echo:700});const wt=wp.sequences[0].tracks[0]=makeTrack('WAM',1);wt.fx=effects({drive:800});we.soundBus(wi,1,wt);check('legacy native instrument and track effects are bypassed for WAM playback',[...we.buses.values()].every(b=>b.nativeDisabled&&b.effectSettings.drive===0&&b.effectSettings.echo===0)&&wi.fx.drive===900&&wt.fx.drive===800);
  wt.instrument=0;wt.events=[{inst:1}];check('mixed-instrument WAM tracks do not retain hidden native effects',we.nativeEffectsDisabled({target:'track',track:wt}));
  return report;
 })()`);
 for(const row of native){checks.push(row);console.log((row.passed?'PASS ':'FAIL ')+row.name);assert.ok(row.passed,JSON.stringify(row))}

 // Exercise the real bundled effect through the host, including its adapter.
 const effect=await t.eval(`(async()=>{
  const results=[];for(const [level,offset,tone]of [[1,0,true],[0,0,true],[1,.2,false],[1,0,false]]){
   const c=new OfflineAudioContext(2,48000,48000),e=new SoundEngine(c),h=new WamHost(e);e.getSession=()=>S.session;const rt=await h.instance(h.bundled[1],0,null,true);await h.setValues(rt,{level,offset});rt.gate.connect(c.destination);
   if(!tone){c.suspend(.25).then(async()=>{await h.setValues(rt,{offset:.65});await c.resume()});c.suspend(.55).then(async()=>{await h.setValues(rt,{flavor:1,offset:.1});await c.resume()})}if(tone){const o=c.createOscillator(),g=c.createGain();o.frequency.value=220;g.gain.value=.2;o.connect(g).connect(rt.node);o.start(0)}const b=await c.startRendering(),a=b.getChannelData(0);results.push({level,offset,rms:Math.sqrt(a.reduce((n,v)=>n+v*v,0)/a.length),peak:a.reduce((n,v)=>Math.max(n,Math.abs(v)),0)});
  }return results;
 })()`);
 assert.ok(effect[0].rms>.01&&effect[1].peak===0&&effect[2].peak===0&&effect[3].peak===0,JSON.stringify(effect));checks.push({name:'bundled WAM Level mutes and idle Symmetry/Flavor changes stay exactly silent',passed:true,detail:effect});console.log('PASS bundled WAM Level mutes and idle Symmetry/Flavor changes stay exactly silent');

 await t.eval('addTrack();S.inst=1;track().instrument=1;instrument().fx=effects();audio.unlock();audio.prepare(instrument(),S.inst,0,track(),true);liveDown(0,"native-switch");audio.ctx.resume()');
 // A running context can precede device startup; let its clock advance before timing fades.
 await until(()=>t.eval('audio.ctx?.state==="running"&&audio.ctx.currentTime>.05'),'live audio clock');
 await check('native compressor insertion starts a fade before changing the graph','(()=>{instrument().fx.comp=500;audio.updateBuses();return audio.buses.get("i"+S.inst+":"+audio.trackKey(track())+":monitor").switching===true})()');
 await settled('native compressor insertion completes behind a fade','(()=>{const b=audio.buses.get("i"+S.inst+":"+audio.trackKey(track())+":monitor");return !!b.compressor&&!b.switching&&b.gate.gain.value>.99})()');
 await check('native circuit changes also fade before replacing the curve','(()=>{instrument().fx.comp=0;instrument().fx.driveType=3;instrument().fx.drive=400;instrument().fx.crush=200;audio.updateBuses();return audio.buses.get("i"+S.inst+":"+audio.trackKey(track())+":monitor").switching===true})()');
 await settled('native circuit changes settle and remove disabled compressor latency','(()=>{const b=audio.buses.get("i"+S.inst+":"+audio.trackKey(track())+":monitor");return !b.compressor&&!b.switching&&b.gate.gain.value>.99&&b.effectSettings.driveType===3})()');
 await t.eval('stop()');
 await t.eval('addTrack();openEditor();openWamPicker("instrument");loadWamChoice(wamHost.bundled[0])');await until(()=>t.eval('wamHost.gui?.rt.gui'),'Synth-101');
 await t.eval('window.rt=wamHost.gui.rt;window.triggerTrace=[];window.originalEnvelopePost=rt.node.env.port.postMessage.bind(rt.node.env.port);rt.node.env.port.postMessage=(event)=>{if(event.event==="trigger")triggerTrace.push(event);originalEnvelopePost(event)}');
 await check('overlapping descending notes keep last-key priority and retrigger every attack','(()=>{liveDown(14,"high");liveDown(3,"low");return rt.node.currentNote===instrument().pads[3].note&&triggerTrace.length===2&&triggerTrace.every(e=>e.high)})()');
 await check('returning to a held key restores an audible attack','(()=>{liveUp("low");return rt.node.currentNote===instrument().pads[14].note&&triggerTrace.length===3&&triggerTrace.every(e=>e.high)})()');
 await check('final key release sends one envelope release','(()=>{liveUp("high");return rt.node.currentNote===-1&&triggerTrace.length===4&&!triggerTrace[3].high})()');
 await check('same-pitch repeated pads remain owned by the newest key','(()=>{const a=instrument().pads[1],old=a.note;a.note=instrument().pads[0].note;liveDown(0,"same-a");liveDown(1,"same-b");liveUp("same-a");const ok=rt.node.currentNote===a.note;liveUp("same-b");a.note=old;return ok&&rt.node.currentNote===-1})()');
 await check('future plug-in MIDI retains its hardware timestamp','(()=>{const saved=rt.node.scheduleEvents,events=[];rt.node.scheduleEvents=(...a)=>events.push(...a);const at=audio.ctx.currentTime+.1;try{wamHost.dispatchMidi(rt,[{type:"wam-midi",time:at,data:{bytes:[144,60,100]}}],true)}finally{rt.node.scheduleEvents=saved}return events.length===1&&events[0].time===at})()');
 await check('native effects stay disabled while the plug-in controls remain accessible','(()=>{instrument().fx.drive=900;track().fx.drive=900;audio.prepare(instrument(),S.inst,0,track(),true);S.editorView="fx";S.scope="track";renderEditor();return $("editorGroups").hidden&&!$("editorPlugin").disabled&&[...audio.buses.values()].filter(b=>b.control?.track===track()).every(b=>b.nativeDisabled)})()');
 await t.eval('S.scope="instrument";openWamPicker("effect");loadWamChoice(wamHost.bundled[1])');await until(()=>t.eval('wamHost.gui?.ref.kind==="effect"'),'effect');
 await t.eval('window.fxRef=wamHost.gui.ref;window.chainKey="i"+S.inst+":"+audio.trackKey(track())+":monitor";liveDown(0,"chain");window.chainInput=wamHost.chains.get(chainKey).input');
 await t.eval('fxRef.bypass=true;audio.updateBuses()');
 await settled('bypass retains the insertion point and completes its faded transition','wamHost.chains.get(chainKey).input===chainInput&&wamHost.chains.get(chainKey).edges.length===2');
 await t.eval('fxRef.bypass=false;audio.updateBuses();fxRef.bypass=true;audio.updateBuses();fxRef.bypass=false;audio.updateBuses()');
 await settled('rapid effect changes leave one valid route','wamHost.chains.get(chainKey).input===chainInput&&wamHost.chains.get(chainKey).edges.length===3');
 await t.eval('stop()');
 await settled('Stop clears voices, chains and audio buses after their fades','!audio.voices.size&&!audio.buses.size&&!wamHost.chains.size&&[...wamHost.instances.values()].every(r=>!r.voices.size)');
 await check('audio checks caused no browser exceptions','integrityErrors.length===0');
 console.log('PASS '+checks.length+' audio-integrity checks');
}finally{fs.writeFileSync(out+'results.json',JSON.stringify(checks,null,2)+'\n');if(t)try{await t.call('Browser.close')}catch{}chrome?.kill()}
