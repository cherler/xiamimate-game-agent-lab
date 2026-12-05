const absolute = path => new URL(path, document.baseURI).href;
const abortError=()=>new DOMException('Stopped','AbortError');
function workerEngine(files, signal) {
  const worker=new Worker(absolute(SPIRIT_WORKER_PATH));
  let pending=null,dead=false;
  const stop=()=>{
    dead=true;worker.terminate();pending?.reject(abortError());pending=null;
    signal.removeEventListener('abort',stop);
  };
  signal.addEventListener('abort',stop,{once:true});
  worker.onerror=()=>pending?.reject(Error('识别器不可用'));
  worker.onmessage=({data})=>data.error?pending?.reject(Error('手势识别中断')):pending?.resolve(data);
  function send(data,transfer=[]) {
    return new Promise((resolve,reject)=>{
      if(dead) {reject(abortError());return;}
      pending={resolve,reject};worker.postMessage(data,transfer);
    }).finally(()=>{pending=null;});
  }
  return {
    init:()=>send({files}),
    async detect(video,time) {
      const frame=await createImageBitmap(video);
      if(dead){frame.close();throw abortError();}
      return (await send({frame,time},[frame])).points;
    },stop
  };
}
async function makeEngine(files,signal) {
  if(globalThis.Worker && globalThis.OffscreenCanvas && globalThis.createImageBitmap) {
    let engine;
    try {
      engine=workerEngine(files,signal);await engine.init();return engine;
    }catch(e){engine?.stop();if(signal.aborted)throw e;}
  }
  const {loadHandModel}=await import('./spirit-vision.mjs');
  if(signal.aborted)throw abortError();
  const model=await loadHandModel(files);
  if(signal.aborted){model.close();throw abortError();}
  return {detect:(video,time)=>model.detectForVideo(video,time).landmarks[0]||null,stop:()=>model.close()};
}
export async function runCamera(video,signal,{status,points,error}) {
  if(location.protocol==='file:')throw Error('手势模式请打开网页版');
  if(!globalThis.isSecureContext || !navigator.mediaDevices?.getUserMedia)throw Error('摄像头不可用，可触屏施法');
  let stream,engine,timer,frameTimer,closed=false;
  const cleanup=()=>{
    if(closed)return;
    closed=true;clearTimeout(timer);clearTimeout(frameTimer);
    stream?.getTracks().forEach(t=>t.stop());
    if(stream && video.srcObject===stream){video.pause();video.srcObject=null;}
    engine?.stop();signal.removeEventListener('abort',cleanup);
  };
  const fail=message=>{if(closed)return;cleanup();error(message);};
  signal.addEventListener('abort',cleanup,{once:true});
  try {
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}}});
    if(signal.aborted){stream.getTracks().forEach(t=>t.stop());throw abortError();}
    status('loading');video.srcObject=stream;await video.play();
    if(closed)throw abortError();
    const files={wasm:absolute('assets/spirit/vision-1.3.0'),model:absolute('assets/spirit/hand-landmarker-v1.task')};
    timer=setTimeout(()=>fail('识别加载超时，可重试或触屏施法'),60000);
    engine=await makeEngine(files,signal);
    if(closed){engine.stop();throw abortError();}
    clearTimeout(timer);status('live');
    stream.getVideoTracks()[0]?.addEventListener('ended',()=>fail('摄像头已断开，可触屏施法'),{once:true});
    let previous=-1;
    async function tick(){
      if(closed)return;
      if(video.readyState>=2 && video.currentTime!==previous){
        previous=video.currentTime;
        try{
          const found=await engine.detect(video,performance.now());
          if(!closed)points(found,performance.now(),video.videoWidth,video.videoHeight);
        }catch{if(!closed)fail('手势识别中断，可重试或触屏施法');return;}
      }
      if(!closed)frameTimer=setTimeout(tick,48);
    }
    void tick();
  }catch(e){
    cleanup();if(signal.aborted||e.name==='AbortError')return;
    const messages={NotAllowedError:'摄像头未获准，可触屏施法',NotFoundError:'没有找到摄像头，可触屏施法',NotReadableError:'摄像头正忙，可触屏施法'};
    throw Error(messages[e.name]||'手势未能启动，可重试或触屏施法');
  }
}
