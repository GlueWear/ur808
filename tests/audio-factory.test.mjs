import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {Tab} from './cdp.mjs';
const root=new URL('../',import.meta.url),out=new URL('./artifacts-factory/',import.meta.url).pathname,port=9273;
fs.mkdirSync(out,{recursive:true});let chrome,t;
try{
 chrome=spawn((process.env.UR808_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),['--headless=new','--mute-audio','--disable-gpu','--no-first-run','--remote-debugging-port='+port,'--user-data-dir=/private/tmp/ur808-factory-audio-'+Date.now(),'about:blank'],{stdio:'ignore'});
 for(let n=0;n<120;n++){try{if((await fetch('http://127.0.0.1:'+port+'/json/version')).ok)break}catch{}await wait(70)}
 const tab=await(await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'})).json();t=new Tab(tab.webSocketDebuggerUrl,out);
 const source=['model','session','design','project','factory','factory-design','audio','synthesis','clock'].map(n=>fs.readFileSync(new URL('ui/'+n+'.js',root),'utf8')).join('\n');
 await t.eval(source+`\nObject.assign(U808,{
  async renderFactory(sound,pad=0){const rate=24000,patch=sound.pads[pad].patch||sound.patch,d=patch.design,drum=drumEngine(patch),gate=drum?Math.max(.04,(d.amp.attack+d.amp.decay)/1000):Math.max(.8,d.amp.attack/1000+.6),seconds=gate+Math.max(d.amp.release,d.filter.release)/1000+.3,c=new OfflineAudioContext(2,Math.ceil(rate*seconds),rate),e=new SoundEngine(c),p=newProject();e.getSession=()=>p;e.buildMaster();e.setVolume(760);e.playPad(sound,0,pad,.01,.85,gate);const b=await c.startRendering(),a=b.getChannelData(0);let sum=0,peak=0,finite=true,first=-1;for(let ch=0;ch<2;ch++)for(const [n,v]of b.getChannelData(ch).entries()){finite&&=Number.isFinite(v);peak=Math.max(peak,Math.abs(v));sum+=v*v;if(ch===0&&first<0&&Math.abs(v)>.00001)first=n}e.stop();return{finite,peak,rms:Math.sqrt(sum/(a.length*2)),first,signature:Array.from({length:192},(_,n)=>a[Math.round(rate*.015)+n*Math.max(1,Math.floor(rate*Math.min(gate,.65)/192))]||0)}}
 });true;`);
 const reports=[],total=await t.eval('U808.FACTORY_SOUNDS.length');
 for(let start=0;start<total;start+=48){const batch=await t.eval(`(async()=>{const out=[];for(const p of U808.FACTORY_SOUNDS.slice(${start},${start+48})){const r=await U808.renderFactory(U808.makeSound(p.id));out.push({id:p.id,name:p.name,...r,passed:r.finite&&r.peak>.0005&&r.peak<=1&&r.rms>.00005})}return out})()`);reports.push(...batch);console.log('Rendered factory patches '+Math.min(start+48,total)+' / '+total)}
 for(const id of await t.eval('U808.FACTORY_KITS.map(k=>k.id)')){const batch=await t.eval(`(async()=>{const out=[],i=U808.makeSound(${JSON.stringify(id)});for(let pad=0;pad<64;pad++){const r=await U808.renderFactory(i,pad);out.push({id:${JSON.stringify(id)}+':'+pad,name:i.pads[pad].patch.name,...r,passed:r.finite&&r.peak>.0005&&r.peak<=1&&r.rms>.00005})}return out})()`);reports.push(...batch);console.log('Rendered all 64 pads: '+id)}
 const distinct=[];for(const [family,entry]of Object.entries(Object.groupBy(reports.filter(p=>p.id.startsWith('program-')),p=>p.id.split('-')[1]))){const group=entry;for(let n=1;n<group.length;n++){const distance=group[n].signature.reduce((v,x,k)=>v+Math.abs(x-group[0].signature[k]),0)/group[n].signature.length;distinct.push({name:group[n].name+' changes audible waveform',distance,passed:distance>.0001})}}
 fs.writeFileSync(out+'audio-factory-results.json',JSON.stringify({renders:reports.map(({signature,...p})=>p),designs:distinct},null,2)+'\n');
 for(const r of [...reports,...distinct])assert.ok(r.passed,JSON.stringify(r));
 console.log('PASS '+reports.length+' factory audio renders and '+distinct.length+' sound-design comparisons');
}finally{t?.ws.close();chrome?.kill('SIGTERM')}
