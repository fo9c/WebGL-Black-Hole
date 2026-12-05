<div align="center">

<a href="README.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-%E5%BD%93%E5%89%8D-e9a54a?style=for-the-badge" alt="简体中文"></a>
<a href="README.en.md"><img src="https://img.shields.io/badge/English-%E5%88%87%E6%8D%A2-2b2b2b?style=for-the-badge" alt="English"></a>

# WebGL Black Hole

**打开网页就能玩的实时黑洞**

[![在线体验](https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-Live_demo-e9a54a?style=flat-square)](https://fo9c.github.io/WebGL-Black-Hole/)
[![参数详解](https://img.shields.io/badge/%E5%8F%82%E6%95%B0%E8%AF%A6%E8%A7%A3-22_%E9%A1%B9-5a5a5a?style=flat-square)](docs/PARAMETERS.md)
![WebGL2](https://img.shields.io/badge/WebGL2-shader-5a5a5a?style=flat-square)
![零依赖](https://img.shields.io/badge/dependencies-0-5a5a5a?style=flat-square)
![体积](https://img.shields.io/badge/size-~50_KB-5a5a5a?style=flat-square)
[![MIT](https://img.shields.io/badge/license-MIT-5a5a5a?style=flat-square)](LICENSE)

<a href="https://fo9c.github.io/WebGL-Black-Hole/"><img src="docs/hero.jpg" alt="WebGL Black Hole" width="100%"></a>

</div>

两个文件、零依赖、不需要构建。光线按广义相对论真实弯曲，吸积盘是有厚度、有湍流的体积气体，背景星空会被引力透镜扭曲，在普通笔记本上也能跑到 60 fps。

## 画廊

| 平视 | 俯视 |
|---|---|
| ![](docs/edge-on.jpg) | ![](docs/top-down.jpg) |
| **电影构图** | **相对论效应** |
| ![](docs/cinematic.jpg) | ![](docs/relativistic.jpg) |

## 特点

- **真实的光线弯曲**：每个像素一条光线，按史瓦西度规精确积分。黑洞上方翻过来的光弧、下方的次像、贴着阴影的光子环，都是光线自然算出来的，不是画上去的。
- **有厚度的吸积盘**：湍流团块、参差厚度、尘埃颗粒；只有内区自己发光，外圈是被照亮的尘埃。任何角度看都有立体感，平视也不会变成一条线。
- **引力透镜星空**：背景星空被黑洞扭曲，星星依然是清晰的点。
- **散射光晕**：中心周围的稀薄热气体，在阴影边缘聚成一圈光晕。
- **22 个参数 + 6 个预设**，参数会自动写进网址，**复制链接就能把你调出的画面分享给别人**。
- **自适应分辨率**、帧率面板、坐标轴、一键截图。

## 开始使用

直接打开 **[在线演示](https://fo9c.github.io/WebGL-Black-Hole/)**，或者在本地运行：

```bash
git clone https://github.com/fo9c/WebGL-Black-Hole.git
cd WebGL-Black-Hole
node serve.mjs        # 然后打开 http://127.0.0.1:4179
```

任何静态文件服务器都可以（例如 `python3 -m http.server`）。需要支持 WebGL2 的浏览器。

### 操作

| 操作 | 作用 |
|---|---|
| 左键拖动 | 环绕黑洞 |
| 右键或 Shift 拖动 | 转动视线 |
| 滚轮 | 拉近 / 拉远 |
| 双击 | 复位 |

<img src="docs/interface.jpg" alt="界面" width="100%">

## 参数一览

每个参数是什么、背后的原理、调高调低会怎样、推荐怎么调，见 **[参数详解 →](docs/PARAMETERS.md)**（每项都有对比图）。

| 分组 | 参数 |
|---|---|
| 动画 | [吸积盘流速](docs/PARAMETERS.md#flow) · [自动环绕](docs/PARAMETERS.md#orbit) |
| 相机 | [方位角](docs/PARAMETERS.md#azimuth) · [俯仰角](docs/PARAMETERS.md#elevation) · [距离](docs/PARAMETERS.md#distance) · [视线左右 / 上下](docs/PARAMETERS.md#yaw) · [视野](docs/PARAMETERS.md#fov) · [画面倾斜](docs/PARAMETERS.md#roll) |
| 吸积盘 | [内边缘半径](docs/PARAMETERS.md#inner) · [外边缘半径](docs/PARAMETERS.md#outer) · [厚度](docs/PARAMETERS.md#thickness) · [湍流杂乱度](docs/PARAMETERS.md#turbulence) · [外圈尘埃](docs/PARAMETERS.md#dust) · [颗粒感](docs/PARAMETERS.md#grain) |
| 光照 | [内区亮度](docs/PARAMETERS.md#exposure) · [发光集中度](docs/PARAMETERS.md#falloff) · [色温](docs/PARAMETERS.md#temperature) · [散射光晕](docs/PARAMETERS.md#halo) · [辉光](docs/PARAMETERS.md#glow) |
| 物理与背景 | [相对论效应](docs/PARAMETERS.md#relativity) · [星空](docs/PARAMETERS.md#stars) |

## 作为组件使用

```js
import {Universe, orbitCamera} from './scene.js';

const scene = new Universe(document.querySelector('canvas'));
let t = 0;
(function frame() {
  // orbitCamera(方位角, 俯仰角, 距离, 视线左右, 视线上下)，角度用弧度
  scene.render(t += 0.1, orbitCamera(0, 0.1, 34), {turbulence: 0.7, halo: 1});
  requestAnimationFrame(frame);
})();
```

`render` 的第三个参数可以传入任意参数，键名见[参数详解](docs/PARAMETERS.md)里每项标注的英文名。

## 原理简述

1. **光线**：利用球对称，每条光线只在自己的轨道平面里积分 Binet 方程 `u'' = −u + 3u²`（u = 1/r），逃逸方向用远场解析式外推，不会随步数跳变。
2. **吸积盘**：光线较陡时穿过 5 层固定在空间里的高斯薄层；贴着盘面掠过时改为沿光线的解析积分。两种方法按光线斜率平滑混合，避免条纹和分层。
3. **纹理**：3D 噪声表现团块和湍流，开普勒剪切让内圈转得比外圈快，双时钟交替淡化防止纹理越卷越紧；另有高分辨率的轨道细丝纹理。细节按像素大小和光学深度做多级过滤，所以不会闪烁或出现摩尔纹。
4. **后期**：两级辉光、轻度锐化、色调映射。

参考：James, von Tunzelmann, Franklin & Thorne, *Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar*（2015）；E. Bruneton, *Real-time High-Quality Rendering of Non-Rotating Black Holes*（2020）；[oseiskar/black-hole](https://github.com/oseiskar/black-hole)。

## 项目结构

```
index.html         页面、参数面板、交互
scene.js           渲染器（着色器 + WebGL2 渲染管线）
serve.mjs          零依赖本地服务器
docs/              README 配图、参数详解
```

## 参与

这是一个追求**轻量、点开即用**的小项目，欢迎任何建议：

- 在页面里调出你喜欢的画面，点 **「复制分享链接」**，贴到 [Issues](https://github.com/fo9c/WebGL-Black-Hole/issues) 里说说你的想法；
- 发现 bug 或画面瑕疵，附上分享链接和截图最好；
- 想加功能（自转黑洞、WebGPU、更多预设……），欢迎提 PR。

## 协议

[MIT](LICENSE)
