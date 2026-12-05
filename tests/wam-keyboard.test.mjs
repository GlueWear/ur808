import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';
const base='http://127.0.0.1:46480',port=9295,out=new URL('./artifacts-wam-keyboard/',import.meta.url).pathname;
fs.mkdirSync(out,{recursive:true});const results=[];let chrome,t;
async function until(fn,label){for(let n=0;n<180;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Timed out: '+label)}
async function check(name,expression){const result=await t.eval(expression);results.push({name,passed:!!result});assert.ok(result,name);console.log('PASS '+name)}
try{
 await fetch(base+'/control',{method:'POST',body:'{"reset":true}'});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-wam-keyboard-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);t.eval=async expression=>{const r=await t.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(r.result?.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result.result.value};
 await t.call('Page.enable');await t.call('Page.bringToFront');await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.keyboardErrors=[];addEventListener("error",e=>keyboardErrors.push(e.message));addEventListener("unhandledrejection",e=>keyboardErrors.push(String(e.reason)))'});
 await t.call('Page.navigate',{url:base+'/apps/ur808'});await t.call('Page.bringToFront');await t.call('Emulation.setFocusEmulationEnabled',{enabled:true});await until(()=>t.eval('S.hydrated&&ship.ready'),'studio');
 await t.eval('addTrack();openEditor();openWamPicker("instrument");loadWamChoice(wamHost.bundled[0])');await until(()=>t.eval('wamHost.gui?.rt.gui'),'Synth-101');await t.eval('window.rt=wamHost.gui.rt;document.activeElement?.blur();audio.ctx.resume()');
 await check('the factory sound retains its default percussive envelope','rt.node.paramMgr.getParamValue("envSustain")===0&&rt.node.paramMgr.getParamValue("envAttack")===0');
 await t.eval(`window.captureKeys=async function(label){
  releaseAll();await audio.ctx.resume();const initial=audio.ctx.currentTime;await new Promise(r=>setTimeout(r,40));if(audio.ctx.currentTime<=initial)throw Error('Audio hardware clock is not advancing.');
  const id='ur808-keyboard-'+Date.now(),code=\`class Capture extends AudioWorkletProcessor{
   constructor(){super();this.a=[];this.e=[];this.start=null;this.active=false;this.port.onmessage=m=>{if(m.data==='start'){this.a=[];this.e=[];this.start=null;this.active=true;this.port.postMessage('ready')}else if(m.data==='stop'){this.active=false;const join=blocks=>{const a=new Float32Array(blocks.length*128);blocks.forEach((b,n)=>a.set(b,n*128));return a};const a=join(this.a),e=join(this.e);this.port.postMessage({start:this.start,a,e},[a.buffer,e.buffer])}}}
   process(inputs){if(this.active){if(this.start===null)this.start=currentTime;this.a.push(new Float32Array(inputs[0]?.[0]||128));this.e.push(new Float32Array(inputs[1]?.[0]||128))}return true}
  }registerProcessor('\${id}',Capture)\`;
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));try{await audio.ctx.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
  const capture=new AudioWorkletNode(audio.ctx,id,{numberOfInputs:2}),silent=audio.ctx.createGain();silent.gain.value=0;audio.analyser.connect(capture,0,0);rt.node.env.connect(capture,0,1);capture.connect(silent).connect(audio.ctx.destination);
  const ready=new Promise(r=>capture.port.onmessage=()=>r());capture.port.postMessage('start');await ready;
  const notes=[],keys=[15,0,14,1,13,2,12,3,11,4,10,5,9,6,8,7];let prior=null;
  const key=(type,index)=>dispatchEvent(new KeyboardEvent(type,{key:KEYS[index],code:'Key'+KEYS[index].toUpperCase(),bubbles:true,cancelable:true}));
  for(let n=0;n<32;n++){const index=keys[n%keys.length],on=audio.ctx.currentTime;key('keydown',index);notes.push({index,on,pitch:rt.node.currentNote,expected:instrument().pads[index].note});await new Promise(r=>setTimeout(r,4));if(prior!==null)key('keyup',prior);prior=index;await new Promise(r=>setTimeout(r,44))}
  if(prior!==null)key('keyup',prior);await new Promise(r=>setTimeout(r,80));const done=new Promise(r=>capture.port.onmessage=m=>r(m.data));capture.port.postMessage('stop');const data=await done;
  audio.analyser.disconnect(capture);rt.node.env.disconnect(capture);capture.disconnect();silent.disconnect();capture.port.close();
  const rate=audio.ctx.sampleRate,measured=notes.map((note,n)=>{const from=Math.max(0,Math.round((note.on-data.start)*rate)),to=Math.min(data.a.length,Math.round(((notes[n+1]?.on??note.on+.045)-data.start)*rate));let peak=0,envPeak=0,first=null;for(let j=from;j<to;j++){peak=Math.max(peak,Math.abs(data.a[j]));envPeak=Math.max(envPeak,data.e[j]);if(first===null&&Math.abs(data.a[j])>.001)first=j/rate+data.start}return{...note,peak,envPeak,onsetMs:first===null?null:Math.max(0,(first-note.on)*1000)}});
  return{label,notes:measured,missing:measured.filter(n=>n.peak<.001||n.envPeak<.5),maxOnset:Math.max(...measured.map(n=>n.onsetMs??Infinity))};
 }`);
 for(const view of ['editor','main','playing']){
  if(view==='main')await t.eval('goMain()');if(view==='playing')await t.eval('play()');
  const report=await t.eval('captureKeys('+JSON.stringify(view)+')');fs.writeFileSync(out+view+'.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({view,missing:report.missing.length,maxOnset:report.maxOnset}));
  assert.equal(report.missing.length,0,'Every overlapping keyboard note must make a fresh audible attack in '+view);assert.ok(report.notes.every(n=>n.pitch===n.expected),'Last pressed pitch must reach the synth immediately');assert.ok(report.maxOnset<25,'Default patch note onset must remain under 25 ms');
  results.push({name:'32 default-patch notes stay audible and responsive in '+view,passed:true,maxOnset:report.maxOnset});
 }
 const envelope=await t.eval(`(async()=>{
  const rate=48000,c=new OfflineAudioContext(1,rate,rate);await c.audioWorklet.addModule('/apps/ur808/wam/v2/synth101/EnvelopeGeneratorProcessor.js');const env=new AudioWorkletNode(c,'envelope-generator-processor',{outputChannelCount:[1]});for(const [id,value]of Object.entries({attackTime:.02,decayTime:.02,sustain:.8,releaseTime:.2}))env.parameters.get(id).value=value;env.connect(c.destination);
  for(const [high,time]of [[true,.01],[true,.30],[false,.50],[true,.52],[false,.65]])env.port.postMessage({event:'trigger',high,time});await new Promise(r=>setTimeout(r,20));const b=await c.startRendering(),a=b.getChannelData(0),seams=[.30,.52].map(time=>{const n=Math.floor(time*rate);let jump=0;for(let j=n-5;j<n+130;j++)jump=Math.max(jump,Math.abs(a[j]-a[j-1]));return{time,jump,before:a[n-2],after:a[n+2]}});return{seams,finite:a.every(v=>Number.isFinite(v)&&v>=0&&v<=1),tail:Math.max(...a.subarray(47000))};
 })()`);
 assert.ok(envelope.finite&&envelope.tail<.00001&&envelope.seams.every(s=>s.jump<.005),JSON.stringify(envelope));results.push({name:'retriggering a sustained or releasing envelope preserves waveform continuity',passed:true,detail:envelope});console.log('PASS envelope continuity on retrigger and return to silence');
 await check('old immutable routes stay intact while the hosted synth uses v2','Promise.all([fetch("/apps/ur808/wam/v1/synth101/EnvelopeGeneratorProcessor.js").then(r=>r.text()),fetch("/apps/ur808/wam/v2/synth101/EnvelopeGeneratorProcessor.js").then(r=>r.text())]).then(([old,next])=>old.includes("this.currentValue = 0;\\n                this.targetValue")&&!next.includes("this.currentValue = 0;\\n                this.targetValue")&&wamHost.isBundled(instrument().wam).local.includes("/v2/"))');
 await t.eval('stop()');await check('all held keys and live voices release','!holds.size&&[...wamHost.instances.values()].every(r=>!r.voices.size)');await check('no keyboard/audio browser errors','keyboardErrors.length===0');
 console.log('PASS default-patch keyboard regression in editor, MAIN and during playback');
}finally{fs.writeFileSync(out+'results.json',JSON.stringify(results,null,2)+'\n');if(t)try{await t.call('Browser.close')}catch{}chrome?.kill()}
