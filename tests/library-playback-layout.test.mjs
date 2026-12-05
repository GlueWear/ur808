import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const base='http://127.0.0.1:46480',port=9332,out=new URL('./artifacts-stable-listen/',import.meta.url).pathname;
fs.mkdirSync(out,{recursive:true});let chrome,t;const checks=[];
const control=x=>fetch(base+'/control',{method:'POST',body:JSON.stringify(x)});
async function until(fn,label){for(let n=0;n<180;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Timed out: '+label)}
const geometry=`(()=>{const rect=e=>{const r=e.getBoundingClientRect();return[r.x,r.y,r.width,r.height]};return{dialog:rect($('libraryDialog')),body:rect($('libraryBody')),footer:rect(document.querySelector('.library-footer')),scroll:[$('libraryBody').scrollTop,window.scrollX,window.scrollY],rows:[...document.querySelectorAll('#libraryBody [data-song]')].map(r=>[r.dataset.song,...rect(r),...rect(r.querySelector('.row-actions'))])}})()`;
async function stable(name,before){const after=await t.eval(geometry),deltas=[];for(const key of ['dialog','body','footer','scroll'])before[key].forEach((v,n)=>{if(Math.abs(v-after[key][n])>.5)deltas.push([key,n,v,after[key][n]])});if(before.rows.length!==after.rows.length)deltas.push(['row count',before.rows.length,after.rows.length]);else before.rows.forEach((r,n)=>r.forEach((v,k)=>{if(k===0?v!==after.rows[n][k]:Math.abs(v-after.rows[n][k])>.5)deltas.push(['row',n,k,v,after.rows[n][k]])}));const passed=!deltas.length;checks.push({name,passed,deltas});console.log((passed?'PASS ':'FAIL ')+name);assert.ok(passed,JSON.stringify(deltas))}
async function click(selector){await t.eval(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);const before=await t.eval(geometry);await t.click(selector);return before}
try{
 await control({reset:true});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-stable-listen-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);
 await t.call('Page.enable');await t.call('Page.navigate',{url:base+'/apps/ur808'});await until(()=>t.eval('S.hydrated&&S.link'),'studio');
 const rows=await t.eval(`Array.from({length:12},(_,n)=>{const data=newProject(n%2?'A long song title that wraps over lines '+n:'Song '+n),q=data.sequences[0];data.click='off';q.tracks[0]=makeTrack('Lead',1);q.tracks[0].events=[{id:'note',tick:0,len:480,inst:1,pad:0,note:48,velocity:100}];data.arrangement=[{id:'clip',seq:q.id,repeats:32}];return{id:'layout-'+n,title:data.title,author:'~zod',updated:Date.UTC(2026,11,5,12,n),published:false,data}})`);
 await control({songs:rows,palSongs:rows.map(r=>({...r,author:'~nec',published:true})),snapshot:true});await until(()=>t.eval('S.songs.length===12'),'songs');
 for(const [width,height]of [[1280,900],[768,1024],[390,844],[320,568]])for(const tab of ['songs','pals']){
  await t.size(width,height,width<600);await t.eval(`openLibrary(${JSON.stringify(tab)})`);await until(()=>t.eval('document.querySelectorAll("#libraryBody [data-song]").length===12'),'song list');
  const selector=tab==='songs'?'.song-library-row[data-song="layout-5"] [data-song-action=listen]':'.pal-song-row[data-song="layout-5"] [data-pal-action=listen]';
  if(tab==='pals')await control({listenDelay:400});
  const before=await click(selector);if(tab==='pals')await stable(tab+' '+width+' keeps its place while loading',before);
  await until(()=>t.eval('S.preview?.id==="layout-5"&&audio.running'),'playback');await stable(tab+' '+width+' keeps the list still when Listen starts',before);
  await t.eval('renderLibrary()');await stable(tab+' '+width+' stays still through a background redraw',before);
  await t.eval('$("libraryDialog").focus()');await t.key(' ');await stable(tab+' '+width+' stays still when paused',before);await t.key(' ');await stable(tab+' '+width+' stays still when resumed',before);
  if(width===1280||width===390)await t.shot(tab+'-playing-'+width);
  const next=selector.replace('layout-5','layout-6'),switched=await click(next);await until(()=>t.eval('S.preview?.id==="layout-6"&&audio.running'),'next song');await stable(tab+' '+width+' stays still when switching songs',switched);
  await t.click(next);await until(()=>t.eval('!S.preview&&!S.pendingPreview'),'stop');await stable(tab+' '+width+' keeps the list still when Stop restores the studio',switched);
  await control({listenDelay:0});
 }
 const short=structuredClone(rows[0]);short.id='layout-short';short.title=short.data.title='One beat ending';short.updated=Date.now();short.data.bpm=220;short.data.meter={beats:1,unit:4};short.data.sequences[0].bars=1;short.data.arrangement[0].repeats=1;
 await control({songs:[...rows,short],palSongs:[...rows,short].map(r=>({...r,author:'~nec',published:true})),snapshot:true});
 for(const tab of ['songs','pals']){
  await t.eval(`openLibrary(${JSON.stringify(tab)})`);await until(()=>t.eval('document.querySelectorAll("#libraryBody [data-song]").length===13'),'short song list');
  const selector=tab==='songs'?'.song-library-row[data-song="layout-short"] [data-song-action=listen]':'.pal-song-row[data-song="layout-short"] [data-pal-action=listen]',before=await click(selector);
  await until(()=>t.eval('S.preview?.id==="layout-short"&&LIB.previewEnded'),'natural ending');await stable(tab+' stays still at the natural end',before);
  await t.click(selector);await until(()=>t.eval('audio.running'),'replay');await stable(tab+' stays still when replaying a finished preview',before);
  await t.click('#libraryStopPreview');await until(()=>t.eval('!S.preview'),'finished preview cleanup');await stable(tab+' stays still after finished-preview Stop',before);
 }
 await t.eval('openLibrary("pals")');const offlineSelector='.pal-song-row[data-song="layout-5"] [data-pal-action=listen]';await click(offlineSelector);await until(()=>t.eval('S.preview?.id==="layout-5"&&audio.running'),'offline preview');const connected=await t.eval(geometry);
 await control({offline:true,disconnect:true});await until(()=>t.eval('!S.link'),'disconnect');await stable('cached Pals rows stay in place offline',connected);
 await t.click('#libraryStopPreview');await until(()=>t.eval('!S.preview'),'offline stop');await stable('offline Stop leaves the cached Pals list in place',connected);
 await control({offline:false});await t.eval('ship.connect()');await until(()=>t.eval('S.link'),'reconnect');
 // Controls remain available even when the playing row is filtered out or on another tab.
 await t.eval('openLibrary("songs");listenSavedSong("layout-5");LIB.search="No matching saved songs";renderLibrary()');
 const filtered=await t.eval(geometry);await t.click('#libraryStopPreview');await until(()=>t.eval('!S.preview'),'filtered stop');await stable('global Stop does not shift a filtered list',filtered);
 await t.eval('LIB.search="";renderLibrary();listenSavedSong("layout-5");openLibrary("pals")');const cross=await t.eval(geometry);await t.click('#libraryStopPreview');await until(()=>t.eval('!S.preview'),'cross-tab stop');await stable('global Stop does not shift the other song tab',cross);
 console.log('PASS '+checks.length+' stable preview layout checks');
}catch(e){if(t)try{await t.shot('failure')}catch{}throw e}
finally{fs.writeFileSync(out+'results.json',JSON.stringify(checks,null,2)+'\n');t?.ws.close();chrome?.kill('SIGTERM')}
