// Reproduce the Clay import path that failed on |commit, using the real assets.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

const root=path.resolve(import.meta.dirname,'..');
const desk=path.join(root,'desk');
const read=file=>fs.readFileSync(file,'utf8');
const files=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
  const file=path.join(directory,entry.name);
  return entry.isDirectory()?files(file):entry.name==='.DS_Store'?[]:[file];
});
for(const file of files(desk)){
  const mark=path.extname(file).slice(1);
  assert.ok(mark&&fs.existsSync(path.join(desk,'mar',mark+'.hoon')),
    `Missing desk-local %${mark} mark for ${path.relative(desk,file)}`);
}
console.log('PASS every staged file extension has a desk-local mark');

const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'ur808-missing-mark-'));
try{
  fs.mkdirSync(path.join(fixture,'scripts'));
  fs.copyFileSync(path.join(root,'scripts/build.mjs'),path.join(fixture,'scripts/build.mjs'));
  const rejected=spawnSync(process.execPath,[path.join(fixture,'scripts/build.mjs')],{encoding:'utf8'});
  assert.notEqual(rejected.status,0);
  assert.match(rejected.stderr,/Missing desk\/mar\/js\.hoon/);
}finally{fs.rmSync(fixture,{recursive:true,force:true})}
console.log('PASS build rejects a missing JavaScript mark before generating assets');

const mark=read(path.join(desk,'mar/js.hoon'));
assert.match(mark,/^\/\?\s+310\s*$/m);
// /? is the Ford Kelvin declaration; vere eval compiles the mark expression.
let source='=/  js-mark\n'+mark.replace(/^\/\?.*\n/gm,'')+'\n';
const routes=[...read(path.join(desk,'lib/ur808-assets.hoon')).matchAll(
  /\?:  =\(url '([^']+)'\)\n  \[~ \[(\/[^ ]+) '([^']+)'\]\]/g
)];
assert.equal(routes.length,11,'The seven immutable v1 assets and four hosted v2 Synth-101 routes must be tested');
assert.equal(routes.filter(r=>r[1].includes('/wam/v1/')).length,7);
for(const [index,[,url,clay,mime]] of routes.entries()){
  const relative=clay.slice(1).replace(/\/js$/,'.js');
  const bytes=fs.readFileSync(path.join(desk,relative));
  const [,version,relativeAsset]=url.match(/\/wam\/(v[12])\/(.+)$/);
  const vendor=version==='v2'&&relativeAsset==='synth101/EnvelopeGeneratorProcessor.js'?path.join(root,'ui/wam-adapters/synth101-envelope.js'):path.join(root,'ui/wam-vendor',relativeAsset);
  assert.deepEqual(bytes,fs.readFileSync(vendor),url+' must preserve its declared source bytes');
  const hex=Buffer.from(bytes).reverse().toString('hex').replace(/^0+/,'')||'0';
  const first=hex.length%4||4;
  const atom='0x'+hex.slice(0,first)+(first<hex.length?'.'+hex.slice(first).match(/.{4}/g).join('.'):'');
  const length=String(bytes.length).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  source+=`=/  bytes-${index}  ${atom}\n`+
    `=/  incoming-${index}  [/${mime} [${length} bytes-${index}]]\n`+
    `=/  asset-${index}  (mime:grab:js-mark incoming-${index})\n`+
    `?>  =(bytes-${index} asset-${index})\n`+
    `=/  loaded-${index}  ~(. js-mark asset-${index})\n`+
    `?>  =([/application/javascript ${length} bytes-${index}] mime:grow:loaded-${index})\n`;
}
source+='%passed\n';
const vere=(process.env.UR808_VERE || 'vere');
const result=spawnSync(vere,['eval'],{input:source,encoding:'utf8',timeout:180000,maxBuffer:2e6});
const output=(result.stdout||'')+(result.stderr||'');
const artifacts=path.join(root,'tests/artifacts-wam');
fs.mkdirSync(artifacts,{recursive:true});
fs.writeFileSync(path.join(artifacts,'js-mark-conversion.log'),output);
assert.ifError(result.error);
assert.equal(result.status,0,output);
assert.ok(output.includes('%passed'),output);
console.log('PASS native %mime → %js → %mime preserves all eleven original and adapted asset routes byte for byte');
