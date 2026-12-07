function field(label,input){const row=el('label','');row.append(el('span','eyebrow',label),input);return row}
function textInput(value,placeholder,max=64){const n=el('input');n.value=value;n.placeholder=placeholder;n.maxLength=max;return n}
const isSoundFolder=p=>['folder','factory-folder'].includes(p?.kind),expandedSoundFolders=new Set;
function soundType(p){const i=p.kind==='loaded'?S.session.instruments[p.index]:p.instrument;if(p.kind==='wam'||i?.wam)return'WAM INSTRUMENT';if(isSoundFolder(p))return'FOLDER';if(p.kind==='kit'||i?.kind==='kit')return'DRUM KIT';const patch=i?.patch||p.pad?.patch||p;if(['kick','snare','hat','clap','tom','perc'].includes(patch.engine))return'DRUM VOICE';return(i?.mode||p.mode)==='mono'?'MONO SYNTH':'POLY SYNTH'}
function folders(){return S.presets.filter(p=>p.data.kind==='ur808-folder')}
function folderPath(id){const names=[],seen=new Set;while(id&&!seen.has(id)){seen.add(id);const f=folders().find(p=>p.id===id);if(!f)break;names.unshift(f.data.data.name);id=f.data.data.parent}return names.join(' / ')}
function revealSoundFolder(id){const seen=new Set;while(id&&!seen.has(id)){seen.add(id);expandedSoundFolders.add(id);id=folders().find(f=>f.id===id)?.data.data.parent||''}}
function soundFolderOf(p){const id=p.data.folder||'';return folders().some(f=>f.id===id)?id:''}
function folderOptions(select,value=''){select.replaceChildren(...[{id:'',name:'My sounds'},...folders().map(f=>({id:f.id,name:'My sounds / '+folderPath(f.id)}))].map(f=>{const o=el('option','',f.name);o.value=f.id;return o}));select.value=folders().some(f=>f.id===value)?value:''}
function openBrowser(scope='instrument'){if(scope==='pad'&&instrument()?.wam)scope='instrument';if(S.preview){toast('Download this song to My Songs to change its sounds.');return}finishAutomationRecording();releaseAll();S.loadTarget={inst:S.inst,pad:scope==='pad'?padIndex():null,scope};S.search='';S.selectedSound=null;if(!['all','loaded','factory','mine'].includes(S.soundLocation))S.soundLocation='all';$('soundSearch').value='';renderBrowser();$('soundGrid').scrollTop=0;if(!$('browser').open)$('browser').showModal()}
function librarySounds(){return[...wamHost.available.filter(p=>p.kind==='instrument').map(ref=>({id:'wam-'+ref.hash,name:ref.name,category:'Plug-ins',family:'Plug-ins',kind:'wam',ref})),...S.session.instruments.map((i,index)=>i?{id:'loaded-'+index,name:i.name,category:'In song',kind:'loaded',index}:null).filter(Boolean),...FACTORY_KITS.map(k=>({id:k.id,name:k.name,kitSource:k.source,category:'Factory',family:'Drums',kind:'kit'})),...FACTORY_SOUNDS.map(p=>({...p,category:'Factory'})),...S.presets.filter(p=>p.data.kind!=='ur808-folder').map(p=>{const d=p.data,meta={id:p.id,category:'My sounds',folder:soundFolderOf(p)};if(['ur808-instrument','ur808-sound'].includes(d.kind))return{...meta,name:d.data.name,kind:'saved-instrument',instrument:d.data};if(d.kind==='ur808-pad')return{...meta,name:d.data.patch.name,kind:'saved-pad',pad:d.data};return{...d,...meta}})]}
function sortSoundFiles(list){return list.sort((a,b)=>(b.kind==='kit')-(a.kind==='kit')||(a.kind==='kit'&&b.kind==='kit'?FACTORY_KITS.findIndex(k=>k.id===a.id)-FACTORY_KITS.findIndex(k=>k.id===b.id):a.name.localeCompare(b.name)))}
function filteredSounds(){
 const location=S.soundLocation,search=S.search.trim().toLowerCase(),pad=S.loadTarget?.pad!=null;
 const files=librarySounds().filter(p=>(!pad||!['kit','loaded','saved-instrument','wam'].includes(p.kind))&&(location==='all'||location==='loaded'&&p.kind==='loaded'||location==='factory'&&p.category==='Factory'||location==='mine'&&p.category==='My sounds'));
 if(search)return sortSoundFiles(files.filter(p=>[p.name,p.family,p.engine,p.folder?folderPath(p.folder):''].some(s=>s?.toLowerCase().includes(search)))).map(p=>({...p,depth:0,parent:null}));
 const rows=[],dirs=folders(),add=(p,depth=0,parent=null)=>rows.push({...p,depth,parent,expanded:isSoundFolder(p)&&expandedSoundFolders.has(p.id)});
 if(['all','factory'].includes(location))for(const [n,family]of FACTORY_FOLDERS.entries()){
  const dir={id:'factory-folder-'+n,name:family,kind:'factory-folder',family,category:'Factory'};add(dir);if(expandedSoundFolders.has(dir.id))for(const p of sortSoundFiles(files.filter(p=>p.category==='Factory'&&p.family===family)))add(p,1,dir.id);
 }
 if(location==='all'){const dir={id:'wam-folder',name:'Plug-ins',kind:'factory-folder',family:'Plug-ins',category:'Plug-ins'};add(dir);if(expandedSoundFolders.has(dir.id))for(const p of files.filter(p=>p.kind==='wam'))add(p,1,dir.id)}
 if(['all','mine'].includes(location)){
  const walk=(parent='',depth=0,seen=new Set)=>{for(const f of dirs.filter(f=>f.data.data.parent===parent).sort((a,b)=>a.data.data.name.localeCompare(b.data.data.name))){if(seen.has(f.id))continue;const next=new Set(seen);next.add(f.id);add({id:f.id,name:f.data.data.name,kind:'folder',category:'My sounds'},depth,parent||null);if(expandedSoundFolders.has(f.id))walk(f.id,depth+1,next)}for(const p of sortSoundFiles(files.filter(p=>p.category==='My sounds'&&p.folder===parent)))add(p,depth,parent||null)};walk();
 }
 if(['all','loaded'].includes(location))for(const p of sortSoundFiles(files.filter(p=>p.kind==='loaded')))add(p);
 return rows;
}
function updateBrowserSelection(){const rows=filteredSounds(),p=rows.find(p=>p.id===S.selectedSound);for(const row of $('soundGrid').children){const selected=row.dataset.sound===p?.id;row.classList.toggle('selected',selected);row.setAttribute('aria-selected',selected)}const active=[...$('soundGrid').children].find(row=>row.dataset.sound===p?.id);if(active)$('soundGrid').setAttribute('aria-activedescendant',active.id);else $('soundGrid').removeAttribute('aria-activedescendant');$('useSound').disabled=!p;$('useSound').textContent=isSoundFolder(p)?p.expanded?'COLLAPSE FOLDER':'EXPAND FOLDER':S.loadTarget?.pad!=null?'USE ON PAD':'USE INSTRUMENT';const own=S.presets.find(x=>x.id===p?.id);$('deleteSound').hidden=!own;$('moveSoundFolder').hidden=!own||own.data.kind==='ur808-folder';if(own&&own.data.kind!=='ur808-folder')folderOptions($('moveSoundFolder'),own.data.folder)}
function selectBrowserSound(p,hear=true){S.selectedSound=p.id;if(p.kind==='folder')S.soundFolder=p.id;else if(p.category==='My sounds')S.soundFolder=p.folder||'';else S.soundFolder='';if(p.kind==='factory-folder')S.factoryFolder=p.family;updateBrowserSelection();if(hear&&!isSoundFolder(p))auditionSound(p)}
function toggleSoundFolder(p,open=!expandedSoundFolders.has(p.id)){S.selectedSound=p.id;if(p.kind==='folder')S.soundFolder=p.id;else{S.soundFolder='';S.factoryFolder=p.family}if(open)expandedSoundFolders.add(p.id);else expandedSoundFolders.delete(p.id);renderBrowser();$('soundGrid').focus({preventScroll:true})}
function activateBrowserSound(){if(!$('browser').open)return;const p=filteredSounds().find(p=>p.id===S.selectedSound);if(!p)return;if(isSoundFolder(p)){toggleSoundFolder(p);return}applySound(p)}
let browserTap={id:null,at:0};
function renderBrowser(){
 const target=S.loadTarget;if(!target)return;$('browserTitle').textContent=target.pad!=null?'Load sound onto pad '+String.fromCharCode(65+Math.floor(target.pad/16))+String(target.pad%16+1).padStart(2,'0'):'Load instrument';$('soundLocation').value=S.soundLocation;
 $('soundPath').textContent=({all:'ALL INSTRUMENTS',loaded:'IN THIS SONG',factory:'FACTORY INSTRUMENTS',mine:'MY SOUNDS'})[S.soundLocation];$('newKit').hidden=target.pad!=null;$('loadPlugin').hidden=target.pad!=null;$('loadPlugin').disabled=S.preview||S.session.instruments.findIndex(i=>!i)<0;$('loadPlugin').title=$('loadPlugin').disabled?'The song holds 64 instruments. Choose an instrument already in the song.':'Load a plug-in instrument or add one from a download URL';
 const rows=filteredSounds(),grid=$('soundGrid'),scroll=grid.scrollTop;grid.replaceChildren();for(const p of rows){const folder=isSoundFolder(p),row=button('',()=>{},'sound-file');row.role='treeitem';row.tabIndex=-1;row.id='sound-file-'+grid.children.length;row.dataset.sound=p.id;row.dataset.kind=p.kind||'patch';row.style.setProperty('--depth',Math.min(p.depth,8));row.setAttribute('aria-level',p.depth+1);if(folder)row.setAttribute('aria-expanded',p.expanded);row.setAttribute('aria-label',p.name+', '+soundType(p));row.append(el('span','file-symbol',folder?p.expanded?'▾':'▸':soundType(p)==='DRUM KIT'?'▦':'♪'),el('strong','file-name',p.name),el('small','file-source',p.category==='Factory'&&!folder?'Factory / '+p.family:p.category),el('span','file-type',soundType(p)));
  row.onclick=e=>{if(folder){toggleSoundFolder(p);return}if(e.pointerType==='touch'){const now=performance.now();if(browserTap.id===p.id&&now-browserTap.at<450){S.selectedSound=p.id;activateBrowserSound();browserTap={id:null,at:0};return}browserTap={id:p.id,at:now}}selectBrowserSound(p,e.detail<2);grid.focus({preventScroll:true})};row.ondblclick=e=>{e.preventDefault();if(folder)return;S.selectedSound=p.id;activateBrowserSound()};grid.append(row)
 }
 if(!rows.length)grid.append(el('p','muted',S.search?'No matching sounds.':'This folder is empty.'));const dirs=rows.filter(isSoundFolder).length,sounds=rows.length-dirs;$('soundCount').textContent=(dirs?dirs+' FOLDERS'+(sounds?' · ':''):'')+(sounds||!dirs?sounds+' SOUNDS':'');grid.scrollTop=scroll;updateBrowserSelection();
}
function sourceSound(source){if(source.kind==='wam'){const i=makeSound('Analog Sun');i.wam=wamRecipe({...copy(source.ref),uid:projectId('wam')});i.name=i.wam.name;i.mode=i.wam.id==='com.sequencerParty.synth101'?'mono':'poly';return i}if(source.kind==='loaded')return S.session.instruments[source.index];if(source.kind==='saved-instrument'){const i=soundFrom(source.instrument);if(i.wam)i.wam.uid=projectId('wam');for(const p of i.plugins||[])p.uid=projectId('wam');return i}if(source.kind==='kit'||FACTORY_SOUNDS.some(p=>p.id===source.id)){const i=makeSound(source.kind==='kit'?source.kitSource:source.id);if(source.kind==='kit')i.name=source.name;return i}const i=makeSound('Analog Sun'),p=source.kind==='saved-pad'?source.pad.patch:source;i.patch=voicePatch(p);i.name=p.name;i.root=p.engine==='bass'?36:48;i.mode=p.engine==='bass'?'mono':'poly';i.pads.forEach(p=>p.patch=null);retune(i);i.fx=effects(source.kind==='saved-pad'?source.pad.fx:source.fx);return i}
function auditionSound(source){wamHost.clearAudition();audio.unlock();audio.setVolume(S.session.master);const i=sourceSound(source);if(i.wam||i.plugins?.length){wamHost.useProject(S.session);return wamHost.prepareSound(i,99,null).then(()=>audio.playPad({...i,mute:false},99,0,audio.ctx.currentTime,.83,.6)).catch(e=>wamHost.report(e))}const p=i.pads[0].patch||i.patch,gate=p.design&&!drumEngine(p)?Math.max(.6,p.design.amp.attack/1000+.6):.35;audio.playPad({...i,mute:false},99,0,audio.ctx.currentTime,.83,gate)}
function applySound(source){const t=S.loadTarget;if(!t)return;finishAutomationRecording();rememberUndo();if(t.pad!=null){const i=S.session.instruments[t.inst];if(!i)return;const patch=source.kind==='saved-pad'?source.pad.patch:source;i.pads[t.pad].patch=voicePatch(patch);if(source.fx)i.pads[t.pad].fx=effects(source.fx);if(source.kind==='saved-pad')Object.assign(i.pads[t.pad],{...copy(source.pad),patch:voicePatch(source.pad.patch),fx:source.pad.fx?effects(source.pad.fx):null});S.inst=t.inst;S.memory[t.inst]={bank:Math.floor(t.pad/16),pad:t.pad%16};S.scope='pad'}else if(source.kind==='loaded'){if(!track())ensureTrack();selectInstrument(source.index)}else{const index=emptyHardwareSlot(t.rackSlot);if(index<0){toast('The song holds 64 instruments. Choose a loaded instrument.');history.pop();return}S.session.instruments[index]=sourceSound(source);S.inst=index;S.memory[index]={bank:0,pad:0};if(!track())ensureTrack();track().instrument=index;S.scope='instrument';S.rollLayer=index;focusRoll()}
 audio.clearBuses();$('browser').close();changed();prepareSound();if(t.pad==null&&instrument()?.wam)openEditor();toast(source.name+' ready.')}
