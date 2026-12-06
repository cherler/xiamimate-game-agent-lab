# 微光寻灵素材

潮痕石湾的背景由 OpenAI 图像生成工具为本次游戏生成。八种小灵、场景机关、手势演示、法术和印章在游戏中实时绘制。

## 海湾背景的生成提示

Game environment painting for an original cozy hand-gesture fantasy game, an actual playable side-view looking into a low sheltered coastal cove at late afternoon. Wide landscape illustration 3:2. Sunlit pale gold ocean horizon in the upper third, hazy broken sea stacks in several layers of atmospheric perspective, a leaning windswept tree and granite ledges on the far left, shaded fractured basalt cliffs with a natural arch framing the far right. Turquoise shallow tide pools and quiet blue jade water in the middle; the entire central half and lower-middle of the composition is softly shaded low-contrast open sand and stone ground, with enough quiet empty space to stage small magical creatures and bright spell effects at runtime. Small patches of yellow grasses and angular rocks in extreme foreground corners. Warm skimming light, lilac shadows, beautifully art-directed painterly animation background, bold cut-stone silhouettes, tactile gouache brushwork, simple shapes, subtle paper grain, serene sense of scale. Designed to crop well in portrait through the middle. Environment only; no characters, no spells or active effects, no lettering or interface.

## 雾海归航

本章使用内置 OpenAI 图像生成工具绘制一幅连续海岸。游戏进入后半段时才加载画幅，根据当前站点取景。原图转为 WebP 后保存在 [海岸画幅](https://github.com/cherler/xiamimate-game-agent-lab/blob/main/assets/spirit/homeward-shore.webp)。

生成时使用的画面描述

> Create ONE continuous ultrawide, horizontal side-scrolling coastal panorama as an original hand-painted gouache videogame background, 3:1 aspect ratio if possible. A single uninterrupted shoreline and calm sheet of water, with consistent perspective and horizon around 37% height. Along its length four landmarks mark successive stops on a tiny night voyage, all integrated in ONE landscape, no frames, no dividing lines. At horizontal position 10% an old timber bell wharf, small oxidized bronze bell hanging under a crooked timber arch in grey teal sea mist. At 37% an abandoned low copper-and-glass greenhouse with broken curved panes, honey-red reeds and a glimmer of warm amber. At 64% a silvery rock pool under wet cliffs, dusky violet limestone rock arch and the first few stars reflected in water. At 88% a distinctive, slim, dark lantern tower on a basalt island, with coral band near the lantern, under a deep blue indigo night sky and a sliver of gold dawn. Keep the lower middle of the entire panorama spacious and gently textured so small moving game creatures and spell targets read clearly. Atmospheric horizontal progression through dusk, large quiet shapes, flattened watercolor/gouache and cut paper silhouette animation background, tactile dry-brush irregularities, warm offwhite rim lights, rich and deliberate color choices. Landscape fills every edge. No people, creatures, animals, active magic, writing, text, watermark, UI, labels, frame, panels or collage.

## 摄像头手势

手部关键点识别采用 Google MediaPipe Tasks Vision 1.3.0 和 Hand Landmarker float16 第 1 版。官方模型文件的 SHA-256 为 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`。模型卡与运行库采用 Apache 2.0。发布包附带运行库原版 LICENSE 与 NOTICE，路径为 `assets/spirit/vision-1.3.0/`。捏合、握拳、松手和丢手取消由本项目依据关键点判定。[模型说明](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker) · [模型文件](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) · [模型卡](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full) · [运行库](https://www.npmjs.com/package/@mediapipe/tasks-vision)

手势资源由本站分段提供。正式试玩页在主线路响应缓慢时会同时尝试 jsDelivr 公共镜像，逐段校验内容；两种来源都只接收资源请求。视频帧由浏览器内的识别器处理。

海湾配乐使用对练场已有的 Calm Theme。法术提示音在浏览器中合成。[音乐来源](../music/CREDITS.md)
