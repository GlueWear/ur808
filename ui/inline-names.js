// One in-place text editor serves LCD names, sequence rows and saved songs.
let inlineNameEdit=null;
function beginInlineName(anchor,label,value,apply,max=40,options={}){
 if(S.preview||!anchor?.isConnected)return;
 if(inlineNameEdit?.anchor===anchor){inlineNameEdit.input.focus({preventScroll:true});return}
 finishInlineName(true);releaseAll();S.interacted=true;
 const input=el('input',anchor.className+' inline-name-input');input.type='text';input.value=value;input.maxLength=max;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label',label);input.title='Enter to save · Escape to cancel';
 const edit={anchor,input,value,apply,max,options,project:S.session};inlineNameEdit=edit;anchor.hidden=true;anchor.after(input);
 input.addEventListener('blur',()=>{if(inlineNameEdit===edit)finishInlineName(true)});
 input.addEventListener('keydown',e=>{
  e.stopPropagation();if(e.isComposing)return;
  if(e.key==='Enter'){e.preventDefault();finishInlineName(true)}
  else if(e.key==='Escape'){e.preventDefault();finishInlineName(false)}
  else if(/^F[1-4]$/.test(e.key)){e.preventDefault();if(e.repeat)return;finishInlineName(true);if(e.key==='F4')goMain();else{const n=+e.key.slice(1)-1;if(!softButtons[n].disabled)softActions[n]?.()}}
 });
 input.addEventListener('keyup',e=>e.stopPropagation());
 input.focus({preventScroll:true});input.select();
}
function finishInlineName(save=true){
 const edit=inlineNameEdit;if(!edit)return;inlineNameEdit=null;
 const name=textLimit(edit.input.value.trim(),edit.max),commit=save&&edit.project===S.session&&!S.preview&&name&&name!==edit.value;
 const focused=document.activeElement===edit.input;edit.input.remove();edit.anchor.hidden=false;if(focused&&edit.anchor.isConnected)edit.anchor.focus({preventScroll:true});
 if(commit){if(edit.options.undo!==false)rememberUndo();edit.apply(name);workspaceKey='';if(edit.options.working!==false)changed();else{persist();requestRender()}}else requestRender();
}
function inlineNameInside(root){return!!inlineNameEdit?.input.isConnected&&root.contains(inlineNameEdit.input)}
function renameSong(anchor=$('songTitle')){const project=S.session;beginInlineName(anchor,'Song name',project.title,v=>project.title=v,64)}
function renameTrack(anchor=$('trackName')){const t=track();if(t)beginInlineName(anchor,'Track name',t.name,v=>t.name=v)}
function renameSequence(index=S.seq,anchor=$('sequenceName')){const q=S.session.sequences[index];if(q)beginInlineName(anchor,'Sequence name',q.name,v=>q.name=v)}
function renameInstrument(anchor=$('instrumentName')){const i=instrument();if(i)beginInlineName(anchor,'Instrument name',i.name,v=>i.name=v)}
