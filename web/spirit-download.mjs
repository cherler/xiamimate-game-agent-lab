import {gunzipSync} from 'fflate';

const cacheName='xiamimate-spirit-packs-v1';
const publicSite='https://cherler.github.io/xiamimate-game-agent-lab/';
const publicMirror='https://cdn.jsdelivr.net/gh/cherler/xiamimate-game-agent-lab@gh-pages/';
const aborted=()=>new DOMException('已取消','AbortError');

// Store ArrayBuffers (including in Safari private sessions). A storage failure
// still leaves the verified parts in this game session and in the HTTP cache.
function openPartsStore(){
  return new Promise(resolve=>{
    let done=false;
    function finish(store){if(done){store?.close();return;}done=true;clearTimeout(timer);resolve(store);}
    const timer=setTimeout(()=>finish(null),1800);
    let request;
    try{request=indexedDB.open(cacheName,1);}catch{finish(null);return;}
    request.onupgradeneeded=()=>request.result.createObjectStore('parts');
    request.onblocked=request.onerror=()=>finish(null);
    request.onsuccess=()=>{
      const db=request.result;db.onversionchange=()=>db.close();
      function access(mode,op){
        return new Promise((ok,fail)=>{
          const tx=db.transaction('parts',mode),job=op(tx.objectStore('parts'));
          tx.oncomplete=()=>ok(job.result);tx.onerror=tx.onabort=()=>fail(tx.error);
        });
      }
      finish({read:key=>access('readonly',s=>s.get(key)),
        write:(key,bytes)=>access('readwrite',s=>s.put(bytes.buffer,key)),close:()=>db.close()});
    };
  });
}
async function valid(bytes,part){
  if(bytes.byteLength!==part.size)return false;
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  return Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')===part.hash;
}
async function readPart(url,part,owner,progress){
  const ctrl=new AbortController(),cancel=()=>ctrl.abort();
  if(owner.aborted)throw aborted();
  owner.addEventListener('abort',cancel,{once:true});
  let timeout;
  const active=()=>{clearTimeout(timeout);timeout=setTimeout(cancel,18000);};
  active();
  try{
    const response=await fetch(url,{signal:ctrl.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('资源暂时不可用');
    const reader=response.body?.getReader?.();
    let bytes;
    if(reader){
      bytes=new Uint8Array(part.size);let offset=0;
      for(;;){
        const {done,value}=await reader.read();if(done)break;
        if(offset+value.length>bytes.length)throw Error('资源长度有误');
        bytes.set(value,offset);offset+=value.length;active();progress(offset);
      }
      if(offset!==part.size)throw Error('下载不完整');
    }else bytes=new Uint8Array(await response.arrayBuffer());
    if(!await valid(bytes,part))throw Error('下载校验失败');
    return bytes;
  }finally{clearTimeout(timeout);ctrl.abort();owner.removeEventListener('abort',cancel);}
}
// A slow primary keeps its chance to finish while one independent mirror is tried.
function fromNetwork(part,url,alternate,signal,progress){
  const group=new AbortController();
  return new Promise((resolve,reject)=>{
    let mirrorStarted=false,finished=false,pending=0,timer;
    function finish(result,error){
      if(finished)return;
      finished=true;clearTimeout(timer);group.abort();signal.removeEventListener('abort',cancel);
      if(error)reject(error);else resolve(result);
    }
    const cancel=()=>finish(null,aborted());
    function start(address){
      ++pending;
      readPart(address,part,group.signal,progress).then(b=>finish(b),err=>{
        if(finished)return;
        --pending;
        if(alternate&&!mirrorStarted)mirror();
        else if(!pending)finish(null,err);
      });
    }
    function mirror(){if(finished||mirrorStarted)return;mirrorStarted=true;start(alternate);}
    if(signal.aborted){cancel();return;}
    signal.addEventListener('abort',cancel,{once:true});
    if(alternate)timer=setTimeout(mirror,5000);
    start(url);
  });
}
async function getPart(part,base,mirror,cache,memory,signal,progress){
  const relative='assets/spirit/packs/'+part.hash+'.bin',url=new URL(relative,base).href;
  let bytes=memory.get(part.hash);
  if(bytes)return bytes;
  if(cache){
    try{
      const hit=await cache.read(part.hash);
      if(hit){
        const saved=new Uint8Array(hit);
        if(await valid(saved,part)){memory.set(part.hash,saved);return saved;}
      }
    }catch{/* Private or full storage can still use the network. */}
  }
  const alternate=mirror?new URL(relative,mirror).href:null;
  for(let attempt=0;attempt<2;attempt++){
    try{
      bytes=await fromNetwork(part,url,alternate,signal,progress);break;
    }catch(error){
      if(signal.aborted)throw aborted();
      if(attempt===1)throw Error('手势资源下载中断，点重试续传',{cause:error});
    }
  }
  // Keep verified parts even if another parallel download fails just afterwards.
  memory.set(part.hash,bytes);
  if(cache)try{await cache.write(part.hash,bytes);}catch{/* Session memory covers the retry. */}
  return bytes;
}
export async function prepareHandFiles(signal,memory,report){
  const base=new URL('./',document.baseURI);
  const mirror=base.href===publicSite?publicMirror:null;
  const entries=Object.entries(SPIRIT_HAND_PACKS),parts=entries.flatMap(([,parts])=>parts);
  const total=parts.reduce((sum,p)=>sum+p.size,0),counts=new Map();
  let cache=null,next=0,lastPercent=-1;
  function progress(part,n){
    counts.set(part.hash,Math.max(n,counts.get(part.hash)||0));
    const percent=Math.min(99,Math.floor([...counts.values()].reduce((a,b)=>a+b,0)*100/total));
    if(percent!==lastPercent&&!signal.aborted){lastPercent=percent;report(percent);}
  }
  report(0);
  cache=await openPartsStore();
  const jobs=new AbortController(),cancel=()=>jobs.abort();
  if(signal.aborted){cache?.close();throw aborted();}
  signal.addEventListener('abort',cancel,{once:true});
  async function fetchQueue(){
    while(next<parts.length&&!jobs.signal.aborted){
      const part=parts[next++];
      await getPart(part,base,mirror,cache,memory,jobs.signal,n=>progress(part,n));progress(part,part.size);
    }
  }
  try{
    await Promise.all([fetchQueue(),fetchQueue(),fetchQueue()]);
    if(signal.aborted)throw aborted();
    const files={};
    for(const [id,items] of entries){
      const zipped=new Blob(items.map(p=>memory.get(p.hash)));
      let data;
      if(globalThis.DecompressionStream){
        try{data=await new Response(zipped.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
        catch{/* Older browser implementations use the same local JS decoder below. */}
      }
      if(!data)data=gunzipSync(new Uint8Array(await zipped.arrayBuffer()));
      if(signal.aborted)throw aborted();
      files[id]=new Blob([data],{type:{loader:'text/javascript',wasm:'application/wasm',model:'application/octet-stream'}[id]});
    }
    return files;
  }finally{cancel();cache?.close();signal.removeEventListener('abort',cancel);}
}
