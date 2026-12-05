// Eyre owns storage and sharing; audio never leaves this browser.
class ShipConnection{
 constructor(onFact,onStatus){this.onFact=onFact;this.onStatus=onStatus;this.ship=null;this.url=null;this.es=null;this.id=0;this.sub=0;this.queue=[];this.waiting=new Map;this.busy=false;this.ack=-1;this.acked=-1;this.generation=0;this.retry=0;this.linked=false;this.ready=false;this.closed=false;this.lastError=null}
 async put(url,data){return fetch(url,{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})}
 status(ok){this.linked=ok;this.onStatus(ok,this.ready)}
 async connect(){
  if(this.closed)return;const gen=++this.generation;clearTimeout(this.retryTimer);this.es?.close();this.rejectPending('Ship connection changed.');this.status(false);this.ready=false;
  this.url='/~/channel/ur808-'+Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36);this.id=0;this.queue=[];this.busy=false;this.ack=this.acked=-1;const url=this.url;
  try{if(!this.ship){const r=await fetch('/~/host',{credentials:'include'});if(!r.ok)throw Error(r.status===401||r.status===403?'Sign in to your ship, then reconnect.':'Your ship is unavailable (HTTP '+r.status+').');const host=(await r.text()).trim();if(!/^~?[a-z-]+$/.test(host))throw Error('Invalid ship');this.ship=host.replace(/^~/,'')}
   if(gen!==this.generation)return;this.sub=++this.id;const r=await this.put(url,[{id:this.sub,action:'subscribe',ship:this.ship,app:'ur808',path:'/ui'}]);if(!r.ok)throw Error('The ur-808 connection was refused (HTTP '+r.status+').');
   if(gen!==this.generation)return;this.es=new EventSource(url,{withCredentials:true});const es=this.es;es.onopen=()=>{if(es!==this.es)return;this.retry=0;this.status(true)};es.onmessage=e=>{if(es===this.es)this.event(e)};es.onerror=()=>{if(es===this.es)this.lost()};
  }catch(e){if(gen===this.generation){this.lastError=e.message;this.lost()}}
 }
 rejectPending(message){for(const done of this.waiting.values())done(message);this.waiting.clear()}
 lost(){this.es?.close();this.es=null;this.ready=false;this.status(false);this.rejectPending('Ship offline. Your work is kept in this browser.');clearTimeout(this.retryTimer);if(!this.closed)this.retryTimer=setTimeout(()=>this.connect(),Math.min(15000,1500*++this.retry))}
 event(e){const n=Number(e.lastEventId);if(e.lastEventId&&Number.isFinite(n)&&n>this.ack){this.ack=n;if(!this.ackTimer)this.ackTimer=setTimeout(()=>{this.ackTimer=null;this.flush()},180)}let d;try{d=JSON.parse(e.data)}catch{return}
  if(d.response==='poke'){const done=this.waiting.get(d.id);if(done){this.waiting.delete(d.id);done(d.err?'The ship refused this change.':null)}return}
  if(d.id!==this.sub)return;if(d.response==='subscribe'&&d.err){this.lastError='Your ship refused the ur-808 connection. Check that its desk is running, then reconnect.';this.lost();return}if(d.response==='diff'){this.lastError=null;this.ready=true;this.status(true);this.onFact(d.json)}
  if(d.response==='quit'){this.ready=false;this.status(false);this.sub=++this.id;this.enqueue({id:this.sub,action:'subscribe',ship:this.ship,app:'ur808',path:'/ui'})}
 }
 enqueue(data){this.queue.push(data);this.flush()}
 async flush(){if(this.busy||!this.url||this.closed)return;const batch=this.queue.splice(0);if(this.ack>this.acked){batch.push({id:++this.id,action:'ack','event-id':this.ack});this.acked=this.ack}if(!batch.length)return;this.busy=true;const gen=this.generation;
  try{const r=await this.put(this.url,batch);if(!r.ok)throw Error('Channel refused')}catch(e){if(gen===this.generation){this.lastError=e.message;this.lost()}}finally{if(gen===this.generation){this.busy=false;if(this.linked&&(this.queue.length||this.ack>this.acked))this.flush()}}
 }
 async poke(json){if(!this.linked||!this.ready)throw Error('Ship offline. Your work is kept in this browser.');return new Promise((resolve,reject)=>{const id=++this.id;const timer=setTimeout(()=>{if(this.waiting.delete(id))reject(Error('Ship confirmation timed out. Your local copy is safe.'))},60000);this.waiting.set(id,error=>{clearTimeout(timer);error?reject(Error(error)):resolve()});this.enqueue({id,action:'poke',ship:this.ship,app:'ur808',mark:'ur808-action',json})})}
 close(){this.closed=true;clearTimeout(this.retryTimer);clearTimeout(this.ackTimer);this.es?.close();this.rejectPending('Studio closed.');if(this.url)fetch(this.url,{method:'DELETE',credentials:'include',keepalive:true}).catch(()=>{})}
}
U808.ShipConnection=ShipConnection;
