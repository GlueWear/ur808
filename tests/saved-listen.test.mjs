import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const base='http://127.0.0.1:46480',port=9331;
const out=new URL('./artifacts-saved-listen/',import.meta.url).pathname;
fs.mkdirSync(out,{recursive:true});
let chrome,t;const results=[];
const control=x=>fetch(base+'/control',{method:'POST',body:JSON.stringify(x)});
const snapshot=async()=>(await fetch(base+'/snapshot')).json();
async function until(fn,label='condition',ms=12000){const end=Date.now()+ms;while(Date.now()<end){try{if(await fn())return}catch{}await wait(60)}throw Error('Timed out: '+label)}
async function check(name,expression){const passed=await t.eval(expression);results.push({name,passed:!!passed});console.log((passed?'PASS ':'FAIL ')+name);assert.ok(passed,name)}
const row=id=>'.song-library-row[data-song="'+id+'"]';
const listen=id=>t.click(row(id)+' [data-song-action=listen]');
const signal='(()=>{const a=new Float32Array(audio.analyser.fftSize);audio.analyser.getFloatTimeDomainData(a);return a.some(v=>Math.abs(v)>.0001)})()';
try{
 await control({reset:true});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),[
  '--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run',
  '--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-saved-listen-'+Date.now(),'about:blank'
 ],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();
 t=new Tab(page.webSocketDebuggerUrl,out);await t.call('Page.enable');await t.call('Page.bringToFront');
 await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.listenErrors=[];addEventListener("error",e=>listenErrors.push(e.message));addEventListener("unhandledrejection",e=>listenErrors.push(String(e.reason)))'});
 await t.size(1280,900);await t.call('Page.navigate',{url:base+'/apps/ur808'});await until(()=>t.eval('S.hydrated&&S.link'),'studio');
 const songs=await t.eval(`['Saved rhythm','A long saved song name to exercise the action columns','Short ending','Saved Synth-101'].map((title,n)=>{
  const data=newProject(title),q=data.sequences[0];data.bpm=120;data.click='off';q.bars=2;
  data.instruments[1]=makeSound('Analog Sun');if(n===3)data.instruments[1].wam=copy(wamHost.bundled[0]);
  q.tracks[0]=makeTrack('Lead',1);q.tracks[0].events=Array.from({length:16},(_,k)=>({id:'n'+k,inst:1,pad:0,note:48+n,tick:k*480,len:400,velocity:105}));
  data.arrangement=[{id:'clip',seq:q.id,repeats:16}];
  if(n===2){data.bpm=220;data.meter={beats:1,unit:4};q.bars=1;q.tracks[0].events=q.tracks[0].events.slice(0,1);data.arrangement[0].repeats=1}
  return{id:'saved-'+n,title,author:'~zod',published:false,updated:Date.UTC(2026,11,5,12,n),data:normalizeProject(data)};
 })`);
 await control({songs,snapshot:true});await until(()=>t.eval('S.songs.length===4'),'saved songs');
 await t.eval('addTrack();selectInstrument(1);selectBank(2);memory().pad=3;S.session.title="Unsaved studio sketch";S.session.bpm=137;setMode("track");S.rollCursor=240;rememberUndo();changed();openLibrary("songs")');
 await until(()=>t.eval('!S.dirty&&!S.outbox.length'),'working autosave');
 const own=await t.eval('JSON.stringify(S.session)'),view=await t.eval('JSON.stringify([S.songId,S.mode,S.seq,S.track,S.inst,S.memory,S.rollCursor,history])');
 const savedBefore=JSON.stringify((await snapshot()).songs),opened=await t.eval('JSON.stringify(LIB.opened)');
 await check('every saved row offers Listen beside Load','[...document.querySelectorAll(".song-library-row")].every(r=>r.querySelector("[data-song-action=listen]").textContent==="LISTEN"&&r.querySelector(".row-actions button:first-child").textContent==="LOAD")');
 for(const [width,height]of [[1280,900],[768,1024],[390,844],[320,568]])for(const tool of [false,true]){
  await t.size(width,height,width<600);await t.eval('S.tool='+tool+';renderLibrary()');
  await check('saved action columns align and fit '+width+(tool?' in Noltbook tool':''),`(()=>{const rows=[...document.querySelectorAll('.song-library-row .row-actions')].map(r=>[...r.children].map(b=>b.getBoundingClientRect())),body=$('libraryBody');return rows[0].every((r,n)=>rows.every(row=>Math.abs(row[n].left-r.left)<1&&Math.abs(row[n].width-r.width)<1))&&body.scrollWidth<=body.clientWidth+1&&rows.flat().every(r=>r.width>25&&r.right<=body.getBoundingClientRect().right)})()`);
 }
 await t.eval('S.tool=false;renderLibrary()');await t.size(1280,900);
 await listen('saved-0');await until(()=>t.eval('S.preview?.local&&audio.running'),'saved playback');
 await check('Listen plays the saved copy without loading it','S.preview.id==="saved-0"&&S.session.title==="Saved rhythm"&&S.own.session.title==="Unsaved studio sketch"&&$("libraryDialog").open&&S.songId===null');
 await check('the row switches to Stop and shows progress without an expanding player','document.querySelector("[data-song=saved-0] [data-song-action=listen]").textContent==="STOP"&&document.querySelector("[data-song=saved-0] [data-song-action=listen]").getAttribute("aria-pressed")==="true"&&$("libraryPlayer").hidden&&!document.querySelector("[data-song=saved-0] .saved-song-progress").hidden&&$("previewTitle").textContent==="Saved rhythm"&&$("previewAuthor").textContent==="MY SONGS"&&$("previewDownload").hidden&&$("previewBorrow").hidden');
 await until(()=>t.eval(signal),'audible saved song');
 await check('the saved preview produces actual audio',signal);
 await t.eval('$("libraryDialog").focus()');await t.key(' ');await check('Space pauses the saved preview','!audio.running&&LIB.previewCursor>0');
 await t.key(' ');await check('Space resumes at the paused position','audio.running&&audio.offsetTicks>0');
 await t.eval('persist()');await check('preview persistence retains the working song and no remote-listen flag','JSON.stringify(JSON.parse(localStorage.getItem(storageKey)).working)==='+JSON.stringify(own)+'&&!JSON.parse(localStorage.getItem(storageKey)).needsUnlisten');
 await control({snapshot:true});await t.eval('fact({preview:null})');await wait(100);
 await check('background state and remote cleanup do not interrupt a saved preview','S.preview?.local&&S.preview.id==="saved-0"&&audio.running');
 await t.click('[data-library=pals]');await check('a saved preview does not create a fake pal entry','S.preview.local&&![...document.querySelectorAll(".pal-song-row")].some(r=>r.dataset.host==="~zod")&&$("libraryPlayer").hidden&&!$("libraryStopPreview").disabled');
 await t.click('#libraryBack');await listen('saved-1');
 await check('switching saved previews keeps the original studio','S.preview.local&&S.preview.id==="saved-1"&&JSON.stringify(S.own.session)==='+JSON.stringify(own)+'&&document.querySelectorAll("[data-song-action=listen][aria-pressed=true]").length===1');
 await listen('saved-1');await check('row Stop restores the exact working song and view','!S.preview&&!audio.running&&JSON.stringify(S.session)==='+JSON.stringify(own)+'&&JSON.stringify([S.songId,S.mode,S.seq,S.track,S.inst,S.memory,S.rollCursor,history])==='+JSON.stringify(view));
 await check('listening leaves Last Opened unchanged','JSON.stringify(LIB.opened)==='+JSON.stringify(opened));
 assert.equal(JSON.stringify((await snapshot()).songs),savedBefore);results.push({name:'listening never changes saved songs or creates a copy',passed:true});
 assert.ok(!(await snapshot()).pokes.some(p=>p.listen));results.push({name:'local previews do not issue remote listen requests',passed:true});
 await listen('saved-2');await until(()=>t.eval('S.preview?.id==="saved-2"&&LIB.previewEnded'),'natural song end');
 await check('natural completion returns the row and player to Listen','!audio.running&&document.querySelector("[data-song=saved-2] [data-song-action=listen]").textContent==="LISTEN"&&$("previewPlay").textContent==="LISTEN"');
 await listen('saved-2');await check('a completed saved preview restarts from the beginning','audio.offsetTicks===0&&S.preview.id==="saved-2"');
 await t.click('#closeLibrary');await check('closing Library clears the preview and restores the studio','!S.preview&&!audio.running&&JSON.stringify(S.session)==='+JSON.stringify(own));
 await t.eval('openLibrary("songs")');await listen('saved-3');await until(()=>t.eval('S.preview?.local&&audio.running&&!wamHost.loading'),'saved WAM playback');await until(()=>t.eval(signal),'audible WAM preview');
 await check('saved songs prepare and play their bundled plug-in','S.preview.id==="saved-3"&&[...wamHost.instances.values()].some(r=>r.ref.id==="com.sequencerParty.synth101")');
 await t.click('#libraryStopPreview');await check('footer Stop restores the studio after a plug-in preview','!S.preview&&!audio.running&&JSON.stringify(S.session)==='+JSON.stringify(own));
 // Switching away from a pal must tolerate its later response and unlisten fact.
 await control({listenDelay:500});await t.click('[data-library=pals]');await until(()=>t.eval('document.querySelector("[data-pal-action=listen]")'),'Pals row');await t.click('[data-pal-action=listen]');
 await t.click('[data-library=songs]');await listen('saved-0');await wait(650);
 await check('saved Listen cancels a pending pal without accepting its late response','S.preview?.local&&S.preview.id==="saved-0"&&audio.running&&!S.pendingPreview');
 await control({listenDelay:0});await t.click('[data-library=pals]');await t.click('[data-pal-action=listen]');await until(()=>t.eval('S.preview&&!S.preview.local&&audio.running'),'pal playback');
 await t.click('[data-library=songs]');await listen('saved-1');await wait(150);
 await check('switching a playing pal to a saved song preserves the original studio','S.preview?.local&&S.preview.id==="saved-1"&&audio.running&&JSON.stringify(S.own.session)==='+JSON.stringify(own));
 await until(async()=>(await snapshot()).listening===null,'remote cleanup');
 await t.click('#libraryStopPreview');
 await control({offline:true,disconnect:true});await until(()=>t.eval('!S.link'),'offline');
 await listen('saved-0');await check('saved native songs preview while the ship is offline','S.preview?.local&&audio.running&&!S.link');
 await t.call('Page.reload');await until(()=>t.eval('typeof S!=="undefined"&&S.session.title==="Unsaved studio sketch"&&!S.preview'),'offline reload');
 await check('offline reload restores only the original studio','!audio.running&&JSON.stringify(S.session)==='+JSON.stringify(own)+'&&S.songs.length===4');
 await control({offline:false});await t.eval('ship.connect()');await until(()=>t.eval('S.link&&S.hydrated'),'reconnect');
 await t.eval('openLibrary("songs")');await listen('saved-1');await t.click(row('saved-1')+' .row-actions button:first-child');await t.click('#cancelConfirm');
 await check('cancelling Load keeps the preview and working song','S.preview?.local&&S.preview.id==="saved-1"&&JSON.stringify(S.own.session)==='+JSON.stringify(own));
 await t.click(row('saved-1')+' .row-actions button:first-child');await t.click('#acceptConfirm');
 await check('explicit Load replaces the studio with the saved song','!S.preview&&!$("libraryDialog").open&&S.songId==="saved-1"&&S.session.title.includes("A long saved")');
 await t.eval('openLibrary("songs")');await listen('saved-0');await t.click(row('saved-0')+' .danger-button');await t.click('#acceptConfirm');
 await check('deleting a previewed saved copy stops it and retains the working song','!S.preview&&!audio.running&&!S.songs.some(s=>s.id==="saved-0")&&S.songId==="saved-1"');
 await check('saved preview actions finish without browser errors','listenErrors.length===0');
 await t.shot('my-songs-desktop');await t.size(390,844,true);await t.shot('my-songs-phone');
 console.log('PASS '+results.length+' saved-song Listen checks');
}catch(e){if(t)try{console.log(await t.eval('({preview:S.preview?.id,local:S.preview?.local,pending:S.pendingPreview,mode:S.mode,errors:listenErrors})'));await t.shot('failure')}catch{}throw e}
finally{fs.writeFileSync(out+'results.json',JSON.stringify(results,null,2)+'\n');t?.ws.close();chrome?.kill('SIGTERM')}
