# Dash City

A single-player WebGL motorcycle game. Race three computer-controlled couriers through a fictional Mumbai waterfront, bridge and market. Each course has five pickups and its own best time, saved in the browser.


<img width="1470" height="956" alt="image" src="https://github.com/user-attachments/assets/1f5dc904-7e7b-4821-9cfa-04045f21b00a" />


## Run

Use Node.js 22.12+ and a WebGL 2 browser.

```sh
npm ci
npm run dev -- --port 5182
```

Open [localhost:5182](http://localhost:5182). To produce a static site, run `npm run build` and serve `dist/` from the site root. Fonts, textures, 3D models and sound effects are local.

## Race

Select a route and kit, then start. Hold **W** or **↑** to accelerate. The bike follows the road's heading; steer across it to compensate for bends and line up with the orange gates.

| Input | Action |
| --- | --- |
| A / D or ← / → | Steer |
| S or ↓ | Brake |
| Shift or Space | Spend boost |
| V | Change chase camera |
| P or Esc | Pause |

On touch devices the throttle is automatic. Hold the left-hand buttons to steer; brake and boost are on the right.

Gate pickups earn ₹60 each, or ₹120 if you cross first. A pickup also restores boost. Draft a rider or pass close to traffic to refill it. Carry at least one parcel to the finish to earn a place bonus of ₹500, ₹300, ₹200 or ₹100. Race earnings are points, and kit selection is cosmetic.

## Verification

With the server running and Google Chrome installed, `node verification/play.mjs` runs a full keyboard race and an emulated touch session. It writes screenshots and [a source-hash receipt](verification/checks.json). A different local URL can be passed as an argument.

## Art and audio

The rider, outfits, vehicles, roads, checkpoint system and streetscape are built in JavaScript and rendered using Three.js. Motor, wind and impact sounds use Web Audio. The environment uses resized and adapted [CC0 Poly Haven](https://polyhaven.com/license) materials:

- [Asphalt 02](https://polyhaven.com/a/asphalt_02) — Rob Tuytel. Albedo, normal and roughness.
- [Concrete Wall 007](https://polyhaven.com/a/concrete_wall_007) — Charlotte Baglioni, Dario Barresi and Rico Cilliers.
- [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky) — Greg Zaal and Jarod Guest. Sky panorama.
- [Venice Sunset](https://polyhaven.com/a/venice_sunset) — Greg Zaal. Environment reflections.

Anton and DM Sans are distributed by Fontsource under the SIL Open Font License.
