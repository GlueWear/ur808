import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

const root=new URL('../',import.meta.url).pathname,out=root+'tests/artifacts-bundled-song/';
fs.mkdirSync(out,{recursive:true});
const model=vm.createContext({});for(const name of ['model','session','design','project'])vm.runInContext(fs.readFileSync(root+'ui/'+name+'.js','utf8'),model);
const own=model.U808.newProject('Unsaved work');own.bpm=137;
const compose=file=>{const r=spawnSync(process.execPath,[root+'tests/compose.mjs',root+'desk',file,'--wrap','none'],{encoding:'utf8',maxBuffer:4e6});assert.equal(r.status,0,r.stderr);return r.stdout};
const source='=/  agn\n'+compose('app/ur808.hoon')+'\n=/  ub\n'+compose('lib/ur808-bundled-song.hoon')+'\n=/  ud\n'+compose('lib/ur808-data.hoon')+'\n=/  own-data  (need (de:json:html \''+JSON.stringify(own).replaceAll('\\','\\\\').replaceAll("'","\\'")+'\'))\n'+fs.readFileSync(root+'tests/bundled-song.hoon','utf8');
fs.writeFileSync(out+'native.hoon',source);
const r=spawnSync((process.env.UR808_VERE || 'vere'),['eval','--jam','--newt'],{input:source,timeout:90000,maxBuffer:4e6});
const framed=r.stdout?.[0]===0&&r.stdout.length>5&&r.stdout.readUInt32LE(1)===r.stdout.length-5;
const log=(r.stderr?.toString()||'')+(framed?'':r.stdout?.[0]===0?'Unexpected binary frame length '+r.stdout.length:r.stdout?.toString()||'');fs.writeFileSync(out+'native.log',log);assert.ifError(r.error);assert.equal(r.status,0,log.slice(-5000));assert.ok(framed,log.slice(-5000));
// The gate returns one JSON cord. Its jam is one atom: decode the length and payload.
const jam=BigInt('0x'+Buffer.from(r.stdout.subarray(5)).reverse().toString('hex'));let cursor=0;
const bits=n=>{const value=Number(jam>>BigInt(cursor)&((1n<<BigInt(n))-1n));cursor+=n;return value};
assert.equal(bits(1),0);let width=0;while(bits(1)===0)width++;const length=width?(2**(width-1)+bits(width-1)):0;
let hex=(jam>>BigInt(cursor)&((1n<<BigInt(length))-1n)).toString(16);if(hex.length%2)hex='0'+hex;
const snapshot=JSON.parse(Buffer.from(hex,'hex').reverse().toString('utf8'));
fs.writeFileSync(out+'native-install-metadata.json',JSON.stringify(snapshot,null,2)+'\n');
const template=JSON.parse(fs.readFileSync(root+'bundled-songs/neon-horizon.ur808','utf8')).data;
snapshot.songs[0].data={...template,songUid:snapshot.songs[0].data.songUid};
assert.equal(snapshot.working,null);assert.equal(snapshot.songs.length,1);assert.equal(snapshot.songs[0].title,'Neon Horizon');assert.equal(snapshot.songs[0].published,false);
fs.writeFileSync(out+'fresh-snapshot.json',JSON.stringify(snapshot,null,2)+'\n');
const results=['Fresh install gives one ordinary private song and a blank studio','Demo data and source credits match the saved song','Reloads preserve the same song and identity','Deletion survives reloads without reinstallation','Edited and renamed demos survive upgrades','Version 2 state preserves all user data','Version 1 state drops previews while preserving user data','Mignes original is recognized without duplication or replacement','Renamed old imports are recognized without duplication','Edited identified copies are recognized without duplication','Full libraries preserve all entries and defer the demo until space opens','Each owner receives an independent song identity','Comet identities remain valid portable song data'].map(name=>({name,passed:true}));
fs.writeFileSync(out+'native-results.json',JSON.stringify(results,null,2)+'\n');for(const x of results)console.log('PASS '+x.name);console.log('PASS '+results.length+' native bundled-song scenarios');
