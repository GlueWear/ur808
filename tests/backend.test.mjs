import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const root=new URL('../',import.meta.url).pathname,V=(process.env.UR808_VERE || 'vere');
const scope={};vm.createContext(scope);vm.runInContext(fs.readFileSync(root+'ui/model.js','utf8'),scope);const fixture=JSON.stringify(scope.U808.makeLegacySession('hybrid',true));
function compose(file){const p=spawnSync(process.execPath,[root+'tests/compose.mjs',root+'desk',file,'--wrap','none'],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout}
function run(name,src){if(process.argv.includes('--pals-only')&&!name.startsWith('pal-'))return;fs.writeFileSync(root+'tests/'+name+'-eval.hoon',src);const p=spawnSync(V,['eval'],{input:src,encoding:'utf8',timeout:60000,maxBuffer:2e6});const output=(p.stdout+p.stderr).replace(/\x1b\[[0-9;]*m/g,'');assert.ok(output.includes('%passed'),name+'\n'+output);console.log('PASS '+name)}
run('json-validation',`=/  ud\n${compose('lib/ur808-data.hoon')}\n=/  j  (need (de:json:html '${fixture}'))\n?>  =(j (session-check:ud j))\n?>  ?=(%o -.j)\n=/  pads  (arr:ud (field:ud j 'pads') 16 16)\n?>  ?=(^ pads)\n=/  p  (field:ud i.pads 'patch')\n?>  =(p (patch-check:ud p))\n?>  ?=(%o -.p)\n=/  bad  j(p (~(put by p.j) 'bpm' (numb:enjs:format 999)))\n?>  ?=(~ (mole |.((session-check:ud bad))))\n=/  bad  j(p (~(put by p.j) 'audio' s+'no audio payloads'))\n?>  ?=(~ (mole |.((session-check:ud bad))))\n=/  bad  p(p (~(put by p.p) 'engine' s+'sample'))\n?>  ?=(~ (mole |.((patch-check:ud bad))))\n=/  bad  j(p (~(put by p.j) 'patterns' a+~))\n?>  ?=(~ (mole |.((session-check:ud bad))))\n=/  contacts  (need (de:json:html '{"contacts":[{"ship":"~nec","palStatus":"mutual","isBlocked":false},{"ship":"~bud","palStatus":"requested","isBlocked":false},{"ship":"~wes","palStatus":"mutual","isBlocked":true}]}'))\n?>  =((silt ~[~nec]) (pal-list:ud contacts))\n%passed\n`);
run('action-mark',`=/  mark\n${compose('mar/ur808-action.hoon')}\n=/  j  (need (de:json:html '{"save":{"id":"song-1","data":${fixture}}}'))\n=/  a  (json:grab:mark j)\n?>  ?=([%save *] a)\n?>  =('song-1' id.a)\n=/  bad  (need (de:json:html '{"save":{"id":"x","data":{}},"delete":{"id":"x"}}'))\n?>  ?=(~ (mole |.((json:grab:mark bad))))\n=/  bad  (need (de:json:html '{"listen":{"host":"invalid","id":"song-1"}}'))\n?>  ?=(~ (mole |.((json:grab:mark bad))))\n%passed\n`);
vm.runInContext(fs.readFileSync(root+'ui/session.js','utf8'),scope);
const v2=JSON.stringify(scope.U808.makeSession('hybrid',true));
const data=`=/  data  (need (de:json:html '${fixture}'))\n`;
run('native-agent',`=/  agn\n${compose('app/ur808.hoon')}\n`+data+fs.readFileSync(root+'tests/native-agent.hoon','utf8'));
// Only the Noltbook scry dependency is replaced here. Production access rules,
// cards, JSON validation, on-agent handlers and Gall state are unchanged.
const palAgent=compose('app/ur808.hoon').replace(/\+\+  pals\n[\s\S]*?(?=\+\+  allowed)/,`++  pals\n  |=  =bowl:gall\n  ^-  (set @p)\n  ?:  =(now.bowl ~2026.11.30)  ~\n  (silt ~[~nec])\n`);
run('pal-protocol',`=/  agn\n${palAgent}\n`+`=/  data  (need (de:json:html '${v2}'))\n`+fs.readFileSync(root+'tests/pal-protocol.hoon','utf8'));
run('pal-preview-state-migration',`=/  agn\n${palAgent}\n=/  data  (need (de:json:html '${v2}'))\n`+fs.readFileSync(root+'tests/pal-preview-state.hoon','utf8'));
// Route real catalog/song facts between two agent instances. Only their local
// Noltbook contact lookup is substituted; subscription recovery is production code.
const pairAgent=palAgent.replace('(silt ~[~nec])','(silt ~[?:(=(our.bowl ~nec) ~zod ~nec)])');
run('pal-catalog-recovery',`=/  agn\n${pairAgent}\n=/  data  (need (de:json:html '${v2}'))\n`+fs.readFileSync(root+'tests/pal-catalog-recovery.hoon','utf8'));

const v2Native=fs.readFileSync(root+'tests/native-agent.hoon','utf8').replace("=/  pads  (field (field s 'data') 'pads')","=/  instruments  (field (field s 'data') 'instruments')\n?>  ?=(%a -.instruments)\n?>  ?=(^ p.instruments)\n=/  pads  (field i.p.instruments 'pads')");
run('native-agent-v2',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${v2}'))\n`+v2Native);

const inst=scope.U808.makeInstrument('808 Circuit');const template=JSON.stringify({kind:'ur808-instrument',data:inst});
run('v2-data-and-instrument-presets',`=/  ud\n${compose('lib/ur808-data.hoon')}\n=/  data  (need (de:json:html '${v2}'))\n=/  template  (need (de:json:html '${template}'))\n`+fs.readFileSync(root+'tests/data-v2.hoon','utf8'));

vm.runInContext(fs.readFileSync(root+'ui/design.js','utf8'),scope);
vm.runInContext(fs.readFileSync(root+'ui/project.js','utf8'),scope);
const project=JSON.parse(JSON.stringify(scope.U808.newProject()));project.sequences[0].tracks[0]=JSON.parse(JSON.stringify(scope.U808.makeTrack('Track 1',0)));project.sequences[0].tracks[0].events=[{id:'drum',inst:0,pad:0,note:48,tick:0,len:240,velocity:100},{id:'bass',inst:1,pad:0,note:36,tick:480,len:960,velocity:90}];project.sequences.push(JSON.parse(JSON.stringify(scope.U808.copySequence(project.sequences[0],'Seq 2'))));project.arrangement=[{id:'clip-1',seq:project.sequences[0].id,repeats:2},{id:'clip-2',seq:project.sequences[1].id,repeats:1}];
const v3=JSON.stringify(project),v3Sound=JSON.stringify({kind:'ur808-sound',data:project.instruments[0]}),v3Pad=JSON.stringify({kind:'ur808-pad',data:project.instruments[0].pads[0]});
const invalid=[];for(const mutate of [p=>p.arrangement[0].seq='missing',p=>p.sequences[0].tracks[0].events[0].inst=63,p=>p.sequences[0].tracks[0].events[0].tick=999999,p=>p.sequences.push(p.sequences[0]),p=>p.sequences[0].tracks[0].events.push(p.sequences[0].tracks[0].events[0]),p=>p.instruments[0].fx.driveType=99,p=>p.sequences[0].tracks.push(null)]){const p=structuredClone(project);mutate(p);invalid.push(p)}
run('v3-project-validation',`=/  ud\n${compose('lib/ur808-data.hoon')}\n=/  data  (need (de:json:html '${v3}'))\n?>  =(data (session-check:ud data))\n=/  sound  (need (de:json:html '${v3Sound}'))\n?>  =(sound (preset-check:ud sound))\n=/  pad  (need (de:json:html '${v3Pad}'))\n?>  =(pad (preset-check:ud pad))\n`+invalid.map((p,n)=>`=/  bad-${n}  (need (de:json:html '${JSON.stringify(p)}'))\n?>  ?=(~ (mole |.((session-check:ud bad-${n}))))\n`).join('')+'%passed\n');
run('native-agent-v3',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${v3}'))\n`+v2Native);
run('pal-protocol-v3',`=/  agn\n${palAgent}\n=/  data  (need (de:json:html '${v3}'))\n`+fs.readFileSync(root+'tests/pal-protocol.hoon','utf8'));

const folderPreset={kind:'ur808-folder',data:{name:'My experiments',parent:''}},monoSound=structuredClone(project.instruments[1]);monoSound.mode='mono';const folderSound={kind:'ur808-sound',data:monoSound,folder:'user-folder'},folderPad={kind:'ur808-pad',data:project.instruments[0].pads[0],folder:'user-folder'},legacySound=structuredClone(project.instruments[1]);delete legacySound.mode;
const invalidFocus=[{kind:'ur808-folder',data:{name:'',parent:''}},{kind:'ur808-folder',data:{name:'Bad parent',parent:'bad/parent'}},{...folderSound,folder:'bad/folder'},{...folderSound,data:{...monoSound,mode:'unknown'}}];
run('sound-folders-and-mono',`=/  ud\n${compose('lib/ur808-data.hoon')}\n`+[folderPreset,folderSound,folderPad].map((p,n)=>`=/  item-${n}  (need (de:json:html '${JSON.stringify(p)}'))\n?>  =(item-${n} (preset-check:ud item-${n}))\n`).join('')+`=/  old  (need (de:json:html '${JSON.stringify(legacySound)}'))\n?>  (sound-v3:ud old)\n`+invalidFocus.map((p,n)=>`=/  bad-${n}  (need (de:json:html '${JSON.stringify(p)}'))\n?>  ?=(~ (mole |.((preset-check:ud bad-${n}))))\n`).join('')+'%passed\n');
const withFolders=v2Native.replace('%passed',`=/  folder  (need (de:json:html '${JSON.stringify(folderPreset)}'))\n=/  sound  (need (de:json:html '${JSON.stringify(folderSound)}'))\n=/  saved  (on-poke:ag %ur808-action !>([%preset 'user-folder' folder]))\n=.  ag  ~(. +.saved b)\n=/  saved  (on-poke:ag %ur808-action !>([%preset 'mono-sound' sound]))\n=.  ag  ~(. +.saved b)\n=/  before  (read-state ag)\n=/  snap  on-save:ag\n=/  fresh  ~(. agn b)\n=/  loaded  (on-load:fresh snap)\n=/  restored  ~(. +.loaded b)\n?>  =(before (read-state restored))\n%passed`);
run('native-folder-and-mode-persistence',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${v3}'))\n`+withFolders);

const unassigned=structuredClone(project);unassigned.sequences[0].tracks[1]=JSON.parse(JSON.stringify(scope.U808.makeTrack('Unassigned',null)));
run('unassigned-track-persistence',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${JSON.stringify(unassigned)}'))\n`+v2Native);

vm.runInContext(fs.readFileSync(root+'ui/factory.js','utf8'),scope);vm.runInContext(fs.readFileSync(root+'ui/factory-design.js','utf8'),scope);
const factoryProject=structuredClone(project);factoryProject.instruments[0]=JSON.parse(JSON.stringify(scope.U808.makeSound('kit-orbital-foundry')));factoryProject.instruments[1]=JSON.parse(JSON.stringify(scope.U808.makeSound('program-1-0-7')));factoryProject.instruments[2]=JSON.parse(JSON.stringify(scope.U808.makeSound('Ivory Bloom')));factoryProject.instruments[3]=JSON.parse(JSON.stringify(scope.U808.makeSound('Glass Choir')));
run('factory-program-persistence',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${JSON.stringify(factoryProject)}'))\n`+v2Native);

// Version 4 adds an optional synthesis design without changing Gall state.
const designed=structuredClone(project),patch=designed.instruments[1].patch;patch.design=JSON.parse(JSON.stringify(scope.U808.legacyDesign(patch)));patch.design.amp={attack:120,decay:240,sustain:670,release:580};patch.design.filter={attack:30,decay:600,sustain:220,release:340};patch.design.oscillators[1]={wave:5,tune:31,detune:1350,level:720};patch.design.routes=[{source:'velocity',target:'cutoff',amount:1600},{source:'lfo',target:'pitch',amount:1030},{source:'amp',target:'mix',amount:1400},{source:'filter',target:'drive',amount:1150}];designed.instruments[0].pads[0].patch.design=structuredClone(patch.design);
const invalidDesign=[];for(const mutate of [d=>d.amp.attack=10001,d=>d.filter.sustain=-1,d=>d.oscillators[0].tune=49,d=>d.oscillators.pop(),d=>d.routes[0].source='audio',d=>d.routes[0].amount=2001,d=>d.routes.push(d.routes[0]),d=>d.extra='binary',d=>d.v=2]){const bad=structuredClone(designed);mutate(bad.instruments[1].patch.design);invalidDesign.push(bad)}
const legacy3=structuredClone(project);legacy3.v=3;const future=structuredClone(designed);future.v=5;
run('v4-design-validation',`=/  ud\n${compose('lib/ur808-data.hoon')}\n`+[designed,legacy3].map((p,n)=>`=/  valid-${n}  (need (de:json:html '${JSON.stringify(p)}'))\n?>  =(valid-${n} (session-check:ud valid-${n}))\n`).join('')+[...invalidDesign,future].map((p,n)=>`=/  bad-${n}  (need (de:json:html '${JSON.stringify(p)}'))\n?>  ?=(~ (mole |.((session-check:ud bad-${n}))))\n`).join('')+'%passed\n');
const designedSound={kind:'ur808-sound',data:designed.instruments[1]},designedPad={kind:'ur808-pad',data:designed.instruments[0].pads[0]};
const designNative=v2Native.replace('%passed',`=/  sound  (need (de:json:html '${JSON.stringify(designedSound)}'))\n=/  pad  (need (de:json:html '${JSON.stringify(designedPad)}'))\n=/  saved  (on-poke:ag %ur808-action !>([%preset 'design-sound' sound]))\n=.  ag  ~(. +.saved b)\n=/  saved  (on-poke:ag %ur808-action !>([%preset 'design-pad' pad]))\n=.  ag  ~(. +.saved b)\n=/  before  (read-state ag)\n=/  fresh  ~(. agn b)\n=/  loaded  (on-load:fresh on-save:ag)\n=/  restored  ~(. +.loaded b)\n?>  =(before (read-state restored))\n%passed`);
run('native-v4-design-persistence',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${JSON.stringify(designed)}'))\n`+designNative);

const credited=JSON.parse(JSON.stringify(scope.U808.downloadedProject(designed,{host:'~nec',id:'source-song',title:'Original'})));credited.bpm=93;scope.U808.creditProject(credited,'~zod');
const badCredits=[];for(const change of [p=>p.lineage=null,p=>p.lineage.source.host='not-a-ship',p=>p.lineage.source.id='../bad',p=>p.lineage.contributors=[],p=>p.lineage.contributors=['~nec','~nec'],p=>p.lineage.fingerprint='not-a-fingerprint',p=>p.lineage.audio='binary']){const p=structuredClone(credited);change(p);badCredits.push(p)}
const creditChecks=badCredits.map((p,n)=>`=/  bad-${n}  (need (de:json:html '${JSON.stringify(p)}'))\n?>  ?=(~ (mole |.((session-check:ud bad-${n}))))\n`).join('');
run('pal-credits-validation',`=/  ud\n${compose('lib/ur808-data.hoon')}\n=/  data  (need (de:json:html '${JSON.stringify(credited)}'))\n?>  =(data (session-check:ud data))\n${creditChecks}%passed\n`);
run('pal-credits-persistence',`=/  agn\n${compose('app/ur808.hoon')}\n=/  data  (need (de:json:html '${JSON.stringify(credited)}'))\n`+v2Native);
run('pal-credited-catalog',`=/  agn\n${pairAgent}\n=/  data  (need (de:json:html '${JSON.stringify(credited)}'))\n`+fs.readFileSync(root+'tests/pal-catalog-recovery.hoon','utf8'));
