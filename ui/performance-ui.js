let pitchWheelGesture=null,pitchWheelTimer=null,tempoDialogKey='';
function pitchText(value,range){const semitones=bendSemitones(value,range);return Math.abs(semitones)<.005?'0':(semitones>0?'+':'')+semitones.toFixed(2)}
function renderPitchWheel(){
 const t=track(),held=t&&audio.ctx?audio.pitchValue(t):BEND_CENTER,range=t?.bendRange||2,wheel=$('pitchWheel');
 wheel.setAttribute('aria-disabled',String(!!S.preview));wheel.tabIndex=S.preview?-1:0;wheel.setAttribute('aria-valuenow',held);wheel.setAttribute('aria-valuetext',held===BEND_CENTER?'Center':pitchText(held,range)+' semitones');wheel.style.setProperty('--bend',(held-BEND_CENTER)/8192);const ready=!!S.autoRecord&&!S.preview,writing=ready&&!!pitchWheelGesture&&!!automationTouches.get(automationKey(pitchWheelGesture.meta))?.changed;wheel.classList.toggle('automation-ready',ready);wheel.classList.toggle('automation-writing',writing);$('pitchValue').textContent=pitchText(held,range);$('pitchRange').value=range;$('pitchRange').disabled=!!S.preview;
 if($('tempoDialog').open)renderTempoMap();
}
function beginPitchWheel(token){
 if(S.preview)return false;if(pitchWheelGesture)releasePitchWheel();audio.unlock();audio.getSession=()=>S.session;if(!track()){rememberUndo();ensureTrack()}
 const meta={...BEND_AUTOMATION,seq:sequence(),track:track()};beginAutomationTouch(token,meta,true);pitchWheelGesture={token,meta};return true;
}
function movePitchWheel(value){if(!pitchWheelGesture)return;setAutomationValue(pitchWheelGesture.meta,Math.round(clamp(value,0,BEND_MAX)));renderPitchWheel()}
function releasePitchWheel(){
 clearTimeout(pitchWheelTimer);const gesture=pitchWheelGesture;if(!gesture)return;
 setAutomationValue(gesture.meta,BEND_CENTER);endAutomationTouch(gesture.token);pitchWheelGesture=null;renderPitchWheel();
}
const pitchWheel=$('pitchWheel');
pitchWheel.addEventListener('pointerdown',e=>{if(e.button||!beginPitchWheel('pitch-pointer-'+e.pointerId))return;e.preventDefault();pitchWheel.focus();pitchWheel.setPointerCapture(e.pointerId);const r=pitchWheel.getBoundingClientRect();pitchWheelGesture.pointer=e.pointerId;pitchWheelGesture.y=e.clientY;pitchWheelGesture.value=audio.pitchValue(track());pitchWheelGesture.height=r.height});
pitchWheel.addEventListener('pointermove',e=>{const g=pitchWheelGesture;if(g?.pointer!==e.pointerId)return;e.preventDefault();movePitchWheel(g.value+(g.y-e.clientY)*BEND_MAX/Math.max(20,g.height*.75)/(e.shiftKey?4:1))});
for(const type of ['pointerup','pointercancel','lostpointercapture'])pitchWheel.addEventListener(type,e=>{if(pitchWheelGesture?.pointer===e.pointerId)releasePitchWheel()});
pitchWheel.addEventListener('keydown',e=>{if(!['Home','End','PageUp','PageDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();if(!pitchWheelGesture&&!beginPitchWheel('pitch-key'))return;movePitchWheel(e.key==='Home'?BEND_CENTER:e.key==='PageDown'?0:BEND_MAX)});
pitchWheel.addEventListener('keyup',e=>{if(['Home','End','PageUp','PageDown'].includes(e.key)){e.preventDefault();e.stopPropagation();releasePitchWheel()}});
pitchWheel.addEventListener('wheel',e=>{e.preventDefault();if(!pitchWheelGesture&&!beginPitchWheel('pitch-wheel'))return;movePitchWheel(audio.pitchValue(track())-Math.sign(e.deltaY)*512);clearTimeout(pitchWheelTimer);pitchWheelTimer=setTimeout(releasePitchWheel,140)},{passive:false});
pitchWheel.addEventListener('blur',()=>{if(pitchWheelGesture?.pointer==null)releasePitchWheel()});
for(let range=1;range<=24;range++){const option=el('option','','±'+range);option.value=range;$('pitchRange').append(option)}
$('pitchRange').onchange=()=>editGuard(()=>{releasePitchWheel();rememberUndo();ensureTrack().bendRange=+$('pitchRange').value;audio.resetPitchBends();audio.updateBuses();changed();$('pitchRange').blur()});

function changeStartingTempo(value){S.session.bpm=value;if(S.session.tempo?.[0]?.tick===0)S.session.tempo=S.session.tempo.map((p,n)=>n?p:{...p,value})}
function openTempoMap(){finishInlineName(true);releaseAll();const bar=ticksPerBar(S.session),tick=audio.running?Math.max(0,audio.tickAt()):S.mode==='song'?S.songCursor:S.rollCursor;$('tempoPointBar').value=Math.floor((tick||0)/bar)+1;$('tempoPointBeat').value=1;$('tempoPointBpm').value=Math.round(audio.running?audio.tempoNow():startingTempo(S.session));tempoDialogKey='';renderTempoMap();$('tempoDialog').showModal()}
function tempoMutation(fn){editGuard(()=>{finishAutomationRecording();rememberUndo();fn();if(audio.running)audio.syncTempo();audio.updateBuses();changed();tempoDialogKey='';renderTempoMap()})}
function renderTempoMap(){
 if(document.activeElement!==$('tempoBase'))$('tempoBase').value=startingTempo(S.session);$('tempoBase').disabled=!!S.preview;$('tempoPointBeat').max=S.session.meter.beats+.9999;
 for(const input of $('tempoPointForm').elements)input.disabled=!!S.preview;
 $('clearTempoMap').disabled=!!S.preview||!S.session.tempo?.length;
 const key=JSON.stringify([S.session.tempo,S.session.meter,!!S.preview]);if(key===tempoDialogKey)return;tempoDialogKey=key;
 const list=$('tempoPointList');list.replaceChildren();if(!S.session.tempo?.length){list.append(el('p','muted','No tempo changes. The song uses its starting tempo.'));return}
 const beat=PPQ*4/S.session.meter.unit,bar=ticksPerBar(S.session);
 for(const point of S.session.tempo){const row=el('div','tempo-point-row'),position=button('BAR '+(Math.floor(point.tick/bar)+1)+' · BEAT '+Number((point.tick%bar/beat+1).toFixed(3)),()=>{$('tempoPointBar').value=Math.floor(point.tick/bar)+1;$('tempoPointBeat').value=Number((point.tick%bar/beat+1).toFixed(6));$('tempoPointBpm').value=point.value;$('tempoPointBpm').focus()},'tempo-position');position.disabled=!!S.preview;const value=el('strong','',point.value+' BPM'),remove=button('×',()=>tempoMutation(()=>{S.session.tempo=S.session.tempo.filter(p=>p.tick!==point.tick);if(!S.session.tempo.length)delete S.session.tempo}));remove.setAttribute('aria-label','Delete tempo change at bar '+(Math.floor(point.tick/bar)+1));remove.disabled=!!S.preview;row.append(position,value,remove);list.append(row)}
}
$('openTempoMap').onclick=openTempoMap;$('tempoKnob').addEventListener('dblclick',openTempoMap);$('closeTempoMap').onclick=()=>$('tempoDialog').close();
$('tempoBase').onchange=()=>{const value=+$('tempoBase').value;if(Number.isFinite(value)&&value>=40&&value<=220)tempoMutation(()=>changeStartingTempo(Math.round(value)));else renderTempoMap()};
$('tempoPointForm').onsubmit=e=>{e.preventDefault();const bar=+$('tempoPointBar').value,beat=+$('tempoPointBeat').value,value=+$('tempoPointBpm').value,tick=Math.round((bar-1)*ticksPerBar(S.session)+(beat-1)*PPQ*4/S.session.meter.unit);if(!Number.isInteger(bar)||bar<1||!Number.isFinite(beat)||beat<1||beat>=S.session.meter.beats+1||!Number.isFinite(value)||value<40||value>220||tick>TEMPO_TICK_LIMIT){toast('Choose a valid bar, beat and tempo between 40 and 220 BPM.','error');return}tempoMutation(()=>S.session.tempo=putTempoPoint(S.session,tick,value))};
$('clearTempoMap').onclick=()=>tempoMutation(()=>delete S.session.tempo);
