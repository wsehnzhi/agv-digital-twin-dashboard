# 航空航天复合材料智慧工厂

本地数字孪生展示项目。中央是 16:9 视频播放器，周围是四个实时 Three.js 场景。仓储区域可直接旋转和缩放，使用实时反射呈现参考图中的青色台座倒影。

## 启动

在本目录使用 Node.js 22.12+ 运行：

```sh
npm ci
npm run dev
```

终端会显示本地预览地址。可用 `npm run build` 生成 `dist/`，再用 `npm run preview` 检查生产构建。

## 弧形 LED 大屏

C 图平面中的弧面展开长度约为 8.21 米，立面屏区的标注高度为 2.30 米。桌面看板暂按约 **3.57∶1** 输出，较高的浏览器窗口会上下留边。中央视频窗保持 16∶9，移动端按屏宽重排。

安装时，以屏厂提供的有效发光区像素尺寸和控制器映射为准。必要时修改 `src/style.css` 的 `--led-aspect`。当前预览为展开后的平面画布。

## 使用

- 中央默认显示 `public/assets/factory-poster.jpg`。将视频放到 `public/assets/factory.mp4`，并给 `index.html` 中的 `#factory-video` 加上 `src="/assets/factory.mp4"`，页面打开后即可静音自动循环播放。
- 智能仓储默认循环播放 AGV 往返、车轮转动、升降架搬运和输送线运送。放大视图沿用同一播放进度。
- 热压固化单元的罐体始终密封。表针与端盖暖光以 12 秒为周期模拟工况变化，不代表实测数据。
- 前置处理展示裁切台和铺放臂的贴面走线、抬腕换道与回位。
- 工厂全景展示碳纤维单向预浸带生产线。六门烘箱上方的热蒸汽持续升腾，辊轴转动，检测光亮度周期变化。
- 在模型上拖动旋转、滚轮缩放。用 Tab 聚焦模型后也可用方向键旋转、`+` / `-` 缩放、`0` 重置。
- 点击模型标题旁的箭头放大该场景。可在放大视图里点击「重置镜头」恢复初始视角。

## 场景与素材

| 区域 | 场景 | 来源 |
| --- | --- | --- |
| 左上 | 智能仓储单元 | `src/storage-cell.js`：冷库、卷材、升降货架、AGV |
| 右上 | 热压固化单元 | `src/curing-cell.js`：液压机、密封固化罐和管路 |
| 左下 | 前置处理单元 | `src/production-cells.js`：裁切台、曲面模具、机械臂 |
| 右下 | 工厂全景单元 | `src/panorama.js`：纱架、烘箱、压辊、检测门、收卷机和辅助设备 |

四区根据单张参考图用 Three.js 参数化建模，尺寸为视觉比例，不是工程尺寸。入口 `src/main.js` 的 `zones` 设置各区的正交相机方向和台面大小。`src/machine-kit.js` 管理共享零件、材质和按运动节点合批；`src/warehouse-floor.js` 生成四区的台面及实时反射。场景放大时移动现有画布，继续使用该区同一台相机和动画进度。网页实拍见 `artwork/Reference_Cells_Web.png`。

当前效果见 `artwork/Metal_Cells_Web.png`；`artwork/Metal_Before_After.png` 上半为原版，下半为本次优化。`src/surface-finishes.js` 区分拉丝钢、镀铬、烤漆、玻璃和碳纤维；`src/viewports.js` 设置各区补光与曝光。支持浮点渲染目标时，`src/surface-pass.js` 根据正交相机深度补接触阴影、柔化高光，否则直接渲染。台面使用独立的环境反射强度，实时倒影排除展台自身。

原 Blender 工程、`public/assets/*.meshopt.glb` 和旧版加载器 `src/models.js` 保留作源素材对照，当前页面不再加载旧模型。

大屏底图为 `public/assets/factory-background.png`。桌面端将完整弧光和网格映射到 LED 画幅，移动端以中心区域铺底。

播放器封面 `public/assets/factory-poster.jpg` 由内置 ImageGen 创建。生成提示词如下。

> Photorealistic cinematic 16:9 poster frame for an aerospace composites factory video. In lower right foreground a precision industrial robotic fiber placement head lays fine dark carbon fiber ribbons onto a sweeping curved composite airfoil mold, pin-point restrained warm work light. A generic unbranded white passenger jet flying through a sunlit blue sky and alpine cloudscape visible across the upper left as a cinematic double exposure fading naturally into the tall high-tech factory windows and frame. Clear ice-blue, midnight navy and small amber highlights, high detail, natural engineering proportions. Strong readable silhouette and coherent lighting, premium editorial presentation. Only the image inside a video, edge-to-edge with no typography, interface, borders, colors bars, watermark, or logos.
