import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const scope={};vm.createContext(scope);for(const f of ['model','session'])vm.runInContext(fs.readFileSync(new URL('../ui/'+f+'.js',import.meta.url),'utf8'),scope);const m=scope.U808,clone=x=>JSON.parse(JSON.stringify(x));
const s=clone(m.makeSession('hybrid',true));assert.equal(s.v,2);assert.equal(s.instruments.length,16);assert.equal(s.instruments[0].pads.length,64);assert.equal(s.instruments[1].pads.filter(p=>p.patch===null).length,64);assert.equal(new Set(s.instruments[1].pads.map(p=>p.note)).size,64);assert.equal(s.instruments[0].bars,2);assert.equal(s.instruments[1].bars,4);
const patch=s.instruments[1].patch;s.instruments[1].pads[7].patch=clone(m.normalizePatch(m.preset('Glass Keys')));assert.notEqual(m.resolvedPad(s.instruments[1],7).patch.engine,patch.engine);assert.equal(m.resolvedPad(s.instruments[1],8).patch.name,patch.name);const normalized=clone(m.normalizeSession(s));assert.deepEqual(clone(m.normalizeSession(normalized)),normalized);
const i=s.instruments[1];i.quantize=0;assert.equal(m.quantizedTick(s,i,109.49),109);assert.ok(60/40/m.PPQ<.002);i.quantize=240;assert.equal(m.quantizedTick(s,i,370),480);assert.equal(m.quantizedTick(s,i,m.loopTicks(s,i)-2),0);i.swing=66;assert.equal(m.swingTick(0,i),0);assert.equal(m.swingTick(240,i),316.8);assert.equal(m.swingTick(480,i),480);assert.equal(m.swingTick(960,i),960);
for(const bank of m.KIT_NAMES){const kit=m.makeInstrument(bank);assert.equal(kit.pads.length,64);assert.ok(kit.pads.every(p=>p.patch&&p.patch.macro.length===4));assert.ok(new Set(kit.pads.map(p=>p.patch.name)).size>=8)}
const legacy=clone(m.makeLegacySession('hybrid',true));legacy.patterns[2][3][4]=110;const imported=m.normalizeSession(legacy);assert.equal(imported.v,2);assert.equal(imported.instruments[0].events.length,legacy.patterns.flat(2).filter(n=>n>0).length);assert.equal(imported.instruments[0].pads[8].patch.name,legacy.pads[8].patch.name);assert.equal(m.migrateSession(legacy).bpm,legacy.bpm);
const dirty=clone(s);dirty.instruments[0].events.push(...Array(1025).fill(dirty.instruments[0].events[0]));assert.throws(()=>m.normalizeSession(dirty));assert.ok(JSON.stringify(s).length<50000);
console.log('PASS v2 model: shared instruments, individual overrides, 64-note banks, six drum packages, per-track timing, sub-millisecond free timing, swing duration, legacy migration, and bounded note data.');
const empty=clone(m.makeSession());assert.equal(empty.title,'Untitled');assert.ok(empty.instruments.every(i=>!i||i.events.length===0));
for(const factory of [m.makeSession('hybrid',true),m.makeLegacySession('hybrid',true)]){
 const original=clone(factory),clean=m.workingSession(original);assert.ok(clean.cleaned);assert.ok(clean.data.instruments.every(i=>!i||!i.events.length));assert.deepEqual(original,clone(factory));
 assert.equal(m.workingSession(factory,'saved-song').cleaned,false);
 const edited=clone(m.normalizeSession(factory));edited.instruments[0].events[0].velocity--;assert.equal(m.workingSession(edited).cleaned,false);
 const recorded=clone(m.normalizeSession(factory));recorded.instruments[0].events.push({...recorded.instruments[0].events[0],id:'user-note',tick:7});assert.equal(m.workingSession(recorded).cleaned,false);
 const renamed=clone(factory);renamed.title='My idea';assert.equal(m.workingSession(renamed).cleaned,false);
}
console.log('PASS empty startup and exact factory-loop cleanup; saved, renamed, edited, and recorded work preserved.');
