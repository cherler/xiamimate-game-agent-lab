import {loadHandModel} from './spirit-vision.mjs';
let detector;
self.onmessage=async({data})=>{
  try {
    if(data.files){
      detector=await loadHandModel(data.files);self.postMessage({ready:true});return;
    }
    try{
      const points=detector.detectForVideo(data.frame,data.time).landmarks[0];
      self.postMessage({points:points||null});
    }finally{data.frame.close();}
  }catch(error){self.postMessage({error:error.message||'后台识别器中断'});}
};
