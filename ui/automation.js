// AUTO REC captures effect gestures separately from notes and instrument recipes.
const automationTouches=new Map;let automationPass=null,finishingAutomation=false;
function automationDescriptor(target,param,base){return track()?{target,param,inst:target==='track'?null:S.inst,pad:target==='pad'?padIndex():null,base,seq:sequence(),track:track()}:null}
function automationPosition(a,tick=null){if(!a||!audio.running)return null;tick??=audio.tickAt();if(tick<0)return null;const pos=audio.positionAt(tick);if(!pos||a.target!=='song'&&pos.seq!==a.seq)return null;if(a.target==='song'&&audio.playMode==='song')return{tick,local:tick,start:0,loop:TEMPO_TICK_LIMIT};return{tick,local:pos.local,start:Math.round(tick-pos.local),loop:sequenceTicks(S.session,pos.seq)}}
function automationDisplay(a){if(a.target==='song')return audio.running?audio.tempoNow():startingTempo(S.session);const live=audio.effectOverride(a.track,a);if(live)return live.value;const pos=automationPosition(a),lane=automationLane(a.track,a);return pos&&lane?Math.round(volumeAt(lane.points,pos.local)):a.base}
function automatedSetting(p,a){if(!a)return p;const set=p.set;p.automation=a;p.value=automationDisplay(a);p.set=value=>{if(S.preview)return;if(S.autoRecord||automationPosition(a)&&(a.target==='song'?S.session.tempo?.length:automationLane(a.track,a)))setAutomationValue(a,value);else set(value)};return p}
function automationTargetName(a){if(a.target==='song')return'SONG';if(a.target==='track')return'TRACK';const i=S.session.instruments[a.inst],name=i?.name||'Instrument '+(a.inst+1);return a.target==='pad'?name+' / '+String.fromCharCode(65+Math.floor(a.pad/16))+String(a.pad%16+1).padStart(2,'0'):name}
function automationLaneLabel(a){const w=wamParameter(a.param),ref=w?wamForLane(a,S.session.instruments,a.track||track()):null;return(w?(ref?.name||'Plug-in')+' / '+w.id:AUTO_LABELS[a.param]||'TEMPO')+' · '+automationTargetName(a)}
function selectedAutomationLane(){if(S.rollLane==='pitchBend')return automationLane(track(),{target:'track',inst:null,pad:null,param:'pitchBend'})||{v:1,target:'track',inst:null,pad:null,param:'pitchBend',base:BEND_CENTER,points:[{tick:0,value:BEND_CENTER},{tick:sequenceTicks(S.session,sequence()),value:BEND_CENTER}]};return(S.rollLane||'').startsWith('auto:')?track()?.automation?.find(a=>'auto:'+automationKey(a)===S.rollLane):null}
function openAutomationPass(a,start){const key=a.target==='song'?'song-tempo:'+start:a.seq.id+':'+a.track.id+':'+start;if(automationPass?.key===key)return;closeAutomationPass();rememberUndo();const entry=history.at(-1);entry.automationOnly=true;entry.automationSeq=a.seq.id;entry.automationTrack=a.track?.id;if(a.target==='song'){entry.tempoOnly=true;automationPass={key,entry,project:S.session,before:S.session.tempo?copy(S.session.tempo):undefined,had:Object.hasOwn(S.session,'tempo')}}else automationPass={key,entry,track:a.track,before:a.track.automation?copy(a.track.automation):undefined,had:Object.hasOwn(a.track,'automation')};}
function closeAutomationPass(){
 const p=automationPass;if(!p)return;automationPass=null;
 try{normalizeProject(S.session)}catch(e){if(p.project){if(p.had)p.project.tempo=p.before;else delete p.project.tempo}else if(p.had)p.track.automation=p.before;else delete p.track.automation;if(history.at(-1)===p.entry)history.pop();S.autoRecord=false;toast(e.message,'error');for(const t of automationTouches.values())t.changed=false}
}
function writeAutomationStroke(touch,a,b,start){
 openAutomationPass(touch.meta,start);if(touch.meta.target==='song'){const lo=Math.min(a.tick,b.tick),hi=Math.max(a.tick,b.tick),old=(S.session.tempo||[]).filter(p=>p.tick<lo||p.tick>hi);let next=putTempoPoint({...S.session,tempo:old},a.tick,a.value);next=putTempoPoint({...S.session,tempo:next},b.tick,b.value);const compact=next.filter((p,n)=>!n||p.value!==next[n-1].value);if(JSON.stringify(compact)!==JSON.stringify(S.session.tempo)){S.session.tempo=compact;changed()}return}touch.meta.track.automation=writeAutomation(touch.meta.track,touch.meta,a,b,sequenceTicks(S.session,touch.meta.seq));S.rollLane=touch.meta.param==='pitchBend'?'pitchBend':'auto:'+automationKey(touch.meta);changed();
}
function captureAutomationTouch(touch,force=false){
 if(!S.autoRecord||!touch.record||!touch.changed)return;const now=audio.ctx.currentTime,tick=audio.tickAt(now),strokes=[],sampled=[];
 for(const item of automationTouches.values()){
  if(!item.record||!item.changed)continue;const pos=automationPosition(item.meta,tick);if(!pos)continue;if(!force&&item.sampleTime!=null&&now-item.sampleTime<1/30&&item.last?.start===pos.start)continue;item.sampleTime=now;
  const previous=item.last||{...pos,value:item.value};if(pos.tick<previous.tick){item.last=null;continue}const span=pos.tick-previous.tick;let cursor=previous.tick,start=previous.start;
  if(!span)strokes.push({touch:item,a:{tick:Math.round(pos.local),value:item.value},b:{tick:Math.round(pos.local),value:item.value},start:pos.start});
  else{let loops=0;while(cursor<pos.tick&&loops++<32){const end=Math.min(pos.tick,start+pos.loop),v=t=>Math.round(previous.value+(item.value-previous.value)*(t-previous.tick)/span);strokes.push({touch:item,a:{tick:Math.round(clamp(cursor-start,0,pos.loop)),value:v(cursor)},b:{tick:Math.round(clamp(end-start,0,pos.loop)),value:v(end)},start});cursor=end;if(cursor>=start+pos.loop)start+=pos.loop}}
  sampled.push({touch:item,pos});
 }
 try{
  // Finish every held control in the old loop before snapshotting the next pass.
  strokes.sort((a,b)=>a.start-b.start);for(const s of strokes)writeAutomationStroke(s.touch,s.a,s.b,s.start);
  for(const item of sampled)item.touch.last={...item.pos,value:item.touch.value};
 }catch(e){toast(e.message,'error');S.autoRecord=false;for(const item of automationTouches.values())item.changed=false}
}
function beginAutomationTouch(token,a,force=false){
 if(!a||S.preview||!force&&!S.autoRecord&&!(automationPosition(a)&&(a.target==='song'?S.session.tempo?.length:automationLane(a.track,a))))return false;const key=automationKey(a),old=automationTouches.get(key);if(old&&old.token!==token)endAutomationTouch(old.token);
 if(!automationTouches.has(key))automationTouches.set(key,{token,meta:a,value:automationDisplay(a),record:!!S.autoRecord,changed:false,last:null});return true;
}
function setAutomationValue(a,value){
 if(a.target==='song'&&!audio.running){changeStartingTempo(value);changed();return}
 const key=automationKey(a);let touch=automationTouches.get(key);if(!touch){beginAutomationTouch('direct:'+key,a);touch=automationTouches.get(key)}if(!touch)return;
 if(value!==touch.value){touch.value=value;touch.changed=true;audio.getSession=()=>S.session;audio.unlock();audio.setVolume(S.session.master);if(a.target==='song'){audio.tempoOverride=value;audio.syncTempo()}else audio.setEffectOverride(a.track,a,value);captureAutomationTouch(touch);requestRender()}
 if(touch.token.startsWith('direct:')){clearTimeout(touch.timer);touch.timer=setTimeout(()=>endAutomationTouch(touch.token),180)}
}
function endAutomationTouch(token){for(const [key,touch]of [...automationTouches])if(touch.token===token){clearTimeout(touch.timer);captureAutomationTouch(touch,true);automationTouches.delete(key);touch.meta.target==='song'?(audio.tempoOverride=null,audio.running&&audio.syncTempo()):audio.removeEffectOverride(touch.meta.track,touch.meta)}requestRender()}
function finishAutomationRecording(disarm=false){
 if(finishingAutomation)return;finishingAutomation=true;try{if(typeof pitchWheelGesture!=='undefined'&&pitchWheelGesture)releasePitchWheel();for(const touch of [...automationTouches.values()])endAutomationTouch(touch.token);closeAutomationPass();if(disarm)S.autoRecord=false}finally{finishingAutomation=false}requestRender();
}
function toggleAutomationRecord(){editGuard(()=>{if(S.autoRecord){finishAutomationRecording(true);return}finishAutomationRecording();audio.unlock();audio.getSession=()=>S.session;if(!track()){rememberUndo();ensureTrack()}S.autoRecord=true;requestRender();toast('AUTOMATION armed. Play, then move Pitch, Tempo, Pan, Effects or a plug-in control.')})}
function processAutomationClock(){
 if(!S.autoRecord)return;for(const touch of [...automationTouches.values()]){const pos=automationPosition(touch.meta);if(audio.tickAt()>=0&&!pos){endAutomationTouch(touch.token);continue}captureAutomationTouch(touch)}
 if(!S.autoRecord)finishAutomationRecording(true);
}
function renderAutomationKnobs(){
 if(S.mode==='plugin')renderWamParameters();if(audio.running&&document.activeElement!==$('rollTempo'))$('rollTempo').value=Math.round(audio.tempoNow());updateKnob(tempoKnobControl,tempoParam());if(typeof renderPitchWheel==='function')renderPitchWheel();if(!S.autoRecord&&!track()?.automation?.length)return;
 if(S.mode==='editor'){const groups=editorParameterGroups();for(const c of editorControls){const p=groups[c.group]?.params[c.n];if(p?.automation)updateKnob(c,p)}}
 else if(S.mode==='sequence')parameterList().forEach((p,n)=>{if(p.automation)updateKnob(knobElements[n],p)});
 $('autoRecord').classList.toggle('writing',[...automationTouches.values()].some(t=>t.changed&&t.record));
}
function restoreAutomationUndo(h){if(h.tempoOnly){if(Object.hasOwn(h.session,'tempo'))S.session.tempo=copy(h.session.tempo);else delete S.session.tempo;return}const q=S.session.sequences.find(q=>q.id===h.automationSeq),t=q?.tracks.find(t=>t?.id===h.automationTrack),before=h.session.sequences.find(q=>q.id===h.automationSeq)?.tracks.find(t=>t?.id===h.automationTrack);if(!t||!before)return;if(Object.hasOwn(before,'automation'))t.automation=copy(before.automation);else delete t.automation}
const beforeAutomationClock=audio.onClock;
audio.onClock=tick=>{beforeAutomationClock?.(tick);processAutomationClock()};audio.onBeforeStop=()=>finishAutomationRecording(true);
$('autoRecord').onclick=toggleAutomationRecord;
addEventListener('blur',()=>finishAutomationRecording(true));
