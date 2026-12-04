# reel3d — animated 3D video with code

[![reel3d](https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/)](https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/en/)

**🇧🇷 [Português](README.md) · 🇺🇸 [English](README.en.md) · 🇪🇸 [Español](README.es.md)**

## What it is

reel3d is a project that makes short 3D videos (9:16 format, for phones) by writing the scene in code, without using an artificial intelligence video generator. Each piece of furniture is a part with real-world dimensions that animates into place; the light is computed by *path tracing* (a simulation of how light hits and bounces off surfaces) on the graphics card. It is for anyone who wants to show spaces, products or ideas with full control of camera and timing. To run it, you need Node.js, a graphics card and patience: each frame takes a few seconds.

## 📖 User guide

Full guide (landing + step by step + the two videos): **https://linnoff88-dev.github.io/arckhe-reel3d-teste/guia/en/**

## Videos

| Composition | Duration | Render (NVIDIA GB10) |
|---|---|---|
| `Quarto60` — 8 m² bedroom | 64 s | 3 h 44 |
| `Casa90` — single-story house, from outside in | 87 s | 5 h 26 |

## Run

```bash
npm install
node baixa-assets.mjs public/ph          # CC0 textures, HDRIs and models from Poly Haven (217 MB)
npx remotion still src/index.ts Quarto60 out/teste.jpg --frame=300 --gl=angle --props='{"spp":16,"debug":true}'
bash produz.sh Quarto60 "quarto 60 s"    # render → denoise filter → narration → MP4
```

- `src/engine.tsx`: shared engine (PBR materials, real-scale boxes, models, shot-based camera, per-frame path tracing, captions).
- `src/Quarto60.tsx`, `src/Casa90.tsx`: the two compositions.
- `narr/`: script (one sentence per line), voice generation (`gera.sh`) and timings (`monta_audio.py` → `tempos.json`).
- `NOTAS.md`: measurements and pitfalls (time per frame, `--gl=angle`, `delayRender`).

## Credits and license

Textures, HDRIs and models: [Poly Haven](https://polyhaven.com), CC0. Code: MIT.

Made at [ARCKHÉ AI](https://linnoff88-dev.github.io/arckhe-ai/).
