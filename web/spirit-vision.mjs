import {HandLandmarker} from '@mediapipe/tasks-vision';

export async function loadHandModel({loader,wasm,model},canvas){
  const baseOptions={delegate:'CPU',modelAssetBuffer:new Uint8Array(await model.arrayBuffer())};
  return HandLandmarker.createFromOptions({wasmLoaderPath:loader,wasmBinaryPath:wasm},{
    baseOptions, ...(canvas?{canvas}:{}), runningMode:'VIDEO', numHands:1,
    minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5
  });
}
