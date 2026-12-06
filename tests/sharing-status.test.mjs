import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import {Tab} from './cdp.mjs';

const base='http://127.0.0.1:46480',port=9378,out=new URL('./artifacts-sharing-status/',import.meta.url).pathname;
const control=async x=>{const r=await fetch(base+'/control',{method:'POST',body:JSON.stringify(x)});assert.ok(r.ok)};
const snapshot=async()=>await(await fetch(base+'/snapshot')).json();
const share='[data-song="sharing-test"] [data-action=share]';
fs.mkdirSync(out,{recursive:true});let chrome,t;const checks=[];
async function until(fn,label){for(let n=0;n<180;n++){try{if(await fn())return}catch{}await wait(50)}throw Error('Timed out: '+label)}
async function check(name,expression){const passed=!!await t.eval(expression);checks.push({name,passed});console.log((passed?'PASS ':'FAIL ')+name);assert.ok(passed,name)}
async function settled(){await until(()=>t.eval('!LIB.publishing.has("sharing-test")'),'sharing confirmation')}
async function sharing(on){await t.click(share);await settled();await until(()=>t.eval('S.songs.find(s=>s.id==="sharing-test").published==='+on),'confirmed sharing state')}
const buttonState=`(()=>{const b=document.querySelector(${JSON.stringify(share)});return{text:b.textContent,pressed:b.getAttribute('aria-pressed'),shared:b.classList.contains('is-shared'),disabled:b.disabled,background:getComputedStyle(b).backgroundImage}})()`;
const cached='JSON.parse(localStorage.getItem(storageKey)).songs.find(s=>s.id==="sharing-test")';
try{
 await control({reset:true});
 chrome=spawn(process.env.UR808_CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--mute-audio','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-sharing-status-'+Date.now(),'about:blank'],{stdio:'ignore'});
 await until(async()=>(await fetch('http://127.0.0.1:'+port+'/json/version')).ok,'Chrome');
 const page=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(page.webSocketDebuggerUrl,out);await t.call('Page.enable');
 await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'window.sharingErrors=[];addEventListener("error",e=>sharingErrors.push(e.message));addEventListener("unhandledrejection",e=>sharingErrors.push(String(e.reason)))'});
 await t.size(1280,900);await t.call('Page.navigate',{url:base+'/apps/ur808'});await until(()=>t.eval('S.hydrated&&S.link&&!LIB.refreshing'),'connected studio');
 const songs=await t.eval('Array.from({length:2},(_,n)=>({id:n?"private-song":"sharing-test",title:n?"Private song":"Sharing test",author:"~zod",published:false,updated:Date.now(),data:newProject(n?"Private song":"Sharing test")}))');
 await control({songs,snapshot:true});await until(()=>t.eval('S.songs.length===2'),'saved songs');await t.eval('openLibrary("songs");persist()');
 const neutral=await t.eval(buttonState);await check('private songs offer Share with Pals',`(${buttonState}).text==='SHARE WITH PALS'&&!(${buttonState}).shared&&(${buttonState}).pressed==='false'`);
 await sharing(true);
 await check('confirmed sharing is explicitly labelled Shared',`(${buttonState}).text==='SHARED'`);
 await check('the shared button is green, pressed and available to toggle',`(${buttonState}).shared&&(${buttonState}).pressed==='true'&&!(${buttonState}).disabled&&(${buttonState}).background!==${JSON.stringify(neutral.background)}`);
 await check('the shared state is saved in browser storage',cached+'.published===true');
 await check('the button explains that clicking again makes the song private',`document.querySelector(${JSON.stringify(share)}).title.includes('make private')`);
 assert.equal((await snapshot()).stateScries,0,'a normal confirmation needs no additional state request');
 await sharing(false);await check('making a song private restores the label, color and cached state',`(${buttonState}).text==='SHARE WITH PALS'&&!(${buttonState}).shared&&(${buttonState}).pressed==='false'&&!${cached}.published`);

 await control({dropPublishFacts:true});await sharing(true);
 await check('a missing status fact is confirmed from the ship before showing Shared',`(${buttonState}).text==='SHARED'&&${cached}.published===true&&$('libraryNotice').dataset.kind==='success'`);
 assert.equal((await snapshot()).stateScries,1,'fallback reads the existing state scry');
 await sharing(false);await check('making private also recovers when its status fact is missing',`!(${buttonState}).shared&&${cached}.published===false`);
 assert.equal((await snapshot()).stateScries,2);
 await control({dropPublishFacts:false,rejectTags:['publish']});await t.click(share);await settled();
 await check('a rejected publish remains private with an error',`!(${buttonState}).shared&&!${cached}.published&&$('libraryNotice').dataset.kind==='error'`);
 await control({rejectTags:[],holdTags:['publish']});await t.click(share);
 await check('pending publication says Updating and disables duplicate clicks',`(${buttonState}).text==='UPDATING…'&&(${buttonState}).disabled&&!(${buttonState}).shared`);
 const before=(await snapshot()).pokes.filter(x=>x.publish).length;await t.click(share);assert.equal((await snapshot()).pokes.filter(x=>x.publish).length,before);
 await control({holdTags:[]});await settled();await check('confirmation replaces Updating with Shared',`(${buttonState}).text==='SHARED'&&!(${buttonState}).disabled`);

 await t.call('Page.reload');await until(()=>t.eval('S.hydrated&&S.link&&!LIB.refreshing'),'reloaded studio');await t.eval('openLibrary("songs")');
 await check('the shared label and pressed state survive reload',`(${buttonState}).text==='SHARED'&&(${buttonState}).pressed==='true'`);
 for(const [width,height]of [[1280,900],[390,844],[320,568]]){
  await t.size(width,height,width<600);await t.eval('document.activeElement?.blur()');
  const size=()=>t.eval(`(()=>{const r=document.querySelector(${JSON.stringify(share)}).getBoundingClientRect();return[r.width,r.height]})()`),a=await size();
  await sharing(false);const b=await size();await sharing(true);const c=await size();
  assert.ok(a.every((v,n)=>Math.abs(v-b[n])<.5&&Math.abs(v-c[n])<.5),'sharing does not resize the action button: '+JSON.stringify({width,a,b,c}));
  await check('shared status remains legible without horizontal overflow at '+width,'document.documentElement.scrollWidth<=innerWidth&&$("libraryBody").scrollWidth<=$("libraryBody").clientWidth');
  if(width!==320)await t.shot('shared-'+width);
 }
 await t.size(1280,900);await sharing(false);

 await control({holdTags:['save']});await t.eval('renameSavedSong("sharing-test","Queued revision")');await t.click(share);await wait(100);
 await check('sharing waits for this song to save before publishing','LIB.publishing.has("sharing-test")&&S.outbox.some(x=>x.tag==="save"&&x.payload.id==="sharing-test")');
 const publishCount=(await snapshot()).pokes.filter(x=>x.publish).length;await control({holdTags:[]});await settled();
 assert.equal((await snapshot()).pokes.filter(x=>x.publish).length,publishCount+1);
 await check('a confirmed queued song gets the shared label and cached status',`(${buttonState}).text==='SHARED'&&${cached}.published===true`);
 await sharing(false);
 await control({rejectTags:['preset']});await t.eval('savePreset({name:"Unrelated failed preset",data:{kind:"ur808-sound",data:makeSound("Analog Sun")}})');await until(()=>t.eval('syncIssues.size===1'),'rejected preset');await sharing(true);
 await check('an unrelated failed save does not prevent a confirmed sharing indicator',`(${buttonState}).shared&&S.outbox.some(x=>x.tag==='preset')`);
 await control({rejectTags:[]});await t.eval('retrySync()');await until(()=>t.eval('S.outbox.length===0'),'retry saved preset');await sharing(false);

 await control({offline:true,disconnect:true});await until(()=>t.eval('!S.link'),'offline studio');const offlineCount=(await snapshot()).pokes.filter(x=>x.publish).length;
 await t.click(share);await check('offline sharing offers Reconnect and keeps the song private',`!(${buttonState}).shared&&$('libraryNoticeAction').textContent==='RECONNECT'`);
 assert.equal((await snapshot()).pokes.filter(x=>x.publish).length,offlineCount);
 await control({offline:false});await t.eval('ship.connect()');await until(()=>t.eval('S.link&&!LIB.refreshing'),'reconnect');

 await control({dropPublishFacts:true,stateStatus:503});await t.click(share);await settled();
 await check('an unavailable confirmation does not claim that sharing succeeded',`!(${buttonState}).shared&&$('libraryNotice').dataset.kind==='error'`);
 await control({stateStatus:200,snapshot:true});await until(()=>t.eval('S.songs.find(s=>s.id==="sharing-test").published'),'later authoritative status');
 await check('a later confirmed status still restores the shared indicator',`(${buttonState}).text==='SHARED'`);
 await sharing(false);await control({dropPublishFacts:false,songs:[]});await t.click(share);await settled();
 await check('a missing ship song cannot become a falsely shared button',`!(${buttonState}).shared&&$('libraryNotice').dataset.kind==='error'&&!${cached}.published`);
 await check('all sharing workflows finish without browser errors','sharingErrors.length===0');
 console.log('PASS '+checks.length+' sharing status checks');
}catch(e){if(t)try{console.log('Sharing diagnostics',await t.eval('({songs:S.songs.map(s=>({id:s.id,published:s.published})),pending:[...LIB.publishing],notice:LIB.notice?.message,errors:sharingErrors})'));await t.shot('failure')}catch{}throw e}
finally{fs.writeFileSync(out+'results.json',JSON.stringify(checks,null,2)+'\n');t?.ws.close();chrome?.kill('SIGTERM')}
