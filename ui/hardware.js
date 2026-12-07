// Hardware shell only. Playback, patches, recording and persistence stay in the studio engine.
const HW={project:null,sequence:null,lastTrack:-1,bank:0,pending:null,rackKey:'',layoutKey:'',rack:[],modifiers:new Map(),keys:new Map()};
const HW_MODIFIERS={undo:'undo',record:'record',overdub:'overdub'};
const INSTRUMENT_KEYS=[...'qwertyui'],INSTRUMENT_KEY_CODES=INSTRUMENT_KEYS.map(k=>'Key'+k.toUpperCase()),PAD_KEY_CODES=KEYS.map(k=>k===','?'Comma':'Key'+k.toUpperCase());
function emptyHardwareSlot(preferred){return Number.isInteger(preferred)&&preferred>=0&&preferred<64&&!S.session.instruments[preferred]?preferred:S.session.instruments.findIndex(i=>!i)}
// Q–I are the current page of eight tracks, counted in order. Choosing one only moves to that track; it never changes its instrument.
function hardwareLastBank(){return Math.min(7,Math.floor(trackIndices().length/8))}
function hardwareSlot(position){
 const live=trackIndices();
 if(position<live.length){selectTrack(live[position],false);return}
 hardwareNewTrack();
}
// A letter past the last track opens the instrument list for a new track after the last one. Closing the list without a sound adds nothing.
function hardwareNewTrack(){editGuard(()=>{
 if(sequence().tracks.findIndex(t=>!t)<0){toast('This sequence holds 64 tracks.');return}
 if(packTracks())changed();
 HW.pending={session:S.session,seq:S.seq,track:S.track,inst:S.inst,rollLayer:S.rollLayer};
 finishAutomationRecording();releaseAll();S.take=null;S.track=trackIndices().length;S.trackBank=Math.floor(S.track/8);S.inst=-1;S.rollLayer=-1;requestRender();openBrowser('instrument');
 if(!$('browser').open)hardwareCancelNewTrack();
})}
function hardwareCancelNewTrack(){const p=HW.pending;HW.pending=null;if(!p||track()||p.session!==S.session||p.seq!==S.seq)return;S.track=p.track;S.trackBank=Math.floor(p.track/8);S.inst=p.inst;S.rollLayer=p.rollLayer;requestRender();prepareSound()}
function hardwareBank(direction=1){const next=Math.max(0,Math.min(hardwareLastBank(),HW.bank+direction));if(next===HW.bank)return;HW.bank=next;HW.rackKey='';requestRender()}
function hardwareArrow(key){
 if(key==='ArrowUp')selectBank((memory().bank+3)%4);
 if(key==='ArrowDown')selectBank((memory().bank+1)%4);
 if(key==='ArrowLeft')walkTrack(-1);
 if(key==='ArrowRight')walkTrack(1);
}
function renderHardware(){
 const notes=S.mode==='track',expanded=S.mode!=='sequence';
 $('performancePanel').hidden=expanded;$('instrumentRack').hidden=expanded;
 const live=trackIndices(),at=live.includes(S.track)?live.indexOf(S.track):live.length,last=hardwareLastBank();
 if(HW.project!==S.session||HW.sequence!==sequence().id||HW.lastTrack!==S.track){HW.project=S.session;HW.bank=Math.floor(Math.min(at,63)/8);HW.rackKey=''}
 HW.bank=Math.min(HW.bank,last);HW.sequence=sequence().id;HW.lastTrack=S.track;
 const items=Array.from({length:8},(_,n)=>{const index=live[HW.bank*8+n],t=index==null?null:sequence().tracks[index];return t?{index,name:t.name,sound:S.session.instruments[t.instrument]?.name||'NO INSTRUMENT'}:null}),key=JSON.stringify([HW.bank,S.track,!!S.preview,items]);
 if(key!==HW.rackKey){
  HW.rackKey=key;
  HW.rack.forEach((r,n)=>{const position=HW.bank*8+n,t=items[n],key=INSTRUMENT_KEYS[n].toUpperCase(),on=!!t&&t.index===S.track;if(t)r.button.dataset.track=t.index;else delete r.button.dataset.track;r.button.classList.toggle('selected',on);r.button.classList.toggle('empty',!t);r.button.setAttribute('aria-pressed',on);r.button.disabled=!!S.preview&&!t;r.button.setAttribute('aria-label','Track '+(position+1)+': '+(t?t.name+', '+t.sound:'empty, load an instrument for a new track'));r.button.title=(t?t.name+' · '+t.sound:'New track')+' · '+key;r.button.setAttribute('aria-keyshortcuts',key);r.name.textContent=t?t.name:'Empty';r.kind.textContent=t?t.sound:'NEW TRACK'});
  const range=bank=>String(bank*8+1).padStart(2,'0')+'–'+String(bank*8+8).padStart(2,'0');$('rackRange').textContent=range(HW.bank);$('rackBankPreviousLabel').textContent=HW.bank>0?'‹ '+range(HW.bank-1):'‹ BACK';$('rackBankLabel').textContent=HW.bank<last?range(HW.bank+1)+' ›':'NEXT ›';
 }
 $('rackBankPrevious').disabled=HW.bank===0;$('rackBank').disabled=HW.bank>=last;
 $('trackLeft').disabled=$('previousTrack').disabled;$('trackRight').disabled=$('nextTrack').disabled;
 $('undo').disabled=!!S.preview||!history.length;
 for(const [id,on]of [['muteTrack',!!track()?.mute],['soloTrack',!!track()?.solo],['click',S.session.click!=='off']]){const lamp=$(id).querySelector('.led');if(lamp)lamp.classList.toggle('on',on)}
 $('click').setAttribute('aria-pressed',S.session.click!=='off');
 $('play').setAttribute('aria-pressed',audio.running);
}
function hardwareLayout(force=false){
 const key=[innerWidth,innerHeight,S.mode,document.body.classList.contains('wam-open')].join(':');if(!force&&HW.layoutKey===key)return;HW.layoutKey=key;
 const device=$('device');device.style.zoom='';
 if(S.mode==='sequence'&&innerWidth>1000){const body=getComputedStyle(document.body),available=innerHeight-parseFloat(body.paddingTop)-parseFloat(body.paddingBottom)-8;const factor=Math.min(1,Math.max(.6,available/device.getBoundingClientRect().height));device.style.zoom=factor.toFixed(3)}
 const unit=document.querySelector('.display-unit');if(!unit.hidden){
  const nav=document.querySelector('.view-selectors'),rect=nav.getBoundingClientRect(),scale=rect.width/nav.offsetWidth||1;
  const positions=[['songView','.lcd-status'],['sequenceList','.sequence-register'],['trackView','.track-register'],['pianoView','.sound-register']].map(([id,selector])=>{const r=document.querySelector(selector).getBoundingClientRect();return{id,center:(r.top+r.height/2-rect.top)/scale}});
  const height=parseFloat(getComputedStyle(unit).getPropertyValue('--view-key-height'))||29,pitch=positions[1].center-positions[0].center;
  nav.style.setProperty('--view-key-height',height+'px');nav.style.setProperty('--view-key-gap',Math.max(3,pitch-height)+'px');for(const row of positions)$(row.id).style.top=row.center+'px';$('barControls').style.top=(positions[3].center+pitch-height/2)+'px';
  if(innerWidth>600&&document.querySelector('.hardware-dial-bay').offsetParent){const bay=document.querySelector('.hardware-dial-bay'),b=bay.getBoundingClientRect(),row=document.querySelector('.track-register').getBoundingClientRect();$('viewNav').style.top=((row.top+row.height/2-b.top)/(b.width/bay.offsetWidth)-$('previousTrack').offsetHeight/2)+'px'}else $('viewNav').style.top='';
 }
}
for(let n=0;n<8;n++){
 const b=button('',()=>hardwareSlot(HW.bank*8+n),'small-button key dark rack-key'),number=el('span','slot-number',INSTRUMENT_KEYS[n].toUpperCase()),info=el('span','slot-name'),name=el('span'),kind=el('small');info.append(name,kind);b.append(number,info);$('rackSlots').append(b);HW.rack.push({button:b,name,kind});
}
$('rackBankPrevious').onclick=()=>hardwareBank(-1);$('rackBank').onclick=()=>hardwareBank(1);
for(const [id,key]of [['bankUp','ArrowUp'],['bankDown','ArrowDown'],['trackLeft','ArrowLeft'],['trackRight','ArrowRight']])$(id).onclick=()=>hardwareArrow(key);

