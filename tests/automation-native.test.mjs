import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url).pathname,out=root+'tests/artifacts-automation/',vere=(process.env.UR808_VERE || 'vere');fs.mkdirSync(out,{recursive:true});
const ctx=vm.createContext({});for(const n of ['model','session','design','project'])vm.runInContext(fs.readFileSync(root+'ui/'+n+'.js','utf8'),ctx);const m=ctx.U808,copy=x=>JSON.parse(JSON.stringify(x));
const p=copy(m.newProject('Drawn dynamics')),q=p.sequences[0],t=q.tracks[0]=copy(m.makeTrack('Held phrase',1));t.events=[{id:'held',inst:1,pad:0,note:48,tick:0,len:7680,velocity:90}];t.volume=[{tick:0,value:0},{tick:1920,value:1000},{tick:7680,value:300},{tick:15360,value:800}];p.sequences.push(copy(m.copySequence(q,'Second')));p.arrangement=[{id:'first',seq:q.id,repeats:2},{id:'next',seq:p.sequences[1].id,repeats:1}];
function compose(file){const p=spawnSync(process.execPath,[root+'tests/compose.mjs',root+'desk',file,'--wrap','none'],{encoding:'utf8',maxBuffer:2e6});assert.equal(p.status,0,p.stderr);return p.stdout}
function json(value){return `(need (de:json:html '${JSON.stringify(value).replaceAll('\\','\\\\').replaceAll("'","\\'")}'))`}
let count=0;function run(name,source){fs.writeFileSync(out+name+'.hoon',source);const result=spawnSync(vere,['eval'],{input:source,encoding:'utf8',timeout:60000,maxBuffer:2e6});const output=result.stdout+result.stderr;fs.writeFileSync(out+name+'.log',output);assert.ok(output.includes('%passed'),output);count++;console.log('PASS '+name)}
const invalid=[null,{},[{tick:-1,value:0}],[{tick:15361,value:0}],[{tick:0,value:1001}],[{tick:0,value:-1}],[{tick:'0',value:0}],[{tick:0,value:'5'}],[{tick:0.5,value:0}],[{tick:0,value:1.5}],[{tick:0,value:0,extra:0}],[{tick:1,value:0},{tick:0,value:0}],[{tick:0,value:0},{tick:0,value:0}],Array.from({length:1025},(_,tick)=>({tick,value:0}))].map(volume=>{const bad=copy(p);bad.sequences[0].tracks[0].volume=volume;return bad});
run('native-volume-validation',`=/  ud\n${compose('lib/ur808-data.hoon')}\n=/  data  ${json(p)}\n?>  =(data (session-check:ud data))\n`+invalid.map((p,n)=>`=/  bad-${n}  ${json(p)}\n?>  ?=(~ (mole |.((session-check:ud bad-${n}))))\n`).join('')+'%passed\n');
const native=fs.readFileSync(root+'tests/native-agent.hoon','utf8').replace("=/  pads  (field (field s 'data') 'pads')","=/  instruments  (field (field s 'data') 'instruments')\n?>  ?=(%a -.instruments)\n?>  ?=(^ p.instruments)\n=/  pads  (field i.p.instruments 'pads')");
const agent=compose('app/ur808.hoon');run('native-volume-persistence',`=/  agn\n${agent}\n=/  data  ${json(p)}\n`+native);
const pair=agent.replace(/\+\+  pals\n[\s\S]*?(?=\+\+  allowed)/,`++  pals\n  |=  =bowl:gall\n  ^-  (set @p)\n  ?:  =(now.bowl ~2026.11.30)  ~\n  (silt ~[?:(=(our.bowl ~nec) ~zod ~nec)])\n`);
run('native-volume-pal-sharing',`=/  agn\n${pair}\n=/  data  ${json(p)}\n`+fs.readFileSync(root+'tests/pal-catalog-recovery.hoon','utf8'));
console.log('PASS '+count+' native volume validation, persistence and sharing checks');
