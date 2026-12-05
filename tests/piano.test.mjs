import {Tab} from './cdp.mjs';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
const BASE='http://127.0.0.1:46480',DEBUG=9272,OUT=new URL('./artifacts-piano/',import.meta.url).pathname,results=[];
fs.mkdirSync(OUT,{recursive:true});let t,chrome;
const check=(test,passed)=>{results.push({test,passed:!!passed});console.log((passed?'PASS ':'FAIL ')+test);assert.ok(passed,test)};
async function until(fn){for(let n=0;n<150;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Condition timed out')}
async function move(x,y,buttons=1,extra={}){await t.call('Input.dispatchMouseEvent',{type:'mouseMoved',x,y,buttons,button:'left',...extra});await wait(35)}
async function down(x,y,extra={}){await t.call('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1,...extra});await wait(30)}
async function up(x,y,extra={}){await t.call('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1,...extra});await wait(75)}
async function point(id,edge=false){return t.eval(`(()=>{drawRoll();const r=$('roll').getBoundingClientRect(),b=rollGeometry.blocks.find(b=>b.id===${JSON.stringify(id)});if(!b)return null;return{x:r.left+b.x+( ${edge} ?b.w-2:b.w*.35),y:r.top+b.y+b.h/2}})()`)}
async function drag(p,dx,dy=0,extra={}){assert.ok(p,'visible note or grid point');await down(p.x,p.y,extra);await move(p.x+dx,p.y+dy,1,extra);await up(p.x+dx,p.y+dy,extra)}
async function grid(tick,pitch){return t.eval(`(()=>{drawRoll();const g=rollGeometry,r=$('roll').getBoundingClientRect();return{x:r.left+g.left+(${tick}-g.start)*g.px,y:r.top+g.top+(g.base+g.rows-1-${pitch}+.5)*g.rowH}})()`)}
async function change(id,value){await t.eval(`$('${id}').value=${JSON.stringify(value)};$('${id}').dispatchEvent(new Event('change'))`);await wait(70)}
async function command(key,modifiers=2){await t.call('Input.dispatchKeyEvent',{type:'keyDown',key,code:'Key'+key.toUpperCase(),windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0),modifiers});await t.call('Input.dispatchKeyEvent',{type:'keyUp',key,code:'Key'+key.toUpperCase(),windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0),modifiers});await wait(80)}
try{
 await fetch(BASE+'/control',{method:'POST',body:JSON.stringify({reset:true})});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--disable-gpu','--no-first-run','--remote-debugging-port='+DEBUG,'--user-data-dir=/private/tmp/ur808-piano-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+DEBUG+'/json/version')).ok);const target=await(await fetch('http://127.0.0.1:'+DEBUG+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(target.webSocketDebuggerUrl,OUT);
 await t.call('Page.enable');await t.call('Runtime.enable');await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.__errors=[];addEventListener("error",e=>__errors.push(e.message));addEventListener("unhandledrejection",e=>__errors.push(String(e.reason)))'});
 await t.size(1280,900);await t.call('Page.navigate',{url:BASE+'/apps/ur808'});await until(()=>t.eval('U808.ship.ready&&S.hydrated'));
 await t.eval('addTrack();selectInstrument(2);track().events=[{id:"low",inst:2,pad:0,note:48,tick:480,len:480,velocity:100},{id:"high",inst:2,pad:4,note:52,tick:1440,len:960,velocity:80},{id:"later",inst:2,pad:7,note:55,tick:3*3840+240,len:720,velocity:95}];changed()');await t.click('#pianoView');
 if(process.argv.includes('--layout')){
  for(const [w,h]of [[1280,900],[1440,1050],[768,1024],[390,844],[375,667],[320,568],[844,390]]){await t.size(w,h,w<600);await t.eval('render()');console.log('layout',w,h,await t.eval('JSON.stringify({device:$(' + JSON.stringify('device') + ').getBoundingClientRect().toJSON(),canvas:$(' + JSON.stringify('roll') + ').getBoundingClientRect().toJSON(),workspace:{client:$(' + JSON.stringify('pianoWorkspace') + ').clientHeight,scroll:$(' + JSON.stringify('pianoWorkspace') + ').scrollHeight},page:document.documentElement.scrollHeight,errors:__errors})'));await t.shot('layout-'+w+'-'+h)}
 }else if(process.argv.includes('--context')){
  await t.eval('S.rollStart=2;S.rollSpan=1;S.rollTool="select";S.rollSnap=160;S.follow=false;selectRollNotes(["low"]);render()');const own=await t.eval('JSON.stringify(normalizeProject(S.session))');
  await change('rollBars','');check('an empty loop-length field leaves the loop and its notes intact',await t.eval('sequence().bars===4&&track().events.length===3'));
  await t.eval('listen("~nec","pal-groove",false)');await until(()=>t.eval('!!S.preview&&!document.querySelector(".display-unit").hidden'));await t.click('#pianoView');const pal=await t.eval('JSON.stringify(normalizeProject(S.session))');
  check('published pal songs can be inspected in the full Piano Roll',await t.eval('S.mode==="track"&&!$("pianoWorkspace").hidden&&S.preview.author==="~nec"'));
  check('pal preview exposes navigation while disabling editing tools',await t.eval('$("noteDraw").disabled&&$("noteErase").disabled&&$("noteResize").disabled&&!$("noteMove").disabled&&!$("rollSequence").disabled&&!$("rollPreviewNotice").hidden'));
  await command('a');await t.key('Delete');await command('d');check('preview keyboard editing cannot change a pal song',await t.eval('JSON.stringify(normalizeProject(S.session))')===pal);
  await t.eval('returnOwn()');await wait(100);check('return from preview restores the complete local song',await t.eval('JSON.stringify(normalizeProject(S.session))')===own);
  check('return from preview restores Piano Roll tools, viewport and note selection',await t.eval('S.mode==="track"&&S.rollStart===2&&S.rollSpan===1&&S.rollTool==="select"&&S.rollSnap===160&&!S.follow&&S.selectedEvent==="low"&&S.rollSelection.includes("low")'));
  await t.eval('S.inst=0;S.rollLayer=-1;selectRollNotes(["low"]);requestRender()');await t.click('#rollSoundEdit');check('Edit Sound targets the selected note in a mixed-instrument view',await t.eval('S.mode==="editor"&&S.inst===2&&S.scope==="instrument"'));await t.key('F4');await t.click('#pianoView');
  await t.eval('S.session.sequences.push(makeSequence("Bridge"));changed()');await wait(90);await change('rollSequence','1');
  check('sequence switching stays in Piano Roll and starts with a blank track',await t.eval('S.mode==="track"&&sequence().name==="Bridge"&&track().events.length===0&&track().instrument===null'));
  await change('rollLayer','2');check('choosing the first sound assigns it to an empty track',await t.eval('track().instrument===2&&S.inst===2&&track().events.length===0'));
  await change('rollTrack','new');check('New track in the selector opens the instrument browser',await t.eval('S.mode==="track"&&track().name==="Track 2"&&track().instrument===null&&$("browser").open'));
  await t.click('[data-sound="loaded-1"]');await t.click('#useSound');check('loading a new track instrument returns directly to the editor',await t.eval('S.mode==="track"&&!$("browser").open&&track().instrument===1&&$("rollLayer").value==="1"'));
  check('the previous track retains its assignment when another track loads a sound',await t.eval('sequence().tracks[0].instrument===2&&sequence().tracks[0].events.length===0'));
  await t.eval('persist()');const saved=await t.eval('JSON.stringify(normalizeProject(S.session))');await t.call('Page.reload');await until(()=>t.eval('U808.ship.ready&&S.hydrated'));check('new sequences and unassigned/assigned tracks survive reload',await t.eval('JSON.stringify(normalizeProject(S.session))')===saved);
 }else{
  check('Piano Roll is its own workspace and hides the LCD, function strip and performance pads',await t.eval('!$("pianoWorkspace").hidden&&document.querySelector(".display-unit").hidden&&$("softkeys").hidden&&$("padDeck").hidden&&document.querySelector(".controls").hidden'));
  check('the desktop grid has substantial editing space',await t.eval('$("roll").clientWidth>700&&$("roll").clientHeight>280'));
  check('sequence, track and instrument are visible in the editor header',await t.eval('$("rollSequence").selectedOptions[0].textContent==="Seq 1"&&$("rollTrack").selectedOptions[0].textContent==="Track 1"&&$("rollLayer").value==="2"'));
  check('Select is the default tool for dragging a group selection',await t.eval('S.rollTool==="select"&&$("noteMove").getAttribute("aria-pressed")==="true"'));await t.click('#noteDraw');
  const before=await t.eval('track().events.length'),drawStart=await grid(4800,50),step=await t.eval('rollGeometry.px*480');await drag(drawStart,step+2);
  check('Draw inserts a note in a later bar and dragging sets its snapped length',await t.eval('track().events.length')===before+1&&await t.eval('(()=>{const n=track().events.find(n=>n.id===S.selectedEvent);return n.inst===2&&n.tick===4800&&n.note===50&&n.len===480})()'));
  const drawn=await t.eval('S.selectedEvent');await drag(await point('low'),await t.eval('rollGeometry.px*480'),-await t.eval('rollGeometry.rowH'));
  check('dragging a note body changes time and pitch while preserving length',await t.eval('(()=>{const n=track().events.find(n=>n.id==="low");return n.tick===960&&n.note===49&&n.len===480})()'));await t.click('#undo');
  check('Undo restores a moved note as one action',await t.eval('(()=>{const n=track().events.find(n=>n.id==="low");return n.tick===480&&n.note===48&&n.len===480})()'));
  await drag(await point('high',true),await t.eval('rollGeometry.px*480'));
  check('the visible note-end handle resizes without moving the note',await t.eval('(()=>{const n=track().events.find(n=>n.id==="high");return n.tick===1440&&n.note===52&&n.len===1440})()'));await t.click('#undo');await t.click('#noteResize');await drag(await point('high'),await t.eval('rollGeometry.px*480'));
  check('the Resize tool makes the entire note a length target',await t.eval('(()=>{const n=track().events.find(n=>n.id==="high");return n.tick===1440&&n.note===52&&n.len===1440})()'));await t.click('#undo');await t.click('#noteMove');
  async function boxFirst(){const r=await t.eval('(()=>{drawRoll();const g=rollGeometry,r=$("roll").getBoundingClientRect();return{x:r.x+g.left+2,y:r.y+g.top+1,dx:g.px*3000,dy:g.h-g.top-4}})()');await drag(r,r.dx,r.dy)}
  await boxFirst();check('Select drags a box without drawing notes',await t.eval('selectedNotes().map(n=>n.id).sort().join(",")==="high,low"&&track().events.length===4'));
  await drag(await point('low'),await t.eval('rollGeometry.px*240'));
  check('a group move preserves note spacing and individual lengths',await t.eval('(()=>{const a=track().events.find(n=>n.id==="low"),b=track().events.find(n=>n.id==="high");return a.tick===720&&b.tick===1680&&a.len===480&&b.len===960})()'));await t.click('#undo');await boxFirst();
  await t.click('#rollDuplicate');check('Duplicate copies a selection after itself with independent note identities',await t.eval('track().events.length===6&&selectedNotes().length===2&&selectedNotes().every(n=>!["low","high"].includes(n.id))&&selectedNotes().map(n=>n.tick).sort((a,b)=>a-b).join(",")==="2400,3360"'));await t.click('#undo');
  await command('a');check('Ctrl/Cmd+A selects all notes in the current instrument',await t.eval('selectedNotes().length===4'));await t.key('ArrowUp');check('arrow keys transpose a multi-note selection',await t.eval('track().events.find(n=>n.id==="low").note===49&&track().events.find(n=>n.id==="high").note===53'));await t.click('#undo');
  await command('a');await t.key('Delete');check('Delete removes the selected group',await t.eval('track().events.length===0'));await t.click('#undo');check('Undo restores a deleted note group',await t.eval('track().events.length===4'));
  const low=await point('low');await down(low.x,low.y);await up(low.x,low.y);await change('rollNoteStart','3.1');await change('rollNoteLength','0.75');await change('rollNoteVelocity','37');
  check('the inspector edits note start, duration and actual velocity',await t.eval('(()=>{const n=track().events.find(n=>n.id==="low");return n.tick===2016&&n.len===720&&n.velocity===37})()'));
  await t.click('#rollQuantize');check('Quantize aligns selected starts to the editing grid',await t.eval('track().events.find(n=>n.id==="low").tick===1920'));
  await change('rollSnap','160');check('editing snap is independent of recording timing',await t.eval('S.rollSnap===160&&track().quantize===240'));await change('rollRecordTiming','320');check('recording timing remains a separate per-track setting',await t.eval('track().quantize===320&&S.rollSnap===160'));await change('rollRecordTiming','240');await change('rollSnap','240');
  await t.click('#rollFit');const high=await point('high');await down(high.x,high.y);await up(high.x,high.y);
  const v=await t.eval('(()=>{const r=$("rollVelocity").getBoundingClientRect(),g=rollGeometry,n=track().events.find(n=>n.id==="high");return{x:r.x+g.left+(n.tick-g.start)*g.px,y:r.y+r.height-11,top:r.y+21}})()');await down(v.x,v.y);await move(v.x,v.top);await up(v.x,v.top);
  check('dragging a velocity stem changes dynamics without moving its note',await t.eval('(()=>{const n=track().events.find(n=>n.id==="high");return n.velocity>100&&n.tick===1440&&n.len===960})()'));await t.click('#undo');
  await t.click('#noteErase');const erase=await point(drawn);await down(erase.x,erase.y);await up(erase.x,erase.y);check('Erase removes the note under the pointer',await t.eval('track().events.length===3'));await t.click('#undo');check('Undo restores erased notes',await t.eval('track().events.length===4'));
  await t.click('#rollFit');await t.click('#rollZoomIn');check('Zoom changes visible bars without changing loop length',await t.eval('S.rollSpan===2&&sequence().bars===4'));await t.click('#rollZoomIn');await t.eval('$("rollPan").value=3;$("rollPan").dispatchEvent(new Event("input"))');await wait(80);
  check('horizontal navigation reaches notes in the last bar',await t.eval('S.rollSpan===1&&S.rollStart===3&&rollGeometry.blocks.some(b=>b.id==="later")'));
  const oldBase=await t.eval('S.rollBase'),p=await grid(3*3840+500,52);await t.call('Input.dispatchMouseEvent',{type:'mouseWheel',x:p.x,y:p.y,deltaX:0,deltaY:90});await wait(70);check('the wheel scrolls pitches independently of time',await t.eval('S.rollBase')!==oldBase&&await t.eval('S.rollStart===3'));
  await t.click('#rollFitNotes');check('Fit Notes locates note content without changing sequence length',await t.eval('S.rollSpan<4&&sequence().bars===4'));await t.click('#rollFit');await t.click('#rollZoomIn');
  const overview=await t.eval('(()=>{const r=$("rollOverview").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,width:r.width}})()');const oldStart=await t.eval('S.rollStart');await drag(overview,overview.width*.1);check('the overview window pans through the loop',await t.eval('S.rollStart')>oldStart);
  await t.click('#rollFit');await t.click('#noteDraw');const ruler=await t.eval('(()=>{const r=$("roll").getBoundingClientRect(),g=rollGeometry;return{x:r.x+g.left+3840*g.px+1,y:r.y+8}})()');await down(ruler.x,ruler.y);await up(ruler.x,ruler.y);
  check('clicking the ruler sets a musical playback cursor',await t.eval('S.rollCursor===3840'));await t.click('#play');check('Play begins at the chosen bar',await t.eval('audio.offsetTicks===3840&&audio.playMode==="sequence"'));await t.click('#stop');
  await t.eval('S.session.bpm=220;S.session.countIn=0;S.session.click="off";S.rollCursor=0;S.rollStart=0;S.rollSpan=.5;S.follow=true;requestRender()');await t.click('#play');await until(()=>t.eval('S.rollStart>=.5'));check('Follow advances the viewport with the actual audio playhead',await t.eval('S.follow&&S.rollStart>=.5'));await t.click('#stop');await t.eval('S.session.bpm=112;fitRollLoop()');
  const defaultInstrument=await t.eval('track().instrument');await change('rollLayer','0');check('instrument navigation shows named drum lanes without changing the track default',await t.eval('rollGeometry.drums&&track().instrument')===defaultInstrument);await change('rollDrumBank','1');
  const drum=await t.eval('(()=>{const r=$("roll").getBoundingClientRect(),g=rollGeometry;return{x:r.x+g.left+240*g.px+2,y:r.y+g.top+g.rowH*2.5}})()');await down(drum.x,drum.y);await up(drum.x,drum.y);
  check('drawing in a drum bank records the correct instrument and pad',await t.eval('(()=>{const n=track().events.find(n=>n.id===S.selectedEvent);return n.inst===0&&n.pad===18&&n.note===S.session.instruments[0].pads[18].note})()'));
  await change('rollLayer','-1');check('All instruments keeps the mixed-instrument track intact',await t.eval('new Set(rollNotes().map(n=>n.inst)).size===2&&track().instrument===2'));
  const keysBefore=await t.eval('audio.inputTimes.length');await t.key('q');check('the playing keyboard remains available in the full editor',await t.eval('audio.inputTimes.length')===keysBefore+1);
  await t.eval('S.session.sequences[0].tracks[1]=makeTrack("Bass take",1);requestRender()');await wait(90);await change('rollTrack','1');check('tracks can be changed directly without leaving Piano Roll',await t.eval('S.mode==="track"&&track().name==="Bass take"&&$("rollLayer").value==="1"'));await change('rollTrack','0');
  await t.shot('01-desktop-editor');
  for(const [w,h]of [[390,844],[375,667],[320,568],[768,1024],[844,390]]){
   await t.size(w,h,w<600);await t.eval('fitRollLoop();requestRender()');await wait(100);
   check('editor fits without document scrolling '+w+'×'+h,await t.eval('document.documentElement.scrollHeight<=innerHeight&&$("device").getBoundingClientRect().right<=innerWidth'));
   check('the grid remains usable '+w+'×'+h,await t.eval('$("roll").clientWidth>200&&$("roll").clientHeight>=95'));
   check('tools and context fit the workspace '+w+'×'+h,await t.eval('["noteMove","noteDraw","noteErase","noteResize","rollSequence","rollTrack","rollLayer"].every(id=>{const r=$(id).getBoundingClientRect(),w=$("pianoWorkspace").getBoundingClientRect();return r.width>15&&r.left>=w.left&&r.right<=w.right})'));
   check('zoom and fit controls stay within the workspace '+w+'×'+h,await t.eval('[...$("rollNav").querySelectorAll("button,select")].every(e=>{const r=e.getBoundingClientRect(),w=$("pianoWorkspace").getBoundingClientRect();return !r.width||r.left>=w.left&&r.right<=w.right})'));
   if(w<600){await t.click('#rollInspectorToggle');check('phone note properties open explicitly without shrinking the grid '+w,await t.eval('$("pianoWorkspace").classList.contains("inspector-open")&&$("rollNoteVelocity").getBoundingClientRect().height>20'));await t.click('#rollInspectorToggle')}
   if(w===390){
    await change('rollLayer','2');await t.click('#noteDraw');await change('rollFitMenu','notes');const touch=await grid(7200,50),count=await t.eval('track().events.length');
    const finger={id:41,x:touch.x,y:touch.y,force:.8};await t.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});await t.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(80);
    check('a phone tap draws a note in the selected instrument',await t.eval('track().events.length')===count+1);await t.click('#undo');
    await change('rollFitMenu','loop');const pinch=await t.eval('(()=>{const r=$("roll").getBoundingClientRect(),g=rollGeometry;return[{id:51,x:r.x+g.left+40,y:r.y+g.top+30,force:.8},{id:52,x:r.x+g.left+105,y:r.y+g.top+50,force:.8}]})()'),pinchCount=await t.eval('track().events.length'),oldSpan=await t.eval('S.rollSpan');
    await t.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pinch[0]]});await t.call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pinch});const spread=[{...pinch[0],x:pinch[0].x-20},{...pinch[1],x:pinch[1].x+35}];await t.call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:spread});await t.call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await wait(100);
    check('pinch zoom changes the viewport without leaving accidental notes',await t.eval('S.rollSpan')<oldSpan&&await t.eval('track().events.length')===pinchCount);
   }
   await t.shot('layout-live-'+w+'-'+h);
  }
  await t.size(1280,900);await t.key('F4');check('F4 consistently returns to the normal track performance view',await t.eval('S.mode==="sequence"&&!$("padDeck").hidden&&$("pianoWorkspace").hidden&&!document.querySelector(".display-unit").hidden'));
  const own=await t.eval('JSON.stringify(normalizeProject(S.session))');await t.eval('persist()');await t.call('Page.reload');await until(()=>t.eval('U808.ship.ready&&S.hydrated'));check('Piano Roll edits persist as the existing lightweight project format',await t.eval('JSON.stringify(normalizeProject(S.session))')===own);
 }
 check('Piano Roll runs without browser errors',await t.eval('__errors.length===0'));console.log('PASS '+results.length+' Piano Roll checks');
}finally{fs.writeFileSync(OUT+(process.argv.includes('--layout')?'layout-results.json':process.argv.includes('--context')?'context-results.json':'results.json'),JSON.stringify(results,null,2)+'\n');t?.ws.close();chrome?.kill('SIGTERM')}