function presetSnapshot(){const i=instrument();if(!i)return null;const p=i.pads[padIndex()];return S.scope==='pad'&&!i.wam?{kind:'ur808-pad',data:{patch:voicePatch(selectedPad().patch),note:p.note,chord:p.chord,level:p.level,mute:false,fx:p.fx?effects(p.fx):null}}:{kind:'ur808-sound',data:soundFrom(i)}}
function savePreset(options={}){if(S.presets.length>=256){toast('Your sound library holds 256 items.');return false}const data=options.data?copy(options.data):presetSnapshot();if(!data)return false;const name=textLimit(options.name?.trim()||(data.kind==='ur808-pad'?data.data.patch.name:data.data.name),40);if(data.kind==='ur808-pad')data.data.patch.name=name;else data.data.name=name;data.folder=folders().some(f=>f.id===(options.folder??S.soundFolder))?(options.folder??S.soundFolder):'';const id=uid();S.presets.push({id,data});enqueue('preset',{id,data});toast(name+' saved to My sounds.');if($('browser').open)renderBrowser();return true}
let pendingSoundSave=null;
function openSaveSound(){borrowing=false;for(const id of ['borrowScopeLabel','borrowInstrumentLabel','borrowPadLabel'])$(id).hidden=true;if(!instrument()||S.scope==='track')return;releaseAll();pendingSoundSave=presetSnapshot();const pad=pendingSoundSave.kind==='ur808-pad';$('saveSoundTitle').textContent=pad?'Save pad sound':'Save instrument';$('saveSoundScope').textContent=pad?'Only pad '+String.fromCharCode(65+memory().bank)+String(memory().pad+1).padStart(2,'0')+' will be saved.':'The whole instrument, including its pad banks and effects, will be saved.';$('saveSoundName').value=pad?selectedPad().patch.name:instrument().name;folderOptions($('saveSoundFolder'),S.soundFolder);$('saveSoundDialog').showModal();$('saveSoundName').select()}
$('saveSoundForm').onsubmit=e=>{e.preventDefault();if(savePreset({name:$('saveSoundName').value,folder:$('saveSoundFolder').value,data:pendingSoundSave})){const name=$('saveSoundName').value;$('saveSoundDialog').close();pendingSoundSave=null;toast(name+' saved to My sounds.','success');if($('libraryDialog').open)renderLibrary()}};$('cancelSaveSound').onclick=()=>$('saveSoundDialog').close();
$('folderForm').onsubmit=e=>{e.preventDefault();const name=textLimit($('folderName').value.trim(),40);if(!name)return;if(S.presets.length>=256){toast('Your sound library holds 256 items.');return}const parent=folders().some(f=>f.id===S.soundFolder)&&['all','mine'].includes(S.soundLocation)?S.soundFolder:'',id=uid(),data={kind:'ur808-folder',data:{name,parent}};S.presets.push({id,data});enqueue('preset',{id,data});S.soundLocation='mine';S.soundFolder=id;S.selectedSound=id;revealSoundFolder(id);$('folderDialog').close();renderBrowser();if($('libraryDialog').open)renderLibrary()};$('newFolder').onclick=()=>{$('folderName').value='';$('folderDialog').showModal();$('folderName').focus()};$('cancelFolder').onclick=()=>$('folderDialog').close();
$('soundLocation').onchange=()=>{S.soundLocation=$('soundLocation').value;S.soundFolder='';S.factoryFolder='';S.selectedSound=null;renderBrowser();$('soundGrid').scrollTop=0};$('closeBrowser').onclick=()=>$('browser').close();$('soundSearch').oninput=()=>{S.search=$('soundSearch').value;S.selectedSound=null;renderBrowser();$('soundGrid').scrollTop=0};$('useSound').onclick=activateBrowserSound;
$('moveSoundFolder').onchange=()=>{const p=S.presets.find(p=>p.id===S.selectedSound);if(!p)return;p.data.folder=$('moveSoundFolder').value;revealSoundFolder(p.data.folder);enqueue('preset',{id:p.id,data:p.data});renderBrowser()};$('deleteSound').onclick=()=>{const p=S.presets.find(p=>p.id===S.selectedSound);if(!p)return;if(p.data.kind==='ur808-folder'&&S.presets.some(x=>x.data.folder===p.id||x.data.kind==='ur808-folder'&&x.data.data.parent===p.id)){toast('Move the contents out before deleting this folder.');return}confirmAction('Delete '+(p.data.kind==='ur808-folder'?p.data.data.name:filteredSounds().find(x=>x.id===p.id)?.name)+'?','Remove this item from My sounds.',()=>{S.presets=S.presets.filter(x=>x.id!==p.id);enqueue('drop-preset',{id:p.id});S.selectedSound=null;renderBrowser()},'DELETE')};
$('soundGrid').addEventListener('keydown',e=>{
 const rows=filteredSounds(),index=rows.findIndex(p=>p.id===S.selectedSound),p=rows[index];
 if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();const n=e.key==='Home'?0:e.key==='End'?rows.length-1:clamp(index+(e.key==='ArrowDown'?1:-1),0,rows.length-1);if(rows[n]){selectBrowserSound(rows[n]);[...$('soundGrid').children].find(r=>r.dataset.sound===rows[n].id)?.scrollIntoView({block:'nearest'})}}
 else if(e.key==='Enter'){e.preventDefault();e.stopPropagation();activateBrowserSound()}
 else if(['ArrowLeft','ArrowRight','Backspace'].includes(e.key)){e.preventDefault();e.stopPropagation();if(!p)return;if(e.key==='ArrowRight'){if(isSoundFolder(p)&&!p.expanded)toggleSoundFolder(p,true);else if(rows[index+1]?.parent===p.id)selectBrowserSound(rows[index+1],false)}else if(isSoundFolder(p)&&p.expanded)toggleSoundFolder(p,false);else if(p.parent){const parent=rows.find(f=>f.id===p.parent);if(parent)selectBrowserSound(parent,false)}}
});
$('loadPlugin').onclick=()=>{if(S.preview||S.loadTarget?.pad!=null)return;openWamPicker('instrument',true)};
$('newKit').onclick=()=>{const index=emptyHardwareSlot(S.loadTarget?.rackSlot);if(index<0){toast('The song holds 64 instruments.');return}rememberUndo();const i=makeSound();i.name=nextName('Drum Kit',S.session.instruments);S.session.instruments[index]=i;if(!track())ensureTrack();selectInstrument(index);$('browser').close();openEditor();changed()};

