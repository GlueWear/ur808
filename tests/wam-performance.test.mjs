import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const base='http://127.0.0.1:46480',port=9287;
const out=new URL('./artifacts-wam-performance/',import.meta.url).pathname;
fs.mkdirSync(out,{recursive:true});
const checks=[];let chrome,t,audioResult;
async function until(fn,label){for(let n=0;n<150;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Timed out: '+label)}
async function check(name,code){const passed=!!await t.eval(code);checks.push({name,passed});console.log((passed?'PASS ':'FAIL ')+name);assert.ok(passed,name)}
async function key(index,type){const value=await t.eval('KEYS['+index+']');return t.call('Input.dispatchKeyEvent',{type:type==='keydown'?'keyDown':'keyUp',key:value,code:value===','?'Comma':'Key'+value.toUpperCase(),windowsVirtualKeyCode:value===','?188:value.toUpperCase().charCodeAt(0),modifiers:0,...(type==='keydown'?{text:value,unmodifiedText:value}:{})})}
try{
 await fetch(base+'/control',{method:'POST',body:'{"reset":true}'});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-wam-performance-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);
 await t.call('Page.enable');await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.errors=[];addEventListener("error",e=>errors.push(e.message));addEventListener("unhandledrejection",e=>errors.push(String(e.reason)))'});
 await t.size(1000,900);await t.call('Page.navigate',{url:base+'/apps/ur808'});await until(()=>t.eval('S.hydrated&&ship.ready'),'studio');
 await t.eval('addTrack();openEditor();openWamPicker("instrument");loadWamChoice(wamHost.bundled[0])');
 await until(()=>t.eval('S.mode==="plugin"&&wamHost.gui?.rt.gui'),'Synth-101');
 await t.eval('window.rt=wamHost.gui.rt;window.midiTrace=[];window.originalMIDI=rt.node.processMIDIEvents;rt.node.processMIDIEvents=function(events){for(const e of events)midiTrace.push({bytes:e.event,at:performance.now()});return originalMIDI.call(this,events)};document.activeElement?.blur()');
 await until(()=>t.eval('audio.ctx.state==="running"'),'audio activation');await wait(250);

 await key(14,'keydown');await check('first keyboard note reaches the bundled synth synchronously','rt.node.currentNote===instrument().pads[14].note');
 await key(3,'keydown');await check('overlapping descending notes use the last key pressed','rt.node.currentNote===instrument().pads[3].note&&rt.voices.size===1');
 await key(3,'keyup');await check('releasing the newer note restores the still-held key','rt.node.currentNote===instrument().pads[14].note&&rt.voices.size===1');
 await key(14,'keyup');await check('releasing every key clears the synth and host voices','rt.node.currentNote===-1&&!rt.voices.size&&!holds.size');
 await key(13,'keydown');await key(2,'keydown');await key(13,'keyup');await check('releasing an older key does not interrupt the current lower note','rt.node.currentNote===instrument().pads[2].note&&rt.voices.size===1');await key(2,'keyup');

 await check('64 quick overlapping keyboard notes all reach the right pitch',`(async()=>{
  let previous=null;const wrong=[];window.dispatchDelays=[];
  const order=[15,0,14,1,13,2,12,3,11,4,10,5,9,6,8,7];for(let n=0;n<64;n++){
   const index=order[n%16],at=performance.now();
   dispatchEvent(new KeyboardEvent('keydown',{key:KEYS[index],bubbles:true,cancelable:true}));
   const delivered=midiTrace.at(-1);dispatchDelays.push(delivered.at-at);
   if(rt.node.currentNote!==instrument().pads[index].note)wrong.push(n);
   if(previous!==null&&previous!==index)dispatchEvent(new KeyboardEvent('keyup',{key:KEYS[previous],bubbles:true}));
   previous=index;await new Promise(r=>setTimeout(r,12));
  }
  releaseAll();return !wrong.length&&rt.node.currentNote===-1&&!rt.voices.size&&!holds.size;
 })()`);
 await check('keyboard autorepeat does not add another note-on',`(()=>{
  liveDown(0,'k0');const before=midiTrace.length;
  dispatchEvent(new KeyboardEvent('keydown',{key:KEYS[0],repeat:true,bubbles:true}));
  const ok=midiTrace.length===before&&holds.size===1;liveUp('k0');return ok;
 })()`);
 await check('mono instruments emit one note even when a pad has a chord',`(()=>{
  const p=instrument().pads[0],chord=p.chord;p.chord='seventh';const before=midiTrace.length;liveDown(0,'chord');
  const on=midiTrace.slice(before).filter(e=>e.bytes[0]===144);liveUp('chord');p.chord=chord;return on.length===1;
 })()`);
 await check('unrecognized packages keep the standard WAM event path',`(()=>{
  let direct=false,queued=[];const fake={ref:{...instrument().wam,hash:'0'.repeat(64)},node:{processMIDIEvents:()=>direct=true,scheduleEvents:(...events)=>queued.push(...events)}};
  wamHost.dispatchMidi(fake,[{type:'wam-midi',time:audio.ctx.currentTime,data:{bytes:[144,60,100]}}],true);return !direct&&queued.length===1;
 })()`);
 await check('future MIDI keeps its AudioContext timestamp and scheduler',`(()=>{
  let queued=[];const node=rt.node,original=node.scheduleEvents;node.scheduleEvents=(...events)=>queued.push(...events);
  const time=audio.ctx.currentTime+.1,before=midiTrace.length;try{wamHost.dispatchMidi(rt,[{type:'wam-midi',time,data:{bytes:[144,60,100]}}],true)}finally{node.scheduleEvents=original}
  return midiTrace.length===before&&queued.length===1&&queued[0].time===time;
 })()`);

 // Capture rendered audio in memory, at the worklet clock. No audio file is
 // created and no data goes to the ship. Each pulse must produce real output.
 audioResult=await t.eval(`(async()=>{
  await wamHost.setValues(rt,{envAttack:0,envDecay:.15,envSustain:.7,envRelease:0,filterFreq:.65,portamentoMode:0});
  const name='ur808-onset-'+Date.now(),source=\`class Capture extends AudioWorkletProcessor{
   constructor(){super();this.blocks=[];this.start=null;this.recording=false;this.port.onmessage=e=>{
    if(e.data==='start'){this.blocks=[];this.start=null;this.recording=true;this.port.postMessage('ready')}
    if(e.data==='stop'){this.recording=false;const data=new Float32Array(this.blocks.reduce((n,b)=>n+b.length,0));let at=0;for(const b of this.blocks){data.set(b,at);at+=b.length}this.port.postMessage({start:this.start,data},[data.buffer])}
   }}
   process(inputs){if(this.recording&&inputs[0]?.[0]){if(this.start===null)this.start=currentTime;this.blocks.push(new Float32Array(inputs[0][0]))}return true}
  }registerProcessor('\${name}',Capture)\`;
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));try{await audio.ctx.audioWorklet.addModule(url)}finally{URL.revokeObjectURL(url)}
  const node=new AudioWorkletNode(audio.ctx,name),silent=audio.ctx.createGain();silent.gain.value=0;rt.gate.connect(node);node.connect(silent).connect(audio.ctx.destination);
  const ready=new Promise(r=>node.port.onmessage=()=>r());node.port.postMessage('start');await ready;
  const pulses=[];for(let n=0;n<24;n++){const index=n%16,on=audio.ctx.currentTime;liveDown(index,'pulse');await new Promise(r=>setTimeout(r,25));liveUp('pulse');pulses.push({on,off:audio.ctx.currentTime});await new Promise(r=>setTimeout(r,30))}
  await new Promise(r=>setTimeout(r,60));const result=new Promise(r=>node.port.onmessage=e=>r(e.data));node.port.postMessage('stop');const captured=await result;
  rt.gate.disconnect(node);node.disconnect();silent.disconnect();node.port.close();
  const rate=audio.ctx.sampleRate,results=pulses.map(p=>{
   const from=Math.max(0,Math.round((p.on-captured.start)*rate)),to=Math.min(captured.data.length,Math.round((p.off-captured.start)*rate));
   let first=null,peak=0;for(let i=from;i<to;i++){const v=Math.abs(captured.data[i]);peak=Math.max(peak,v);if(first===null&&v>.001)first=captured.start+i/rate}
   return{...p,peak,onsetMs:first===null?null:Math.max(0,(first-p.on)*1000)};
  });return{sampleRate:rate,pulses:results,dispatchDelays};
 })()`);
 assert.equal(audioResult.pulses.length,24);assert.ok(audioResult.pulses.every(p=>p.onsetMs!==null&&p.peak>.001),'Every short note must render audio');
 checks.push({name:'all 24 short staccato notes produce rendered audio',passed:true});console.log('PASS all 24 short staccato notes produce rendered audio');
 assert.ok(Math.max(...audioResult.pulses.map(p=>p.onsetMs))<40,'Rendered onset must stay under 40 ms');checks.push({name:'all measured short-note render onsets stay below 40 ms',passed:true});

 for(const [width,height,mobile]of [[1280,900,false],[1000,900,false],[760,760,false],[390,844,true],[844,390,true]]){
  await t.size(width,height,mobile);await t.eval('setWamGuiFit(true)');await wait(90);
  const label=width+'×'+height;
  await check('FIT shows both complete editor edges at '+label,`(()=>{
   const g=rt.gui.getBoundingClientRect(),v=$('wamGuiViewport').getBoundingClientRect(),f=$('wamGuiFrame').getBoundingClientRect();
   return g.left>=v.left-.5&&g.right<=v.right+.5&&g.bottom<=v.bottom+.5&&Math.abs(g.width/g.height-1170/230)<.02&&Math.abs(f.width-g.width)<1&&$('wamGuiViewport').scrollWidth<=$('wamGuiViewport').clientWidth+1;
  })()`);
  await check('transport remains visible at '+label,'$("play").getBoundingClientRect().bottom<=innerHeight&&$("wamWorkspace").getBoundingClientRect().right<=innerWidth');
  if(width===1000||width===390)await t.shot('fit-'+width);
  await t.eval('$("wamParameterToggle").click()');await wait(90);
  await check('editor refits beside parameters at '+label,'rt.gui.getBoundingClientRect().right<=$("wamGuiViewport").getBoundingClientRect().right+.5&&$("wamParameterPanel").getBoundingClientRect().height>0');
  await t.eval('$("wamParameterToggle").click()');
 }
 await t.size(760,760);await t.eval('setWamGuiFit(false)');await wait(70);
 await check('100% starts at a reachable left edge without shrinking the panel','Math.abs(rt.gui.getBoundingClientRect().width-1170)<1&&rt.gui.getBoundingClientRect().left>=$("wamGuiViewport").getBoundingClientRect().left');
 await t.eval('$("wamGuiViewport").scrollLeft=9999');await check('100% scrolls to the complete right edge','rt.gui.getBoundingClientRect().right<=$("wamGuiViewport").getBoundingClientRect().right+1');
 await t.eval('setWamGuiFit(true)');await wait(70);await check('returning to FIT resets horizontal scroll','$("wamGuiViewport").scrollLeft===0&&rt.gui.getBoundingClientRect().width<1170');
 await t.size(1000,900);
 const fader=await t.eval('(()=>{const r=rt.gui.shadowRoot.querySelector(".Fader svg").getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,before:rt.node.paramMgr.getParamValue("oscMod")}})()');
 for(const [type,y]of [['mouseMoved',fader.y],['mousePressed',fader.y],['mouseMoved',fader.y-30],['mouseReleased',fader.y-30]])await t.call('Input.dispatchMouseEvent',{type,x:fader.x,y,button:'left',buttons:type==='mousePressed'||type==='mouseMoved'?1:0,clickCount:1});
 await wait(100);await check('the fitted author GUI still accepts real fader drags','rt.node.paramMgr.getParamValue("oscMod")>'+fader.before);
 await t.eval('window.originalRef=instrument().wam;closeWamEditor(true);openWamPicker("effect");loadWamChoice(wamHost.bundled[1])');await until(()=>t.eval('wamHost.gui?.ref.kind==="effect"'),'effect editor');await wait(100);
 await check('the bundled effect editor keeps its complete native panel','(()=>{const g=wamHost.gui.rt.gui.getBoundingClientRect(),v=$("wamGuiViewport").getBoundingClientRect();return g.left>=v.left&&g.right<=v.right})()');
 await t.eval('closeWamEditor(true);openWamEditor(originalRef)');await until(()=>t.eval('wamHost.gui?.ref===originalRef'),'reopened synth');await wait(100);
 await check('reopening restores fitted layout without stale observers','wamHost.gui.fit&&wamHost.gui.rt.gui.getBoundingClientRect().right<=$("wamGuiViewport").getBoundingClientRect().right+.5');
 await t.key('4');await check('4 closes the editor and its layout observer','S.mode==="sequence"&&!wamHost.gui&&$("wamWorkspace").hidden');
 await check('no browser errors or observer resize loops','errors.length===0');
 fs.writeFileSync(out+'/results.json',JSON.stringify({checks,audio:audioResult},null,2)+'\n');
 console.log('PASS '+checks.length+' WAM playability/layout checks; largest rendered onset '+Math.max(...audioResult.pulses.map(p=>p.onsetMs)).toFixed(2)+' ms');
}catch(e){if(t)try{console.log('DIAGNOSTICS',await t.eval('(()=>{const g=rt.gui.getBoundingClientRect(),v=$("wamGuiViewport").getBoundingClientRect(),f=$("wamGuiFrame").getBoundingClientRect();return{errors,mode:S.mode,error:wamHost.error,holds:holds.size,gui:{left:g.left,right:g.right,width:g.width,height:g.height,offset:rt.gui.offsetWidth,scroll:rt.gui.scrollWidth},viewport:{left:v.left,right:v.right,width:v.width,height:v.height,scroll:$("wamGuiViewport").scrollWidth,client:$("wamGuiViewport").clientWidth},frame:{width:f.width,height:f.height}}})()'));await t.shot('failure')}catch{}throw e}
finally{if(t)try{await t.call('Browser.close')}catch{}chrome?.kill()}
