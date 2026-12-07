// The note editor owns its tools, viewport, note dynamics and track-volume lane.
const ROLL_DIVISIONS=[[0,'OFF'],[960,'1/4'],[480,'1/8'],[320,'1/8 T'],[240,'1/16'],[160,'1/16 T'],[120,'1/32'],[60,'1/64']];
const ROLL_LENGTHS=[[3840,'1 BAR'],[1920,'1/2'],[960,'1/4'],[720,'1/8 D'],[480,'1/8'],[320,'1/8 T'],[240,'1/16'],[160,'1/16 T'],[120,'1/32'],[60,'1/64']];
const ROLL_SELECTED={fill:'#45dcff',edge:'#e8fcff',text:'#08313d',handle:'#ffffff'};
const ROLL_COLORS=['#8db9c5','#dbb27c','#a5c092','#ba9dc9','#d99e91','#9cb1da'];
let rollDrag=null,rollPinch=null,rollSuppressTouch=false,rollKeyVoice=null,rollClipboard=null,laneDrag=null;
const rollPointers=new Map;

function clearRollSelection(){S.selectedEvent=null;S.rollSelection=[]}
function rollNotes(){return(track()?.events||[]).filter(e=>S.rollLayer<0||e.inst===S.rollLayer)}
function selectedNotes(){const ids=new Set(S.rollSelection||[]);if(S.selectedEvent)ids.add(S.selectedEvent);return rollNotes().filter(e=>ids.has(e.id))}
function selectRollNotes(ids,primary=ids.at(-1)){
 S.rollSelection=[...new Set(ids)];S.selectedEvent=(S.rollSelection.includes(primary)?primary:S.rollSelection.at(-1))||null;
 const e=track()?.events.find(e=>e.id===S.selectedEvent);if(e){S.noteVelocity=e.velocity;S.rollNoteLength=e.len}requestRender();
}
function focusRoll(){
 clearRollSelection();S.rollLayer=S.inst>=0?S.inst:track()?.events[0]?.inst??-1;
 if(S.inst<0&&S.rollLayer>=0)S.inst=S.rollLayer;
 const notes=rollNotes();S.rollBase=notes.length?Math.max(12,Math.min(...notes.map(e=>e.note))-4):Math.max(12,(instrument()?.root||48)-5);
 S.rollCursor=0;S.rollNeedsFocus=true;
}
function unswingTick(tick,t){const grid=t?.quantize||240,pair=grid*2,phase=((tick%pair)+pair)%pair,split=pair*(t?.swing||50)/100;return tick-phase+(phase<split?phase/split*grid:grid+(phase-split)/(pair-split)*grid)}
function rollSnapTick(tick,bypass=false,floor=false){const grid=bypass?0:S.rollSnap;return Math.round(grid?(floor?Math.floor(tick/grid+1e-9):Math.round(tick/grid))*grid:tick)}
function rollPosition(tick){const beat=PPQ*4/S.session.meter.unit,bar=ticksPerBar(S.session);return Math.floor(tick/bar)+1+'.'+(Math.floor(tick/beat)%S.session.meter.beats+1)}
function rollNumber(n){return Math.round(n*1000)/1000}
function setRollInput(id,value){if(document.activeElement!==$(id))$(id).value=value}
function rollOptions(id,rows,value){const select=$(id),key=JSON.stringify(rows);if(select.dataset.key!==key){select.dataset.key=key;select.replaceChildren(...rows.map(([v,label])=>{const o=el('option','',label);o.value=v;return o}))}if(document.activeElement!==select)select.value=value}
function zoomRoll(factor,anchor=null){
 const q=sequence(),pos=audio.running?audio.positionAt(audio.tickAt()):null,center=anchor??(pos?.seq.id===q.id&&S.follow?pos.local/ticksPerBar(S.session):S.rollStart+S.rollSpan/2),old=S.rollSpan;
 S.rollSpan=clamp(old*factor,.125,q.bars);S.rollStart=clamp(center-(center-S.rollStart)*S.rollSpan/old,0,Math.max(0,q.bars-S.rollSpan));requestRender();
}
function fitRollLoop(){S.rollStart=0;S.rollSpan=sequence().bars;requestRender()}
function fitRollNotes(){
 const notes=selectedNotes().length?selectedNotes():rollNotes();if(!notes.length){fitRollLoop();return}
 const bar=ticksPerBar(S.session),start=Math.min(...notes.map(e=>swingTick(e.tick,track()))),end=Math.max(...notes.map(e=>swingTick(e.tick,track())+e.len));
 S.rollSpan=clamp((end-start)/bar+.25,.125,sequence().bars);S.rollStart=clamp(start/bar-.125,0,Math.max(0,sequence().bars-S.rollSpan));
 const low=Math.min(...notes.map(e=>e.note)),high=Math.max(...notes.map(e=>e.note)),space=$('roll').clientHeight-28;S.rollRowHeight=clamp(space/Math.max(12,high-low+5),12,40);S.rollBase=Math.max(12,low-2);S.follow=false;requestRender();
}
function rollCapacity(count=1){const t=track(),total=S.session.sequences.reduce((n,q)=>n+q.tracks.reduce((n,t)=>n+(t?.events.length||0),0),0);if(!t||t.events.length+count>1024||total+count>16384){toast('This track or song is at its note limit.');return false}return true}
function editRollNotes(fn){editGuard(()=>{const notes=selectedNotes();if(!notes.length)return;rememberUndo();fn(notes);changed()})}
function deleteSelected(){editRollNotes(notes=>{const ids=new Set(notes.map(e=>e.id));track().events=track().events.filter(e=>!ids.has(e.id));clearRollSelection()})}
function selectAllRollNotes(){selectRollNotes(rollNotes().map(n=>n.id))}
function copyRollNotes(announce=true){
 const notes=selectedNotes();if(!notes.length)return false;
 const start=Math.min(...notes.map(n=>n.tick)),sounds=new Map;
 for(const inst of new Set(notes.map(n=>n.inst))){const ref=S.session.instruments[inst],data=soundFrom(ref);sounds.set(inst,{ref,data,key:JSON.stringify(data)})}
 rollClipboard={notes:notes.map(n=>({...copy(n),tick:n.tick-start})),sounds,extent:Math.max(...notes.map(n=>n.tick+n.len))-start};
 if(announce)toast('Copied '+notes.length+' note'+(notes.length===1?'':'s')+'. Click the ruler, then Paste.');requestRender();return true;
}
function cutRollNotes(){editGuard(()=>{const count=selectedNotes().length;if(!copyRollNotes(false))return;deleteSelected();toast('Cut '+count+' note'+(count===1?'':'s')+'.');requestRender()})}
function pasteRollNotes(){
 editGuard(()=>{
  if(!rollClipboard||!track()||!rollCapacity(rollClipboard.notes.length))return;
  const start=Math.round(clamp(S.rollCursor,0,sequenceTicks(S.session,sequence())-1)),limit=sequenceTicks(S.session,sequence());
  if(start+rollClipboard.extent>limit){toast('These notes will not fit here. Move the ruler cursor earlier or increase LOOP BARS.');return}
  // Resolve sounds before editing. A copied phrase can cross tracks, sequences
  // and songs without referring to a different sound at the same rack index.
  const rack=S.session.instruments.slice(),mapping=new Map,used=new Set,imports=[];
  for(const [old,sound]of rollClipboard.sounds){
   let index=rack[old]===sound.ref?old:rack.findIndex((i,n)=>i&&!used.has(n)&&JSON.stringify(i)===sound.key);
   if(index<0){index=rack.findIndex(i=>!i);if(index<0){toast('The copied sounds need more room in the 64-instrument rack.');return}const data=copy(sound.data);rack[index]=data;imports.push([index,data])}
   mapping.set(old,index);used.add(index);
  }
  const copies=rollClipboard.notes.map(n=>({...copy(n),id:projectId('note'),inst:mapping.get(n.inst),tick:start+n.tick})),target=track(),candidate=copy(S.session);
  candidate.instruments=rack;candidate.sequences[S.seq].tracks[S.track].events.push(...copies);
  if(target.instrument===null)candidate.sequences[S.seq].tracks[S.track].instrument=copies[0].inst;
  try{normalizeProject(candidate)}catch(e){toast(e.message);return}
  cancelRollInteraction();rememberUndo();for(const [index,data]of imports)S.session.instruments[index]=data;
  if(S.inst!==copies[0].inst)releaseAll();target.events.push(...copies);if(target.instrument===null)target.instrument=copies[0].inst;
  const instruments=new Set(copies.map(n=>n.inst));S.rollLayer=instruments.size===1?copies[0].inst:-1;S.inst=copies[0].inst;S.follow=false;S.rollNeedsFocus=false;
  const rows=rollGeometry?.rows||12,drum=S.session.instruments[S.rollLayer]?.kind==='kit',low=Math.min(...copies.map(n=>drum?n.pad:n.note)),high=Math.max(...copies.map(n=>drum?n.pad:n.note));
  if(drum){if(low<(S.rollDrumStart||0)||high>=(S.rollDrumStart||0)+rows)S.rollDrumStart=clamp(low,0,Math.max(0,64-rows))}
  else if(low<S.rollBase||high>=S.rollBase+rows)S.rollBase=clamp(low-2,12,Math.max(12,128-rows));
  if(start/ticksPerBar(S.session)<S.rollStart||start/ticksPerBar(S.session)>=S.rollStart+S.rollSpan)S.rollStart=clamp(start/ticksPerBar(S.session),0,Math.max(0,sequence().bars-S.rollSpan));
  selectRollNotes(copies.map(n=>n.id));changed();prepareSound();toast('Pasted '+copies.length+' note'+(copies.length===1?'':'s')+' at '+rollPosition(start)+'.');
 });
}
function duplicateRollNotes(){
 editGuard(()=>{const notes=selectedNotes();if(!notes.length||!rollCapacity(notes.length))return;
  const start=Math.min(...notes.map(e=>e.tick)),end=Math.max(...notes.map(e=>e.tick+e.len)),grid=S.rollSnap||1,offset=Math.max(grid,Math.ceil((end-start)/grid)*grid),limit=sequenceTicks(S.session,sequence());
  if(end+offset>limit){toast('The copy will not fit after this selection. Increase the loop length first.');return}
  rememberUndo();const copies=notes.map(e=>({...copy(e),id:projectId('note'),tick:e.tick+offset}));track().events.push(...copies);selectRollNotes(copies.map(e=>e.id));changed();
 });
}
function quantizeRollNotes(){if(!S.rollSnap)return;editRollNotes(notes=>{const limit=sequenceTicks(S.session,sequence());for(const e of notes)e.tick=clamp(rollSnapTick(e.tick),0,limit-1)})}
function previewRollNote(e){if(!e||audio.running)return;audio.unlock();audio.setVolume(S.session.master);audio.playPad(S.session.instruments[e.inst],e.inst,e.pad,audio.ctx.currentTime,e.velocity/127,.2,e.note,track(),S.track,true)}
function rollPlayingIndex(){return S.rollLayer>=0?S.rollLayer:S.inst>=0?S.inst:track()?.events[0]?.inst??-1}
function editRollInstrument(){const notes=selectedNotes(),primary=notes.find(n=>n.id===S.selectedEvent)||notes[0],index=primary?.inst??rollPlayingIndex();if(S.session.instruments[index]){releaseAll();S.inst=index;prepareSound()}instrumentAction()}
function seekRoll(tick){
 if(S.recordMode!=='off'){toast('Finish recording before moving the playhead.');return}
 S.rollCursor=Math.round(clamp(tick,0,sequenceTicks(S.session,sequence())-1));
 if(audio.running){releaseAll();audio.stop();audio.start(()=>S.session,false,sequence().id,'sequence',S.rollCursor)}requestRender();
}
function renderRollNavigation(){
 if(S.rollLayer>=0&&!S.session.instruments[S.rollLayer])S.rollLayer=instrument()?S.inst:track()?.instrument??-1;
 if(S.rollNeedsFocus){const notes=rollNotes();if(notes.length){const low=Math.min(...notes.map(e=>e.note)),high=Math.max(...notes.map(e=>e.note));S.rollRowHeight=clamp(($('roll').clientHeight-30)/Math.max(12,high-low+5),12,36);S.rollBase=Math.max(12,low-2)}S.rollDrumStart=memory().bank*16;S.rollNeedsFocus=false}
 const t=track(),readOnly=!!S.preview,notes=selectedNotes(),primary=notes.find(e=>e.id===S.selectedEvent)||notes[0],beat=PPQ*4/S.session.meter.unit;
 rollOptions('rollSequence',S.session.sequences.map((q,n)=>[n,q.name]),S.seq);
 rollOptions('rollTrack',[...trackIndices().map(n=>[n,sequence().tracks[n].name]),...(!readOnly&&trackIndices().length<64?[['new','+ New track']]:[])],S.track);
 const tracks=trackIndices(),trackAt=tracks.indexOf(S.track);$('rollPreviousSequence').disabled=S.seq<=0;$('rollNextSequence').disabled=S.seq>=S.session.sequences.length-1;$('rollPreviousTrack').disabled=trackAt<=0;$('rollNextTrack').disabled=trackAt<0||trackAt>=tracks.length-1;
 const used=new Set(t?.events.map(e=>e.inst)||[]),sounds=S.session.instruments.flatMap((i,n)=>i?[[n,i.name+(used.has(n)?' · NOTES':'')]]:[]);
 rollOptions('rollLayer',[[-1,'All instruments'],...sounds],S.rollLayer);
 $('rollSongView').textContent=S.session.title;$('rollSoundEdit').textContent=S.session.instruments[primary?.inst??rollPlayingIndex()]?'EDIT SOUND':'LOAD SOUND';
 for(const [id,tool]of [['noteMove','select'],['noteDraw','draw'],['noteErase','erase'],['noteResize','resize']]){$(id).setAttribute('aria-pressed',S.rollTool===tool);$(id).disabled=readOnly&&tool!=='select'}
 $('rollFollow').setAttribute('aria-pressed',S.follow);$('rollFollow').title=S.follow?'Follow is on: show the bars currently playing. Scrolling or dragging notes pauses it.':'Follow is off: keep these bars visible. Turn on to follow playback.';$('rollInspectorToggle').setAttribute('aria-expanded',!!S.rollInspectorOpen);$('pianoWorkspace').classList.toggle('inspector-open',!!S.rollInspectorOpen);
 rollOptions('rollSnap',ROLL_DIVISIONS,S.rollSnap);rollOptions('rollLength',[...ROLL_LENGTHS,...(ROLL_LENGTHS.some(([v])=>v===S.rollNoteLength)?[]:[[S.rollNoteLength,'CUSTOM']])],S.rollNoteLength);
 rollOptions('rollRecordTiming',QUANTIZE.map((q,n)=>[q,Q_NAMES[n]]),t?.quantize??240);
 const drum=S.session.instruments[S.rollLayer]?.kind==='kit';$('rollNav').classList.toggle('drum-grid',drum);$('rollBankLabel').hidden=!drum;$('rollDrumBank').value=memory().bank;
 setRollInput('rollVolume',S.session.master);$('rollVolume').disabled=readOnly;setRollInput('rollTempo',Math.round(tempoParam().value));setRollInput('rollBars',sequence().bars);setRollInput('rollSwing',t?.swing||50);$('rollSwingValue').textContent=(t?.swing||50)+'%';
 for(const id of ['rollTempo','rollBars','rollRecordTiming','rollSwing'])$(id).disabled=readOnly||(['rollRecordTiming','rollSwing'].includes(id)&&!t);
 const max=Math.max(0,sequence().bars-S.rollSpan);$('rollPan').max=max;$('rollPan').value=clamp(S.rollStart,0,max);$('rollPan').disabled=max===0;
 $('rollRange').textContent='BARS '+rollNumber(S.rollStart+1)+'–'+rollNumber(Math.min(sequence().bars,S.rollStart+S.rollSpan));
 const rows=rollGeometry?.rows||12;$('rollPitchScroll').min=drum?0:12;$('rollPitchScroll').max=drum?Math.max(0,64-rows):Math.max(12,128-rows);$('rollPitchScroll').value=drum?S.rollDrumStart??memory().bank*16:S.rollBase;
 $('rollSelectionLabel').textContent=notes.length>1?notes.length+' notes':primary?(drum?resolvedPad(S.session.instruments[primary.inst],primary.pad).patch.name:noteName(primary.note)):'New notes';
 $('rollSelectionInstrument').textContent=primary?S.session.instruments[primary.inst]?.name||'':S.session.instruments[rollPlayingIndex()]?.name||'Load an instrument to draw notes.';
 const kit=primary&&S.session.instruments[primary.inst]?.kind==='kit',sameKit=kit&&notes.every(e=>e.inst===primary.inst);$('rollPitchLabel').textContent=sameKit?'PAD':'PITCH';
 rollOptions('rollNotePitch',sameKit?S.session.instruments[primary.inst].pads.map((p,n)=>[n,String.fromCharCode(65+Math.floor(n/16))+String(n%16+1).padStart(2,'0')+' '+resolvedPad(S.session.instruments[primary.inst],n).patch.name]):Array.from({length:116},(_,n)=>[n+12,noteName(n+12)]),primary?(sameKit?primary.pad:primary.note):48);
 $('rollNotePitch').disabled=readOnly||!primary||kit&&!sameKit;$('rollNoteStart').disabled=readOnly||!primary;
 setRollInput('rollNoteStart',primary?rollNumber(primary.tick/beat+1):'');setRollInput('rollNoteLength',primary?rollNumber(primary.len/beat):rollNumber(S.rollNoteLength/beat));setRollInput('rollNoteVelocity',primary?primary.velocity:S.noteVelocity);
 $('rollNoteStart').max=rollNumber(sequenceTicks(S.session,sequence())/beat);$('rollNoteLength').max=sequenceTicks(S.session,sequence())*2/beat;
 $('rollNoteLength').disabled=$('rollNoteVelocity').disabled=readOnly;
 for(const id of ['rollDuplicate','rollDelete','rollQuantize','rollCut'])$(id).disabled=readOnly||!notes.length||id==='rollQuantize'&&!S.rollSnap;
 $('rollCopy').disabled=!notes.length;$('rollPaste').disabled=readOnly||!track()||!rollClipboard;$('rollSelectAll').disabled=!rollNotes().length;
 $('rollPaste').title='Paste '+(rollClipboard?.notes.length||0)+' notes at '+rollPosition(S.rollCursor)+' · Ctrl/Command+V';
 $('rollSelectionCount').textContent=notes.length?notes.length+' SELECTED':'';
 $('rollPreviewNotice').hidden=!readOnly;
 if((S.rollLane||'').startsWith('auto:')&&!selectedAutomationLane())S.rollLane='velocity';rollOptions('rollLane',[['velocity','VELOCITY'],['volume','VOLUME'],['pitchBend','PITCH BEND'],...(t?.automation||[]).filter(a=>a.param!=='pitchBend').map(a=>['auto:'+automationKey(a),automationLaneLabel(a)])],S.rollLane||'velocity');const selectedAuto=selectedAutomationLane(),curve=S.rollLane==='volume'||!!selectedAuto;$('rollResetVolume').hidden=!curve;$('rollResetVolume').disabled=readOnly||!(selectedAuto?.param==='pitchBend'?automationLane(t,BEND_AUTOMATION):selectedAuto?.points.length||S.rollLane==='volume'&&t?.volume?.length);$('rollLane').title=selectedAuto?automationLaneLabel(selectedAuto):S.rollLane==='volume'?'Track volume':'Note velocity';$('rollResetVolume').title=$('rollResetVolume').ariaLabel=selectedAuto?'Clear '+automationLaneLabel(selectedAuto):'Reset track volume curve';
 $('rollVelocity').setAttribute('aria-label',selectedAuto?automationLaneLabel(selectedAuto)+' automation. Click and drag to draw the curve.':S.rollLane==='volume'?'Track volume automation. Click and drag to draw swells and fades over time.':'Note velocity. Click and drag across notes to paint their starting strength.');
 const hints={draw:'Draw: drag to add notes. Shift-drag selects a group. Click the ruler, then Paste.',select:'Drag empty space to select a group. Copy / Cut, click the ruler, then Paste.',erase:'Erase: click or drag over notes. Undo restores them.',resize:'Resize: drag anywhere on a note. Pitch and start stay fixed.'};
 $('rollHelp').textContent=S.rollGesture||hints[S.rollTool];drawRollOverview();
}

