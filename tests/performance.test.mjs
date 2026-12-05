import {Tab} from './cdp.mjs';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';

const BASE='http://127.0.0.1:46480',DEBUG=9272,OUT=new URL('./artifacts-navigation/',import.meta.url).pathname,results=[];
fs.mkdirSync(OUT,{recursive:true});
let t,chrome;
const check=(test,passed)=>{results.push({test,passed:!!passed});console.log((passed?'PASS ':'FAIL ')+test);assert.ok(passed,test)};
async function until(fn){for(let n=0;n<150;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Condition timed out')}
async function up(key){await t.call('Input.dispatchKeyEvent',{type:'keyUp',key,code:'Key'+key.toUpperCase(),windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)});await wait(35)}
const signal='(()=>{const a=new Float32Array(audio.analyser.fftSize);audio.analyser.getFloatTimeDomainData(a);return Math.sqrt(a.reduce((n,v)=>n+v*v,0)/a.length)})()';

try{
 await fetch(BASE+'/control',{method:'POST',body:JSON.stringify({reset:true})});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--disable-gpu','--no-first-run','--remote-debugging-port='+DEBUG,'--user-data-dir=/private/tmp/ur808-performance-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+DEBUG+'/json/version')).ok);
 const target=await(await fetch('http://127.0.0.1:'+DEBUG+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(target.webSocketDebuggerUrl,OUT);
 await t.call('Page.enable');await t.call('Runtime.enable');await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.__errors=[];addEventListener("error",e=>__errors.push(e.message));addEventListener("unhandledrejection",e=>__errors.push(String(e.reason)))'});
 await t.size(1280,900);await t.call('Page.navigate',{url:BASE+'/apps/ur808'});await until(()=>t.eval('U808.ship.ready&&S.hydrated'));
 await t.key('F1');await t.eval('S.session.instruments[1]=makeSound("Analog Sun");selectInstrument(1);instrument().mode="mono";instrument().patch.extra.attack=0;instrument().patch.extra.release=0;instrument().patch.extra.sustain=900;instrument().patch.design.amp={attack:0,decay:100,sustain:900,release:0};instrument().patch.design.filter.release=0;instrument().fx=effects();S.session.countIn=0;S.session.click="off";track().quantize=0;changed()');
 await t.key('q',true);await wait(70);await t.eval('window.first=holds.get("k0").voice');await t.key('w',true);await wait(70);await up('w');await wait(80);
 check('mono key return creates a new voice for the earlier held pitch',await t.eval('holds.get("k0").voice!==first&&holds.get("k0").active&&holds.get("k0").pad===0'));
 check('the resumed mono voice produces actual audio',await t.eval(signal)>.0001);
 await up('q');await wait(200);check('releasing the final held key returns to silence',await t.eval(signal)<.00001);

 await t.key('q',true);await t.key('w',true);await t.key('e',true);await up('q');await up('e');
 check('releasing the newest key returns to the most recent key still held',await t.eval('holds.size===1&&holds.get("k1").active&&holds.get("k1").voice.endTime>audio.ctx.currentTime+1'));
 await up('w');
 await t.key('q',true);await t.key('w',true);await t.call('Runtime.evaluate',{expression:'window.dispatchEvent(new Event("blur"))'});
 check('window blur clears held keys without reviving an earlier voice',await t.eval('holds.size===0'));await up('q');await up('w');
 await t.key('q',true);await t.key('w',true);await t.key('0');
 check('changing pad banks releases the full held-key stack',await t.eval('holds.size===0&&memory().bank===1'));await up('q');await up('w');await t.eval('selectBank(0)');

 await t.size(390,844,true);const points=await t.eval('[0,1].map((n)=>{const r=padButtons[n].getBoundingClientRect();return{id:n+11,x:r.x+r.width/2,y:r.y+r.height/2,force:.8}})');
 await t.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});await wait(60);await t.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});await wait(60);
 check('multi-touch pads share mono last-key priority',await t.eval('holds.size===2&&[...holds.values()].find(h=>h.pad===1).active&&!([...holds.values()].find(h=>h.pad===0).active)'));
 await t.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[points[1]]});await wait(80);
 check('lifting the newer touch restores the earlier finger-held pad',await t.eval('holds.size===1&&[...holds.values()][0].pad===0&&[...holds.values()][0].active')&&await t.eval(signal)>.0001);
 await t.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(120);check('all touch releases clear the mono stack',await t.eval('holds.size===0'));
 await t.key('q',true);await t.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[1]]});await t.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(70);
 check('touch and keyboard keys use one consistent held-note priority',await t.eval('holds.size===1&&holds.get("k0").active')&&await t.eval(signal)>.0001);await up('q');

 await t.size(1280,900);await t.click('#record');await t.click('#play');await until(()=>t.eval('audio.tickAt()>0'));await t.key('q',true);await wait(70);await t.key('w',true);await wait(70);await up('w');await wait(90);await up('q');await t.click('#stop');
 const notes=await t.eval('track().events.map(e=>({pad:e.pad,tick:e.tick,len:e.len,inst:e.inst}))');
 check('recording captures original, interrupting and resumed mono notes',notes.length===3&&notes.map(e=>e.pad).join(',')==='0,1,0'&&notes.every(e=>e.inst===1&&e.len>50));
 check('recorded mono lengths end at each handoff instead of overlapping',notes.length===3&&notes[0].tick+notes[0].len<=notes[1].tick+5&&notes[1].tick+notes[1].len<=notes[2].tick+5);
 check('recorded mono return remains valid saved project data',await t.eval('normalizeProject(S.session).sequences[0].tracks[0].events.length===3'));

 await t.eval('instrument().mode="poly"');await t.key('q',true);await t.eval('window.polyFirst=holds.get("k0").voice');await t.key('w',true);await up('w');
 check('poly playing retains the original held voice without retriggering it',await t.eval('holds.get("k0").voice===polyFirst&&polyFirst.endTime>audio.ctx.currentTime+1'));await up('q');
 await t.eval('instrument().mode="mono"');await t.key('q',true);await t.click('#masterKnob');await t.key('Home');await wait(200);
 check('the new master knob silences a live held synth',await t.eval(signal)<.00001&&await t.eval('S.session.master===0'));
 await t.key('End');await wait(90);check('restoring master volume makes the same held synth audible',await t.eval(signal)>.0001&&await t.eval('S.session.master===1000'));
 await t.key('ArrowLeft');check('master level updates the audio engine immediately',await t.eval('S.session.master===990&&audio.volume===990'));await up('q');
 await t.eval('masterParam().set(760);$("masterKnob").blur()');const tempoPoint=await t.eval('(()=>{const r=$("tempoKnob").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()');const before=await t.eval('S.session.bpm');await t.call('Input.dispatchMouseEvent',{type:'mouseWheel',...tempoPoint,deltaX:0,deltaY:-100});await wait(80);
 check('tempo still supports mouse-wheel adjustment at its new size',await t.eval('S.session.bpm')===before+2);
 for(const id of ['songView','sequenceList']){await t.click('#'+id);await t.click('#softkeys button:nth-child(4)');check('physical F4 returns from '+id+' to MAIN',await t.eval('S.mode==="sequence"&&$("trackView").getAttribute("aria-pressed")==="true"'))}
 await t.click('#pianoView');const follow=await t.eval('S.follow');await t.click('#rollFollow');check('playhead Follow remains directly accessible in the roll',await t.eval('S.follow')===!follow);await t.key('F4');
 check('performance and navigation checks run without browser errors',await t.eval('__errors.length===0'));
 console.log('PASS '+results.length+' performance checks');
}finally{fs.writeFileSync(OUT+'performance-results.json',JSON.stringify(results,null,2)+'\n');t?.ws.close();chrome?.kill('SIGTERM')}
