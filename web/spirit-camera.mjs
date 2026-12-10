import {prepareHandFiles} from './spirit-download.mjs';
const absolute=path=>new URL(path,document.baseURI).href;
const aborted=()=>new DOMException('已取消','AbortError');
export const stopTracks=stream=>stream?.getTracks().forEach(track=>track.stop());

export function bounded(promise,signal,ms,message,onLate){
  return new Promise((resolve,reject)=>{
    let finished=false;
    const cancel=()=>finish(reject,aborted());
    const timer=ms?setTimeout(()=>finish(reject,Error(message)),ms):0;
    function finish(done,value){
      if(finished)return;
      finished=true;clearTimeout(timer);signal.removeEventListener('abort',cancel);done(value);
    }
    signal.addEventListener('abort',cancel,{once:true});
    if(signal.aborted)cancel();
    promise.then(value=>{if(finished)onLate?.(value);else finish(resolve,value);},err=>finish(reject,err));
  });
}
function workerEngine(files){
  const worker=new Worker(absolute(SPIRIT_WORKER_PATH));
  let pending=null,closed=false;
  worker.onmessage=({data})=>data.error?pending?.reject(Error(data.error)):pending?.resolve(data);
  worker.onerror=e=>pending?.reject(Error(e.message||'后台识别器中断'));
  worker.onmessageerror=()=>pending?.reject(Error('浏览器不支持传送视频帧'));
  function send(data,transfer=[]){
    if(closed)return Promise.reject(aborted());
    return new Promise((resolve,reject)=>{
      pending={resolve,reject};worker.postMessage(data,transfer);
    }).finally(()=>{pending=null;});
  }
  return {
    init:()=>send({files}),
    async detect(video,time){
      const frame=await createImageBitmap(video);
      if(closed){frame.close();throw aborted();}
      try{return (await send({frame,time},[frame])).points;}
      catch(e){frame.close();throw e;}
    },
    stop(){closed=true;worker.terminate();pending?.reject(aborted());}
  };
}
async function mainEngine(files,signal){
  const {loadHandModel}=await import('./spirit-vision.mjs');
  if(signal.aborted)throw aborted();
  // Use an actual DOM canvas here. Some mobile browsers expose OffscreenCanvas
  // without supporting WebGL or video textures on it.
  const canvas=document.createElement('canvas');
  const model=await loadHandModel(files,canvas);
  const sample=document.createElement('canvas'),pen=sample.getContext('2d',{alpha:false});
  if(!pen){model.close();throw Error('浏览器未提供画布');}
  return {
    detect(video,time){
      const scale=Math.min(1,480/Math.max(video.videoWidth,video.videoHeight));
      const w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
      if(sample.width!==w||sample.height!==h){sample.width=w;sample.height=h;}
      pen.drawImage(video,0,0,w,h);
      return model.detectForVideo(sample,time).landmarks[0]||null;
    },
    stop:()=>model.close()
  };
}
function cameraProblem(e){
  const messages={
    NotAllowedError:'摄像头未获准，请在网站权限中允许摄像头后重试',
    NotFoundError:'没有找到摄像头，请连接后重试',
    NotReadableError:'摄像头正忙，请关闭占用它的应用后重试',
    SecurityError:'浏览器限制了摄像头，请在独立浏览器中打开'
  };
  return Error(messages[e.name]||'摄像头未能打开，请检查网站权限后重试',{cause:e});
}
export async function openStream(signal,facing='user'){
  const request=video=>bounded(navigator.mediaDevices.getUserMedia({video,audio:false}),signal,0,'',stopTracks);
  try{
    const rear=facing==='environment';
    return await request({facingMode:{ideal:facing},width:{ideal:rear?1280:640},height:{ideal:rear?720:480},frameRate:{ideal:24,max:30}});
  }catch(e){
    if(e.name==='OverconstrainedError'||e.name==='TypeError'){
      try{return await request(true);}catch(retry){e=retry;}
    }
    if(signal.aborted)throw aborted();throw cameraProblem(e);
  }
}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function engineProblem(e){
  if(/webgl|gl context|webassembly|compileerror|simd/i.test(String(e))){
    return Error('浏览器图形能力受限，请启用硬件加速或用系统浏览器重试');
  }
  return Error('识别器启动失败，点重试重新连接',{cause:e});
}
export async function runCamera(video,signal,{status,points,memory,resumeVideo}){
  if(location.protocol==='file:')throw Error('摄像头手势请从在线试玩页开启');
  if(!globalThis.isSecureContext)throw Error('请从 HTTPS 试玩页开启摄像头');
  if(!navigator.mediaDevices?.getUserMedia)throw Error('浏览器未提供摄像头，请用系统浏览器打开');
  if(!globalThis.WebAssembly)throw Error('浏览器未提供识别所需的 WebAssembly');
  let stream,engine,useWorker=false;
  const objectUrls=[],urls=blob=>{const url=URL.createObjectURL(blob);objectUrls.push(url);return url;};
  const stop=()=>{
    engine?.stop();engine=null;stopTracks(stream);
    if(stream&&video.srcObject===stream){video.pause();video.srcObject=null;}
  };
  signal.addEventListener('abort',stop,{once:true});
  try{
    // The first permission request runs inside the player's click, before any import.
    stream=await openStream(signal);if(signal.aborted)throw aborted();
    if(document.hidden){
      stream.getVideoTracks().forEach(t=>{t.enabled=false;});
      const deadline=performance.now()+15000;
      while(document.hidden){if(signal.aborted)throw aborted();if(performance.now()>deadline)throw Error('请回到游戏后重试摄像头');await delay(100);}
      stream.getVideoTracks().forEach(t=>{t.enabled=true;});
    }
    status('video');video.muted=true;video.defaultMuted=true;video.autoplay=true;video.playsInline=true;
    video.setAttribute('webkit-playsinline','');video.srcObject=stream;
    try{await bounded(video.play(),signal,9000,'摄像头没有返回画面，请重试');}
    catch(e){
      if(e.name!=='NotAllowedError')throw e;
      status('play');await bounded(resumeVideo(),signal,0,'');
    }
    const videoReady=performance.now()+9000;
    while(!video.videoWidth||video.readyState<2){if(signal.aborted)throw aborted();if(performance.now()>videoReady)throw Error('摄像头没有返回画面，请重试');await delay(50);}
    status('download',0);
    const bundle=await prepareHandFiles(signal,memory,n=>status('download',n));
    if(signal.aborted)throw aborted();
    const files={loader:urls(bundle.loader),wasm:urls(bundle.wasm),model:bundle.model};
    async function compatible(){
      engine?.stop();engine=null;useWorker=false;status('compatible');
      try{engine=await bounded(mainEngine(files,signal),signal,25000,'识别器启动超时',late=>late.stop());}
      catch(e){
        if(signal.aborted)throw aborted();
        // A few webviews forbid loading a JS/Wasm module via a blob URL.
        const base=absolute('assets/spirit/vision-1.3.0/vision_wasm_internal');
        try{engine=await bounded(mainEngine({...files,loader:base+'.js',wasm:base+'.wasm'},signal),signal,35000,'兼容识别器启动超时',late=>late.stop());}
        catch(last){throw engineProblem(last);}
      }
    }
    status('starting');
    if(globalThis.Worker && globalThis.OffscreenCanvas && globalThis.createImageBitmap){
      try{
        engine=workerEngine(files);await bounded(engine.init(),signal,9000,'后台识别器未响应');useWorker=true;
      }catch(e){if(signal.aborted)throw aborted();await compatible();}
    }else await compatible();
    let live=false,last=-1,lastVideoAt=performance.now();
    while(!signal.aborted){
      if(!stream.active || stream.getVideoTracks()[0]?.readyState==='ended')throw Error('摄像头已断开，请重试');
      if(video.readyState>=2 && video.currentTime!==last){
        last=video.currentTime;lastVideoAt=performance.now();let found;
        try{
          found=useWorker?await bounded(engine.detect(video,lastVideoAt),signal,2600,'视频帧未返回'):engine.detect(video,lastVideoAt);
        }catch(e){
          if(signal.aborted)throw aborted();
          if(!useWorker)throw Error('浏览器无法读取摄像头画面，请重试',{cause:e});
          // Keep the stream, downloaded files and current encounter during recovery.
          live=false;await compatible();last=-1;lastVideoAt=performance.now();continue;
        }
        if(!live){live=true;status('live',useWorker?'worker':'canvas');}
        points(found,performance.now(),video.videoWidth,video.videoHeight);
      }else if(performance.now()-lastVideoAt>8000)throw Error('摄像头画面停住了，请重试');
      await delay(useWorker?45:75);
    }
  }finally{
    signal.removeEventListener('abort',stop);stop();objectUrls.forEach(url=>URL.revokeObjectURL(url));
  }
}
