import {FilesetResolver, HandLandmarker} from '@mediapipe/tasks-vision';
export async function loadHandModel({wasm,model}) {
  const files=await FilesetResolver.forVisionTasks(wasm);
  return HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:model,delegate:'CPU'},runningMode:'VIDEO',numHands:1,
    minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5
  });
}
