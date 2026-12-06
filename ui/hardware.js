// Hardware shell only. Playback, patches, recording and persistence stay in the studio engine.
const HW={project:null,sequence:null,lastTrack:-1,bank:0,lastInst:-2,rackKey:'',layoutKey:'',rack:[],modifiers:new Map(),keys:new Map()};
const HW_MODIFIERS={undo:'undo',record:'record',overdub:'overdub'};
const INSTRUMENT_KEYS=[...'qwertyui'],INSTRUMENT_KEY_CODES=INSTRUMENT_KEYS.map(k=>'Key'+k.toUpperCase()),PAD_KEY_CODES=KEYS.map(k=>k===','?'Comma':'Key'+k.toUpperCase());
function emptyHardwareSlot(preferred){return Number.isInteger(preferred)&&preferred>=0&&preferred<64&&!S.session.instruments[preferred]?preferred:S.session.instruments.findIndex(i=>!i)}
function hardwareSlot(index){
 if(S.preview)return;
 if(S.session.instruments[index]){if(track()&&track().instrument!==index)rememberUndo();selectInstrument(index);return}
 openBrowser('instrument');S.loadTarget.rackSlot=index;
}
function hardwareBank(direction=1){if(S.preview)return;const next=Math.max(0,Math.min(7,HW.bank+direction));if(next===HW.bank)return;HW.bank=next;HW.rackKey='';requestRender()}
function hardwareArrow(key){
 if(key==='ArrowUp')selectBank((memory().bank+3)%4);
 if(key==='ArrowDown')selectBank((memory().bank+1)%4);
 if(key==='ArrowLeft')walkTrack(-1);
 if(key==='ArrowRight')walkTrack(1);
}
function renderHardware(){
 const notes=S.mode==='track',expanded=S.mode!=='sequence';
 $('performancePanel').hidden=expanded;$('instrumentRack').hidden=expanded;
 if(HW.project!==S.session||HW.sequence!==sequence().id||HW.lastTrack!==S.track){HW.project=S.session;HW.bank=Math.floor(S.track/8);HW.rackKey=''}
 else if(HW.lastInst!==S.inst&&S.inst>=0)HW.bank=Math.floor(S.inst/8);
 HW.sequence=sequence().id;HW.lastTrack=S.track;HW.lastInst=S.inst;
 const items=S.session.instruments.slice(HW.bank*8,HW.bank*8+8),key=JSON.stringify([HW.bank,S.inst,!!S.preview,items.map(i=>i?[i.name,i.kind,i.mode,!!i.wam]:null)]);
 if(key!==HW.rackKey){
  HW.rackKey=key;
  HW.rack.forEach((r,n)=>{const index=HW.bank*8+n,i=items[n],key=INSTRUMENT_KEYS[n].toUpperCase();r.button.dataset.instrument=index;r.button.classList.toggle('selected',S.inst===index);r.button.classList.toggle('empty',!i);r.button.setAttribute('aria-pressed',S.inst===index);r.button.disabled=!!S.preview;r.button.setAttribute('aria-label','Instrument '+(index+1)+': '+(i?.name||'Empty slot'));r.button.title=(i?.name||'Load instrument')+' · '+key;r.button.setAttribute('aria-keyshortcuts',key);r.name.textContent=i?.name||'Empty';r.kind.textContent=!i?'LOAD SOUND':i.wam?'PLUG-IN':i.kind==='kit'?'DRUM KIT':i.mode==='mono'?'MONO SYNTH':'POLY SYNTH'});
  const range=bank=>String(bank*8+1).padStart(2,'0')+'–'+String(bank*8+8).padStart(2,'0');$('rackRange').textContent=range(HW.bank);$('rackBankPreviousLabel').textContent=HW.bank>0?'‹ '+range(HW.bank-1):'‹ BACK';$('rackBankLabel').textContent=HW.bank<7?range(HW.bank+1)+' ›':'NEXT ›';
 }
 $('rackBankPrevious').disabled=!!S.preview||HW.bank===0;$('rackBank').disabled=!!S.preview||HW.bank===7;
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
 if(!modal&&e.key==='Escape'){goMain();return}
 if(!modal&&!e.shiftKey&&/^Digit[6-8]$/.test(e.code)){e.preventDefault();if(!e.repeat)$({Digit6:'soloTrack',Digit7:'click',Digit8:'muteTrack'}[e.code]).click();return}
 if(!modal&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
  if(e.target instanceof Element&&e.target.closest('input,select,textarea,[role=slider]'))return;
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
