import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const root=new URL('../',import.meta.url).pathname;
const out=root+'tests/artifacts-drum-timing/';
const port=9330;
const source=['model','session','design','project','factory','factory-design','audio','synthesis','clock','automation-audio']
 .map(name=>fs.readFileSync(root+'ui/'+name+'.js','utf8')).join('\n');
fs.mkdirSync(out,{recursive:true});
let chrome,tab;
try{
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),[
  '--headless=new','--mute-audio','--disable-gpu','--no-first-run',
  '--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-drum-timing-'+Date.now(),'about:blank'
 ],{stdio:'ignore'});
 for(let n=0;n<150;n++){
  try{if((await fetch('http://127.0.0.1:'+port+'/json/version')).ok)break}catch{}
  await wait(60);
 }
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
 tab=new Tab(page.webSocketDebuggerUrl,out);
 const report=await tab.eval(`(async()=>{${source}
  const results=[],sr=48000;
  const check=(name,passed,details={})=>results.push({name,passed:!!passed,...details});
  const stats=a=>{let sum=0,peak=0,finite=true;for(const v of a){sum+=v*v;peak=Math.max(peak,Math.abs(v));finite&&=Number.isFinite(v)}return{rms:Math.sqrt(sum/a.length),peak,finite}};
  const render=async(sound,pad,lead,base=0,monitor=false)=>{
   const c=new OfflineAudioContext(2,Math.ceil((base+lead+1.6)*sr),sr),e=new SoundEngine(c),p=newProject();
   p.instruments[0]=copy(sound);const q=p.sequences[0],track=q.tracks[0]=makeTrack('Drums',0);
   e.getSession=()=>p;e.sequenceId=q.id;e.buildMaster();e.setVolume(760);
   let rendering;if(base){const paused=c.suspend(base);rendering=c.startRendering();await paused}
   const start=c.currentTime+lead;
   e.playPad(p.instruments[0],0,pad,start,105/127,.18,48,track,0,monitor);
   if(base)await c.resume();else rendering=c.startRendering();
   const buffer=await rendering,a=buffer.getChannelData(0),from=Math.round(start*sr),to=Math.min(a.length,from+sr*.9);
   return{...stats(a.subarray(from,to)),before:stats(a.subarray(0,Math.max(1,from-1))).peak};
  };
  const kit=makeSound('Dust & Tape Drum Kit');
  for(const [pad,name]of [[32,'Tape Thump'],[33,'Dusty Rim']])for(const base of [0,1]){
   const live=await render(kit,pad,.005,base,true);
   check(name+' live hit is audible at clock '+base,live.finite&&live.rms>.001&&live.peak<=.95,live);
   for(const lead of [.15,.3]){
    const playback=await render(kit,pad,lead,base),db=20*Math.log10(playback.rms/live.rms);
    check(name+' preserves live loudness with '+lead+' s scheduling at clock '+base,playback.finite&&Math.abs(db)<1&&playback.peak<=.95,{db,...playback});
    check(name+' has no sound before its scheduled hit at clock '+base+'/'+lead,playback.before<.00001,{peak:playback.before});
   }
  }
  // Exercise saved pre-design patches as well as the current drum engines.
  for(const name of ['Tape Thump','Dusty Rim','Closed Circuit','Clipped Hands','Low Tom','Wood Block'])for(const legacy of [false,true]){
   const sound=makeSound(name);sound.fx=effects();if(legacy){delete sound.patch.design;for(const pad of sound.pads)if(pad.patch)delete pad.patch.design}
   const live=await render(sound,0,.005),playback=await render(sound,0,.15),db=20*Math.log10(playback.rms/live.rms);
   check((legacy?'Legacy ':'Designed ')+name+' is independent of scheduling lead',live.rms>.0001&&playback.finite&&Math.abs(db)<1&&playback.peak<=.95,{db,liveRms:live.rms,playbackRms:playback.rms});
  }
  // Run the actual sequencer through two loops using its hardware-clock lookahead.
  const p=newProject();p.bpm=88;p.click='off';p.instruments[0]=kit;
  const q=p.sequences[0];q.bars=2;const track=q.tracks[0]=makeTrack('Recorded drums',0);
  track.events=[[0,32,240],[480,32,308],[960,33,240],[2400,32,345],[2880,33,368],[3840,32,240],[4320,32,308],[4800,33,323],[6240,33,180],[6480,33,176],[6960,33,165],[7200,33,165]]
   .map(([tick,pad,len],n)=>({id:'hit-'+n,inst:0,pad,note:48,tick,len,velocity:105}));
  const loop=sequenceTicks(p,q),secondsPerTick=60/p.bpm/PPQ,origin=.2,seconds=origin+2*loop*secondsPerTick+.4;
  const c=new OfflineAudioContext(2,Math.ceil(seconds*sr),sr),e=new SoundEngine(c);
  e.getSession=()=>p;e.sequenceId=q.id;e.buildMaster();e.setVolume(760);e.running=true;e.originTime=origin;e.secondsPerTick=secondsPerTick;e.scheduledUntil=origin;
  const hits=[],play=e.playPad.bind(e);e.playPad=(...args)=>{hits.push({pad:args[2],time:args[3]});return play(...args)};
  const pauses=[];for(let at=.1;at<seconds-.15;at+=.1)pauses.push(c.suspend(at).then(()=>{e.schedule();return c.resume()}));
  e.schedule();const b=await c.startRendering();await Promise.all(pauses);const a=b.getChannelData(0);
  const snares=hits.filter(hit=>hit.pad===33&&hit.time<origin+2*loop*secondsPerTick);
  check('Two sequencer loops retain all 14 recorded snares',snares.length===14,{count:snares.length});
  for(const [n,hit]of snares.entries()){
   const onset=Math.round(hit.time*sr),r=stats(a.subarray(onset,onset+Math.round(.08*sr)));
   check('Recorded snare '+(n+1)+' produces audible playback',r.finite&&r.rms>.01&&r.peak<=.95,r);
  }
  check('Sequenced drum output is finite and bounded',a.every(Number.isFinite)&&stats(a).peak<=.95,stats(a));
  return results;
 })()`);
 fs.writeFileSync(out+'results.json',JSON.stringify(report,null,2)+'\n');
 for(const row of report)console.log((row.passed?'PASS ':'FAIL ')+row.name+(row.passed?'':' '+JSON.stringify(row)));
 assert.ok(report.every(row=>row.passed),JSON.stringify(report.filter(row=>!row.passed),null,2));
 console.log('PASS '+report.length+' drum timing checks');
}finally{tab?.ws.close();chrome?.kill('SIGTERM')}