let palCleanupVersion=0;
function requestUnlisten(){const version=++palCleanupVersion;S.needsUnlisten=true;persist();if(S.link)ship.poke({unlisten:null}).then(()=>{if(version===palCleanupVersion&&(!S.preview||S.preview.local)&&!S.pendingPreview){S.needsUnlisten=false;persist()}}).catch(()=>{})}
function restorePalWatch(){if(S.pendingPreview)return;if(!S.preview||S.preview.local){requestUnlisten();return}if(S.link){palCleanupVersion++;S.needsUnlisten=false;ship.poke({listen:{host:S.preview.author,id:S.preview.id}}).catch(()=>{})}}
function failPalRequest(request,message){if(S.pendingPreview!==request)return;clearTimeout(S.listenTimer);S.pendingPreview=null;restorePalWatch();toast(message,'error');renderLibrary()}
async function listen(host,id,autoPlay=true,purpose='listen',open=false){
 if(!validSongRef({host,id})||!S.link)return;palCleanupVersion++;S.needsUnlisten=false;clearTimeout(S.listenTimer);const request={host,id,autoPlay,purpose,open};S.pendingPreview=request;if(autoPlay)audio.unlock();
 S.listenTimer=setTimeout(()=>failPalRequest(request,'This ship has not responded. Try again.'),20000);if($('libraryDialog').open)renderLibrary();
 try{await ship.poke({listen:{host,id}})}catch(e){failPalRequest(request,e.message)}
}
function palSongAction(host,id,action='listen'){
 const current=!S.preview?.local&&S.preview?.author===host&&S.preview?.id===id;
 if(action==='listen'&&palSongIsActive(host,id)){stopLibraryPreview();return}
 if(current&&action!=='listen'){if(action==='download')savePalSong(S.preview);else openBorrowSound(S.preview);return}
 if(S.pendingPreview)return;
 if(current){libraryTogglePlayback();return}
 listen(host,id,action==='listen',action);
}
let palDownload=null;
function palDownloadMatch(source,saved){
 const ref={host:source.author,id:source.id},incoming=songIdentity(source.data,ref),local=songIdentity(saved.data,{host:saved.author||S.our,id:saved.id}),from=saved.data.lineage?.source,prior=source.data.lineage?.source,same=(a,b)=>a&&b&&a.host===b.host&&a.id===b.id;
 if(incoming&&incoming===local)return saved.data.songUid?5:4;
 // Older versions did not carry an ID. Retain their known share references,
 // or recognize an unchanged old payload, without treating a new branch as
 // the original just because both retain the same contributor/source history.
 if(!source.data.songUid&&same(prior,{host:saved.author||S.our,id:saved.id}))return 6;
 if(!saved.data.songUid&&(same(from,ref)||same(prior,{host:saved.author||S.our,id:saved.id})||same(from,prior)))return 3;
 if(!saved.data.songUid&&songFingerprint(saved.data)===songFingerprint(source.data))return 2;
 return saved.title.trim().toLowerCase()===source.data.title.trim().toLowerCase()?1:0;
}
function savePalSong(song){
 if(!validSongRef({host:song?.author,id:song?.id})||LIB.downloading.has(song.author+':'+song.id)||$('downloadDialog').open)return;
 try{const source={...song,data:normalizeProject(song.data)},matches=S.songs.map(saved=>({saved,rank:palDownloadMatch(source,saved)})).filter(x=>x.rank).sort((a,b)=>b.rank-a.rank||Number(b.saved.id===librarySongId())-Number(a.saved.id===librarySongId())||librarySavedTime(b.saved.updated)-librarySavedTime(a.saved.updated));
  if(!matches.length){commitPalDownload(source);return}
  const saved=matches[0].saved,loaded=saved.id===librarySongId(),unsaved=loaded&&songFingerprint(libraryWorking())!==songFingerprint(saved.data);palDownload={source,id:saved.id};
  $('downloadQuestion').textContent='You already have “'+saved.title+'” in My Songs. Replace your saved version?';
  $('downloadWarning').textContent=unsaved?'Replacing also replaces your unsaved changes in the studio.':'';$('downloadWarning').hidden=!unsaved;
  $('downloadKeepBoth').disabled=S.songs.length>=64;$('downloadError').textContent=S.songs.length>=64?'My Songs is full (64 songs). You can replace this song or close this window.':'';
  $('downloadDialog').showModal();
 }catch(e){toast(e.message,'error')}
}
function applyDownloadedUpdate(song){
 if(librarySongId()!==song.id)return;
 if(S.preview){S.own.session=copy(song.data);S.own.reloaded=true;S.own.history=[];S.dirty=true;S.rev++;persist()}
 else{adoptSession(copy(song.data),song.id);changed();if(wamRefs(S.session).length){audio.unlock();prepareSound()}}
}
async function commitPalDownload(source,id=null,fresh=false){
 const key=source.author+':'+source.id;if(LIB.downloading.has(key))return;
 const old=id&&S.songs.find(s=>s.id===id);if(id&&!old){$('downloadError').textContent='That saved song was removed. Close this window and download again.';return}
 let saved;LIB.downloading.add(key);
 try{const data=downloadedProject(source.data,{host:source.author,id:source.id,title:source.title});if(old){data.title=old.title;if(!source.data.songUid&&old.data.songUid&&palDownloadMatch(source,old)>1)data.songUid=old.data.songUid}saved=storeLibrarySong(data,id,fresh);if(!saved){$('downloadError').textContent='The download could not be saved. Your library holds 64 songs.';return}if(old)applyDownloadedUpdate(saved);$('downloadDialog').close();renderLibrary();libraryNotice('Saving '+saved.title+'…');
  let pending;while(S.link&&(pending=S.outbox.find(e=>e.tag==='save'&&e.payload.id===saved.id)))await sendSyncEntry(pending);
  const queued=S.outbox.some(e=>e.tag==='save'&&e.payload.id===saved.id);toast(saved.title+(old?' updated':' downloaded')+' in My Songs.'+(queued?' Saved locally; waiting for your ship.':''),queued?'info':'success',{label:'MY SONGS',run:()=>{LIB.search='';LIB.sort='recent';openLibrary('songs')}});
 }catch(e){toast(e.message+(saved?' The download is kept locally. Use Retry Sync to send it to your ship.':''),'error',saved?{label:'RETRY SYNC',run:retrySync}:null)}
 finally{LIB.downloading.delete(key);renderLibrary()}
}
$('closeDownload').onclick=()=>$('downloadDialog').close();$('downloadDialog').addEventListener('close',()=>palDownload=null);
$('downloadForm').onsubmit=e=>{e.preventDefault();if(palDownload)commitPalDownload(palDownload.source,palDownload.id)};
$('downloadKeepBoth').onclick=()=>{if(palDownload)commitPalDownload(palDownload.source)};
function beginSongPreview(song,data,resume=true,open=false){
 if(!S.preview)S.own={session:S.session,songId:S.songId,inst:S.inst,seq:S.seq,track:S.track,trackBank:S.trackBank,mode:S.mode,scope:S.scope,editorView:S.editorView,follow:S.follow,rollStart:S.rollStart,rollSpan:S.rollSpan,rollBase:S.rollBase,rollLayer:S.rollLayer,memory:copy(S.memory),rollSelection:copy(S.rollSelection),selectedEvent:S.selectedEvent,rollTool:S.rollTool,rollLane:S.rollLane,rollSnap:S.rollSnap,rollNoteLength:S.rollNoteLength,rollRowHeight:S.rollRowHeight,rollCursor:S.rollCursor,rollDrumStart:S.rollDrumStart,rollInspectorOpen:S.rollInspectorOpen,songCursor:S.songCursor,songStart:S.songStart,songSpan:S.songSpan,songClip:S.songClip,songFollow:S.songFollow,wamEditor:wamHost.gui?{uid:wamHost.gui.ref.uid,scope:wamHost.gui.scope}:null,history:copy(history)};
 adoptSession(data);LIB.previewCursor=0;LIB.previewEnded=false;LIB.previewStarted=resume;S.preview={...song,data};if(resume)play(!!S.session.arrangement.length);if(open)openLibrary('pals');requestRender();renderLibrary();
}
function listenSavedSong(id){
 if(S.preview?.local&&S.preview.id===id){if(LIB.previewStarted&&!LIB.previewEnded)stopLibraryPreview();else libraryTogglePlayback();return}
 const song=S.songs.find(s=>s.id===id);if(!song)return;
 let data;try{data=normalizeProject(song.data)}catch(e){toast(e.message,'error');return}
 audio.unlock();clearTimeout(S.listenTimer);const remote=S.pendingPreview||S.preview&&!S.preview.local;S.pendingPreview=null;
 if(remote||S.needsUnlisten)requestUnlisten();
 beginSongPreview({...song,local:true},data);
}
function receivePreview(song){
 const request=S.pendingPreview||S.preview&&!S.preview.local&&{host:S.preview.author,id:S.preview.id,purpose:'update',autoPlay:audio.running};if(!request||song.id!==request.id||song.author!==request.host)return;
 let data;try{data=normalizeProject(song.data)}catch{if(S.pendingPreview)failPalRequest(request,'This song needs a compatible ur-808 version.');return}
 clearTimeout(S.listenTimer);S.pendingPreview=null;
 if(['download','borrow'].includes(request.purpose)){try{const source={...song,data};if(request.purpose==='download')savePalSong(source);else openBorrowSound(source)}catch(e){toast(e.message,'error')}finally{restorePalWatch()}renderLibrary();return}
 if(S.preview?.author===song.author&&S.preview?.id===song.id&&JSON.stringify(S.preview.data)===JSON.stringify(data)){if(request.autoPlay&&request.purpose!=='update'){stop();LIB.previewCursor=0;LIB.previewEnded=false;LIB.previewStarted=true;play(!!S.session.arrangement.length)}renderLibrary();return}
 beginSongPreview(song,data,!!request.autoPlay,request.open);
}
function returnOwn(send=true){
 clearTimeout(S.listenTimer);const pending=S.pendingPreview,remote=!!pending||!!S.preview&&!S.preview.local;S.pendingPreview=null;
 if(!S.preview){if(send&&pending)requestUnlisten();if($('libraryDialog').open)renderLibrary();return}
 const own=S.own;S.preview=null;S.own=null;adoptSession(own.session,own.songId);audio.plan=[];if(!own.reloaded){S.inst=own.inst;S.seq=own.seq;S.track=own.track;S.trackBank=own.trackBank;S.mode=own.mode;
 for(const key of ['scope','editorView','follow','rollStart','rollSpan','rollBase','rollLayer','rollSelection','selectedEvent','rollTool','rollLane','rollSnap','rollNoteLength','rollRowHeight','rollCursor','rollDrumStart','rollInspectorOpen','songCursor','songStart','songSpan','songClip','songFollow'])S[key]=own[key];S.memory=own.memory;history.push(...own.history||[]);if(S.mode==='plugin'){S.mode='editor';const view=own.wamEditor,project=S.session,ref=view&&wamRefs(project).find(x=>x.ref.uid===view.uid&&(view.scope==='track'?x.track===track():x.inst===S.inst))?.ref;if(ref)queueMicrotask(()=>{if(S.session===project&&!S.preview&&S.mode==='editor')openWamEditor(ref,view.scope)})}LIB.previewStarted=false;LIB.previewCursor=0;LIB.previewEnded=false;
 }else{LIB.previewStarted=false;LIB.previewCursor=0;LIB.previewEnded=false;if(wamRefs(S.session).length){audio.unlock();prepareSound()}}
 if(send&&remote)requestUnlisten();requestRender();if($('libraryDialog').open)renderLibrary();
}
$('library').onclick=()=>openLibrary();
const NB={session:null,context:null},framed=parent!==window;
function validSongRef(x){return!!x&&(!x.kind||x.kind==='ur808-song')&&typeof x.host==='string'&&/^~[a-z-]{3,180}$/.test(x.host)&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(x.id)}
function nbSend(type,payload={}){if(framed&&NB.session)parent.postMessage({source:'noltbook-plugin',protocol:1,session:NB.session,type,payload},location.origin)}
async function publishArtifact(song){if(S.publishing||!S.link||!NB.session)return;if(!song.published){toast('Publish the song to pals before adding it to a note.');return}S.publishing=true;renderLibrary();nbSend('nb:publish',{name:'ur-808 / '+song.title,data:{kind:'ur808-song',host:S.our,id:song.id}})}
function handleArtifact(){if(!S.hydrated||!S.artifact)return;const ref=S.artifact;S.artifact=null;if(ref.host===S.our){const song=S.songs.find(s=>s.id===ref.id);if(song){adoptSession(normalizeProject(song.data),song.id);markSongOpened(song.id);changed()}else toast('That song is no longer in your library.')}else listen(ref.host,ref.id,false,'listen',true)}
function boot(context){if(context){S.tool=context.mode==='private-tool';const ref=context.artifact?.data||context.context;S.artifact=validSongRef(ref)?ref:null;if(S.tool)openLibrary('songs');handleArtifact()}if(started){requestRender();return}started=true;const q=new URLSearchParams(location.search),ref={host:q.get('host'),id:q.get('song')};if(!S.artifact&&validSongRef(ref))S.artifact=ref;render();ship.connect();requestAnimationFrame(animate)}
addEventListener('message',e=>{if(!framed||e.source!==parent||e.origin!==location.origin)return;const d=e.data;if(d?.source!=='noltbook-host'||d.protocol!==1)return;if(d.type==='nb:init'){if(typeof d.session!=='string'||!d.session||NB.session&&NB.session!==d.session)return;NB.session=d.session;NB.context=d.payload||{};boot(NB.context);return}if(d.session!==NB.session)return;if(d.type==='nb:publish-result'){S.publishing=false;renderLibrary();if(d.payload?.ok)nbSend('nb:close');else toast('Could not add the song to this note.','error')}});
addEventListener('visibilitychange',()=>{if(document.hidden)releaseAll();else if(S.link)refreshPals()});setInterval(()=>{if(!document.hidden&&S.link)refreshPals()},60000);addEventListener('pagehide',()=>{releaseAll();persist();ship.close();audio.stop()});addEventListener('pageshow',e=>{if(e.persisted){ship.closed=false;ship.connect()}});addEventListener('resize',()=>{requestRender();if($('browser').open)renderBrowser()});
render();if(framed){parent.postMessage({source:'noltbook-plugin',protocol:1,type:'nb:ready'},location.origin);setTimeout(()=>boot(null),1500)}else boot(null);
Object.assign(U808,{state:S,audio,ship,fact,actions:{play,stop,liveDown,liveUp,selectInstrument,selectTrack,selectSequence,selectBank,setMode,parameterList,openBrowser,openLibrary,saveSong,loadSong,listen,listenSavedSong,returnOwn,palSongAction,savePalSong,savePreset,undo,deleteSelected,addTrack,duplicateTrack,addSequence,duplicateSequence,appendSequence,changeBars,toggleRecord,newSong,zoomRoll,clearTrack,walkTrack,showPianoRoll,openEditor}});
