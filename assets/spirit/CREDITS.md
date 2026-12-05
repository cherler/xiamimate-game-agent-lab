# 微光寻灵素材

潮痕石湾的背景由 OpenAI 图像生成工具为本次游戏生成。四种小灵、藤巢、潮汐、雷灯、法术动效和印章在游戏中实时绘制。

## 海湾背景的生成提示

Game environment painting for an original cozy hand-gesture fantasy game, an actual playable side-view looking into a low sheltered coastal cove at late afternoon. Wide landscape illustration 3:2. Sunlit pale gold ocean horizon in the upper third, hazy broken sea stacks in several layers of atmospheric perspective, a leaning windswept tree and granite ledges on the far left, shaded fractured basalt cliffs with a natural arch framing the far right. Turquoise shallow tide pools and quiet blue jade water in the middle; the entire central half and lower-middle of the composition is softly shaded low-contrast open sand and stone ground, with enough quiet empty space to stage small magical creatures and bright spell effects at runtime. Small patches of yellow grasses and angular rocks in extreme foreground corners. Warm skimming light, lilac shadows, beautifully art-directed painterly animation background, bold cut-stone silhouettes, tactile gouache brushwork, simple shapes, subtle paper grain, serene sense of scale. Designed to crop well in portrait through the middle. Environment only; no characters, no spells or active effects, no lettering or interface.

## 摄像头手势

手部关键点识别采用 Google MediaPipe Tasks Vision 1.3.0 和 Hand Landmarker float16 第 1 版。官方模型文件的 SHA-256 为 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`。模型卡与运行库采用 Apache 2.0。发布包附带运行库原版 LICENSE 与 NOTICE，路径为 `assets/spirit/vision-1.3.0/`。捏合、握拳、松手和丢手取消由本项目依据关键点判定。[模型说明](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker) · [模型文件](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) · [模型卡](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full) · [运行库](https://www.npmjs.com/package/@mediapipe/tasks-vision)

手势资源由本站分段提供。正式试玩页在主线路响应缓慢时会同时尝试 jsDelivr 公共镜像，逐段校验内容；两种来源都只接收资源请求。视频帧由浏览器内的识别器处理。

海湾配乐使用对练场已有的 Calm Theme。法术提示音在浏览器中合成。[音乐来源](../music/CREDITS.md)
