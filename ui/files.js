// A ur-808 file carries synthesis and musical data only, never rendered audio.
const UR808_FILE_LIMIT=2097152;
function fileName(name){return(String(name||'Untitled').normalize('NFKC').replace(/[\x00-\x1f<>:"/\\|?*]/g,'-').replace(/^[. ]+|[. ]+$/g,'').slice(0,80)||'Untitled')+'.ur808'}
function makeShareFile(kind,data){
 if(!['song','instrument'].includes(kind))throw Error('Unsupported file type.');
 const normalized=kind==='song'?normalizeProject(data):soundFrom(data),name=kind==='song'?normalized.title:normalized.name;
 const text=JSON.stringify({format:'ur-808',version:1,kind,name,data:normalized});
 if(new TextEncoder().encode(text).length>UR808_FILE_LIMIT)throw Error('This file exceeds the 2 MiB limit.');
 return{text,name:fileName(name),kind,data:normalized};
}
function checkFileData(raw,normalized,path='data'){
 if(raw===null||typeof raw!=='object'){if(typeof raw!==typeof normalized||raw!==normalized)throw Error('Invalid value at '+path+'.');return}
 if(!normalized||typeof normalized!=='object'||Array.isArray(raw)!==Array.isArray(normalized))throw Error('Invalid '+path+'.');
 if(Array.isArray(raw)){if(raw.length!==normalized.length)throw Error('Invalid '+path+'.');raw.forEach((v,n)=>checkFileData(v,normalized[n],path+'.'+n));return}
 for(const key of Object.keys(raw)){if(!Object.hasOwn(normalized,key))throw Error('Unsupported field at '+path+'.'+key+'.');if(path==='data'&&key==='v'&&raw.v===3&&normalized.v===4)continue;checkFileData(raw[key],normalized[key],path+'.'+key)}
}
function parseShareFile(text){
 if(typeof text!=='string'||new TextEncoder().encode(text).length>UR808_FILE_LIMIT)throw Error('Choose a ur-808 file under 2 MiB.');
 let file;try{file=JSON.parse(text)}catch{throw Error('This is not a valid ur-808 file.')}
 if(!designObject(file,['format','version','kind','name','data'])||file.format!=='ur-808'||file.version!==1||!['song','instrument'].includes(file.kind)||typeof file.name!=='string')throw Error('This file type or version is not supported.');
 // Normalizers copy only the supported data. All designs and references are
 // checked before presenting an import, without mutating the working song.
 if(file.kind==='song'&&![3,4].includes(file.data?.v))throw Error('Unsupported song version.');const ready=makeShareFile(file.kind,file.data);checkFileData(file.data,ready.data);return ready;
}
function downloadShareFile(kind,data){
 try{const file=makeShareFile(kind,data),url=URL.createObjectURL(new Blob([file.text],{type:'application/json'})),link=el('a');link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);toast(file.name+' exported.');return file}catch(e){toast(e.message,'error');return null}
}
function importShareText(text,expected=null){
 let file;try{file=parseShareFile(text)}catch(e){toast(e.message,'error');return false}
 if(expected&&file.kind!==expected){toast('This is '+(file.kind==='song'?'a song':'an instrument')+' file. Use Import '+(file.kind==='song'?'Song in My songs':'Instrument in My sounds')+'.','error');return false}
 if(file.kind==='instrument'){
  if(S.presets.length>=256){toast('Your sound library holds 256 items.');return false}
  S.interacted=true;const saved=savePreset({name:file.data.name,folder:'',data:{kind:'ur808-sound',data:file.data}});if(saved){LIB.justImported=S.presets.at(-1).id;LIB.soundSearch='';openLibrary('sounds');$('libraryBody').scrollTop=0;toast(file.data.name+' imported to My sounds.','success')}return saved;
 }
 const song=storeLibrarySong(file.data);if(!song)return false;LIB.search='';LIB.sort='recent';openLibrary('songs');$('libraryBody').scrollTop=0;toast(song.title+' imported to saved songs.','success',{label:'LOAD SONG',run:()=>loadSong(S.songs.find(s=>s.id===song.id)||song)});return true;
}
let readingShareFile=false,shareFileKind=null;
async function importShareFile(file,expected=null){
 if(readingShareFile||!file)return;readingShareFile=true;
 try{if(file.size>UR808_FILE_LIMIT)throw Error('Choose a ur-808 file under 2 MiB.');importShareText(await file.text(),expected)}catch(e){toast(e.message,'error')}finally{readingShareFile=false}
}
const shareFileInput=el('input');shareFileInput.type='file';shareFileInput.accept='.ur808,application/json';shareFileInput.hidden=true;shareFileInput.id='shareFileInput';shareFileInput.onchange=()=>{const file=shareFileInput.files[0],expected=shareFileKind;shareFileInput.value='';shareFileKind=null;importShareFile(file,expected)};document.body.append(shareFileInput);
function chooseShareFile(kind){shareFileKind=kind;shareFileInput.click()}
$('libraryDialog').addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
$('libraryDialog').addEventListener('drop',e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();if(e.dataTransfer.files.length!==1){toast('Import one ur-808 file at a time.');return}importShareFile(e.dataTransfer.files[0])});
Object.assign(U808,{makeShareFile,parseShareFile});