function hardwareTextEntry(e){return e.isComposing||e.composedPath().some(n=>n instanceof Element&&n.matches('input:not([type=range]),select,textarea,[contenteditable=true]'))}
function hardwareModifier(e){return e.key==='Control'?'undo':e.key==='Meta'||e.key==='OS'?'record':e.key==='Alt'?'overdub':null}
function hardwareOtherModifier(e,kind){return e.shiftKey||(kind!=='undo'&&e.ctrlKey)||(kind!=='record'&&e.metaKey)||(kind!=='overdub'&&e.altKey)||!!e.getModifierState?.('Fn')}
function cancelHardwareModifiers(){if(!HW.modifiers.size)return;for(const kind of HW.modifiers.values())$(HW_MODIFIERS[kind]).classList.remove('held');HW.modifiers.clear()}
// A lone modifier is an action on release. A chord, pointer action or focus change cancels it.
addEventListener('keydown',e=>{
 const kind=hardwareModifier(e),code=e.code||e.key;if(!kind){cancelHardwareModifiers();return}
 if(e.repeat||HW.modifiers.has(code))return;
 const allowed=!hardwareOtherModifier(e,kind)&&!hardwareTextEntry(e)&&!document.querySelector('dialog[open]')&&!HW.modifiers.size&&!S.preview&&(kind!=='undo'||history.length>0);
 cancelHardwareModifiers();if(allowed){HW.modifiers.set(code,kind);$(HW_MODIFIERS[kind]).classList.add('held')}
},true);
addEventListener('keyup',e=>{
 const kind=HW.modifiers.get(e.code||e.key);if(!kind)return;cancelHardwareModifiers();
 if(e.defaultPrevented||hardwareTextEntry(e)||document.querySelector('dialog[open]')||hardwareOtherModifier(e,kind))return;
 e.preventDefault();if(kind==='undo')undo();else toggleRecord(kind==='record'?'replace':'overdub');
},true);
addEventListener('pointerdown',cancelHardwareModifiers,true);
addEventListener('keydown',e=>{
 if(e.defaultPrevented||hardwareTextEntry(e))return;
 const modal=[...document.querySelectorAll('dialog[open]')].at(-1);
 if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey){
  if(/^Digit[1-4]$/.test(e.code)){e.preventDefault();if(!e.repeat){if(modal){if(e.code==='Digit4')goMain()}else{const action=softDefinitions()[+e.code.slice(-1)-1];if(action&&!action[2])action[1]?.()}}return}
  const headerAction={Digit9:'mainView',Digit0:'saveSong',Minus:'library'}[e.code];
  if(headerAction){e.preventDefault();if(modal&&modal!==$('libraryDialog')&&headerAction!=='mainView')return;if(!e.repeat)$(headerAction).click();return}
 }
 if(modal===$('libraryDialog')){if(e.code==='Space'){e.preventDefault();if(!e.repeat)libraryTogglePlayback()}return}
 if(modal&&![$('browser'),$('modulationDialog')].includes(modal))return;
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){e.preventDefault();if(!e.repeat)undo();return}
 if(e.ctrlKey||e.metaKey||e.altKey||hardwareModifier(e))return;
 if(!modal&&!e.shiftKey&&/^Digit[5-7]$/.test(e.code)){e.preventDefault();if(!e.repeat)$({Digit5:'muteTrack',Digit6:'soloTrack',Digit7:'click'}[e.code]).click();return}
 if(!modal&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
  if(e.target instanceof Element&&e.target.closest('input,select,textarea,[role=slider]')&&!e.target.closest('#pitchWheel'))return;
  e.preventDefault();const b=document.querySelector('[data-arrow="'+e.key+'"]');if(!b.disabled)b.classList.add('held');if(!e.repeat)hardwareArrow(e.key);return;
 }
 if(!modal&&['[',']'].includes(e.key)){e.preventDefault();if(!e.repeat)walkTrack(e.key==='['?-1:1);return}
 const slot=INSTRUMENT_KEY_CODES.indexOf(e.code);
 if(!modal&&slot>=0){e.preventDefault();if(!e.repeat)hardwareSlot(HW.bank*8+slot);return}
 if(!modal&&['KeyO','KeyP'].includes(e.code)){e.preventDefault();if(!e.repeat)hardwareBank(e.code==='KeyO'?-1:1);return}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)play();return}
 if(['+','=','-','_'].includes(e.key)){e.preventDefault();const p=tempoParam();p.set(Math.round(clamp(p.value+(['-','_'].includes(e.key)?-1:1),40,220)));return}
 const physical=PAD_KEY_CODES.indexOf(e.code),n=physical>=0?physical:KEYS.indexOf(e.key.toLowerCase());if(n>=0){e.preventDefault();if(!e.repeat){liveDown(n,'k'+n);HW.keys.set(e.code||'key:'+e.key.toLowerCase(),n);padButtons[n].classList.add('held')}}
});
addEventListener('keyup',e=>{const key=e.code||'key:'+e.key.toLowerCase(),n=HW.keys.get(key);if(n!=null){HW.keys.delete(key);liveUp('k'+n);padButtons[n].classList.remove('held')}const b=[...document.querySelectorAll('[data-arrow]')].find(b=>b.dataset.arrow===e.key);b?.classList.remove('held')});
function releaseHardwareKeys(){cancelHardwareModifiers();HW.keys.clear();for(const b of [...padButtons,...document.querySelectorAll('[data-arrow]')])b.classList.remove('held')}
addEventListener('blur',releaseHardwareKeys);
document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseHardwareKeys();releaseAll()}});
addEventListener('resize',()=>requestAnimationFrame(()=>hardwareLayout(true)));
$('browser').addEventListener('close',hardwareCancelNewTrack);
// A mouse or touch press on a panel button leaves no keyboard focus behind, so Enter cannot fire it again and arrows stay with tracks.
// A dialog opened from that press hands focus back to the button when it closes, so blur it then too.
addEventListener('click',e=>{const b=e.target instanceof Element?e.target.closest('#device button'):null;if(!b)return;HW.pressed=null;if(!e.detail)return;if(document.activeElement===b)b.blur();else HW.pressed=b});
addEventListener('close',()=>{if(document.querySelector('dialog[open]'))return;if(HW.pressed&&document.activeElement===HW.pressed)HW.pressed.blur();HW.pressed=null},true);
