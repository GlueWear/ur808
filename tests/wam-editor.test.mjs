import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';
const base='http://127.0.0.1:46480',port=9288,out=new URL('./artifacts-inline-wam/',import.meta.url).pathname;
fs.mkdirSync(out,{recursive:true});const checks=[];let chrome,t;
async function until(fn,label){for(let n=0;n<200;n++){try{if(await fn())return}catch{}await wait(40)}throw Error('Timed out: '+label)}
async function check(name,code){const passed=!!await t.eval(code);checks.push({name,passed});console.log((passed?'PASS ':'FAIL ')+name);assert.ok(passed,name)}
const gui=()=>until(()=>t.eval('S.mode==="plugin"&&!!wamHost.gui?.rt.gui'),'inline interface');
try{
 await fetch(base+'/control',{method:'POST',body:'{"reset":true}'});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-inline-wam-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);
 await t.call('Page.enable');await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.errors=[];addEventListener("error",e=>errors.push(e.message));addEventListener("unhandledrejection",e=>errors.push(String(e.reason)))'});
 await t.size(1000,900);await t.call('Page.navigate',{url:base+'/apps/ur808'});await until(()=>t.eval('S.hydrated&&ship.ready'),'studio');
 await t.eval('addTrack();openBrowser("instrument");applySound({kind:"wam",name:wamHost.bundled[0].name,ref:wamHost.bundled[0]})');await gui();await wait(80);
 await check('loading from the instrument browser opens the author GUI by default','$("wamWorkspace").parentElement===$("editorPanel")&&!$("editorPanel").hidden&&!!$("wamGui").firstElementChild.shadowRoot');
 await check('the shared LCD and four soft keys stay visible','!document.querySelector(".display-unit").hidden&&!$("softkeys").hidden&&$("songTitle").getBoundingClientRect().height>0&&$("trackView").getAttribute("aria-pressed")==="true"');
 await check('root, scale, track navigation and pad banks remain with the GUI','$("designRoot").getBoundingClientRect().height>0&&$("designScale").getBoundingClientRect().height>0&&$("editorPreviousTrack").getBoundingClientRect().height>0&&$("editorBanks").children.length===4');
 await check('the extra open-interface card and button are gone','!$("wamInstrumentCard")&&!$("wamInstrumentOpen")&&$("editorPlugin").textContent==="CHANGE PLUG-IN"');
 await t.shot('instrument-1000');
 await t.eval('window.originalInstrument=instrument();window.homeTrack=S.track;window.originalParams=JSON.stringify(instrument().wam.params);goMain()');await t.key('3');await gui();
 await check('Edit Instrument immediately restores the same plug-in front end','instrument()===originalInstrument&&wamHost.gui.ref===originalInstrument.wam');
 await t.eval('window.originalGUI=wamHost.gui.rt.gui');await t.click('#editorBanks button:nth-child(2)');await check('changing pad banks retains the open interface','memory().bank===1&&wamHost.gui.rt.gui===originalGUI');
 await t.key('a',true);await check('keyboard notes still play the active bank','wamHost.gui.rt.node.currentNote===instrument().pads[16].note');await t.key('a');
 await t.eval('window.beforeRoot=instrument().root');await t.click('#designRoot');await t.key('ArrowUp');await check('root editing still works without remounting the GUI','instrument().root>beforeRoot&&wamHost.gui.rt.gui===originalGUI');
 await t.eval('sequence().tracks[homeTrack+1]=makeTrack("Native sibling",0);requestRender()');await wait(40);await t.click('#editorNextTrack');await until(()=>t.eval('S.mode==="editor"&&!instrument().wam'),'native track');
 await check('track arrows return native sounds to the native editor','!wamHost.gui&&$("wamWorkspace").hidden&&!$("editorGroups").hidden&&(instrument().kind==="kit"?!$("kitPads").hidden:!$("editorEnvelopePanel").hidden)');
 await t.key('2');await check('native instruments keep their native effect controls','!$("editorGroups").hidden&&$("editorGroups").textContent.includes("DISTORTION")&&$("editorGroups").textContent.includes("REVERB")');await t.key('2');
 await t.click('#editorPreviousTrack');await gui();await check('returning to a WAM track opens its interface automatically','S.track===homeTrack&&wamHost.gui.ref===instrument().wam');
 await t.key('2');await until(()=>t.eval('S.editorView==="fx"&&!wamHost.gui'),'WAM effects');await check('WAM instrument effects hide native knobs and retain the plug-in button','$("editorGroups").hidden&&!$("editorGroups").querySelector("[role=slider]")&&$("editorPlugin").getBoundingClientRect().width>0&&!$("editorPlugin").disabled');await t.click('#editorPlugin');
 await check('an empty effects chain immediately shows the included effect','$("wamEffects").open&&$("wamEffectChoices").textContent.includes("Simple Distortion")&&$("wamEffectChoices").textContent.includes("INCLUDED")&&!$("wamEffectChoices").querySelector("button").disabled');
 await t.shot('available-effect');await t.click('#wamEffectChoices button');await gui();
 await check('adding the included effect opens its own interface in the editor','wamHost.gui.ref.kind==="effect"&&S.editorView==="fx"&&instrument().plugins.length===1&&!$("wamBack").hidden');
 const rms=await t.eval(`(async()=>{
  const rt=[...wamHost.instances.values()].find(r=>r.ref===instrument().wam&&r.monitor);Object.assign(rt.ref.params,{envSustain:.7,filterFreq:.6});await wamHost.setValues(rt,rt.ref.params);
  liveDown(0,'check');const data=new Float32Array(audio.analyser.fftSize);let sum=0,count=0;for(let n=0;n<20;n++){await new Promise(r=>setTimeout(r,10));audio.analyser.getFloatTimeDomainData(data);for(const v of data){sum+=v*v;count++}}liveUp('check');return Math.sqrt(sum/count);
 })()`);assert.ok(rms>.001,'Instrument audio must pass through the added effect');checks.push({name:'instrument audio passes through the added effect',passed:true});
 await t.click('#wamBack');await check('the effect back button returns to its chain','$("wamEffects").open&&$("wamEffectList").textContent.includes("BYPASS")&&$("wamEffectChoices").textContent.includes("Simple Distortion")');
 await t.click('#wamEffectList .wam-effect-actions button:nth-child(2)');await check('the attached effect can be bypassed','instrument().plugins[0].bypass');await t.click('#wamEffectList .wam-effect-actions button:nth-child(2)');
 await t.click('#wamEffectsClose');await t.click('#editTrackFx');await check('the WAM track-effects scope also hides native knobs','S.scope==="track"&&$("editorGroups").hidden&&!$("editorGroups").querySelector("[role=slider]")&&!$("editorPlugin").disabled');await t.click('#editorPlugin');await check('track effect selection also lists the included effect','$("wamEffects").dataset.scope==="track"&&$("wamEffectChoices").textContent.includes("Simple Distortion")');
 await t.click('#wamEffectChoices button');await gui();await check('adding a track effect preserves instrument effects','wamHost.gui.scope==="track"&&track().plugins.length===1&&instrument().plugins.length===1');
 await t.key('2');await gui();await check('Synthesis returns from a track effect to the instrument GUI','S.scope==="instrument"&&S.editorView==="sound"&&wamHost.gui.ref===instrument().wam');
 await t.key('2');await t.click('#editorPlugin');await t.click('#wamEffectsClose');
 for(let n=0;n<3;n++){await t.eval('openWamEffects()');await t.click('#wamEffectChoices button');await gui()}
 await t.eval('openWamEffects()');await check('a full four-effect chain shows the effect but disables another add','instrument().plugins.length===4&&[...$("wamEffectChoices").querySelectorAll("button")].every(b=>b.disabled)&&$("wamAddEffect").disabled');
 await t.click('#wamEffectList .wam-effect-actions button:last-child');await check('removing an effect makes the included effect available again','instrument().plugins.length===3&&!$("wamEffectChoices").querySelector("button").disabled');
 await t.click('#wamEffectsClose');await t.key('2');await gui();
 await t.eval('window.savedSource={kind:"saved-instrument",name:"Saved WAM",instrument:copy(instrument())};window.oldSlot=S.inst;goMain();openBrowser("instrument");applySound(savedSource)');await gui();
 await check('saved WAM instruments also open their GUI when loaded','S.inst!==oldSlot&&wamHost.gui.ref===instrument().wam&&instrument().plugins.length===3');
 await t.eval('window.loadedSlot=S.inst;goMain();openBrowser("instrument");applySound({kind:"loaded",name:"Loaded WAM",index:loadedSlot})');await gui();await check('choosing an already loaded WAM opens its GUI too','S.inst===loadedSlot&&wamHost.gui.ref===instrument().wam');
 for(const [width,height,mobile]of [[1280,900,false],[1000,900,false],[760,760,false],[390,844,true],[844,390,true]]){
  await t.size(width,height,mobile);await wait(70);await check('integrated panel fits with reachable controls at '+width+'×'+height,`(()=>{const g=wamHost.gui.rt.gui.getBoundingClientRect(),v=$('wamGuiViewport').getBoundingClientRect();return g.left>=v.left-.5&&g.right<=v.right+.5&&v.height>24&&$('play').getBoundingClientRect().bottom<=innerHeight&&$('designRoot').getBoundingClientRect().bottom<=$('editorPanel').getBoundingClientRect().bottom+1&&!document.querySelector('.display-unit').hidden})()`);
  if(width===390)await t.shot('instrument-phone');if(width===844)await t.shot('instrument-landscape');
 }
 await t.size(1000,900);await t.eval('window.module=wamHost.gui.rt.module;window.makeGUI=module.createGui;window.guiAttempts=0;module.createGui=async function(){guiAttempts++;if(guiAttempts===1)throw Error("Editor fixture unavailable");return makeGUI.call(this)};goMain();openEditor()');
 await until(()=>t.eval('wamHost.error.includes("Editor fixture")'),'failed interface');await wait(180);await check('a failed interface reports the error without an automatic retry loop','guiAttempts===1&&!wamHost.gui&&$("wamGui").textContent.includes("Editor fixture")');
 await t.click('#wamRetry');await gui();await check('Retry opens the interface without replacing the instrument','guiAttempts===2&&wamHost.gui.ref===instrument().wam&&!wamHost.error');
 await t.eval('module.createGui=async()=>null;goMain();openEditor()');await until(()=>t.eval('S.mode==="plugin"&&!!wamHost.gui'),'parameter-only interface');await check('plug-ins without a GUI open usable parameter controls by default','!wamHost.gui.rt.gui&&!$("wamParameterPanel").hidden&&$("wamParameterList").children.length>0&&$("wamViewFit").disabled');
 await t.eval('module.createGui=async function(){await new Promise(r=>setTimeout(r,180));return makeGUI.call(this)};goMain();openEditor()');await until(()=>t.eval('!!wamMount'),'pending editor');await t.eval('goMain()');await wait(250);
 await check('leaving during interface creation prevents a late editor opening','S.mode==="sequence"&&!wamHost.gui&&!wamMount&&$("wamWorkspace").hidden');await t.eval('module.createGui=makeGUI');
 await check('no browser exceptions while opening and switching editors','errors.length===0');
 fs.writeFileSync(out+'/results.json',JSON.stringify({checks,audioRms:rms},null,2)+'\n');console.log('PASS '+checks.length+' integrated editor/effect checks');
}catch(e){if(t)try{console.log('DIAGNOSTICS',await t.eval('({errors,mode:S.mode,scope:S.scope,view:S.editorView,inst:S.inst,track:S.track,gui:wamHost.gui?.ref.name,mount:!!wamMount,error:wamHost.error,boxes:Object.fromEntries(["device","editorPanel","wamWorkspace","wamGuiViewport","wamGuiFrame","designRoot","play"].map(id=>{const e=$(id),r=e.getBoundingClientRect();return[id,{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,display:getComputedStyle(e).display}]})),guiBox:wamHost.gui?.rt.gui?.getBoundingClientRect().toJSON()})'));await t.shot('failure')}catch{}throw e}
finally{if(t)try{await t.call('Browser.close')}catch{}chrome?.kill()}