function rollCanvas(id){const c=$(id),r=c.getBoundingClientRect();if(r.width<1||r.height<1)return null;const dpr=Math.min(devicePixelRatio||1,2);if(c.width!==Math.round(r.width*dpr)||c.height!==Math.round(r.height*dpr)){c.width=Math.round(r.width*dpr);c.height=Math.round(r.height*dpr)}const ctx=c.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,r.width,r.height);return{c,ctx,w:r.width,h:r.height}}
function rollText(ctx,text,x,y,width){ctx.save();ctx.beginPath();ctx.rect(x,y-12,Math.max(0,width),18);ctx.clip();ctx.fillText(text,x,y);ctx.restore()}
function liveRollKeys(){
 const keys=new Set,drums=S.session.instruments[S.rollLayer]?.kind==='kit';
 const add=voice=>{if(!voice)return;if(drums){keys.add(voice.pad);return}for(const interval of ({single:[0],major:[0,4,7],minor:[0,3,7],fifth:[0,7],seventh:[0,4,7,10]}[voice.chord]||[0]))keys.add(voice.note+interval)};
 for(const h of holds.values())if(h.seq===sequence()&&h.track===track()&&(S.rollLayer<0||h.inst===S.rollLayer)&&(!h.mono||h.active))add(h.voice);
 if(rollKeyVoice&&(S.rollLayer<0||rollKeyVoice.instrument===S.rollLayer)&&rollKeyVoice.trackId===track()?.id)add(rollKeyVoice);
 return keys;
}
function drawRoll(){
 if(S.mode!=='track'||$('pianoWorkspace').hidden)return;const frame=rollCanvas('roll');if(!frame)return;
 const {ctx,w,h}=frame,t=track(),q=sequence(),sound=S.session.instruments[S.rollLayer],drums=sound?.kind==='kit',small=w<600,left=drums?(small?91:142):(small?72:82),top=small?25:30,rowH=clamp(S.rollRowHeight,12,52),rows=Math.max(1,Math.min(drums?64:116,Math.ceil((h-top)/rowH))),bar=ticksPerBar(S.session),span=bar*S.rollSpan,start=clamp(S.rollStart,0,Math.max(0,q.bars-S.rollSpan))*bar,px=Math.max(.00001,(w-left)/span);
 const base=drums?Math.round(clamp(S.rollDrumStart??memory().bank*16,0,64-rows)):Math.round(clamp(S.rollBase,12,128-rows));if(drums)S.rollDrumStart=base;else S.rollBase=base;
 const selected=new Set(selectedNotes().map(e=>e.id)),litKeys=liveRollKeys(),blocks=[];ctx.fillStyle='#202a23';ctx.fillRect(0,0,w,h);ctx.font=(small?'10':'11')+'px SFMono-Regular,Consolas,monospace';
 for(let row=0;row<rows;row++){
  const y=top+row*rowH,pitch=base+rows-1-row,pad=base+row,black=!drums&&[1,3,6,8,10].includes(pitch%12);ctx.fillStyle=drums?(row%2?'#29352b':'#2c392e'):black?'#26322a':'#2d3b2f';ctx.fillRect(left,y,w-left,rowH);
  const lit=litKeys.has(drums?pad:pitch);ctx.fillStyle=lit?'#edb466':drums?'#34422f':black?'#1b261e':'#d7dccb';ctx.fillRect(0,y,left-1,rowH-1);if(lit){ctx.fillStyle='#ffdf9a';ctx.fillRect(left-5,y,4,rowH-1)}ctx.fillStyle=lit?'#362b1c':drums?'#c5d5b6':black?'#a7baa1':'#3b4d37';
  const label=drums?resolvedPad(sound,pad).patch.name:noteName(pitch);rollText(ctx,label,drums?7:13,y+Math.min(rowH-3,rowH/2+4),left-11);
  if(drums&&rowH>27){ctx.fillStyle=lit?'#725024':'#869c7c';ctx.font='7px SFMono-Regular,Consolas,monospace';ctx.fillText(String.fromCharCode(65+Math.floor(pad/16))+String(pad%16+1).padStart(2,'0'),7,y+rowH-3);ctx.font=(small?'10':'11')+'px SFMono-Regular,Consolas,monospace'}
  ctx.strokeStyle=!drums&&pitch%12===0?'#63755366':'#72846722';ctx.beginPath();ctx.moveTo(left,y+rowH);ctx.lineTo(w,y+rowH);ctx.stroke();
 }
 ctx.save();ctx.beginPath();ctx.rect(left,top,w-left,h-top);ctx.clip();
 const division=Math.max(S.rollSnap||240,2**Math.ceil(Math.log2(Math.max(1,span/180))))
 for(let tick=Math.ceil(start/division)*division;tick<start+span;tick+=division){const x=left+(swingTick(tick,t||{quantize:240,swing:50})-start)*px;ctx.strokeStyle='#8ba17d22';ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,h);ctx.stroke()}
 const beat=PPQ*4/S.session.meter.unit;for(let tick=Math.floor(start/beat)*beat;tick<=start+span;tick+=beat){const x=left+(tick-start)*px;ctx.strokeStyle=tick%bar===0?'#9db48a66':'#7e967c33';ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,h);ctx.stroke()}
 for(const e of rollNotes()){
  const row=drums?e.pad-base:base+rows-1-e.note,tick=swingTick(e.tick,t),rawX=left+(tick-start)*px,rawEnd=rawX+e.len*px;if(row<0||row>=rows||rawEnd<left||rawX>w)continue;
  const x=Math.max(left,rawX),right=Math.min(w,rawEnd),y=top+row*rowH+2,width=Math.max(3,right-x),height=Math.max(5,rowH-4),chosen=selected.has(e.id),handle=rawEnd<=w&&width>=8?Math.min(11,Math.max(3,width*.27)):0;
  ctx.globalAlpha=chosen?1:.5+e.velocity/127*.45;ctx.fillStyle=chosen?ROLL_SELECTED.fill:ROLL_COLORS[e.inst%ROLL_COLORS.length];ctx.fillRect(x,y,width,height);ctx.globalAlpha=1;
  ctx.strokeStyle=chosen?ROLL_SELECTED.edge:'#1d2a20';ctx.lineWidth=chosen?2:1;ctx.strokeRect(x+.5,y+.5,Math.max(1,width-1),height-1);
  if(width>37&&height>11){ctx.fillStyle=chosen?ROLL_SELECTED.text:'#243329';ctx.font='9px SFMono-Regular,Consolas,monospace';rollText(ctx,drums?resolvedPad(sound,e.pad).patch.name:noteName(e.note),x+5,y+height/2+3,width-10-handle)}
  if(handle){ctx.fillStyle=chosen?ROLL_SELECTED.handle:'#d6e6cbb0';ctx.fillRect(x+width-handle,y+2,Math.max(2,handle-2),height-4)}
  blocks.push({id:e.id,x,y,w:width,h:height,tick,handle,rawX,rawEnd});
 }
 if(rollDrag?.kind==='box'){const d=rollDrag,x=Math.min(d.x,d.currentX),y=Math.min(d.y,d.currentY),rw=Math.abs(d.currentX-d.x),rh=Math.abs(d.currentY-d.y);ctx.fillStyle='#45dcff2b';ctx.fillRect(x,y,rw,rh);ctx.strokeStyle=ROLL_SELECTED.fill;ctx.setLineDash([4,3]);ctx.strokeRect(x,y,rw,rh);ctx.setLineDash([])}
 ctx.restore();ctx.fillStyle='#37442f';ctx.fillRect(0,0,w,top);ctx.fillStyle='#a5b99a';ctx.font='8px SFMono-Regular,Consolas,monospace';ctx.fillText(drums?'DRUM LANES':'PIANO',7,top/2+3);
 const labelEvery=Math.max(1,Math.ceil(S.rollSpan/Math.max(1,(w-left)/65)));for(let tick=Math.floor(start/bar)*bar;tick<=start+span;tick+=bar){const n=Math.round(tick/bar),x=left+(tick-start)*px;if(x<left-1||n%labelEvery)continue;ctx.fillStyle='#e3e6cd';ctx.font='10px SFMono-Regular,Consolas,monospace';ctx.fillText(String(n+1),x+5,top/2+3)}
 if((w-left)/S.rollSpan>180)for(let tick=Math.ceil(start/beat)*beat;tick<start+span;tick+=beat){if(tick%bar===0)continue;const x=left+(tick-start)*px;ctx.fillStyle='#899d80';ctx.font='8px SFMono-Regular,Consolas,monospace';ctx.fillText(rollPosition(tick),x+3,top/2+3)}
 const pos=audio.running?audio.positionAt(audio.tickAt()):null,cursor=pos?.seq.id===q.id?pos.local:S.rollCursor,x=left+(cursor-start)*px;
 if(x>=left&&x<=w){ctx.strokeStyle=audio.running?'#f1b579':'#bdcba788';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();ctx.fillStyle=audio.running?'#f1b579':'#bdcba7';ctx.beginPath();ctx.moveTo(x-4,0);ctx.lineTo(x+4,0);ctx.lineTo(x,6);ctx.fill()}
 $('rollPlayback').textContent=audio.running&&audio.tickAt()<0?'COUNT IN':(S.recordMode!=='off'?'REC · ':'')+rollPosition(cursor)+' / '+q.bars+' BARS';
 rollGeometry={left,top,w,h,rows,rowH,base,bar,span,start,px,blocks,drums,litKeys:[...litKeys]};$('rollPitchScroll').max=drums?64-rows:128-rows;$('rollPitchScroll').value=base;drawRollVelocity();
}
function drawRollVelocity(){
 const frame=rollCanvas('rollVelocity'),g=rollGeometry;if(!frame||!g)return;const {ctx,w,h}=frame,volume=S.rollLane==='volume',autoLane=selectedAutomationLane(),curve=volume||!!autoLane,selected=new Set(selectedNotes().map(e=>e.id)),bottom=h-5,range=Math.max(1,h-19),maximum=automationMaximum(autoLane),y=v=>bottom-v/maximum*range,pos=audio.running?audio.positionAt(audio.tickAt()):null,cursor=pos?.seq.id===sequence().id?pos.local:S.rollCursor;
 $('rollLaneControls').style.width=(g.left-8)+'px';const value=laneDrag?.last.value??volumeAt(autoLane?.points||track()?.volume,cursor);$('rollLaneValue').textContent=curve?(autoLane?.param==='pitchBend'?pitchText(value,track()?.bendRange||2):autoLane?.param==='pan'?(Math.abs(value-500)<5?'CENTER':(value<500?'L ':'R ')+Math.round(Math.abs(value-500)/5)):Math.round(value/10)+'%'):laneDrag?String(laneDrag.last.value):'1–127';
 ctx.fillStyle='#1f2b22';ctx.fillRect(0,0,w,h);ctx.save();ctx.beginPath();ctx.rect(g.left,0,g.w-g.left,h);ctx.clip();
 for(let tick=Math.ceil(g.start/g.bar)*g.bar;tick<=g.start+g.span;tick+=g.bar){const x=g.left+(tick-g.start)*g.px;ctx.strokeStyle='#8b9d7533';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
 for(const value of [0,maximum/2,maximum]){ctx.strokeStyle='#8b9d7525';ctx.beginPath();ctx.moveTo(g.left,y(value));ctx.lineTo(g.w,y(value));ctx.stroke()}
 if(curve){
  const points=autoLane?.points||track()?.volume||[],end=Math.min(g.start+g.span,sequenceTicks(S.session,sequence())),visible=[{tick:g.start,value:volumeAt(points,g.start)},...points.filter(p=>p.tick>g.start&&p.tick<end),{tick:end,value:volumeAt(points,end)}];
  for(const e of rollNotes()){const x=g.left+(swingTick(e.tick,track())-g.start)*g.px;ctx.fillStyle=ROLL_COLORS[e.inst%ROLL_COLORS.length]+'65';ctx.fillRect(x,bottom-3,Math.max(2,e.len*g.px),3)}
  ctx.beginPath();ctx.moveTo(g.left,bottom);for(const p of visible)ctx.lineTo(g.left+(p.tick-g.start)*g.px,y(p.value));ctx.lineTo(g.left+(end-g.start)*g.px,bottom);ctx.closePath();ctx.fillStyle=autoLane?'#70c8e42b':'#e8b46f25';ctx.fill();
  ctx.beginPath();visible.forEach((p,n)=>ctx[n?'lineTo':'moveTo'](g.left+(p.tick-g.start)*g.px,y(p.value)));ctx.strokeStyle=autoLane?'#83d6ee':'#f0bb78';ctx.lineWidth=2;ctx.stroke();
  for(const p of points){const x=g.left+(p.tick-g.start)*g.px;if(x<g.left||x>g.w)continue;ctx.fillStyle='#ffe0a7';ctx.fillRect(x-2,y(p.value)-2,4,4)}
 }else for(const e of rollNotes()){const x=g.left+(swingTick(e.tick,track())-g.start)*g.px;if(x<g.left||x>g.w)continue;const top=bottom-e.velocity/127*range,chosen=selected.has(e.id);ctx.strokeStyle=chosen?ROLL_SELECTED.fill:ROLL_COLORS[e.inst%ROLL_COLORS.length];ctx.lineWidth=chosen?3:2;ctx.beginPath();ctx.moveTo(x,bottom);ctx.lineTo(x,top);ctx.stroke();ctx.fillStyle=ctx.strokeStyle;ctx.fillRect(x-3,top-2,6,4)}
 const x=g.left+(cursor-g.start)*g.px;if(x>=g.left&&x<=g.w){ctx.strokeStyle='#f1b579bb';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
 ctx.restore();
}
function drawRollOverview(){
 const frame=rollCanvas('rollOverview');if(!frame||S.mode!=='track')return;const {ctx,w,h}=frame,limit=sequenceTicks(S.session,sequence());ctx.fillStyle='#28362b';ctx.fillRect(0,0,w,h);
 const selected=new Set(selectedNotes().map(n=>n.id));for(const e of rollNotes()){const chosen=selected.has(e.id);ctx.fillStyle=chosen?ROLL_SELECTED.fill:ROLL_COLORS[e.inst%ROLL_COLORS.length];ctx.globalAlpha=chosen?1:.65;ctx.fillRect(e.tick/limit*w,3+(127-e.note)/116*(h-6),Math.max(2,e.len/limit*w),2)}ctx.globalAlpha=1;
 const left=S.rollStart/sequence().bars*w,width=S.rollSpan/sequence().bars*w;ctx.fillStyle='#e5cc9130';ctx.fillRect(left,0,width,h);ctx.strokeStyle='#dcca9c';ctx.strokeRect(left+.5,.5,Math.max(1,width-1),h-1);ctx.fillStyle='#e4cf9d';ctx.fillRect(left,2,3,h-4);ctx.fillRect(left+width-3,2,3,h-4);
}

function rollPoint(e,canvas='roll'){const r=$(canvas).getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function rollHit(g,x,y){return[...g.blocks].reverse().find(b=>x>=b.x-2&&x<=b.x+b.w+2&&y>=b.y&&y<=b.y+b.h)}
function beginRollMutation(d){if(d.undo)return;rememberUndo();d.undo=true;d.undoEntry=history.at(-1)}
function cancelRollInteraction(restore=true){
 endLaneGesture(restore);
 if(restore&&rollDrag?.undo){const d=rollDrag;if(d.target){if(d.created) d.target.events=d.target.events.filter(e=>!d.created.includes(e.id));if(d.before)for(const old of d.before){const e=d.target.events.find(e=>e.id===old.id);if(e)Object.assign(e,old)}if(d.removed)for(const e of d.removed.values())if(!d.target.events.some(n=>n.id===e.id))d.target.events.push(e)}if(history.at(-1)===d.undoEntry)history.pop();changed()}
 rollDrag=null;rollPinch=null;rollPointers.clear();rollSuppressTouch=false;rollKeyVoice?.release();rollKeyVoice=null;S.rollGesture='';
}
function rollKeyAt(g,y){const row=Math.floor(clamp((y-g.top)/g.rowH,0,g.rows-1));return g.drums?g.base+row:g.base+g.rows-1-row}
function playRollKey(g,y){
 const index=rollPlayingIndex(),sound=S.session.instruments[index];if(!sound)return;rollKeyVoice?.release();const pitch=rollKeyAt(g,y),pad=g.drums?pitch:padIndex();audio.unlock();audio.setVolume(S.session.master);rollKeyVoice=audio.playPad(sound,index,pad,audio.ctx.currentTime,.8,null,g.drums?sound.pads[pad].note:pitch,track(),S.track,true);requestRender();
}
function eraseRollHit(d,hit){if(!hit||d.removed.has(hit.id))return;const e=d.target.events.find(e=>e.id===hit.id);if(!e)return;beginRollMutation(d);d.removed.set(e.id,copy(e));d.target.events=d.target.events.filter(n=>n.id!==e.id);S.rollSelection=(S.rollSelection||[]).filter(id=>id!==e.id);if(S.selectedEvent===e.id)S.selectedEvent=null;changed()}

$('roll').addEventListener('pointerdown',e=>{
 if(e.button)return;e.preventDefault();$('roll').focus({preventScroll:true});drawRoll();const g=rollGeometry;if(!g)return;const {x,y}=rollPoint(e);$('roll').setPointerCapture(e.pointerId);
 if(e.pointerType==='touch'){
  rollPointers.set(e.pointerId,{x,y});if(rollPointers.size===2){const points=[...rollPointers.values()],center={x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2},distance=Math.max(10,Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y));
   const retained=new Map(rollPointers);cancelRollInteraction(true);for(const [id,p]of retained)rollPointers.set(id,p);rollPinch={center,distance,span:S.rollSpan,start:S.rollStart,base:S.rollBase,drum:S.rollDrumStart??0,g};S.follow=false;return}
  if(rollSuppressTouch)return;
 }
 if(y<g.top){rollDrag={kind:'ruler',pointer:e.pointerId,x,y,g,start:S.rollStart,moved:false};return}
 if(x<g.left){playRollKey(g,y);rollDrag={kind:'key',pointer:e.pointerId,key:rollKeyAt(g,y),g};return}
 const hit=rollHit(g,x,y),t=track(),add=e.shiftKey||e.ctrlKey||e.metaKey;
 if(S.rollTool==='select'&&!hit||add&&!hit){S.follow=false;rollDrag={kind:'box',pointer:e.pointerId,x,y,currentX:x,currentY:y,g,initial:add?selectedNotes().map(e=>e.id):[]};if(!add)clearRollSelection();requestRender();return}
 if(hit&&add){const ids=new Set(selectedNotes().map(e=>e.id));if(ids.has(hit.id))ids.delete(hit.id);else ids.add(hit.id);selectRollNotes([...ids],hit.id);return}
 if(S.preview){if(hit){selectRollNotes([hit.id]);previewRollNote(t.events.find(n=>n.id===hit.id))}return}
 S.follow=false;
 if(S.rollTool==='erase'){rollDrag={kind:'erase',pointer:e.pointerId,g,target:t,removed:new Map};eraseRollHit(rollDrag,hit);return}
 if(hit){
  if(!selectedNotes().some(n=>n.id===hit.id))selectRollNotes([hit.id]);else S.selectedEvent=hit.id;
  const note=t.events.find(n=>n.id===hit.id),resize=S.rollTool==='resize'||hit.handle&&x>=hit.x+hit.w-Math.max(hit.handle,Math.min(14,hit.w*.3));
  rollDrag={kind:resize?'resize':'move',pointer:e.pointerId,x,y,g,target:t,before:selectedNotes().map(copy),anchor:copy(note),moved:false};previewRollNote(note);S.rollGesture=resize?'Resize · start and pitch stay fixed':'Move · length stays fixed';requestRender();return;
 }
 if(S.rollTool!=='draw')return;
 const inst=rollPlayingIndex();if(!S.session.instruments[inst]){instrumentAction();return}if(!t||!rollCapacity())return;
 const tick=clamp(rollSnapTick(unswingTick(g.start+(x-g.left)/g.px,t),e.altKey,true),0,sequenceTicks(S.session,sequence())-1),pad=g.drums?rollKeyAt(g,y):padIndex(),note={id:projectId('note'),inst,pad,note:g.drums?S.session.instruments[inst].pads[pad].note:rollKeyAt(g,y),tick,len:Math.min(S.rollNoteLength,sequenceTicks(S.session,sequence())-tick),velocity:S.noteVelocity};
 const d={kind:'draw',pointer:e.pointerId,x,y,g,target:t,created:[note.id],anchor:copy(note)};beginRollMutation(d);t.events.push(note);rollDrag=d;selectRollNotes([note.id]);previewRollNote(note);S.rollGesture='Draw · drag right to set length';changed();
});
$('roll').addEventListener('pointermove',e=>{
 const point=rollPoint(e);if(rollPointers.has(e.pointerId))rollPointers.set(e.pointerId,point);
 if(rollPinch&&rollPointers.size>=2){const p=[...rollPointers.values()],center={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2},distance=Math.max(10,Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)),d=rollPinch,fraction=(d.center.x-d.g.left)/Math.max(1,d.g.w-d.g.left),anchor=d.start+fraction*d.span;
  S.rollSpan=clamp(d.span*d.distance/distance,.125,sequence().bars);S.rollStart=clamp(anchor-(center.x-d.g.left)/Math.max(1,d.g.w-d.g.left)*S.rollSpan,0,sequence().bars-S.rollSpan);if(d.g.drums)S.rollDrumStart=clamp(d.drum+(center.y-d.center.y)/d.g.rowH,0,64-d.g.rows);else S.rollBase=clamp(d.base+(center.y-d.center.y)/d.g.rowH,12,128-d.g.rows);requestRender();return}
 const d=rollDrag,{x,y}=point;if(!d||d.pointer!==e.pointerId){if(!rollGeometry)return;const hit=rollHit(rollGeometry,x,y);$('roll').style.cursor=y<rollGeometry.top?'col-resize':x<rollGeometry.left?'pointer':hit?(S.rollTool==='resize'||hit.handle&&x>=hit.x+hit.w-hit.handle?'ew-resize':'grab'):S.rollTool==='select'?'crosshair':S.rollTool==='erase'?'not-allowed':'crosshair';return}
 const dx=x-(d.x??x),dy=y-(d.y??y);
 if(d.kind==='key'){const key=rollKeyAt(d.g,y);if(key!==d.key){d.key=key;playRollKey(d.g,y)}return}
 if(d.kind==='ruler'){if(Math.abs(dx)>3){d.moved=true;S.follow=false;S.rollStart=clamp(d.start-dx/d.g.px/d.g.bar,0,Math.max(0,sequence().bars-S.rollSpan));requestRender()}return}
 if(d.kind==='box'){d.currentX=x;d.currentY=y;const x1=Math.min(d.x,x),x2=Math.max(d.x,x),y1=Math.min(d.y,y),y2=Math.max(d.y,y),ids=d.g.blocks.filter(b=>b.x+b.w>=x1&&b.x<=x2&&b.y+b.h>=y1&&b.y<=y2).map(b=>b.id);selectRollNotes([...d.initial,...ids]);return}
 if(d.kind==='erase'){eraseRollHit(d,rollHit(rollGeometry,x,y));return}
 if(Math.abs(dx)+Math.abs(dy)<3&&!d.moved)return;d.moved=true;beginRollMutation(d);
 const loop=sequenceTicks(S.session,sequence()),minimum=e.altKey||!S.rollSnap?1:S.rollSnap;
 if(d.kind==='draw'){const note=d.target.events.find(n=>n.id===d.anchor.id);if(note){note.len=clamp(rollSnapTick((x-d.g.left)/d.g.px+d.g.start-swingTick(note.tick,track()),e.altKey),minimum,loop-note.tick);S.rollNoteLength=note.len}}
 else if(d.kind==='resize'){const delta=rollSnapTick(d.anchor.len+dx/d.g.px,e.altKey)-d.anchor.len,minDelta=Math.max(...d.before.map(n=>1-n.len)),maxDelta=Math.min(...d.before.map(n=>Math.max(1,loop-n.tick)-n.len)),change=clamp(delta,minDelta,maxDelta);for(const old of d.before){const note=d.target.events.find(n=>n.id===old.id);if(note)note.len=old.len+change}S.rollNoteLength=d.target.events.find(n=>n.id===d.anchor.id)?.len||S.rollNoteLength}
 else if(d.kind==='move'){
  let dt=rollSnapTick(unswingTick(swingTick(d.anchor.tick,track())+dx/d.g.px,track()),e.altKey)-d.anchor.tick;dt=clamp(dt,-Math.min(...d.before.map(n=>n.tick)),loop-1-Math.max(...d.before.map(n=>n.tick)));
  let dp=Math.round((d.g.drums?dy:-dy)/d.g.rowH);dp=clamp(dp,(d.g.drums?0:12)-Math.min(...d.before.map(n=>d.g.drums?n.pad:n.note)),(d.g.drums?63:127)-Math.max(...d.before.map(n=>d.g.drums?n.pad:n.note)));
  for(const old of d.before){const note=d.target.events.find(n=>n.id===old.id);if(!note)continue;note.tick=old.tick+dt;if(d.g.drums){note.pad=old.pad+dp;note.note=S.session.instruments[note.inst].pads[note.pad].note}else note.note=old.note+dp}
 }
 changed();
});
function endRollPointer(e,cancel=false){
 rollPointers.delete(e.pointerId);if(rollPinch){rollPinch=null;rollSuppressTouch=rollPointers.size>0;if(!rollPointers.size)rollSuppressTouch=false;requestRender();return}if(!rollPointers.size)rollSuppressTouch=false;
 const d=rollDrag;if(d?.pointer!==e.pointerId)return;if(cancel){cancelRollInteraction(true);requestRender();return}if(d.kind==='ruler'&&!d.moved)seekRoll(rollSnapTick(unswingTick(d.g.start+(d.x-d.g.left)/d.g.px,track()),false,true));rollKeyVoice?.release();rollKeyVoice=null;rollDrag=null;S.rollGesture='';requestRender();
}
$('roll').addEventListener('pointerup',e=>endRollPointer(e));$('roll').addEventListener('pointercancel',e=>endRollPointer(e,true));
$('roll').addEventListener('contextmenu',e=>{e.preventDefault();const {x,y}=rollPoint(e),hit=rollGeometry&&rollHit(rollGeometry,x,y);if(!hit)return;if(!selectedNotes().some(n=>n.id===hit.id))selectRollNotes([hit.id]);deleteSelected()});
$('roll').addEventListener('wheel',e=>{
 e.preventDefault();const g=rollGeometry;if(!g)return;const {x}=rollPoint(e);
 if(e.ctrlKey||e.metaKey){const anchor=(g.start+clamp(x-g.left,0,g.w-g.left)/g.px)/g.bar;zoomRoll(Math.exp(e.deltaY*.004),anchor)}
 else if(e.altKey){S.rollRowHeight=clamp(S.rollRowHeight-Math.sign(e.deltaY)*2,12,52);requestRender()}
 else if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){S.follow=false;S.rollStart=clamp(S.rollStart+(e.deltaX||e.deltaY)/Math.max(1,g.w-g.left)*S.rollSpan,0,Math.max(0,sequence().bars-S.rollSpan));requestRender()}
 else{if(g.drums)S.rollDrumStart=clamp((S.rollDrumStart||0)+Math.sign(e.deltaY)*3,0,64-g.rows);else S.rollBase=clamp(S.rollBase-Math.sign(e.deltaY)*3,12,128-g.rows);requestRender()}
},{passive:false});

