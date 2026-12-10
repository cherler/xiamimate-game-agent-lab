import {bounded,openStream,stopTracks} from './spirit-camera.mjs';
import {grayscale,pinSurface,followSurface} from '../src/spirit-tracking.mjs';

export function createRealScene(video,changed){
  let mode='off',notice='',request=null,stream=null,anchor=null,pose=null,sampler=null,pen=null;
  let nextSample=0,lastVideoTime=-1,lastFrameAt=0,sourceAspect=0;
  function setMode(next,text=''){
    if(mode===next&&notice===text)return;
    mode=next;notice=text;changed();
  }
  function stop(text=''){
    const old=request;request=null;old?.abort();
    stopTracks(stream);stream=null;
    video.pause();video.srcObject=null;video.hidden=true;
    anchor=null;pose=null;sampler=null;pen=null;lastVideoTime=-1;
    setMode('off',text);
  }
  async function play(controller){
    try{
      await bounded(video.play(),controller.signal,9000,'没有收到摄像头画面，可重新打开实景。');
      if(request!==controller)return;
      if(!video.videoWidth||video.readyState<2){
        const ready=new Promise(resolve=>video.addEventListener('loadeddata',resolve,{once:true,signal:controller.signal}));
        await bounded(ready,controller.signal,9000,'没有收到摄像头画面，可重新打开实景。');
      }
      if(request!==controller)return;
      if(document.hidden){stop();return;}
      lastFrameAt=performance.now();nextSample=0;lastVideoTime=-1;
      setMode('placing');
    }catch(e){
      if(request!==controller)return;
      if(e.name==='NotAllowedError')setMode('play');
      else stop(e.message);
    }
  }
  async function start(){
    if(request)return;
    if(!globalThis.isSecureContext||location.protocol==='file:'){
      setMode('off','请用 HTTPS 试玩页开启实景，海岸场景仍可游玩。');return;
    }
    if(!navigator.mediaDevices?.getUserMedia){
      setMode('off','当前浏览器没有提供摄像头，可继续在海岸寻灵。');return;
    }
    const controller=new AbortController();request=controller;setMode('permission');
    try{
      const acquired=await openStream(controller.signal,'environment');
      if(request!==controller){stopTracks(acquired);return;}
      stream=acquired;
      if(document.hidden){stop();return;}
      const track=stream.getVideoTracks()[0];
      if(!track||track.readyState==='ended')throw Error('摄像头已断开，可重新打开实景。');
      track.addEventListener('ended',()=>stop('摄像头已断开，可重新打开实景。'),{once:true,signal:controller.signal});
      video.muted=true;video.playsInline=true;video.srcObject=stream;video.hidden=false;
      setMode('starting');await play(controller);
    }catch(e){if(request===controller)stop(e.message);}
  }
  function resume(){
    if(mode==='play'){setMode('starting');void play(request);}
  }
  function frame(w,h){
    if(video.readyState<2||!video.videoWidth||!video.videoHeight)return null;
    if(!sampler){
      sampler=document.createElement('canvas');pen=sampler.getContext('2d',{willReadFrequently:true,alpha:false});
      if(!pen)throw Error('浏览器无法读取取景画面，可继续在海岸寻灵。');
    }
    const ratio=Math.min(160/Math.min(w,h),320/Math.max(w,h));
    const width=Math.max(12,Math.round(w*ratio)),height=Math.max(12,Math.round(h*ratio));
    if(sampler.width!==width||sampler.height!==height){sampler.width=width;sampler.height=height;}
    // Match the centered object-fit:cover of the video, including portrait crops.
    const vw=video.videoWidth,vh=video.videoHeight,zoom=Math.max(w/vw,h/vh),sw=w/zoom,sh=h/zoom;
    pen.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,0,0,width,height);
    return grayscale(pen.getImageData(0,0,width,height));
  }
  function place(point,w,h){
    if(mode!=='placing'&&mode!=='lost')return;
    try{
      const view=frame(w,h);
      if(!view)return;
      const found=pinSurface(view,point);
      if(!found){setMode(mode,'这处纹理太少，试试书封的图案或桌面的花纹。');return;}
      anchor=found;sourceAspect=video.videoWidth/video.videoHeight;
      pose={x:point.x,y:point.y,scale:1};nextSample=0;
      setMode('tracking');
    }catch{stop('当前浏览器无法读取画面，可在海岸继续。');}
  }
  function repin(){
    anchor=null;pose=null;setMode('placing');
  }
  function update(now,w,h){
    if(!['placing','tracking','lost'].includes(mode))return;
    if(!stream?.active){stop('摄像头已断开，可重新打开实景。');return;}
    if(now<nextSample)return;
    nextSample=now+(mode==='lost'?200:70);
    if(video.readyState<2||video.currentTime===lastVideoTime){
      if(now-lastFrameAt>8000)stop('摄像头画面已暂停，可重新打开实景。');
      return;
    }
    lastVideoTime=video.currentTime;lastFrameAt=now;
    if(!anchor)return;
    try{
      const view=frame(w,h);
      if(view.width!==anchor.width||view.height!==anchor.height||Math.abs(video.videoWidth/video.videoHeight-sourceAspect)>.01){
        repin();return;
      }
      pose=followSurface(anchor,view);
      if(pose)setMode('tracking');
      else if(mode!=='lost')setMode('lost');
    }catch{stop('取景中断，可重新打开实景。');}
  }
  return {get mode(){return mode;},get notice(){return notice;},get pose(){return pose;},start,stop,resume,place,repin,update};
}
