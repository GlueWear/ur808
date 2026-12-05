// The public OB-Xd example predates the current SDK state/parameter contract.
// Adapt this specific distribution without altering its downloads or accepting
// legacy WAM 1 demos. Its engine, skin and factory bank stay browser downloads.
const OBXD_COMPAT={url:'https://mainline.i3s.unice.fr/wam2/packages/obxd/index.js',hash:'26b9552f50edfc530ef5f812dfd2575e5af8cb6d400631de7aaf4ead33b8fa4c',id:'com.webaudiomodules.wam-examples.obxd'};
const obxdContexts=new WeakMap;
let obxdInstanceCount=0;
const obxdParameters='MIDILEARN VOLUME VOICE_COUNT TUNE OCTAVE BENDRANGE BENDOSC2 LEGATOMODE BENDLFORATE VFLTENV VAMPENV ASPLAYEDALLOCATION PORTAMENTO UNISON UDET OSC2_DET LFOFREQ LFOSINWAVE LFOSQUAREWAVE LFOSHWAVE LFO1AMT LFO2AMT LFOOSC1 LFOOSC2 LFOFILTER LFOPW1 LFOPW2 OSC2HS XMOD OSC1P OSC2P OSCQuantize OSC1Saw OSC1Pul OSC2Saw OSC2Pul PW BRIGHTNESS ENVPITCH OSC1MIX OSC2MIX NOISEMIX FLT_KF CUTOFF RESONANCE MULTIMODE FILTER_WARM BANDPASS FOURPOLE ENVELOPE_AMT LATK LDEC LSUS LREL FATK FDEC FSUS FREL ENVDER FILTERDER PORTADER PAN1 PAN2 PAN3 PAN4 PAN5 PAN6 PAN7 PAN8 UNLEARN'.split(' ');
function isObxdCompat(url,hash){return url===OBXD_COMPAT.url&&hash===OBXD_COMPAT.hash}
function obxdDescriptor(url,hash,descriptor){
 if(isObxdCompat(url,hash)&&descriptor.name==='OBXD'&&descriptor.version==='1.0.0'&&descriptor.apiVersion==='2.0.0'&&descriptor.isInstrument===true&&!descriptor.identifier)return{...descriptor,identifier:OBXD_COMPAT.id};
 return descriptor;
}
async function obxdFactory(url){
 const response=await fetch(new URL('presets/factory.fxb',url),{credentials:'omit',cache:'force-cache',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('OB-Xd could not load its factory preset (HTTP '+response.status+').');
 const bytes=await response.arrayBuffer();if(bytes.byteLength>1024*1024)throw Error('OB-Xd factory bank exceeds 1 MiB.');
 // The author's demo opens program 7 (Jump). FXB embeds XML with numeric
 // attributes, which DOMParser cannot read. Retain only its 70 numeric values.
 const program=[...new TextDecoder().decode(bytes).matchAll(/<program\b([^>]*?)\/>/g)][7];
 if(!program)throw Error('OB-Xd did not provide its factory preset.');
 const values=Object.fromEntries([...program[1].matchAll(/\b(\d+)\s*=\s*"([^"]*)"/g)].map(m=>[m[1],Number(m[2])]));
 return obxdParameters.map((label,index)=>{const id=String(index+1),defaultValue=values[id];if(!Number.isFinite(defaultValue)||defaultValue<0||defaultValue>1)throw Error('OB-Xd has an invalid factory parameter.');return{id,label,defaultValue}});
}
// Runs inside AudioWorkletGlobalScope, after the original processor registers
// and before any instances are created. No main-thread note/audio round trips.
function installObxdProcessor(moduleId,parameters){
 const scope=globalThis.webAudioModules.getModuleScope(moduleId),proto=scope.WasmProcessor.prototype,base=scope.WamProcessor.prototype;
 proto._generateWamParameterInfo=function(){return Object.fromEntries(parameters.map(p=>[p.id,new scope.WamParameterInfo(p.id,{label:p.label,minValue:0,maxValue:1,defaultValue:p.defaultValue})]))};
 proto._initialize=function(){base._initialize.call(this);for(const p of parameters)this.wam_onparam(this.inst,+p.id,p.defaultValue)};
 proto._getParameterValues=base._getParameterValues;
 proto._getState=base._getState;
 proto._setState=base._setState;
 proto._setParameterValue=function(update,interpolate){
  const p=this._parameterState[update.id];if(!p||!Number.isFinite(update.value))return;
  const value=Math.max(0,Math.min(1,update.value));base._setParameterValue.call(this,{...update,value},interpolate);
  this.wam_onparam(this.inst,+update.id,p.value);
 };
 proto._onTransport=function(){};
 proto.process=function(inputs,outputs,parameters){
  if(this._destroyed)return false;if(!this._initialized)return true;
  if(this._eventSabReady)this.scheduleEvents(...this._eventReader.read());
  // This legacy DSP renders fixed 128-frame blocks. Render once per quantum,
  // rather than overwriting a full block for each SDK event slice. MIDI lands
  // within one quantum (2.7 ms at 48 kHz) of its requested audio-clock time.
  for(const slice of this._getProcessingSlices())for(const event of slice.events)this._processEvent(event);
  this._interpolateParameterValues(0,128);this._process(0,128,inputs,outputs,parameters);return true;
 };
 proto.initIO=function(options){
  this.numInputs=options.numberOfInputs;this.numOutputs=options.numberOfOutputs;this.numInChannels=options.inputChannelCount;this.numOutChannels=options.outputChannelCount;
  this.audiobufs=[[],[]];this.obxdAllocations=[];
  const alloc=bytes=>{const ptr=this.WAM._malloc(bytes);if(!ptr)throw Error('OB-Xd audio memory allocation failed.');this.obxdAllocations.push(ptr);return ptr};
  const inputs=this.numInChannels.reduce((n,c)=>n+c,0),outputs=this.numOutChannels.reduce((n,c)=>n+c,0),ibufs=inputs?alloc(inputs*4):0,obufs=outputs?alloc(outputs*4):0;
  this.audiobus=alloc(8);this.WAM.setValue(this.audiobus,ibufs,'i32');this.WAM.setValue(this.audiobus+4,obufs,'i32');
  for(const [side,count,ptr]of [[0,inputs,ibufs],[1,outputs,obufs]])for(let n=0;n<count;n++){const buf=alloc(this.bufsize*4);this.WAM.setValue(ptr+n*4,buf,'i32');this.audiobufs[side].push(buf/4)}
 };
 proto.destroy=function(){if(this._destroyed)return;try{this.wam_terminate(this.inst)}finally{for(const ptr of this.obxdAllocations||[])this.WAM._free(ptr);this.obxdAllocations=[];base.destroy.call(this)}};
}
async function compatibleObxdModule(ref,Module){
 if(!isObxdCompat(ref.url,ref.hash)||ref.id!==OBXD_COMPAT.id)return Module;
 const {OBXDNode}=await import(new URL('obxd-node.js',ref.url).href),nodeBase=Object.getPrototypeOf(OBXDNode.prototype);
 return class extends Module{
  constructor(...args){super(...args);this.descriptor.identifier=OBXD_COMPAT.id;this.obxdInstanceId=this.moduleId+':ur808:'+(++obxdInstanceCount)}
  get instanceId(){return this.obxdInstanceId}
  async createAudioNode(){
   let registration=obxdContexts.get(this.audioContext);
   if(!registration){
    // Cache registration (not a node) so every track/monitor gets independent
    // native voices and parameter state without re-registering a processor.
    registration=(async()=>{const parameters=await obxdFactory(ref.url),template=await OBXDNode.addModules(this.audioContext,this.moduleId);
     const blob=URL.createObjectURL(new Blob(['('+installObxdProcessor.toString()+')('+JSON.stringify(this.moduleId)+','+JSON.stringify(parameters)+');'],{type:'application/javascript'}));
     try{await this.audioContext.audioWorklet.addModule(blob)}finally{URL.revokeObjectURL(blob)}return template;
    })();obxdContexts.set(this.audioContext,registration);
    registration.catch(()=>{if(obxdContexts.get(this.audioContext)===registration)obxdContexts.delete(this.audioContext)});
   }
   const node=new OBXDNode(this,await registration);
   // The published node's binary-bank override cannot restore SDK JSON state.
   node.setState=state=>{
    const values=state?.parameterValues;if(!values||typeof values!=='object'||Array.isArray(values))throw Error('OB-Xd needs a JSON parameter preset.');
    const parameterValues={};for(const [id,p]of Object.entries(values)){if(!/^[1-9]\d*$/.test(id)||+id>70||!p||!Number.isFinite(p.value)||p.value<0||p.value>1)throw Error('OB-Xd has an invalid preset parameter.');parameterValues[id]={id,value:p.value,normalized:!!p.normalized}}
    return nodeBase.setState.call(node,{parameterValues});
   };node.getParameterInfo=nodeBase.getParameterInfo.bind(node);
   try{await node._initialize();return node}catch(e){node.destroy();throw e}
  }
  async createGui(options){
   const gui=await super.createGui(options),node=this.audioNode;gui.style.display='block';gui.style.width='815px';gui.style.height='331px';
   const controls=[...gui.shadowRoot.querySelectorAll('wam-knob,wam-toggle')].map(control=>({control,id:String(node.paramsMap.indexOf(control.id))}));
   let disposed=false,busy=false;
   // Template children may not upgrade into custom elements until mounting.
   // Set attributes so their constructors/image onload also see the preset;
   // an own .value property here would shadow the author's eventual setter.
   const sync=async()=>{if(disposed||busy)return;busy=true;try{const values=await node.getParameterValues(false);if(!disposed)for(const {control,id}of controls)if(values[id]&&control.getAttribute('value')!==String(values[id].value))control.setAttribute('value',values[id].value)}finally{busy=false}};
   await sync();const timer=setInterval(()=>{if(gui.isConnected)sync().catch(()=>{})},100);
   gui.obxdDispose=()=>{disposed=true;clearInterval(timer);for(const {control}of controls)if(control._?.mouseHandler){window.removeEventListener('mousemove',control._.mouseHandler);window.removeEventListener('mouseup',control._.mouseHandler)}};
   return gui;
  }
  destroyGui(gui){gui.obxdDispose?.();super.destroyGui(gui)}
 };
}