let overviewDrag=null;
function lanePoint(e,g=rollGeometry){const {x,y}=rollPoint(e,'rollVelocity'),h=$('rollVelocity').getBoundingClientRect().height,maximum=selectedAutomationLane()?automationMaximum(selectedAutomationLane()):S.rollLane==='volume'?1000:127,clipped=clamp(x,g.left,g.w);return{x:clipped,tick:Math.round(clamp(g.start+(clipped-g.left)/g.px,0,sequenceTicks(S.session,sequence()))),value:Math.round(clamp((h-5-y)/Math.max(1,h-19)*maximum,maximum===127?1:0,maximum))}}
function paintLane(point){
 const d=laneDrag;if(!d||track()!==d.target)return;const before=d.last||point;
 if(d.automated){
  let next;try{next=writeAutomation(d.target,d.automated,{tick:before.tick,value:before.value},{tick:point.tick,value:point.value},d.limit)}catch(e){if(!d.warned){toast(e.message);d.warned=true}return}if(JSON.stringify(next)!==JSON.stringify(d.target.automation)){beginRollMutation(d);d.target.automation=next;audio.updateBuses();changed()}
 }else if(d.mode==='volume'){
  let next;try{next=paintVolume(d.target.volume,{tick:before.tick,value:before.value},{tick:point.tick,value:point.value},d.limit)}catch(e){if(!d.warned){toast('This volume curve is at its point limit. Reset it or paint over an existing section.');d.warned=true}return}
  if(JSON.stringify(next)!==JSON.stringify(d.target.volume)){beginRollMutation(d);d.target.volume=next;audio.updateBuses();changed()}
 }else{
  const dx=point.x-before.x,from=Math.min(before.x,point.x),to=Math.max(before.x,point.x);let touched=false;
  for(const note of d.notes){const x=d.g.left+(swingTick(note.tick,d.target)-d.g.start)*d.g.px;if(x<d.g.left||x>d.g.w||(Math.abs(dx)<.01?Math.abs(x-point.x)>6:x<from||x>to))continue;
   const value=Math.round(clamp(dx?before.value+(point.value-before.value)*(x-before.x)/dx:point.value,1,127));if(note.velocity!==value){beginRollMutation(d);note.velocity=value;touched=true}d.touched.add(note.id);
  }if(d.touched.size)selectRollNotes([...d.touched]);if(touched)changed();
 }d.last=point;requestRender();
}
function endLaneGesture(cancel=false){
 const d=laneDrag;if(!d)return;laneDrag=null;
 if(!cancel&&d.undo)try{normalizeProject(S.session)}catch(e){cancel=true;toast(e.message)}
 if(cancel&&d.undo){if(d.hadAutomation)d.target.automation=d.automation;else delete d.target.automation;if(d.hadVolume)d.target.volume=d.volume;else delete d.target.volume;for(const old of d.before){const note=d.target.events.find(n=>n.id===old.id);if(note)note.velocity=old.velocity}if(history.at(-1)===d.undoEntry)history.pop();S.rollSelection=d.selection;S.selectedEvent=d.primary;audio.updateBuses();changed()}
 S.rollGesture='';requestRender();
}
$('rollVelocity').addEventListener('pointerdown',e=>{if(e.button||S.preview||!rollGeometry||!track()||laneDrag)return;const raw=rollPoint(e,'rollVelocity');if(raw.x<rollGeometry.left||raw.x>rollGeometry.w)return;e.preventDefault();finishAutomationRecording();$('rollVelocity').setPointerCapture(e.pointerId);S.follow=false;laneDrag={pointer:e.pointerId,mode:S.rollLane||'velocity',automated:selectedAutomationLane(),automation:track().automation?copy(track().automation):undefined,hadAutomation:Object.hasOwn(track(),'automation'),g:{...rollGeometry},target:track(),limit:sequenceTicks(S.session,sequence()),notes:rollNotes(),before:rollNotes().map(n=>({id:n.id,velocity:n.velocity})),volume:track().volume?copy(track().volume):undefined,hadVolume:Object.hasOwn(track(),'volume'),selection:[...S.rollSelection],primary:S.selectedEvent,touched:new Set};paintLane(lanePoint(e,laneDrag.g))});
$('rollVelocity').addEventListener('pointermove',e=>{if(laneDrag?.pointer!==e.pointerId)return;e.preventDefault();for(const event of e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e])paintLane(lanePoint(event,laneDrag.g))});
$('rollVelocity').addEventListener('pointerup',e=>{if(laneDrag?.pointer!==e.pointerId)return;paintLane(lanePoint(e,laneDrag.g));endLaneGesture()});
for(const type of ['pointercancel','lostpointercapture'])$('rollVelocity').addEventListener(type,e=>{if(laneDrag?.pointer===e.pointerId)endLaneGesture(true)});
$('rollLane').onchange=()=>{finishAutomationRecording();cancelRollInteraction();S.rollLane=$('rollLane').value;const a=selectedAutomationLane();if(a?.inst!=null){releaseAll();S.inst=a.inst;S.rollLayer=a.inst;S.rollNeedsFocus=true;prepareSound()}$('rollLane').blur();requestRender()};
$('rollResetVolume').onclick=()=>editGuard(()=>{finishAutomationRecording();cancelRollInteraction();const a=selectedAutomationLane();if(a){rememberUndo();track().automation=(track().automation||[]).filter(row=>automationKey(row)!==automationKey(a));if(!track().automation.length)delete track().automation;S.rollLane='velocity'}else{if(!track()?.volume?.length)return;rememberUndo();delete track().volume}audio.updateBuses();changed()});
$('rollOverview').addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();$('rollOverview').setPointerCapture(e.pointerId);const {x}=rollPoint(e,'rollOverview'),w=$('rollOverview').clientWidth,left=S.rollStart/sequence().bars*w,right=(S.rollStart+S.rollSpan)/sequence().bars*w,nearLeft=Math.abs(x-left)<9,nearRight=Math.abs(x-right)<9;overviewDrag={pointer:e.pointerId,x,start:S.rollStart,span:S.rollSpan,side:nearLeft?'left':nearRight?'right':'pan',w};S.follow=false;if(!nearLeft&&!nearRight&&(x<left||x>right)){S.rollStart=clamp(x/w*sequence().bars-S.rollSpan/2,0,sequence().bars-S.rollSpan);overviewDrag.start=S.rollStart}requestRender()});
$('rollOverview').addEventListener('pointermove',e=>{const d=overviewDrag;if(d?.pointer!==e.pointerId)return;const {x}=rollPoint(e,'rollOverview'),delta=(x-d.x)/d.w*sequence().bars;if(d.side==='left'){S.rollStart=clamp(d.start+delta,0,d.start+d.span-.125);S.rollSpan=d.start+d.span-S.rollStart}else if(d.side==='right')S.rollSpan=clamp(d.span+delta,.125,sequence().bars-d.start);else S.rollStart=clamp(d.start+delta,0,sequence().bars-S.rollSpan);requestRender()});
for(const type of ['pointerup','pointercancel'])$('rollOverview').addEventListener(type,()=>overviewDrag=null);

