<div align="center">

<a href="PARAMETERS.md"><img src="https://img.shields.io/badge/%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-Switch-2b2b2b?style=for-the-badge" alt="简体中文"></a>
<a href="PARAMETERS.en.md"><img src="https://img.shields.io/badge/English-current-e9a54a?style=for-the-badge" alt="English"></a>

# Parameter guide

[← Back to README](../README.en.md) · [Live demo](https://fo9c.github.io/WebGL-Black-Hole/)

</div>

Every parameter answers four questions: **what it is**, **why it works that way** (the physics behind it), **what happens when you turn it up or down**, and **how to tune it**. In each comparison the left half is the low setting and the right half the high one; everything else stays at its default.

**Units**: lengths are in M (the black hole's mass, with G = c = 1). The event horizon sits at r = 2M, the photon sphere at r = 3M and the innermost stable circular orbit at r = 6M.

**Sharing**: the key next to each name is what appears in share links. `#elevation=2&dust=1`, for example, opens an edge-on view with full dust. Only values that differ from the defaults go into the link. The on-screen panel is in Chinese; its Chinese labels are given in parentheses.

**Contents**

- Animation: [flow](#flow) · [orbit](#orbit)
- Camera: [azimuth](#azimuth) · [elevation](#elevation) · [distance](#distance) · [yaw / pitch](#yaw) · [fov](#fov) · [roll](#roll)
- Disk: [inner](#inner) · [outer](#outer) · [thickness](#thickness) · [turbulence](#turbulence) · [dust](#dust) · [grain](#grain)
- Lighting: [exposure](#exposure) · [falloff](#falloff) · [temperature](#temperature) · [halo](#halo) · [glow](#glow)
- Physics & sky: [relativity](#relativity) · [stars](#stars)
- [Recipes](#recipes) · [Performance tips](#performance)

---

## Animation

<a id="flow"></a>
### Disk flow `flow` (吸积盘流速)

Range 0–4 · default 1×

- **What**: how fast the gas in the disk circulates.
- **Why**: gas follows Keplerian orbits with angular speed ∝ r⁻¹·⁵, so the inner disk turns faster than the outer disk and the texture shears into arcs. To keep the pattern from winding up forever, two clocks crossfade every 3 seconds (at 1×).
- **Effect**: 0 freezes the gas; higher values flow faster. Above about 2× the crossfade can read as a slight "breathing".
- **Tune**: use 0 for stills and wallpapers, 1.5–2 for more motion.

<a id="orbit"></a>
### Auto orbit `orbit` (自动环绕)

Range −5–5 · default 0.6×

- **What**: how fast the camera circles the hole on its own; negative reverses direction.
- **Why**: keeps an idle page alive and shows the arcs from different sides. At 1× one revolution takes about 6 minutes.
- **Effect**: 0 holds the camera still. Dragging pauses the auto orbit.
- **Tune**: set 0 to lock a composition (the "电影构图" preset does this).

---

## Camera

<a id="azimuth"></a>
### Azimuth `azimuth` (方位角)

Range −180°–180° · default 0°

- **What**: where the camera sits around the spin axis — the same as dragging left/right.
- **Why**: this black hole does not spin and is symmetric, so changing azimuth mostly shows a different part of the disk texture.
- **Effect**: with **relativity** on, azimuth decides whether the brightened, approaching side is on the left or the right.
- **Tune**: usually leave it; with relativity on, use it to place the bright side.

<a id="elevation"></a>
### Elevation `elevation` (俯仰角)

Range −90°–90° · default 6°

![Elevation comparison](params/elevation.jpg)

- **What**: how far above the disk plane the camera is. 0° skims the disk, 90° looks straight down, negative looks from below.
- **Why**: the far side of the disk is behind the hole; its light is bent over the top and under the bottom toward you, so near the plane you see both the big arc above and the secondary image below. Looking from higher up, both arcs tend toward concentric circles.
- **Effect**: 0°–2°: the disk is a thin line with a full ring above and below. 5°–15°: the classic *Interstellar* framing. Above 60°: an eye or a donut.
- **Tune**: most good-looking views sit between 3° and 15°.

<a id="distance"></a>
### Distance `distance` (距离)

Range 10–120 M · default 34 M

![Distance comparison](params/distance.jpg)

- **What**: the camera's distance from the centre; the mouse wheel changes it.
- **Why**: the shadow's angular radius is about 3√3·M·√(1−2M/D)/D — roughly 8.5° at 34 M and 15° at 18 M. Closer means stronger bending and more dramatic lensing.
- **Effect**: far away the hole is small and tidy; up close the shadow and arcs grow and the near disk sweeps out of frame.
- **Tune**: 20–50 M is the useful range. Below the outer radius the camera is inside the disk's extent. On portrait screens the page automatically adds some distance.

<a id="yaw"></a><a id="pitch"></a>
### Look yaw `yaw` (视线左右) / Look pitch `pitch` (视线上下)

Range: yaw −60°–60°, pitch −45°–45° · default 0°

- **What**: turn the view away from the hole without moving the camera — the same as right-dragging.
- **Why**: composition, e.g. putting the hole to one side. The lensed image itself doesn't change, only where it sits in the frame.
- **Effect**: larger values push the hole further off-centre.
- **Tune**: for poster-style shots, 10°–20° of yaw together with **roll** works well.

<a id="fov"></a>
### Field of view `fov` (视野)

Range 15°–90° · default 40°

![Field of view comparison](params/fov.jpg)

- **What**: the lens angle, i.e. zoom.
- **Why**: a narrow field acts like a telephoto lens — flat, with a large hole; a wide field acts like a wide-angle lens and stretches the edges.
- **Effect**: narrowing the field enlarges the hole without changing the lensing shape; moving closer changes the shape. Combine the two for different senses of space.
- **Tune**: 30°–45° looks most natural; for immersion use 70°+ with a short distance.

<a id="roll"></a>
### Roll `roll` (画面倾斜)

Range −180°–180° · default 0°

- **What**: rotates the whole image around the view direction.
- **Why**: many *Interstellar* shots run the disk diagonally across the frame; a tilted horizon adds tension.
- **Tune**: around −60° with a short distance gives the "电影构图" (cinematic) preset.

---

## Disk

<a id="inner"></a>
### Inner radius `inner` (内边缘半径)

Range 4.5–12 M · default 6 M

![Inner radius comparison](params/inner.jpg)

- **What**: where the accretion disk begins.
- **Why**: for a non-spinning hole the innermost stable circular orbit is at 6 M; gas inside it falls in quickly, so the disk has an edge there with only a thin plunging stream inside. Values below 6 M physically correspond to a spinning hole.
- **Effect**: larger values open a wider dark gap between the photon ring and the disk images; smaller values bring the disk closer and brighten the core.
- **Tune**: 6 M is the physical choice; 5 M gives a tighter, brighter core.

<a id="outer"></a>
### Outer radius `outer` (外边缘半径)

Range 8–40 M · default 18 M

![Outer radius comparison](params/outer.jpg)

- **What**: how far the disk extends.
- **Why**: the outer disk is mostly lit dust that doesn't glow on its own, so a larger radius mainly adds a band of dark dust.
- **Effect**: a small disk makes the hole the subject; a large disk makes the scene grander but the hole relatively smaller.
- **Tune**: 10–18 M to feature the hole, 25 M+ for an epic scene.

<a id="thickness"></a>
### Thickness `thickness` (厚度)

Range 0.2–3× · default 1×

![Thickness comparison](params/thickness.jpg)

- **What**: the disk's thickness. Its vertical profile is Gaussian, about 1 % of the radius at 1×, flaring slightly outward.
- **Why**: real thin disks are roughly 1 %–10 % of their radius thick. The thicker the disk, the more gas a slanted line of sight passes through.
- **Effect**: a thin disk is razor sharp edge-on; a thick disk is puffy and voluminous, but filaments soften because you look through more translucent gas.
- **Tune**: 0.4–1 for sharpness, 1.5–2.5 for volume. Thick disks at low elevation cost the most performance.

<a id="turbulence"></a>
### Turbulence `turbulence` (湍流杂乱度)

Range 0–100 % · default 70 %

![Turbulence comparison](params/turbulence.jpg)

- **What**: how chaotic the disk is.
- **Why**: real accretion disks are driven by magnetohydrodynamic turbulence: gas bunches into clumps, opens voids and its thickness rises and falls. This one control sets all three — clump/void contrast, ragged thickness, and how much the outer disk turns from tidy orbital lanes into chaotic dust.
- **Effect**: 0 % gives smooth, orderly concentric lanes; 100 % gives knots, dark folds and ragged edges.
- **Tune**: 10 %–30 % for clean, explanatory images; 60 %–100 % for cinematic chaos.

<a id="dust"></a>
### Outer dust `dust` (外圈尘埃)

Range 0–100 % · default 60 %

![Dust comparison](params/dust.jpg)

- **What**: extra absorbing, non-glowing dust in the outer disk (up to about 3× the base density).
- **Why**: the outer disk is cool and mostly blocks light. In front of the bright inner disk and arcs it shows as a dark silhouette — the dark near-side dust band in *Interstellar*'s stills.
- **Effect**: low values leave the outer disk translucent, with stars and arcs showing through; high values make it darker and opaque.
- **Tune**: 80 %–100 % with the cinematic preset; 20 %–40 % for top-down or explanatory views.

<a id="grain"></a>
### Grain `grain` (颗粒感)

Range 0–100 % · default 50 %

![Grain comparison](params/grain.jpg)

- **What**: fine specks in the outer dust that glint when lit from the centre.
- **Why**: limited to the dust beyond the inner edge, it makes the outer disk read as sand-like dust rather than a smooth surface.
- **Effect**: 0 % is smooth; 100 % is full of glints.
- **Tune**: most visible up close; 30 %–60 % is enough for wide shots.

---

## Lighting

<a id="exposure"></a>
### Exposure `exposure` (内区亮度)

Range 0.2–4× · default 1.2×

![Exposure comparison](params/exposure.jpg)

- **What**: overall emission strength. Scattered light and the halo scale with it.
- **Effect**: low values leave only the hottest inner disk lit, with a crisp shadow outline; high values light the whole disk and blow the brightest parts out to white.
- **Tune**: 0.8–1.6 holds up best.

<a id="falloff"></a>
### Emission falloff `falloff` (发光集中度)

Range 1–5 · default 3

![Falloff comparison](params/falloff.jpg)

- **What**: how quickly self-emission fades with radius: brightness ∝ (inner / r)^falloff.
- **Why**: in the standard thin-disk model (Novikov–Thorne) the energy radiated per unit area falls off roughly as r⁻³ away from the inner edge, hence the default of 3.
- **Effect**: low values make the whole disk glow evenly like a ring of light; high values light only the band hugging the hole and darken everything beyond it quickly.
- **Tune**: if the disk seems to "glow everywhere", go to 3.5–4.5; for an evenly bright ring, 1.5–2.

<a id="temperature"></a>
### Colour temperature `temperature` (色温)

Range −0.4–+0.4 · default 0

![Temperature comparison](params/temperature.jpg)

- **What**: shifts the overall colour cooler or hotter.
- **Why**: disk colour follows temperature — hotter toward the centre, running from deep red through orange and gold to white. This control slides that whole ramp.
- **Effect**: negative is redder, cooler and dimmer; positive is whiter and hotter.
- **Tune**: around 0 for *Interstellar*'s warm gold; +0.2 to +0.3 for a white-hot sci-fi look.

<a id="halo"></a>
### Scattered halo `halo` (散射光晕)

Range 0–3× · default 1×

![Halo comparison](params/halo.jpg)

- **What**: a thin, translucent corona of hot gas around the hole, plus central light scattered by the outer dust.
- **Why**: the corona's density falls off exponentially with radius. Rays that skim the photon sphere (3 M) travel furthest through it, so light gathers into a halo at the edge of the shadow.
- **Effect**: at 0 the shadow is pure black with a crisp edge; higher values add a soft halo and a faint veil over the shadow.
- **Tune**: 0.6–1.4 looks natural; above 2 it gets visibly foggy.

<a id="glow"></a>
### Bloom `glow` (辉光)

Range 0–3× · default 1×

![Bloom comparison](params/glow.jpg)

- **What**: post-process bloom that imitates the glare of a lens or eye around bright light.
- **Why**: this is not physical; it adds a photographic feel. Unlike **halo**, which is gas that exists in the scene, bloom only happens in the image.
- **Effect**: 0 is clean and sharp; higher values let bright areas bleed outward.
- **Tune**: lower for crisp detail, higher for a dreamy look.

---

## Physics & sky

<a id="relativity"></a>
### Relativity `relativity` (相对论效应)

Range 0–100 % · default 0 %

![Relativity comparison](params/relativity.jpg)

- **What**: the strength of Doppler beaming and gravitational redshift.
- **Why**: gas at the inner edge orbits at about half the speed of light. The side moving toward you is boosted brighter and whiter; the receding side dims and reddens; close to the hole, gravitational redshift dims the light further. Brightness scales with roughly the cube of the frequency shift. *Interstellar* deliberately switched this off to keep the image symmetric.
- **Effect**: 0 % is left–right symmetric; 100 % makes one side clearly brighter.
- **Tune**: keep 0 % for a symmetric "perfect" hole; use 100 % for physical realism or an M87*-style crescent, and place the bright side with **azimuth**.

<a id="stars"></a>
### Stars `stars` (星空)

Range 0–2× · default 1×

![Stars comparison](params/stars.jpg)

- **What**: brightness of the background stars.
- **Why**: starlight bends too. Near the shadow the whole sky is squeezed into thin rings, where stars become tiny and dim; a star directly behind the hole is smeared into an Einstein ring.
- **Effect**: 0 gives a pure black background and a cleaner image; higher values make the lensing more visible.
- **Tune**: 0.5–1 for wallpapers; 1.5–2 with a smaller **outer** radius to show off lensing.

---

<a id="recipes"></a>
## Recipes

Click to open each look directly:

| Look | Settings | Open |
|---|---|---|
| *Interstellar* still | cinematic framing + full dust | [open](https://fo9c.github.io/WebGL-Black-Hole/#orbit=0&elevation=-3&distance=22&yaw=-8&roll=-62&dust=1&halo=1.2) |
| Razor edge-on | elevation 0.5°, thin disk | [open](https://fo9c.github.io/WebGL-Black-Hole/#orbit=0&elevation=0.5&distance=40&fov=34&thickness=0.4) |
| Relativistic crescent (M87*-like) | 30° view + relativity | [open](https://fo9c.github.io/WebGL-Black-Hole/#orbit=0&elevation=30&outer=12&thickness=0.4&turbulence=0.3&falloff=3.5&relativity=1) |
| Pure lens | small disk, no turbulence, bright stars | [open](https://fo9c.github.io/WebGL-Black-Hole/#orbit=0&outer=9&turbulence=0&grain=0&halo=0.4&stars=2) |
| White-hot sci-fi | warmer temperature, stronger halo | [open](https://fo9c.github.io/WebGL-Black-Hole/#temperature=0.3&halo=1.6&glow=1.5&exposure=1.5) |

Found a look you like? Press “复制分享链接” (copy share link) on the page and share it in the [issues](https://github.com/fo9c/WebGL-Black-Hole/issues).

<a id="performance"></a>
## Performance tips

- The page lowers its internal render resolution automatically to hold 60 fps; the stats overlay (top left) shows the current scale.
- The most expensive combination is **low elevation + a thick disk** (rays travel a long way skimming the disk), followed by being very close with the disk filling the frame.
- If it stutters, lower **thickness** first, or increase **distance**.
