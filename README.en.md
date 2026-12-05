<div align="center">

<a href="README.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-Switch-2b2b2b?style=for-the-badge" alt="简体中文"></a>
<a href="README.en.md"><img src="https://img.shields.io/badge/English-current-e9a54a?style=for-the-badge" alt="English"></a>

# WebGL Black Hole

**A real-time black hole you can open in a browser tab**

[![Live demo](https://img.shields.io/badge/Live_demo-open-e9a54a?style=flat-square)](https://fo9c.github.io/WebGL-Black-Hole/)
[![Parameters](https://img.shields.io/badge/Parameters-22_explained-5a5a5a?style=flat-square)](docs/PARAMETERS.en.md)
![WebGL2](https://img.shields.io/badge/WebGL2-shader-5a5a5a?style=flat-square)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-5a5a5a?style=flat-square)
![Size](https://img.shields.io/badge/size-~50_KB-5a5a5a?style=flat-square)
[![License: MIT](https://img.shields.io/badge/license-MIT-5a5a5a?style=flat-square)](LICENSE)

<a href="https://fo9c.github.io/WebGL-Black-Hole/"><img src="docs/hero.jpg" alt="WebGL Black Hole" width="100%"></a>

</div>

Two files, zero dependencies, no build step. Light really bends around the hole, the accretion disk is a turbulent volume of gas, the star field is gravitationally lensed — and it runs at 60 fps on an ordinary laptop.

## Gallery

| Edge-on | Top-down |
|---|---|
| ![](docs/edge-on.jpg) | ![](docs/top-down.jpg) |
| **Cinematic** | **Relativistic beaming** |
| ![](docs/cinematic.jpg) | ![](docs/relativistic.jpg) |

## Features

- **Real light bending** — one ray per pixel, integrated exactly in the Schwarzschild metric. The arc thrown over the top of the hole, the secondary image underneath and the photon ring hugging the shadow all emerge from the rays; nothing is painted on.
- **A disk with real thickness** — turbulent clumps, ragged thickness and dusty grain. Only the inner disk glows; the outer disk is dust lit from the centre. It stays three-dimensional from any angle, even edge-on.
- **Lensed stars** — the sky is warped by the hole, yet stars stay crisp points.
- **Scattered glow** — a thin hot corona that gathers into a halo at the edge of the shadow.
- **22 parameters, 6 presets, shareable URLs** — every setting lives in the URL, so **copying the link shares exactly what you see**.
- **Adaptive resolution**, FPS overlay, axis gizmo, one-click screenshots.

## Quick start

Open the **[live demo](https://fo9c.github.io/WebGL-Black-Hole/)**, or run it locally:

```bash
git clone https://github.com/fo9c/WebGL-Black-Hole.git
cd WebGL-Black-Hole
node serve.mjs        # then open http://127.0.0.1:4179
```

Any static file server works (e.g. `python3 -m http.server`). Requires a WebGL2-capable browser.

### Controls

| Input | Action |
|---|---|
| Left drag | Orbit the hole |
| Right or Shift drag | Look around |
| Wheel | Move closer / further |
| Double-click | Reset |

<img src="docs/interface.jpg" alt="Interface" width="100%">

The on-screen panel is in Chinese; the English names below match the keys used in share links and in code.

## Parameters

What each parameter is, the physics behind it, what changes when you turn it up or down, and how to tune it: **[Parameter guide →](docs/PARAMETERS.en.md)** (every entry has a side-by-side comparison).

| Group | Parameters |
|---|---|
| Animation | [flow](docs/PARAMETERS.en.md#flow) · [orbit](docs/PARAMETERS.en.md#orbit) |
| Camera | [azimuth](docs/PARAMETERS.en.md#azimuth) · [elevation](docs/PARAMETERS.en.md#elevation) · [distance](docs/PARAMETERS.en.md#distance) · [yaw / pitch](docs/PARAMETERS.en.md#yaw) · [fov](docs/PARAMETERS.en.md#fov) · [roll](docs/PARAMETERS.en.md#roll) |
| Disk | [inner](docs/PARAMETERS.en.md#inner) · [outer](docs/PARAMETERS.en.md#outer) · [thickness](docs/PARAMETERS.en.md#thickness) · [turbulence](docs/PARAMETERS.en.md#turbulence) · [dust](docs/PARAMETERS.en.md#dust) · [grain](docs/PARAMETERS.en.md#grain) |
| Lighting | [exposure](docs/PARAMETERS.en.md#exposure) · [falloff](docs/PARAMETERS.en.md#falloff) · [temperature](docs/PARAMETERS.en.md#temperature) · [halo](docs/PARAMETERS.en.md#halo) · [glow](docs/PARAMETERS.en.md#glow) |
| Physics & sky | [relativity](docs/PARAMETERS.en.md#relativity) · [stars](docs/PARAMETERS.en.md#stars) |

## Use it in your page

```js
import {Universe, orbitCamera} from './scene.js';

const scene = new Universe(document.querySelector('canvas'));
let t = 0;
(function frame() {
  // orbitCamera(azimuth, elevation, distance, yaw, pitch), angles in radians
  scene.render(t += 0.1, orbitCamera(0, 0.1, 34), {turbulence: 0.7, halo: 1});
  requestAnimationFrame(frame);
})();
```

The third argument of `render` accepts any of the parameters listed above.

## How it works

1. **Rays** — thanks to spherical symmetry each ray is integrated in its own orbital plane with the Binet equation `u'' = −u + 3u²` (u = 1/r). The escape direction is extrapolated analytically, so it never jumps with the step count.
2. **Disk** — steep rays pass through five world-fixed Gaussian sheets; grazing rays switch to an analytic integral along the ray. The two are blended by the ray's slope, so neither banding nor stacked layers show.
3. **Texture** — 3D noise for clumps and turbulence with Keplerian shear (the inner disk turns faster), two crossfaded clocks so the pattern never winds up, plus a high-resolution texture of orbital filaments. Detail is filtered by pixel footprint and optical depth, so it neither flickers nor shows moiré.
4. **Post** — two-level bloom, light sharpening, tone mapping.

References: James, von Tunzelmann, Franklin & Thorne, *Gravitational lensing by spinning black holes in astrophysics, and in the movie Interstellar* (2015); E. Bruneton, *Real-time High-Quality Rendering of Non-Rotating Black Holes* (2020); [oseiskar/black-hole](https://github.com/oseiskar/black-hole).

## Structure

```
index.html         page, parameter panel, interaction
scene.js           renderer (shaders + WebGL2 pipeline)
serve.mjs          zero-dependency local server
docs/              README images, parameter guide
```

## Contributing

This is a small project that aims to stay **light and instantly runnable**. Suggestions are very welcome:

- tune a view you like, press **“复制分享链接” (copy share link)** and post it in an [issue](https://github.com/fo9c/WebGL-Black-Hole/issues) with your idea;
- for bugs or visual glitches, a share link plus a screenshot helps most;
- feature PRs (spinning black hole, WebGPU, more presets…) are welcome.

## License

[MIT](LICENSE)