for(const [id,tool]of [['noteMove','select'],['noteDraw','draw'],['noteErase','erase'],['noteResize','resize']])$(id).onclick=()=>{cancelRollInteraction();S.rollTool=tool;requestRender()};
$('rollZoomOut').onclick=()=>zoomRoll(2);$('rollZoomIn').onclick=()=>zoomRoll(.5);$('rollFit').onclick=fitRollLoop;$('rollFitNotes').onclick=fitRollNotes;$('rollFollow').onclick=()=>{S.follow=!S.follow;requestRender()};
$('rollInspectorToggle').onclick=()=>{S.rollInspectorOpen=!S.rollInspectorOpen;requestRender()};$('rollFitMenu').onchange=()=>{if($('rollFitMenu').value==='loop')fitRollLoop();else if($('rollFitMenu').value==='notes')fitRollNotes();$('rollFitMenu').value='';$('rollFitMenu').blur()};
$('rollRowsOut').onclick=()=>{S.rollRowHeight=clamp(S.rollRowHeight-4,12,52);requestRender()};$('rollRowsIn').onclick=()=>{S.rollRowHeight=clamp(S.rollRowHeight+4,12,52);requestRender()};
$('rollPan').oninput=()=>{S.follow=false;S.rollStart=+$('rollPan').value;requestRender()};$('rollPitchScroll').oninput=()=>{if(S.session.instruments[S.rollLayer]?.kind==='kit')S.rollDrumStart=+$('rollPitchScroll').value;else S.rollBase=+$('rollPitchScroll').value;requestRender()};
$('rollSequence').onchange=()=>{selectSequence(+$('rollSequence').value);showPianoRoll();$('rollSequence').blur()};$('rollTrack').onchange=()=>{if($('rollTrack').value==='new'){addTrack();showPianoRoll();instrumentAction()}else selectTrack(+$('rollTrack').value,false);$('rollTrack').blur()};
$('rollPreviousSequence').onclick=()=>{if(S.seq>0){selectSequence(S.seq-1);showPianoRoll()}};$('rollNextSequence').onclick=()=>{if(S.seq<S.session.sequences.length-1){selectSequence(S.seq+1);showPianoRoll()}};
$('rollPreviousTrack').onclick=()=>walkTrack(-1);$('rollNextTrack').onclick=()=>walkTrack(1);
$('rollLayer').onchange=()=>{finishAutomationRecording();releaseAll();S.rollLayer=+$('rollLayer').value;if(S.rollLayer>=0){S.inst=S.rollLayer;if(track()?.instrument===null&&!track().events.length&&!S.preview){rememberUndo();track().instrument=S.inst;changed()}}clearRollSelection();S.rollDrumStart=memory().bank*16;const notes=rollNotes();if(notes.length)S.rollBase=Math.max(12,Math.min(...notes.map(e=>e.note))-4);$('rollLayer').blur();requestRender();prepareSound()};
$('rollDrumBank').onchange=()=>{memory().bank=+$('rollDrumBank').value;S.rollDrumStart=memory().bank*16;requestRender()};
$('rollSnap').onchange=()=>{S.rollSnap=+$('rollSnap').value;$('rollSnap').blur();requestRender()};$('rollLength').onchange=()=>{S.rollNoteLength=+$('rollLength').value;$('rollLength').blur();requestRender()};
$('rollTempo').onchange=()=>{tempoParam().set(Math.round(clamp(+$('rollTempo').value||112,40,220)));$('rollTempo').blur()};$('rollBars').onchange=()=>{changeBars(+$('rollBars').value);$('rollBars').blur()};
$('rollRecordTiming').onchange=()=>editGuard(()=>{ensureTrack().quantize=+$('rollRecordTiming').value;changed();$('rollRecordTiming').blur()});$('rollSwing').oninput=()=>editGuard(()=>{ensureTrack().swing=+$('rollSwing').value;changed()});
$('rollBack').onclick=goMain;$('rollVolume').oninput=()=>masterParam().set(+$('rollVolume').value);
$('rollSongView').onclick=()=>setMode('song');$('rollSoundEdit').onclick=editRollInstrument;$('rollDelete').onclick=deleteSelected;$('rollDuplicate').onclick=duplicateRollNotes;$('rollQuantize').onclick=quantizeRollNotes;
$('rollCopy').onclick=()=>copyRollNotes();$('rollCut').onclick=cutRollNotes;$('rollPaste').onclick=pasteRollNotes;$('rollSelectAll').onclick=selectAllRollNotes;
$('rollNoteVelocity').onchange=()=>editGuard(()=>{const value=Math.round(clamp(+$('rollNoteVelocity').value,1,127)),notes=selectedNotes();if(notes.length){rememberUndo();for(const note of notes)note.velocity=value;changed()}S.noteVelocity=value;$('rollNoteVelocity').blur();requestRender()});
$('rollNoteLength').onchange=()=>editGuard(()=>{const beat=PPQ*4/S.session.meter.unit,value=Math.round(clamp(+$('rollNoteLength').value*beat,1,sequenceTicks(S.session,sequence())*2)),notes=selectedNotes();if(notes.length){rememberUndo();for(const note of notes)note.len=Math.min(value,Math.max(1,sequenceTicks(S.session,sequence())-note.tick));changed()}S.rollNoteLength=value;$('rollNoteLength').blur();requestRender()});
$('rollNoteStart').onchange=()=>{const notes=selectedNotes(),first=notes.find(n=>n.id===S.selectedEvent)||notes[0];if(!first)return;editRollNotes(list=>{const beat=PPQ*4/S.session.meter.unit,desired=Math.round((+$('rollNoteStart').value-1)*beat),delta=clamp(desired-first.tick,-Math.min(...list.map(n=>n.tick)),sequenceTicks(S.session,sequence())-1-Math.max(...list.map(n=>n.tick)));for(const note of list)note.tick+=delta});$('rollNoteStart').blur()};
$('rollNotePitch').onchange=()=>{const notes=selectedNotes(),first=notes.find(n=>n.id===S.selectedEvent)||notes[0];if(!first)return;const kit=S.session.instruments[first.inst]?.kind==='kit';editRollNotes(list=>{const desired=+$('rollNotePitch').value,key=kit?'pad':'note',delta=clamp(desired-first[key],(kit?0:12)-Math.min(...list.map(n=>n[key])),(kit?63:127)-Math.max(...list.map(n=>n[key])));for(const note of list){note[key]+=delta;if(kit)note.note=S.session.instruments[note.inst].pads[note.pad].note}});$('rollNotePitch').blur()};
addEventListener('keydown',e=>{
 if(e.defaultPrevented||S.mode!=='track'||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable=true]'))return;
 if((e.ctrlKey||e.metaKey)&&['KeyC','KeyX','KeyV'].includes(e.code)){e.preventDefault();if(!e.repeat)({KeyC:copyRollNotes,KeyX:cutRollNotes,KeyV:pasteRollNotes})[e.code]();return}
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyA'){e.preventDefault();selectAllRollNotes();return}
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyD'){e.preventDefault();duplicateRollNotes();return}
 if(['Delete','Backspace'].includes(e.key)){e.preventDefault();deleteSelected();return}
 if(['PageUp','PageDown'].includes(e.key)){e.preventDefault();S.rollBase=clamp(S.rollBase+(e.key==='PageUp'?12:-12),12,116);requestRender();return}
 if(e.ctrlKey||e.metaKey||!e.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();editRollNotes(notes=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){const amount=(e.shiftKey?ticksPerBar(S.session):S.rollSnap||60)*(e.key==='ArrowLeft'?-1:1),delta=clamp(amount,-Math.min(...notes.map(n=>n.tick)),sequenceTicks(S.session,sequence())-1-Math.max(...notes.map(n=>n.tick)));for(const n of notes)n.tick+=delta}else{const drum=S.session.instruments[S.rollLayer]?.kind==='kit',key=drum?'pad':'note',amount=(e.shiftKey&&!drum?12:1)*(e.key==='ArrowUp'?(drum?-1:1):(drum?1:-1)),delta=clamp(amount,(drum?0:12)-Math.min(...notes.map(n=>n[key])),(drum?63:127)-Math.max(...notes.map(n=>n[key])));for(const n of notes){n[key]+=delta;if(drum)n.note=S.session.instruments[n.inst].pads[n.pad].note}}});
});
addEventListener('blur',()=>cancelRollInteraction(true));
for(const id of ['rollTempo','rollBars','rollNoteStart','rollNoteLength','rollNoteVelocity']){
 const input=$(id),commit=input.onchange;
 input.onchange=e=>{if(!input.value.trim()||!Number.isFinite(+input.value)){input.blur();requestRender();return}commit?.(e)};
 input.addEventListener('focus',()=>input.dataset.before=input.value);
 input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();input.blur()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();input.value=input.dataset.before??input.value;input.blur();requestRender()}});
}
