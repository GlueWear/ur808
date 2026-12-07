import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url).pathname,V=process.env.UR808_VERE||'vere',c=vm.createContext({});
for(const name of ['model','session','design','project'])vm.runInContext(fs.readFileSync(root+'ui/'+name+'.js','utf8'),c);
const p=JSON.parse(JSON.stringify(c.U808.newProject('Tempo and bend'))),t=p.sequences[0].tracks[0]=JSON.parse(JSON.stringify(c.U808.makeTrack('Lead',1)));
p.tempo=[{tick:0,value:120},{tick:3840,value:80}];t.bendRange=12;t.automation=[{v:1,target:'track',inst:null,pad:null,param:'pitchBend',base:8192,points:[{tick:0,value:0},{tick:960,value:16383},{tick:7680,value:8192}]}];
const compose=file=>{const r=spawnSync(process.execPath,[root+'tests/compose.mjs',root+'desk',file,'--wrap','none'],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);return r.stdout};
function run(name,source){fs.writeFileSync(root+'tests/'+name+'-eval.hoon',source);const r=spawnSync(V,['eval'],{input:source,encoding:'utf8',timeout:60000,maxBuffer:3e6});assert.ok((r.stdout+r.stderr).includes('%passed'),name+'\n'+r.stdout+r.stderr);console.log('PASS '+name)}
const invalid=[];for(const edit of [p=>p.tempo[0].value=221,p=>p.tempo[0].tick=-1,p=>p.tempo.reverse(),p=>p.tempo[0].value=39,p=>p.sequences[0].tracks[0].bendRange=25,p=>p.sequences[0].tracks[0].automation[0].base=16384,p=>p.sequences[0].tracks[0].automation[0].points[0].value=16384,p=>{const a=p.sequences[0].tracks[0].automation[0];a.target='instrument';a.inst=1}]){const bad=structuredClone(p);edit(bad);invalid.push(bad)}
run('tempo-bend-validation',`=/  ud\n${compose('lib/ur808-data.hoon')}\n=/  j  (need (de:json:html '${JSON.stringify(p)}'))\n?>  =(j (session-check:ud j))\n`+invalid.map((bad,n)=>`=/  bad-${n}  (need (de:json:html '${JSON.stringify(bad)}'))\n?>  ?=(~ (mole |.((session-check:ud bad-${n}))))\n`).join('')+'%passed\n');
const native=fs.readFileSync(root+'tests/native-agent.hoon','utf8').replace("=/  pads  (field (field s 'data') 'pads')","=/  instruments  (field (field s 'data') 'instruments')\n?>  ?=(%a -.instruments)\n?>  ?=(^ p.instruments)\n=/  pads  (field i.p.instruments 'pads')");
run('tempo-bend-persistence',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${JSON.stringify(p)}'))\n${native}`);
