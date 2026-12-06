// Host chrome stays outside the plug-in's own GUI. 4 always returns to MAIN.
let wamPickerTarget=null,wamEditorToken=0,wamParameterControls=[],wamUiBusy=false,wamURLDraft='',wamLibraryAdding=false,wamMount=null,wamAutoAttempt=null;
function renderWamStatus(){const node=$('wamStatus');if(!node)return;node.hidden=!wamHost.loading&&!wamHost.warming&&!wamHost.error;node.dataset.kind=wamHost.error?'error':'info';$('wamStatusText').textContent=wamHost.loading||wamHost.warming?'Loading plug-ins…':wamHost.error;$('wamRetry').hidden=!!(wamHost.loading||wamHost.warming)}
function wamTarget(){return S.scope==='track'?track():instrument()}
function renderWamEditorControls(){
 const i=instrument(),engine=!!i?.wam,fx=S.editorView==='fx',frontend=!!wamHost.gui&&wamGuiMatchesSelection(wamHost.gui);$('editorPlugin').textContent=fx?'PLUG-IN EFFECTS · '+(wamTarget()?.plugins?.length||0):engine?'CHANGE PLUG-IN':'PLUG-IN…';$('editorPlugin').disabled=!!S.preview||!i&&S.scope!=='track'||fx&&S.scope==='pad';
 $('editOnePad').disabled=!!S.preview||!i||engine;$('editOnePad').title=engine?'WAMs edit the whole instrument. Use another instrument for a different sound.':'';$('editorPanel').dataset.wamEngine=engine&&!fx;
 $('engineLabel').hidden=fx||S.scope==='track'||i?.kind==='kit'||engine;$('voiceModeLabel').hidden=engine||S.scope!=='instrument'||i?.kind==='kit';
 if(engine||frontend||fx&&S.scope==='track'&&audio.nativeEffectsDisabled({target:'track',track:track()})){$('editorGroups').hidden=true;$('editorEnvelopePanel').hidden=true;$('designFilterField').hidden=true;$('openModulation').hidden=true;$('editorMusical').hidden=fx;}
 else{$('editorGroups').hidden=false;$('designFilterField').hidden=false;$('openModulation').hidden=false}
}
function openWamPicker(target='instrument',newInstrument=false){
 if(S.preview)return;finishAutomationRecording();releaseAll();wamPickerTarget={kind:target,project:S.session,inst:S.inst,track:track(),seq:sequence(),scope:S.scope,newInstrument,rackSlot:newInstrument&&$('browser').open?S.loadTarget?.rackSlot:null};$('wamPickerTitle').textContent=target==='effect'?'Add effect':'Load plug-in instrument';$('wamSourceURL').value='';$('wamPickerError').textContent='';renderWamPicker();$('wamPicker').showModal();
}
function renderWamPicker(){
 const root=$('wamPickerList');root.replaceChildren();const kind=wamPickerTarget?.kind||'instrument';for(const ref of wamHost.available.filter(p=>p.kind===kind)){const row=el('article','wam-package-row'),info=el('div');info.append(el('strong','',ref.name),el('small','',ref.version+' · '+(wamHost.isBundled(ref)?'INCLUDED':new URL(ref.url).host)));const load=button(kind==='effect'?'ADD EFFECT':'LOAD INSTRUMENT',()=>loadWamChoice(ref),'accent-button');load.disabled=wamUiBusy;row.append(info,load);root.append(row)}
}
async function loadWamChoice(source){
 const target=wamPickerTarget;if(!target||target.project!==S.session||S.preview||wamUiBusy)return;wamHost.useProject(S.session);wamUiBusy=true;let staged=null,committed=false;renderWamPicker();$('wamPickerError').textContent='Loading '+source.name+'…';
 try{
  await wamHost.init();await wamHost.loadModule(source);if(target.project!==S.session||target!==wamPickerTarget||!$('wamPicker').open)throw Error('Plug-in loading cancelled.');
  const ref=wamRecipe({...copy(source),uid:projectId('wam'),bypass:false});
  // Validate the actual DSP/state before replacing the user's current sound.
  staged=await wamHost.instance(ref,99,null,false);Object.assign(ref,wamRecipe({...ref,state:await wamHost.state(staged),params:await wamHost.values(staged)}));
  if(target.project!==S.session||target!==wamPickerTarget||!$('wamPicker').open)throw Error('Plug-in loading cancelled.');
  finishAutomationRecording();closeWamEditor();stop();rememberUndo();
  if(target.kind==='instrument'){
   let index=target.newInstrument?-1:target.inst;if(index<0){index=emptyHardwareSlot(target.rackSlot);if(index<0)throw Error('The song holds 64 instruments.');S.session.instruments[index]=makeSound('Analog Sun');S.memory[index]={bank:0,pad:0}}
   const i=S.session.instruments[index];const prior=i.wam;if(prior)removeWamAutomation(prior.uid,'instrument',index);i.wam=ref;i.kind='melodic';i.name=ref.name;i.mode=ref.id==='com.sequencerParty.synth101'?'mono':'poly';i.pads.forEach(p=>{p.patch=null;p.fx=null});retune(i);S.inst=index;if(!track())ensureTrack();track().instrument=index;S.scope='instrument';S.editorView='sound';S.rollLayer=index;
  }else{
   const owner=target.scope==='track'?target.track:S.session.instruments[target.inst];if(!owner)throw Error('Choose an instrument or track first.');if((owner.plugins?.length||0)>=WAM_CHAIN_LIMIT)throw Error('This chain already has four plug-ins.');owner.plugins??=[];owner.plugins.push(ref);S.scope=target.scope==='track'?'track':'instrument';S.editorView='fx';
  }
  wamHost.instances.delete(staged.key);staged.inst=target.kind==='effect'&&S.scope==='track'?null:S.inst;staged.track=track();staged.monitor=true;staged.key=wamHost.key(ref,staged.inst,staged.track,true);wamHost.instances.set(staged.key,staged);committed=true;if(!wamHost.isBundled(source)){if(!wamHost.registry.some(p=>p.url===source.url&&p.hash===source.hash))wamHost.registry.push(copy(source));wamHost.persistRegistry()}
  changed();$('wamPicker').close();$('browser').close();openEditor();if(target.kind==='effect'){S.scope=target.scope==='track'?'track':'instrument';S.editorView='fx'}const selectedTrack=track(),selectedInst=S.inst,viewToken=wamEditorToken;await wamHost.warm(instrument(),selectedInst,selectedTrack,true);if(target.project!==S.session||track()!==selectedTrack||S.inst!==selectedInst||viewToken!==wamEditorToken)return;const rt=await wamHost.instance(ref,target.kind==='effect'&&S.scope==='track'?null:selectedInst,selectedTrack,true);await wamHost.capture(rt);await openWamEditor(ref,target.kind==='effect'&&target.scope==='track'?'track':'instrument');
 }catch(e){if(!e.message.includes('cancelled')){$('wamPickerError').textContent=e.message;wamHost.report(e)}}finally{if(staged&&!committed){wamHost.instances.delete(staged.key);wamHost.destroyInstance(staged)}wamUiBusy=false;renderWamPicker();requestRender()}
}
function removeWamAutomation(uid,scope='instrument',inst=S.inst,owner=track()){for(const q of S.session.sequences)for(const t of q.tracks)if(t?.automation)t.automation=t.automation.filter(a=>!(wamParameter(a.param)?.uid===uid&&(scope==='track'?a.target==='track'&&t===owner:a.target==='instrument'&&a.inst===inst)))}
function openWamEffects(){if(S.preview||S.scope==='pad')return;finishAutomationRecording();const owner=wamTarget();if(!owner)return;$('wamEffects').dataset.scope=S.scope==='track'?'track':'instrument';renderWamEffects();$('wamEffects').showModal()}
function renderWamEffects(){
 const scope=$('wamEffects').dataset.scope,owner=scope==='track'?track():instrument();$('wamEffectsTitle').textContent=(scope==='track'?track()?.name:instrument()?.name)||'Effects';const root=$('wamEffectList');root.replaceChildren();
 for(const [n,ref]of(owner?.plugins||[]).entries()){
  const row=el('article','wam-effect-row'),info=el('div');info.append(el('small','',String(n+1).padStart(2,'0')),el('strong','',ref.name),el('small','',ref.bypass?'BYPASSED':ref.version));const actions=el('div','wam-effect-actions');
  const open=button('OPEN',async()=>{$('wamEffects').close();await openWamEditor(ref,scope)}),bypass=button(ref.bypass?'ENABLE':'BYPASS',()=>{rememberUndo();ref.bypass=!ref.bypass;audio.updateBuses();changed();renderWamEffects()});bypass.setAttribute('aria-pressed',ref.bypass);
  const up=button('↑',()=>moveWamEffect(owner,n,-1)),down=button('↓',()=>moveWamEffect(owner,n,1));up.disabled=n===0;down.disabled=n===owner.plugins.length-1;up.setAttribute('aria-label','Move '+ref.name+' earlier');down.setAttribute('aria-label','Move '+ref.name+' later');
  actions.append(open,bypass,up,down,button('REMOVE',()=>{stop();rememberUndo();removeWamAutomation(ref.uid,scope,S.inst,owner);owner.plugins.splice(n,1);audio.clearBuses();changed();wamHost.warm(instrument(),S.inst,track()).catch(()=>{});renderWamEffects()},'small-button danger-button'));row.append(info,actions);root.append(row);
 }
 if(!owner?.plugins?.length)root.append(el('p','library-empty','No effects added to this '+scope+' yet.'));
 const choices=$('wamEffectChoices');choices.replaceChildren();const full=(owner?.plugins?.length||0)>=WAM_CHAIN_LIMIT;
 for(const ref of wamHost.available.filter(p=>p.kind==='effect')){const row=el('article','wam-package-row'),info=el('div');info.append(el('strong','',ref.name),el('small','',ref.version+' · '+(wamHost.isBundled(ref)?'INCLUDED':new URL(ref.url).host)));const add=button('ADD EFFECT',()=>{$('wamEffects').close();S.scope=scope;openWamPicker('effect');loadWamChoice(ref)},'accent-button');add.disabled=full||wamUiBusy;row.append(info,add);choices.append(row)}
 if(!choices.children.length)choices.append(el('p','library-empty','Add an effect from a download URL.'));$('wamAddEffect').disabled=full;
}
function moveWamEffect(owner,index,direction){rememberUndo();const rows=owner.plugins,to=index+direction;[rows[index],rows[to]]=[rows[to],rows[index]];audio.updateBuses();changed();renderWamEffects()}
function queueWamGuiLayout(){
 const session=wamHost.gui;if(!session||session.layoutFrame)return;session.layoutFrame=requestAnimationFrame(()=>{
  session.layoutFrame=null;if(wamHost.gui!==session||S.mode!=='plugin')return;
  const gui=session.rt.gui,viewport=$('wamGuiViewport'),root=$('wamGui'),frame=$('wamGuiFrame');
  $('wamViewFit').disabled=$('wamViewActual').disabled=!gui;if(!gui)return;
  const style=getComputedStyle(viewport),available=viewport.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),availableHeight=viewport.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
  if(available<=0||availableHeight<=0)return;
  // Keep the author's panel at its intrinsic dimensions, then scale the entire
  // panel uniformly. A sized frame prevents its unscaled box causing clipping.
  const width=Math.max(gui.offsetWidth,gui.scrollWidth,240),height=Math.max(gui.offsetHeight,gui.scrollHeight,80),scale=session.fit?Math.min(1,available/width,availableHeight/height):1;
  root.style.width=width+'px';root.style.height=height+'px';root.style.transform='scale('+scale+')';frame.style.width=width*scale+'px';frame.style.height=height*scale+'px';
  $('wamViewFit').setAttribute('aria-pressed',session.fit);$('wamViewActual').setAttribute('aria-pressed',!session.fit);
 });
}
function setWamGuiFit(fit){if(!wamHost.gui)return;wamHost.gui.fit=fit;$('wamGuiViewport').scrollLeft=0;queueWamGuiLayout()}
function sameWamEditor(a,b){return!!a&&!!b&&a.project===b.project&&a.ref===b.ref&&a.inst===b.inst&&a.track===b.track&&a.scope===b.scope}
function wamEditorContext(ref,scope='instrument'){return{project:S.session,ref,inst:scope==='track'?null:S.inst,track:track(),scope}}
function wamGuiMatchesSelection(gui){return gui.rt.generation===wamHost.generation&&gui.rt.track===track()&&(gui.scope==='track'?S.scope==='track'&&S.editorView==='fx'&&track()?.plugins?.includes(gui.ref):gui.rt.inst===S.inst&&S.scope==='instrument'&&(gui.ref.kind==='instrument'?S.editorView==='sound'&&instrument()?.wam===gui.ref:S.editorView==='fx'&&instrument()?.plugins?.includes(gui.ref)))}
function openWamEditor(ref,scope='instrument'){
 const context=wamEditorContext(ref,scope);if(sameWamEditor(wamMount,context))return wamMount.promise;
 if(wamHost.gui&&wamHost.gui.ref===ref&&wamGuiMatchesSelection(wamHost.gui)){S.mode='plugin';requestRender();return Promise.resolve()}
 const mount={...context};mount.promise=mountWamEditor(ref,scope).finally(()=>{if(wamMount===mount)wamMount=null});wamMount=mount;if(ref.kind==='instrument')wamAutoAttempt=context;return mount.promise;
}
async function mountWamEditor(ref,scope='instrument'){
 if(S.preview){toast('Download this song to edit its plug-ins.');return}wamHost.useProject(S.session);closeWamEditor();const token=++wamEditorToken,project=S.session,inst=scope==='track'?null:S.inst,t=track();wamHost.loading++;renderWamStatus();
 S.scope=scope;S.editorView=ref.kind==='effect'?'fx':'sound';S.mode='editor';requestRender();
 try{
  wamHost.useProject(project);await wamHost.warm(instrument(),S.inst,t,true);const rt=await wamHost.instance(ref,inst,t,true);if(token!==wamEditorToken||project!==S.session)return;
  if(!Object.keys(ref.params).length)await wamHost.capture(rt);const gui=typeof rt.module.createGui==='function'?await wamTimeout(rt.module.createGui(),ref.name+' editor'):null;if(token!==wamEditorToken||project!==S.session){if(gui)rt.module.destroyGui?.(gui);return}
  if(gui){const w=Number(gui.getAttribute('width')),h=Number(gui.getAttribute('height'));if(w>=100&&w<=5000)gui.style.width=w+'px';if(h>=80&&h<=2000)gui.style.height=h+'px';gui.style.flex='0 0 auto'}const previous=S.mode;wamHost.gui={rt,ref,scope,previous,undo:false,fit:true};rt.gui=gui;$('wamGui').removeAttribute('style');$('wamGuiFrame').removeAttribute('style');$('wamGuiViewport').scrollLeft=0;$('wamGui').replaceChildren();if(gui)$('wamGui').append(gui);else $('wamGui').append(el('p','muted','This plug-in uses the parameter controls below.'));
  $('wamName').textContent=ref.name;$('wamContext').textContent=ref.version+' · '+new URL(ref.url).host;$('wamGuiKind').textContent=ref.kind==='effect'?'PLUG-IN EFFECT':'PLUG-IN INSTRUMENT';$('wamBack').hidden=ref.kind!=='effect';$('wamParameterToggle').setAttribute('aria-expanded',!gui);$('wamParameterPanel').hidden=!!gui;S.mode='plugin';renderWamParameters(true);requestRender();
  const poll=async()=>{const session=wamHost.gui;if(session?.rt!==rt||!session.gesture||rt.observed)return;try{const params=await wamHost.values(rt);if(wamHost.gui!==session)return;for(const [id,value]of Object.entries(params))if(session.lastValues&&wamHost.normalized(rt,id,session.lastValues[id]??value)!==wamHost.normalized(rt,id,value))wamHost.parameterChanged(rt,id,value);session.lastValues=params}catch(e){wamHost.report(e)}};
  const begin=()=>{if(wamHost.gui?.rt!==rt)return;wamHost.gui.gesture=true;wamHost.gui.undo=false;wamHost.gui.lastValues={...ref.params}},end=()=>{poll().finally(()=>{if(wamHost.gui?.rt===rt){wamHost.gui.gesture=false;wamHost.gui.undo=false}for(const a of [...automationTouches.values()])if(wamParameter(a.meta.param)?.uid===ref.uid)endAutomationTouch(a.token)})};
  $('wamGui').onpointerdown=begin;$('wamGui').onkeydown=e=>{if(!e.repeat)begin()};$('wamGui').onpointerup=end;$('wamGui').onpointercancel=end;$('wamGui').onkeyup=end;wamHost.gui.timer=setInterval(poll,40);wamHost.gui.resizeObserver=new ResizeObserver(queueWamGuiLayout);wamHost.gui.resizeObserver.observe($('wamGuiViewport'));if(gui)wamHost.gui.resizeObserver.observe(gui);queueWamGuiLayout();
 }catch(e){if(token===wamEditorToken&&project===S.session){$('wamContext').textContent='Interface unavailable';$('wamGui').removeAttribute('style');$('wamGuiFrame').removeAttribute('style');$('wamGui').replaceChildren(el('p','muted',e.message));$('wamViewFit').disabled=$('wamViewActual').disabled=true;wamHost.report(e)}}finally{wamHost.loading=Math.max(0,wamHost.loading-1);renderWamStatus()}
}
function closeWamEditor(returnToEditor=false){
 wamEditorToken++;wamMount=null;wamAutoAttempt=null;const gui=wamHost.gui;if(gui){clearInterval(gui.timer);gui.resizeObserver?.disconnect();cancelAnimationFrame(gui.layoutFrame);for(const t of [...automationTouches.values()])if(wamParameter(t.meta.param)?.uid===gui.ref.uid)endAutomationTouch(t.token);wamHost.gui=null;try{if(gui.rt.gui)gui.rt.module.destroyGui?.(gui.rt.gui)}catch{}gui.rt.gui=null;$('wamGui').replaceChildren();wamHost.capture(gui.rt).catch(e=>wamHost.report(e))}if(returnToEditor){S.mode='editor';S.scope=gui?.scope||'instrument';S.editorView=gui?.ref.kind==='effect'?'fx':'sound';requestRender()}
}
function renderWamParameters(rebuild=false){
 const gui=wamHost.gui;if(!gui)return;const rt=gui.rt;if(rebuild){wamParameterControls=[];$('wamParameterList').replaceChildren();for(const [id,p]of Object.entries(rt.info)){const row=el('label','wam-parameter'),input=el('input'),value=el('output');input.type='range';input.min=0;input.max=1000;input.step=p.type==='choice'||p.type==='boolean'?Math.max(1,Math.round(1000/((p.maxValue??1)-(p.minValue??0)||1))):1;input.setAttribute('aria-label',p.label||id);row.append(el('span','',p.label||id),input,value);$('wamParameterList').append(row);const control={id,input,value,p};wamParameterControls.push(control);input.oninput=()=>{const raw=wamHost.raw(rt,id,+input.value);rt.writing++;Promise.resolve(rt.node.setParameterValues({[id]:{id,value:raw,normalized:false}})).finally(()=>rt.writing--).catch(e=>wamHost.report(e));wamHost.parameterChanged(rt,id,raw);};input.onchange=()=>{for(const a of [...automationTouches.values()])if(wamParameter(a.meta.param)?.uid===rt.ref.uid)endAutomationTouch(a.token);gui.undo=false};}}
 for(const c of wamParameterControls){const a={target:rt.inst===null?'track':'instrument',inst:rt.inst,pad:null,param:'wam:'+rt.ref.uid+':'+c.id,base:wamHost.normalized(rt,c.id,rt.ref.params[c.id]??c.p.defaultValue??0),seq:rt.track?audio.contextOf(rt.track):sequence(),track:rt.track||track()},value=automationDisplay(a),raw=wamHost.raw(rt,c.id,value);if(document.activeElement!==c.input)c.input.value=value;c.value.textContent=c.p.choices?.[Math.round(raw)]??(Math.abs(raw)<10?raw.toFixed(2):raw.toFixed(1));c.input.classList.toggle('automation-ready',!!S.autoRecord);c.input.title=S.autoRecord?'AUTOMATION ready':''}
}
function renderWamLibrary(root){
 const tools=el('div','wam-library-tools'),input=el('input');input.type='url';input.id='libraryWamURL';input.value=wamURLDraft;input.oninput=()=>wamURLDraft=input.value;input.placeholder='https://…/index.js';input.setAttribute('aria-label','WAM download URL');const add=button(wamLibraryAdding?'ADDING…':'ADD FROM URL',async()=>{if(wamLibraryAdding)return;wamLibraryAdding=true;add.disabled=true;try{const ref=await wamHost.inspect(input.value);wamHost.trusted.add(ref.url+'#'+ref.hash);if(!wamHost.available.some(p=>p.url===ref.url&&p.hash===ref.hash))wamHost.registry.push(ref);wamHost.persistRegistry();wamURLDraft='';libraryNotice(ref.name+' added. Load it from Instrument Edit or Effects.','success');renderLibrary()}catch(e){libraryNotice(e.message,'error')}finally{wamLibraryAdding=false;add.disabled=false;if(S.tab==='plugins'&&$('libraryDialog').open)renderLibrary()}},'accent-button');add.disabled=wamLibraryAdding;tools.append(input,add);root.append(tools,el('p','muted','Plug-ins run code from their download source. Add sources you trust. Samples and downloaded code stay outside your saved song.'));
 const list=el('div','wam-library-list');for(const ref of wamHost.available){const row=el('article','wam-package-row'),info=el('div');info.append(el('strong','',ref.name),el('small','',(ref.kind==='instrument'?'INSTRUMENT':'EFFECT')+' · '+ref.version+' · '+(wamHost.isBundled(ref)?'INCLUDED':new URL(ref.url).host)));const actions=el('div','row-actions');actions.append(button(ref.kind==='instrument'?'LOAD INSTRUMENT':'ADD EFFECT',()=>{if(S.preview)returnOwn();closeLibrary();if(!instrument()&&ref.kind==='effect'){toast('Load an instrument first.');return}S.scope='instrument';openWamPicker(ref.kind,ref.kind==='instrument');loadWamChoice(ref)},'accent-button'));if(!wamHost.isBundled(ref))actions.append(button('REMOVE',()=>{wamHost.registry=wamHost.registry.filter(p=>p!==ref);wamHost.persistRegistry();renderLibrary()},'small-button'));row.append(info,actions);list.append(row)}root.append(list);
}
$('editorPlugin').onclick=()=>{if(S.editorView==='fx')openWamEffects();else openWamPicker('instrument')};
$('wamClosePicker').onclick=()=>$('wamPicker').close();$('wamURLForm').onsubmit=async e=>{e.preventDefault();if(wamUiBusy)return;const b=$('wamAddURL');b.disabled=true;$('wamPickerError').textContent='Checking source…';try{const ref=await wamHost.inspect($('wamSourceURL').value);if(ref.kind!==wamPickerTarget.kind)throw Error('Choose a '+wamPickerTarget.kind+' WAM for this slot.');wamHost.trusted.add(ref.url+'#'+ref.hash);await loadWamChoice(ref)}catch(e){$('wamPickerError').textContent=e.message}finally{b.disabled=false}};
$('wamEffectsClose').onclick=()=>$('wamEffects').close();$('wamAddEffect').onclick=()=>{$('wamEffects').close();S.scope=$('wamEffects').dataset.scope;openWamPicker('effect')};
$('wamBack').onclick=()=>{closeWamEditor(true);openWamEffects()};
$('wamParameterToggle').onclick=()=>{const panel=$('wamParameterPanel');panel.hidden=!panel.hidden;$('wamParameterToggle').setAttribute('aria-expanded',!panel.hidden);if(!panel.hidden)renderWamParameters(true)};
$('wamViewFit').onclick=()=>setWamGuiFit(true);$('wamViewActual').onclick=()=>setWamGuiFit(false);
$('wamRetry').onclick=()=>{wamHost.error='';renderWamStatus();if(['editor','plugin'].includes(S.mode)&&S.editorView==='sound'&&instrument()?.wam)openWamEditor(instrument().wam);else play()};$('wamDismiss').onclick=()=>{wamHost.error='';renderWamStatus()};

