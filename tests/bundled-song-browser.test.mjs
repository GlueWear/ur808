import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const base='http://127.0.0.1:46480',port=9333,out=new URL('./artifacts-bundled-song/',import.meta.url).pathname;
const native=JSON.parse(fs.readFileSync(out+'fresh-snapshot.json','utf8'));
const id=native.songs[0].id,row='.song-library-row[data-song="'+id+'"]',checks=[];
let chrome,t;
const control=x=>fetch(base+'/control',{method:'POST',body:JSON.stringify(x)});
const snapshot=async()=>(await fetch(base+'/snapshot')).json();
async function until(fn,label,ms=14000){const end=Date.now()+ms;while(Date.now()<end){try{if(await fn())return}catch{}await wait(60)}throw Error('Timed out: '+label)}
async function check(name,expression){const passed=await t.eval(expression);checks.push({name,passed:!!passed});console.log((passed?'PASS ':'FAIL ')+name);assert.ok(passed,name)}
const signal='(()=>{const a=new Float32Array(audio.analyser.fftSize);audio.analyser.getFloatTimeDomainData(a);return a.some(v=>Math.abs(v)>.0001)})()';
try{
 await control({reset:true,songs:native.songs,working:native.working});
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--autoplay-policy=no-user-gesture-required','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-bundled-song-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);await t.call('Page.enable');
 await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.demoErrors=[];addEventListener("error",e=>demoErrors.push(e.message));addEventListener("unhandledrejection",e=>demoErrors.push(String(e.reason)))'});
 await t.size(1280,900);await t.call('Page.navigate',{url:base+'/apps/ur808'});await until(()=>t.eval('S.hydrated&&S.link'),'native install snapshot');
 await check('the working song still starts blank','!audio.running&&S.session.bpm===120&&sequence().bars===2&&S.session.arrangement.length===0&&S.session.sequences.every(q=>q.tracks.every(t=>!t||t.events.length===0))');
 await t.eval('openLibrary("songs")');
 await check('Neon Horizon is one ordinary saved song','S.songs.length===1&&S.songs[0].title==="Neon Horizon"&&!S.songs[0].published&&document.querySelectorAll(".song-library-row").length===1&&document.querySelectorAll(".saved-song-section").length===1&&$("libraryCount").textContent==="1 / 64 SONGS"');
 await check('the song has the normal Library controls',`[...document.querySelector(${JSON.stringify(row+' .row-actions')}).children].map(b=>b.textContent).join('|')==='LOAD|LISTEN|EXPORT|DUPLICATE|SHARE WITH PALS|DELETE'`);
 await check('the bundled song retains source credits','S.songs[0].data.lineage.source.host==="~mignes-magtel"&&S.songs[0].data.lineage.contributors.join()==="~mignes-magtel"&&document.querySelector(".song-row-credits").textContent.includes("~mignes-magtel")');
 await t.shot('my-songs-desktop');await t.size(390,844,true);await t.shot('my-songs-phone');
 const before=await t.eval('JSON.stringify(S.session)');await t.click(row+' [data-song-action=listen]');await until(()=>t.eval('S.preview&&audio.running'),'demo preview');await until(()=>t.eval(signal),'actual demo audio');
 await check('Listen plays the complete 30-second arrangement','audio.playMode==="song"&&Math.abs(previewDuration()*60/S.session.bpm/PPQ-30)<.001&&S.session.sequences[0].tracks.reduce((n,t)=>n+(t?.events.length||0),0)===216');
 await check('all demo voices are procedural and need no plug-in source','S.session.instruments.filter(Boolean).length===8&&wamRefs(S.session).length===0');
 await t.click('#libraryStopPreview');await check('Stop returns to the untouched blank studio','!S.preview&&!audio.running&&JSON.stringify(S.session)==='+JSON.stringify(before));
 await control({offline:true,disconnect:true});await until(()=>t.eval('!S.link'),'offline');await t.click(row+' [data-song-action=listen]');await until(()=>t.eval('S.preview&&audio.running'),'offline demo');await until(()=>t.eval(signal),'offline audio');
 await check('the bundled saved song plays offline','!S.link&&S.preview.id==='+JSON.stringify(id)+'&&audio.running');
 await t.click('#libraryStopPreview');await control({offline:false});await t.eval('ship.connect()');await until(()=>t.eval('S.link'),'reconnect');
 const downloads=out+'downloads/';fs.mkdirSync(downloads,{recursive:true});for(const file of fs.readdirSync(downloads))fs.unlinkSync(downloads+file);
 await t.call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await t.click(row+' [data-song-action=export]');await until(()=>fs.readdirSync(downloads).some(n=>n.endsWith('.ur808')),'song file');
 const file=JSON.parse(fs.readFileSync(downloads+fs.readdirSync(downloads).find(n=>n.endsWith('.ur808')),'utf8'));assert.deepEqual(file.data,native.songs[0].data);checks.push({name:'normal Export preserves every bundled note and sound setting',passed:true});
 await t.click(row+' .row-actions button:first-child');await t.click('#acceptConfirm');
 await check('Load opens the normal editable saved song','S.songId==='+JSON.stringify(id)+'&&!S.preview&&!audio.running&&S.session.title==="Neon Horizon"&&S.session.sequences[0].tracks.filter(Boolean).length===9');
 await t.click('#saveSong');await until(()=>t.eval('S.outbox.length===0&&!S.dirty'),'unchanged save');
 await check('saving unchanged music creates no duplicate or extra contributor','S.songs.length===1&&S.songs[0].data.lineage.contributors.join()==="~mignes-magtel"');
 await t.eval('S.session.bpm=93;changed()');await t.click('#saveSong');await until(()=>t.eval('S.outbox.length===0&&!S.dirty'),'edited save');
 await check('users can edit and save their own version normally','S.songs.length===1&&S.songs[0].data.bpm===93&&S.songs[0].data.lineage.contributors.join()==="~mignes-magtel,~zod"&&S.songs[0].data.songUid==='+JSON.stringify(native.songs[0].data.songUid));
 assert.equal((await snapshot()).songs[0].data.bpm,93);checks.push({name:'edited song settings reach the normal backend save path',passed:true});
 await t.eval('openLibrary("songs")');await t.click(row+' .danger-button');await t.click('#acceptConfirm');await until(()=>t.eval('S.songs.length===0&&S.outbox.length===0'),'delete');
 await t.call('Page.reload');await until(()=>t.eval('S.hydrated&&S.link'),'reload');await check('deleting the song uses normal Library behavior','S.songs.length===0&&!audio.running');
 await t.eval('newSong()');await t.click('#acceptConfirm');await check('New Song still creates an empty sequence','S.session.bpm===120&&sequence().bars===2&&S.session.arrangement.length===0&&S.session.sequences.every(q=>q.tracks.every(t=>!t||t.events.length===0))');
 await check('bundled-song workflows cause no browser errors','demoErrors.length===0');
 console.log('PASS '+checks.length+' bundled-song browser checks');
}catch(e){if(t)try{console.log(await t.eval('({song:S.session.title,preview:S.preview?.id,errors:demoErrors})'));await t.shot('failure')}catch{}throw e}
finally{fs.writeFileSync(out+'browser-results.json',JSON.stringify(checks,null,2)+'\n');t?.ws.close();chrome?.kill('SIGTERM')}
