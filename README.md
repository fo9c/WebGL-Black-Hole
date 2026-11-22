<div align="center">

# Event Horizon

**打开网页就能玩的实时黑洞 · A real-time black hole you can open in a browser tab**

[![Live demo](https://img.shields.io/badge/在线体验-Live_demo-e9a54a?style=flat-square)](https://fo9c.github.io/event-horizon/)
![WebGL2](https://img.shields.io/badge/WebGL2-shader-5a5a5a?style=flat-square)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-5a5a5a?style=flat-square)
![Size](https://img.shields.io/badge/size-~50_KB-5a5a5a?style=flat-square)
[![License: MIT](https://img.shields.io/badge/license-MIT-5a5a5a?style=flat-square)](LICENSE)

<a href="https://fo9c.github.io/event-horizon/"><img src="docs/hero.jpg" alt="Event Horizon" width="100%"></a>

</div>

两个文件、零依赖、不需要构建。光线按广义相对论真实弯曲，吸积盘是有厚度、有湍流的体积气体，背景星空会被引力透镜扭曲，在普通笔记本上也能跑到 60 fps。

Two files, zero dependencies, no build step. Light really bends around the hole, the accretion disk is a turbulent volume of gas, the star field is gravitationally lensed — and it runs at 60 fps on an ordinary laptop.

## 画廊 · Gallery

| 平视 · Edge-on | 俯视 · Top-down |
|---|---|
| ![](docs/edge-on.jpg) | ![](docs/top-down.jpg) |
| **电影构图 · Cinematic** | **相对论效应 · Relativistic beaming** |
| ![](docs/cinematic.jpg) | ![](docs/relativistic.jpg) |

## 特点 · Features

- **真实的光线弯曲**：每个像素一条光线，按史瓦西度规的 Binet 方程 `u'' = −u + 3u²` 精确积分。顶部大弧、底部次像、贴着阴影的光子环，全部是光线自然算出来的。
- **体积吸积盘**：高斯垂直分布 + 湍流噪声 + 参差厚度 + 尘埃颗粒；只有内区自发光，外圈是被照亮的尘埃。任意角度看都有厚度，平视不会变成一条线。
- **透镜星空**：星星按透镜后的雅可比矩阵绘制，被拉伸的天空里依然是清晰的点。
- **散射光晕**：沿弯曲光线积分的稀薄日冕，在阴影边缘聚成光晕。
- **22 个可调参数 + 6 个预设**，参数会写进网址，**复制链接就能把你的画面分享给别人**。
- **自适应分辨率**，帧率面板、坐标轴、一键截图。
- 附带一个 **卡冈图亚 Kerr 自转版**（`versions/gargantua-kerr/`）。

- **Real light bending** — one ray per pixel, integrated exactly with the Schwarzschild Binet equation. The lensed arc over the top, the secondary image underneath and the photon ring are all emergent.
- **Volumetric disk** — Gaussian vertical profile, creased turbulence, ragged thickness and dusty grain; only the inner disk glows, the outer disk is lit dust.
- **Lensed stars** drawn through the lensing Jacobian, so they stay crisp points.
- **Scattered glow** from a thin corona integrated along the bent rays.
- **22 parameters, 6 presets, shareable URLs** — every setting lives in the URL hash.
- **Adaptive resolution**, FPS overlay, axis gizmo, one-click screenshots.
- Bonus: a **Kerr (spinning) Gargantua variant** in `versions/gargantua-kerr/`.

## 开始使用 · Quick start

直接打开 **[在线演示](https://fo9c.github.io/event-horizon/)**，或在本地运行：

```bash
git clone https://github.com/fo9c/event-horizon.git
cd event-horizon
node serve.mjs        # → http://127.0.0.1:4179
```

任何静态文件服务器都可以（`python3 -m http.server` 也行）。需要支持 WebGL2 的浏览器。

Any static file server works. Requires a WebGL2-capable browser.

### 操作 · Controls

| 操作 | 作用 |
|---|---|
| 左键拖动 · Left drag | 环绕黑洞 · Orbit |
| 右键 / Shift 拖动 · Right or Shift drag | 转动视线 · Look around |
| 滚轮 · Wheel | 远近 · Distance |
| 双击 · Double-click | 复位 · Reset |

<img src="docs/interface.jpg" alt="Interface" width="100%">

## 参数 · Parameters

| 分组 | 参数 |
|---|---|
| 动画 | 吸积盘流速、自动环绕 |
| 相机 | 方位角、俯仰角、距离、视线左右、视线上下、视野、画面倾斜 |
| 吸积盘 | 内/外边缘半径、厚度、湍流杂乱度、外圈尘埃、颗粒感 |
| 光照 | 内区亮度、发光集中度、色温、散射光晕、辉光 |
| 物理与背景 | 相对论效应（多普勒 + 引力红移）、星空 |

长度单位是 M（黑洞质量，G = c = 1）：事件视界 r = 2M，光子球 r = 3M，最内稳定圆轨道 r = 6M。

## 作为组件使用 · Use it in your page

```js
import {Universe, orbitCamera} from './scene.js';

const scene = new Universe(document.querySelector('canvas'));
let t = 0;
(function frame() {
  scene.render(t += 0.1, orbitCamera(0, 0.1, 34), {turbulence: 0.7, halo: 1});
  requestAnimationFrame(frame);
})();
```

`render(time, camera, look)` 的 `look` 可传入上表任意参数（英文键名见 `index.html` 中的 `DEFS`）。

## 原理简述 · How it works

1. **光线**：利用球对称，每条光线在自己的轨道平面里积分 `u(φ)`，速度 Verlet 步进，逃逸方向用远场解析式外推。
2. **吸积盘**：陡峭光线穿过 5 层固定在空间中的高斯薄层；掠射光线改为沿光线的解析积分（误差函数），两者按斜率平滑混合，避免条纹和分层。
3. **纹理**：3D 值噪声（开普勒剪切 + 双时钟交叉淡化防止缠绕）+ 高分辨率轨道细丝纹理，细节按像素足迹和光学深度做 mip 过滤。
4. **后期**：两级辉光、轻度锐化、色调映射。

参考 · References: James, von Tunzelmann, Franklin & Thorne, *Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar* (2015); E. Bruneton, *Real-time High-Quality Rendering of Non-Rotating Black Holes* (2020); [oseiskar/black-hole](https://github.com/oseiskar/black-hole).

## 项目结构 · Structure

```
index.html                 页面、参数面板、交互
scene.js                   渲染器（着色器 + WebGL2 管线）
serve.mjs                  零依赖本地服务器
versions/gargantua-kerr/   卡冈图亚 Kerr 自转版
docs/                      README 配图
```

## 参与 · Contributing

这是一个追求**轻量、点开即用**的小项目。欢迎任何建议：

- 在页面里调出喜欢的画面，点 **「复制分享链接」**，贴到 [Issues](https://github.com/fo9c/event-horizon/issues) 里说说你的想法；
- 发现 bug 或画面瑕疵，附上分享链接和截图最好；
- 想加功能（自转黑洞并入主版本、WebGPU、更多预设……），欢迎 PR。

Suggestions are very welcome — tune a view, hit **“复制分享链接” (copy share link)** and open an [issue](https://github.com/fo9c/event-horizon/issues).

## License

[MIT](LICENSE)