// Preserve synchronous native playback; dependency loading only applies to WAMs.
const playBeforeWam=play;play=function(song=S.mode==='song',startTick=null){
 if(audio.running||!wamRefs(S.session).length)return playBeforeWam(song,startTick);if(wamHost.loading){stop();return}
 const project=S.session,seqId=sequence().id;wamHost.useProject(project);audio.unlock();const token=++wamHost.playToken;wamHost.loading=1;wamHost.error='';renderWamStatus();
 return wamHost.prepareProject(project,seqId,song?'song':'sequence',()=>token===wamHost.playToken&&project===S.session).then(()=>{if(token!==wamHost.playToken||project!==S.session)return;wamHost.loading=0;playBeforeWam(song,startTick)}).catch(e=>{if(token===wamHost.playToken&&!e.message.includes('cancelled')){wamHost.report(e);if(S.preview)returnOwn()}}).finally(()=>{if(token===wamHost.playToken)wamHost.loading=0;renderWamStatus()});
};
const saveSongBeforeWam=saveSong;saveSong=function(){if(!wamRefs(S.session).length)return saveSongBeforeWam();return(async()=>{const project=S.session;try{await wamHost.snapshot();if(project===S.session)saveSongBeforeWam()}catch(e){wamHost.report(e)}})()};$('saveSong').onclick=saveSong;
const saveSoundBeforeWam=openSaveSound;openSaveSound=function(){if(!wamRefs(S.session).length)return saveSoundBeforeWam();return(async()=>{const project=S.session,index=S.inst;try{await wamHost.snapshot();if(project===S.session&&index===S.inst)saveSoundBeforeWam()}catch(e){wamHost.report(e)}})()};$('editorSave').onclick=openSaveSound;
const goMainBeforeWam=goMain;goMain=function(){if(S.preview||S.pendingPreview)returnOwn();closeWamEditor();goMainBeforeWam()};$('mainView').onclick=goMain;$('trackView').onclick=goMain;
const prepareSoundBeforeWam=prepareSound;prepareSound=function(){prepareSoundBeforeWam();wamHost.warm(instrument(),S.inst,track(),true).catch(()=>{})};
const renderEditorBeforeWam=renderEditor;renderEditor=function(){renderEditorBeforeWam();renderWamEditorControls()};
const renderBeforeWam=render;render=function(){
 let editing=S.mode==='editor'||S.mode==='plugin';
 if(wamMount&&(!editing||!sameWamEditor(wamMount,wamEditorContext(wamMount.ref,wamMount.scope))))closeWamEditor();
 if(wamHost.gui&&(!editing||!wamGuiMatchesSelection(wamHost.gui))){closeWamEditor();if(S.mode==='plugin')S.mode='editor'}
 if(S.mode==='plugin'&&!wamHost.gui)S.mode='editor';
 if(wamHost.gui&&editing)S.mode='plugin';
 const engine=editing&&S.editorView==='sound'&&S.scope==='instrument'?instrument()?.wam:null,open=editing&&(!!engine||!!wamHost.gui);
 document.body.classList.toggle('wam-open',!!open);$('editorPanel').classList.toggle('wam-editor-active',!!open);$('wamWorkspace').hidden=!open;
 renderBeforeWam();
 if(engine&&!wamHost.gui&&!wamUiBusy){
  const context=wamEditorContext(engine);if(!sameWamEditor(wamAutoAttempt,context)&&!wamMount){
   wamAutoAttempt=context;$('wamName').textContent=engine.name;$('wamContext').textContent='Loading interface…';$('wamBack').hidden=true;$('wamGuiKind').textContent='PLUG-IN INSTRUMENT';$('wamParameterPanel').hidden=true;$('wamGui').replaceChildren(el('p','muted','Loading '+engine.name+'…'));openWamEditor(engine);
  }
 }else if(!engine)wamAutoAttempt=null;
 renderWamStatus();
};
Object.assign(U808,{wamActions:{openPicker:openWamPicker,load:loadWamChoice,openEditor:openWamEditor,closeEditor:closeWamEditor,effects:openWamEffects}});
